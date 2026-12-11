import { AiModelSelect } from "./ai-model-select";
import { defaultAiModel, type AiModel } from "@/lib/ai-models";
import { extractBrandColors, type HighlightZone, type ColorChange } from "@/lib/studio-brand";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { applyStudioPatch, getStudioState, moveStudioHistory, type StudioResult } from "@/lib/studio.functions";
import { generateStudioImage } from "@/lib/image-studio.functions";
import { imageContext, imageFormats, imageStyles, type ImageFormat } from "@/lib/studio-image";
import { canApplyStudioPatch, type StudioSelection } from "@/lib/studio-selection";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Image,
  Layers,
  MousePointer2,
  Palette,
  Plus,
  Sparkles,
  Square,
  Type,
  Video,
  WandSparkles,
  Upload,
  Loader2,
  Undo2,
  Redo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { EmptyState, IconButton, Panel, fieldClass } from "./shared";
import { cn } from "@/lib/utils";

const modes = [
  {
    label: "Modifier par texte",
    description: "Décrire les changements",
    icon: WandSparkles,
    color: "text-info bg-info/15 border-info/40",
  },
  {
    label: "Générer une image",
    description: "Créer une image avec l’IA",
    icon: Image,
    color: "text-success bg-success/15 border-success/40",
  },
  {
    label: "Ajouter un élément",
    description: "Section, bouton, icône…",
    icon: Plus,
    color: "text-warning bg-warning/15 border-warning/40",
  },
  {
    label: "Modifier le style",
    description: "Couleurs, polices, espaces",
    icon: Palette,
    color: "text-pink bg-pink/15 border-pink/40",
  },
];
const tools = [
  { label: "Texte", icon: Type },
  { label: "Image", icon: Image },
  { label: "Bouton", icon: Square },
  { label: "Icône", icon: Sparkles },
  { label: "Vidéo", icon: Video },
  { label: "Section", icon: Layers },
];

type StudioSuccess = Extract<StudioResult, { ok: true }>;

