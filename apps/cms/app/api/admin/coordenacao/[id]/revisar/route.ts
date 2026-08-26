import { NextResponse } from "next/server";
import { reviewCoordinationRequest } from "../../../../../../lib/coordination";
import { sendCoordinationNotificationEmail } from "../../../../../../lib/email";
import { getAdminSession } from "../../../../../../lib/session";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession();
  const { id } = await params;
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const form = await request.formData();
  const decision = String(form.get("decision") ?? "");
  const notes = String(form.get("notes") ?? "").trim();
  if (!['devolvida', 'concluida'].includes(decision) || notes.length > 4000 || (decision === "devolvida" && notes.length < 5)) return NextResponse.redirect(new URL("/admin/coordenacao?erro=validacao", origin), 303);
  try {
    const coordinator = await reviewCoordinationRequest({ id, decision: decision as "devolvida" | "concluida", notes, actor: session });
    const notified = decision === "devolvida" ? await sendCoordinationNotificationEmail({ ...coordinator, to: coordinator.email, type: "returned_for_adjustment", portalUrl: `${origin}/admin/minhas-atualizacoes` }) : true;
    return NextResponse.redirect(new URL(`/admin/coordenacao?revisado=1${notified ? "" : "&aviso=email"}`, origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/coordenacao?erro=revisar", origin), 303);
  }
}
