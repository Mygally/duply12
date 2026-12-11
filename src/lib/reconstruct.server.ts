import { streamSelectedText } from "./ai-text.server";
import { defaultAiModel, type AiModel } from "./ai-models";

const instructions = `Tu es un intégrateur web expert. À partir du HTML rendu et du CSS d'un site, reconstitue la page en un code propre, moderne, sémantique et réutilisable, fidèle visuellement à l'original. Conserve les textes et images d'origine (URLs absolues). Tous les liens et boutons utilisent des ancres factices href="#" : ne conserve aucune URL de redirection ni target="_blank". Ne reconstitue pas le menu ou header principal du haut de page : le <body> commence directement par la première section de contenu (Hero / bannière principale). N'invente aucun contenu. Pas de JavaScript.`;

export async function reconstructCode(html: string, css: string, url: string, model: AiModel = defaultAiModel) {
  const stream = await streamSelectedText(model, {
    instructions,
    input: `URL d'origine : ${url}\n\n=== HTML ===\n${html}\n\n=== CSS (extrait) ===\n${css.slice(0, 60_000)}`,
    text: {
      format: {
        type: "json_schema",
        name: "reconstruction",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          required: ["html", "css"],
          properties: {
            html: { type: "string", description: "Document HTML5 complet, lié à styles.css" },
            css: { type: "string", description: "Feuille de style complète" },
          },
        },
      },
    },
  });
  let text = "";
  for await (const event of stream) {
    if (event.type === "response.output_text.delta") text += event.delta;
  }
  const parsed = JSON.parse(text) as { html?: unknown; css?: unknown };
  if (typeof parsed.html !== "string" || !parsed.html.trim()) throw new Error("Réponse IA vide");
  return { html: parsed.html, css: typeof parsed.css === "string" ? parsed.css : "" };
}
