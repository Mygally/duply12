/** Pure helpers for the image studio; no secrets, safe for client and server. */
export const imageFormats = { "16:9": "1536x1024", "1:1": "1024x1024", "4:3": "1536x1024", "9:16": "1024x1536" } as const;
export type ImageFormat = keyof typeof imageFormats;
export const imageStyles = ["Photorealistic", "3D Render & Glass", "Cyber Neon", "Minimalist Vector"] as const;

export function imageQuality(details: number): "low" | "medium" | "high" {
  return details < 0.4 ? "low" : details < 0.75 ? "medium" : "high";
}

export function buildImagePrompt(input: { prompt: string; style: string; creativity: number; transparent: boolean; palette: string[] }) {
  const freedom = input.creativity < 0.35 ? "Respecte strictement la description." : input.creativity > 0.75 ? "Interprète la description librement et de façon originale." : "Reste fidèle à la description avec quelques libertés créatives.";
  return [
    input.prompt.trim(),
    `Style : ${input.style}.`,
    freedom,
    input.palette.length ? `Palette de marque à privilégier : ${input.palette.slice(0, 6).join(", ")}.` : "",
    input.transparent ? "Sujet isolé et détouré sur fond transparent, sans décor ni ombre portée de fond." : "",
    "Image destinée à un site web, sans texte ni filigrane.",
  ].filter(Boolean).join("\n");
}

const escapeAttr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function setAttr(tag: string, name: string, value: string | null) {
  const re = new RegExp(`\\s${name}\\s*=\\s*("[^"]*"|'[^']*'|[^\\s>]+)`, "i");
  const cleaned = tag.replace(re, "");
  if (value === null) return cleaned;
  return cleaned.replace(/\s*(\/?)>$/, ` ${name}="${escapeAttr(value)}"$1>`);
}

/** Inserts the image into the selected fragment: src for <img>, background-image otherwise. Only the opening tag changes. */
export function insertImageIntoFragment(fragment: string, url: string, alt: string) {
  if (!/^https:\/\/[^\s"'()<>]+$/.test(url)) throw new Error("URL d’image invalide.");
  const end = fragment.indexOf(">");
  const tag = /^<([a-z][\w-]*)/i.exec(fragment)?.[1]?.toLowerCase();
  if (end < 0 || !tag) throw new Error("Sélectionnez un élément HTML.");
  let open = fragment.slice(0, end + 1);
  if (tag === "img") {
    open = setAttr(setAttr(setAttr(open, "srcset", null), "src", url), "alt", alt);
  } else {
    const style = /\sstyle\s*=\s*("([^"]*)"|'([^']*)')/i.exec(open);
    const current = (style?.[2] ?? style?.[3] ?? "").replace(/background-image\s*:[^;]*;?/gi, "").trim().replace(/;?$/, "");
    const next = `${current ? current + "; " : ""}background-image: url('${url}'); background-size: cover; background-position: center`;
    open = setAttr(open, "style", next);
  }
  return open + fragment.slice(end + 1);
}
