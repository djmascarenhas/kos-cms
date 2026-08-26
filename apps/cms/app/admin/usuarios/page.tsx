import Link from "next/link";
import { redirect } from "next/navigation";
import { canManageUsers, listUsersAndRequests, roleLabel, userRoles } from "../../../lib/users";
import { requireAdmin } from "../../../lib/session";

export const dynamic = "force-dynamic";
const statusLabel = { pendente: "Aguardando aprovação", ativo: "Ativo", suspenso: "Suspenso", rejeitado: "Rejeitado" } as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ salvo?: string; erro?: string }> }) {
  const session = await requireAdmin();
  if (!canManageUsers(session)) redirect("/admin?acesso=negado");
  const [{ users }, state] = await Promise.all([listUsersAndRequests(session), searchParams]);
  const pending = users.filter((user) => user.status === "pendente");
  const registered = users.filter((user) => user.status !== "pendente");
  return <main className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <header className="border-b border-[#cbdce8] bg-white"><div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4"><Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link><span className="text-sm font-semibold">Master — Presidência do CMS</span></div></header>
    <section className="mx-auto max-w-7xl px-6 py-12">
      <p className="text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Governança de acesso</p>
      <h1 className="mt-3 text-4xl font-bold text-[#17375e]">Usuários e funções institucionais</h1>
      <p className="mt-4 max-w-4xl leading-7">Um mesmo cadastro pode receber mais de uma função: Diretor ou Membro do CMS e, quando aplicável, Secretário, Coordenador ou Ouvidoria da SMS. A Presidência é exclusiva do Master.</p>
      {state.salvo ? <p className="mt-6 rounded-xl border border-teal-200 bg-teal-50 p-4 font-bold text-teal-800">Funções e situação atualizadas com registro de auditoria.</p> : null}
      {state.erro ? <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 font-bold text-red-800">{state.erro === "master_presidente" ? "A função Master só pode ser atribuída ao Presidente do CMS." : state.erro === "presidente_master" ? "O Presidente do CMS deve ter a função Master ativa." : state.erro === "propria_conta" ? "Não é permitido remover a função Master ou suspender a própria conta." : state.erro === "validacao" ? "Selecione pelo menos uma função e confira a situação do usuário." : "Não foi possível salvar as funções. O erro foi registrado para verificação."}</p> : null}
      <h2 className="mt-10 text-2xl font-bold text-[#17375e]">Cadastros aguardando aprovação</h2>
      <div className="mt-5 grid gap-4">{pending.length ? pending.map((user) => <article key={user.id} className="rounded-2xl border border-[#d5e3ec] bg-white p-6"><h3 className="text-lg font-bold text-[#17375e]">{user.fullName}</h3><p className="mt-1 text-sm">{user.email}</p><div className="mt-4 flex gap-2"><form method="post" action={`/api/admin/usuarios/${user.id}/aprovar`}><button className="rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white">Aprovar como Membro do CMS</button></form><form method="post" action={`/api/admin/usuarios/${user.id}/rejeitar`}><button className="rounded-xl border border-red-300 px-4 py-2 text-sm font-bold text-red-700">Rejeitar</button></form></div></article>) : <p className="rounded-2xl border border-[#d5e3ec] bg-white p-6">Nenhum cadastro pendente.</p>}</div>
      <h2 className="mt-12 text-2xl font-bold text-[#17375e]">Usuários cadastrados</h2>
      <div className="mt-5 grid gap-5">{registered.map((user) => <article key={user.id} className="rounded-2xl border border-[#d5e3ec] bg-white p-6 shadow-sm"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="text-lg font-bold text-[#17375e]">{user.fullName}</h3><p className="text-sm">{user.email} · {statusLabel[user.status]}</p><p className="mt-2 text-sm font-semibold text-[#315f7d]">Funções atuais: {(user.roles?.length ? user.roles : [user.role]).map(roleLabel).join(" · ")}</p></div>{user.isCmsPresident ? <span className="h-fit rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-900">Presidente do CMS</span> : null}</div><form method="post" action={`/api/admin/usuarios/${user.id}/atualizar`} className="mt-5 grid gap-4"><fieldset><legend className="font-bold text-[#234c68]">Funções acumuláveis</legend><div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{userRoles.map((role) => <label key={role} className="flex items-center gap-2 rounded-xl border border-[#d5e3ec] bg-[#f8fbfd] p-3 text-sm font-semibold !text-[#17375e]"><input type="checkbox" name="roles" value={role} defaultChecked={(user.roles?.length ? user.roles : [user.role]).includes(role)} className="h-4 w-4 accent-[#087f5b]" />{roleLabel(role)}</label>)}</div></fieldset><div className="flex flex-wrap items-center gap-4"><label className="grid gap-1 font-bold text-[#234c68]">Situação<select name="status" defaultValue={user.status} className="input py-2"><option value="ativo">Ativo</option><option value="suspenso">Suspenso</option><option value="rejeitado">Rejeitado</option></select></label><label className="flex items-center gap-2 font-bold text-[#234c68]"><input type="checkbox" name="isPresident" defaultChecked={user.isCmsPresident} /> Presidente do CMS</label><button className="h-fit rounded-lg bg-[#315f7d] px-4 py-2 font-bold text-white">Salvar funções</button></div></form></article>)}</div>
    </section>
  </main>;
}
