import Link from "next/link";
import { requireAdmin } from "../../../../lib/session";

export const dynamic = "force-dynamic";
export const metadata = { title: "Planejamento de atas por áudio | CMS", robots: { index: false, follow: false } };

const phases = [
  { name: "Alinhamento institucional", focus: "Validar o PRD, modelo oficial da ata, metadados e perfis de envio, revisão, aprovação e exportação.", deliverable: "PRD validado e responsabilidades registradas.", gate: "Campos e responsáveis definidos; aprovação humana explícita." },
  { name: "Viabilidade e desenho técnico", focus: "Escolher formatos e tamanho, avaliar transcrição com áudio autorizado e desenhar armazenamento privado, fila, retenção, backup e recuperação.", deliverable: "Decisões técnicas e validação de qualidade, custo e tempo.", gate: "Qualidade e políticas aceitas antes de iniciar a construção." },
  { name: "Base segura e recebimento", focus: "Criar reunião, validar arquivo e duração, controlar acesso e acompanhar processamento assíncrono sem duplicar nem perder conteúdo.", deliverable: "Envio protegido e estados persistentes do processamento.", gate: "Áudio até 120 min aceito; limite excedido recusado; falhas recuperáveis." },
  { name: "Transcrição rastreável", focus: "Gerar trechos com marcação de tempo, destacar incertezas e permitir correção com acesso ao ponto correspondente do áudio.", deliverable: "Transcrição consultável, editável e versionada.", gate: "Texto original preservado e fala localizável para revisão." },
  { name: "Minuta e evidências", focus: "Organizar pauta, análises, validações, votações, encaminhamentos, avisos e demais seções, vinculando cada item à origem.", deliverable: "Minuta estruturada com itens confirmados, corrigidos ou pendentes.", gate: "Nenhum fato presumido; discussão não vira decisão sem evidência." },
  { name: "Revisão e aprovação", focus: "Permitir edição, comparação de versões, devolução e aprovação por perfil autorizado, mantendo autoria e histórico.", deliverable: "Fluxo de revisão humana e auditoria de ponta a ponta.", gate: "Somente pessoa autorizada aprova; versões anteriores recuperáveis." },
  { name: "Exportação e piloto", focus: "Exportar a versão aprovada, verificar acessibilidade, segurança e retenção, e validar com reuniões autorizadas antes da liberação.", deliverable: "Aceite do MVP, guia operacional e plano de suporte.", gate: "Critérios do PRD atendidos e piloto aprovado pelos responsáveis." },
];

const decisions = [
  "Formatos aceitos e limite de tamanho do arquivo",
  "Perfis de envio, revisão, aprovação, exportação e exclusão",
  "Modelo oficial da ata e campos obrigatórios",
  "Exportação inicial: DOCX, PDF ou ambos",
  "Retenção, descarte e backup de áudio e transcrição",
  "Diarização, idiomas e tempo de processamento aceitável",
];

const safeguards = [
  "Cada afirmação aponta para um trecho ou é identificada como dado inserido manualmente.",
  "Discussão, proposta, validação, votação e encaminhamento não são tratados como equivalentes.",
  "Incerteza ou ausência de evidência permanece visível para revisão humana.",
  "A aprovação é explícita; não há assinatura nem publicação automática no MVP.",
];

