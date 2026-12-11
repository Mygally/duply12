import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Replier — Clonage de sites & Studio IA" },
      { name: "description", content: "Analysez un site, générez son code et retouchez-le avec l'IA." },
      { property: "og:title", content: "Replier — Clonage de sites & Studio IA" },
      { property: "og:description", content: "Analysez un site, générez son code et retouchez-le avec l'IA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/projects" });
  },
});
