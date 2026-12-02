# Planejamento do app — Ata de reunião a partir de áudio

- **Produto:** KOS — Conselho Municipal de Saúde de Chapada dos Guimarães
- **Fonte:** [PRD — Ata de reunião a partir de áudio](PRD_ATA_REUNIAO_POR_AUDIO.md)
- **Status:** planejamento para validação; a funcionalidade ainda não está implementada
- **Estimativas e datas:** não definidas. Dependem das decisões de produto, da avaliação técnica e da disponibilidade dos responsáveis.

## Objetivo

Entregar no KOS um fluxo interno que recebe um áudio de reunião de até 120 minutos, produz transcrição com marcações de tempo e uma minuta estruturada, e permite revisão humana com evidências, histórico e aprovação explícita. O sistema auxilia a secretaria; não delibera, assina ou publica a ata por conta própria.

## Princípios de produto

1. Toda informação gerada deve apontar para um trecho da transcrição/áudio ou estar identificada como dado inserido manualmente.
2. Discussão, proposta, validação, votação, encaminhamento e informe são categorias distintas. O sistema não transforma conversa em decisão formal.
3. Ausência de evidência vira pendência de revisão, nunca um valor deduzido.
4. Revisão e aprovação são ações humanas explícitas, com autoria, data e versões preservadas.
5. Áudio, transcrição e minuta ficam em acesso restrito; publicação externa fica fora do fluxo automático do MVP.
6. Falhas não podem apagar o áudio nem os resultados já salvos, e uma repetição de pedido não pode gerar processamento duplicado.

## Escopo de referência do MVP

- Um arquivo de áudio por reunião, com até 120 minutos.
- Transcrição em português como hipótese a validar; trechos com tempo e incertezas visíveis.
- Rótulos genéricos de falante se a diarização for escolhida; nenhum nome será atribuído automaticamente.
- Minuta com identificação, abertura/registros, pauta anterior, assuntos tratados, validações, votações/deliberações, encaminhamentos/pendências, avisos, próxima pauta e observações para revisão.
- Edição, comparação/histórico de versões, aprovação por usuário autorizado e exportação da versão aprovada.
- Sem publicação automática, assinatura, inferência de quórum/presença/resultado, ingestão de vídeo ou integração externa no MVP.

## Plano por fases e gates

| Fase | Trabalho | Entregável | Gate para avançar |
| --- | --- | --- | --- |
| **0. Alinhamento institucional** | Validar o PRD com secretaria/presidência; escolher o modelo de ata; definir metadados, vocabulário de status, perfis que enviam/revisam/aprovam/exportam e se a mesma pessoa pode revisar e aprovar. | PRD validado, fluxo de aprovação e decisões institucionais registradas. | Responsáveis e campos obrigatórios conhecidos; aprovação continua explícita e rastreável. |
| **1. Viabilidade e desenho técnico** | Definir formatos/tamanho; avaliar reconhecimento de fala e diarização com amostra real autorizada; estimar custo e tempo para duas horas; desenhar armazenamento privado, processamento assíncrono, fila/retomada, idempotência, backups e retenção. | Decisões técnicas, modelo de dados, ameaças/controles e protótipo de qualidade com critérios acordados. | Qualidade, custo, tempo, privacidade e recuperação aceitos pelos responsáveis. |
| **2. Base segura e recebimento** | Criar registro da reunião e metadados; aplicar autorização do KOS; receber e validar arquivo/duração; guardar o original em área privada; exibir estado do job; suportar retomada quando viável, falha recuperável e prevenção de duplicidade. | Fluxo de envio e consulta com estados recebido, transcrevendo, organizando, pronto para revisão e falhou. | Arquivo até 120 min chega ao processamento; arquivo acima do limite é recusado; falhas preservam dados. |
| **3. Transcrição rastreável** | Integrar o serviço/modelo escolhido; salvar trechos com timestamps; indicar baixa confiança/inaudível; manter original gerado e correções separadas; permitir ouvir o áudio a partir de um trecho. | Transcrição consultável e editável, com origem temporal e histórico. | Revisores conseguem localizar e corrigir falas sem perder o texto gerado originalmente. |
| **4. Minuta estruturada e evidências** | Produzir as seções do PRD; categorizar registros sem confundir debate e decisão; associar cada afirmação a trechos ou a dado manual; sinalizar seção sem evidência, conflito, voto incerto, prazo ou responsável ausente. | Minuta inicial por reunião, itens com estado de revisão e vínculos para o áudio. | Não há conteúdo inventado; afirmações sem fonte ficam pendentes; voto não claro não é marcado como aprovado/rejeitado. |
| **5. Revisão, versões e aprovação** | Construir edição da transcrição/minuta; estados confirmado, corrigido e pendente; comparação de versões; revalidação de evidência após edição; aprovação/devolução com usuário e data; auditoria dos eventos. | Fluxo de revisão humana completo e histórico auditável. | Apenas perfil autorizado aprova; versões anteriores e responsáveis são recuperáveis. |
| **6. Exportação, piloto e liberação** | Confirmar formato/modelo; exportar apenas versão aprovada; conferir acessibilidade, segurança, retenção e backup; executar aceite com áudios autorizados e cenários de ruído/fala simultânea; treinar usuários e acompanhar métricas agregadas. | Pacote de liberação, guia operacional, resultados do piloto e plano de suporte/rollback. | Critérios de aceite do PRD atendidos e responsáveis institucionais aprovam o início de uso. |

