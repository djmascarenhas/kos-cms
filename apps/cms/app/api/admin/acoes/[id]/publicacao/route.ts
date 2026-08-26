import { NextResponse } from "next/server";
import { publicationStatuses, reviewCmsAction, type PublicationStatus } from "../../../../../../lib/cms-actions";
import { getAdminSession } from "../../../../../../lib/session";

export async function POST(request: Request, context: RouteContext<"/api/admin/acoes/[id]/publicacao">) {
  const { id } = await context.params; const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession(); if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const status = String((await request.formData()).get("publicationStatus") ?? "") as PublicationStatus;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !publicationStatuses.includes(status)) return NextResponse.redirect(new URL(`/admin/acoes/${id}?erro=publicacao`, origin), 303);
  try { await reviewCmsAction(id, status, session); return NextResponse.redirect(new URL(`/admin/acoes/${id}?publicado=1`, origin), 303); }
  catch { return NextResponse.redirect(new URL(`/admin/acoes/${id}?erro=publicacao`, origin), 303); }
}
