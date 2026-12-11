import { useEffect, useMemo, useRef, useState, type ComponentProps } from "react";
import { domTargets } from "@/lib/studio-html";
import { studioSelection, type StudioSelection } from "@/lib/studio-selection";
import { annotatePreview, neutralizeLinks } from "@/lib/studio-preview";

import { rectangle, zoneTarget, type HighlightZone } from "@/lib/studio-brand";

export function InspectionPreview({ html, srcDoc, selection, onSelect, zoneMode = false, onZone, ...props }: {
  zoneMode?: boolean;
  onZone?: (zone: HighlightZone | undefined) => void;
  html: string;
  srcDoc: string;
  selection: StudioSelection | undefined;
  onSelect: (selection: StudioSelection) => void;
} & Omit<ComponentProps<"iframe">, "onSelect" | "srcDoc" | "sandbox" | "onLoad">) {
  const [drawn, setDrawn] = useState<ReturnType<typeof rectangle>>();
  const start = useRef<{ x: number; y: number } | undefined>(undefined);
  useEffect(() => { setDrawn(undefined); }, [html, srcDoc, zoneMode]);
  const frame = useRef<HTMLIFrameElement>(null);
  const inspectedDoc = useMemo(() => neutralizeLinks(srcDoc.startsWith(html) ? annotatePreview(html) + srcDoc.slice(html.length) : annotatePreview(srcDoc)), [html, srcDoc]);
  const marker = useRef<HTMLStyleElement | undefined>(undefined);
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const current = useRef({ html, onSelect });
  current.current = { html, onSelect };

  useEffect(() => () => cleanup.current?.(), []);
  useEffect(() => {
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const outline = marker.current;
    if (outline) outline.textContent = selection?.document === html
      ? `${selection.selector}, [data-replier-target="${selection.path}"] { outline: 2px solid var(--replier-inspector-color) !important; outline-offset: 2px !important; }`
      : "";
    if (selection?.document === html) doc.querySelector(`[data-replier-target="${selection.path}"]`)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [html, selection]);

  function inspect() {
    cleanup.current?.();
    const doc = frame.current?.contentDocument;
    if (!doc || !frame.current) return;
    const style = doc.createElement("style");
    const hover = doc.createElement("style");
    marker.current = style;
    doc.documentElement.style.setProperty("--replier-inspector-color", getComputedStyle(frame.current).getPropertyValue("--primary"));
    doc.head.append(hover, style);
    if (selection?.document === html) style.textContent = `${selection.selector}, [data-replier-target="${selection.path}"] { outline: 2px solid var(--replier-inspector-color) !important; outline-offset: 2px !important; }`;
    const targets = domTargets(current.current.html);
    const mapped = new Map<Element, (typeof targets)[number]>();
    for (const target of targets) {
      const element = doc.querySelector(`[data-replier-target="${target.path}"]`) ?? doc.querySelector(target.selector);
      if (element) mapped.set(element, target);
    }
    function targetFor(node: Element | null) {
      while (node) {
        const target = mapped.get(node);
        if (target) return target;
        node = node.parentElement;
      }
      return undefined;
    }
    const move = (event: MouseEvent) => {
      const node = event.target as Element | null;
      const target = node?.nodeType === 1 ? targetFor(node) : undefined;
      hover.textContent = target ? `${target.selector}, [data-replier-target="${target.path}"] { outline: 1px dashed var(--replier-inspector-color) !important; outline-offset: 2px !important; cursor: pointer !important; }` : "";
    };
    const leave = () => { hover.textContent = ""; };
    const click = (event: MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      const node = event.target as Element | null;
      if (!node || node.nodeType !== 1) return;
      const source = current.current.html;
      const target = targetFor(node);
      const next = target && studioSelection(source, target.path);
      if (next) current.current.onSelect(next);
    };
    const submit = (event: Event) => event.preventDefault();
    doc.addEventListener("click", click, true);
    doc.addEventListener("submit", submit, true);
    doc.addEventListener("mousemove", move, true);
    doc.addEventListener("mouseleave", leave, true);
    cleanup.current = () => {
      doc.removeEventListener("click", click, true);
      doc.removeEventListener("submit", submit, true);
      doc.removeEventListener("mousemove", move, true);
      doc.removeEventListener("mouseleave", leave, true);
      hover.remove();
      style.remove();
    };
  }

  // Parent-only inspection: same-origin access is allowed, scripts/forms/popups are not.
  return <div className="relative w-full">
    <iframe {...props} ref={frame} sandbox="allow-same-origin" srcDoc={inspectedDoc} onLoad={inspect} />
    {zoneMode && <div role="application" aria-label="Tracer une zone sur l’aperçu" tabIndex={0} className="absolute inset-0 touch-none cursor-crosshair"
      onKeyDown={(e) => { if (e.key === "Escape") { start.current = undefined; setDrawn(undefined); onZone?.(undefined); } }}
      onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); start.current = { x: e.clientX - r.left, y: e.clientY - r.top }; setDrawn(undefined); onZone?.(undefined); e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => { if (!start.current) return; const r = e.currentTarget.getBoundingClientRect(); setDrawn(rectangle(start.current, { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) })); }}
      onPointerCancel={() => { start.current = undefined; setDrawn(undefined); onZone?.(undefined); }}
      onPointerUp={(e) => {
        const doc = frame.current?.contentDocument, win = frame.current?.contentWindow;
        const r = e.currentTarget.getBoundingClientRect();
        const origin = start.current; start.current = undefined;
        if (!origin || !doc || !win) return;
        const box = rectangle(origin, { x: Math.max(0, Math.min(r.width, e.clientX - r.left)), y: Math.max(0, Math.min(r.height, e.clientY - r.top)) });
        if (box.width < 4 || box.height < 4) {
          const element = doc.elementFromPoint?.(origin.x, origin.y);
          const path = element?.closest("[data-replier-target]")?.getAttribute("data-replier-target");
          const next = path ? studioSelection(html, path) : undefined;
          if (next) onSelect(next);
          setDrawn(undefined); onZone?.(undefined); return;
        }
        const zone = { ...box, x: box.x + win.scrollX, y: box.y + win.scrollY, viewportWidth: win.innerWidth, viewportHeight: win.innerHeight };
        const targets = domTargets(html).flatMap((target) => { const el = doc.querySelector(`[data-replier-target="${target.path}"]`) ?? doc.querySelector(target.selector); if (!el) return []; const b = el.getBoundingClientRect(); return [{ target, rect: { x: b.x + win.scrollX, y: b.y + win.scrollY, width: b.width, height: b.height } }]; });
        const match = zoneTarget(zone, targets);
        const next = match && studioSelection(html, match.target.path);
        if (next) { onSelect(next); onZone?.(zone); setDrawn(box); } else { setDrawn(undefined); onZone?.(undefined); }
      }}>
      {drawn && <div className="pointer-events-none absolute border-2 border-primary bg-primary/15" style={{ left: drawn.x, top: drawn.y, width: drawn.width, height: drawn.height }} />}
    </div>}
  </div>;
}