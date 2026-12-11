import { createContext, useContext } from "react";

export type WorkspaceState = {
  expanded: string | null;
  toolsOpen: boolean;
  open: (panel: string) => void;
  close: () => void;
};

export const WorkspaceContext = createContext<WorkspaceState | null>(null);
export const useWorkspace = () => useContext(WorkspaceContext);

export function isWorkspacePanelVisible(panel: string, expanded: string | null, toolsOpen: boolean) {
  if (!expanded) return true;
  if (panel === expanded) return true;
  const interactive = ["preview", "creation-studio", "image-studio"].includes(expanded);
  if (!interactive) return false;
  if (panel === "preview") return true;
  return toolsOpen && panel === (expanded === "image-studio" ? "image-studio" : "creation-studio");
}