import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { imageStyles } from "./studio-image";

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
    reference: z.string().regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).max(1_500_000).optional(),
  }).parse(input))
  .handler(async ({ data, context }): Promise<GeneratedImageResult> => {
    const db = context.supabase;
    const project = await db.from("projects").select("id").eq("id", data.projectId).eq("user_id", context.userId).maybeSingle();
    if (project.error || !project.data) return { ok: false, message: "Projet introuvable ou accès refusé." };
    const { createStoredImage, describeReference } = await import("./image-studio.server");
    try {
      const notes = data.reference ? await describeReference(data.reference).catch((e) => { console.error("[image-studio] reference", e); return ""; }) : "";
      const prompt = notes ? `${data.prompt}\nDirection artistique tirée de l’image de référence : ${notes}` : data.prompt;
      const { reference: _ref, ...rest } = data;
      const image = await createStoredImage(db, context.userId, data.projectId, { ...rest, prompt, displayPrompt: data.prompt });
      return { ok: true, id: image.id, url: image.url };
    } catch (error) {
      const { GatewayError } = await import("@lovable.dev/ai-gateway");
      console.error("[image-studio] generation", error);
      return { ok: false, message: error instanceof GatewayError && error.httpStatus === 402 ? "Crédits Lovable AI épuisés. Rechargez-les puis réessayez." : error instanceof GatewayError && error.httpStatus === 429 ? "Trop de demandes à l’IA. Réessayez plus tard." : "La génération ou l’enregistrement de l’image a échoué." };
    }
  });
