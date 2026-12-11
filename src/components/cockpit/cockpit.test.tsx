import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Database } from "@/integrations/supabase/database-types";

const api = vi.hoisted(() => ({ read: vi.fn(), apply: vi.fn(), history: vi.fn(), rows: {} as Record<string, unknown[]> }));
vi.mock("@tanstack/react-start", async (original) => ({ ...await original<typeof import("@tanstack/react-start")>(), useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", async (original) => ({ ...await original<typeof import("@tanstack/react-router")>(), useNavigate: () => vi.fn(), Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("@/lib/studio.functions", () => ({ getStudioState: api.read, applyStudioPatch: api.apply, moveStudioHistory: api.history }));
vi.mock("@/lib/analyze.functions", () => ({ analyzeSite: vi.fn() }));
vi.mock("@/lib/reconstruct.functions", () => ({ reconstructSite: vi.fn() }));
vi.mock("@/lib/image-studio.functions", () => ({ generateStudioImage: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  const query = { select: () => query, eq: () => query, order: async () => ({ data: api.rows[table] ?? [], error: null }) };
  return query;
} } }));
import { Cockpit } from "./cockpit";

describe("Sélection et synchronisation dans le cockpit", () => {
  it("sélectionne une section du code généré, applique la demande puis actualise le code et le rendu", async () => {
    const html = '<main><section id="hero"><h1>Avant</h1><p>Intact</p></section></main>';
    const initial = { ok: true, fileId: "file-1", version: 1, content: html, state: { canUndo: false, canRedo: false, count: 0 } };
    const applied = { ...initial, version: 2, content: html.replace("Avant", "Après"), state: { canUndo: true, canRedo: false, count: 1 } };
    api.read.mockResolvedValue(initial); api.apply.mockResolvedValue(applied);
    api.rows = {
      "project_sections": [{ id: "section-1", section_key: "hero", dom_selector: "#hero", name: "Introduction", raw_html: '<section id="hero"><h1>Capture ancienne</h1></section>', raw_css: "" }],
      "project_code_files": [{ id: "file-1", file_name: "reconstructed.html", file_type: "html_reconstituted", content: html, version: 1 }],
    };
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    const project = { id: "project-1", name: "Projet de vérification", target_url: "https://example.com", status: "reconstructed", thumbnail_url: null, sections_count: 1, elements_count: 4 } as Database["public"]["Tables"]["projects"]["Row"];
    const { container, unmount } = render(<QueryClientProvider client={qc}><Cockpit project={project} user={{ id: "user-1", email: "test@example.com" }} /></QueryClientProvider>);
    const apply = screen.getByRole("button", { name: "Appliquer les modifications" });
    await waitFor(() => expect(screen.getByRole("button", { name: /Introduction/ })).toBeEnabled());
    expect(apply).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Introduction/ }));
    fireEvent.change(screen.getByLabelText("Que souhaitez-vous modifier ?"), { target: { value: "Remplace Avant par Après" } });
    fireEvent.change(screen.getByLabelText("Description de l’image"), { target: { value: "Une forêt lumineuse" } });
    fireEvent.click(screen.getByRole("button", { name: "Agrandir Aperçu du site cloné" }));
    fireEvent.change(screen.getByLabelText("Vue de travail"), { target: { value: "image-studio" } });
    expect(screen.getByLabelText("Description de l’image")).toHaveValue("Une forêt lumineuse");
    fireEvent.change(screen.getByLabelText("Vue de travail"), { target: { value: "creation-studio" } });
    expect(screen.getByLabelText("Que souhaitez-vous modifier ?")).toHaveValue("Remplace Avant par Après");
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);
    await waitFor(() => expect(api.apply).toHaveBeenCalledWith({ data: expect.objectContaining({ expected: '<section id="hero"><h1>Avant</h1><p>Intact</p></section>', prompt: "Remplace Avant par Après" }) }));
    await waitFor(() => expect(qc.getQueryData<Database["public"]["Tables"]["project_code_files"]["Row"][]>(["project-code", "project-1"])?.[0]?.content).toBe(applied.content));
    const source = container.querySelector("pre code")?.textContent;
    expect(source).toBe(applied.content);
    const preview = new DOMParser().parseFromString(container.querySelector("iframe")?.getAttribute("srcdoc") ?? "", "text/html");
    expect(preview.querySelector("h1")?.textContent).toBe("Après");
    expect(preview.querySelector("p")?.textContent).toBe("Intact");
    expect(apply).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Revenir au cockpit" }));
    expect(screen.getByLabelText("Description de l’image")).toHaveValue("Une forêt lumineuse");
    unmount(); qc.clear();
  });
});