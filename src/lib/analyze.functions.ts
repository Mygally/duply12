import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  extractBrand, extractMeta, fetchRenderedHtml, fetchScreenshot, fetchStylesheets, splitSections, withBase,
} from "./analyze.server";

const schema = z.object({
  projectId: z.string().uuid(),
  viewport: z.enum(["Desktop", "Tablette", "Mobile"]),
  delay: z.number().int().min(0).max(15000),
  cookies: z.boolean(),
  bypass: z.boolean(),
});

export type AnalyzeResult =
  | { ok: true; sections: number; status: number }
  | { ok: false; code: "missing_key" | "no_url" | "unreachable" | "save_failed"; message: string };

export const analyzeSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => schema.parse(d))
  .handler(async ({ data, context }): Promise<AnalyzeResult> => {
    const db = context.supabase;
    const { data: project, error } = await db
      .from("projects").select("id,target_url").eq("id", data.projectId).maybeSingle();
    if (error || !project) return { ok: false, code: "save_failed", message: "Projet introuvable." };
    const url = project.target_url?.trim();
    if (!url || !/^https?:\/\//i.test(url))
      return { ok: false, code: "no_url", message: "Enregistrez d’abord une URL valide." };

    const token = process.env["BROWSERLESS_API_KEY"];
    if (!token)
      return { ok: false, code: "missing_key", message: "La clé BROWSERLESS_API_KEY n’est pas encore configurée dans les secrets du projet." };

    await db.from("projects").update({ status: "analyzing", pipeline_stage: 1, analysis_progress: 10 }).eq("id", project.id);

    const fail = async (message: string, status: number | null) => {
      await db.from("projects").update({ status: "error", pipeline_stage: 0, analysis_progress: 0 }).eq("id", project.id);
      await db.from("scraping_runs").insert({ project_id: project.id, target_url: url, status: "failed", error_message: message, http_status: status });
      return { ok: false as const, code: "unreachable" as const, message };
    };

    let page;
    try {
      page = await fetchRenderedHtml({ url, ...data }, token, process.env["BROWSERLESS_ENDPOINT"]);
    } catch (e) {
      console.error("[analyze] browserless", e);
      return fail("Le service d’analyse est injoignable. Réessayez dans un instant.", null);
    }
    if (!page.ok || !page.html.trim()) {
      console.error("[analyze] browserless status", page.status, page.html.slice(0, 300));
      const msg = page.status === 401 || page.status === 403
        ? "La clé Browserless est refusée. Vérifiez-la dans les secrets."
        : "Le site cible n’a pas pu être chargé. Vérifiez l’URL ou réessayez.";
      return fail(msg, page.status);
    }

    const meta = extractMeta(page.html, url);
    const css = [...meta.styles, ...(await fetchStylesheets(meta.stylesheetLinks))].join("\n\n");
    const js = meta.scripts
      .map((s) => (s.src ? `// src: ${s.src}` : s.inline))
      .filter(Boolean).join("\n\n");
    const sections = splitSections(page.html);
    const brand = extractBrand(css);
    const fullHtml = withBase(page.html, url);
    const elements = (page.html.match(/<[a-z][^>]*>/gi) ?? []).length;

    await db.from("project_sections").delete().eq("project_id", project.id);
    await db.from("project_code_files").delete().eq("project_id", project.id);
    const sIns = await db.from("project_sections").insert(
      sections.map((s, i) => ({ ...s, raw_html: withBase(s.raw_html, url), raw_css: css, project_id: project.id, section_index: i })),
    );
    const fIns = await db.from("project_code_files").insert([
      { project_id: project.id, file_name: "index.html", file_type: "html", content: fullHtml, version: 1 },
      { project_id: project.id, file_name: "styles.css", file_type: "css", content: css, version: 1 },
      { project_id: project.id, file_name: "scripts.js", file_type: "js", content: js, version: 1 },
    ]);
    if (sIns.error || fIns.error) {
      console.error("[analyze] save", sIns.error, fIns.error);
      return fail("Les résultats n’ont pas pu être enregistrés.", page.status);
    }
    // Screenshots are best-effort: a failed capture never fails the analysis.
    const shot = async (width: number, name: string) => {
      try {
        const bytes = await fetchScreenshot({ url, ...data }, token, process.env["BROWSERLESS_ENDPOINT"], width);
        if (!bytes) return null;
        const path = `${context.userId}/${project.id}/${name}.jpg`;
        const up = await db.storage.from("cloned-screenshots").upload(path, bytes, { contentType: "image/jpeg", upsert: true });
        if (up.error) { console.error("[analyze] upload", up.error); return null; }
        return `${db.storage.from("cloned-screenshots").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
      } catch (e) { console.error("[analyze] screenshot", e); return null; }
    };
    const [hd, mobile] = await Promise.all([shot(1440, "desktop"), shot(375, "mobile")]);
    await db.from("scraping_runs").insert({
      screenshot_hd_url: hd, screenshot_mobile_url: mobile,
      project_id: project.id, target_url: url, status: "completed", http_status: page.status,
      load_time_ms: page.loadTimeMs, dom_elements_count: elements,
      extracted_colors: brand.colors, detected_fonts: brand.fonts,
    });
    await db.from("projects").update({
      status: "analyzed", pipeline_stage: 4, ...(hd ? { thumbnail_url: hd } : {}), analysis_progress: 100,
      sections_count: sections.length, elements_count: elements, pages_count: 1,
      brand_identity: { title: meta.title, favicon: meta.favicon, colors: brand.colors, fonts: brand.fonts },
    }).eq("id", project.id);
    return { ok: true, sections: sections.length, status: page.status };
  });
