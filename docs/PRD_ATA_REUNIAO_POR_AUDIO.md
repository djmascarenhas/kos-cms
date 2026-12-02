# PRD — Ata de reunião a partir de áudio

- **Produto:** KOS — inteligência técnico-institucional do Conselho Municipal de Saúde de Chapada dos Guimarães (CM)
- **Status:** Rascunho para validação
- **Data:** 2 de dezembro de 2026

## 1. Resumo

Criar no KOS uma função para receber o áudio de uma reunião do CM, com duração de até duas horas, transcrever o conteúdo e gerar uma minuta de ata organizada. A minuta deve reunir os assuntos discutidos e analisados, validações, votações, encaminhamentos, avisos, registros e pautas anterior e seguinte.

A transcrição e a minuta são materiais de trabalho. Uma pessoa autorizada deve revisar e aprovar a ata antes de ela ser considerada final ou disponibilizada fora do fluxo interno. O sistema deve permitir conferir a origem de cada informação no áudio e não pode completar lacunas por suposição.

## 2. Problema

Preparar uma ata a partir de uma reunião longa exige localizar os assuntos, distinguir debate de deliberação e registrar com precisão decisões, votos e encaminhamentos. Um resumo sem ligação com a gravação pode omitir contexto ou atribuir ao CM uma decisão que não ocorreu.

O KOS deve reduzir o trabalho de organizar o registro, mantendo a transcrição e a gravação disponíveis para conferência humana.

## 3. Objetivos

- Receber um arquivo de áudio de uma reunião com até 120 minutos de duração.
- Produzir uma transcrição consultável, organizada por trechos e com marcação de tempo.
- Gerar uma minuta de ata estruturada a partir da transcrição.
- Identificar separadamente itens discutidos, analisados, validados, votados, encaminhados e pendentes.
- Apontar o trecho de origem de cada item para facilitar revisão e correção.
- Preservar versões da transcrição e da minuta durante a revisão.

## 4. Fora do escopo do MVP

- Aprovar, assinar ou publicar uma ata automaticamente.
- Substituir a secretaria, a presidência ou a deliberação formal do CM.
- Inferir presença, identidade de falantes, quórum, resultado de votação ou decisão não expressos no material.
- Transcrever vídeo, atas manuscritas ou documentos anexos.
- Integrar ou enviar automaticamente a ata para sistemas externos.

## 5. Usuários e responsabilidades

- **Usuário autorizado do KOS:** cria o registro da reunião, envia o áudio e acompanha o processamento.
- **Revisor da reunião:** confere a transcrição e a minuta, corrige informações e decide se o documento pode ser finalizado.
- **Sistema:** transcreve, organiza e sugere conteúdo, mantendo evidências e indicando incertezas; não delibera nem aprova.

As permissões devem usar o controle de acesso existente no KOS. A definição de quais perfis podem enviar, revisar, aprovar, exportar ou excluir precisa ser confirmada antes da implementação.

## 6. Fluxo principal

1. O usuário autorizado inicia um registro de reunião e informa os metadados disponíveis, como título, data, tipo de reunião e observações.
2. O usuário envia um arquivo de áudio. O sistema verifica formato, integridade e duração; arquivos acima de 120 minutos são recusados com uma explicação clara.
3. O registro passa a exibir o estado do processamento: recebido, transcrevendo, organizando minuta, pronto para revisão ou falhou.
4. O sistema disponibiliza a transcrição com marcações de tempo e, quando houver suporte, separação dos turnos de fala por rótulos genéricos de falante.
5. O sistema gera uma minuta inicial organizada pelas seções definidas neste PRD e associa cada item a um ou mais trechos da gravação/transcrição.
6. O revisor reproduz o áudio a partir do trecho associado, corrige a transcrição ou a minuta e registra as alterações.
7. O revisor aprova ou devolve a minuta para correção. A aprovação deve ser explícita e identificada no histórico.
8. Após a aprovação, o usuário pode exportar a ata no formato disponibilizado pelo produto. A publicação externa não faz parte do fluxo automático do MVP.

## 7. Requisitos funcionais

### RF-01 — Criar registro da reunião

O usuário autorizado deve poder criar um registro e preencher os metadados conhecidos. Campos sem informação devem permanecer vazios ou ser marcados como “não informado”; o sistema não deve deduzi-los do áudio sem evidência.

### RF-02 — Receber áudio

- Aceitar um arquivo de áudio por registro no MVP, com duração máxima de 120 minutos.
- Informar o progresso do envio e permitir retomada quando a conexão cair, se suportado pela infraestrutura.
- Validar se o arquivo pode ser lido e se a duração está dentro do limite.
- Exibir erro compreensível para formato não aceito, arquivo inválido ou duração excedida.
- Os formatos aceitos e o limite de tamanho em bytes devem ser definidos na análise técnica antes da implementação.

