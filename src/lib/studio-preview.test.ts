import { describe, expect, it } from "vitest";
import { annotatePreview, sectionSelection, selectionFromElement } from "./studio-preview";

describe("Correspondances du rendu avec la source", () => {
  it("sélectionne le code actuel d’une section identifiée après modification", () => {
    const html = '<main><section id="hero"><h1>Nouveau titre</h1></section></main>';
    expect(sectionSelection(html, { dom_selector: "#hero", section_key: "hero", raw_html: '<section id="hero"><h1>Ancien titre</h1></section>' })?.expected).toBe('<section id="hero"><h1>Nouveau titre</h1></section>');
  });
  it("retrouve une section par son contenu unique si l’IA a retiré son identifiant", () => {
    const html = '<main><section><h1>Offre</h1></section><section><p>Contact</p></section></main>';
    expect(sectionSelection(html, { dom_selector: "#hero", section_key: "hero", raw_html: '<section id="hero"><h1>Offre</h1></section>' })?.expected).toBe('<section><h1>Offre</h1></section>');
  });
  it("refuse une correspondance ambiguë plutôt que modifier une autre section", () => {
    expect(sectionSelection('<main><section>Offre</section><section>Offre</section></main>', { dom_selector: "[", section_key: "hero", raw_html: '<section>Offre</section>' })).toBeUndefined();
  });
  it("conserve le fragment exact quand le navigateur insère un tbody", () => {
    const html = '<table><tr><td class=price>10 &amp; 20</td></tr></table>';
    const doc = new DOMParser().parseFromString(annotatePreview(html), "text/html");
    expect(doc.querySelector("tbody")).not.toBeNull();
    expect(selectionFromElement(html, doc.querySelector("td"))?.expected).toBe('<td class=price>10 &amp; 20</td>');
    expect(html).not.toContain("data-replier-target");
  });
});