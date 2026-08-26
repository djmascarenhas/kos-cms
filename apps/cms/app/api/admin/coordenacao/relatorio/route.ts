import { NextResponse } from "next/server";
import { listCoordinationRequests } from "../../../../../lib/coordination";
import { getAdminSession } from "../../../../../lib/session";
import { canManageCoordination } from "../../../../../lib/users";

function csvCell(value: string | null) {
  const text = value ?? "";
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.redirect(new URL("/admin/login", process.env.CMS_URL ?? "https://cms.chapada.ia.br"), 303);
  if (!canManageCoordination(session)) return NextResponse.redirect(new URL("/admin?acesso=negado", process.env.CMS_URL ?? "https://cms.chapada.ia.br"), 303);
  const requests = await listCoordinationRequests(session);
  const statusLabel: Record<string, string> = { pendente: "Aguardando resposta", respondida: "Aguardando revisão", devolvida: "Devolvida para ajuste", concluida: "Concluída", cancelada: "Cancelada" };
  const rows = [
    ["Referência", "Tipo", "Assunto", "Responsável", "Prazo", "Situação", "Criada em", "Resposta", "Parecer da revisão"],
    ...requests.map((item) => [
      item.resourceName, item.resourceType === "acao" ? "Ação" : "Unidade de saúde", item.subject,
      item.coordinatorName, item.dueDate ?? "", statusLabel[item.status] ?? item.status,
      new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Cuiaba" }).format(new Date(item.createdAt)),
      item.responseText ?? "", item.reviewNotes ?? "",
    ]),
  ];
  const body = `\uFEFF${rows.map((row) => row.map((item) => csvCell(item)).join(";")).join("\r\n")}\r\n`;
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(body, { headers: {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="relatorio-coordenacao-${date}.csv"`,
    "Cache-Control": "no-store",
  } });
}
