import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { approveUser } from "@/lib/users";
import { sendUserApprovedEmail } from "@/lib/email";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br"; const session = await getAdminSession(); const { id } = await params;
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  try { const user = await approveUser(id, session); try { await sendUserApprovedEmail({ to: user.email, fullName: user.fullName }); } catch { console.error("Não foi possível enviar o comunicado de aprovação."); } return NextResponse.redirect(new URL("/admin/usuarios?salvo=1", origin), 303); }
  catch { return NextResponse.redirect(new URL("/admin/usuarios?erro=aprovar", origin), 303); }
}
