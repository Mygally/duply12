import type { ComponentProps, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Maximize2, Minimize2 } from "lucide-react";
import { isWorkspacePanelVisible, useWorkspace } from "./workspace";

export function IconButton({
  label,
  icon: Icon,
  ...props
}: ComponentProps<typeof Button> & { label: string; icon: LucideIcon }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <Button type="button" variant="ghost" size="icon" aria-label={label} {...props}>
            <Icon />
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-full min-h-40 flex-col items-center justify-center gap-3 px-5 text-center",
        compact ? "py-6" : "py-12",
      )}
    >
      <div className="flex size-11 items-center justify-center rounded-lg border border-border bg-secondary/40 text-muted-foreground">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      {description && (
        <p className="max-w-64 text-xs leading-relaxed text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export function Panel({
  title,
  actions,
  children,
  className,
  id,
  workspaceId,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  workspaceId?: string;
}) {
  const workspace = useWorkspace();
  const panel = workspaceId ?? id ?? title;
  const focused = workspace?.expanded === panel;
  const visible = !workspace || isWorkspacePanelVisible(panel, workspace.expanded, workspace.toolsOpen);
  return (
    <section
      id={id}
      hidden={!visible}
      className={cn("min-w-0 overflow-hidden rounded-lg border border-border bg-panel", className, workspace?.expanded && "flex h-full min-h-0 flex-col rounded-none", !visible && "hidden")}
    >
      <header className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        <div className="flex min-w-0 flex-wrap items-center gap-1">
          {actions}
          {workspace && <IconButton label={focused ? `Réduire ${title}` : `Agrandir ${title}`} icon={focused ? Minimize2 : Maximize2} onClick={() => focused ? workspace.close() : workspace.open(panel)} />}
        </div>
      </header>
      <div className={cn(workspace?.expanded && "min-h-0 flex-1 overflow-auto")}>{children}</div>
    </section>
  );
}

export const fieldClass =
  "h-9 w-full min-w-0 rounded-md border border-input bg-secondary/40 px-2 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring";
