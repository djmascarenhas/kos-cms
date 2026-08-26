import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicFooter, PublicHeader } from "../../../components/institutional-shell";
import { getPublication } from "../../../lib/publications";

export const dynamic = "force-dynamic";
export default async function NewsDetail({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; const data = await getPublication(id); if (!data) notFound(); const { publication } = data; return <main id="conteudo-principal" className="min-h-screen bg-[#f2f7fb] text-[#40566a]"><PublicHeader /><article className="mx-auto max-w-4xl px-6 py-14"><Link href="/noticias" className="font-bold text-emerald-800">← Todas as notícias</Link><p className="mt-8 text-sm font-bold uppercase tracking-[.16em] text-emerald-800">Comunicação institucional</p><h1 className="mt-3 text-4xl font-bold leading-tight text-emerald-950">{publication.title}</h1><p className="mt-5 text-xl leading-8 text-slate-600">{publication.excerpt}</p><div className="mt-8 whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-7 leading-8 shadow-sm">{publication.body}</div>{publication.actionId ? <Link href={`/acoes/${publication.actionId}`} className="mt-7 inline-flex font-bold text-emerald-800">Ver ação relacionada →</Link> : null}</article><PublicFooter /></main>; }
