# Publicação restrita: planejamento de atas por áudio

Pacote para uma publicação do **CMS**, no host `srv1895964`, no projeto
`djmascarenhas/kos-cms`. Não é um mecanismo de deploy genérico.

## Origem e evidências

Resultado e evidências da execução de 4 de dezembro: [RESULTADO_PUBLICACAO.md](RESULTADO_PUBLICACAO.md).

Página aprovada: commit `8f28d0904fe8c54e8f6e990ce08770b93a532232`.
Imagem de origem esperada:
`sha256:6ac2359a09ff5b7ac488736b813af40b8df743fa0dba92cb3e2b39884dad25a4`.

A conversa acessível “CMS/KOS remoto” registra exatamente essa imagem na
publicação `f6c7426-sus360` de 5 de novembro de 2026, construída na VPS a partir
da árvore existente e das integrações SUS 360. Isso recupera a procedência da
operação; não prova que todo arquivo da árvore atual corresponda à imagem.

A auditoria de 4 de dezembro confirmou a mesma imagem e um backup local
`20261204T073203Z` com checksums, listagem do tar e catálogo do dump válidos.
O pacote verifica novamente a atualidade e integridade antes de publicar.
Restauração não foi testada. A cobertura dos volumes de mídia e FNS não foi
comprovada pelo backup consultado; a publicação preserva os mesmos mounts,
não grava nesses volumes e não aplica migrações.

As comparações anteriores encontraram 72 diferenças no Next, mas não
classificaram seus conteúdos. Uma quantidade de diferenças não prova mudança
funcional. A análise instalada identificou 68 manifestos de referências do
cliente, o bundle administrativo, os dois manifestos de Server Actions e o
manifesto de pré-renderização. A ordenação NFT não explicou essas diferenças.
`analisar` documenta os caminhos e classifica os artefatos gerados segundo as
regras abaixo; qualquer diferença restante bloqueia a publicação. Nenhuma diferença é descartada
por sua quantidade ou pela ausência de camadas comuns.

## Operações e instalação administrativa única

Revisar `executor.py`, `probe.js`, `artifact-normalization.js`, os instaladores e os testes. O instalador verifica
hashes, copia os artefatos existentes aprovados e instala cinco comandos fixos
root-owned, sem argumentos. O Compose 5.5 já verificado é copiado para a área
privada do pacote e usado exclusivamente para cálculo de hash; não substitui
o Compose instalado. Sua correção de `config --hash`/`env_file` está documentada
em https://github.com/docker/compose/pull/14002.

Única ação administrativa necessária para habilitar todas as operações:

```sh
bash /home/codex/.codex/worktrees/ata-audio-planning/kos-cms/ops/publicacao-atas-20261204/install.sh
```

Depois de `pacote_administrativo_atas_instalado`, o agente executa:

```sh
sudo -n /usr/local/sbin/kos-cms-atas-analisar-20261204
sudo -n /usr/local/sbin/kos-cms-atas-preparar-20261204
sudo -n /usr/local/sbin/kos-cms-atas-publicar-20261204
sudo -n /usr/local/sbin/kos-cms-atas-estado-20261204
```

Para a instalação v1 já existente, aplicar a atualização de comparação e da
composição da imagem com um único comando administrativo:

```sh
bash /home/codex/.codex/worktrees/ata-audio-planning/kos-cms/ops/publicacao-atas-20261204/update.sh
```

O atualizador aceita somente os hashes exatos da v1, usa o mesmo lock, preserva
cópias dos scripts anteriores e atualiza os mesmos cinco comandos sem mudar
sudoers. Em falha de escrita, restaura os arquivos de código anteriores. Não
executa build nem troca serviços. Após `atualizacao_comparacao_instalada`, o
agente executa o mesmo fluxo acima. Não há novos parâmetros ou permissões amplas.

