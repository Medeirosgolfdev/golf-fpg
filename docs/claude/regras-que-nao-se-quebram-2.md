# Regras que não se quebram (2 de 2)

> **Faz parte do `CLAUDE.md`** da raiz, que o importa com a linha `@docs/claude/regras-que-nao-se-quebram-2.md`: o Claude Code carrega este ficheiro sozinho em cada conversa, junto com o `CLAUDE.md`. É a secção «Regras que não se quebram», passada para aqui a 02/12/2026 (`9bf1e5d6`) para nenhum ficheiro passar de 30 KB (o Claude só lê ~48 KB de cada vez). Os caminhos são relativos à raiz do repositório, como no `CLAUDE.md`.

### Código e interface (continuação)
- Definições partilhadas vivem em `constants/`, `utils/` e `App.css`, nunca
  duplicadas por página. Filtrar e calcular nos loaders, não nos componentes.
  Sem código morto.
- **Lógica repetida vai SEMPRE para um módulo global** (Mariana, 10/11/2026:
  «se identificares módulos que possam ser globais em vez de repetidos em vários
  locais, muda-os SEMPRE para módulos/componentes globais»). Os que nasceram da
  revisão de erros de 10/11/2026 — usar, nunca reescrever:
  classificar/ordenar por total → `utils/classificacao.ts` (`temCartao`,
  `voltasComCartao`, `parsePos` — «T4» → 4, «CUT» → null —, `posicoesComEmpates`,
  `classificarPorTotal`: só quem tem TODAS as voltas e cartão; **o `pos` de uma prova
  da FPG só vale se for o lugar final → `posDaProvaBate`/`lugaresDosJogadores`**, e as
  abas da /FPG recebem as provas por `comLugarFinal` — 30/11/2026, as provas de várias
  voltas traziam o lugar da 1.ª volta; **nas outras fontes o lugar oficial manda
  sempre** (match play, categorias, Stableford — `editionPlaces`)); quem é o jogador
  (federado, senão nome; nunca fundir homónimos) → `utils/playerKey.ts`
  (`playerKey`, `isFedFpg`, `indexPlayers`) e `utils/chaveJogador.ts`; ligar um
  nome a um federado só com clube/idade a confirmar → `utils/federadoPorNome.ts`;
  o Manuel numa prova → `findManuelNaProva` (`constants/manuel.ts`; nunca o pai);
  sexo da prova pelo rótulo → `sexoDaProva` (`utils/tournamentSex.ts`); ±par só
  dos buracos jogados → `utils/parJogado.ts`; **contar eagles/birdies/pares/bogeys de um
  cartão, ou separá-lo por tipo de buraco (par 3–6) → `utils/analysisStats.ts`** (`distFromRound`,
  `distFromCards`, `parTypeStats`, `PAR_TYPES`; 11/11/2026 — havia dez sítios a contar à mão: a
  /drive contava como birdie cada buraco por jogar, o Resumo contava tudo como bogey sem par); buracos/cartão/±par de uma volta
  (9 vs 18, USKids) → `utils/voltasJogadas.ts`; ±par pelas voltas que o jogador
  jogou → `toParPlayed`/`toParByRounds` (`data/intlCommon.ts`); escolha de tee
  por tee + sexo (há pares M/F com o mesmo `teeId`) → `utils/teeChoice.ts`;
  contas com dias → `utils/dias.ts`; «Fev 2025» ordenável → `utils/mesAno.ts`;
  código de prova de fora (wjgc/doral/eowagr…) → `utils/extraTid.ts`; link da
  signupanytime → `utils/signupanytime.ts`; destaque do melhor valor →
  `utils/melhorValor.ts`; rank por z-score → `utils/zRank.ts`; clube que é um
  país → `utils/clubePais.ts`; selo do lugar → `ui/PosMedal.tsx`; separadores
  Stroke Play/Medal Net/Stableford Net → `ui/ModoClassifTabs.tsx`; cache de uma
  promessa que NÃO guarda a falha → `memoAsync` (`data/fetchCache.ts`); eclético
  de uma volta (a metade certa nas de 9) → `eclecticForRound`
  (`data/playerDataLoader.ts`); todos os resultados de um júnior do Kids 2
  (torneio + flight + a linha dele) → `resultadosDoJunior` (`pages/kids2/juniorCalc.ts`;
  o primeiro de um torneio → `getResultInTournament`; vitórias/pódios →
  `countWins`/`countTop3`) — nunca o ciclo triplo à mão; ordenar voltas de um
  jogador por coluna → `compareRoundBy` (`utils/roundSort.ts`); as 7 células comuns
  de uma linha de volta → `RoundNumericCells` (`ui/tableCells`); link de um torneio
  para a FPG → `ui/FpgTournLink.tsx`; contador «N de M» → `fmtDeTotal`
  (`utils/format`); ordem dos fixados → `comparePinned` (`constants/pinnedPlayers`);
  inscritos só com admitidos → `soAdmitidos` (`data/rfeg/inscritos.ts`); tipos do
  histórico USKids → `data/uskids/memberHistory.ts` (também as edições passadas de
  um torneio por escalão → `mhEdicoesDoEscalao`, e os mínimos `MIN_GROSS_18H`/`_9H`);
  tipos de resultados da /uskids → `ui/uskidsTypes.ts` (a página não os redeclara);
  **jardas ↔ metros → `utils/jardas.ts`** (`jardasParaMetros`, `jardasParaMetrosPorBuraco`,
  `metrosParaJardas`; nunca `× 0.9144` à mão); o cartão de uma volta do jogador →
  `ui/RoundScorecard.tsx`; lugar de uma fonte → sempre `parsePos` (nunca `parseInt`
  da posição: «T4» ficava de fora); jogador de uma prova dos Nacionais →
  `JogadorNacional` (`data/jovensAnaliseData.ts`).
  **Das páginas que não são de torneios (12/11/2026, «Substituir todos por componente global»):**
  soma de uma lista → `soma`, média → `meanArr` (`utils/mathUtils`; nada de `reduce((a, b) => a + b, 0)`
  nem de `x.length ? soma / x.length : null` à mão); número com sinal → `fmtSign` (diferenças),
  `fmtToPar` (±par, zero = «E») ou `fmtSignTipo` (menos tipográfico, «−1.2») — nunca
  `n > 0 ? "+" + n : n`; um `Date` em «AAAA-MM-DD» do dia local → `isoDeData` (`utils/dias`);
  nome que abre a ficha na mesma janela (federado FPG → /jogadores, senão Kids 2) →
  `ui/FichaLink.tsx`; pedir um ficheiro de dados fora de um componente → `cachedFetchJson`
  (`data/fetchCache`: 404 → null, erro com o endereço), nunca `fetch` + `r.ok` + `r.json()` à mão
  (ficam de fora, de propósito, as chamadas à API e os carregadores com regras próprias:
  `fpgPageLoader`, `playerDataLoader`, `datagolfClient`, `useLiveAdmissions`). No `App.css`, regras
  SEGUIDAS com o corpo igual escrevem-se como uma só (selectores separados por vírgula); regras
  iguais mas distantes NÃO se juntam (mudava a ordem da cascata).
  **Somas e arredondamentos (12/11/2026, «Sim, tudo»):** já não há `reduce` a somar em lado nenhum —
  `soma(xs)` para uma lista de números e `somaDe(xs, x => x.campo)` para somar (ou contar) um valor
  de cada elemento, os dois em `utils/mathUtils`; arredondar a uma casa → `round1` (definido no
  `whsCalc`, servido também pelo `mathUtils`); `iso` ± n meses → `addMonthsIso` (`utils/dias`, nunca
  `setMonth` + `toISOString`). Carregador que guarda a sua Promise → `memoAsync` (`data/fetchCache`),
  nunca `.catch(() => vazio)` dentro da Promise guardada (a falha ficava em cache como «vazio»).
  **Ficheiros do `src` que o Node carrega com `require`** (não podem ganhar imports): só `whsCalc`,
  `courseAliases`, `drivePoints`, `desistentes`, `kidsTid`, `juniorCalc`, `nivelPancadas`,
  `ffg/ffgJogador`, `federgolf/nomes` e `chaveCampo` (02/12/2026, trava `scripts/chave-campo-loader.test.js`) — a prova é `node -e "require('<ficheiro>')"`; os outros que os
  scripts citam são empacotados (esbuild) ou lidos como texto, e podem importar à vontade.

