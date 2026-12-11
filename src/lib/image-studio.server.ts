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
