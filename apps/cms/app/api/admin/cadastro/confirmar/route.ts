import { NextResponse } from "next/server";
import { sendPendingApprovalAlertEmail } from "../../../../../lib/email";
import { confirmCouncilRegistrationEmail, listApprovalNotificationRecipients } from "../../../../../lib/users";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!token || token.length > 200) return NextResponse.redirect(new URL("/admin/login?cadastro=link_invalido", origin), 303);
  try {
    const result = await confirmCouncilRegistrationEmail(token);
    if (!result.confirmed) return NextResponse.redirect(new URL("/admin/login?cadastro=link_invalido", origin), 303);
    if (result.created) {
      try {
        const recipients = await listApprovalNotificationRecipients();
        await sendPendingApprovalAlertEmail({ recipients, fullName: result.fullName, email: result.email });
      } catch { console.error("Não foi possível enviar o alerta de novo cadastro."); }
    }
    return NextResponse.redirect(new URL(`/admin/login?cadastro=${result.created ? "pendente" : "existente"}`, origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/login?cadastro=link_invalido", origin), 303);
  }
}
