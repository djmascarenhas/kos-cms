import { NextResponse } from "next/server";
import { createAssignment } from "../../../../lib/coordination";
import { sendCoordinationNotificationEmail } from "../../../../lib/email";
import { getAdminSession } from "../../../../lib/session";

export async function POST(request: Request) {
  const session = await getAdminSession();
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const form = await request.formData();
  const coordinatorUserId = String(form.get("coordinatorUserId") ?? "");
  const [resourceType, resourceId] = String(form.get("resource") ?? "").split(":");
  const subject = String(form.get("subject") ?? "").trim();
  const instructions = String(form.get("instructions") ?? "").trim();
  const dueDate = String(form.get("dueDate") ?? "").trim() || null;
  if (!coordinatorUserId || !["acao", "unidade_saude"].includes(resourceType) || !resourceId || subject.length < 5 || instructions.length < 5) return NextResponse.redirect(new URL("/admin/coordenacao?erro=validacao", origin), 303);
  try {
    const coordinator = await createAssignment({ coordinatorUserId, resourceType: resourceType as "acao" | "unidade_saude", resourceId, subject, instructions, dueDate, actor: session });
    const notified = await sendCoordinationNotificationEmail({ ...coordinator, to: coordinator.email, type: "new_request", portalUrl: `${origin}/admin/minhas-atualizacoes` });
    return NextResponse.redirect(new URL(`/admin/coordenacao?salvo=1${notified ? "" : "&aviso=email"}`, origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/coordenacao?erro=salvar", origin), 303);
  }
}
