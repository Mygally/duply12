import { describe, expect, it } from "vitest";
import { aiModelSchema } from "./ai-models";

describe("Choix des modèles GPT-6", () => {
  it.each(["openai/gpt-6-sol", "openai/gpt-6.1-terra", "openai/gpt-6-luna", "openai/gpt-6-astra"])("conserve le modèle choisi %s", (model) => {
    expect(aiModelSchema.parse(model)).toBe(model);
  });
  it("utilise Sol uniquement quand aucun modèle n’est fourni", () => {
    expect(aiModelSchema.parse(undefined)).toBe("openai/gpt-6-sol");
  });
  it("refuse un modèle inconnu au lieu de basculer sur Astra", () => {
    expect(aiModelSchema.safeParse("openai/inconnu").success).toBe(false);
  });
});