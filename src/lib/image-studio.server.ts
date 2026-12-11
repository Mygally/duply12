import { generateImage } from "@lovable.dev/ai-gateway";

export async function renderStudioImage(prompt: string, size: "1536x1024" | "1024x1024" | "1024x1536", quality: "low" | "medium" | "high", transparent: boolean) {
  const result = await generateImage({
    model: "openai/gpt-image-2.5-sunburst",
    prompt,
    size,
    quality,
    background: transparent ? "transparent" : "opaque",
    output_format: transparent ? "png" : "webp",
    n: 1,
  });
  const b64 = result.data?.[0]?.b64_json;
  if (!b64) throw new Error("Aucune image renvoyée par l’IA.");
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  return { bytes, format: transparent ? "png" : "webp" } as const;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/database-types";
import { generateResponse } from "@lovable.dev/ai-gateway";
import { buildImagePrompt, imageFormats, imageQuality, type ImageFormat } from "./studio-image";

/** Short art-direction notes (mood, key colors, composition) from a reference image data URL. */
export async function describeReference(dataUrl: string) {
  const result = await generateResponse({
    model: "openai/gpt-6-astra",
    reasoning: { effort: "low" },
    instructions: "Décris en 3 phrases maximum l’ambiance, les couleurs clés (hex approximatifs) et la composition de cette image, pour guider la génération d’une image similaire. Ne décris aucun texte ni logo.",
    input: [{ role: "user", content: [{ type: "input_image", image_url: dataUrl, detail: "low" }] }],
  });
  const text = result.output.flatMap((item) => item.type === "message" ? item.content : []).map((part) => part.type === "output_text" ? part.text : "").join("");
  return text.trim().slice(0, 800);
}

type Db = SupabaseClient<Database>;
/** Generate, upload to ai-generated-media and record the image; returns its public URL and row id. */
export async function createStoredImage(db: Db, userId: string, projectId: string, input: { prompt: string; displayPrompt?: string; style: string; format: ImageFormat; creativity: number; details: number; transparent: boolean; palette: string[]; sectionId?: string | undefined }) {
  const image = await renderStudioImage(buildImagePrompt(input), imageFormats[input.format], imageQuality(input.details), input.transparent);
  const path = `${userId}/${projectId}/${crypto.randomUUID()}.${image.format}`;
  const upload = await db.storage.from("ai-generated-media").upload(path, image.bytes, { contentType: `image/${image.format}`, upsert: false });
  if (upload.error) throw new Error("upload: " + upload.error.message);
  const url = db.storage.from("ai-generated-media").getPublicUrl(path).data.publicUrl;
  const row = await db.from("ai_generated_images").insert({
    project_id: projectId, user_id: userId, ...(input.sectionId ? { section_id: input.sectionId } : {}),
    prompt: input.displayPrompt ?? input.prompt, model_name: "openai/gpt-image-2.5-sunburst", style_preset: input.style, resolution: imageFormats[input.format],
    creativity_score: input.creativity, details_score: input.details, is_transparent_asset: input.transparent,
    brand_palette_injected: input.palette.length > 0, image_url: url,
  }).select("id").single();
  if (row.error || !row.data) throw new Error("row");
  return { id: row.data.id, url };
}
