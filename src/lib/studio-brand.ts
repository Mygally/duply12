import { parse, type DefaultTreeAdapterMap } from "parse5";

export type HighlightZone = { x: number; y: number; width: number; height: number; viewportWidth: number; viewportHeight: number };
export type BrandColor = { color: string; count: number };
export type ColorChange = { from: string; to: string };
const colors = /#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi;
export function normalizeColor(value: string) {
  const v = value.toLowerCase().trim();
  if (/^#[\da-f]{3,4}$/.test(v)) return "#" + [...v.slice(1)].map((c) => c + c).join("");
  return v.replace(/\s+/g, "");
}
// Source locations keep all non-style HTML (including URLs, text and scripts) untouched.
function styleRanges(html: string) {
  const ranges: { start: number; end: number }[] = [];
  const visit = (node: DefaultTreeAdapterMap["node"]) => {
    if ("tagName" in node) {
      const loc = node.sourceCodeLocation;
      if (node.tagName === "style" && loc?.startTag && loc.endTag) ranges.push({ start: loc.startTag.endOffset, end: loc.endTag.startOffset });
      const attr = loc?.attrs?.["style"];
      if (attr) ranges.push({ start: attr.startOffset, end: attr.endOffset });
      if (["script", "template"].includes(node.tagName)) return;
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  };
  parse(html, { sourceCodeLocationInfo: true }).childNodes.forEach(visit);
  return ranges;
}
function cssColors(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\([^)]*\)/gi, "").match(colors) ?? [];
}
export function extractBrandColors(html: string, css: string): BrandColor[] {
  const counts = new Map<string, number>();
  const styles = styleRanges(html).map((r) => html.slice(r.start, r.end)).join("\n");
  for (const value of cssColors(styles + "\n" + css)) {
    const color = normalizeColor(value);
    counts.set(color, (counts.get(color) ?? 0) + 1);
  }
  return [...counts].map(([color, count]) => ({ color, count })).sort((a, b) => b.count - a.count).slice(0, 16);
}
function replaceColors(css: string, changes: ColorChange[]) {
  const mapping = new Map(changes.map((c) => [normalizeColor(c.from), c.to]));
  // Protect URLs and comments; replacements are simultaneous, never cascading.
  return css.replace(/url\([^)]*\)|\/\*[\s\S]*?\*\/|#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{4}\b|#[\da-f]{3}\b|rgba?\([^)]*\)|hsla?\([^)]*\)/gi, (value) => mapping.get(normalizeColor(value)) ?? value);
}
export function rethemeDocument(html: string, css: string, changes: ColorChange[]) {
  if (!changes.length || changes.some((c) => !/^#[\da-f]{6}$/i.test(c.to) || !cssColors(c.from).some((v) => normalizeColor(v) === normalizeColor(c.from)))) throw new Error("Choisissez des couleurs valides.");
  const available = extractBrandColors(html, css).map((c) => c.color);
  if (changes.some((c) => !available.includes(normalizeColor(c.from)))) throw new Error("La palette a changé. Rechargez les couleurs.");
  let result = html;
  for (const range of styleRanges(html).sort((a, b) => b.start - a.start)) result = result.slice(0, range.start) + replaceColors(result.slice(range.start, range.end), changes) + result.slice(range.end);
  const external = replaceColors(css, changes);
  if (external !== css) {
    const style = `<style data-replier-brand>\n${external.replace(/<\/style/gi, "<\\/style")}\n</style>`;
    result = /<\/head\s*>/i.test(result) ? result.replace(/<\/head\s*>/i, (end) => style + end) : style + result;
  }
  return result;
}
export function rectangle(start: { x: number; y: number }, end: { x: number; y: number }) {
  return { x: Math.min(start.x, end.x), y: Math.min(start.y, end.y), width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y) };
}
export function zoneTarget<T extends { rect: { x: number; y: number; width: number; height: number } }>(zone: HighlightZone, targets: T[]) {
  const x = zone.x + zone.width / 2, y = zone.y + zone.height / 2;
  return targets.filter(({ rect: r }) => r.width > 0 && r.height > 0 && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height)
    .sort((a, b) => {
      const covers = (r: T["rect"]) => r.x <= zone.x && r.y <= zone.y && r.x + r.width >= zone.x + zone.width && r.y + r.height >= zone.y + zone.height;
      return Number(covers(b.rect)) - Number(covers(a.rect)) || a.rect.width * a.rect.height - b.rect.width * b.rect.height;
    })[0];
}
