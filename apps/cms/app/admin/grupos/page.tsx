import Link from "next/link";
import { requireAdmin } from "../../../lib/session";
import { accessGroupDefinitions, assignedRoles, roleLabel } from "../../../lib/users";

export const dynamic = "force-dynamic";
export const metadata = { title: "Quadro de grupos | Administração", robots: { index: false, follow: false } };

export default async function AccessGroupsPage() {
  const session = await requireAdmin();
  const currentRoles = assignedRoles(session);
  return <main className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <header className="border-b border-[#cbdce8] bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4"><Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link><span className="text-sm font-semibold text-[#315f7d]">Matriz institucional de acesso</span></div></header>
    <section className="mx-auto max-w-7xl px-6 py-12"><p className="text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Governança e responsabilidades</p><h1 className="mt-3 text-4xl font-bold text-[#17375e]">Quadro de grupos</h1><p className="mt-4 max-w-4xl leading-7">Esta é a matriz oficial de funções do Portal CMS e da SMS. Uma pessoa pode participar de mais de um grupo; cada ação do sistema somente é liberada quando a função correspondente estiver ativa.</p><div className="mt-6 rounded-2xl border border-sky-200 bg-sky-50 p-5"><p className="font-bold text-sky-950">Suas funções ativas</p><p className="mt-2 text-sm leading-6 text-sky-900">{currentRoles.map(roleLabel).join(" · ")}</p></div><div className="mt-8 grid gap-5 lg:grid-cols-2">{accessGroupDefinitions.map((group) => <article key={group.role} className={`rounded-2xl border p-6 shadow-sm ${group.organization === "CMS" ? "border-emerald-200 bg-white" : "border-sky-200 bg-white"}`}><p className={`text-sm font-bold uppercase tracking-[.14em] ${group.organization === "CMS" ? "text-emerald-800" : "text-sky-800"}`}>{group.organization}</p><h2 className="mt-3 text-xl font-bold text-[#17375e]">{group.title}</h2><p className="mt-4 leading-7">{group.permissions}</p>{currentRoles.includes(group.role) ? <span className="mt-5 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-900">Função ativa na sua conta</span> : null}</article>)}</div><p className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"><strong>Importante:</strong> a função Master é exclusiva da Presidência do CMS. A atribuição, alteração ou remoção de funções é registrada em auditoria e só pode ser feita pelo Master.</p></section>
  </main>;
}