### Contas de handicap — um só sítio: `src/utils/whsCalc.ts`
- SD, Course/Playing Handicap, Net Double Bogey/AGS, Expected SD de 9 buracos,
  janela 20/8, extraordinários, caps e projecção do HI vivem **só** aí.
  `113 / slope` fora do whsCalc é erro.
- **SD de uma volta jogada:** o oficial da FPG (`roundScores[].sd`, gravado pelo
  `backfill-sd.js`); sem ele, o calculado com o HCP da inscrição (`hcpExact`).
  Tudo passa pelo `computeSD` (`src/data/fpgUtils.ts`). Nunca estimar sem
  CR/Slope. Não se descarrega WHS de ninguém só para ter o SD.
- **Toda a volta jogada tem SD** (Mariana, 02/11/2026: «TUDO TEM DE TER SD»).
  Numa prova de várias voltas o acumulado não tem SD — tem-no CADA volta:
  `computeRoundSDs` (fpgUtils). Nunca deixar uma coluna de SD vazia por a
  entrada ser o Resumo.
- Os scripts Node usam o **mesmo** ficheiro via `scripts/lib/whs.cjs` (o Node
  corre TypeScript). Por isso o `whsCalc.ts` só pode ter tipos e interfaces
  (nada de `enum`/`namespace`) e não importa outros ficheiros do `src`
  (`scripts/whs-loader.test.js` parte se isto falhar).
