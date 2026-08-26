import Image from "next/image";
import Link from "next/link";
import { HelpLink, ThemeToggle } from "./site-utilities";

const navigation = [
  { href: "/rede-saude", label: "Onde ser atendido" },
  { href: "/acoes", label: "Ações do CMS" },
  { href: "/relatos", label: "Relatos ao CMS" },
  { href: "/admin/login", label: "Área administrativa" },
];

const documentNavigation = [
  { href: "/documentos", label: "Biblioteca de documentos", description: "Atas, resoluções e publicações" },
  { href: "/pms-2026-2029", label: "PMS 2026–2029", description: "Plano Municipal de Saúde" },
  { href: "/pas-2026", label: "PAS 2026", description: "Programação Anual de Saúde" },
  { href: "/conferencia", label: "9ª Conferência", description: "Propostas e acompanhamento" },
];

const actionNavigation = [
  { href: "/noticias", label: "Notícias do CMS", description: "Comunicados e informações oficiais" },
  { href: "/acoes", label: "Ver todas as ações", description: "Acompanhamento completo" },
  { href: "/acoes?categoria=convenio", label: "Convênios e parcerias", description: "Parcerias e instrumentos firmados" },
  { href: "/acoes?categoria=recursos", label: "Aplicação de recursos", description: "Recursos e investimentos" },
  { href: "/acoes?categoria=fiscalizacao", label: "Fiscalizações e visitas", description: "Acompanhamento dos serviços" },
  { href: "/acoes?categoria=deliberacao", label: "Deliberações", description: "Decisões e encaminhamentos" },
  { href: "/acoes?categoria=inauguracao_evento", label: "Inaugurações e eventos", description: "Agenda e ações públicas" },
  { href: "/acoes?categoria=reclamacao_relato", label: "Reclamações e relatos", description: "Providências institucionais" },
];

const whatsappUrl = "https://wa.me/5565992326757";

export function PublicHeader() {
  return <header className="border-b border-[#cbdce8] bg-white text-[#40566a] shadow-[0_2px_12px_rgba(31,88,114,.04)]">
    <a href="#conteudo-principal" className="sr-only z-50 rounded-lg bg-white px-4 py-2 font-bold text-[#17375e] focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Ir para o conteúdo</a>
    <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-6">
      <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Página inicial do Conselho Municipal de Saúde">
        <Image src="/cms-logo.jpeg" alt="Logotipo do Conselho Municipal de Saúde" width={52} height={52} priority className="h-12 w-12 rounded-xl bg-[#fffbed] object-cover p-0.5 shadow-sm sm:h-14 sm:w-14" />
        <span className="h-10 w-px bg-[#cbdce8] sm:h-12" aria-hidden="true" />
        <span className="block h-10 w-[142px] overflow-hidden rounded-lg border border-[#d4e3eb] bg-white shadow-sm sm:h-12 sm:w-[172px]"><Image src="/secretaria-saude-colorida.png" alt="Secretaria Municipal de Saúde de Chapada dos Guimarães" width={172} height={62} priority className="h-full w-full scale-[1.14] object-cover" /></span>
      </Link>
      <div className="hidden items-center gap-1 min-[1400px]:flex"><nav aria-label="Navegação principal" className="flex items-center gap-0.5"><Link href="/rede-saude" className="rounded-lg px-2.5 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8]">Onde ser atendido</Link><div className="group relative"><Link href="/acoes" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8]">Ações do CMS <span aria-hidden="true" className="text-xs">⌄</span></Link><div className="invisible absolute left-0 top-full z-50 w-80 pt-2 opacity-0 transition duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"><div className="rounded-2xl border border-[#d5e3ec] bg-white p-2 shadow-xl">{actionNavigation.map((item) => <Link key={item.href} href={item.href} className="block rounded-xl px-4 py-3 hover:bg-[#eaf3f8]"><span className="block text-sm font-bold text-[#17375e]">{item.label}</span><span className="mt-0.5 block text-xs text-[#60758a]">{item.description}</span></Link>)}</div></div></div><Link href="/relatos" className="rounded-lg px-2.5 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8]">Relatos ao CMS</Link><div className="group relative"><Link href="/documentos" className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315f7d]">Documentos <span aria-hidden="true" className="text-xs">⌄</span></Link><div className="invisible absolute left-0 top-full z-50 w-80 pt-2 opacity-0 transition duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"><div className="rounded-2xl border border-[#d5e3ec] bg-white p-2 shadow-xl">{documentNavigation.map((item) => <Link key={item.href} href={item.href} className="block rounded-xl px-4 py-3 hover:bg-[#eaf3f8]"><span className="block text-sm font-bold text-[#17375e]">{item.label}</span><span className="mt-0.5 block text-xs text-[#60758a]">{item.description}</span></Link>)}</div></div></div>{navigation.slice(3).map((item) => <Link key={item.href} href={item.href} className="rounded-lg px-2.5 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#315f7d]">{item.label}</Link>)}<a href={whatsappUrl} target="_blank" rel="noreferrer" className="ml-2 rounded-full bg-[#087f5b] px-4 py-2 text-sm font-bold text-white hover:bg-[#066b4d]">WhatsApp</a></nav><HelpLink /><ThemeToggle compact /></div>
      <div className="flex items-center gap-2 min-[1400px]:hidden"><HelpLink compact /><ThemeToggle compact /><details className="relative"><summary className="cursor-pointer list-none rounded-xl border border-[#9db9ca] px-3 py-2 text-sm font-bold text-[#315f7d]">Menu</summary><nav aria-label="Navegação para celular" className="absolute right-0 z-40 mt-3 grid w-72 gap-1 rounded-2xl border border-[#d5e3ec] bg-white p-3 shadow-xl"><Link href="/rede-saude" className="rounded-lg px-3 py-3 font-semibold hover:bg-[#eaf3f8]">Onde ser atendido</Link><details className="rounded-lg border border-[#d5e3ec] px-3 py-2"><summary className="cursor-pointer font-bold text-[#17375e]">Ações do CMS</summary><div className="mt-2 grid border-t border-[#e6eef3] pt-2">{actionNavigation.map((item) => <Link key={item.href} href={item.href} className="rounded-lg px-2 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8]">{item.label}</Link>)}</div></details><Link href="/relatos" className="rounded-lg px-3 py-3 font-semibold hover:bg-[#eaf3f8]">Relatos ao CMS</Link><details className="rounded-lg border border-[#d5e3ec] px-3 py-2"><summary className="cursor-pointer font-bold text-[#17375e]">Documentos</summary><div className="mt-2 grid border-t border-[#e6eef3] pt-2">{documentNavigation.map((item) => <Link key={item.href} href={item.href} className="rounded-lg px-2 py-2 text-sm font-semibold text-[#315f7d] hover:bg-[#eaf3f8]">{item.label}</Link>)}</div></details>{navigation.slice(3).map((item) => <Link key={item.href} href={item.href} className="rounded-lg px-3 py-3 font-semibold hover:bg-[#eaf3f8]">{item.label}</Link>)}<a href={whatsappUrl} target="_blank" rel="noreferrer" className="mt-1 rounded-lg bg-[#087f5b] px-3 py-3 text-center font-bold text-white">Falar pelo WhatsApp</a></nav></details></div>
    </div>
  </header>;
}

