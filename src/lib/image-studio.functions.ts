import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { buildImagePrompt, imageFormats, imageQuality, imageStyles } from "./studio-image";

export type GeneratedImageResult = { ok: true; id: string; url: string } | { ok: false; message: string };

export const generateStudioImage = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    projectId: z.string().uuid(),
    sectionId: z.string().uuid().optional(),
    prompt: z.string().trim().min(3).max(2000),
    style: z.enum(imageStyles),
    format: z.enum(["16:9", "1:1", "4:3", "9:16"]),
    creativity: z.number().min(0).max(1),
    details: z.number().min(0).max(1),
    transparent: z.boolean(),
    palette: z.array(z.string().max(80)).max(12),
  }).parse(input))
  .handler(async ({ data, context }): Promise<GeneratedImageResult> => {
    const db = context.supabase;
    const project = await db.from("projects").select("id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (project.error || !project.data) return { ok: false, message: "Projet introuvable ou accès refusé." };
    const { renderStudioImage } = await import("./image-studio.server");
    let image: Awaited<ReturnType<typeof renderStudioImage>>;
    try {
      image = await renderStudioImage(buildImagePrompt(data), imageFormats[data.format], imageQuality(data.details), data.transparent);
    } catch (error) {
      const { GatewayError } = await import("@lovable.dev/ai-gateway");
      console.error("[image-studio] generation", error);
      return { ok: false, message: error instanceof GatewayError && error.httpStatus === 402 ? "Crédits Lovable AI épuisés. Rechargez-les puis réessayez." : error instanceof GatewayError && error.httpStatus === 429 ? "Trop de demandes à l’IA. Réessayez plus tard." : "La génération de l’image a échoué." };
    }
    const path = `${context.userId}/${data.projectId}/${crypto.randomUUID()}.${image.format}`;
    const upload = await db.storage.from("ai-generated-media").upload(path, image.bytes, { contentType: `image/${image.format}`, upsert: false });
    if (upload.error) { console.error("[image-studio] upload", upload.error); return { ok: false, message: "Impossible d’enregistrer l’image dans le stockage." }; }
    const url = db.storage.from("ai-generated-media").getPublicUrl(path).data.publicUrl;
    const row = await db.from("ai_generated_images").insert({
      project_id: data.projectId, user_id: context.userId, ...(data.sectionId ? { section_id: data.sectionId } : {}),
      prompt: data.prompt, model_name: "openai/gpt-image-2.5-sunburst", style_preset: data.style, resolution: imageFormats[data.format],
      creativity_score: data.creativity, details_score: data.details, is_transparent_asset: data.transparent,
      brand_palette_injected: data.palette.length > 0, image_url: url,
    }).select("id").single();
    if (row.error || !row.data) return { ok: false, message: "Image créée mais non enregistrée dans le projet." };
    return { ok: true, id: row.data.id, url };
  });