- **Nomes de campo: o mesmo esquema** — a tabela de aliases e a resolução por
  par vivem só em `src/utils/courseAliases.ts`; os scripts usam
  `scripts/lib/course-aliases.cjs` (e o pipeline `lib/course-aliases.js`), que o
  carregam. Mesmas restrições (`scripts/course-aliases-loader.test.js`).
- **Pontos do ranking Drive: o mesmo esquema** (11/11/2026) — as tabelas, os empates e o
  total vivem só em `src/constants/drivePoints.ts`; os scripts usam
  `scripts/lib/drive-points.cjs`, que o carrega (era um espelho escrito à mão). Mesmas
  restrições: sem imports, `enum` nem `namespace` (`scripts/drive-points-loader.test.js`).
- Detalhe e validação contra o oficial: [whs-pcc-sd.md](docs/claude/whs-pcc-sd.md)
  e [convencoes-e-armadilhas.md](docs/claude/convencoes-e-armadilhas.md).

### Dados e scrapers
- **Nunca gravar um ficheiro muito mais pequeno do que o que está em disco sem
  `--force`** — as fontes às vezes respondem 200 com lixo. Os scripts têm guardas
  anti-encolhimento; um script novo também tem de ter.
  Usar `writeJsonGuarded` (`scripts/lib/shrink-guard.js`): escrita atómica +
  guarda numa só chamada. Input/cache/scope **ilegível é erro**, nunca «vazio».
  Um construtor que percorre ficheiros de dados **não salta** o que não consegue ler
  (`if (!d) continue` depois de um `catch` mudo): junta os ilegíveis e acaba em erro sem
  gravar — ver `build-major-catalog.js` (11/11/2026). Scraper incremental: um pedido que
  FALHA não se grava como «não tem» (fica para a próxima corrida); o que a fonte ainda não
  tem grava-se com `checkedAt` e volta a pedir-se passado um prazo (`scrape-ffgolf-rms9*.js`).
