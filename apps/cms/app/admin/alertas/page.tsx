import Link from "next/link";
import { requireAdmin } from "../../../lib/session";
import { getAdminAlertSummary } from "../../../lib/users";

export const dynamic = "force-dynamic";
export const metadata = { title: "Alertas e notificações | CMS", robots: { index: false, follow: false } };

export default async function AlertsPage() {
  const session = await requireAdmin();
  const alerts = await getAdminAlertSummary(session);
  const state = alerts.tone === "red" ? { title: "Ação necessária", style: "border-red-200 bg-red-50 text-red-900" } : alerts.tone === "blue" ? { title: "Verificar", style: "border-sky-200 bg-sky-50 text-sky-900" } : { title: "Sem alterações", style: "border-emerald-200 bg-emerald-50 text-emerald-900" };
  return <main className="min-h-screen bg-[#f2f7fb] text-[#40566a]"><header className="border-b border-[#cbdce8] bg-white"><div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4"><Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link><span className="text-sm font-semibold">Notificações institucionais</span></div></header><section className="mx-auto max-w-6xl px-6 py-12"><p className="text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Central de alertas</p><h1 className="mt-3 text-4xl font-bold text-[#17375e]">Alertas e notificações</h1><div className={`mt-8 rounded-2xl border p-6 ${state.style}`}><h2 className="text-2xl font-bold">{state.title}</h2><p className="mt-3 font-semibold">{alerts.label}</p></div><div className="mt-8 grid gap-5 md:grid-cols-3"><article className="rounded-2xl border border-red-200 bg-white p-6"><p className="text-sm font-bold text-red-700">Aprovações</p><p className="mt-3 text-3xl font-bold text-[#17375e]">{alerts.pendingApprovals}</p><Link href="/admin/usuarios" className="mt-4 inline-flex font-bold text-red-700">Analisar cadastros →</Link></article><article className="rounded-2xl border border-sky-200 bg-white p-6"><p className="text-sm font-bold text-sky-700">Confirmações de e-mail</p><p className="mt-3 text-3xl font-bold text-[#17375e]">{alerts.pendingEmailConfirmations}</p><p className="mt-4 text-sm">Aguardando confirmação do solicitante.</p></article><article className="rounded-2xl border border-red-200 bg-white p-6"><p className="text-sm font-bold text-red-700">Alterações de senha</p><p className="mt-3 text-3xl font-bold text-[#17375e]">{alerts.pendingPasswordChanges}</p><Link href="/admin/usuarios" className="mt-4 inline-flex font-bold text-red-700">Ver solicitações →</Link></article></div></section></main>;
}
