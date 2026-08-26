import { NextResponse } from "next/server";
import { actionCategories, actionStatuses, createCmsAction, type ActionCategory, type ActionStatus } from "../../../../lib/cms-actions";
import { getAdminSession } from "../../../../lib/session";

export async function POST(request: Request) {
  const session = await getAdminSession();
  const origin = process.env.CMS_URL ?? "https://cms.chapada.ia.br";
  if (!session) return NextResponse.redirect(new URL("/admin/login", origin), 303);
  const form = await request.formData();
  const title = String(form.get("title") ?? "").trim();
  const category = String(form.get("category") ?? "") as ActionCategory;
  const actionStatus = String(form.get("actionStatus") ?? "") as ActionStatus;
  const summary = String(form.get("summary") ?? "").trim();
  const description = String(form.get("description") ?? "").trim() || null;
  const location = String(form.get("location") ?? "").trim() || null;
  const actionDate = String(form.get("actionDate") ?? "").trim() || null;
  const responsibleArea = String(form.get("responsibleArea") ?? "").trim() || null;
  const sourceReference = String(form.get("sourceReference") ?? "").trim() || null;
  const invalid = title.length < 5 || title.length > 180 || !actionCategories.includes(category) || !actionStatuses.includes(actionStatus) || summary.length < 20 || summary.length > 700 || (description?.length ?? 0) > 8000 || (location?.length ?? 0) > 200 || (responsibleArea?.length ?? 0) > 200 || (sourceReference?.length ?? 0) > 500 || (actionDate !== null && !/^\d{4}-\d{2}-\d{2}$/.test(actionDate));
  if (invalid) return NextResponse.redirect(new URL("/admin/acoes/nova?erro=validacao", origin), 303);
  try {
    const id = await createCmsAction({ title, category, actionStatus, summary, description, location, actionDate, responsibleArea, sourceReference, actor: session });
    return NextResponse.redirect(new URL(`/admin/acoes/${id}?criada=1`, origin), 303);
  } catch { return NextResponse.redirect(new URL("/admin/acoes/nova?erro=salvar", origin), 303); }
}
