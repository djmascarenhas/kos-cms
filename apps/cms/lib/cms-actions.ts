import { Pool } from "pg";
import { hasRole, type UserSession } from "./users";

export const actionCategories = ["convenio", "recursos", "fiscalizacao", "deliberacao", "inauguracao_evento", "reclamacao_relato", "outra"] as const;
export const actionStatuses = ["planejada", "em_andamento", "concluida", "com_pendencia", "suspensa"] as const;
export const publicationStatuses = ["rascunho", "aguardando_aprovacao", "publicada", "devolvida", "arquivada"] as const;
export type ActionCategory = (typeof actionCategories)[number];
export type ActionStatus = (typeof actionStatuses)[number];
export type PublicationStatus = (typeof publicationStatuses)[number];

export const actionCategoryLabels: Record<ActionCategory, string> = {
  convenio: "Convênios e parcerias", recursos: "Aplicação de recursos", fiscalizacao: "Fiscalizações e visitas",
  deliberacao: "Deliberações", inauguracao_evento: "Inaugurações e eventos", reclamacao_relato: "Reclamações e relatos", outra: "Outra ação",
};
export const actionStatusLabels: Record<ActionStatus, string> = {
  planejada: "Planejada", em_andamento: "Em andamento", concluida: "Concluída", com_pendencia: "Com pendência", suspensa: "Suspensa",
};
export const publicationStatusLabels: Record<PublicationStatus, string> = {
  rascunho: "Rascunho", aguardando_aprovacao: "Aguardando aprovação", publicada: "Publicada", devolvida: "Devolvida para ajuste", arquivada: "Arquivada",
};

export type CmsAction = {
  id: string; title: string; category: ActionCategory; actionStatus: ActionStatus; publicationStatus: PublicationStatus;
  summary: string; description: string | null; location: string | null; actionDate: string | null; responsibleArea: string | null;
  sourceReference: string | null; createdByUserId: string; createdByName: string; approvedByName: string | null;
  approvedAt: string | null; publishedAt: string | null; createdAt: string; updatedAt: string;
};
export type ActionUpdate = { id: string; title: string; notes: string; updateDate: string; isPublic: boolean; createdByName: string; createdAt: string };
export type ActionEvent = { id: string; eventType: string; details: Record<string, unknown>; createdByName: string | null; createdAt: string };