export function CreationStudio({ model: selectedModel, onModelChange, projectId, fileId, version, html, css = "", zone, selection, onContent }: {
  model?: AiModel;
  onModelChange?: (model: AiModel) => void;
  projectId: string;
  fileId: string | undefined;
  version: number | undefined;
  css?: string;
  zone?: HighlightZone | undefined;
  html: string;
  selection: StudioSelection | undefined;
  onContent: (result: StudioSuccess) => void;
}) {
  const [localModel, setLocalModel] = useState<AiModel>(defaultAiModel);
  const model = selectedModel ?? localModel;
  const changeModel = onModelChange ?? setLocalModel;
  const qc = useQueryClient();
  const readState = useServerFn(getStudioState);
  const applyPatch = useServerFn(applyStudioPatch);
  const moveHistory = useServerFn(moveStudioHistory);
  const state = useQuery({
    queryKey: ["studio-state", projectId, fileId, version],
    enabled: Boolean(fileId),
    retry: false,
    queryFn: async () => {
      const result = await readState({ data: { projectId } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
  });
  useEffect(() => {
    if (state.data) onContent(state.data);
  }, [state.data, onContent]);
  const palette = extractBrandColors(html, css);
  const [draft, setDraft] = useState<Record<string, string>>({});
  useEffect(() => { setDraft({}); }, [html, css]);
  const changes: ColorChange[] = palette.flatMap(({ color }) => {
    const replacement = draft[color];
    return replacement && replacement !== color ? [{ from: color, to: replacement }] : [];
  });
  const [notice, setNotice] = useState("");
  const mutation = useMutation({
    mutationFn: async (direction: "apply" | "undo" | "redo" | "theme") => {
      const workspace = state.data;
      if (!workspace || workspace.content !== html) throw new Error("Rechargez le Studio avant de continuer.");
      const data = { projectId, fileId: workspace.fileId, version: workspace.version };
      let result: StudioResult;
      if (direction === "theme") {
        result = await applyPatch({ data: { ...data, path: "/0", expected: "page", prompt: "Appliquer la palette de marque à la page", mode: "Palette de marque", changes } });
      } else if (direction === "apply") {
        if (!selection || !canApplyStudioPatch(selection, html, prompt, false)) throw new Error("Sélectionnez à nouveau un élément et saisissez votre demande.");
        if (mode === "Générer une image") throw new Error("Utilisez le studio d’images pour cette action.");
        result = await applyPatch({ data: { ...data, path: selection.path, expected: selection.expected, prompt: prompt.trim(), model, ...(zone ? { zone } : {}), mode: mode as "Modifier par texte" | "Modifier le style" | "Ajouter un élément" } });
      } else {
        result = await moveHistory({ data: { ...data, direction } });
      }
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onMutate: () => setNotice(""),
    onSuccess: (result, direction) => {
      qc.setQueryData(["studio-state", projectId, result.fileId, result.version], result);
      onContent(result);
      setNotice((direction === "apply" || direction === "theme") ? "Modifications enregistrées." : direction === "undo" ? "Modification annulée." : "Modification rétablie.");
      if (direction === "apply") setPrompt("");
      void qc.invalidateQueries({ queryKey: ["project-history", projectId] });
    },
    onError: () => {
      void state.refetch();
      void qc.invalidateQueries({ queryKey: ["project-code", projectId] });
    },
  });
  const busy = mutation.isPending || state.isFetching;
  const [mode, setMode] = useState("Modifier par texte");
  const [tool, setTool] = useState("Texte");
  const [prompt, setPrompt] = useState("");
  const [reference, setReference] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  return (
    <Panel
      id="creation-studio"
      title="Studio de création"
      className="@container"
      actions={
        <div className="flex items-center gap-1">
          <IconButton label="Annuler" icon={Undo2} disabled={busy || !state.data?.state.canUndo} onClick={() => mutation.mutate("undo")} />
          <IconButton label="Rétablir" icon={Redo2} disabled={busy || !state.data?.state.canRedo} onClick={() => mutation.mutate("redo")} />
          <span className="flex items-center gap-1 text-xs text-accent"><Sparkles className="size-3.5" /> Lovable AI</span>
        </div>
      }
    >
      <div className="grid gap-4 p-3 @3xl:grid-cols-[250px_minmax(0,1fr)]">
        <div className="grid grid-cols-2 gap-2">
          {modes.map(({ label, description, icon: Icon, color }) => (
            <Button
              key={label}
              variant="outline"
              aria-pressed={mode === label}
              onClick={() => setMode(label)}
              className={cn(
                "h-auto min-h-20 justify-start whitespace-normal p-2 text-left",
                mode === label && "border-primary ring-1 ring-primary/30",
              )}
            >
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md border",
                  color,
                )}
              >
                <Icon className="size-4" />
              </span>
              <span>
                <span className="block text-xs">{label}</span>
                <span className="mt-1 block text-[10px] font-normal leading-snug text-muted-foreground">
                  {description}
                </span>
              </span>
            </Button>
          ))}
        </div>
        <div className="min-w-0 space-y-3">
          <AiModelSelect label="Modèle IA du Studio" value={model} onChange={changeModel} disabled={busy} />
          <div role="toolbar" aria-label="Élément à modifier" className="flex flex-wrap gap-1">
            {tools.map(({ label, icon: Icon }) => (
              <Button
                key={label}
                variant="ghost"
                size="sm"
                aria-pressed={tool === label}
                onClick={() => setTool(label)}
                className={cn(
                  "h-11 flex-col gap-1 px-2 text-[10px]",
                  tool === label && "bg-secondary text-primary",
                )}
              >
                <Icon />
                {label}
              </Button>
            ))}
          </div>
          <label htmlFor="studio-prompt" className="block text-xs text-muted-foreground">
            Que souhaitez-vous modifier ?
          </label>
          <textarea
            id="studio-prompt"
            value={prompt}
            maxLength={4000}
            disabled={mutation.isPending}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Décrivez vos modifications…"
            className="min-h-24 w-full resize-y rounded-md border border-input bg-secondary/40 p-3 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <MousePointer2 className="size-3" />
              <span className="break-words">Sélection : {selection ? `${selection.tag.toUpperCase()} · ${selection.label}` : "aucun élément"}{zone && ` · Zone ${Math.round(zone.width)} × ${Math.round(zone.height)} px`}</span>
            </span>
            <input
              ref={fileInput}
              disabled
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Image de référence"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && !file.type.startsWith("image/")) {
                  setFileError("Choisissez une image.");
                  return;
                }
                setFileError("");
                setReference(file ?? null);
              }}
            />
            <Button
              variant="secondary"
              size="sm"
              disabled
              title="Image de référence non disponible pour les retouches de texte"
              onClick={() => fileInput.current?.click()}
              className="max-w-full"
            >
              <Upload />
              <span className="truncate">{reference?.name ?? "Image de référence"}</span>
            </Button>
          </div>
          {fileError && (
            <p role="alert" className="text-xs text-destructive">
              {fileError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1 text-xs">
              {state.isFetching && <p role="status" className="text-muted-foreground">Chargement du Studio…</p>}
              {state.isError && <div role="alert" className="text-destructive">{state.error.message} <Button size="sm" variant="ghost" onClick={() => void state.refetch()}>Réessayer</Button></div>}
              {mutation.isError && <p role="alert" className="text-destructive">{mutation.error.message}</p>}
              {notice && <p role="status" className="text-success">{notice}</p>}
            </div>
            <Button disabled={!state.data || state.data.content !== html || mode === "Générer une image" || !canApplyStudioPatch(selection, html, prompt, busy)} size="sm" onClick={() => mutation.mutate("apply")}>
              {mutation.isPending ? "Enregistrement…" : "Appliquer les modifications"}
              {mutation.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <ArrowRight />}
            </Button>
          </div>
        </div>
      </div>
      <div className="space-y-3 border-t border-border p-3">
        <h3 className="flex items-center gap-2 text-sm font-medium"><Palette className="size-4 text-primary" />Palette de marque</h3>
        <p className="text-xs text-muted-foreground">Couleurs du HTML et des styles du clone, classées par fréquence. Remplacement sur toute la page, sans appel IA ; Annuler et Rétablir restent disponibles.</p>
        {!palette.length && <p className="text-xs text-muted-foreground">Aucune couleur explicite détectée dans les styles disponibles.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {palette.map(({ color, count }, index) => <label key={color} className="flex min-w-0 items-center gap-2 rounded-md border border-border p-2 text-xs">
            <input type="color" aria-label={`Nouvelle couleur ${index + 1}`} value={draft[color] ?? (/^#[\da-f]{6}$/i.test(color) ? color : "#000000")} disabled={busy} onChange={(e) => setDraft({ ...draft, [color]: e.target.value })} className="size-8 shrink-0 cursor-pointer" />
            <span className="min-w-0"><span className="block truncate" title={color}>{color}</span><span className="text-muted-foreground">{count} occurrence{count > 1 ? "s" : ""}{draft[color] && ` → ${draft[color]}`}</span></span>
          </label>)}
        </div>
        <Button size="sm" disabled={busy || !changes.length || !state.data || state.data.content !== html} onClick={() => mutation.mutate("theme")}>Appliquer la palette à la page</Button>
      </div>
    </Panel>
  );
}

export function ImageStudio({ projectId, fileId, version, html, css = "", selection, onContent }: {
  projectId: string;
  fileId: string | undefined;
  version: number | undefined;
  html: string;
  css?: string;
  selection: StudioSelection | undefined;
  onContent: (result: StudioSuccess) => void;
}) {
  const qc = useQueryClient();
  const generate = useServerFn(generateStudioImage);
  const applyPatch = useServerFn(applyStudioPatch);
  const readState = useServerFn(getStudioState);
  const [open, setOpen] = useState(true);
  const [prompt, setPrompt] = useState("");
  const [style, setStyle] = useState<(typeof imageStyles)[number]>("Photorealistic");
  const [format, setFormat] = useState<ImageFormat>("16:9");
  const [transparent, setTransparent] = useState(false);
  const [usePalette, setUsePalette] = useState(true);
  const [creativity, setCreativity] = useState([70]);
  const [details, setDetails] = useState([80]);
  const [image, setImage] = useState<{ id: string; url: string; alt: string }>();
  const [notice, setNotice] = useState("");
  const [referenceImage, setReferenceImage] = useState<{ name: string; dataUrl: string }>();
  // Prefill prompt and ratio when a visual element is selected; the user can then rewrite it freely.
  const selectedFragment = selection?.document === html ? selection.expected : "";
  useEffect(() => {
    const context = imageContext(selectedFragment);
    if (!context) return;
    setPrompt(context.prompt);
    setFormat(context.format);
  }, [selectedFragment]);
  async function pickReference(file: File | undefined) {
    if (!file) { setReferenceImage(undefined); return; }
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { setNotice("Image de référence : PNG, JPEG ou WebP uniquement."); return; }
    try {
      // Downscale in the browser so the upload stays small and cheap to analyse.
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      setReferenceImage({ name: file.name, dataUrl: canvas.toDataURL("image/jpeg", 0.8) });
      setNotice("");
    } catch { setNotice("Impossible de lire l’image de référence."); }
  }
  const workspace = useQuery({
    queryKey: ["studio-state", projectId, fileId, version],
    enabled: Boolean(fileId),
    retry: false,
    queryFn: async () => {
      const result = await readState({ data: { projectId } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
  });
  const generation = useMutation({
    mutationFn: async () => {
      const result = await generate({ data: {
        projectId, prompt: prompt.trim(), style, format, transparent,
        creativity: (creativity[0] ?? 70) / 100, details: (details[0] ?? 80) / 100,
        palette: usePalette ? extractBrandColors(html, css).map((c) => c.color).slice(0, 6) : [],
        ...(referenceImage ? { reference: referenceImage.dataUrl } : {}),
      } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onMutate: () => setNotice(""),
    onSuccess: (result) => { setImage({ id: result.id, url: result.url, alt: prompt.trim().slice(0, 120) }); setNotice("Image générée et enregistrée."); },
  });
  const insertion = useMutation({
    mutationFn: async () => {
      const ws = workspace.data;
      if (!image || !selection || !ws || ws.content !== html || selection.document !== html) throw new Error("Sélectionnez à nouveau un élément dans l’aperçu.");
      const result = await applyPatch({ data: { projectId, fileId: ws.fileId, version: ws.version, path: selection.path, expected: selection.expected, prompt: image.alt || "Image générée", mode: "Insérer une image", imageId: image.id } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onMutate: () => setNotice(""),
    onSuccess: (result) => {
      qc.setQueryData(["studio-state", projectId, result.fileId, result.version], result);
      onContent(result);
      setNotice("Image insérée. Utilisez Annuler dans le Studio pour revenir en arrière.");
      void qc.invalidateQueries({ queryKey: ["project-history", projectId] });
    },
    onError: () => { void workspace.refetch(); },
  });
  const busy = generation.isPending || insertion.isPending;
  const canInsert = Boolean(image && selection && workspace.data && workspace.data.content === html && selection.document === html) && !busy;
  const error = generation.error ?? insertion.error;
  return (
    <Panel
      id="image-studio"
      title="Génération d’images"
      actions={
        <div className="flex items-center gap-1">
          <Button variant="secondary" size="sm" disabled={!canInsert} onClick={() => insertion.mutate()} title={selection ? `Cible : ${selection.label}` : "Sélectionnez un élément dans l’aperçu"}>
            {insertion.isPending && <Loader2 className="animate-spin" />}
            Insérer dans la section
          </Button>
          <IconButton
            label={open ? "Replier la génération d’images" : "Déplier la génération d’images"}
            icon={open ? ChevronUp : ChevronDown}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          />
        </div>
      }
    >
      {open && (
        <div className="space-y-3 p-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              Modèle
              <select className={fieldClass} defaultValue="auto">
                <option value="auto">Lovable AI · Automatique</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              Style
              <select className={fieldClass} value={style} onChange={(e) => setStyle(e.target.value as (typeof imageStyles)[number])}>
                {imageStyles.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className={cn("flex min-h-36 items-center justify-center overflow-hidden rounded-md border border-dashed border-border", transparent && image && "bg-[repeating-conic-gradient(var(--muted)_0_25%,transparent_0_50%)] bg-size-[16px_16px]")}>
              {generation.isPending ? (
                <Loader2 className="size-6 animate-spin text-muted-foreground" aria-label="Génération en cours" />
              ) : image ? (
                <a href={image.url} target="_blank" rel="noreferrer" title="Ouvrir / télécharger l’image">
                  <img src={image.url} alt={image.alt} className="max-h-56 w-full object-contain" />
                </a>
              ) : (
                <EmptyState icon={Image} title="Aucune image générée" compact />
              )}
            </div>
            <div className="space-y-4">
              <label className="block space-y-1 text-xs">
                Format
                <select className={fieldClass} value={format} onChange={(e) => setFormat(e.target.value as ImageFormat)}>
                  {Object.keys(imageFormats).map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <label id="creativity-label">Créativité</label>
                  <output>{(creativity[0] ?? 70) / 100}</output>
                </div>
                <Slider aria-labelledby="creativity-label" value={creativity} onValueChange={setCreativity} max={100} step={1} />
              </div>
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <label id="details-label">Détails</label>
                  <output>{(details[0] ?? 80) / 100}</output>
                </div>
                <Slider aria-labelledby="details-label" value={details} onValueChange={setDetails} max={100} step={1} />
              </div>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
                Fond transparent (logo, icône, détourage)
              </label>
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={usePalette} onChange={(e) => setUsePalette(e.target.checked)} />
                Utiliser la palette de la page
              </label>
            </div>
          </div>
          <label className="block space-y-1 text-xs">
            Description de l’image
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Décrivez l’image à créer…"
              maxLength={2000}
              className="min-h-16 w-full resize-y rounded-md border border-input bg-secondary/40 p-2 outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="cursor-pointer rounded-md border border-input bg-secondary/40 px-2 py-1 hover:bg-secondary">
              {referenceImage ? `Référence : ${referenceImage.name}` : "Ajouter une image de référence"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { void pickReference(e.target.files?.[0]); e.target.value = ""; }} />
            </label>
            {referenceImage && <>
              <img src={referenceImage.dataUrl} alt="Image de référence" className="size-8 rounded object-cover" />
              <Button variant="ghost" size="sm" onClick={() => setReferenceImage(undefined)}>Retirer</Button>
            </>}
          </div>
          <p className="text-xs text-muted-foreground" role="status">
            {error ? <span className="text-destructive">{error.message}</span> : notice || (selection ? `Cible d’insertion : ${selection.label}` : "Sélectionnez un élément dans l’aperçu pour y insérer l’image.")}
          </p>
          <Button className="w-full bg-gradient-accent text-accent-foreground" disabled={busy || prompt.trim().length < 3} onClick={() => generation.mutate()}>
            {generation.isPending ? <Loader2 className="animate-spin" /> : <Sparkles />}
            Générer l’image
          </Button>
        </div>
      )}
    </Panel>
  );
}
