import { AiModelSelect } from "./ai-model-select";
import { defaultAiModel, type AiModel } from "@/lib/ai-models";
import type { HighlightZone } from "@/lib/studio-brand";
import { useCallback, useEffect, useRef, useState } from "react";
import { WorkspaceContext } from "./workspace";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { analyzeSite } from "@/lib/analyze.functions";
import { reconstructSite } from "@/lib/reconstruct.functions";
import {
  Bell,
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderOpen,
  Globe,
  History,
  Image,
  Layers,
  Loader2,
  LogOut,
  Monitor,
  Palette,
  PanelLeft,
  ScanLine,
  Send,
  Settings2,
  Smartphone,
  Sparkles,
  Tablet,
  Type,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/database-types";
import { cn } from "@/lib/utils";
import { EmptyState, IconButton, Panel, fieldClass } from "./shared";
import { CreationStudio, ImageStudio } from "./studio";
import { InspectionPreview } from "./inspection-preview";
import { selectionTrail, type StudioSelection } from "@/lib/studio-selection";
import { sectionSelection } from "@/lib/studio-preview";
import type { StudioResult } from "@/lib/studio.functions";

type Project = Database["public"]["Tables"]["projects"]["Row"];
const tabs = [
  { name: "Aperçu", icon: Monitor },
  { name: "Structure", icon: Layers },
  { name: "Éléments", icon: Code2 },
  { name: "Médias", icon: Image },
  { name: "Couleurs", icon: Palette },
  { name: "Polices", icon: Type },
  { name: "Rapport", icon: FileCode2 },
];
const steps = [
  { title: "Accès au site", detail: "Connexion sécurisée" },
  { title: "Analyse du contenu", detail: "Extraction des données" },
  { title: "Analyse des sections", detail: "Structure et éléments" },
  { title: "Génération du code", detail: "HTML, CSS, JS" },
  { title: "Terminé", detail: "Prêt à prévisualiser" },
];
const devices = [
  { name: "Desktop", width: 1440, icon: Monitor },
  { name: "Tablette", width: 768, icon: Tablet },
  { name: "Mobile", width: 375, icon: Smartphone },
];

export function Cockpit({
  project,
  user,
}: {
  project: Project;
  user: { id: string; email: string };
}) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [url, setUrl] = useState(project.target_url);
  const [validation, setValidation] = useState("");
  const [aiModel, setAiModel] = useState<AiModel>(defaultAiModel);
  const [advanced, setAdvanced] = useState(false);
  const [delay, setDelay] = useState("2000");
  const [cookies, setCookies] = useState(false);
  const [bypass, setBypass] = useState(false);
  const [captureDevice, setCaptureDevice] = useState("Desktop");
  const [tab, setTab] = useState("Aperçu");
  const [codeScope, setCodeScope] = useState<"page" | "section">("page");
  const [device, setDevice] = useState("Desktop");
  const [codeTab, setCodeTab] = useState("HTML");
  const [selection, setSelection] = useState<string>();
  const [zoneMode, setZoneMode] = useState(false);
  const [zone, setZone] = useState<HighlightZone>();
  const [domSelection, setDomSelection] = useState<StudioSelection>();
  const [selectionError, setSelectionError] = useState("");
  const updateStudioContent = useCallback((result: Extract<StudioResult, { ok: true }>) => {
    const cached = qc.getQueryData<Database["public"]["Tables"]["project_code_files"]["Row"][]>(["project-code", project.id]);
    const previousFile = cached?.find((file) => file.id === result.fileId);
    if (previousFile?.content !== result.content) { setDomSelection(undefined); setZone(undefined); setSelection(undefined); setSelectionError(""); }
    if (previousFile?.content === result.content && previousFile.version === result.version) return;
    qc.setQueryData<Database["public"]["Tables"]["project_code_files"]["Row"][]>(["project-code", project.id], (previous) => previous?.map((file) => file.id === result.fileId ? { ...file, content: result.content, version: result.version } : file));
  }, [qc, project.id]);
  const [mobileNav, setMobileNav] = useState(false);
  const [dialog, setDialog] = useState<"history" | "settings" | "notifications" | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(true);
  const workspaceHeader = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const openWorkspace = (panel: string) => {
    if (!expanded && document.activeElement instanceof HTMLElement) returnFocus.current = document.activeElement;
    setToolsOpen(true);
    setExpanded(panel);
  };
  const closeWorkspace = useCallback(() => {
    setExpanded(null);
    requestAnimationFrame(() => returnFocus.current?.focus());
  }, []);
  const fullscreen = expanded !== null;
  const interactiveWorkspace = expanded === "preview" || expanded === "creation-studio" || expanded === "image-studio";
  useEffect(() => {
    if (!fullscreen) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    workspaceHeader.current?.focus();
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) closeWorkspace();
    };
    window.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", escape);
    };
  }, [fullscreen, closeWorkspace]);
  const [copyStatus, setCopyStatus] = useState("");
  const [signOutError, setSignOutError] = useState("");

  const sections = useQuery({
    queryKey: ["project-sections", project.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_sections")
        .select("*")
        .eq("project_id", project.id)
        .order("section_index");
      if (error) throw error;
      return data;
    },
  });
  const files = useQuery({
    queryKey: ["project-code", project.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("project_code_files")
        .select("*")
        .eq("project_id", project.id)
        .order("version", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const history = useQuery({
    queryKey: ["project-history", project.id],
    enabled: dialog === "history",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("studio_modifications")
        .select("id,created_at")
        .eq("project_id", project.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (target: string) => {
      const { data, error } = await supabase
        .from("projects")
        .update({ target_url: target })
        .eq("id", project.id)
        .eq("user_id", user.id)
        .select("*")
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      setUrl(data.target_url);
      qc.setQueryData(["project", project.id], data);
      void qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
  const runAnalyze = useServerFn(analyzeSite);
  const analyze = useMutation({
    mutationFn: async () => {
      const result = await runAnalyze({
        data: {
          projectId: project.id,
          viewport: captureDevice as "Desktop" | "Tablette" | "Mobile",
          delay: Math.max(0, Math.min(15000, Number(delay) || 0)),
          cookies,
          bypass,
        },
      });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onSuccess: () => reconstruct.mutate(),
    onSettled: () => {
      setSelection(undefined);
      void qc.invalidateQueries({ queryKey: ["project", project.id] });
      void qc.invalidateQueries({ queryKey: ["project-sections", project.id] });
      void qc.invalidateQueries({ queryKey: ["project-code", project.id] });
      void qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
  const runReconstruct = useServerFn(reconstructSite);
  const reconstruct = useMutation({
    mutationFn: async () => {
      const result = await runReconstruct({ data: { projectId: project.id, model: aiModel } });
      if (!result.ok) throw new Error(result.message);
      return result;
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["project", project.id] });
      void qc.invalidateQueries({ queryKey: ["project-code", project.id] });
    },
  });
  const reconstructed = reconstruct.isSuccess || (!reconstruct.isError && !analyze.isPending && project.status === "reconstructed");
  const analyzed = analyze.isSuccess || reconstructed || (!analyze.isError && project.status === "analyzed");
  const stepState = (index: number) => {
    if (reconstructed) return "complete";
    // The analysis request does not expose intermediate progress.
    if (analyze.isPending) return index === 0 ? "active" : "pending";
    if (analyze.isError) return index === 0 ? "error" : "pending";
    if (analyzed) return index < 3 ? "complete" : index === 3 ? (reconstruct.isPending ? "active" : reconstruct.isError ? "error" : "pending") : "pending";
    return "pending";
  };
  const saveUrl = () => {
    const target = url.trim();
    if (target) {
      try {
        const parsed = new URL(target);
        if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
      } catch {
        setValidation("Saisissez une URL complète commençant par https:// ou http://.");
        return;
      }
    }
    setValidation("");
    if (!save.isPending && target !== project.target_url) save.mutate(target);
  };
  const allSections = sections.data ?? [];
  const selectedSection = allSections.find((section) => section.id === selection);
  const codeFiles = files.data ?? [];
  const contentFor = (type: string) =>
    (codeFiles.find((file) => file.file_type === `${type}_reconstituted`)?.content ?? "") ||
    (codeFiles.find(
      (file) =>
        file.file_type.toLowerCase() === type || file.file_name.toLowerCase().endsWith(`.${type}`),
    )?.content ?? "");
  const reconstructedFile = codeFiles.find((file) => file.file_name === "reconstructed.html");
  const html = reconstructedFile?.content ?? (selectedSection?.raw_html || contentFor("html"));
  const css = reconstructedFile ? contentFor("css") : selectedSection?.raw_css || contentFor("css");
  const activeSelection = domSelection?.document === html ? domSelection : undefined;
  const trail = activeSelection ? selectionTrail(html, activeSelection) : [];
  const js = contentFor("js") || contentFor("javascript");
  const preview = html ? `${html}<style>${css}</style>` : "";
  const sectionHtml = selectedSection ? (activeSelection?.expected ?? selectedSection.raw_html ?? "") : "";
  const scoped = codeScope === "section" && Boolean(selectedSection);
  const code =
    codeTab === "HTML" ? (scoped ? sectionHtml : html) : codeTab === "CSS" ? css : codeTab === "JavaScript" ? js : "";
  const width = devices.find((item) => item.name === device)?.width ?? 1440;
  function selectSection(section: (typeof allSections)[number]) {
    const currentHtml = reconstructedFile?.content ?? (section.raw_html || contentFor("html"));
    const target = sectionSelection(currentHtml, section);
    setSelection(section.id);
    setDomSelection(target);
    setZone(undefined);
    setZoneMode(false);
    setTab("Aperçu");
    setSelectionError(target ? "" : "Cette section n’a pas de correspondance certaine dans le code actuel. Sélectionnez son élément dans l’aperçu.");
  }

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setSignOutError("La déconnexion a échoué. Réessayez.");
      return;
    }
    await qc.cancelQueries();
    qc.clear();
    await navigate({ to: "/auth", replace: true });
  }
  async function copy(text = code, label = "Code copié") {
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus(label);
    } catch {
      setCopyStatus("Copie impossible : autorisez le presse-papier.");
    }
  }
  function download() {
    if (!html) return;
    const objectUrl = URL.createObjectURL(new Blob([preview], { type: "text/html" }));
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = "replier.html";
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }
  function openPreview() {
    if (!preview) return;
    const popup = window.open("about:blank", "_blank");
    if (!popup) {
      setCopyStatus("Autorisez les fenêtres pour ouvrir l’aperçu.");
      return;
    }
    popup.opener = null;
    popup.document.title = `Aperçu — ${project.name}`;
    const frame = popup.document.createElement("iframe");
    frame.setAttribute("sandbox", "");
    frame.title = "Aperçu du site cloné";
    frame.srcdoc = preview;
    frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    popup.document.body.append(frame);
  }
  function scrollTo(id: string) {
    setMobileNav(false);
    document
      .getElementById(id)
      ?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
  }

  const previewPanel = (
    <Panel
      title="Aperçu du site cloné"
      workspaceId="preview"
      className="h-full"
      actions={
        <div className="flex flex-wrap items-center gap-1">
          <IconButton label="Ouvrir le site d’origine pour comparer" icon={Globe} disabled={!/^https?:\/\//i.test(project.target_url)} onClick={() => window.open(project.target_url, "_blank", "noopener,noreferrer")} />
          <Button size="sm" variant="ghost" disabled={!preview} aria-pressed={zoneMode} onClick={() => { setZoneMode(!zoneMode); setZone(undefined); }}>{zoneMode ? "Terminer le surlignage" : "Surligner une zone"}</Button>
          <div className="flex" role="group" aria-label="Résolution de l’aperçu">
            {devices.map(({ name, width: pixels, icon }) => (
              <IconButton
                key={name}
                icon={icon}
                label={`${name} ${pixels}px`}
                aria-pressed={device === name}
                onClick={() => { setDevice(name); setZone(undefined); setZoneMode(false); }}
                className={cn(device === name && "bg-secondary text-primary")}
              />
            ))}
          </div>
          <IconButton
            label="Ouvrir dans un nouvel onglet"
            icon={ExternalLink}
            disabled={!preview}
            onClick={openPreview}
          />
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[10px] text-muted-foreground">
        <span className="text-primary">{reconstructedFile ? `Rendu du code généré · v${reconstructedFile.version}` : "Rendu du HTML capturé"}</span>
        <span>{device}</span>
        <span>{width} px</span>
      </div>
      <div className="min-h-80 overflow-auto px-3 pb-3">
        {trail.length > 0 && (
          <nav aria-label="Fil d’Ariane DOM" className="mb-2 flex flex-wrap items-center gap-1">
            {trail.map((target, index) => (
              <span key={target.path} className="flex min-w-0 items-center gap-1">
                {index > 0 && <span className="text-muted-foreground">›</span>}
                <Button variant="ghost" size="sm" className="h-auto max-w-full whitespace-normal break-all text-xs" aria-current={target.path === activeSelection?.path ? "location" : undefined} onClick={() => { setDomSelection(target); setZone(undefined); setZoneMode(false); }}>{target.tag} · {target.label}</Button>
              </span>
            ))}
          </nav>
        )}
        <div
          className={cn(
            "min-h-80 overflow-hidden rounded-md border border-border bg-background",
            !preview && "w-full",
            preview && device === "Mobile" && "w-[375px]",
            preview && device === "Tablette" && "w-[768px]",
            preview && device === "Desktop" && "w-full max-w-[1440px]",
          )}
        >
          {preview ? (
            <InspectionPreview
              title="Aperçu du site cloné"
              html={html}
              srcDoc={preview}
              selection={activeSelection}
              onSelect={(target) => { setDomSelection(target); setSelection(undefined); setSelectionError(""); setZone(undefined); }}
              zoneMode={zoneMode}
              onZone={setZone}
              className={cn(
                fullscreen ? "h-[calc(100dvh-240px)] min-h-80 max-w-none border-0" : "h-96 max-w-none border-0",
                device === "Desktop" && "w-full",
                device === "Tablette" && "w-[768px]",
                device === "Mobile" && "w-[375px]",
              )}
            />
          ) : (
            <EmptyState
              icon={Monitor}
              title="Votre aperçu apparaîtra ici"
              description="Aucune analyse disponible pour ce projet."
            />
          )}
        </div>
      </div>
    </Panel>
  );
  const codePanel = (
    <Panel
      title={`Code ${codeTab}`}
      workspaceId="code"
      className="h-full"
      actions={
        <div className="flex gap-1">
          <IconButton
            label="Copier le code"
            icon={Copy}
            disabled={!code}
            onClick={() => void copy()}
          />
        </div>
      }
    >
      <div
        className="flex gap-1 overflow-x-auto border-b border-border p-2"
        role="tablist"
        aria-label="Code source"
      >
        <select
          aria-label="Portée du code"
          value={scoped ? "section" : "page"}
          onChange={(e) => { setCodeScope(e.target.value === "section" ? "section" : "page"); setCopyStatus(""); }}
          className="h-8 max-w-48 shrink-0 truncate rounded-md border border-input bg-secondary/40 px-2 text-xs"
        >
          <option value="page">Page complète</option>
          <option value="section" disabled={!selectedSection}>Section : {selectedSection?.name ?? "aucune sélection"}</option>
        </select>
        {["HTML", "CSS", "JavaScript", "Ressources"].map((type) => (
          <Button
            key={type}
            variant="ghost"
            size="sm"
            role="tab"
            aria-selected={codeTab === type}
            onClick={() => {
              setCodeTab(type);
              setCopyStatus("");
            }}
            className={cn(codeTab === type && "bg-primary/15 text-primary")}
          >
            {type}
          </Button>
        ))}
      </div>
      {files.isError ? (
        <p role="alert" className="p-4 text-xs text-destructive">
          Impossible de charger le code du projet.
        </p>
      ) : files.isPending ? (
        <p className="p-4 text-xs text-muted-foreground">Chargement du code…</p>
      ) : codeTab === "Ressources" ? (
        codeFiles.length ? (
          <ul className="space-y-2 p-3">
            {codeFiles.map((file) => (
              <li key={file.id} className="flex items-center gap-2 text-xs">
                <FileCode2 className="size-4 text-primary" />
                <span className="break-all">{file.file_name}</span>
                <span className="ml-auto text-muted-foreground">v{file.version}</span>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={FolderOpen} title="Aucune ressource" />
        )
      ) : code ? (
        <pre className={cn("overflow-auto p-4 font-mono text-xs leading-6", !fullscreen && "max-h-96")}>
          <code>{code}</code>
        </pre>
      ) : (
        <EmptyState
          icon={FileCode2}
          title="Aucun code disponible"
          description="Le code sera affiché après l’analyse du site."
        />
      )}
      {copyStatus && (
        <p role="status" className="px-3 pb-3 text-xs text-muted-foreground">
          {copyStatus}
        </p>
      )}
    </Panel>
  );

  return (
    <TooltipProvider delayDuration={200}>
      <WorkspaceContext.Provider value={{ expanded, toolsOpen, open: openWorkspace, close: closeWorkspace }}>
      <div className="min-h-screen bg-background text-foreground">
        <div className={cn("cockpit-navigation fixed inset-y-0 left-0 z-[60]", mobileNav && "cockpit-navigation-open")}>
        <Button
          variant="ghost"
          className="cockpit-navigation-edge"
          aria-label="Révéler la navigation"
          aria-controls="cockpit-navigation-panel"
          onClick={() => setMobileNav(true)}
        />
        <aside
          id="cockpit-navigation-panel"
          className="cockpit-navigation-panel flex h-dvh w-64 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar"
        >
          <div className="flex h-20 items-center justify-between px-5">
            <Link to="/projects" className="flex items-center gap-2 text-lg font-semibold">
              <Send className="size-6 text-primary" />
              Replier
            </Link>
            <IconButton
              label="Fermer la navigation"
              icon={X}
              onClick={() => setMobileNav(false)}
              className="lg:hidden"
            />
          </div>
          <nav className="space-y-2 p-2" aria-label="Navigation du cockpit">
            <Button
              variant="ghost"
              onClick={() => {
                setTab("Aperçu");
                scrollTo("cockpit-main");
              }}
              className="h-14 w-full justify-start border-l-2 border-accent bg-sidebar-accent text-left"
            >
              <ScanLine className="text-accent" />
              <span>
                <span className="block text-xs">Cloner un site</span>
                <span className="block text-[10px] font-normal text-muted-foreground">
                  Analyse et reproduction
                </span>
              </span>
            </Button>
            <Button
              variant="ghost"
              className="h-14 w-full justify-start"
              onClick={() => scrollTo("creation-studio")}
            >
              <Sparkles />
              <span className="text-xs">Studio d’édition</span>
            </Button>
            <Button
              variant="ghost"
              className="h-14 w-full justify-start"
              onClick={() => scrollTo("image-studio")}
            >
              <Image />
              <span className="text-xs">Génération d’images</span>
            </Button>
            <Button asChild variant="ghost" className="h-12 w-full justify-start">
              <Link to="/projects">
                <FolderOpen />
                <span className="text-xs">Mes projets</span>
              </Link>
            </Button>
            <Button
              variant="ghost"
              className="h-12 w-full justify-start"
              onClick={() => {
                setDialog("history");
                setMobileNav(false);
              }}
            >
              <History />
              <span className="text-xs">Historique</span>
            </Button>
            <Button
              variant="ghost"
              className="h-12 w-full justify-start"
              onClick={() => {
                setDialog("settings");
                setMobileNav(false);
              }}
            >
              <Settings2 />
              <span className="text-xs">Paramètres</span>
            </Button>
          </nav>
          <div className="mt-auto space-y-3 border-t border-sidebar-border p-3">
            <p className="truncate text-xs text-muted-foreground" title={user.email}>
              {user.email}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => void logout()}
              className="w-full justify-start"
            >
              <LogOut />
              Déconnexion
            </Button>
            {signOutError && (
              <p role="alert" className="text-xs text-destructive">
                {signOutError}
              </p>
            )}
          </div>
        </aside>
        </div>
        <div className="min-w-0">
          <header className="border-b border-border bg-sidebar/60 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <IconButton
                label="Ouvrir la navigation"
                icon={PanelLeft}
                onClick={() => setMobileNav(true)}
                className="lg:hidden"
              />
              <form
                className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveUrl();
                }}
              >
                <div className="relative min-w-44 flex-1">
                  <Globe className="absolute top-3 left-3 size-4 text-muted-foreground" />
                  <Input
                    aria-label="URL du site à analyser"
                    placeholder="https://votre-site.com"
                    type="url"
                    value={url}
                    disabled={save.isPending}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setValidation("");
                      save.reset();
                    }}
                    onBlur={saveUrl}
                    className="h-10 bg-secondary/40 pl-9 text-sm"
                  />
                </div>
                <IconButton
                  icon={save.isPending ? Loader2 : Check}
                  label="Enregistrer l’URL"
                  type="submit"
                  disabled={save.isPending || url.trim() === project.target_url}
                />
                <Button
                  type="button"
                  disabled={analyze.isPending || save.isPending || !project.target_url || url.trim() !== project.target_url}
                  title={url.trim() !== project.target_url ? "Enregistrez l’URL avant d’analyser" : "Analyser le site"}
                  onClick={() => analyze.mutate()}
                  className="h-10 bg-gradient-primary"
                >
                  {analyze.isPending ? <Loader2 className="animate-spin motion-reduce:animate-none" /> : <ScanLine />}
                  {analyze.isPending ? "Analyse…" : "Analyser le site"}
                </Button>
                <IconButton
                  label="Réglages avancés d’analyse"
                  icon={Settings2}
                  aria-expanded={advanced}
                  onClick={() => setAdvanced(!advanced)}
                  className={cn(advanced && "bg-secondary text-primary")}
                />
              </form>
              <Button asChild variant="ghost" size="sm">
                <Link to="/projects">
                  <FolderOpen />
                  Projets
                </Link>
              </Button>
              <IconButton
                label="Notifications"
                icon={Bell}
                onClick={() => setDialog("notifications")}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Profil utilisateur"
                onClick={() => setDialog("settings")}
                className="rounded-full bg-accent/20 text-accent"
              >
                {user.email.charAt(0).toUpperCase() || "U"}
              </Button>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <h1 className="truncate text-sm font-semibold text-foreground">{project.name}</h1>
              <span role="status">
                {save.isPending
                  ? "Enregistrement…"
                  : save.isError
                    ? "Échec de l’enregistrement"
                    : save.isSuccess
                      ? "URL enregistrée"
                      : analyze.isPending
                        ? "Analyse en cours…"
                        : analyzed
                          ? `Analyse terminée · ${project.sections_count ?? 0} sections`
                          : "Prêt à analyser"}
              </span>
            </div>
            {validation && (
              <p role="alert" className="mt-2 text-xs text-destructive">
                {validation}
              </p>
            )}
            {save.isError && (
              <div role="alert" className="mt-2 flex items-center gap-2 text-xs text-destructive">
                Impossible d’enregistrer l’URL.
                <Button size="sm" variant="secondary" onClick={saveUrl}>
                  Réessayer
                </Button>
              </div>
            )}
            {analyze.isError && (
              <div role="alert" className="mt-2 flex flex-wrap items-center gap-2 text-xs text-destructive">
                {analyze.error.message}
                <Button size="sm" variant="secondary" onClick={() => analyze.mutate()}>
                  Réessayer
                </Button>
              </div>
            )}
            {advanced && (
              <section
                aria-label="Configurations avancées"
                className="mt-3 grid gap-4 border-t border-border pt-3 sm:grid-cols-2 xl:grid-cols-4"
              >
                <AiModelSelect label="Modèle IA de reconstruction" value={aiModel} onChange={setAiModel} disabled={analyze.isPending || reconstruct.isPending} />
                <label className="space-y-1 text-xs">
                  Viewport de capture
                  <select
                    className={fieldClass}
                    value={captureDevice}
                    onChange={(e) => setCaptureDevice(e.target.value)}
                  >
                    {devices.map((d) => (
                      <option key={d.name}>{d.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  Délai de chargement (ms)
                  <Input
                    type="number"
                    min="0"
                    value={delay}
                    onChange={(e) => setDelay(e.target.value)}
                  />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs">
                  Accepter les cookies
                  <Switch checked={cookies} onCheckedChange={setCookies} />
                </label>
                <label className="flex items-center justify-between gap-2 text-xs">
                  Bypass des protections
                  <Switch checked={bypass} onCheckedChange={setBypass} />
                </label>
              </section>
            )}
          </header>
          <main id="cockpit-main" className={cn(fullscreen ? "fixed inset-0 z-50 flex h-dvh min-w-0 flex-col bg-background text-foreground" : "space-y-3 p-3")}>
            {fullscreen && <div ref={workspaceHeader} tabIndex={-1} className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border bg-sidebar p-2 outline-none">
              <IconButton label="Revenir au cockpit" icon={X} onClick={closeWorkspace} />
              <h1 className="min-w-0 max-w-48 truncate text-sm font-semibold">{project.name}</h1>
              <select aria-label="Vue de travail" className={cn(fieldClass, "w-auto max-w-full")} value={expanded} onChange={(e) => { const value = e.target.value; if (tabs.some((item) => item.name === value)) setTab(value); openWorkspace(value); }}>
                <option value="preview">Site cloné</option>
                <option value="code">Code source</option>
                <option value="Sections détectées">Sections détectées</option>
                <option value="creation-studio">Studio de création</option>
                <option value="image-studio">Génération d’images</option>
                {tabs.filter((item) => item.name !== "Aperçu").map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
              </select>
              {interactiveWorkspace && <>
                <Button size="sm" variant="ghost" aria-pressed={toolsOpen} onClick={() => { if (expanded !== "preview") setExpanded("preview"); setToolsOpen(!toolsOpen); }}><PanelLeft />{toolsOpen ? "Masquer les outils" : "Afficher les outils"}</Button>
                {toolsOpen && <div className="flex gap-1" role="group" aria-label="Outils du site">
                  <IconButton label="Studio de création" icon={Sparkles} aria-pressed={expanded !== "image-studio"} onClick={() => openWorkspace("creation-studio")} />
                  <IconButton label="Génération d’images" icon={Image} aria-pressed={expanded === "image-studio"} onClick={() => openWorkspace("image-studio")} />
                </div>}
              </>}
            </div>}
            <div className={cn("space-y-3", fullscreen && "hidden")}>
              <ol
                aria-label="Pipeline d’analyse"
                className="analysis-pipeline"
              >
                {steps.map((step, index) => {
                  const state = stepState(index);
                  return <li key={step.title} className="analysis-step" data-state={state} aria-current={state === "active" ? "step" : undefined}>
                    <span className="analysis-step-circle" aria-hidden="true">
                      {state === "complete" ? <Check className="size-5" /> : state === "error" ? <X className="size-5" /> : index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="analysis-step-title">{step.title}</p>
                      <p className="analysis-step-detail">{state === "error" ? "Échec" : step.detail}</p>
                    </div>
                    <span className="sr-only">{state === "complete" ? "Terminé" : state === "active" ? "En cours" : state === "error" ? "Échec" : "En attente"}</span>
                    {index < steps.length - 1 && <span className="analysis-step-connector" aria-hidden="true" />}
                  </li>;
                })}
              </ol>
              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-panel p-3">
                <div className="flex items-center gap-2">
                  <ScanLine className="size-6 text-muted-foreground" />
                  <div>
                    <p className="text-xs font-semibold">
                      {reconstruct.isPending ? "Reconstitution IA en cours" : analyze.isPending ? "Analyse en cours" : analyzed ? "Analyse terminée" : analyze.isError ? "Analyse échouée" : "En attente d’analyse"}
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {analyzed ? `${project.sections_count ?? 0} sections · ${project.elements_count ?? 0} éléments` : "Aucun résultat disponible"}
                    </p>
                    {reconstruct.isError && (
                      <p role="alert" className="mt-1 text-[10px] text-destructive">{reconstruct.error.message}</p>
                    )}
                  </div>
                </div>
                {reconstruct.isError && (
                  <Button variant="outline" size="sm" onClick={() => reconstruct.mutate()}>
                    Relancer l’IA
                  </Button>
                )}
                {project.thumbnail_url && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={project.thumbnail_url} target="_blank" rel="noreferrer">Capture HD</a>
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => setTab("Rapport")}>
                  Voir le rapport
                </Button>
              </div>
            </div>
            <div className={cn("flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2", fullscreen && "hidden")}>
              <div
                role="tablist"
                aria-label="Panneaux du projet"
                className="flex max-w-full gap-1 overflow-x-auto"
              >
                {tabs.map(({ name, icon: Icon }) => (
                  <Button
                    key={name}
                    role="tab"
                    aria-selected={tab === name}
                    aria-controls="cockpit-tab-panel"
                    variant="ghost"
                    size="sm"
                    onClick={() => setTab(name)}
                    className={cn(
                      "shrink-0",
                      tab === name && "border-b-2 border-primary bg-primary/10 text-primary",
                    )}
                  >
                    <Icon />
                    {name}
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" disabled={!html} onClick={download}>
                  <Download />
                  Télécharger le code
                </Button>
                <Button
                  size="sm"
                  className="bg-gradient-accent text-accent-foreground"
                  onClick={() => scrollTo("creation-studio")}
                >
                  <Sparkles />
                  Ouvrir dans le Studio
                </Button>
              </div>
            </div>
            <div className={cn(fullscreen ? "grid min-h-0 flex-1 gap-3 overflow-auto p-3" : "contents", fullscreen && interactiveWorkspace && toolsOpen && "md:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]")}>
            <div
              id="cockpit-tab-panel"
              role="tabpanel"
              aria-label={tab}
              className={cn(fullscreen ? "grid min-h-0 min-w-0 grid-cols-1" : "grid gap-3 xl:grid-cols-[190px_minmax(0,1fr)_minmax(280px,0.8fr)]")}
            >
              <Panel
                title="Sections détectées"
                actions={
                  <span className="rounded bg-primary/15 px-2 py-1 text-xs text-primary">
                    {allSections.length}
                  </span>
                }
              >
                {sections.isPending ? (
                  <p className="p-4 text-xs text-muted-foreground">Chargement des sections…</p>
                ) : sections.isError ? (
                  <p role="alert" className="p-4 text-xs text-destructive">
                    Impossible de charger les sections.
                  </p>
                ) : allSections.length ? (
                  <ul className="space-y-1 p-2">
                    {allSections.map((section, index) => (
                      <li key={section.id} className="flex items-start gap-1">
                        <Button
                          variant="ghost"
                          onClick={() => selectSection(section)}
                          aria-pressed={selection === section.id && Boolean(activeSelection)}
                          className={cn(
                            "h-auto min-h-10 min-w-0 flex-1 justify-start whitespace-normal text-left text-xs",
                            selection === section.id && activeSelection &&
                              "border border-primary bg-primary/10 text-primary",
                          )}
                        >
                          <Layers />
                          <span className="min-w-0 flex-1 break-words">{section.name}</span>
                          <span className="text-muted-foreground">{index + 1}</span>
                        </Button>
                        <IconButton
                          label={`Copier ${section.name}`}
                          icon={Copy}
                          disabled={!section.raw_html}
                          onClick={() => void copy(section.raw_html ?? "", `${section.name} copiée`)}
                        />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    icon={Layers}
                    title="Aucune section détectée"
                    description="Lancez l’analyse du site lorsque le moteur sera connecté."
                    compact
                  />
                )}
                {selectionError && <p role="alert" className="p-3 text-xs text-destructive">{selectionError}</p>}
              </Panel>
              <div className={cn("min-h-0 min-w-0", (fullscreen ? !interactiveWorkspace : tab !== "Aperçu") && "hidden")}>{previewPanel}</div>
              <div className={cn("min-h-0 min-w-0", (fullscreen ? expanded !== tab : tab === "Aperçu") && "hidden")}>
                <Panel title={tab} className="h-full">
                  {tab === "Structure" && allSections.length ? (
                    <ul className="space-y-3 p-4">
                      {allSections.map((s) => (
                        <li key={s.id} className="text-xs">
                          <strong>{s.name}</strong>
                          <p className="mt-1 break-all font-mono text-muted-foreground">
                            {s.dom_selector || s.section_key}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <EmptyState
                      icon={tabs.find((t) => t.name === tab)?.icon ?? Layers}
                      title={
                        tab === "Rapport" ? "Aucun rapport d’analyse" : `Aucune donnée · ${tab}`
                      }
                      description="Les résultats apparaîtront après l’analyse du site."
                    />
                  )}
                </Panel>
              </div>
              {codePanel}
            </div>
            <div className={cn(fullscreen ? "min-h-0 min-w-0" : "grid items-start gap-3 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)]", fullscreen && (!interactiveWorkspace || !toolsOpen) && "hidden")}>
              <CreationStudio model={aiModel} onModelChange={setAiModel} projectId={project.id} fileId={reconstructedFile?.id} version={reconstructedFile?.version} html={html} css={css} zone={activeSelection ? zone : undefined} selection={activeSelection} onContent={updateStudioContent} />
              <ImageStudio projectId={project.id} fileId={reconstructedFile?.id} version={reconstructedFile?.version} html={html} css={css} selection={activeSelection} onContent={updateStudioContent} />
            </div>
            </div>
          </main>
        </div>
        <Dialog
          open={dialog !== null}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
        >
          <DialogContent className="max-h-[85dvh] overflow-auto">
            <DialogTitle>
              {dialog === "history"
                ? "Historique du projet"
                : dialog === "notifications"
                  ? "Notifications"
                  : "Paramètres"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "history"
                ? "Modifications enregistrées pour ce projet."
                : dialog === "notifications"
                  ? "Aucune notification disponible."
                  : "Profil et informations du projet."}
            </DialogDescription>
            {dialog === "history" ? (
              history.isPending ? (
                <p className="text-sm">Chargement…</p>
              ) : history.isError ? (
                <p role="alert" className="text-sm text-destructive">
                  Impossible de charger l’historique.
                </p>
              ) : history.data?.length ? (
                <ul className="space-y-3">
                  {history.data.map((row) => (
                    <li key={row.id} className="flex items-center gap-2 text-sm">
                      <History className="size-4" />
                      Modification du {new Date(row.created_at).toLocaleString("fr-FR")}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState icon={History} title="Aucune modification enregistrée" compact />
              )
            ) : dialog === "settings" ? (
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Compte</dt>
                  <dd className="break-all">{user.email}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Projet</dt>
                  <dd>{project.name}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">URL cible</dt>
                  <dd className="break-all">{project.target_url || "Aucune URL enregistrée"}</dd>
                </div>
              </dl>
            ) : (
              <EmptyState icon={Bell} title="Aucune notification" compact />
            )}
          </DialogContent>
        </Dialog>
      </div>
      </WorkspaceContext.Provider>
    </TooltipProvider>
  );
}