let readerPool: Pool | undefined;
let editorPool: Pool | undefined;
function reader() { if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not configured"); readerPool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 2, idleTimeoutMillis: 10_000 }); return readerPool; }
function editor() { const url = process.env.ADMIN_DATABASE_URL ?? process.env.DATABASE_URL; if (!url) throw new Error("DATABASE_URL is not configured"); editorPool ??= new Pool({ connectionString: url, max: 2, idleTimeoutMillis: 10_000 }); return editorPool; }

const selectAction = `SELECT action.id, action.title, action.category::text AS category, action.action_status AS "actionStatus",
 action.publication_status AS "publicationStatus", action.summary, action.description, action.location,
 action.action_date::text AS "actionDate", action.responsible_area AS "responsibleArea", action.source_reference AS "sourceReference",
 action.created_by_user_id AS "createdByUserId", creator.full_name AS "createdByName", approver.full_name AS "approvedByName",
 action.approved_at::text AS "approvedAt", action.published_at::text AS "publishedAt", action.created_at::text AS "createdAt", action.updated_at::text AS "updatedAt"
 FROM cms_actions action JOIN cms_users creator ON creator.id = action.created_by_user_id
 LEFT JOIN cms_users approver ON approver.id = action.approved_by_user_id`;

function mayEdit(action: CmsAction, actor: UserSession) { return hasRole(actor, "gestao") || action.createdByUserId === actor.id; }

export async function listCmsActions(actor?: UserSession) {
  const access = actor && !hasRole(actor, "gestao") ? "WHERE action.created_by_user_id = $1" : "";
  const values = access ? [actor!.id] : [];
  return (await reader().query<CmsAction>(`${selectAction} ${access} ORDER BY action.created_at DESC`, values)).rows;
}
export async function listPublicCmsActions(category?: ActionCategory) {
  const filter = category ? " AND action.category = $1" : "";
  const values = category ? [category] : [];
  return (await reader().query<CmsAction>(`${selectAction} WHERE action.publication_status = 'publicada'${filter} ORDER BY action.published_at DESC, action.created_at DESC`, values)).rows;
}
export async function getCmsAction(id: string, actor?: UserSession) {
  const condition = actor ? (!hasRole(actor, "gestao") ? "AND action.created_by_user_id = $2" : "") : "AND action.publication_status = 'publicada'";
  const values = actor && !hasRole(actor, "gestao") ? [id, actor.id] : [id];
  const action = (await reader().query<CmsAction>(`${selectAction} WHERE action.id = $1 ${condition}`, values)).rows[0] ?? null;
  if (!action) return null;
  const updateCondition = actor && hasRole(actor, "gestao") ? "" : "AND update.is_public = true";
  const [updates, events] = await Promise.all([
    reader().query<ActionUpdate>(`SELECT update.id, update.title, update.notes, update.update_date::text AS "updateDate", update.is_public AS "isPublic", user.full_name AS "createdByName", update.created_at::text AS "createdAt" FROM cms_action_updates update JOIN cms_users user ON user.id = update.created_by_user_id WHERE update.action_id = $1 ${updateCondition} ORDER BY update.update_date DESC, update.created_at DESC`, [id]),
    actor ? reader().query<ActionEvent>(`SELECT event.id, event.event_type AS "eventType", event.details, user.full_name AS "createdByName", event.created_at::text AS "createdAt" FROM cms_action_events event LEFT JOIN cms_users user ON user.id = event.created_by_user_id WHERE event.action_id = $1 ORDER BY event.created_at DESC`, [id]) : Promise.resolve({ rows: [] as ActionEvent[] }),
  ]);
  return { action, updates: updates.rows, events: events.rows, mayEdit: actor ? mayEdit(action, actor) : false, mayPublish: actor ? hasRole(actor, "diretoria_cms") : false };
}

async function event(connection: Pool, actionId: string, eventType: string, actor: UserSession, details: Record<string, unknown>) {
  await connection.query(`INSERT INTO cms_action_events (action_id, event_type, details, created_by_user_id) VALUES ($1, $2, $3::jsonb, $4)`, [actionId, eventType, JSON.stringify(details), actor.id]);
  await connection.query(`INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_user_id, actor_name, actor_email, actor_role) VALUES ('cms_action', $1, $2, $3::jsonb, $4, $5, $6, $7)`, [actionId, eventType, JSON.stringify(details), actor.id, actor.fullName, actor.email, actor.role]);
}

export async function createCmsAction(input: Omit<CmsAction, "id" | "createdByUserId" | "createdByName" | "approvedByName" | "approvedAt" | "publishedAt" | "createdAt" | "updatedAt" | "publicationStatus"> & { actor: UserSession }) {
  if (!hasRole(input.actor, "gestao")) throw new Error("forbidden");
  const publicationStatus: PublicationStatus = hasRole(input.actor, "diretoria_cms") ? "aguardando_aprovacao" : "rascunho";
  const result = await editor().query<{ id: string }>(`INSERT INTO cms_actions (title, category, action_status, publication_status, summary, description, location, action_date, responsible_area, source_reference, created_by_user_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`, [input.title, input.category, input.actionStatus, publicationStatus, input.summary, input.description, input.location, input.actionDate, input.responsibleArea, input.sourceReference, input.actor.id]);
  await event(editor(), result.rows[0].id, "action_created", input.actor, { title: input.title, category: input.category, publicationStatus });
  return result.rows[0].id;
}
export async function addCmsActionUpdate(actionId: string, input: { title: string; notes: string; updateDate: string; isPublic: boolean; actor: UserSession }) {
  const current = await getCmsAction(actionId, input.actor); if (!current || !current.mayEdit) throw new Error("forbidden");
  await editor().query(`INSERT INTO cms_action_updates (action_id, title, notes, update_date, is_public, created_by_user_id) VALUES ($1,$2,$3,$4,$5,$6)`, [actionId, input.title, input.notes, input.updateDate, input.isPublic && hasRole(input.actor, "diretoria_cms"), input.actor.id]);
  await editor().query("UPDATE cms_actions SET updated_at = now() WHERE id = $1", [actionId]);
  await event(editor(), actionId, "action_update_added", input.actor, { title: input.title, isPublic: input.isPublic && hasRole(input.actor, "diretoria_cms") });
}
export async function reviewCmsAction(actionId: string, publicationStatus: PublicationStatus, actor: UserSession) {
  if (!hasRole(actor, "diretoria_cms") || !["aguardando_aprovacao", "publicada", "devolvida", "arquivada"].includes(publicationStatus)) throw new Error("forbidden");
  const result = await editor().query(`UPDATE cms_actions SET publication_status = $2, approved_by_user_id = $3, approved_at = now(), published_at = CASE WHEN $2 = 'publicada' THEN COALESCE(published_at, now()) ELSE published_at END, updated_at = now() WHERE id = $1 RETURNING id`, [actionId, publicationStatus, actor.id]);
  if (!result.rowCount) throw new Error("not_found");
  await event(editor(), actionId, "publication_reviewed", actor, { publicationStatus });
}