`analisar` não inicia build ou troca de serviço. `preparar` constrói e testa
imagens isoladas. `publicar` só aceita o candidato registrado e validado.
`estado` consulta os contêineres e as rotas públicas. Nenhum comando permite
parâmetros, shell genérico, sudo amplo ou socket Docker ao usuário `codex`.

## Preparação e preservação da base

1. Conferir host, SHA de main, hashes dos artefatos, Dockerfile de produção e
   painel original; consultar serviços e mounts. Comparar o Compose corrigido
   ao rótulo do contêiner ativo. Não exibir ambientes ou credenciais.
2. Comparar `/app` da imagem com `/app` em execução. Só ignorar a subárvore
   `/app/apps/cms/.next/cache`; conferir permissões e proprietários dos diretórios
   ancestrais e de todos os demais itens. Recusar alterações fora desse cache.
3. Criar cópia privada de código de produção, incluindo arquivos exclusivos da
   VPS, excluindo `.env`, credenciais por nome, `.git`, dependências instaladas e
   artefatos Next. Não editar o checkout em `/opt`.
4. Compilar referência e candidato com uma cópia **inalterada do Dockerfile de
   produção**. Compor cada imagem de execução usando uma receita temporária:
   partir da imagem ativa por tag interna conferida contra seu ID, remover
   somente `/app` **da imagem derivada** e copiar `/app` da saída compilada.
   Conferir que os artefatos copiados permanecem iguais aos da imagem compilada.
   Node e o sistema da execução preservam todas as camadas da imagem original
   como prefixo; a versão do compilador também é registrada. Nenhum diretório
   do contêiner ativo é removido. A primeira tentativa, com a imagem de execução
   também usada como builder, não reproduziu os artefatos e foi descartada para
   publicação; a compilação agora mantém o procedimento original.
5. Exigir equivalência do conteúdo, dependências, permissões, proprietários,
   symlinks, versões Node/Next e rotas da referência com a imagem ativa,
   aplicando apenas as normalizações abaixo. Se não coincidir, parar antes do
   candidato e emitir um relatório dos caminhos que ainda diferem.
6. Aplicar exatamente dois arquivos: o painel com um cartão adicional e a
   página aprovada. Conferir o conjunto completo de diferenças no contexto de
   origem e os hashes aprovados. Conferir dependências sem mudanças, todas as
   rotas antigas presentes, somente a rota nova adicionada, link e marcadores
   do conteúdo na saída compilada.
7. Testar imagens original e candidata em contêineres temporários sem rede
   externa, dados, credenciais ou mounts de produção. Comparar o comportamento
   sem sessão da página inicial, login, painel, SUS 360, documentos e usuários;
   conferir que a rota nova redireciona para login. Esse teste não valida banco
   ou acesso autenticado. Remover somente os contêineres temporários criados.
8. Conferir novamente a origem completa, imagem ativa, outros serviços, Compose
   e backup. Registrar hashes da origem, receita, imagem e inventários privados.

## Normalizações exatas

O inventário compara tipos, permissões, UID/GID, destinos de symlinks e hashes.
Datas de arquivos não são usadas como prova de conteúdo. Source maps também
são comparados.

- O identificador aleatório lido de `.next/BUILD_ID` é substituído por um marcador
  nas referências e nos nomes de arquivos gerados sob `.next/`. Não se aplica a
  pacotes ou código fora da pasta de saída Next. Esse identificador diferencia
  execuções de build, não o conteúdo da aplicação.
- Objetos JSON gerados sob `.next/` são serializados com chaves em ordem estável.
  Arrays mantêm sua ordem, exceto o campo abaixo. Os valores são preservados.
- **Somente** em arquivos `*.nft.json`, o array `files` é ordenado. Nenhum caminho,
  duplicata, campo `version` ou outro valor é removido ou substituído. Esses
  arquivos são listas de dependências para copiar, descritas no guia Next
  `output`; a lista não é uma sequência de execução. A comparação de todos os
  arquivos copiados continua independente e obrigatória.
