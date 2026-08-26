import { NextResponse } from "next/server";
import { sendRegistrationVerificationEmail } from "../../../../lib/email";
import { createCouncilRegistrationVerification } from "../../../../lib/users";

export const runtime = "nodejs";

function validPassword(value: string) {
  return value.length >= 10 && value.length <= 128 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value);
}

function normalizeWhatsapp(value: string) {
  const digits = value.replace(/\D/g, "");
  return /^[1-9]\d{9,14}$/.test(digits) ? `+${digits}` : null;
}

export async function POST(request: Request) {
  const form = await request.formData();
  const fullName = String(form.get("fullName") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const councilPosition = String(form.get("councilPosition") ?? "").trim();
  const councilSegment = String(form.get("councilSegment") ?? "").trim();
  const whatsappValue = String(form.get("whatsappPhone") ?? "").trim();
  const whatsappPhone = whatsappValue ? normalizeWhatsapp(whatsappValue) : null;
  const password = String(form.get("password") ?? "");
  const confirmation = String(form.get("passwordConfirmation") ?? "");
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  let validationError: string | null = null;
  if (fullName.length < 3 || fullName.length > 160) validationError = "nome";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) validationError = "email";
  else if (councilPosition.length < 2 || councilPosition.length > 160) validationError = "funcao";
  else if (councilSegment.length > 160) validationError = "segmento";
  else if (whatsappValue && !whatsappPhone) validationError = "telefone";
  else if (!validPassword(password)) validationError = "senha";
  else if (password !== confirmation) validationError = "confirmacao";
  if (validationError) return NextResponse.redirect(new URL(`/admin/cadastro?erro=${validationError}`, origin), 303);
  try {
    const result = await createCouncilRegistrationVerification({ fullName, email, password, councilPosition, councilSegment, whatsappPhone });
    if (!result.created) return NextResponse.redirect(new URL("/admin/cadastro?erro=existente", origin), 303);
    const verificationUrl = new URL("/api/admin/cadastro/confirmar", origin);
    verificationUrl.searchParams.set("token", result.token);
    await sendRegistrationVerificationEmail({ to: email, fullName, verificationUrl: verificationUrl.toString() });
    return NextResponse.redirect(new URL("/admin/login?cadastro=verificar_email", origin), 303);
  } catch {
    return NextResponse.redirect(new URL("/admin/cadastro?erro=email_envio", origin), 303);
  }
}
