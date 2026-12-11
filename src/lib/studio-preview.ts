import { domTargets } from "./studio-html";
import { studioSelection } from "./studio-selection";

/** Preview-only markers survive HTML normalization; saved source stays untouched. */
export function annotatePreview(html: string) {
  let preview = html;
  for (const target of domTargets(html).reverse()) {
    const position = target.start + 1 + target.tag.length;
    preview = `${preview.slice(0, position)} data-replier-target="${target.path}"${preview.slice(position)}`;
  }
  return preview;
}

export function selectionFromElement(html: string, node: Element | null) {
  const path = node?.closest("[data-replier-target]")?.getAttribute("data-replier-target");
  return path ? studioSelection(html, path) : undefined;
}

/** Resolve a captured section against the CURRENT reconstructed document, never by index. */
export function sectionSelection(html: string, section: { dom_selector: string | null; section_key: string; raw_html: string | null }) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(annotatePreview(html), "text/html");
  const raw = parser.parseFromString(section.raw_html ?? "", "text/html");
  const root = raw.body.firstElementChild;
  const elements = Array.from(doc.querySelectorAll("[data-replier-target]"));
  const ids = [root?.id, section.section_key].filter(Boolean);
  for (const id of ids) {
    const matches = elements.filter((element) => element.id === id);
    if (matches.length === 1) return selectionFromElement(html, matches[0] ?? null);
  }
  if (section.dom_selector) {
    try {
      const matches = doc.querySelectorAll(section.dom_selector);
      if (matches.length === 1) {
        const selected = selectionFromElement(html, matches[0] ?? null);
        if (selected) return selected;
      }
    } catch { /* Captured selectors can become invalid after reconstruction. */ }
  }
  const normalize = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
  const text = normalize(root?.textContent ?? null);
  if (!root || !text) return undefined;
  const matches = elements.filter((element) => element.tagName === root.tagName && normalize(element.textContent) === text);
  return matches.length === 1 ? selectionFromElement(html, matches[0] ?? null) : undefined;
}

/** Preview-only: every link points to "#" and never opens a new tab. */
export function neutralizeLinks(html: string) {
  return html.replace(/<a\b[^>]*>/gi, (tag) => tag
    .replace(/\shref\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, ' href="#"')
    .replace(/\starget\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\sformaction\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ""));
}
