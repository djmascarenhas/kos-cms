import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { updateUserAccess, userRoles, type UserRole, type UserStatus } from "@/lib/users";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br"; const session = await getAdminSession(); const { id } = await params;
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const form = await request.formData(); const roles = form.getAll("roles").map(String) as UserRole[]; const status = String(form.get("status")) as UserStatus; const isPresident = form.get("isPresident") === "on";
  if (!roles.length || roles.some((role) => !userRoles.includes(role as (typeof userRoles)[number])) || !["ativo", "suspenso", "rejeitado"].includes(status)) return NextResponse.redirect(new URL("/admin/usuarios?erro=validacao", origin), 303);
  try { await updateUserAccess(id, roles, status, isPresident, session); return NextResponse.redirect(new URL("/admin/usuarios?salvo=1", origin), 303); }
  catch (error) { const reason = error instanceof Error ? error.message : "atualizar"; console.error("Falha ao atualizar funções de usuário:", error); const safeReason = ["master_president", "president_role", "self_lockout"].includes(reason) ? reason : "atualizar"; const label = safeReason === "master_president" ? "master_presidente" : safeReason === "president_role" ? "presidente_master" : safeReason === "self_lockout" ? "propria_conta" : safeReason; return NextResponse.redirect(new URL(`/admin/usuarios?erro=${label}`, origin), 303); }
}
