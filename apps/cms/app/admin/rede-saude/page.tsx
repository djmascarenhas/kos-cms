import Link from "next/link";
import { listUnits } from "../../../lib/health-units";
import { requireAdmin } from "../../../lib/session";
import { canManageSmsDirectory } from "../../../lib/users";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await requireAdmin();
  if (!canManageSmsDirectory(session)) return <main className="p-10">Acesso restrito à Secretaria Municipal de Saúde.</main>;
  const units = await listUnits();
  return <main className="min-h-screen bg-[#f2f7fb]"><section className="mx-auto max-w-6xl px-6 py-12"><Link href="/admin">← Painel</Link><p className="mt-6 text-sm font-bold uppercase tracking-[.16em] text-[#28738c]">Secretaria Municipal de Saúde</p><h1 className="mt-3 text-3xl font-bold">Rede Municipal de Saúde</h1><p className="mt-3 max-w-3xl leading-7 text-slate-600">Cadastre e valide os dados oficiais das unidades. O histórico de cada mudança permanece registrado no sistema.</p><form method="post" action="/api/admin/rede-saude" className="mt-6 grid gap-4 rounded-2xl bg-white p-6"><input name="name" required placeholder="Nome da unidade" className="input"/><input name="type" required placeholder="Tipo: UBS, UPA, ESF..." className="input"/><input name="address" placeholder="Endereço" className="input"/><input name="neighborhood" placeholder="Bairro ou comunidade" className="input"/><input name="phone" placeholder="Telefone" className="input"/><input name="openingHours" placeholder="Horário" className="input"/><textarea name="services" placeholder="Serviços oferecidos" className="input"/><input name="sourceReference" placeholder="Fonte oficial" className="input"/><input name="lastVerifiedAt" type="date" className="input"/><button className="w-fit rounded-xl bg-emerald-800 px-5 py-3 font-bold text-white">Cadastrar unidade</button></form><div className="mt-8 grid gap-3">{units.map((unit) => <p key={unit.id} className="rounded-xl bg-white p-4">{unit.name} · {unit.publicationStatus}</p>)}</div></section></main>;
}
