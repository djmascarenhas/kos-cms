import { NextResponse } from "next/server";
import { registerDriveInventoryReview } from "../../../../../../lib/documents";
import { getAdminSession } from "../../../../../../lib/session";

function isIp(value: string | null) {
  return Boolean(value && (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(value) || /^[0-9a-f:]+$/i.test(value)));
}

export async function POST(request: Request) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession();
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  if (session.role !== "master") return NextResponse.redirect(new URL("/admin/documentos/drive?erro=permissao", origin), 303);
  const form = await request.formData();
  const notes = String(form.get("notes") ?? "").trim();
  if (notes.length > 2000) return NextResponse.redirect(new URL("/admin/documentos/drive?erro=validacao", origin), 303);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  try {
    await registerDriveInventoryReview({
      actor: session,
      notes: notes || null,
      requestAudit: { ip: isIp(forwarded) ? forwarded : null, userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null },
    });
    return NextResponse.redirect(new URL("/admin/documentos/drive?conferencia=1", origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/documentos/drive?erro=conferencia", origin), 303);
  }
}