export default async function AudioMinutesPlanPage() {
  await requireAdmin();

  return <main data-ui className="min-h-screen bg-[#f2f7fb] text-[#40566a]">
    <header className="border-b border-[#cbdce8] bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-4">
        <Link href="/admin" className="font-bold text-[#17375e]">← Painel administrativo</Link>
        <Link href="https://github.com/djmascarenhas/kos-cms/blob/main/docs/PRD_ATA_REUNIAO_POR_AUDIO.md" target="_blank" rel="noreferrer" className="text-sm font-semibold text-[#315f7d]">Abrir PRD completo ↗</Link>
      </div>
    </header>
    <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="rounded-2xl border border-[#d5e3ec] bg-white p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-bold uppercase tracking-[.14em] text-[#28738c]">KOS · planejamento de produto</p>
          <span className="rounded-full border border-[#d7b46a] px-3 py-1 text-xs font-bold text-[#765517]">Em planejamento</span>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#17375e] sm:text-4xl">Atas de reunião a partir de áudio</h1>
        <p className="mt-4 max-w-4xl text-base leading-7">Plano para transformar o PRD em um fluxo interno de transcrição e minuta estruturada, com evidência por trecho e revisão humana antes da aprovação.</p>
        <p className="mt-3 text-sm text-[#60758a]">Escopo de referência: um áudio de até 120 minutos por reunião. Datas e estimativas serão definidas após as decisões de produto e a validação técnica.</p>

        <div className="mt-7 grid gap-4 border-y border-[#e2ebf1] py-5 md:grid-cols-3">
          <div><p className="text-xs font-bold text-[#60758a]">Estado</p><p className="mt-1 font-semibold text-[#234c68]">Planejamento para validação</p></div>
          <div><p className="text-xs font-bold text-[#60758a]">Sequência</p><p className="mt-1 font-semibold text-[#234c68]">7 fases com gates de avanço</p></div>
          <div><p className="text-xs font-bold text-[#60758a]">Marco de início</p><p className="mt-1 font-semibold text-[#234c68]">Decisões institucionais e técnicas</p></div>
        </div>

        <section className="mt-8" aria-labelledby="phases-title">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><p className="text-sm font-bold text-[#28738c]">Sequência proposta</p><h2 id="phases-title" className="mt-1 text-2xl font-bold text-[#17375e]">Do PRD ao piloto</h2></div>
            <p className="text-sm text-[#60758a]">Sem datas estimadas até validar dependências.</p>
          </div>
          <ol className="mt-5 divide-y divide-[#e2ebf1] border-y border-[#d5e3ec]">
            {phases.map((phase) => <li key={phase.name} className="grid gap-3 py-5 md:grid-cols-[minmax(0,1fr)_minmax(230px,0.7fr)] md:gap-5">
              <div><h3 className="font-bold text-[#17375e]">{phase.name}</h3><p className="mt-1 text-sm leading-6">{phase.focus}</p><p className="mt-2 text-sm"><strong className="text-[#315f7d]">Entregável:</strong> {phase.deliverable}</p></div>
              <p className="text-sm leading-6"><strong className="text-[#315f7d]">Gate:</strong> {phase.gate}</p>
            </li>)}
          </ol>
        </section>

        <div className="mt-9 grid gap-8 lg:grid-cols-2">
          <section aria-labelledby="decisions-title">
            <p className="text-sm font-bold text-[#28738c]">Bloqueios antes do desenvolvimento</p>
            <h2 id="decisions-title" className="mt-1 text-xl font-bold text-[#17375e]">Decisões a registrar</h2>
            <ul className="mt-4 divide-y divide-[#e2ebf1] border-y border-[#d5e3ec]">
              {decisions.map((decision) => <li key={decision} className="py-3 text-sm leading-6">{decision}</li>)}
            </ul>
            <p className="mt-3 text-sm leading-6 text-[#60758a]">O PRD detalha dez questões em aberto. O planejamento completo registra as dez e associa cada decisão a um responsável antes de desbloquear a etapa correspondente.</p>
          </section>
          <section aria-labelledby="safeguards-title">
            <p className="text-sm font-bold text-[#28738c]">Condições permanentes</p>
            <h2 id="safeguards-title" className="mt-1 text-xl font-bold text-[#17375e]">Controles do produto</h2>
            <ul className="mt-4 divide-y divide-[#e2ebf1] border-y border-[#d5e3ec]">
              {safeguards.map((safeguard) => <li key={safeguard} className="py-3 text-sm leading-6">{safeguard}</li>)}
            </ul>
            <p className="mt-3 text-sm leading-6 text-[#60758a]">Áudio, transcrição e minuta permanecem restritos a pessoas autorizadas. Exportar uma ata não significa publicá-la.</p>
          </section>
        </div>

        <footer className="mt-8 border-t border-[#e2ebf1] pt-5 text-sm leading-6">
          <p><strong className="text-[#234c68]">Limite desta página:</strong> ela apresenta o planejamento. Upload, transcrição, armazenamento de áudios e aprovação de atas ainda não estão implementados.</p>
          <Link href="/admin" className="mt-4 inline-flex font-bold text-[#315f7d]">Voltar à administração →</Link>
        </footer>
      </div>
    </section>
  </main>;
}
