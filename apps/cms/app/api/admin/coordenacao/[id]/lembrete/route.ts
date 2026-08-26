import { NextResponse } from "next/server";
import { getCoordinationReminderTarget, recordCoordinationReminder } from "../../../../../../lib/coordination";
import { sendCoordinationNotificationEmail } from "../../../../../../lib/email";
import { getAdminSession } from "../../../../../../lib/session";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession();
  const { id } = await params;
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  try {
    const coordinator = await getCoordinationReminderTarget(id, session);
    const sent = await sendCoordinationNotificationEmail({ ...coordinator, to: coordinator.email, type: "reminder", portalUrl: `${origin}/admin/minhas-atualizacoes` });
    if (!sent) return NextResponse.redirect(new URL("/admin/coordenacao?erro=email", origin), 303);
    await recordCoordinationReminder(id, session);
    return NextResponse.redirect(new URL("/admin/coordenacao?lembrete=1", origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/coordenacao?erro=lembrete", origin), 303);
  }
}
