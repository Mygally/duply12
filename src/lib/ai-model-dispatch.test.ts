import { beforeEach, describe, expect, it, vi } from "vitest";
import { aiModelIds } from "./ai-models";

const gateway = vi.hoisted(() => ({ stream: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ streamResponse: gateway.stream }));
import { reconstructCode } from "./reconstruct.server";
import { generateFragment } from "./studio.server";

beforeEach(() => gateway.stream.mockReset());

describe("Transmission réelle du choix aux appels IA", () => {
  it.each(aiModelIds)("reconstruit avec %s sans substitution", async (model) => {
    gateway.stream.mockImplementation(async function* () {
      yield { type: "response.output_text.delta", delta: JSON.stringify({ html: "<main>Petit site</main>", css: "main{color:red}" }) };
    });
    expect(await reconstructCode("<main>Petit site</main>", "", "https://example.com", model)).toEqual({ html: "<main>Petit site</main>", css: "main{color:red}" });
    expect(gateway.stream).toHaveBeenCalledOnce();
    expect(gateway.stream).toHaveBeenCalledWith(expect.objectContaining({ model, reasoning: { effort: "low" }, text: expect.objectContaining({ format: expect.objectContaining({ strict: true, type: "json_schema" }) }) }));
  });
  it.each(aiModelIds)("retouche avec %s sans substitution", async (model) => {
    gateway.stream.mockImplementation(async function* () {
      yield { type: "response.output_text.delta", delta: '{"html":"<h1>Après</h1>"}' };
    });
    expect(await generateFragment("<h1>Avant</h1>", "", "", "Remplace Avant par Après", "Modifier par texte", model)).toBe("<h1>Après</h1>");
    expect(gateway.stream).toHaveBeenCalledOnce();
    expect(gateway.stream).toHaveBeenCalledWith(expect.objectContaining({ model }));
  });
  it("ne relance pas sur Astra lorsqu’un appel Luna échoue", async () => {
    gateway.stream.mockImplementation(async function* () {
      throw new Error("Indisponible");
    });
    await expect(reconstructCode("<main>Site</main>", "", "https://example.com", "openai/gpt-6-luna")).rejects.toMatchObject({ message: "Indisponible" });
    expect(gateway.stream).toHaveBeenCalledOnce();
  });
});