### RF-03 — Processar de forma assíncrona

- Permitir que o usuário saia da tela enquanto o áudio é processado e consulte o estado depois.
- Manter estados distintos para envio, transcrição, geração da minuta, conclusão e falha.
- Em caso de falha, informar o estágio e uma ação possível, sem apagar o arquivo ou os resultados já produzidos.
- Evitar criar registros duplicados quando o usuário repetir uma ação após atraso ou falha de conexão.

### RF-04 — Transcrever

- Gerar texto em português no MVP, como hipótese a validar com os usuários.
- Manter marcação de tempo nos trechos da transcrição, com precisão suficiente para localizar a fala no áudio.
- Quando houver diarização, identificar falantes por rótulos neutros, como “Falante 1”; não atribuir nomes automaticamente.
- Permitir correção manual do texto e, se disponíveis, dos rótulos de falante.
- Sinalizar palavras ou trechos com baixa confiança para revisão.
- Preservar o texto original gerado e o histórico de correções.

### RF-05 — Gerar minuta estruturada

Organizar o conteúdo reconhecido nas seções abaixo. Se não houver evidência para uma seção, indicá-la como “não identificada na transcrição — verificar”, sem inventar conteúdo.

1. **Identificação da reunião:** título, data, tipo, local e participantes, apenas quando informados ou confirmados por pessoa usuária.
2. **Abertura e registros:** início, encerramento, presença, ausências e quórum, se mencionados ou preenchidos por pessoa autorizada.
3. **Pauta anterior:** itens anteriores retomados e situação relatada (concluído, em andamento, pendente ou não esclarecido).
4. **Pauta e assuntos tratados:** um item por assunto, com síntese do que foi apresentado, debatido e analisado.
5. **Validações:** conteúdo validado, instância que validou se explicitamente citada e eventuais ressalvas.
6. **Votações e deliberações:** proposta submetida, resultado declarado, contagem de votos favoráveis, contrários e abstenções apenas se falados ou informados pelo revisor; registrar adiamento, retirada ou ausência de decisão quando isso estiver explícito.
7. **Encaminhamentos e pendências:** ação, responsável e prazo somente quando expressos; campos ausentes ficam sinalizados para conferência.
8. **Avisos e informes:** aviso, responsável/autor quando conhecido e data relevante quando citada.
9. **Próxima pauta:** temas previstos e data da próxima reunião, somente quando registrados.
10. **Observações para revisão:** trechos inaudíveis, divergências, nomes ou números incertos e itens que precisam de confirmação.

### RF-06 — Evidência de origem

- Cada assunto, validação, votação, encaminhamento e aviso deve apontar para um ou mais trechos da transcrição com marcações de tempo.
- A interface deve permitir abrir ou reproduzir o áudio próximo ao trecho associado.
- Se uma afirmação da minuta não puder ser ligada a um trecho ou a um dado inserido manualmente, deve ser marcada como pendente de confirmação.

### RF-07 — Distinguir discussão de decisão

- Não converter manifestação, sugestão ou consenso aparente em deliberação formal sem uma fala que indique decisão ou validação.
- Marcar o tipo do registro como “discussão”, “proposta”, “validação”, “votação”, “encaminhamento”, “informe” ou “pendente”, conforme a evidência.
- Quando o resultado de uma votação não estiver claro, registrar “resultado não identificado — verificar”, sem escolher aprovado/rejeitado.

### RF-08 — Revisar e editar

- Permitir editar a transcrição e todas as seções da minuta.
- Permitir que o revisor inclua informação confirmada fora do áudio, identificando-a como dado inserido manualmente.
- Permitir marcar cada item como confirmado, corrigido ou pendente.
- Preservar o vínculo com o conteúdo de origem mesmo após edição; se a edição deixar de corresponder à evidência, solicitar revisão do vínculo.
- Gerar uma nova versão da minuta quando a transcrição for alterada e permitir comparar versões.

### RF-09 — Aprovar e exportar

- Exigir ação explícita de usuário autorizado para marcar a minuta como aprovada/final.
- Registrar quem aprovou e quando, preservando versões anteriores.
- Permitir exportar uma versão aprovada em formato adequado para ata (formato e modelo visual a confirmar).
- Não publicar automaticamente em páginas públicas, Drive, e-mail ou outro sistema.

### RF-10 — Histórico e auditoria

Registrar no histórico do processo o envio e substituição do áudio, processamento, edição da transcrição, edição da minuta, mudanças de estado, aprovação, exportação e exclusão. Cada evento deve incluir usuário responsável quando aplicável e data/hora.

## 8. Requisitos não funcionais

