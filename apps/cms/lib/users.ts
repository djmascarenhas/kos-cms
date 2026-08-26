import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { Pool, type PoolClient } from "pg";

export const userRoles = ["master", "cms_diretor", "cms_membro", "sms_secretario", "sms_coordenador", "sms_ouvidoria"] as const;
export type UserRole = (typeof userRoles)[number] | "publico" | "membro_conselho" | "gestao" | "diretoria_cms" | "parceiro" | "criador" | "usuario";
export const userWallets = ["global", "parceiro", "designer"] as const;
export type UserWallet = (typeof userWallets)[number];
export type UserStatus = "pendente" | "ativo" | "suspenso" | "rejeitado";

export const accessGroupDefinitions = [
  { organization: "CMS", role: "master", title: "Master — Presidente do CMS", permissions: "Controle integral; aprova cadastros, define níveis, publica atos, valida documentos e análises, acompanha auditoria completa e coordenação." },
  { organization: "CMS", role: "cms_diretor", title: "Diretor do CMS", permissions: "Produz e revisa documentos, ações, publicações e deliberações; acompanha protocolos e demandas institucionais; não altera o Master nem a estrutura global de acessos." },
  { organization: "CMS", role: "cms_membro", title: "Membro do CMS", permissions: "Envia documentos, registra contribuições, acompanha protocolos próprios, responde solicitações atribuídas e consulta conteúdos internos autorizados." },
  { organization: "SMS", role: "sms_secretario", title: "Secretário Municipal de Saúde", permissions: "Gerencia a estrutura operacional da SMS, coordena demandas, valida alterações cadastrais das unidades e acompanha indicadores e relatórios recebidos." },
  { organization: "SMS", role: "sms_coordenador", title: "Coordenador da SMS", permissions: "Trata demandas encaminhadas à sua área ou unidade, atualiza dados e serviços sob sua responsabilidade, responde solicitações e anexa evidências." },
  { organization: "SMS", role: "sms_ouvidoria", title: "Ouvidoria da SMS", permissions: "Recebe, classifica, encaminha e acompanha reclamações, sugestões, denúncias e pedidos de informação; não publica respostas institucionais finais sem validação." },
] as const;

export type CmsUser = {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  status: UserStatus;
  councilPosition: string | null;
  councilSegment: string | null;
  whatsappPhone: string | null;
  wallet: UserWallet;
  partnerUserId: string | null;
  partnerName: string | null;
  isCmsPresident: boolean;
  approvedAt: string | null;
  createdAt: string;
  lastLoginAt: string | null;
};

export type UserSession = Pick<CmsUser, "id" | "fullName" | "email" | "role" | "isCmsPresident"> & {
  roles?: UserRole[];
  expiresAt: number;
};

const legacyRoleMap: Partial<Record<UserRole, UserRole>> = { publico: "cms_membro", membro_conselho: "cms_membro", usuario: "cms_membro", criador: "cms_membro", gestao: "cms_membro", diretoria_cms: "cms_diretor", parceiro: "cms_diretor" };

let pool: Pool | undefined;

function database() {
  const connectionString = process.env.ADMIN_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured");
  pool ??= new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000 });
  return pool;
}

const userSelect = `SELECT id, full_name AS "fullName", email, role::text AS role,
  status::text AS status, council_position AS "councilPosition", council_segment AS "councilSegment", whatsapp_phone AS "whatsappPhone", carteira::text AS wallet, partner_user_id AS "partnerUserId", (SELECT full_name FROM cms_users partner WHERE partner.id = cms_users.partner_user_id) AS "partnerName",
  COALESCE((SELECT array_agg(assignment.role::text ORDER BY assignment.granted_at) FROM cms_user_role_assignments assignment WHERE assignment.user_id = cms_users.id AND assignment.active), ARRAY[cms_users.role::text]) AS roles,
  is_cms_president AS "isCmsPresident", approved_at::text AS "approvedAt",
  created_at::text AS "createdAt", last_login_at::text AS "lastLoginAt" FROM cms_users`;

export function assignedRoles(user: Pick<UserSession, "role" | "roles">) {
  return [...new Set((user.roles?.length ? user.roles : [user.role]).map((role) => legacyRoleMap[role] ?? role))];
}

