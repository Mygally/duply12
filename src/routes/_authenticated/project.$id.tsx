import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Cockpit } from "@/components/cockpit/cockpit";

export const Route = createFileRoute("/_authenticated/project/$id")({
  head: () => ({
    meta: [
      { title: "Cockpit du projet — Replier" },
      {
        name: "description",
        content:
          "Votre poste de travail Replier : aperçu, sections, code source et Studio de création.",
      },
      { property: "og:title", content: "Cockpit du projet — Replier" },
      {
        property: "og:description",
        content:
          "Votre poste de travail Replier : aperçu, sections, code source et Studio de création.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProjectPage,
});

function ProjectPage() {
  const { id } = Route.useParams();
  const { user } = Route.useRouteContext();
  const project = useQuery({
    queryKey: ["project", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (project.data) return <Cockpit key={id} project={project.data} user={user} />;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-5 bg-background p-6 text-foreground">
      {project.isPending ? (
        <>
          <Loader2 className="size-6 animate-spin text-primary motion-reduce:animate-none" />
          <p className="text-sm text-muted-foreground">Chargement du projet…</p>
        </>
      ) : (
        <>
          <h1 className="text-xl font-semibold">
            {project.isError ? "Impossible de charger le projet" : "Projet introuvable"}
          </h1>
          {project.isError && (
            <Button variant="secondary" onClick={() => void project.refetch()}>
              Réessayer
            </Button>
          )}
        </>
      )}
      <Button asChild variant="ghost">
        <Link to="/projects">
          <ArrowLeft />
          Mes projets
        </Link>
      </Button>
    </main>
  );
}