- **Classificação FPG de várias voltas = a AGREGADA («A»)**, nunca a «D» da volta 1
  (essa dá o lugar da R1 — 30/11/2026: 219 de 266 provas dos `pull-torneios*` e 68 de
  86 dos `jovens_*` gravadas assim; reposto por `scripts/backfill-classif-agregada.js`).
  O corpo do pedido, a leitura do lugar e a regra «é o lugar final?» (`lugarEhFinal`)
  vivem em `scripts/lib/fpg-classif.js`. Se a agregada (ou a pergunta «há volta 2?»)
  falhar, a prova não se grava (fica para a próxima corrida). Há provas em que a
  própria FPG só classificou a R1 (007/11067): grava-se o que ela publica, com aviso,
  e a interface conta-as pelo total (`comLugarFinal`, `pages/fpg/fpgPastEditions.tsx`).
- **Exit codes dos scrapers:** `0` gravou · `2` nada de novo (não é erro, o
  workflow salta o commit) · `1` erro · `3` FPG em baixo. O step do workflow
  tem de aceitar o 2 (`node scripts/x.js || [ $? -eq 2 ]`), e um
  `process.exit(0)` final não pode apagar o `exitCode = 1` de uma guarda.
  No workflow, erro é TUDO o que não for 0 nem 2 — nunca só `= "1"` (um processo morto por
  memória ou sinal sai com 134/137 e passava por verde; corrigido em 16 workflows a 11/11/2026).
  Passo com vários scripts e `set +e`: usar o embrulho `node()` + `FAILED` do `update-egr.yml`
  e o passo final «Falhar se…» (o que correu bem publica-se, a falha fica vermelha).
- **A FPG reutiliza tcodes entre clubes e anos:** nunca casar só por tcode. Usar
  tcode + data + campo (PCC), fed + data da volta (SD), `ccode:tcode` no
  `--tcodes`. No PJA, `PJA_TCODES` só leva tcodes que não se repetem; os outros
  entram por nome.
- **Quem é o jogador e em que escalão jogou lê-se na PRÓPRIA prova** (Mariana,
  03/11/2026: «nos torneios há sempre o draw e os outros tabs… tens o número de
  federado dele»). Classificação, inscrições e draw (`fpg-admissions-draws*.json`:
  `fed`, `escalao`, `regiao` por inscrito) dizem o federado e o escalão. Sem número
  na classificação → o das inscrições/draw da MESMA prova (`fedDoJogador`,
  `scripts/aggregator/sources/fpg.js`). **Nunca** adivinhar por nome + clube noutras
  listas, nem dar a um federado a data de nascimento de um homónimo (roster GolfBox,
  outra fonte), nem juntar pessoas cujo federado ou escalão o contradiz. Num escalão
  Sub-N nunca entra alguém mais velho (regra já antiga do `pickBestFed`). Listas de
  inscritos sem números (`util/hcp-listas.js`): o número primeiro (licença da lista,
  federado da prova em `lista.prova`); só pelo nome, a ligação fica «por confirmar»
  e não escreve na ficha até algo a confirmar (único na federação, clube, handicap
  recente, idade) — e não se faz se a federação inteira tiver um homónimo.
- **Listas de inscritos copiadas à mão de PDF (`_manual` no `fpg-admissions-draws.json`):
  quem sai FICA, marcado** (Mariana, 30/11/2026: «reparo que os desinscritos deixaram de
  aparecer» — as listas novas do Castro Marim, Quinta do Lago e Morgado apagavam quem saía).
  Ao trocar uma lista pela de um PDF novo, quem estava e já não está entra com
  `status: "desistente"`, `pos: null` e `desinscritoEm` (o dia da lista nova) — a regra de
  `src/data/desistentes.ts`, a mesma do scraper. Antes de marcar, confirmar à mão: nome escrito
  de outra forma (apelido primeiro, acentos — «Teyssier Léon»/«Léon Teyssier»), mudança de
  escalão ou categoria da mesma prova (U21 ↔ U16), ou saída por regra da organização (ex.: HI
  acima do máximo dos Termos) — estes NÃO são desinscrições e não se marcam.
