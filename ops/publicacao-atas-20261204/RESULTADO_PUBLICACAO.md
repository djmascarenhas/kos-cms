# Resultado da publicação — planejamento de atas por áudio

Publicação do CMS concluída em **04/12/2026 às 16:03:05 (America/Cuiaba)**. Conferência visual
com sessão institucional autorizada ainda pendente.

## Versão efetiva e origem

- Repositório: `djmascarenhas/kos-cms`; ambiente principal: Codex Central.
- Código aprovado da página/link: `8f28d0904fe8c54e8f6e990ce08770b93a532232`.
- Revisão do executor usada: `28ddf59840c0c0715012a49f7df33040155fe101` (PR #6).
- Imagem efetivamente em execução: `sha256:ce8fd2a9cc3d8008f6d2eddddaf094cfc08093bc51dd2f6581aca1ed3420238f`.
- Contêiner CMS: `67533cc2003fe80062271be3cdf698dd6f558700d7695ec923cb4eea9c04b6b7`.
- SHA-256 do inventário do contexto completo: `1f8b646d883d646c9208cebee439b2d02709da88a476f575977f8b6d0ffeb2df`.
- Execução: Next 16.3.0 e Node 24.22.2; compilação com Next 16.3.0 e Node 24.23.0,
  usando cópia inalterada do Dockerfile original. A imagem final preserva as
  camadas Linux/Node da imagem anterior como prefixo.

O commit identifica o código aprovado da página e do link. A fonte efetiva
preserva também os arquivos e funcionalidades exclusivos da VPS; o hash do
contexto identifica essa composição completa. Não corresponde a um checkout
puro de main. O checkout de produção não foi sobrescrito.

Únicos arquivos alterados no contexto candidato:

- `apps/cms/app/admin/page.tsx`
- `apps/cms/app/admin/planejamento/atas-audio/page.tsx`

Nenhuma migração foi executada. Dockerfile e Compose de produção, mounts, KOS
e proxy permaneceram preservados.

## Verificações concluídas

| Verificação | Evidência e resultado |
| --- | --- |
| Origem reconstruída vs. imagem anterior | 72 diferenças de metadados gerados explicadas pelas regras documentadas; zero diferenças restantes; rotas e versões de execução iguais |
| Contexto candidato | Diff completo contém exatamente os dois arquivos aprovados, com hashes fixados |
| Dependências | Inventário do candidato igual ao da imagem anterior |
| Rotas compiladas | Todas as anteriores preservadas; somente a nova rota adicionada |
| Link e conteúdo | Marcadores confirmados no bundle da imagem e do contêiner efetivo |
| Testes isolados sem sessão | Login 200; painel, SUS 360, documentos, usuários e página nova redirecionam ao login |
| Homepage isolada | Resposta 500 em ambas as imagens no teste sem banco/ambiente de produção; usada como comparação de comportamento, não como prova de saúde pública |
| Domínio público | `https://cms.chapada.ia.br/` e `/admin/login` HTTP 200, TLS verificado |
| Rota nova sem sessão | `/admin/planejamento/atas-audio` HTTP 307 para `https://cms.chapada.ia.br/admin/login` |
| Aplicação em execução | ID da imagem candidata, inventário, rotas, cache permitido e mounts conferidos após troca |
| KOS e proxy | Mesmos IDs de contêiner e imagem, em execução |
| Sessão autenticada | Não disponível ao agente; conferência visual humana pendente |

Não houve rollback nesta publicação: as verificações após a troca passaram.
Não foi executado teste autenticado de banco ou dos fluxos completos das
funcionalidades anteriores. Sua preservação foi verificada por comparação de
origem/artefatos, rotas, dependências e testes HTTP sem sessão.

## Backup e retorno

Backup local do banco e documentos: `20261204T073203Z`, com integridade e
atualidade verificadas novamente antes da troca. Checksums, listagem do tar e
catálogo do dump válidos. A restauração não foi testada. Cobertura de mídia e
FNS não comprovada pelo backup consultado; seus mounts foram preservados e
nenhum desses volumes foi alterado pelo executor.

Imagem anterior preservada:
`sha256:6ac2359a09ff5b7ac488736b813af40b8df743fa0dba92cb3e2b39884dad25a4`

Tag de recuperação: `kos-cms-cms:atas-rollback-20261204`.

Retorno de código pelo executor restrito:

```sh
sudo -n /usr/local/sbin/kos-cms-atas-reverter-20261204
```

O retorno verifica a release atual, Compose e outros serviços antes de trocar
somente CMS. Recusa sobrescrever uma publicação posterior. Não restaura banco.
Após retornar, consultar o estado e verificar novamente o domínio. Não executar
Compose diretamente com a configuração antiga: ela pode selecionar uma tag
que não representa esta release.

## Evidências e próxima ação

Relatórios sanitizados desta execução, privados ao usuário de desenvolvimento:

- Análise: `/tmp/kos-atas-analise-3rbdrev7/relatorio.json`
- Comparação da referência: `/tmp/kos-atas-comparacao-base-wleg71lk/relatorio.json`
- Preparação: `/tmp/kos-atas-preparado-f8bbczxf/relatorio.json`
- Publicação: `/tmp/kos-atas-publicado-3nr2ax6z/relatorio.json`
- Estado posterior: `/tmp/kos-atas-estado-u5isgj7v/relatorio.json`

Manifesto, hashes de origem, contexto revisado, receitas, backup anterior e
logs administrativos ficam em `/var/lib/kos-cms-atas-20261204`, root-owned.
Nenhuma credencial integra este registro.

Ação humana restante: entrar no CMS com a própria conta autorizada, abrir o
painel, seguir **Planejamento de atas por áudio** e conferir título e conteúdo.
A proteção sem sessão e a presença compilada já foram verificadas; a navegação
visual autenticada não foi presumida.

Para as próximas publicações, seguir o procedimento de origem, comparação,
payload limitado, backup, candidato e rollback no [README](README.md). Este
executor continua limitado a esta release e não recebe parâmetros arbitrários.
