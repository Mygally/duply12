import { parse, parseFragment, type DefaultTreeAdapterMap } from "parse5";

type Element = DefaultTreeAdapterMap["element"];
type Node = DefaultTreeAdapterMap["node"];
export type DomTarget = {
  path: string;
  selector: string;
  label: string;
  tag: string;
  start: number;
  end: number;
  ancestors: string[];
};
const excluded = new Set(["html", "head", "body", "script", "style", "link", "meta", "base", "template", "iframe", "object", "embed"]);
const unsafe = new Set(["script", "iframe", "object", "embed", "base", "meta", "link", "template"]);
const element = (node: Node): node is Element => "tagName" in node;

function labelFor(node: Element) {
  const classes = node.attrs.find((a) => a.name === "class")?.value ?? "";
  const names: Record<string, string> = { section: "Section", header: "En-tête", footer: "Pied de page", nav: "Navigation", main: "Contenu", button: "Bouton", a: "Lien", img: "Image", p: "Paragraphe", div: /grid/.test(classes) ? "Grille" : /card/.test(classes) ? "Carte" : "Conteneur" };
  const name = /^h[1-6]$/.test(node.tagName) ? `Titre ${node.tagName.toUpperCase()}` : names[node.tagName] ?? node.tagName;
  const text = node.attrs.find((a) => ["aria-label", "alt", "id"].includes(a.name))?.value;
  function visibleText(child: Node): string {
    if ("value" in child && child.nodeName === "#text") return child.value;
    if (element(child) && unsafe.has(child.tagName)) return "";
    return "childNodes" in child ? child.childNodes.map(visibleText).join(" ") : "";
  }
  const detail = text || visibleText(node).replace(/\s+/g, " ").trim();
  return detail ? `${name} · ${detail.slice(0, 50)}` : name;
}

/** Paths match browser element-child order; offsets always reference the untouched source. */
export function domTargets(html: string): DomTarget[] {
  const doc = parse(html, { sourceCodeLocationInfo: true });
  const targets: DomTarget[] = [];
  function visit(node: Node, path: string, selector: string, ancestors: string[]) {
    if (!("childNodes" in node)) return;
    const children = node.childNodes.filter(element);
    children.forEach((child, index) => {
      const nextPath = `${path}/${index}`;
      const nextSelector = selector ? `${selector} > ${child.tagName}:nth-child(${index + 1})` : child.tagName;
      const loc = child.sourceCodeLocation;
      const selectable = !excluded.has(child.tagName) && loc != null && loc.endOffset > loc.startOffset;
      if (selectable) targets.push({ path: nextPath, selector: nextSelector, label: labelFor(child), tag: child.tagName, start: loc.startOffset, end: loc.endOffset, ancestors });
      if (!unsafe.has(child.tagName) && child.tagName !== "style") visit(child, nextPath, nextSelector, selectable ? [...ancestors, nextPath] : ancestors);
    });
  }
  visit(doc, "", "", []);
  return targets;
}

export function immediateContext(html: string, target: DomTarget) {
  const parentPath = target.ancestors.at(-1);
  const parent = domTargets(html).find((t) => t.path === parentPath);
  if (!parent) return target.tag;
  const fragment = html.slice(parent.start, parent.end);
  return `${fragment.slice(0, fragment.indexOf(">") + 1)} … [fragment ciblé] … </${parent.tag}>`;
}

function assertSafeTree(node: Node) {
  if (element(node)) {
    if (unsafe.has(node.tagName)) throw new Error("Le fragment contient un élément actif interdit.");
    for (const attr of node.attrs) {
      if (/^on/i.test(attr.name) || attr.name === "srcdoc" || attr.name.startsWith("data-replier-") || /(?:javascript|vbscript)\s*:/i.test(attr.value.replace(/[\u0000-\u0020]/g, ""))) throw new Error("Le fragment contient un attribut interdit.");
    }
  }
  if ("childNodes" in node) node.childNodes.forEach(assertSafeTree);
}

export function replaceTarget(html: string, path: string, expected: string, replacement: string) {
  const target = domTargets(html).find((t) => t.path === path);
  if (!target || html.slice(target.start, target.end) !== expected) throw new Error("La sélection a changé. Sélectionnez à nouveau l’élément.");
  const fragment = replacement.trim();
  if (!fragment || fragment.length > 100_000) throw new Error("Le fragment retourné est vide ou trop volumineux.");
  const tree = parseFragment(fragment);
  assertSafeTree(tree);
  const roots = tree.childNodes.filter(element);
  if (roots.length !== 1 || roots[0]?.tagName !== target.tag) throw new Error("L’IA doit conserver un seul élément racine et son type.");
  const content = html.slice(0, target.start) + fragment + html.slice(target.end);
  const next = domTargets(content).find((t) => t.path === path);
  if (!next || content.slice(next.start, next.end) !== fragment) throw new Error("Le fragment ne respecte pas la structure de la page.");
  return { content, fragment, start: target.start };
}

export type PatchMetadata = { fileId: string; start: number; beforeHash: string; afterHash: string; order: number };
export type PatchRecord = { id: string; status: string; previous_html: string | null; patched_html: string | null; highlight_zone: unknown; prompt: string; target_selector: string | null; created_at: string };

export function patchMetadata(value: unknown): PatchMetadata | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v["fileId"] !== "string" || typeof v["start"] !== "number" || !Number.isInteger(v["start"]) || v["start"] < 0 || typeof v["beforeHash"] !== "string" || typeof v["afterHash"] !== "string" || typeof v["order"] !== "number") return null;
  return { fileId: v["fileId"], start: v["start"], beforeHash: v["beforeHash"], afterHash: v["afterHash"], order: v["order"] };
}

export async function documentHash(html: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(html));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function historyTarget(rows: PatchRecord[], hash: string, fileId: string, direction: "undo" | "redo") {
  return rows.filter((row) => {
    const m = patchMetadata(row.highlight_zone);
    return m?.fileId === fileId && row.status === (direction === "undo" ? "applied" : "undone") && (direction === "undo" ? m.afterHash : m.beforeHash) === hash;
  }).sort((a, b) => {
    const first = patchMetadata(a.highlight_zone)?.order ?? 0;
    const second = patchMetadata(b.highlight_zone)?.order ?? 0;
    return direction === "undo" ? second - first : first - second;
  })[0];
}

export async function replayPatch(html: string, row: PatchRecord, direction: "undo" | "redo") {
  const m = patchMetadata(row.highlight_zone);
  const old = direction === "undo" ? row.patched_html : row.previous_html;
  const next = direction === "undo" ? row.previous_html : row.patched_html;
  if (!m || old == null || next == null || await documentHash(html) !== (direction === "undo" ? m.afterHash : m.beforeHash) || html.slice(m.start, m.start + old.length) !== old) throw new Error("La page a changé. Cette modification ne peut plus être réappliquée.");
  const content = html.slice(0, m.start) + next + html.slice(m.start + old.length);
  if (await documentHash(content) !== (direction === "undo" ? m.beforeHash : m.afterHash)) throw new Error("Historique incohérent : aucune modification appliquée.");
  return content;
}