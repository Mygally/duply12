import { aiModelSchema } from "./ai-models";
import { rethemeDocument } from "./studio-brand";
import { insertImageIntoFragment } from "./studio-image";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { documentHash, historyTarget, immediateContext, domTargets, patchMetadata, replayPatch, replaceTarget } from "./studio-html";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/database-types";

type Db = SupabaseClient<Database>;
type File = Database["public"]["Tables"]["project_code_files"]["Row"];
export type StudioState = { canUndo: boolean; canRedo: boolean; count: number };
export type StudioResult = { ok: true; state: StudioState; content: string; version: number; fileId: string } | { ok: false; message: string };

// Shared helpers contain no secret clients; every caller passes its authenticated RLS client.
async function readWorkspace(db: Db, projectId: string, userId: string) {
  const project = await db.from("projects").select("id").eq("id", projectId).eq("user_id", userId).maybeSingle();
  if (project.error || !project.data) throw new Error("Projet introuvable ou accès refusé.");
  const files = await db.from("project_code_files").select("*").eq("project_id", projectId).eq("file_name", "reconstructed.html").order("version", { ascending: false }).limit(1);
  const file = files.data?.[0];
  if (files.error || !file) throw new Error("Reconstituez d’abord le site pour utiliser le Studio.");
  const history = await db.from("studio_modifications").select("*").eq("project_id", projectId).eq("mode", "surgical").order("created_at", { ascending: false }).limit(500);
  if (history.error) throw new Error("Impossible de charger l’historique du Studio.");
  const hash = await documentHash(file.content);
  for (const row of history.data) {
    if (!row.status.startsWith("pending_")) continue;
    const meta = patchMetadata(row.highlight_zone);
    if (meta?.fileId !== file.id) continue;
    const after = row.status === "pending_undo" ? "undone" : "applied";
    const before = row.status === "pending_apply" ? "failed" : row.status === "pending_undo" ? "applied" : "undone";
    const expectedAfter = row.status === "pending_undo" ? meta.beforeHash : meta.afterHash;
    const expectedBefore = row.status === "pending_undo" ? meta.afterHash : meta.beforeHash;
    const status = hash === expectedAfter ? after : hash === expectedBefore ? before : null;
    if (!status) throw new Error("Une modification interrompue nécessite une vérification. Rechargez le projet.");
    const saved = await db.from("studio_modifications").update({ status }).eq("id", row.id).eq("status", row.status).select("id").single();
    if (saved.error) throw new Error("Impossible de rétablir l’historique. Rechargez le projet.");
    row.status = status;
  }
  const state = { canUndo: Boolean(historyTarget(history.data, hash, file.id, "undo")), canRedo: Boolean(historyTarget(history.data, hash, file.id, "redo")), count: history.data.filter((r) => ["applied", "undone"].includes(r.status) && patchMetadata(r.highlight_zone)?.fileId === file.id).length };
  return { file, rows: history.data, hash, state };
}

async function saveFile(db: Db, file: File, content: string) {
  const result = await db.from("project_code_files").update({ content, version: file.version + 1, updated_at: new Date().toISOString() }).eq("id", file.id).eq("version", file.version).select("*").maybeSingle();
  if (result.error || !result.data) throw new Error("La page a changé ou l’enregistrement a échoué. Rechargez avant de réessayer.");
  return result.data;
}
const projectInput = z.object({ projectId: z.string().uuid() });