- Em `*_client-reference-manifest.js`, aceitar somente o formato literal gerado
  pelo Next, sem executar JavaScript: extrair por padrão fixo o nome da rota e
  o objeto JSON. Ordenar chaves dos registros. Preservar rota, valores, arrays,
  CSS e referências de módulos. A ordem de registro não muda o grafo carregado.
- Os manifestos de Server Actions devem conter **exatamente uma ação**,
  `logout`, de `app/admin/actions.ts`, associada a `app/admin/page`; nenhuma
  ação extra, exportação diferente ou campo desconhecido é aceito. Substituir
  o identificador com salt por um alias que preserva seu primeiro byte de
  flags e o ID de seu módulo de entrada por outro alias. Preservar filename,
  exportedName, workers e a flag `async` na comparação.
- No `app/admin/page.js`, analisar a árvore sintática com o Acorn do próprio
  Next. Aliases só para a string do ID de ação conhecido, sua chave no registro
  externo de fábricas Webpack e chamadas diretas `require(id)` no escopo de uma
  fábrica. Ordenar somente esse registro externo de fábricas, consumido por ID.
  Comparar os corpos completos das funções, variáveis, chamadas, condições,
  demais constantes e ordem de propriedades de objetos da aplicação. Remover
  apenas posições do parser e a representação lexical `Literal.raw`; preservar
  `raw` dos templates, padrões de regex e dados semanticamente relevantes.
- Em `server-reference-manifest.json`, tratar o campo `encryptionKey` como
  valor opaco gerado pelo build: conferir presença/tipo e usar um marcador,
  sem extrair ou exibir seu conteúdo. No manifesto `.js` de edge, exigir e
  preservar a referência literal `process.env.NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`.
- Em `prerender-manifest.json`, tratar como opacos somente os três campos
  `preview.previewModeId`, `preview.previewModeSigningKey` e
  `preview.previewModeEncryptionKey`. Conferir schema e tipos, mantendo todas
  as rotas, configurações de cache, fallback e demais campos na comparação.
- Não se normalizam credenciais de execução, autorizações, lógica de rotas,
  textos de produto, dependências ou ordem de arrays de execução. As únicas
  constantes de código com alias são os identificadores gerados da ação
  explicitamente identificada. Mudança em flags ou corpo da ação continua
  causando diferença. Os valores opacos acima pertencem aos artefatos do build;
  não são usados para substituir ou ler variáveis/credenciais do contêiner.
  Diferenças que essas regras não expliquem bloqueiam a publicação.

Justificativa local: o guia `next/dist/docs/.../next-config-js/output.md` explica
o uso das listas NFT; `next/dist/build/collect-build-traces.js` constrói esses
arquivos como conjuntos de caminhos a copiar. Os testes incluem alterações de
código, source map, dependência e permissão para comprovar que não são ocultadas
pela ordenação de listas.

Para Next 16.3.0, `build/webpack-config.js` fornece a chave de build como salt
dos identificadores de referências; `flight-client-entry-plugin.js` emite os
manifestos e os módulos de ligação; `preview-key-utils.js` gera os três campos
de preview usando `crypto.randomBytes`. Na compilação isolada não são passadas
variáveis privadas de produção, arquivos `.env` ou build args de credenciais;
as dependências e o restante dos artefatos devem equivaler aos da imagem ativa.
Assim, a comparação verifica a mesma função/exportação/configuração, sem exigir
igualdade de nonces e chaves que o framework regenera em uma publicação normal.
O procedimento mantém a configuração Compose e as credenciais de execução.

