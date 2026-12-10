# CLAUDE.md — Golf Portugal

Aplicação web de golfe júnior português. Acompanha o percurso competitivo do
Manuel (CGSS Santo da Serra, Madeira) e dos seus rivais: FPG (Drive, Circuito Portugal
Golf — o antigo Aquapor —, Nacionais, PJA), USKids e os circuitos internacionais (MAJOR, England, França,
Espanha, WAGR, EGR, Faldo…).

- Produção: `golf-fpg.vercel.app` · pasta local `C:\golf-fpg\`
- Do mesmo repo sai um 2º projecto Vercel: `ranking-pja.vercel.app` (pasta `ranking-pja/`) — ver [pja.md](docs/claude/pja.md).

Este ficheiro tem só o essencial. O detalhe de cada tema está em `docs/claude/`
(tabela "Onde está o detalhe"). **Quando uma regra nova for importante para
qualquer trabalho, entra aqui; o resto vai para o ficheiro do tema.**

## Arquivo de conversas — ler antes de começar

Todas as conversas anteriores com o Claude estão arquivadas na pasta
`_CLAUDE_HISTORICO` da OneDrive da BetaSol: `HISTORICO.md` (resumo de tudo, por
assunto — **ler primeiro**), `assuntos/*.md` (detalhe de cada assunto) e
`sessoes/` (cada conversa completa). **Antes de um assunto novo, ver se já lá
está** — não repetir trabalho nem contrariar decisões já tomadas.

- **Neste PC:** `C:\Users\Mariana\OneDrive - BetaSol SGPS\_CLAUDE_HISTORICO\`
  (noutro PC, a mesma pasta dentro da OneDrive da BetaSol).
- **Numa sessão na nuvem, sem o disco:** pelo conector Microsoft 365 —
  `sharepoint_search` com `folderName: "_CLAUDE_HISTORICO"` para encontrar os
  ficheiros e `read_resource` para os ler (testado a 2026-09-15).
- As transcrições actualizam-se sozinhas (hooks de início e fim de sessão); os
  resumos em `assuntos/` e no `HISTORICO.md` são escritos à mão, a partir das
  sessões listadas em `_motor/por-resumir.md`.

## Regra fundamental

**Nunca declarar uma tarefa como concluída sem correr os testes.** Antes de afirmar que algo está pronto:
1. `npm test` — confirmar que todos os testes passam (0 falhas)
2. `npm run build` — confirmar que compila sem erros (TypeScript strict + Vite)

Erros de tipo, imports em falta, variáveis não usadas, ou testes falhados invalidam a entrega.

**Testes com dados reais leem `public/data` do disco — `lerDadoPublico`/`listarDadosPublicos`
(`scripts/lib/dados-publicos.js`), nunca pelo Vite (`.json?raw`, `import.meta.glob` com `?raw`)**
(01/12/2026). Pelo Vite cada ficheiro ficava no processo principal do vitest: chegou aos 2,9 GB e o
`npm test` morria com «JavaScript heap out of memory», sem resultado. Lidos do disco: 179 MB e metade
do tempo. Trava: `scripts/dados-publicos-sem-vite.test.js`. O `npm test` corre com tecto de 8 GB
(`--max-old-space-size=8192`) só como folga — se voltar a morrer por memória, procurar o que o enche
(`--heap-prof`), não subir o tecto.

**Entregar sempre o ficheiro definitivo.** Testar internamente antes de entregar — o utilizador nunca deve receber ficheiros intermédios ou ter de fazer passos extra.

## Stack

React 19 + TypeScript 5.9 + Vite 6 · react-router-dom 6 · recharts 3 ·
html-to-image (overlays) · vitest · Playwright (só alguns scrapers) · Vercel
(deploy a cada push no `main`, menos os commits que não mexem no site) · ~35 workflows GitHub Actions a actualizar os
dados · Node 24 nos workflows.

## Estrutura

```
src/
  pages/          # páginas lazy-loaded (ver "Páginas")
  data/           # loaders e tipos (KIDSdataLoader, playerDataLoader, courses, fetchCache, …)
  ui/             # componentes partilhados (NavBar, PillBadge, CircuitShell, ScorecardLeaderboard, …)
  utils/          # whsCalc, format, scoreDisplay, mathUtils, colors, teeColors, teeGroups, flagUtils, …
  constants/      # manuel.ts, config.ts, drivePoints.ts, …
  context/        # AppContext.tsx
  hooks/          # useSort, useIsMobile, useMasterDetail, useLiveAdmissions, …
  tokens.css      # FICHEIRO ÚNICO de design tokens
  App.css         # classes de componentes
  design-system.html # referência visual das classes

scripts/          # ~270 scripts Node (scrapers, builders, testes)
scripts/lib/      # lib partilhada dos scrapers — usar sempre em scripts novos
scripts/aggregator/ # agregador de juniores (kids2): sources/ + identity-matcher
scripts/_archive/ # legados e diagnóstico — não se correm
lib/              # (RAIZ, ≠ scripts/lib) processamento usado por pipeline.js (process-data, hole-stats, …)
api/              # funções Vercel: datagolf.js (proxy WHS/scorecards) + inscricoes.js
public/data/      # JSON servidos ao runtime (~1 GB)
data-archive/     # ficheiros pesados FORA do deploy
output/{fed}/     # scrape FPG por federado (versionado) — e também o outDir do Vite
docs/claude/      # detalhe de cada tema (ver abaixo)
```

- **`output/` é partilhado:** é o `outDir` do Vite e a pasta do scraper FPG. Só
  as pastas por federado estão no git; a fonte de verdade do resto é `public/`.
  Não mudar o `outDir` sem mexer na configuração do projecto Vercel.
- **Deploy:** cada deployment deve ficar em ~1 GB. Não voltar a pôr o
  `CROSS_DATA` dentro dos `data.json` (vive em `/data/cross-data.json`). O
  `prune-deploy-output.js` tira do deploy tudo o que a app não pede de
  `output/{fed}/`; se a app passar a ler outro ficheiro por federado, acrescentá-lo
  à excepção. → [deploy.md](docs/claude/deploy.md)

## Comandos

```bash
npm run dev       # servidor local Vite
npm run build     # build de produção
npm test          # testes (vitest; apanha também scripts/**/*.test.js)
npm run preview   # preview do build
npm run scrape    # scrape FPG de todos os seguidos (fpg-scrape-node.js --all → pipeline.js), o mesmo do update-data.yml
npm run login     # login FPG (gera sessão)
```

## Onde está o detalhe

| Tema | Ficheiro |
|---|---|
| Deploy, `output/`, Deployment Storage, universo de jogadores seguidos | [deploy.md](docs/claude/deploy.md) |
| Tabela completa de rotas e páginas legadas | [paginas.md](docs/claude/paginas.md) |
| `/jogadores` — arquitectura, filtros no URL, ficha só-cadastro | [jogadores.md](docs/claude/jogadores.md) |
| kids2 — KIDSdataLoader, agregador, duplicados, checklist de fontes | [kids2-agregador.md](docs/claude/kids2-agregador.md) |
| FPG — lib partilhada, sessão pública, cookies, quem corre sem cookies | [fpg-sessao-e-cookies.md](docs/claude/fpg-sessao-e-cookies.md) |
| FPG — scripts de resultados, Drive (rankings), inscrições/draws, torneios futuros, federados, torneios recentes | [fpg-pipeline.md](docs/claude/fpg-pipeline.md) |
| FPG — sites, links públicos, endpoints, proxy `api/datagolf.js`, história da descoberta | [fpg-apis.md](docs/claude/fpg-apis.md) + [api-fpg-endpoints.md](docs/api-fpg-endpoints.md) |
| Voltas internacionais (`melhorias.json`), PCC e SD oficial | [whs-pcc-sd.md](docs/claude/whs-pcc-sd.md) |
| USKids — scripts, procura de torneios, rate limit, API, tcodes | [uskids.md](docs/claude/uskids.md) |
| MAJOR — catálogo, GolfGenius, GolfBox, Champion of Champions, México | [major.md](docs/claude/major.md) |
| WAGR | [wagr.md](docs/claude/wagr.md) |
| França (FFG) e Espanha (RFEG) | [ffg-rfeg.md](docs/claude/ffg-rfeg.md) |
| Itália (Federgolf, /fig) — API, scraper, categorias | [italia.md](docs/claude/italia.md) |
| England Golf | [england.md](docs/claude/england.md) |
| Formatos JSON e tabela de todos os ficheiros de dados | [estruturas-json.md](docs/claude/estruturas-json.md) |
| `/campos`, `/simulador`, Vantagem de Tee | [campos-simulador.md](docs/claude/campos-simulador.md) |
| Workflows (horários, scripts, secrets) e resumo diário por email | [workflows.md](docs/claude/workflows.md) |
| Ranking PJA | [pja.md](docs/claude/pja.md) |
| Convenções de código, armadilhas, ficheiros-chave, testes | [convencoes-e-armadilhas.md](docs/claude/convencoes-e-armadilhas.md) |
| Campeões Nacionais de Jovens | [nacionais-jovens.md](docs/claude/nacionais-jovens.md) |
| Internacionais júnior 2027 — datas, links, distâncias, histórico (pesquisa 19/10/2026; `node docs/torneios-intl-2027/build.cjs` regera a página) | [docs/torneios-intl-2027/](docs/torneios-intl-2027/) |

**Os ficheiros grandes estão divididos em capa + partes** (02/12/2026): o ficheiro da tabela é a
capa — lê-se sempre inteiro e tem o índice das partes, que estão em `docs/claude/<nome>/` (as do
`api-fpg-endpoints.md` em `docs/api-fpg-endpoints/`). **Nenhum ficheiro passa de 30 KB** — o Claude
só lê ~48 KB de cada vez e o resto ficava por ler sem ninguém dar por isso. Tema novo entra na parte
do tema (ou numa parte nova, com linha no índice da capa); parte perto dos 30 KB → abre-se a
seguinte. O aviso do arranque de cada conversa diz o que passar.

**Mapa de links:** `docs/links-conhecidos.html` (também publicado como
artifact) tem todos os endereços conhecidos — FPG, USKids, GolfGenius, GolfBox,
Espanha, França, rankings — com o tipo de acesso, exemplos reais, o script que
usa cada um e uma secção por clube (código, `ack`, federados). **Quando se
descobrir um link novo, acrescentá-lo lá.**

## Páginas

Rotas principais (tabela completa em [paginas.md](docs/claude/paginas.md)):
`/jogadores` e `/jogadores/:fed` · `/FPG` (com a série Drive em `/FPG/drive`; `/drive`
redirecciona) · `/uskids` · `/kids2`
(tracker de rivais; `/kids` redirecciona) · `/major` (BJGT, Doral, GolfGenius,
GolfBox) · `/ffg` · `/rfeg` · `/fig` · `/global-junior` · `/egr` · `/wagr` ·
`/campos` · `/comparar` · `/calendario` ·
`/titulos` · `/torneios-recentes` · `/bjgt-analysis`.

- `BJGTPage.tsx` e `DORALPage.tsx` são módulos usados pela `/major` (as rotas
  antigas redireccionam); os dados da `/major` vivem em `src/data/major/`.
- A página da Escócia (Junior Tour Scotland) está no arquivo
  (`scripts/_archive/ScotlandPage_v1_ate-2026-10-23.tsx`, ver o `LEIA-ME.md` lá):
  os dados não são fiáveis — só volta com uma fonte boa.
- **Calendário**: os eventos vivem em `src/data/calendarEvents.ts` (fora da
  página, porque o `scripts/build-ics.js` também os lê). O `prebuild` gera
  `public/calendario-{golfe,andebol,viagens,familia,aniversarios}.ics`
  (gitignored) — são estes endereços que estão subscritos no Google Calendar da
  Mariana, que os relê sozinho. Mexer nos eventos chega aos dois sítios; mudar
  um `calId` obriga a rever as regras em `FICHEIROS` no script.

## IDs importantes

| O quê | Valor |
|-------|-------|
| Manuel — FPG nfed | `52884` |
| Manuel — USKids playerID | `630106` (actual) e `605933` (conta antiga, El Prat 2023) — ambos em `MANUEL_PLAYER_IDS` (`src/constants/manuel.ts`) |
| Manuel — USKids accountUID | `762810` |
| Manuel — data de nascimento | `29/04/2014` (`MANUEL_BIRTH_YEAR = 2014`) |
| Pai (Manuel Medeiros) — FPG nfed | `54907` |
| `TORNEIOS_COMPLETOS_COUNT` | `41` (constante em `src/data/uskidsResultsLoader.ts` — actualizar ao acrescentar completos) |
| Signupanytime `ax` | `1129` (internacional) · `2739` (Marco Simone 2025) · `2760` (El Prat) |

## Regras que não se quebram

Estão em 2 ficheiros que o Claude Code **carrega sozinho com este** (as linhas `@` abaixo) — cada
conversa vê-os por inteiro, como se estivessem aqui. Saíram deste ficheiro a 02/12/2026 para nenhum
ficheiro passar de 30 KB (o Claude só lê ~48 KB de cada vez). **Se não os vires nas instruções,
lê-os antes de mexer em código.** Regra nova que valha para qualquer trabalho → no ficheiro onde
cabe; quando um chegar perto dos 30 KB, abre-se o seguinte e acrescenta-se aqui a linha `@`.

@docs/claude/regras-que-nao-se-quebram-1.md
@docs/claude/regras-que-nao-se-quebram-2.md

## ⚠ Conflitos de git nos ficheiros GERADOS — regenerar, nunca fundir

Os workflows regeneram e committam os mesmos ficheiros que geramos em local, por
isso um `git pull` depois de um push nosso dá conflito quase sempre nestes:

| Ficheiro | Regenerar com |
|---|---|
| `public/data/major-catalog.json` | `node scripts/build-major-catalog.js` |
| `public/analise-percurso-juniores.html` (blocos `const P` e `const PATH`) | `node scripts/build-analise-percurso.js && node scripts/build-percurso-path.js` |
| `public/data/juniors.json` · `juniors-tournaments*.json` · `tournament-catalog.json` · `hcp-listas-ligacoes.json` · `juniors-scout.json` · `juniors-links.json` · `egr/egr-cobertos.json` · `provas-fora-federados.json` | `node scripts/aggregator/index.js` |

São output de scripts: nenhum dos lados do conflito está certo e fundir à mão só
produz lixo. Resolução:

```bash
git checkout --theirs public/data/major-catalog.json public/data/juniors.json public/data/juniors-tournaments*.json public/data/tournament-catalog.json public/data/juniors-scout.json public/data/juniors-links.json
node scripts/build-major-catalog.js && node scripts/aggregator/index.js
git add public/data/major-catalog.json public/data/juniors*.json public/data/tournament-catalog.json && git commit
```

⚠ Deixar o conflito por resolver parte a app inteira: os marcadores `<<<<<<<`
tornam o JSON inválido e a `/major` fica sem torneios nenhuns.

## Armadilhas que continuam a morder

- **Manuel tem 4 variantes de nome e 2 contas USKids** — detectar com
  `isManuel()`/`isManuelByName()` (`src/constants/manuel.ts`, onde também estão
  os dois memberIDs, em `MANUEL_PLAYER_IDS`) e usar `autoRivals.filter(d => d.isM)`
  (não `find()`), juntando todas as entradas. Nunca reimplementar com
  `includes("medeiros")`. Quando o registo traz o federado, é ele que decide no
  `isManuel` — o pai (54907) também se chama «Manuel Medeiros».
- **O `players.json` da cache é o mesmo objecto do AppContext** — nunca lhe
  acrescentar entradas (fazer `{ ...players }` primeiro). O loader da /FPG e da
  /drive enchia-o com ~100 mil nomes de consulta e a /jogadores mostrava-os
  (corrigido a 02/11/2026).
- **USKids vs resto na `/uskids`:** a tab Resultados só lê `uskids-results.json`
  e os `uskids_torneios_completos(N).json`; Doral, WJGC, QDL, etc. só entram nos
  rivais. Este erro já voltou várias vezes.
- **FPGPage: a fonte de verdade é o URL** — o torneio aberto sai do `tkey`
  (`resolveFpgTkey` → CircuitShell); a sidebar navega. Nada de `selected`/efeitos
  URL↔estado. Ficheiros numerados/mensais lêem-se pelo `fpg-files-index.json`
  (gerado no build), nunca sondando até dar 404. → [paginas.md](docs/claude/paginas.md)
- **Marco Simone 2026 Boys 11:** o site mostra o score oficial com penalidade
  (R1 = 91), não o jogado (`applyResultOverrides` na `USKIDSPage`).
- **Dados USKids:** `lengths[]` são jardas (×0,9144); `strokes[]` tem sempre 18
  posições, com zeros nos buracos não jogados.
- **Sem par oficial fica SEM PAR** (22/10/2026): nunca inventar par por buraco
  (o 4×18 de LGS/NextCaddy/RFEGolf/golfdirecto/GJGL e o par «chato» do MAJOR
  saíram — `parOrNone`). Linha PAR vazia, sem cores/contagens por buraco nem
  «Par N»; o ±par do total só o da fonte ou do par total real. O
  `ScorecardLeaderboard` tira o nº de buracos de `holes`/dos cartões quando
  `par[]` vem vazio.
- Mais em [convencoes-e-armadilhas.md](docs/claude/convencoes-e-armadilhas.md).

## Tags do `players.json`

| Tag | Na interface | No scraper |
|---|---|---|
| (sem tag) | visível | actualizado |
| `PJA` | visível, prioridade máxima | actualizado |
| `no-priority` | visível (não-jovens saem no cleanup) | actualizado se estiver na lista |
| `hidden` | escondido da sidebar | removido pelo cleanup |
| `no-scrape` | visível | **não é actualizado** |
| `inscrito-nacional` | visível | prioridade máxima, nunca `no-scrape` |
| `simulador` | visível | actualizado; o prune nunca o corta (escolhidos para o `/simulador`) |

`hidden` = invisível e sai do `players.json`; `no-scrape` = visível mas congelado.
O `cleanup-players-json.js` aplica estas regras.

## Automação — o essencial

- Horários principais (UTC): `update-data` Dom/Seg 00:05 (WHS, PCC, SD) ·
  `update-classif` Dom/Seg 01:00 · `update-drive` Sex/Sáb/Dom 21:00 ·
  `update-fpg-admissions-draws` Sex/Sáb/Dom 20:00 · `uskids-field` diário 07:00 ·
  `daily-digest` diário 07:30 (resumo por email, via issue) · `build-juniors` e
  `build-major-catalog` em push.
- **Workflow que committa dados publica SEMPRE por `scripts/ci/push-generated.sh`**
  (nunca `git pull --rebase`): repõe o run por cima do main mais recente e
  REGENERA os agregados (`-f agregador|major|tracking|ffgolf|pairings|simulador`).
  Falha real fica vermelha depois do commit (exit 2 = nada de novo, não é erro).
- Tabela completa dos workflows, com scripts e secrets: [workflows.md](docs/claude/workflows.md).
