import { createHash, randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { isIP } from "node:net";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCoordinationRequestForAttachment, linkCoordinationRequestDocument, submitCoordinationRequest } from "../../../../../../lib/coordination";
import { createReceivedProtocol, type ProtocolOriginChannel, type ProtocolPriority, type ProtocolVisibility } from "../../../../../../lib/protocols";
import { getAdminSession } from "../../../../../../lib/session";

export const runtime = "nodejs";
const storageRoot = process.env.DOCUMENT_STORAGE_PATH ?? "/opt/kos-cms/documents";
const storageDirectory = path.join(storageRoot, "coordination");
const maxFileSize = 20 * 1024 * 1024;
const mimeExtensions: Record<string, string> = { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png" };

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  const session = await getAdminSession();
  const { id } = await params;
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const form = await request.formData();
  const response = String(form.get("response") ?? "").trim();
  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;
  if (response.length < 5 || (hasFile && (file.size > maxFileSize || !mimeExtensions[file.type]))) return NextResponse.redirect(new URL("/admin/minhas-atualizacoes?erro=validacao", origin), 303);

  let storedPath: string | null = null;
  try {
    if (hasFile) {
      const coordination = await getCoordinationRequestForAttachment(id, session);
      const bytes = Buffer.from(await file.arrayBuffer());
      storedPath = path.join(storageDirectory, `${randomUUID()}${mimeExtensions[file.type]}`);
      await mkdir(storageDirectory, { recursive: true });
      await writeFile(storedPath, bytes, { flag: "wx", mode: 0o640 });
      const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
      const created = await createReceivedProtocol({
        receivedAt: new Date().toISOString().slice(0, 10), senderName: session.fullName,
        senderOrganization: "Atualização enviada pelo portal do CMS", senderEmail: session.email, senderPhone: null,
        originChannel: "sistema" as ProtocolOriginChannel, subject: `Atualização de coordenação — ${coordination.subject}`.slice(0, 500), summary: response,
        priority: "normal" as ProtocolPriority, responseDueDate: coordination.dueDate, visibility: "internal" as ProtocolVisibility,
        storagePath: storedPath, sha256: createHash("sha256").update(bytes).digest("hex"), originalFilename: file.name.slice(0, 500), mimeType: file.type,
        fileSizeBytes: file.size, actor: session,
        requestAudit: { ip: forwarded && isIP(forwarded) ? forwarded : null, userAgent: request.headers.get("user-agent")?.slice(0, 500) ?? null },
      });
      await linkCoordinationRequestDocument(id, created.id, session);
    }
    await submitCoordinationRequest(id, response, session);
    return NextResponse.redirect(new URL("/admin/minhas-atualizacoes?salvo=1", origin), 303);
  } catch {
    if (storedPath) await unlink(storedPath).catch(() => undefined);
    return NextResponse.redirect(new URL("/admin/minhas-atualizacoes?erro=salvar", origin), 303);
  }
}
