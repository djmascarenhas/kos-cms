import { NextResponse } from "next/server";
import { addCmsActionUpdate } from "../../../../../../lib/cms-actions";
import { getAdminSession } from "../../../../../../lib/session";

export async function POST(request: Request, context: RouteContext<"/api/admin/acoes/[id]/atualizacoes">) {
  const { id } = await context.params; const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession(); if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(new URL("/admin/acoes?erro=validacao", origin), 303);
  const form = await request.formData(); const title = String(form.get("title") ?? "").trim(); const notes = String(form.get("notes") ?? "").trim(); const updateDate = String(form.get("updateDate") ?? ""); const isPublic = form.get("isPublic") === "on";
  if (title.length < 3 || title.length > 180 || notes.length < 3 || notes.length > 4000 || !/^\d{4}-\d{2}-\d{2}$/.test(updateDate)) return NextResponse.redirect(new URL(`/admin/acoes/${id}?erro=atualizacao`, origin), 303);
  try { await addCmsActionUpdate(id, { title, notes, updateDate, isPublic, actor: session }); return NextResponse.redirect(new URL(`/admin/acoes/${id}?salvo=1`, origin), 303); }
  catch { return NextResponse.redirect(new URL(`/admin/acoes/${id}?erro=atualizacao`, origin), 303); }
}
