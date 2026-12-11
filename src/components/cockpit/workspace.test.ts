import { describe, expect, it } from "vitest";
import { isWorkspacePanelVisible } from "./workspace";

describe("Vues de travail complètes", () => {
  it("garde le site et le studio de création accessibles ensemble", () => {
    expect(isWorkspacePanelVisible("preview", "preview", true)).toBe(true);
    expect(isWorkspacePanelVisible("creation-studio", "preview", true)).toBe(true);
    expect(isWorkspacePanelVisible("code", "preview", true)).toBe(false);
  });
  it("garde le site accessible depuis la génération d’images", () => {
    expect(isWorkspacePanelVisible("preview", "image-studio", true)).toBe(true);
    expect(isWorkspacePanelVisible("image-studio", "image-studio", true)).toBe(true);
    expect(isWorkspacePanelVisible("creation-studio", "image-studio", true)).toBe(false);
  });
  it("permet à chaque autre panneau de travailler seul en pleine page", () => {
    for (const panel of ["code", "Sections détectées", "Structure", "Éléments", "Médias", "Couleurs", "Polices", "Rapport"]) {
      expect(isWorkspacePanelVisible(panel, panel, true)).toBe(true);
      expect(isWorkspacePanelVisible("preview", panel, true)).toBe(false);
    }
  });
  it("masque les outils sans masquer le site", () => {
    expect(isWorkspacePanelVisible("creation-studio", "preview", false)).toBe(false);
    expect(isWorkspacePanelVisible("preview", "preview", false)).toBe(true);
  });
});