import Link from "next/link";
import { listReports, reportCategoryLabels, reportStatusLabels, reportStatuses } from "../../../lib/public-reports";
import { requireAdmin } from "../../../lib/session";
import { canHandleSmsDemands, canPublishSmsResponse } from "../../../lib/users";

export const dynamic = "force-dynamic";

export default async function AdminReports() {
  const session = await requireAdmin();
  if (!canHandleSmsDemands(session)) return <main className="p-10">Acesso restrito.</main>;
  const reports = await listReports(session);
  const canPublish = canPublishSmsResponse(session);
  return <main className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <header className="border-b bg-white"><div className="mx-auto max-w-7xl px-6 py-4"><Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link></div></header>
    <section className="mx-auto max-w-7xl px-6 py-12">
      <p className="text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Ouvidoria e atendimento da SMS</p>
      <h1 className="mt-3 text-4xl font-bold text-[#17375e]">Demandas recebidas</h1>
      <p className="mt-4 max-w-3xl leading-7">A Ouvidoria registra e encaminha; a Coordenação trata a demanda; a resposta pública somente é validada pelo Secretário da SMS ou pelo Master.</p>
      <div className="mt-8 grid gap-5">{reports.map((item) => <article key={item.id} className="rounded-2xl border bg-white p-6">
        <p className="font-bold text-[#28738c]">{reportCategoryLabels[item.category]} · {reportStatusLabels[item.status]}</p><h2 className="mt-2 text-xl font-bold">{item.subject}</h2><p className="mt-3 whitespace-pre-wrap">{item.reportText}</p><p className="mt-3 text-sm">Identificado: {item.identified ? `${item.reporterName} ${item.reporterEmail ?? ""}` : "Não"}</p>
        <form method="post" action={`/api/admin/relatos/${item.id}`} className="mt-5 grid gap-3 md:grid-cols-2"><select name="status" defaultValue={item.status} className="input">{reportStatuses.map((value) => <option key={value} value={value}>{reportStatusLabels[value]}</option>)}</select><input name="responsibleArea" defaultValue={item.responsibleArea ?? ""} placeholder="Área responsável" className="input"/><textarea name="notes" placeholder="Registro interno" className="input"/>{canPublish ? <><textarea name="publicResponse" defaultValue={item.publicResponse ?? ""} placeholder="Resposta institucional para publicação" className="input"/><label className="font-bold"><input type="checkbox" name="publicEvent"/> Exibir atualização pública</label></> : <p className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">O tratamento interno pode ser atualizado. A resposta pública exige validação do Secretário da SMS ou do Master.</p>}<button className="w-fit rounded-xl bg-[#315f7d] px-4 py-2 font-bold text-white">Salvar</button></form>
      </article>)}</div>
    </section>
  </main>;
}
