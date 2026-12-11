import { describe, expect, it } from "vitest";
import { canApplyStudioPatch, selectionTrail, studioSelection } from "./studio-selection";
import { domTargets, replaceTarget } from "./studio-html";

const html = '<!doctype html><html><head></head><body><main><section class="hero"><h1 class=title>Bonjour &amp; bienvenue</h1><p>Intact</p></section></main></body></html>';
const heading = domTargets(html).find((target) => target.tag === "h1");
if (!heading) throw new Error("Fixture sans titre");
const selected = studioSelection(html, heading.path);

describe("Sélection chirurgicale du Studio", () => {
  it("transmet le fragment source exact sans normaliser les attributs ou entités", () => {
    expect(selected?.expected).toBe('<h1 class=title>Bonjour &amp; bienvenue</h1>');
    expect(selected?.path).toBe("/0/1/0/0/0");
  });
  it("permet de sélectionner les ancêtres main et section dans le fil d’Ariane", () => {
    if (!selected) throw new Error("Sélection absente");
    expect(selectionTrail(html, selected).map((item) => item.tag)).toEqual(["main", "section", "h1"]);
  });
  it("active Appliquer uniquement avec une sélection et un prompt non vide", () => {
    expect(canApplyStudioPatch(selected, html, "Change le titre", false)).toBe(true);
    expect(canApplyStudioPatch(undefined, html, "Change le titre", false)).toBe(false);
    expect(canApplyStudioPatch(selected, html, "  ", false)).toBe(false);
  });
  it("désactive Appliquer pendant le chargement et pour une sélection périmée", () => {
    expect(canApplyStudioPatch(selected, html, "Change le titre", true)).toBe(false);
    expect(canApplyStudioPatch(selected, html.replace("Intact", "Modifié"), "Change le titre", false)).toBe(false);
  });
  it("préserve chaque caractère hors du fragment ciblé", () => {
    if (!selected) throw new Error("Sélection absente");
    const replacement = '<h1 class="title">Nouveau titre</h1>';
    const patched = replaceTarget(html, selected.path, selected.expected, replacement);
    expect(patched.content).toBe(html.slice(0, selected.start) + replacement + html.slice(selected.end));
    expect(html.slice(selected.end)).toContain("<p>Intact</p>");
  });
});