- **Confiabilidade:** falha na transcrição ou na geração da minuta não deve apagar o áudio ou conteúdo já salvo.
- **Rastreabilidade:** alterações e versões da transcrição e da minuta devem ser recuperáveis conforme as permissões do produto.
- **Segurança:** áudio, transcrição e ata devem ficar acessíveis apenas a usuários autorizados; acesso e operações relevantes devem ser auditáveis.
- **Privacidade e retenção:** definir prazo de retenção, descarte, cópias de segurança e tratamento de dados pessoais antes da publicação da funcionalidade. A implementação deve respeitar as políticas institucionais aplicáveis.
- **Acessibilidade:** estados, erros, controles de reprodução e revisão devem ser operáveis por teclado e compatíveis com leitor de tela.
- **Desempenho:** processamento deve ocorrer em segundo plano; a tela deve apresentar estado e permitir consulta posterior. O tempo máximo aceitável para processar duas horas de áudio precisa ser definido após escolha e teste da solução de transcrição.
- **Portabilidade:** a exportação deve manter títulos, seções, marcações de revisão e identificação da versão aprovada.

## 9. Critérios de aceite do MVP

1. Um usuário sem permissão não consegue enviar, consultar ou exportar áudio, transcrição ou ata.
2. Um áudio válido de até 120 minutos pode ser enviado e associado a um registro de reunião.
3. Um áudio acima de 120 minutos é recusado antes da transcrição, com mensagem clara.
4. O usuário consegue consultar o estado do processamento depois de navegar para fora e retornar.
5. A transcrição apresenta marcações de tempo e pode ser corrigida sem perder o texto originalmente gerado.
6. A minuta apresenta as seções definidas no RF-05 e evidencia as seções sem conteúdo identificado.
7. Itens de pauta, votos, validações e encaminhamentos apontam para trechos de origem ou são identificados como inseridos manualmente.
8. Discussões não são apresentadas como votações ou decisões sem evidência explícita.
9. Trechos incertos, inaudíveis ou com resultado não identificado ficam visíveis para o revisor.
10. A minuta não muda para aprovada sem ação explícita de pessoa autorizada.
11. O histórico permite identificar as versões e as pessoas responsáveis pelas alterações e aprovação.
12. Uma falha de processamento preserva o áudio e informa como retomar ou tentar novamente.

## 10. Métricas de acompanhamento

- Percentual de áudios enviados que chegam a uma transcrição concluída.
- Percentual de minutas concluídas que são aprovadas após revisão.
- Tempo entre envio e disponibilização da minuta inicial.
- Quantidade de correções feitas na transcrição e na minuta por reunião.
- Quantidade de itens marcados para conferência por tipo (votação, nomes, prazo, inaudível etc.).
- Incidentes de acesso indevido ou perda de versão, com meta zero.

As métricas não devem ser usadas isoladamente para avaliar a qualidade de uma deliberação ou o desempenho individual de conselheiros.

## 11. Dependências e riscos

- Escolha de serviço ou modelo de reconhecimento de fala e validação de qualidade com áudio real autorizado.
- Definição de formatos de áudio, tamanho máximo do arquivo, armazenamento e estratégia de processamento.
- Definição dos perfis do KOS que podem enviar, revisar, aprovar e exportar.
- Definição da política de retenção do áudio e das transcrições, inclusive após a aprovação da ata.
- Áudio com ruído, fala simultânea, nomes próprios e siglas pode gerar erros; a revisão humana é obrigatória.
- Resumos automatizados podem omitir nuances. Vínculos com os trechos e revisão antes da aprovação reduzem esse risco.
- Os registros podem conter dados pessoais; acesso, retenção e eventual publicação precisam seguir a política institucional.

## 12. Decisões em aberto

1. Quais formatos e tamanho máximo de arquivo serão aceitos?
2. O produto deve permitir mais de um arquivo ou complementos de áudio por reunião em uma fase futura?
3. Qual perfil pode revisar e qual perfil pode dar aprovação final? A mesma pessoa pode fazer as duas etapas?
4. Qual modelo oficial de ata deve ser usado e quais campos são obrigatórios por norma interna?
5. A exportação inicial deve ser DOCX, PDF ou ambos?
6. O áudio deve ser mantido após a aprovação? Por quanto tempo e com quais regras de descarte?
7. Deve haver diarização de falantes no MVP? Como a secretaria confirma nomes e participantes?
8. A transcrição em português é suficiente para o MVP? Há reuniões com falas em outros idiomas?
9. Qual tempo de processamento é aceitável para um áudio de duas horas?
10. A ata aprovada será apenas exportada ou haverá uma etapa separada de arquivamento/publicação institucional?

## 13. Hipóteses deste rascunho

- “CM” refere-se ao Conselho Municipal de Saúde de Chapada dos Guimarães, conforme a descrição institucional atual do KOS.
- O idioma inicial é português.
- O MVP recebe um arquivo por reunião e não publica a ata automaticamente.
- Os detalhes de armazenamento, prazo de retenção, formatos e provedor de transcrição dependem de validação técnica e institucional.