Foi executado um experimento local com **dois builds reais do mesmo app mínimo
Next 16.3.0**, usando chaves exclusivamente sintéticas e sem produção. Bundle
administrativo, dois manifestos de Server Actions e manifesto de preview
diferiram em bytes e coincidiram estruturalmente; os dois manifestos de cliente
também coincidiram. Testes negativos alteram corpo da função, flags, constante
numérica alheia, ordem de arrays, templates raw e configuração de rotas para
demonstrar que essas alterações não desaparecem. Essa evidência não substitui
a comparação real das imagens da VPS, obrigatória após a atualização.

Uma página aberta antes da troca pode precisar ser recarregada para usar o novo
ID de Server Action, como ocorre em uma troca normal de build. Cookies de login
e credenciais de execução permanecem sob a mesma configuração de produção.

## Troca, verificação e rollback

O candidato só é publicado depois de `ready.json` e de todas as verificações.
A imagem anterior recebe a tag `kos-cms-cms:atas-rollback-20261204`. O comando
de publicação usa um override root-owned e executa `up --detach --no-deps
--no-build --pull never cms`. Não executa migrações, SQL ou restauração de banco, build
de KOS/proxy ou alterações de infraestrutura.

Após a troca, conferir o ID da imagem, o inventário efetivo do contêiner,
rotas compiladas, link e marcadores; domínio e login HTTP 200; rota nova
redirecionando ao login; mounts preservados; KOS e proxy com os mesmos IDs e
imagens, em execução. Em falha, tentar rollback de código e verificar domínio,
imagem anterior, mounts e outros serviços. Nunca restaurar banco automaticamente.

Rollback manual executável pelo mesmo pacote:

```sh
sudo -n /usr/local/sbin/kos-cms-atas-reverter-20261204
```

O rollback recusa sobrescrever uma publicação posterior e aceita o CMS parado
ou ausente após falha desta release. Se o Compose ou outros serviços mudarem
fora da operação, interrompe e registra a necessidade de reconciliação.

Sem navegador autenticado disponível ao agente, a única conferência humana
final é abrir o painel com um usuário autorizado, seguir o link de planejamento
e conferir o conteúdo. Não criar sessão artificial, acessar senhas ou fabricar
autoria para esse teste. Distinguir essa pendência das verificações sem sessão.

## Rastreamento e próximas publicações

Estado privado: `/var/lib/kos-cms-atas-20261204`. Relatórios sanitizados são
copiados para diretórios privados em `/tmp` pertencentes a `codex`. O contexto
de origem revisado, hashes por arquivo, receita temporária e log do build ficam
preservados na área root-owned. A imagem tem rótulos de commit aprovado e hash
do contexto completo; o relatório final identifica a imagem efetiva. O rótulo
de commit aponta para a aprovação da página e do link. A fonte efetiva também
contém os arquivos de produção preservados e é identificada pelo hash completo
do contexto; não corresponde a um checkout puro daquele commit.

Este pacote não deve ser generalizado aceitando SHAs ou caminhos arbitrários.
Para a próxima publicação: partir do último contexto e imagem comprovados,
aplicar apenas o diff revisado, conferir backup e persistência, fixar versões
e origem, preparar candidato e testes, registrar uma nova operação restrita e
manter rollback. Usar o override da release ou o executor correspondente:
executar Compose diretamente com a configuração antiga pode selecionar outra
tag e desfazer a publicação. Não tratar push ou build como prova de deploy.

## Validação local do pacote

```sh
python3 -m unittest discover -s ops/publicacao-atas-20261204 -p test_executor.py -v
node --check ops/publicacao-atas-20261204/probe.js
bash -n ops/publicacao-atas-20261204/install.sh
```

Os testes não acessam Docker, produção ou credenciais. Cobrem normalização NFT,
mudanças de código/mapas/dependências/metadados, recusa de nomes sensíveis e
symlinks externos, artefatos gerados do framework, rotas protegidas, bloqueios
antes da troca e rollback. Requerem o Acorn das dependências Next instaladas;
`KOS_TEST_ACORN` pode apontar para `next/dist/compiled/acorn/acorn.js` em uma
instalação de desenvolvimento existente.