As fases 0 e 1 são pré-requisitos de implementação. As fases 2 a 5 formam o fluxo do MVP. A fase 6 fecha o aceite e a liberação; nenhuma fase autoriza publicação pública automática.

## Componentes lógicos a validar

1. **Interface interna KOS:** lista de reuniões, criação/metadata, envio, estados, revisão lado a lado com áudio, editor da minuta e aprovação/exportação.
2. **API e autorização:** verifica perfil e escopo em toda leitura/escrita, não apenas na interface; registra ações relevantes.
3. **Armazenamento privado:** arquivo original e artefatos versionados com política de retenção, cópia de segurança e exclusão definida.
4. **Orquestração assíncrona:** etapas retomáveis de validação, transcrição e geração; idempotência, estado persistente e erro acionável.
5. **Serviços de transcrição/estruturação:** fornecedor e modelos ainda não escolhidos; preservar rastreio entre resultado, trecho e versão.
6. **Auditoria e exportação:** histórico de upload, processamento, edição, aprovação e exportação; gerar arquivo somente da versão aprovada.

Essa arquitetura é uma proposta lógica. Tecnologia, provedor, custos, armazenamento e formato não são decisões tomadas pelo PRD.

## Modelo de informação preliminar

Os nomes abaixo descrevem conceitos de domínio, não tabelas ou migrações aprovadas:

- **Reunião:** metadados informados, responsáveis, situação e vínculo com a ata.
- **Arquivo de áudio:** referência ao armazenamento privado, duração, integridade e estado de retenção; o conteúdo binário não deve ficar em campos comuns do banco.
- **Execução de processamento:** etapa atual, tentativas, chave de idempotência, horários e erro recuperável.
- **Versão da transcrição e segmento:** texto original/editado, intervalo de tempo, rótulo neutro de falante e sinal de confiança quando fornecido pelo serviço.
- **Versão da minuta e item:** seção, categoria do registro, texto, estado de revisão e origem manual ou automática.
- **Vínculo de evidência:** referência estável a um ou mais segmentos e intervalos de áudio, preservada ou reavaliada quando o texto muda.
- **Revisão, aprovação, exportação e auditoria:** ator, ação, versão, data/hora e resultado; a exportação aponta para a versão aprovada correspondente.

As relações, campos obrigatórios, regras de exclusão e permissões precisam ser confirmados antes de qualquer migração.

## Telas e estados previstos

