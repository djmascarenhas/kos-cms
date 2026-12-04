# Experimento local de metadados Next 16.3.0

Executado em 4 de dezembro de 2026, antes da atualização administrativa.
Não utilizou Docker, produção, banco, dados institucionais ou credenciais.

- Node local: 22.23.4. Next: 16.3.0 das dependências de revisão existentes.
- Mesmo diretório e código para dois `next build --webpack`, com `cpus: 1`.
- App mínimo: layout HTML, página pública e `/admin` com formulário de logout.
  `app/admin/actions.ts` define apenas `logout`, uma função assíncrona com um
  registro de texto sintético. Não executa operação de autenticação real.
- Diretório `.next` removido entre os dois builds, somente dentro do diretório
  temporário criado para o experimento.
- Cada build recebeu uma chave sintética diferente. Nenhum valor foi registrado
  na saída. Os campos de preview foram gerados normalmente pelo Next.
- As duas compilações concluíram com código zero.

Após substituir o BUILD_ID, foram comparados os arquivos abaixo com
`artifact-normalization.js`, usando o Acorn do mesmo Next:

| Artefato | Bytes iguais | Estrutura equivalente |
| --- | --- | --- |
| `server/app/admin/page.js` | Não | Sim |
| `server/app/admin/page_client-reference-manifest.js` | Sim | Sim |
| `server/app/page_client-reference-manifest.js` | Sim | Sim |
| `server/server-reference-manifest.json` | Não | Sim |
| `server/server-reference-manifest.js` | Não | Sim |
| `prerender-manifest.json` | Não | Sim |

Isso reproduziu o efeito do salt nos identificadores da ação e do módulo de
entrada, sem mudança de comportamento da função. Demonstrou também a geração
dos metadados opacos de preview. O teste de ordem dos registros de cliente usa
fixtures específicas com objetos JSON reordenados; os arrays não são ordenados.

Os testes negativos verificam que a comparação continua detectando alterações
no corpo da ação, no byte de flags do identificador, na flag `async`, em
constantes numéricas alheias, em templates raw, na ordem de objetos da aplicação,
em arrays e em configuração de rotas. Campos e ações desconhecidos são recusados.

Esse experimento valida o tratamento de artefatos gerados, não a versão da VPS.
A comparação real da imagem ativa com a referência e os testes funcionais do
candidato continuam obrigatórios no executor. Logs e artefatos sintéticos
originais ficaram em `/tmp/kos-next-framework-proof-3f1r9fse`, privados ao usuário
de desenvolvimento. Nenhum arquivo desse diretório integra a imagem de produção.
