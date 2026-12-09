# Convenções de código, armadilhas conhecidas, ficheiros-chave e testes — parte 4 de 4

> Parte de [convencoes-e-armadilhas.md](../convencoes-e-armadilhas.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Ficheiros-chave

| Ficheiro | Papel |
|----------|-------|
| `kids/FieldRivaisDashboard.tsx` | Dados e abas de análise dos Próximos torneios do Kids 2 (`useFieldRivaisData` + `FieldRivaisSection`: Por torneio/Scores/Scorecards anteriores/O Campo/Previsão). Desde 20/10/2026 a página `/kids2/next-t` é um CircuitShell (`kids2/nextCircuit.tsx`); a KIDSPage legacy foi removida 2026-08-06 |
| `KIDSdataLoader.ts` | Loader que consome os 3 ficheiros canónicos do agregador (juniors / juniors-tournaments / tournament-catalog), ~580 linhas; `buildAutoRivals` para o kids2 |
| `USKIDSPage.tsx` | Resultados USKids com links cruzados para Kids |
| `FPGPage.tsx` | Dados da federação portuguesa |
| `rivalData.ts` | Dados estáticos: pars/SI/metros de campos, FIELD_2025, FIELD_CARDS, TIER |
| `tokens.css` | Design tokens (fonte única de verdade para cores) |
| `colors.ts` | Espelho JS dos tokens |
| `App.css` | Todas as classes de componentes |
| `src/design-system.html` | Referência visual de todos os componentes |
| `extraCourses.ts` | Campos manuais (override do pipeline) |
| `players.json` | Base de dados de jogadores portugueses |
| `OverlayExport.tsx` | Exportação de imagens (cores hardcoded — excepção documentada) |
| `fetchCache.ts` | Cache global de fetches entre páginas |
| `teeGroups.ts` | Agrupamento por tee físico (`physicalTeeGroups`/`physicalTeeKey`/`sexesIn`) — partilhado Campos+Simulador (2026-06-13) |
| `TeeBars.tsx` | Barras de tees partilhadas (bolinha + distância + CR/Slope por sexo); modos display / selector-por-sexo / selector-de-grupo (2026-06-13) |
| `RoundSimulator.tsx` | Simulador "E se?" de impacto no HI (best-N/5.2a + Exceptional Score); usado em JogadoresPage e SimuladorPage (prop `storageKey`) |
| `scoreDisplay.ts` | Funções de formatação e coloração de scores |
| `mathUtils.ts` | Funções matemáticas (z-score, trend, slope, arrays) |
| `flagUtils.ts` | `FL` — mapeamento de países para emojis de bandeira |

## Testes

**Framework:** vitest (config em `vitest.config.ts`)

```bash
npm test              # correr todos os testes
npx vitest run        # one-shot
npx vitest            # watch mode
```

### Ficheiro de testes: `src/pages/__tests__/KIDSdataLoader.test.ts`

`normName` (7 testes — diacríticos, whitespace, case, strings vazias) e `co` (10 —
código ISO → nome, variantes UK=GB, null). Os 7 grupos do loader antigo em
`describe.skip` e os stubs `process*`/`mergeInto` saíram a 21/10/2026 — já não há
testes «skipped».

### Guardas automáticas (21/10/2026)

- **Testes da /drive com os dados reais** (22/10/2026): `src/data/drive/__tests__/*.realdata.ts` (+ `pages/drive/__tests__/driveRanking.realdata.ts`), todos importados por `driveRealData.test.ts` — um só processo; `realDataFetch.ts` põe o `fetch` a ler `public/data`. Em ficheiros separados (um processo cada, ~25 MB de JSON cada) davam timeouts a outros testes. Teste novo com dados reais → mais um `.realdata.ts` importado aí.

- `scripts/css-vars.test.js` — falha se o `src` usar um `var(--x)` sem definição
  (em `tokens.css`/`App.css` ou num style inline). Token novo vai para o
  `tokens.css`; nada de fallbacks com hex (`var(--x, #fff)`).
- `scripts/data-paths.test.js` — falha se o site pedir um `/data/…` fixo que não
  exista em `public/` (dá 404 em produção). Ficheiro que pode faltar: não o
  pedir, ou gerá-lo vazio (como o `ffgolf-lgpidf-index.json`). Os gerados no
  build (`fpg-files-index.json`) vão em `GERADOS_NO_BUILD`, com o gerador no
  `prebuild`. **Um teste que lê um gerado fora do git** (`lerDadoPublico` de um
  ficheiro do `.gitignore`, ex. `pja-provas-2027.json`) obriga a pôr o gerador no
  `pretest` e em `GERADOS_NO_PRETEST` — o teste falha se faltar. No PC o ficheiro
  está lá do `predev`, por isso o `npm test` local passa; a CI (testes ANTES do
  build) e qualquer cópia acabada de clonar não o têm (CI vermelha de 08/12 a
  09/12/2026).
- `src/data/__tests__/fpgFilesIndex.test.ts` — a /FPG só pede os pull-torneios
  do índice (zero 404); `src/pages/fpg/__tests__/fpgDeepLinks.test.ts` — os
  deep-links 007-11011 (Sub 14) e 059-10685 (Clubes) com os dados reais.
- `scripts/compact-deploy-json.test.js` — a compactação dos JSON no deploy
  (ver [deploy.md](../deploy.md)).

- **Bandeira só UMA vez no nome** (20/11/2026, ela: «estão a aparecer 2x a bandeira… já tivemos esse bug antes»): o `TournPName` desenha a bandeira (playersDB → ficha do Kids 2 → `country` por prop). Quem o usa NÃO põe outra bandeira por fora — passa-lhe o país por `country` (o «clube» que é só o país, USKids/intl, vai assim no `ScorecardLB` e no `MultiRoundLeaderboard`). Só os nomes que não são `TournPName` (ramo `noLink` da RFEG/LGS, `renderName` próprio) levam a bandeira de fora.

- **Caixa das tabelas largas (`.bjgt-chart-scroll`) sem folga artificial** (20/11/2026, ela: «a minha janela até não precisava desse scroll horizontal… é mal feito essa caixa dentro da página»): tinha `padding-right: 600px` (de Março, «majorfixes», sem razão escrita) — a caixa tinha SEMPRE scroll horizontal, mesmo com a tabela a caber. Agora a folga à direita é `var(--space-inner)`, igual à da esquerda: só há scroll quando a tabela não cabe mesmo. Não voltar a pôr folgas grandes para «dar espaço» — usam todas as tabelas de cartões, Resumo, PJA, análise.

- **Uma só barra de scroll vertical por página** (20/11/2026, ela: «com o rato mexe, com a barra não… parece que há uma barra por cima de outra»): `/uskids`, Próximos torneios do Kids 2 e `/torneios-recentes` punham no `.tourn-layout` `u-h-calc-100vh-52px` (altura = ecrã − 52 px), mas a barra de navegação tem 56 px → o `.content` ficava com 4 px de scroll próprio e a barra dele ficava por cima da do `.course-detail` (o rato agarrava a errada). O `.tourn-layout` já é `height: 100%` do `.content` — nunca lhe dar alturas fixas em `vh`. A classe saiu do `App.css`.

- **Scout (`ui/circuit/Scout.tsx`) mais limpo** (20/11/2026, ela: «quero que melhores o aspecto disto… está feio que dói»; «feio e confuso»): a Previsão é UMA coluna («vs Manuel», pancadas por volta; a fonte e o nível vão para o tooltip — a «±par previsto» repetia o mesmo número); Confrontos em pílula «vitórias do Manuel–dele» + pancadas por volta (a frase e a última prova no tooltip); colunas da página (`colsAntes`/`colsDepois`: WHS, «Nesta prova (±par e SD)», Previsão WHS) sem dados em ninguém não aparecem (`comDados`); a ficha aberta em blocos à largura toda (`.scout-det` / `.scout-det-card`; o resumo numa linha, «Últimos torneios» e «Com o Manuel» lado a lado, tabelas `.dtable` dentro de `.u-ox-auto`).
  Letra: tudo dentro da tabela do Scout a 12 px (`--fs-12`), cabeçalhos incluídos; só o clube por baixo do nome a 11 px — as pílulas (lugar, nível, World, confrontos) traziam 10–11 px e os números 13.
  **Confrontos VOLTA A VOLTA** (20/11/2026, ela: «queria que os confrontos contra o Manuel fossem por ronda porque ele tanto faz uma boa como uma má»): cada entrada `m` do `juniors-scout.json` ganhou `[7]` voltas ganhas por ele e `[8]` pelo Manuel (`voltasEmComum` no `scripts/aggregator/util/scout.js`; a /FPG faz o mesmo em `buildFpgManuelH2H`, que agora também grava as voltas e os buracos). No Scout: pílula «Manuel 5–4» (voltas) na tabela, «Manuel 5–4 Christian · 9 voltas» na ficha (`voltasGanhas`/`fraseVoltas`, `scoutModel.ts`) e a contagem de cada prova; o resultado por provas fica ao lado («em provas: Manuel 2–2»). Cada entrada guarda também `[9]` as pancadas dos dois em cada volta (`[volta, dele, Manuel]`) e a ficha mostra UMA LINHA POR VOLTA (ela: «eu gostava mesmo de ver realmente cada volta e não o agregado do torneio»), com a prova, a data e os lugares finais a ocupar as linhas das voltas dela; prova sem as voltas guardadas diz «sem as pancadas de cada volta» (nunca «total»). As caixas da ficha têm `min-width: min(100%, max-content)` e não esticam (`flex: 0 1 auto`) — nunca scroll lá dentro; se não cabem lado a lado, descem.
- **Scout: só o que é relevante, a prova de hoje à parte** (20/11/2026, ela: «vejo muita coisa vazia»; «dedica-te a fundo… o que podíamos ter realmente de relevante. Talvez um badge como o do World quando já jogou no mesmo torneio que o Manuel»):
  - **A prova de hoje sai do passado** — `datasProva` (início da prova + 4 dias) tira dos confrontos (`m`) e dos últimos torneios (`u`) as entradas desses dias: a R1 de hoje contava como «já jogaram com o Manuel» (20 de 20) e era a 1.ª caixinha dos últimos torneios.
  - **Bloco «Agora»** (`colsAgora`, montado no `ScoutProva` por `agoraDaProva`): lugar depois das voltas fechadas (o oficial da fonte quando a maioria o traz; senão `classificarPorTotal`; a volta a meio — `_openRound` ou < 80 % dos cartões — não conta), cada volta (±par e pancadas), o total e as pancadas contra o Manuel nesta prova. Com a prova acabada chama-se «Resultado». Cartão «Manuel agora» (`kpiAgora`): lugar, ±par e distância ao 1.º.
  - **Saída da próxima volta** (`proximaSaida`): o draw da volta mais adiantada que ainda não acabou, com a pílula «com o Manuel» para quem vai no grupo dele; sem volta por jogar, a coluna sai. O Tee só aparece quando não é igual para todos.
  - **Badges das provas em comum com o Manuel** na coluna Confrontos (como o do World): `nomeCurtoProva` («DM WJGC '26 · 14.º»), verde se o Manuel ficou à frente, vermelho se ficou atrás; as 2 mais recentes e «+N» (lista no tooltip). Os badges descem de linha quando falta espaço — sem scroll a 1600 px.
  - **Saíram**: os cartões «5 a vigiar» (repetiam a tabela), o pontinho de ameaça (sem legenda), a coluna Escalão quando é a mesma para todos (no lugar dela, uma coluna «Nasc.» simples, só se os anos conhecidos diferem e há em um terço do field — ela: «o 2014 ao lado do nome não faz sentido… quanto muito uma coluna»; nada de selo do ano junto ao nome), «Vezes»/«Melhor» com uma só edição anterior (repetiam o ano), «Nesta prova (±par e SD)» com menos de 2 edições. Colunas opcionais da página (WHS, Previsão WHS) e «Próximos» só com um terço do field com dados (`coberturaMinima`); o resto fica no detalhe.
  - **HCP numa coluna só**: o índice WHS de hoje da página (`hcpDe`) ou o do Kids 2 (Espanha, França…) — a fonte no tooltip. Acabou o `semHcp`.
- **Forma WHS: melhor volta e melhor SD do último ano** (20/11/2026, ela: «a melhor volta dele é 5»): o `enrich-players.js` contava as voltas sem cartão (gross 0 de um WD) e dava «melhor volta de sempre 0» ao Ziyang Guo; agora só gross > 0 e < 900, e grava também `bestSD12m` (melhor Differential dos 12 meses). O Scout diz «melhor do ano» no Differential e «melhor volta do ano N pancadas» (era «de sempre», mas a conta sempre foi de 12 meses).
- **Draw com as voltas anteriores** (20/11/2026, ela: «o de amanhã devia mostrar o do dia anterior e depois de haver o do dia»; «em circuit shell para mostrar em todas as páginas»): o `DrawTab` aceita `prevResults` (para cada volta anterior as MESMAS colunas «± / R1» que o ±/Tot da volta do dia — `lb-topar`/`lb-gross`, nunca um formato novo («está feio e diferente das outras»); com voltas anteriores o «Tot» da volta do dia passa a «R2» (`grossLabel` do ScorecardLeaderboard); só aparecem as que têm resultados). O `TournamentDetail` dá-lhos SEMPRE, tirados do próprio torneio (`buildDrawResults` volta a volta) — no Draw da FPG e em todos os draws do CircuitShell (`roundDrawNode`); uma página só os passa se tiver melhores (`RoundDrawData.prevResults`).
