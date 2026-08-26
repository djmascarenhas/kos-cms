type PasswordResetEmail = {
  to: string;
  fullName: string;
  resetUrl: string;
};

type RegistrationVerificationEmail = {
  to: string;
  fullName: string;
  verificationUrl: string;
};

type CoordinationNotificationEmail = {
  to: string;
  fullName: string;
  subject: string;
  instructions: string;
  dueDate: string | null;
  type: "new_request" | "returned_for_adjustment" | "reminder";
  reviewNotes?: string | null;
  portalUrl: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;",
  })[character] ?? character);
}

export async function sendPasswordResetEmail({ to, fullName, resetUrl }: PasswordResetEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("email_not_configured");

  const safeName = escapeHtml(fullName);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Redefinição de senha — Conselho Municipal de Saúde",
      text: `Olá, ${fullName}.\n\nUse este link para cadastrar uma nova senha: ${resetUrl}\n\nO link expira em 2 minutos e só pode ser usado uma vez. Se você não solicitou esta alteração, ignore esta mensagem.`,
      html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">Redefinição de senha</h1><p>Olá, ${safeName}.</p><p>Use o botão abaixo para cadastrar uma nova senha no Portal do Conselho Municipal de Saúde.</p><p><a href="${resetUrl}" style="display:inline-block;background:#087f5b;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Redefinir minha senha</a></p><p>Este link expira em <strong>2 minutos</strong> e só pode ser usado uma vez.</p><p>Se você não solicitou esta alteração, ignore esta mensagem.</p></main>`,
    }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}