export const getStudioState = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => projectInput.parse(input))
  .handler(async ({ data, context }): Promise<StudioResult> => {
    try {
      const { file, state } = await readWorkspace(context.supabase, data.projectId, context.userId);
      return { ok: true, state, content: file.content, version: file.version, fileId: file.id };
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Le Studio est indisponible." }; }
  });

export const applyStudioPatch = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => projectInput.extend({ fileId: z.string().uuid(), version: z.number().int().positive(), model: aiModelSchema, path: z.string().regex(/^(\/\d+)+$/).max(500), expected: z.string().min(1).max(80_000), prompt: z.string().trim().min(1).max(4000), zone: z.object({ x: z.number().finite().nonnegative(), y: z.number().finite().nonnegative(), width: z.number().finite().positive(), height: z.number().finite().positive(), viewportWidth: z.number().finite().positive(), viewportHeight: z.number().finite().positive() }).optional(), changes: z.array(z.object({ from: z.string().max(80), to: z.string().regex(/^#[\da-f]{6}$/i) })).min(1).max(16).optional(), imageId: z.string().uuid().optional(), mode: z.enum(["Modifier par texte", "Modifier le style", "Ajouter un élément", "Palette de marque", "Insérer une image"]) }).parse(input))
  .handler(async ({ data, context }): Promise<StudioResult> => {
    const db = context.supabase;
    try {
      const { file, rows, hash } = await readWorkspace(db, data.projectId, context.userId);
      if (file.id !== data.fileId || file.version !== data.version) throw new Error("La page a changé. Rechargez le projet avant de modifier.");
      const target = domTargets(file.content).find((t) => t.path === data.path);
      if (data.mode !== "Palette de marque" && (!target || file.content.slice(target.start, target.end) !== data.expected)) throw new Error("Sélection périmée : sélectionnez à nouveau l’élément.");
      const css = await db.from("project_code_files").select("content").eq("project_id", data.projectId).eq("file_name", "reconstructed.css").order("version", { ascending: false }).limit(1);
      if (css.error) throw new Error("Impossible de lire les styles du projet.");
      let fragment: string;
      if (data.mode === "Insérer une image") {
        if (!data.imageId) throw new Error("Choisissez une image générée.");
        const image = await db.from("ai_generated_images").select("image_url").eq("id", data.imageId).eq("project_id", data.projectId).eq("user_id", context.userId).maybeSingle();
        if (image.error || !image.data) throw new Error("Image introuvable dans ce projet.");
        fragment = insertImageIntoFragment(data.expected, image.data.image_url, data.prompt);
      } else try { const { generateFragment } = await import("./studio.server"); fragment = data.mode === "Palette de marque"
        ? rethemeDocument(file.content, css.data?.[0]?.content ?? "", data.changes ?? [])
        : await generateFragment(data.expected, immediateContext(file.content, target ?? (() => { throw new Error("Sélection introuvable."); })()), css.data?.[0]?.content ?? "", data.prompt + (data.zone ? `\nIndication visuelle (coordonnées en pixels dans la page, viewport ${data.zone.viewportWidth}×${data.zone.viewportHeight}) : ${JSON.stringify(data.zone)}. Retouche uniquement le fragment ciblé en tenant compte de cette zone.` : ""), data.mode, data.model); }
      catch (error) {
        if (data.mode === "Palette de marque") throw error;
        const { GatewayError } = await import("@lovable.dev/ai-gateway");
        console.error("[studio] generation", error);
        return { ok: false, message: error instanceof GatewayError && error.httpStatus === 402 ? "Crédits Lovable AI épuisés. Rechargez-les puis réessayez." : error instanceof GatewayError && error.httpStatus === 429 ? "Trop de demandes à l’IA. Réessayez plus tard." : "La modification IA a échoué. Votre page n’a pas été modifiée." };
      }
      const patch = data.mode === "Palette de marque" ? { content: fragment, fragment, start: 0 } : replaceTarget(file.content, data.path, data.expected, fragment);
      if (patch.content === file.content) throw new Error("L’IA n’a proposé aucun changement.");
      const meta = { fileId: file.id, start: patch.start, beforeHash: hash, afterHash: await documentHash(patch.content), order: Math.max(0, ...rows.map((r) => patchMetadata(r.highlight_zone)?.order ?? 0)) + 1 };
      const inserted = await db.from("studio_modifications").insert({ project_id: data.projectId, mode: "surgical", status: "pending_apply", target_selector: data.mode === "Palette de marque" ? "html" : target?.selector ?? "html", element_type: data.mode === "Palette de marque" ? "html" : target?.tag ?? "html", previous_html: data.mode === "Palette de marque" ? file.content : data.expected, patched_html: patch.fragment, prompt: data.prompt, highlight_zone: { ...meta, ...(data.zone ? { zone: data.zone } : {}) } }).select("id").single();
      if (inserted.error || !inserted.data) throw new Error("Impossible d’enregistrer l’historique. Aucune modification appliquée.");
      let saved: File;
      try { saved = await saveFile(db, file, patch.content); }
      catch (error) {
        // Leave pending on an ambiguous network failure: the next read reconciles by hash.
        throw error;
      }
      const finalized = await db.from("studio_modifications").update({ status: "applied" }).eq("id", inserted.data.id).select("id").single();
      if (finalized.error) throw new Error("La page est enregistrée, mais l’historique doit être synchronisé. Rechargez le projet.");
      const undoneIds = rows.filter((r) => r.status === "undone" && patchMetadata(r.highlight_zone)?.fileId === file.id).map((r) => r.id);
      if (undoneIds.length) {
        const discarded = await db.from("studio_modifications").update({ status: "superseded" }).in("id", undoneIds).eq("status", "undone");
        if (discarded.error) throw new Error("La modification est enregistrée. Rechargez pour synchroniser l’historique.");
      }
      if (data.mode === "Insérer une image" && data.imageId) await db.from("ai_generated_images").update({ inserted_into_section: true }).eq("id", data.imageId);
      return { ok: true, state: { canUndo: true, canRedo: false, count: rows.filter((r) => r.status === "applied" && patchMetadata(r.highlight_zone)?.fileId === file.id).length + 1 }, content: saved.content, version: saved.version, fileId: saved.id };
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Enregistrement impossible." }; }
  });

export const moveStudioHistory = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => projectInput.extend({ fileId: z.string().uuid(), version: z.number().int().positive(), direction: z.enum(["undo", "redo"]) }).parse(input))
  .handler(async ({ data, context }): Promise<StudioResult> => {
    const db = context.supabase;
    try {
      const { file, rows, hash } = await readWorkspace(db, data.projectId, context.userId);
      if (file.id !== data.fileId || file.version !== data.version) throw new Error("La page a changé. Rechargez avant de continuer.");
      const row = historyTarget(rows, hash, file.id, data.direction);
      if (!row) throw new Error("Aucune modification disponible dans cette direction.");
      const content = await replayPatch(file.content, row, data.direction);
      const pending = await db.from("studio_modifications").update({ status: `pending_${data.direction}` }).eq("id", row.id).eq("status", row.status).select("id").single();
      if (pending.error) throw new Error("L’historique a changé. Rechargez le projet.");
      const saved = await saveFile(db, file, content);
      const status = data.direction === "undo" ? "undone" : "applied";
      const finalized = await db.from("studio_modifications").update({ status }).eq("id", row.id).select("id").single();
      if (finalized.error) throw new Error("La page est enregistrée. Rechargez pour synchroniser l’historique.");
      row.status = status;
      const nextHash = await documentHash(content);
      return { ok: true, content, version: saved.version, fileId: file.id, state: { canUndo: Boolean(historyTarget(rows, nextHash, file.id, "undo")), canRedo: Boolean(historyTarget(rows, nextHash, file.id, "redo")), count: rows.filter((r) => ["applied", "undone"].includes(r.status) && patchMetadata(r.highlight_zone)?.fileId === file.id).length } };
    } catch (error) { return { ok: false, message: error instanceof Error ? error.message : "Impossible de modifier l’historique." }; }
  });