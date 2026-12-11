import { describe, expect, it } from "vitest";
import { extractBrandColors, rectangle, rethemeDocument, zoneTarget } from "./studio-brand";
import { documentHash, replayPatch } from "./studio-html";

describe("Phase 6 : zone et marque", () => {
  it("normalise le rectangle dans les deux sens et choisit le plus petit conteneur couvrant la zone", () => {
    const box = rectangle({ x: 90, y: 80 }, { x: 10, y: 20 });
    expect(box).toEqual({ x: 10, y: 20, width: 80, height: 60 });
    const target = zoneTarget({ ...box, viewportWidth: 1440, viewportHeight: 384 }, [
      { id: "page", rect: { x: 0, y: 0, width: 1440, height: 384 } },
      { id: "section", rect: { x: 0, y: 0, width: 100, height: 100 } },
      { id: "titre", rect: { x: 40, y: 30, width: 20, height: 30 } },
    ]);
    expect(target?.id).toBe("section");
    expect(zoneTarget({ ...box, x: 2000, viewportWidth: 1440, viewportHeight: 384 }, [])).toBeUndefined();
  });
  it("extrait les couleurs des styles uniquement et regroupe les hex courts", () => {
    expect(extractBrandColors('<p style="color:#abc;background:#aabbcc">#123456</p><script>const c="#000000"</script>', 'a{color:#ABC}')).toEqual([{ color: "#aabbcc", count: 3 }]);
  });
  it("remplace simultanément les couleurs sans changer texte, scripts ou URL", () => {
    const html = '<style>p{color:#abc;background:#000000;background-image:url(/img#abc)}</style><p style="color:#abc">#abc</p><script>"#abc"</script>';
    expect(rethemeDocument(html, "", [{ from: "#aabbcc", to: "#000000" }, { from: "#000000", to: "#ffffff" }])).toBe('<style>p{color:#000000;background:#ffffff;background-image:url(/img#abc)}</style><p style="color:#000000">#abc</p><script>"#abc"</script>');
  });
  it("applique les styles externes après les styles initiaux et rejette les valeurs invalides", () => {
    const result = rethemeDocument('<html><head></head><body><p>Texte</p></body></html>', 'p{color:#abc}', [{ from: "#abc", to: "#112233" }]);
    expect(result).toContain('<style data-replier-brand>\np{color:#112233}\n</style></head>');
    expect(() => rethemeDocument(result, "", [{ from: "#112233", to: "red;display:none" }])).toThrow();
    expect(() => rethemeDocument(result, "", [{ from: "#ffffff", to: "#112233" }])).toThrow();
  });
  it("annule et rétablit le re-theming avec le même historique que les retouches", async () => {
    const before = '<p style="color:#abc">Texte</p>';
    const after = rethemeDocument(before, "", [{ from: "#abc", to: "#112233" }]);
    const row = { id: "theme", status: "applied", previous_html: before, patched_html: after, prompt: "Palette", target_selector: "html", created_at: "", highlight_zone: { fileId: "file", start: 0, order: 1, beforeHash: await documentHash(before), afterHash: await documentHash(after) } };
    expect(await replayPatch(after, row, "undo")).toBe(before);
    expect(await replayPatch(before, row, "redo")).toBe(after);
  });
});
