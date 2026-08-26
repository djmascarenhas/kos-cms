import Link from "next/link";
import { requireAdmin } from "../../../lib/session";
import { listCoordinationRequests } from "../../../lib/coordination";
import { canManageCoordination } from "../../../lib/users";

export const dynamic = "force-dynamic";

export default async function MyUpdates({ searchParams }: { searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const session = await requireAdmin();
  const [requests, state] = await Promise.all([listCoordinationRequests(session), searchParams]);
  return <main className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <header className="border-b border-[#cbdce8] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
      <Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link>
      {canManageCoordination(session) ? <Link href="/admin/coordenacao" className="font-bold text-[#087f5b]">Gerenciar coordenação</Link> : null}
    </div></header>
    <section className="mx-auto max-w-6xl px-6 py-12">
      <p className="text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Área do responsável</p>
      <h1 className="mt-3 text-4xl font-bold text-[#17375e]">Minhas atualizações</h1>
      <p className="mt-4 max-w-3xl leading-7">Responda às solicitações relacionadas às ações e unidades sob sua responsabilidade.</p>
      {state.salvo ? <p className="mt-6 rounded-xl border border-teal-200 bg-teal-50 p-4 font-bold text-teal-800">Atualização enviada para revisão.</p> : null}
      {state.erro ? <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 font-bold text-red-800">Não foi possível enviar a atualização.</p> : null}
      <div className="mt-8 grid gap-5">
        {requests.length ? requests.map((request) => <article key={request.id} className="rounded-2xl border border-[#d5e3ec] bg-white p-6">
          <p className="font-bold text-[#28738c]">{request.resourceType === "acao" ? "Ação" : "Unidade de saúde"} · {request.resourceName}</p>
          <h2 className="mt-2 text-xl font-bold text-[#17375e]">{request.subject}</h2>
          <p className="mt-3 whitespace-pre-wrap leading-7">{request.instructions}</p>
          <p className="mt-3 text-sm"><strong>Prazo:</strong> {request.dueDate ?? "Não definido"} · <strong>Situação:</strong> {request.status}</p>
          {["pendente", "devolvida"].includes(request.status) ? <form method="post" encType="multipart/form-data" action={`/api/admin/coordenacao/${request.id}/responder`} className="mt-5 grid gap-3">
            <textarea name="response" required minLength={5} maxLength={8000} rows={5} className="input" placeholder="Informe a atualização, evidências e pendências." />
            <label className="grid gap-1 text-sm font-bold text-[#17375e]">Anexo comprobatório <span className="font-normal text-[#526b7c]">(opcional; PDF, JPG ou PNG, até 20 MB)</span><input name="file" type="file" accept="application/pdf,image/jpeg,image/png" className="input font-normal" /></label>
            <p className="text-sm text-[#526b7c]">O anexo será protocolado como documento recebido e ficará vinculado a esta solicitação.</p>
            <button className="w-fit rounded-xl bg-[#087f5b] px-5 py-3 font-bold text-white">Enviar atualização</button>
          </form> : request.responseText ? <p className="mt-5 whitespace-pre-wrap rounded-xl bg-[#edf8f4] p-4"><strong>Resposta enviada:</strong> {request.responseText}</p> : null}
        </article>) : <p className="rounded-2xl border border-[#d5e3ec] bg-white p-6">Você não possui solicitações no momento.</p>}
      </div>
    </section>
  </main>;
}