1. **Lista de reuniões:** localizar registros por data/título e estado; ação para iniciar reunião.
2. **Cadastro e envio:** preencher somente metadados conhecidos, validar arquivo e acompanhar progresso/retomada.
3. **Acompanhamento:** consultar etapas assíncronas, erro recuperável e opção de retomar sem criar job duplicado.
4. **Revisão da transcrição:** reproduzir áudio no intervalo, corrigir texto, examinar incertezas e comparar com o original.
5. **Revisão da minuta:** navegar por seção, abrir a evidência junto ao item, confirmar/corrigir/deixar pendente e identificar inserções manuais.
6. **Aprovação e exportação:** mostrar versão e pendências, exigir aprovação autorizada e exportar somente a versão aprovada.
7. **Histórico:** recuperar versões e identificar quem enviou, editou, aprovou ou exportou.

Cada tela deve especificar estados vazio, carregando/processando, falha, acesso negado e sucesso; a revisão também deve destacar pendências e trechos inaudíveis. Teclado e leitor de tela precisam operar controles, reprodução, estados e erros.

## Decisões pendentes antes de construir

1. Formatos de áudio aceitos e limite de tamanho em bytes.
2. Tratamento futuro de mais de um arquivo/complemento de áudio por reunião.
3. Perfis autorizados para envio, revisão, aprovação, exportação e exclusão; possibilidade de autoaprovação.
4. Modelo oficial de ata e campos institucionais obrigatórios.
5. Formatos de exportação do MVP (DOCX, PDF ou ambos).
6. Retenção do áudio e transcrição após aprovação, descarte e backups.
7. Uso de diarização e confirmação de participantes/falantes.
8. Idiomas além do português.
9. Tempo de processamento aceitável para duas horas de áudio.
10. Se arquivamento/publicação institucional será um fluxo separado posterior.

Cada decisão deve ter responsável, decisão, justificativa e data no registro do projeto antes de desbloquear o trabalho correspondente.

## Riscos e respostas previstas

| Risco | Resposta no plano |
| --- | --- |
| Ruído, falas simultâneas, nomes e siglas reduzem a precisão. | Validar com áudio autorizado representativo; marcar baixa confiança; exigir conferência humana. |
| Resumo omite nuances ou atribui decisão indevida. | Evidência temporal por item, categorias distintas, estados pendentes e revisão antes da aprovação. |
| Dados pessoais ficam acessíveis ou são retidos além do necessário. | Definir classificação, perfis, retenção, descarte, backup e trilha de acesso antes do piloto. |
| Serviço externo tem custo, limite ou tempo incompatível. | Medir com áudio longo na fase de viabilidade; decidir limites e estratégia de retomada antes da implementação. |
| Falha durante execução ou repetição de envio duplica registros. | Estado persistente por etapa, operação idempotente e retomada sem descartar artefatos já salvos. |

## Indicadores para o piloto

- Proporção de envios que chegam a uma transcrição concluída.
- Tempo entre envio e minuta disponível, comparado ao limite acordado na fase 1.
- Correções por reunião e itens enviados à conferência, discriminados por tipo.
- Proporção de minutas aprovadas após revisão.
- Incidentes de acesso indevido ou perda de versão (meta: zero).

Os indicadores não devem avaliar individualmente conselheiros nem medir a legitimidade de uma deliberação.

## Critério de conclusão do MVP

O MVP só está pronto para piloto quando os 12 critérios de aceite do PRD forem demonstrados, incluindo controle de acesso, limite de duração, consulta assíncrona, preservação do original, evidência por item, distinção entre debate e decisão, revisão explícita, auditoria, exportação da versão aprovada e recuperação após falha. Aprovação de negócio e política de retenção também precisam estar registradas.

## Fora deste planejamento

Esta entrega documenta o plano e sua visualização interna no CMS. Não implementa upload/transcrição, não escolhe fornecedor, não cria migrações, não altera dados de reunião e não faz deploy.