- **Gross ≥ 900 (998/999…) é "sem cartão"** — não pontua nem entra em médias,
  posições ou ±par. `grossTotal` pode vir como texto ("WD"). Nas fontes de fora
  e nos draws a regra é uma só: `isNoCardGross` (`src/data/intlCommon.ts`),
  aplicada no `buildFPGTournament` (também nas provas só com totais) e no `DrawTab`.
- **Datas `/Date(ms)/` da FPG são meia-noite de Lisboa** — converter com
  `lisbonCivilDay`/`lisbonCivilDayStr` (`lib/helpers.js`), nunca com `toISOString()`.
- **Cartões WHS de voltas internacionais NÃO são fonte oficial do campo:** quem os
  preenche na FPG é o clube do atleta, muitas vezes à pressa (tee ao calhas, metros
  a zero, SI 1..18 seguido). Metros/SI/tee/CR vêm do organizador (GolfGenius,
  GolfBox, FFG); os cartões dos clubes só como recurso, com consenso e marcados
  (`cardSource: "whs-clubes-pt"`). Nunca tirar SI nem nome de tee daí.
- **Voltas internacionais:** enriquecer sempre com `scripts/enrich-intl-round.js`,
  nunca à mão (o `melhorias.json` da raiz é CRLF e editado por splice).
- **EGR e WAGR são ADITIVOS, nunca subtractivos** (Mariana, 19/09): as duas fontes apagam o que tem mais de ~2 anos (pontos caducam, a ficha EGR só mostra a janela do ranking). Ao regravar eventos ou fichas usar `scripts/lib/merge-aditivo.js` (o que vem actualiza, o que só existia no ficheiro fica, marcado `_mantido`). As fichas EGR refrescam-se todas uma vez por mês (`update-egr.yml`) para nada chegar aos 2 anos sem estar guardado.
- **Escrever JSON com `writeJsonAtomic`** (`scripts/lib/atomic-write.js`) e usar a
  lib partilhada em scripts novos.
- **Tarefa ou script local que grava no repo → `scripts/lib/git-publicar.js`** (10/12/2026):
  `preparar` antes de mexer nos ficheiros e `publicarSoDestes` no fim (CLI para os `.ps1`). Nunca
  `git commit` no índice partilhado nem `pull --rebase --autostash` — no `C:\golf-fpg` trabalham
  outras conversas ao mesmo tempo: a tarefa USKids da consola levou as renomeações que outra tinha
  preparado (`9143872b87`) e o `main` publicado deixou de compilar. O commit faz-se num índice à
  parte por cima do `origin/main` e vai só ele; o main do PC só avança por fast-forward. Usam-no a
  tarefa USKids da consola e o `process-draw-inbox.js`. (Os workflows têm o seu: `push-generated.sh`.)
- **Jogadores seguidos:** o `players.json` é cortado pelo `prune-player-scope.js`
  (tectos de índice por escalão + tags fixas). Repor alguém:
  `prune-player-scope.js --restore <fed>`.

### FPG
- **Sessão pública primeiro, cookies como plano B** (`scripts/lib/fpg-session.js`;
  `FPG_AUTH_MODE` = `auto`|`cookies`|`publico`). As cookies duram ~9 h. Só as
  inscrições (`scrape-fpg-admissions-draws-node.js`) continuam a precisar delas.
- **HTTP 500 não prova que as cookies morreram** — a FPG às vezes está em baixo.
  O `fpg-liveness.js` distingue: exit 3 = FPG em baixo; exit 2 = indeterminado
  (confirmar no browser antes de refrescar).
