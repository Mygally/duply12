import { domTargets, type DomTarget } from "./studio-html";

export type StudioSelection = DomTarget & { expected: string; document: string };

/** Use original source offsets, never browser outerHTML (which normalizes markup). */
export function studioSelection(html: string, path: string): StudioSelection | undefined {
  const target = domTargets(html).find((item) => item.path === path);
  return target ? { ...target, expected: html.slice(target.start, target.end), document: html } : undefined;
}

export function selectionTrail(html: string, selected: StudioSelection): StudioSelection[] {
  return [...selected.ancestors, selected.path]
    .map((path) => studioSelection(html, path))
    .filter((target): target is StudioSelection => target !== undefined);
}

export function canApplyStudioPatch(selection: StudioSelection | undefined, html: string, prompt: string, busy: boolean) {
  return !busy && selection !== undefined && selection.document === html &&
    selection.expected.length <= 80_000 && prompt.trim().length > 0 && prompt.trim().length <= 4000;
}