export async function sendRegistrationVerificationEmail({ to, fullName, verificationUrl }: RegistrationVerificationEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("email_not_configured");
  const safeName = escapeHtml(fullName);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
    body: JSON.stringify({
      from, to: [to], subject: "Confirme seu e-mail — Conselho Municipal de Saúde",
      text: `Olá, ${fullName}.\n\nPara enviar seu cadastro à aprovação do Presidente do CMS, confirme este e-mail: ${verificationUrl}\n\nO link expira em 15 minutos.`,
      html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">Confirme seu e-mail</h1><p>Olá, ${safeName}.</p><p>Antes de encaminhar seu cadastro para aprovação do Presidente do CMS, precisamos confirmar este endereço de e-mail.</p><p><a href="${verificationUrl}" style="display:inline-block;background:#087f5b;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Confirmar meu e-mail</a></p><p>Este link expira em <strong>15 minutos</strong>.</p></main>`,
    }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}

export async function sendUserApprovedEmail({ to, fullName }: Pick<RegistrationVerificationEmail, "to" | "fullName">) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("email_not_configured");
  const safeName = escapeHtml(fullName);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
    body: JSON.stringify({
      from, to: [to], subject: "Cadastro aprovado — Conselho Municipal de Saúde",
      text: `Olá, ${fullName}.\n\nSeu cadastro foi aprovado. Você já pode acessar a área administrativa do Portal do Conselho Municipal de Saúde com seu e-mail e senha.`,
      html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">Cadastro aprovado</h1><p>Olá, ${safeName}.</p><p>Seu cadastro foi aprovado. Você já pode acessar a área administrativa do Portal do Conselho Municipal de Saúde com seu e-mail e senha.</p></main>`,
    }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}

export async function sendPendingApprovalAlertEmail({ recipients, fullName, email }: { recipients: string[]; fullName: string; email: string }) {
  if (!recipients.length) return;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("email_not_configured");
  const safeName = escapeHtml(fullName);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
    body: JSON.stringify({
      from, to: recipients, subject: "Alerta: novo cadastro aguardando aprovação — CMS",
      text: `Há um novo cadastro aguardando aprovação no Portal CMS.\n\nSolicitante: ${fullName}\nE-mail: ${email}\n\nAcesse a área Usuários e aprovações para analisar a solicitação.`,
      html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">Novo cadastro aguardando aprovação</h1><p>Há uma solicitação confirmada por e-mail que requer análise.</p><p><strong>Solicitante:</strong> ${safeName}<br/><strong>E-mail:</strong> ${escapeHtml(email)}</p><p>Acesse <strong>Usuários e aprovações</strong> no Portal CMS para decidir.</p></main>`,
    }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}

export async function sendCoordinationNotificationEmail(input: CoordinationNotificationEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) return false;
  const safeName = escapeHtml(input.fullName);
  const safeSubject = escapeHtml(input.subject);
  const safeInstructions = escapeHtml(input.instructions).replace(/\n/g, "<br />");
  const safeNotes = escapeHtml(input.reviewNotes ?? "").replace(/\n/g, "<br />");
  const deadline = input.dueDate ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Cuiaba" }).format(new Date(`${input.dueDate}T12:00:00`)) : "não definido";
  const returned = input.type === "returned_for_adjustment";
  const reminder = input.type === "reminder";
  const heading = returned ? "Atualização devolvida para ajuste" : reminder ? "Lembrete de atualização pendente" : "Nova solicitação de atualização";
  const text = returned
    ? `Olá, ${input.fullName}.\n\nSua atualização sobre “${input.subject}” foi devolvida para ajuste.\n\nOrientação: ${input.reviewNotes ?? "Revise as informações e envie uma nova resposta."}\n\nAcesse ${input.portalUrl} para responder.`
    : reminder ? `Olá, ${input.fullName}.\n\nHá uma atualização pendente sobre “${input.subject}”.\n\nPrazo: ${deadline}\n\nAcesse ${input.portalUrl} para responder ou registrar o andamento.`
    : `Olá, ${input.fullName}.\n\nVocê recebeu uma solicitação de atualização: ${input.subject}.\n\nInstruções: ${input.instructions}\nPrazo: ${deadline}\n\nAcesse ${input.portalUrl} para responder.`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
      body: JSON.stringify({
        from, to: [input.to], subject: `${heading} — Conselho Municipal de Saúde`, text,
        html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">${heading}</h1><p>Olá, ${safeName}.</p>${returned ? `<p>Sua atualização sobre <strong>${safeSubject}</strong> foi devolvida para ajuste.</p><p><strong>Orientação da gestão:</strong><br />${safeNotes}</p>` : reminder ? `<p>Há uma atualização pendente sobre <strong>${safeSubject}</strong>.</p><p><strong>Prazo:</strong> ${deadline}</p>` : `<p>Você recebeu uma solicitação de atualização.</p><p><strong>Assunto:</strong> ${safeSubject}<br /><strong>Prazo:</strong> ${deadline}</p><p><strong>Instruções:</strong><br />${safeInstructions}</p>`}<p><a href="${input.portalUrl}" style="display:inline-block;background:#087f5b;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Abrir minhas atualizações</a></p><p>Este aviso não substitui a conferência das informações no portal.</p></main>`,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

type BusinessPlanAccessEmail = {
  to: string;
  fullName: string;
  token: string;
  accessUrl: string;
  expiresAt: string;
};

export async function sendBusinessPlanAccessEmail({
  to,
  fullName,
  token,
  accessUrl,
  expiresAt,
}: BusinessPlanAccessEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) throw new Error("email_not_configured");
  const safeName = escapeHtml(fullName);
  const safeToken = escapeHtml(token);
  const expiration = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Cuiaba",
  }).format(new Date(expiresAt));
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "User-Agent": "kos-cms/1.0" },
    body: JSON.stringify({
      from,
      to: [to],
      subject: "Acesso temporário ao Plano de Negócio do KOS",
      text: `Olá, ${fullName}.\n\nVocê recebeu acesso temporário ao Plano de Negócio do KOS.\n\nPágina: ${accessUrl}\nCódigo: ${token}\n\nO acesso expira em ${expiration} (horário de Cuiabá), duas horas após a emissão. Não encaminhe este código.`,
      html: `<main style="font-family:Arial,sans-serif;color:#17375e;line-height:1.6"><h1 style="font-size:22px">Plano de Negócio do KOS</h1><p>Olá, ${safeName}.</p><p>O master do CMS concedeu a você um acesso temporário ao plano.</p><p><a href="${accessUrl}" style="display:inline-block;background:#087f5b;color:#fff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Abrir página protegida</a></p><p>Digite este código na página:</p><p style="font-family:monospace;font-size:18px;font-weight:bold;background:#eef5f8;padding:14px;border-radius:8px;word-break:break-all">${safeToken}</p><p>O acesso expira em <strong>${expiration}</strong> (horário de Cuiabá), exatamente duas horas após a emissão.</p><p><strong>Não encaminhe este código.</strong> O master pode revogá-lo a qualquer momento.</p></main>`,
    }),
  });
  if (!response.ok) throw new Error("email_delivery_failed");
}