- Entrar sempre pelo portão (`linkpage.aspx`, `1PreparePage.aspx`), nunca directo
  às páginas. `fetch` com `redirect:"follow"` perde a sessão — usar `Sessao.get`.
- `score_id` ≠ `id`; os parâmetros extra vão na query **e** no corpo; páginas de
  100 no máximo.
- **O PCC e o SD chegam depois do scrape** — o `update-data.yml` (Dom/Seg 00:05
  UTC) corre `backfill-pcc.js` e `backfill-sd.js`.
- Detalhe: [fpg-sessao-e-cookies.md](docs/claude/fpg-sessao-e-cookies.md) ·
  [fpg-apis.md](docs/claude/fpg-apis.md) · [fpg-pipeline.md](docs/claude/fpg-pipeline.md).

### Outras fontes
- **GolfGenius: sempre `fetch`** (`scrape-golfgenius-node.js`), nunca browser
  automatizado (dá 403). A única excepção é o directório do England Golf.
- **USKids:** procura só para a frente, um pedido de cada vez, e parar à primeira
  recusa. Não voltar a varreduras em massa — a USKids já nos bloqueou. → [uskids.md](docs/claude/uskids.md)
- **BJGT, WJGC, EOWAGR, FCG, JWGC (BlueGolf):** o site dá 403 aos pedidos
  automáticos desde 30/11/2026.
- **Live scoring da FPG:** só se lê navegando a página num browser e só existe
  durante a prova.
- **Ranking PJA:** as regras vivem só em `ranking-pja/pja-rules.mjs`, que é
  servido em cru ao browser — nada de notas internas nesse ficheiro. → [pja.md](docs/claude/pja.md)
- **kids2:** as fontes entram pelo agregador (`scripts/aggregator/`), nunca pelo
  `KIDSdataLoader`. Ao acrescentar uma fonte, seguir a checklist em
  [kids2-agregador.md](docs/claude/kids2-agregador.md); verificação: Manuel × Dmitrii = 7 confrontos.
- **RFEG — hándicap oficial e rankings juvenis dos espanhóis** (22/10/2026): a
  RFEG mudou de site em Set/2026 (WordPress) e os `.aspx` antigos redireccionam
  para a página inicial. `scrape-federados-es.js` (pesquisa de hándicap, só os
  ~1,1 mil juniores que interessam, um pedido de cada vez) e
  `scrape-rfeg-ranking.js` → agregador (`junior.rfegOficial`, `hr`/`rk` no
  Scout). Casar só por licença → 6 dígitos finais → nome + ano de nascimento,
  com as guardas de `scripts/lib/rfeg-oficial.js`. → [ffg-rfeg.md](docs/claude/ffg-rfeg.md)
- **Destaque PT nas fontes de fora e nos draws: sempre `isPtCountry`**
  (`utils/flagUtils.ts`: PT, PRT, POR, Portugal), nunca `country === "PT"`. A FFG, a
  USKids e Espanha (`rfegPlayerFlag`) somam a lista única de portugueses por nome
  (`isPT`/`isPTByName`, `utils/ptPlayers.ts`: portugueses com licença ou bandeira de
  outro país — Ricardo Castro Ferreira, Sabrina Crisóstomo…); acrescentar lá.
  Nas provas da /FPG com estrangeiros a regra vale em TODAS as fases (07/12/2026, «porque é
  que esta sem os portugueses destacados outra vez?!»): inscrições e draw →
  `marcarPortuguesesDeFora`; resultados oficiais da FPG (país no «clube»: POR, FRA) →
  `comPortuguesesDeFora` (os dois em `nacional2026Loader.ts`); resultados ao vivo → pelo país
  no `buildFPGTournament`.
- **MAJOR:** correr `node scripts/build-major-catalog.js` sempre que um ficheiro
  de dados MAJOR muda (o workflow fá-lo em push). → [major.md](docs/claude/major.md)