export function hasAssignedRole(user: Pick<UserSession, "role" | "roles">, role: UserRole) { return assignedRoles(user).includes(role); }
export function isCmsMember(user: Pick<UserSession, "role" | "roles">) { return assignedRoles(user).some((role) => ["master", "cms_diretor", "cms_membro"].includes(role)); }
export function canManageCms(user: Pick<UserSession, "role" | "roles">) { return assignedRoles(user).some((role) => ["master", "cms_diretor"].includes(role)); }
export function canManageSmsDirectory(user: Pick<UserSession, "role" | "roles">) { return assignedRoles(user).some((role) => ["master", "sms_secretario"].includes(role)); }
export function canHandleSmsDemands(user: Pick<UserSession, "role" | "roles">) { return assignedRoles(user).some((role) => ["master", "sms_secretario", "sms_coordenador", "sms_ouvidoria"].includes(role)); }
export function canPublishSmsResponse(user: Pick<UserSession, "role" | "roles">) { return assignedRoles(user).some((role) => ["master", "sms_secretario"].includes(role)); }
export function canManageCoordination(user: Pick<UserSession, "role" | "roles">) { return canManageCms(user) || hasAssignedRole(user, "sms_secretario"); }

export function hasRole(user: Pick<UserSession, "role" | "roles">, minimum: UserRole) {
  if (minimum === "master") return hasAssignedRole(user, "master");
  if (["cms_diretor", "diretoria_cms", "parceiro"].includes(minimum)) return canManageCms(user);
  if (["cms_membro", "membro_conselho", "usuario", "publico"].includes(minimum)) return isCmsMember(user);
  if (["criador", "gestao"].includes(minimum)) return canManageCms(user);
  return hasAssignedRole(user, minimum);
}

export function canPublish(user: Pick<UserSession, "role" | "roles">) {
  return canManageCms(user);
}

export function canApproveUsers(user: Pick<UserSession, "role" | "roles" | "isCmsPresident">) {
  return hasAssignedRole(user, "master");
}
export function canManageUsers(user: Pick<UserSession, "role" | "roles">) { return hasAssignedRole(user, "master"); }

export function roleLabel(role: UserRole) {
  return ({
    master: "Master — Presidente do CMS", cms_diretor: "Diretor do CMS", cms_membro: "Membro do CMS", sms_secretario: "Secretário da SMS", sms_coordenador: "Coordenador da SMS", sms_ouvidoria: "Ouvidoria da SMS", parceiro: "Diretor do CMS (legado)", criador: "Membro do CMS (legado)", usuario: "Membro do CMS (legado)", publico: "Membro do CMS (legado)", membro_conselho: "Membro do CMS (legado)", gestao: "Membro do CMS (legado)", diretoria_cms: "Diretor do CMS (legado)",
  } satisfies Record<UserRole, string>)[role];
}