export function PublicFooter() {
  return <footer className="bg-[#17375e] text-[#eaf3f8]">
    <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-[1.25fr_1fr_1fr]">
      <div className="flex items-start gap-4"><div className="grid shrink-0 gap-2"><Image src="/cms-logo.jpeg" alt="Logotipo do Conselho Municipal de Saúde" width={72} height={72} className="rounded-xl bg-[#fffbed] p-1" /><span className="block h-12 w-[170px] overflow-hidden rounded-lg bg-white"><Image src="/secretaria-saude-colorida.png" alt="Secretaria Municipal de Saúde de Chapada dos Guimarães" width={170} height={61} className="h-full w-full scale-[1.18] object-cover" /></span></div><div><p className="font-bold text-white">Conselho Municipal de Saúde</p><p className="mt-2 text-sm leading-6 text-[#cbdce8]">Chapada dos Guimarães – MT<br />Participação social, transparência e defesa do SUS.</p></div></div>
      <div><p className="font-bold text-white">Acesso rápido</p><nav aria-label="Links do rodapé" className="mt-3 grid gap-2 text-sm text-[#cbdce8]">{navigation.map((item) => <Link key={item.href} href={item.href} className={item.href.startsWith("/admin") ? "mt-1 w-fit rounded-lg border border-[#8bb5cb] px-3 py-2 font-bold text-white hover:bg-white/10" : "w-fit hover:text-white hover:underline"}>{item.label}</Link>)}<HelpLink footer /><a href="https://kos.chapada.ia.br" className="w-fit hover:text-white hover:underline">Consultar o KOS</a></nav></div>
      <div><p className="font-bold text-white">Contato institucional</p><div className="mt-3 grid gap-2 text-sm text-[#cbdce8]"><a href={whatsappUrl} target="_blank" rel="noreferrer" className="w-fit rounded-lg bg-[#087f5b] px-4 py-2 font-bold text-white hover:bg-[#066b4d]">WhatsApp: (65) 99232-6757</a><a href="mailto:secsaude@chapadadosguimaraes.mt.gov.br" className="break-all hover:text-white hover:underline">secsaude@chapadadosguimaraes.mt.gov.br</a><p>Rua E, s/nº – Santa Cruz</p></div></div>
    </div>
    <div className="border-t border-[#315f7d] px-6 py-4 text-center text-xs text-[#b9cfdd]">© {new Date().getFullYear()} Conselho Municipal de Saúde de Chapada dos Guimarães.</div>
  </footer>;
}
