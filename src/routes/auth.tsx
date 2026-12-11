import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Connexion — Replier" },
      { name: "description", content: "Connectez-vous ou créez votre compte Replier." },
      { property: "og:title", content: "Connexion — Replier" },
      { property: "og:description", content: "Connectez-vous ou créez votre compte Replier." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) void navigate({ to: "/projects", replace: true });
    });
  }, [navigate]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name || email.split("@")[0] }, emailRedirectTo: window.location.origin },
        });
        if (err) throw err;
        if (!data.session) {
          setInfo("Compte créé, mais votre Supabase exige encore la confirmation e-mail. Désactivez « Confirm email » dans Authentication → Providers → Email.");
          return;
        }
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
      }
      await navigate({ to: "/projects", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-lg border border-border bg-input/40 px-3 py-2.5 text-sm text-foreground outline-hidden focus:border-primary focus:ring-2 focus:ring-primary/30";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 shadow-[0_0_60px_-20px_var(--primary)]">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Replier</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login" ? "Connectez-vous à votre espace" : "Créez votre compte en quelques secondes"}
          </p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <label className="block text-xs text-muted-foreground">Nom
              <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
          )}
          <label className="block text-xs text-muted-foreground">E-mail
            <input type="email" required className={`${input} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block text-xs text-muted-foreground">Mot de passe
            <input type="password" required minLength={6} className={`${input} mt-1`} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="text-sm text-destructive">{error}</p>}
          {info && <p className="text-sm text-muted-foreground">{info}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60">
            {busy ? "Patientez…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
          </button>
        </form>
        <button type="button" onClick={() => setMode(mode === "login" ? "signup" : "login")} className="mt-4 w-full text-center text-sm text-primary hover:underline">
          {mode === "login" ? "Pas encore de compte ? Inscription" : "Déjà un compte ? Connexion"}
        </button>
      </div>
    </main>
  );
}