export function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("base64url")}$${hash.toString("base64url")}`;
}

function verifyPassword(password: string, encoded: string) {
  const [algorithm, saltText, hashText] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltText || !hashText) return false;
  try {
    const expected = Buffer.from(hashText, "base64url");
    const actual = scryptSync(password, Buffer.from(saltText, "base64url"), expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function constantTimeMatch(value: string, expected: string) {
  const received = Buffer.from(value);
  const configured = Buffer.from(expected);
  return received.length === configured.length && timingSafeEqual(received, configured);
}

export async function getActiveUser(id: string) {
  const result = await database().query<CmsUser>(`${userSelect} WHERE id = $1 AND status = 'ativo'`, [id]);
  return result.rows[0] ?? null;
}

async function bootstrapLegacyMaster(email: string, password: string) {
  const configuredEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const configuredPassword = process.env.ADMIN_PASSWORD;
  if (!configuredEmail || !configuredPassword || !constantTimeMatch(email, configuredEmail) || !constantTimeMatch(password, configuredPassword)) return null;
  const result = await database().query<CmsUser>(
    `INSERT INTO cms_users (full_name, email, password_hash, role, status, approved_at)
     VALUES ('Administrador Master', $1, $2, 'master', 'ativo', now())
     ON CONFLICT (lower(email)) DO UPDATE SET role = 'master', status = 'ativo', updated_at = now()
     RETURNING id, full_name AS "fullName", email, role::text AS role, status::text AS status,
       council_position AS "councilPosition", council_segment AS "councilSegment", whatsapp_phone AS "whatsappPhone",
       is_cms_president AS "isCmsPresident", approved_at::text AS "approvedAt",
       created_at::text AS "createdAt", last_login_at::text AS "lastLoginAt"`,
    [email, hashPassword(password)],
  );
  return result.rows[0] ?? null;
}

export type AuthenticationResult =
  | { kind: "ok"; user: CmsUser }
  | { kind: "invalid" | "pending" | "suspended" };

export async function authenticateUser(email: string, password: string): Promise<AuthenticationResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await database().query<CmsUser & { passwordHash: string }>(
    `${userSelect.replace(/ FROM cms_users$/, ", password_hash AS \"passwordHash\" FROM cms_users")} WHERE lower(email) = $1`,
    [normalizedEmail],
  );
  let user: (CmsUser & { passwordHash?: string }) | null = result.rows[0] ?? null;
  if (!user) user = await bootstrapLegacyMaster(normalizedEmail, password);
  if (!user) return { kind: "invalid" };
  if (user.status === "pendente") return { kind: "pending" };
  if (user.status !== "ativo") return { kind: "suspended" };
  if ("passwordHash" in user && user.passwordHash && !verifyPassword(password, user.passwordHash)) return { kind: "invalid" };
  if (!("passwordHash" in user) && !(process.env.ADMIN_PASSWORD && constantTimeMatch(password, process.env.ADMIN_PASSWORD))) return { kind: "invalid" };
  await database().query("UPDATE cms_users SET last_login_at = now(), updated_at = now() WHERE id = $1", [user.id]);
  return { kind: "ok", user };
}

export async function registerCouncilMember(input: {
  fullName: string;
  email: string;
  password: string;
  councilPosition: string;
  councilSegment: string;
  whatsappPhone: string | null;
}) {
  const email = input.email.trim().toLowerCase();
  const existing = await database().query<{ status: UserStatus }>("SELECT status::text AS status FROM cms_users WHERE lower(email) = $1", [email]);
  if (existing.rows[0]) return { created: false, status: existing.rows[0].status };
  await database().query(
    `INSERT INTO cms_users (full_name, email, password_hash, role, status, council_position, council_segment, whatsapp_phone)
     VALUES ($1, $2, $3, 'cms_membro', 'pendente', $4, $5, $6)`,
    [input.fullName.trim(), email, hashPassword(input.password), input.councilPosition.trim(), input.councilSegment.trim() || null, input.whatsappPhone],
  );
  return { created: true, status: "pendente" as const };
}

export async function createCouncilRegistrationVerification(input: { fullName: string; email: string; password: string; councilPosition: string; councilSegment: string; whatsappPhone: string | null }) {
  const email = input.email.trim().toLowerCase();
  const existing = await database().query("SELECT 1 FROM cms_users WHERE lower(email) = $1", [email]);
  if (existing.rowCount) return { created: false as const, token: "" };
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await database().query(
    `INSERT INTO pending_council_registrations (full_name, email, password_hash, council_position, council_segment, whatsapp_phone, token_hash, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,now() + interval '15 minutes')
     ON CONFLICT (lower(email)) DO UPDATE SET full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash,
       council_position = EXCLUDED.council_position, council_segment = EXCLUDED.council_segment, whatsapp_phone = EXCLUDED.whatsapp_phone,
       token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at, confirmed_at = NULL, created_at = now()`,
    [input.fullName.trim(), email, hashPassword(input.password), input.councilPosition.trim(), input.councilSegment.trim() || null, input.whatsappPhone, tokenHash],
  );
  return { created: true as const, token };
}

export async function confirmCouncilRegistrationEmail(token: string) {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const pending = await connection.query<{ fullName: string; email: string; passwordHash: string; councilPosition: string; councilSegment: string | null; whatsappPhone: string | null }>(
      `SELECT full_name AS "fullName", email, password_hash AS "passwordHash", council_position AS "councilPosition", council_segment AS "councilSegment", whatsapp_phone AS "whatsappPhone"
       FROM pending_council_registrations WHERE token_hash = $1 AND expires_at > now() AND confirmed_at IS NULL FOR UPDATE`, [tokenHash],
    );
    const record = pending.rows[0];
    if (!record) { await connection.query("ROLLBACK"); return { confirmed: false as const, created: false as const, fullName: "", email: "" }; }
    const exists = await connection.query("SELECT 1 FROM cms_users WHERE lower(email) = $1", [record.email]);
    if (!exists.rowCount) await connection.query(
      `INSERT INTO cms_users (full_name, email, password_hash, role, status, council_position, council_segment, whatsapp_phone)
       VALUES ($1,$2,$3,'cms_membro','pendente',$4,$5,$6)`, [record.fullName, record.email, record.passwordHash, record.councilPosition, record.councilSegment, record.whatsappPhone],
    );
    await connection.query("UPDATE pending_council_registrations SET confirmed_at = now() WHERE token_hash = $1", [tokenHash]);
    await connection.query("COMMIT");
    return { confirmed: true as const, created: !exists.rowCount, fullName: record.fullName, email: record.email };
  } catch (error) { await connection.query("ROLLBACK"); throw error; } finally { connection.release(); }
}

export async function listApprovalNotificationRecipients() {
  return (await database().query<{ email: string }>(`SELECT email FROM cms_users WHERE status = 'ativo' AND is_cms_president = true ORDER BY full_name`)).rows.map((row) => row.email);
}

export async function getAdminAlertSummary(actor: UserSession) {
  if (!canApproveUsers(actor)) return { pendingApprovals: 0, pendingEmailConfirmations: 0, pendingPasswordChanges: 0, tone: "green" as const, label: "Seu perfil não possui pendências administrativas." };
  const [approvals, confirmations, passwords] = await Promise.all([
    database().query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms_users WHERE status = 'pendente'"),
    database().query<{ total: string }>("SELECT COUNT(*)::text AS total FROM pending_council_registrations WHERE confirmed_at IS NULL AND expires_at > now()"),
    database().query<{ total: string }>("SELECT COUNT(*)::text AS total FROM password_reset_requests WHERE status = 'pendente'"),
  ]);
  const pendingApprovals = Number(approvals.rows[0]?.total ?? 0); const pendingEmailConfirmations = Number(confirmations.rows[0]?.total ?? 0); const pendingPasswordChanges = Number(passwords.rows[0]?.total ?? 0);
  const total = pendingApprovals + pendingPasswordChanges;
  return { pendingApprovals, pendingEmailConfirmations, pendingPasswordChanges, tone: total ? "red" as const : pendingEmailConfirmations ? "blue" as const : "green" as const, label: total ? `${total} pendência(s) aguardam avaliação institucional.` : pendingEmailConfirmations ? "Há cadastros aguardando confirmação de e-mail." : "Não há pendências administrativas no momento." };
}

export async function requestPasswordChange(input: { email: string; password: string; ip: string | null; userAgent: string | null }) {
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const user = await connection.query<{ id: string }>("SELECT id FROM cms_users WHERE lower(email) = $1 AND status = 'ativo' FOR UPDATE", [input.email.trim().toLowerCase()]);
    if (user.rows[0]) {
      await connection.query("UPDATE password_reset_requests SET status = 'cancelado', reviewed_at = now() WHERE user_id = $1 AND status = 'pendente'", [user.rows[0].id]);
      await connection.query(
        `INSERT INTO password_reset_requests (user_id, requested_password_hash, request_ip, user_agent)
         VALUES ($1, $2, $3::inet, $4)`,
        [user.rows[0].id, hashPassword(input.password), input.ip, input.userAgent],
      );
    }
    await connection.query("COMMIT");
  } catch (error) {
    await connection.query("ROLLBACK");
    throw error;
  } finally {
    connection.release();
  }
}

export async function createPasswordResetLink(input: { email: string; ip: string | null; userAgent: string | null }) {
  const email = input.email.trim().toLowerCase();
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const account = await connection.query<{ id: string; fullName: string; email: string }>(
      `SELECT id, full_name AS "fullName", email FROM cms_users
       WHERE lower(email) = $1 AND status = 'ativo' FOR UPDATE`,
      [email],
    );
    const user = account.rows[0];
    if (!user) {
      await connection.query("COMMIT");
      return null;
    }
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await connection.query(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE user_id = $1 AND used_at IS NULL`,
      [user.id],
    );
    await connection.query(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, requested_ip, user_agent)
       VALUES ($1, $2, now() + interval '2 minutes', $3::inet, $4)`,
      [user.id, tokenHash, input.ip, input.userAgent],
    );
    await connection.query("COMMIT");
    return { ...user, token };
  } catch (error) {
    await connection.query("ROLLBACK");
    throw error;
  } finally {
    connection.release();
  }
}

export async function resetPasswordWithToken(input: { token: string; password: string; ip: string | null; userAgent: string | null }) {
  const tokenHash = createHash("sha256").update(input.token).digest("hex");
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const result = await connection.query<{ userId: string; fullName: string; email: string }>(
      `SELECT token.user_id AS "userId", account.full_name AS "fullName", account.email
       FROM password_reset_tokens token JOIN cms_users account ON account.id = token.user_id
       WHERE token.token_hash = $1 AND token.used_at IS NULL AND token.expires_at > now()
         AND account.status = 'ativo' FOR UPDATE OF token, account`,
      [tokenHash],
    );
    const reset = result.rows[0];
    if (!reset) {
      await connection.query("ROLLBACK");
      return false;
    }
    await connection.query(
      `UPDATE cms_users SET password_hash = $2, password_changed_at = now(), updated_at = now() WHERE id = $1`,
      [reset.userId, hashPassword(input.password)],
    );
    await connection.query(
      `UPDATE password_reset_tokens SET used_at = now() WHERE token_hash = $1`,
      [tokenHash],
    );
    await connection.query(
      `UPDATE password_reset_tokens SET used_at = now()
       WHERE user_id = $1 AND used_at IS NULL AND token_hash <> $2`,
      [reset.userId, tokenHash],
    );
    await connection.query(
      `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_name, actor_email, source_ip, user_agent)
       VALUES ('user', $1, 'password_reset_completed', $2::jsonb, $3, $4, $5::inet, $6)`,
      [reset.userId, JSON.stringify({ via: "email_link" }), reset.fullName, reset.email, input.ip, input.userAgent],
    );
    await connection.query("COMMIT");
    return true;
  } catch (error) {
    await connection.query("ROLLBACK");
    throw error;
  } finally {
    connection.release();
  }
}

export type PasswordRequest = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  requestedAt: string;
};

export async function listUsersAndRequests(actor: UserSession) {
  if (!canManageUsers(actor)) throw new Error("forbidden");
  const [users, requests] = await Promise.all([
    database().query<CmsUser>(`${userSelect} ORDER BY CASE status WHEN 'pendente' THEN 0 ELSE 1 END, created_at DESC`),
    database().query<PasswordRequest>(
      `SELECT request.id, request.user_id AS "userId", account.full_name AS "fullName", account.email,
       request.requested_at::text AS "requestedAt" FROM password_reset_requests request
       JOIN cms_users account ON account.id = request.user_id WHERE request.status = 'pendente'
       ORDER BY request.requested_at`),
  ]);
  return { users: users.rows, passwordRequests: requests.rows };
}

async function addUserAudit(connection: PoolClient, actor: UserSession, targetId: string, action: string, details: Record<string, unknown>) {
  await connection.query(
    `INSERT INTO audit_logs (entity_type, entity_id, action, details, actor_user_id, actor_name, actor_email, actor_role)
     VALUES ('user', $1, $2, $3::jsonb, $4, $5, $6, $7)`,
    [targetId, action, JSON.stringify(details), actor.id, actor.fullName, actor.email, actor.role],
  );
}

export async function approveUser(userId: string, actor: UserSession) {
  if (!canApproveUsers(actor)) throw new Error("forbidden");
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const target = await connection.query<{ fullName: string; email: string }>(
      `UPDATE cms_users SET status = 'ativo', role = 'cms_membro', approved_by = $2,
       approved_at = now(), updated_at = now() WHERE id = $1 AND status = 'pendente'
       RETURNING full_name AS "fullName", email`,
      [userId, actor.id],
    );
    if (!target.rows[0]) throw new Error("not_found");
    await addUserAudit(connection, actor, userId, "user_approved", { role: "cms_membro", ...target.rows[0] });
    await connection.query("COMMIT");
    return target.rows[0];
  } catch (error) {
    await connection.query("ROLLBACK");
    throw error;
  } finally { connection.release(); }
}

export async function rejectUser(userId: string, actor: UserSession) {
  if (!canApproveUsers(actor)) throw new Error("forbidden");
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const target = await connection.query<{ email: string }>("UPDATE cms_users SET status = 'rejeitado', is_cms_president = false, updated_at = now() WHERE id = $1 AND status = 'pendente' RETURNING email", [userId]);
    if (!target.rows[0]) throw new Error("not_found");
    await addUserAudit(connection, actor, userId, "user_rejected", target.rows[0]);
    await connection.query("COMMIT");
  } catch (error) { await connection.query("ROLLBACK"); throw error; }
  finally { connection.release(); }
}

function primaryRole(roles: UserRole[]) {
  return (["master", "cms_diretor", "sms_secretario", "sms_coordenador", "sms_ouvidoria", "cms_membro"] as const).find((role) => roles.includes(role)) ?? "cms_membro";
}

export async function updateUserAccess(userId: string, roles: UserRole[], status: UserStatus, isPresident: boolean, actor: UserSession) {
  if (!canManageUsers(actor)) throw new Error("forbidden");
  const selectedRoles = [...new Set(roles)].filter((role): role is (typeof userRoles)[number] => userRoles.includes(role as (typeof userRoles)[number]));
  if (!selectedRoles.length || !["ativo", "suspenso", "rejeitado"].includes(status)) throw new Error("validation");
  if (isPresident && !selectedRoles.includes("master")) throw new Error("president_role");
  if (selectedRoles.includes("master") && !isPresident) throw new Error("master_president");
  if (userId === actor.id && (!selectedRoles.includes("master") || status !== "ativo")) throw new Error("self_lockout");
  const role = primaryRole(selectedRoles);
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    if (isPresident) await connection.query("UPDATE cms_users SET is_cms_president = false, updated_at = now() WHERE is_cms_president = true AND id <> $1", [userId]);
    const target = await connection.query<{ email: string }>(
      `UPDATE cms_users SET role = $2, status = $3, is_cms_president = $4,
       approved_by = CASE WHEN $3 = 'ativo' THEN COALESCE(approved_by, $5) ELSE approved_by END,
       approved_at = CASE WHEN $3 = 'ativo' THEN COALESCE(approved_at, now()) ELSE approved_at END,
       updated_at = now() WHERE id = $1 RETURNING email`,
      [userId, role, status, isPresident, actor.id],
    );
    if (!target.rows[0]) throw new Error("not_found");
    await connection.query(`UPDATE cms_user_role_assignments SET active = false, revoked_at = now(), revoked_by_user_id = $3
      WHERE user_id = $1 AND role <> ALL($2::cms_user_role[]) AND active = true`, [userId, selectedRoles, actor.id]);
    for (const assignedRole of selectedRoles) await connection.query(
      `INSERT INTO cms_user_role_assignments (user_id, role, active, granted_by_user_id, granted_at, revoked_at, revoked_by_user_id)
       VALUES ($1,$2,true,$3,now(),NULL,NULL)
       ON CONFLICT (user_id, role) DO UPDATE SET active = true, granted_by_user_id = EXCLUDED.granted_by_user_id,
         granted_at = now(), revoked_at = NULL, revoked_by_user_id = NULL`, [userId, assignedRole, actor.id],
    );
    await addUserAudit(connection, actor, userId, "user_access_updated", { email: target.rows[0].email, roles: selectedRoles, primaryRole: role, status, isPresident });
    await connection.query("COMMIT");
  } catch (error) { await connection.query("ROLLBACK"); throw error; }
  finally { connection.release(); }
}

export async function reviewPasswordRequest(requestId: string, approve: boolean, actor: UserSession) {
  if (!canApproveUsers(actor)) throw new Error("forbidden");
  const connection = await database().connect();
  try {
    await connection.query("BEGIN");
    const request = await connection.query<{ userId: string; passwordHash: string; email: string }>(
      `SELECT request.user_id AS "userId", request.requested_password_hash AS "passwordHash", account.email
       FROM password_reset_requests request JOIN cms_users account ON account.id = request.user_id
       WHERE request.id = $1 AND request.status = 'pendente' FOR UPDATE`,
      [requestId],
    );
    if (!request.rows[0]) throw new Error("not_found");
    if (approve) await connection.query("UPDATE cms_users SET password_hash = $2, password_changed_at = now(), updated_at = now() WHERE id = $1", [request.rows[0].userId, request.rows[0].passwordHash]);
    await connection.query("UPDATE password_reset_requests SET status = $2, reviewed_by = $3, reviewed_at = now() WHERE id = $1", [requestId, approve ? "aprovado" : "rejeitado", actor.id]);
    await addUserAudit(connection, actor, request.rows[0].userId, approve ? "password_change_approved" : "password_change_rejected", { email: request.rows[0].email });
    await connection.query("COMMIT");
  } catch (error) { await connection.query("ROLLBACK"); throw error; }
  finally { connection.release(); }
}
