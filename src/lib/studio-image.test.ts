import { describe, expect, it } from "vitest";
import { buildImagePrompt, imageQuality, insertImageIntoFragment } from "./studio-image";

const url = "https://cdn.example.com/a.png";
describe("studio image", () => {
  it("replaces src and alt of an img and drops srcset", () => {
    expect(insertImageIntoFragment('<img class="x" src="old.png" srcset="a 1x" alt="old">', url, "Nouveau")).toBe(`<img class="x" src="${url}" alt="Nouveau">`);
  });
  it("adds a background image to a container without touching its children", () => {
    const out = insertImageIntoFragment('<section style="color: red; background-image: url(old)"><p>Hi</p></section>', url, "x");
    expect(out).toBe(`<section style="color: red; background-image: url('${url}'); background-size: cover; background-position: center"><p>Hi</p></section>`);
  });
  it("rejects non https urls", () => {
    expect(() => insertImageIntoFragment("<div></div>", "javascript:alert(1)", "x")).toThrow();
  });
  it("maps details to quality and asks for transparency", () => {
    expect(imageQuality(0.2)).toBe("low");
    expect(imageQuality(0.9)).toBe("high");
    expect(buildImagePrompt({ prompt: "Un logo", style: "Minimalist Vector", creativity: 0.5, transparent: true, palette: [] })).toContain("fond transparent");
  });
});
