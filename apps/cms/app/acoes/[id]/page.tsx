import Link from "next/link";
import { actionCategoryLabels, actionStatusLabels, getCmsAction } from "../../../lib/cms-actions";
import { PublicFooter, PublicHeader } from "../../../components/institutional-shell";

export const metadata = { title: "Ação do CMS | Chapada dos Guimarães" };
export const dynamic = "force-dynamic";

function date(value: string) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Cuiaba" }).format(new Date(`${value}T12:00:00`));
}

export default async function PublicActionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getCmsAction(id);
  if (!result) return <main id="conteudo-principal" className="min-h-screen bg-[#f2f7fb]"><PublicHeader /><section className="mx-auto max-w-5xl px-6 py-16"><h1 className="text-3xl font-bold text-emerald-950">Ação não encontrada</h1><Link href="/acoes" className="mt-5 inline-flex font-bold text-emerald-800">Ver ações publicadas →</Link></section><PublicFooter /></main>;
  const { action, updates } = result;
  return <main id="conteudo-principal" className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <PublicHeader />
    <section className="mx-auto max-w-5xl px-6 py-14">
      <Link href="/acoes" className="font-bold text-emerald-800">← Todas as ações</Link>
      <p className="mt-8 text-sm font-bold uppercase tracking-[.16em] text-emerald-800">{actionCategoryLabels[action.category]} · {actionStatusLabels[action.actionStatus]}</p>
      <h1 className="mt-3 text-4xl font-bold text-emerald-950">{action.title}</h1>
      <p className="mt-5 text-lg leading-8">{action.summary}</p>
      <div className="mt-8 grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
        <p><strong>Data:</strong> {action.actionDate ? date(action.actionDate) : "Não informada"}</p>
        <p><strong>Local:</strong> {action.location ?? "Não informado"}</p>
        <p><strong>Responsável:</strong> {action.responsibleArea ?? "Não informado"}</p>
        <p><strong>Publicada em:</strong> {action.publishedAt ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "medium", timeZone: "America/Cuiaba" }).format(new Date(action.publishedAt)) : "—"}</p>
      </div>
      {action.description ? <article className="mt-6 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-2xl font-bold text-emerald-950">Informações e encaminhamentos</h2><p className="mt-4 whitespace-pre-wrap leading-7">{action.description}</p>{action.sourceReference ? <p className="mt-5 text-sm"><strong>Fonte:</strong> {action.sourceReference}</p> : null}</article> : null}
      <section className="mt-10"><h2 className="text-2xl font-bold text-emerald-950">Atualizações</h2><div className="mt-5 grid gap-4">{updates.length ? updates.map((update) => <article key={update.id} className="rounded-2xl border border-slate-200 bg-white p-6"><p className="text-sm font-bold text-emerald-800">{date(update.updateDate)}</p><h3 className="mt-2 text-xl font-bold text-emerald-950">{update.title}</h3><p className="mt-3 whitespace-pre-wrap leading-7">{update.notes}</p></article>) : <p className="rounded-2xl border border-slate-200 bg-white p-6">Não há atualizações públicas adicionais.</p>}</div></section>
    </section>
    <PublicFooter />
  </main>;
}
