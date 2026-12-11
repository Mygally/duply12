// Server-only helpers for the Browserless analysis engine.
export type AnalyzeOptions = {
  url: string;
  viewport: "Desktop" | "Tablette" | "Mobile";
  delay: number;
  cookies: boolean;
  bypass: boolean;
};

export type ExtractedSection = {
  section_key: string;
  name: string;
  badge_label: string;
  raw_html: string;
  dom_selector: string;
};

const widths = { Desktop: 1440, Tablette: 768, Mobile: 375 } as const;

export async function fetchRenderedHtml(opts: AnalyzeOptions, token: string, endpoint?: string) {
  const base = (endpoint || "https://production-sfo.browserless.io").replace(/\/$/, "");
  const body: Record<string, unknown> = {
    url: opts.url,
    gotoOptions: { waitUntil: "networkidle2", timeout: 45000 },
    viewport: { width: widths[opts.viewport], height: 900 },
  };
  if (opts.delay > 0) body["waitForTimeout"] = Math.min(opts.delay, 15000);
  if (opts.bypass) body["userAgent"] =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
  const query = new URLSearchParams({ token });
  if (opts.bypass) query.set("stealth", "true");
  if (opts.cookies) query.set("blockConsentModals", "true");
  const started = Date.now();
  const res = await fetch(`${base}/content?${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return { ok: res.ok, status: res.status, html: text, loadTimeMs: Date.now() - started };
}

const pick = (re: RegExp, s: string) => re.exec(s)?.[1]?.trim() ?? "";

export function extractMeta(html: string, pageUrl: string) {
  const title = pick(/<title[^>]*>([\s\S]*?)<\/title>/i, html);
  const iconHref = pick(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)["']/i, html);
  let favicon = "";
  try { favicon = new URL(iconHref || "/favicon.ico", pageUrl).href; } catch { /* ignore */ }
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1] ?? "");
  const stylesheetLinks = [...html.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)]
    .map((m) => pick(/href=["']([^"']+)["']/i, m[0]))
    .filter(Boolean)
    .map((href) => { try { return new URL(href, pageUrl).href; } catch { return ""; } })
    .filter(Boolean);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map((m) => ({
    src: pick(/src=["']([^"']+)["']/i, m[1] ?? ""),
    inline: (m[2] ?? "").trim(),
  }));
  return { title, favicon, styles, stylesheetLinks, scripts };
}

export async function fetchStylesheets(links: string[]) {
  const out: string[] = [];
  for (const link of links.slice(0, 6)) {
    try {
      const res = await fetch(link, { signal: AbortSignal.timeout(8000) });
      if (res.ok) out.push(`/* ${link} */\n${(await res.text()).slice(0, 300_000)}`);
    } catch { /* skip unreachable stylesheet */ }
  }
  return out;
}

export function extractBrand(css: string) {
  const count = (re: RegExp, max: number) => {
    const map = new Map<string, number>();
    for (const m of css.matchAll(re)) {
      const v = (m[1] ?? "").trim().toLowerCase();
      if (v) map.set(v, (map.get(v) ?? 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([v]) => v);
  };
  const colors = count(/(#[0-9a-f]{6}\b|#[0-9a-f]{3}\b|rgba?\([^)]+\))/gi, 12);
  const fonts = count(/font-family\s*:\s*([^;}{]+)/gi, 8).map((f) =>
    f.split(",")[0]?.replace(/["']/g, "").trim() ?? f,
  );
  return { colors, fonts: [...new Set(fonts)] };
}

const labels: Record<string, string> = {
  header: "Header", nav: "Navigation", hero: "Hero", features: "Fonctionnalités",
  pricing: "Tarifs", faq: "FAQ", testimonials: "Témoignages", contact: "Contact",
  footer: "Footer", section: "Section",
};

function classify(tag: string, opening: string, inner: string, index: number) {
  if (tag === "header" || tag === "footer" || tag === "nav") return tag;
  const hint = `${opening} ${inner.slice(0, 600)}`.toLowerCase();
  if (/pricing|tarif|price|plan/.test(hint)) return "pricing";
  if (/faq|question/.test(hint)) return "faq";
  if (/testimonial|avis|review/.test(hint)) return "testimonials";
  if (/feature|fonctionnalit|benefit|avantage/.test(hint)) return "features";
  if (/contact|newsletter/.test(hint)) return "contact";
  if (/hero|banner|jumbotron/.test(hint) || index <= 1) return "hero";
  return "section";
}

// Find top-level header/nav/section/footer blocks with a balanced tag scan.
export function splitSections(html: string): ExtractedSection[] {
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html;
  const clean = body.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<!--[\s\S]*?-->/g, "");
  const re = /<(\/?)(header|nav|section|footer)\b[^>]*>/gi;
  const found: ExtractedSection[] = [];
  let depth = 0; let start = 0; let tag = ""; let opening = "";
  for (const m of clean.matchAll(re)) {
    const closing = m[1] === "/"; const name = (m[2] ?? "").toLowerCase();
    if (!closing) {
      if (depth === 0) { start = m.index ?? 0; tag = name; opening = m[0]; }
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) {
        const raw = clean.slice(start, (m.index ?? 0) + m[0].length);
        // The top-of-page header/nav is not part of the reusable content.
        if ((tag === "header" || tag === "nav") && !found.length) continue;
        const key = classify(tag, opening, raw, found.length);
        const n = found.filter((s) => s.section_key.startsWith(key)).length;
        const id = pick(/id=["']([^"']+)["']/i, opening);
        found.push({
          section_key: n ? `${key}-${n + 1}` : key,
          name: `${labels[key] ?? "Section"}${n ? ` ${n + 1}` : ""}`,
          badge_label: tag.toUpperCase(),
          raw_html: raw,
          dom_selector: id ? `#${id}` : `${tag}:nth-of-type(${found.filter((s) => s.badge_label === tag.toUpperCase()).length + 1})`,
        });
      }
    }
  }
  if (!found.length && clean.trim()) {
    found.push({ section_key: "page", name: "Page complète", badge_label: "BODY", raw_html: clean, dom_selector: "body" });
  }
  return found.slice(0, 40);
}

export function withBase(html: string, pageUrl: string) {
  const tag = `<base href="${pageUrl.replace(/"/g, "&quot;")}">`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}${tag}`) : `${tag}${html}`;
}

// Full-page JPEG capture via Browserless REST /screenshot.
export async function fetchScreenshot(opts: AnalyzeOptions, token: string, endpoint?: string, width?: number) {
  const base = (endpoint || "https://production-sfo.browserless.io").replace(/\/$/, "");
  const query = new URLSearchParams({ token });
  if (opts.bypass) query.set("stealth", "true");
  if (opts.cookies) query.set("blockConsentModals", "true");
  const body: Record<string, unknown> = {
    url: opts.url,
    gotoOptions: { waitUntil: "networkidle2", timeout: 45000 },
    viewport: { width: width ?? widths[opts.viewport], height: 900 },
    options: { type: "jpeg", quality: 80, fullPage: true },
  };
  if (opts.delay > 0) body["waitForTimeout"] = Math.min(opts.delay, 15000);
  const res = await fetch(`${base}/screenshot?${query}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return null;
  return new Uint8Array(await res.arrayBuffer());
}

// Shrinks rendered HTML before sending it to the AI to limit tokens.
export function compactHtml(html: string, max = 120_000) {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, "<svg></svg>")
    .replace(/\s(data-[\w-]+|on\w+|style)=("[^"]*"|'[^']*')/gi, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, max);
}
