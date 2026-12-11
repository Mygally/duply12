import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { aiModelSchema } from "./ai-models";

export type ReconstructResult = { ok: true } | { ok: false; message: string };

export const reconstructSite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), model: aiModelSchema }).parse(d))
  .handler(async ({ data, context }): Promise<ReconstructResult> => {
    const { GatewayError } = await import("@lovable.dev/ai-gateway");
    const { reconstructCode } = await import("./reconstruct.server");
    const { compactHtml } = await import("./analyze.server");
    const db = context.supabase;
    const { data: project } = await db.from("projects").select("id,target_url").eq("id", data.projectId).maybeSingle();
    if (!project) return { ok: false, message: "Projet introuvable." };
    const { data: files } = await db.from("project_code_files")
      .select("file_name,content").eq("project_id", project.id).in("file_name", ["index.html", "styles.css"]);
    const html = files?.find((f) => f.file_name === "index.html")?.content ?? "";
    const css = files?.find((f) => f.file_name === "styles.css")?.content ?? "";
    if (!html.trim()) return { ok: false, message: "Analysez d’abord le site." };

    await db.from("projects").update({ pipeline_stage: 5, analysis_progress: 90 }).eq("id", project.id);
    let out;
    try {
      out = await reconstructCode(compactHtml(html), css, project.target_url, data.model);
    } catch (e) {
      console.error("[reconstruct]", e);
      await db.from("projects").update({ pipeline_stage: 4, analysis_progress: 100 }).eq("id", project.id);
      const msg = e instanceof GatewayError && e.httpStatus === 402
        ? "Crédits Lovable AI épuisés. Rechargez-les puis réessayez."
        : e instanceof GatewayError && e.httpStatus === 429
          ? "Trop de demandes à l’IA. Réessayez dans un instant."
          : "La reconstitution IA a échoué. Réessayez.";
      return { ok: false, message: msg };
    }
    await db.from("project_code_files").delete().eq("project_id", project.id)
      .in("file_name", ["reconstructed.html", "reconstructed.css"]);
    const ins = await db.from("project_code_files").insert([
      { project_id: project.id, file_name: "reconstructed.html", file_type: "html_reconstituted", content: out.html, version: 1 },
      { project_id: project.id, file_name: "reconstructed.css", file_type: "css_reconstituted", content: out.css, version: 1 },
    ]);
    if (ins.error) {
      console.error("[reconstruct] save", ins.error);
      return { ok: false, message: "Le code reconstitué n’a pas pu être enregistré." };
    }
    await db.from("projects").update({ status: "reconstructed", pipeline_stage: 5, analysis_progress: 100 }).eq("id", project.id);
    return { ok: true };
  });
