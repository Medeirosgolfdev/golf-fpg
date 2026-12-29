# Convenções de código, armadilhas conhecidas, ficheiros-chave e testes — parte 2 de 4

> Parte de [convencoes-e-armadilhas.md](../convencoes-e-armadilhas.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Convenções de código (continuação)

### Tags no `players.json` e o que fazem

| Tag | Efeito na UI (JogadoresPage) | Efeito no scraper |
|---|---|---|
| (sem tag) | Visível na sidebar, prioridade normal | Scraped na automação |
| `PJA` | Visível, prioridade máxima | Scraped |
| `no-priority` | Visível (não-jovens são removidos pelo cleanup) | Scraped se estiver na lista |
| `hidden` | **Escondido da sidebar** (filtro em JogadoresPage) | Removido pelo cleanup |
| `no-scrape` | Visível normalmente | **Scraper salta** (não actualizado) |
| `inscrito-nacional` | Marcador, visível | Prioridade máxima, nunca no-scrape |
| `simulador` | Visível | Scraped; o `prune-player-scope.js` nunca o corta — família e amigos escolhidos para o selector do `/simulador` (lista em `src/constants/simuladorPlayers.ts`, 2026-09-15) |

**Regra de ouro:** `hidden` vs `no-scrape` distinguem-se por visibilidade.
- `hidden` = invisível na UI + removido do players.json via cleanup
- `no-scrape` = visível na UI, mas congelado (dados não actualizados)

`cleanup-players-json.js` aplica estas regras automaticamente.

### Princípios de arquitectura

- ⛔ **Contas de handicap — um só sítio: `src/utils/whsCalc.ts`** (decisão
  2026-09-15: "vários sítios a calcular dão informações diferentes"). SD, Course/
  Playing Handicap (com `is9`), pancadas por buraco, Net Double Bogey/AGS,
  Expected SD de 9 buracos, janela 20/8, extraordinários, caps e projecção do HI.
  Nenhuma página reescreve estas fórmulas — `113 / slope` fora do whsCalc é erro.
  - ⛔ **SD de uma volta JOGADA (decisão 2026-09-15):** (1) o **oficial da FPG**
    — o `sgd` do WHS de cada jogador, gravado em cada volta dos ficheiros de
    torneios (`roundScores[].sd`, ou `sd` no jogador flat) pelo
    `scripts/backfill-sd.js` (ver "SD oficial nas voltas dos torneios"); (2) sem
    ele, o **calculado** pelo `roundDifferential` com o **HCP da inscrição**
    (`hcpExact`), em 18 e em 9 buracos. Tudo passa pelo `computeSD` (fpgUtils).
    Porquê esta ordem: em 18 buracos o cálculo bate com o oficial em 99,4% (o HCP
    só entra no NDB); em 9 buracos só em 85–91% (o Expected SD depende do HI
    exacto do dia) — daí o oficial ir buscar-se só aos juniores. Nunca se
    **estima** sem CR/Slope (as voltas de treino deixaram de ter o SD "CR = par");
    espanhóis (RFEG/mitarjeta) e os scorecards históricos USKids do kids2
    (`HistoricScorecardsTab`) não mostram SD — não há HCP de inscrição. O
    `drive-sd-lookup` (nunca existiu em disco) e os símbolos "~"/"≈" do `SDPill`
    saíram.
  - **Métodos validados** contra o `sgd` oficial (3253 voltas, 2026-09-15):
    18 buracos `(113/Slope)×(AGS−CR−PCC)` → **99,4%**; 9 buracos **desde 2024**
    `(113/Slope)×(AGS−CR−½PCC) + (0,52×HI+1,2)` → 91% (85% com o HI do torneio);
    9 buracos **antes de 2024** (net par + 1 nos 9 não jogados, SD sobre 18) → 77%.
    ⚠ O Expected SD é a FÓRMULA com as décimas do HI — a tabela por HI inteiro só
    batia em 63%. ⚠ O NDB de 9 buracos usa o Course Handicap de 9 (metade do HI).
    ⚠ O PCC em 9 buracos conta metade. ⚠ AGS só com o cartão completo.
  - Antes da consolidação havia a fórmula em 7+ sítios, com diferenças: a
    DrivePage ignorava o PCC, os overlays não somavam o Expected SD, o simulador
    arredondava à sua maneira e a previsão dava no máximo 1 pancada por buraco.
  - **Os scripts Node usam o MESMO ficheiro, não uma cópia**: `require("./lib/whs.cjs")`
    (`scripts/lib/whs.cjs`) carrega o `src/utils/whsCalc.ts` — o Node ≥ 22.18 corre
    TypeScript directamente, e **todos os workflows passaram a Node 24**
    (2026-09-15; o Node 20 já não tinha suporte). ⚠ Por isso o whsCalc.ts só pode
    ter sintaxe que o Node sabe apagar (tipos e interfaces — nada de `enum` nem
    `namespace`) e não pode importar outros ficheiros do `src`.
    `scripts/whs-loader.test.js` corre um Node a sério e parte se isto deixar de
    funcionar. Usam-no: `lib/process-data.js` (HI derivado com `indexFromWindow`;
    Low HI = mínimo dos 365 dias antes da última volta), `enrich-players.js`
    ("SD Best 8/20" = média das voltas que contam — a ±0,1 da média oficial em 90
    de 184 jogadores, eram 84).
  - **Nomes de campo: o mesmo esquema** (2026-10-20). `src/utils/courseAliases.ts`
    é a única tabela de aliases e de resolução por par (Aroeira II, Santo da
    Serra, Ribagolfe, Vila Sol/Pinheiros Altos/Castro Marim); o
    `scripts/lib/course-aliases.cjs` e o `lib/course-aliases.js` (pipeline)
    carregam-no. Eram 3 cópias à mão e já divergiam (Tróia, Porto Santo, Santo
    Estevão e Oceânico Faldo só nos scripts). Mesmas restrições do whsCalc.ts;
    `scripts/course-aliases-loader.test.js` compara Node real × site.
  - **Ranking Sub-12 = o SD REAL de cada miúdo** (decisão 2026-09-15): o
    `roundScores[].sd` oficial das voltas ou, sem ele, o calculado com o HCP da
    inscrição.
    Antes era um differential "de campo" sem handicap (9 buracos × 2); a Mariana
    preferiu o SD que cada um obteve de facto. O `--cap-over-par` saiu. O
    `build-analise-percurso.js` usa a mediana dos SD oficiais em competição
    (`scripts/lib/percurso-juniores.js`) — não é conta de handicap e fica lá.
- **Máxima globalização** — definições partilhadas (constantes, formatação, CSS) devem viver em módulos globais (`constants/`, `utils/`, `App.css`), nunca duplicadas por página. Se duas páginas usam o mesmo valor, extrair para um módulo partilhado.
- **Escalões são definidos por torneio** — cada organizador define os age groups conforme o número de inscritos (9-10, 10-11, etc.). Não existe uma lista global de escalões. Filtros de UI como `ESCALOES_DESTAQUE_USKIDS` são específicos da página onde são usados. O que existe (22/10/2026) é a tabela única de SINÓNIMOS — `src/data/model/escalao.ts` (`escalaoCanon`/`escaloesCanon`): «Sub 10» = «Sub-10» = «U10» = «S10» = «Benjamín» = «10 and Under»… (ver «Modelo comum», abaixo).
- **Cores de tees são da FPG** — `teeColors.ts` define cores específicas das marcações de tees (Vermelhas, Amarelas, etc.) conforme a federação. Não alterar nem "corrigir" esses hex — são intencionais.
- **Data layer sobre display layer** — filtragem, normalização e cálculos pertencem ao loader/data layer, não aos componentes de display.
- **Validação de scores** — `tp` (to-par) só se calcula quando todas as rondas têm scorecard hole-by-hole completo. Em torneios de 9 buracos, validar `grossStrokes >= holes`.
- **Consistência de deduplicação** — hero cards e tabelas de detalhe devem usar a mesma fonte de dados deduplicada (e.g. `confrontosH2H`).
- **Sem dead code** — nenhum código comentado, funções mortas ou variáveis não usadas nos outputs.
- **Reescrita completa vs patches** — quando a implementação diverge do design acordado, preferir reescrita limpa de raiz.
- **Cache de fetches** — `src/data/fetchCache.ts` exporta `cachedFetchJson()` (cache global entre páginas para URLs sem query string) e `invalidateCache()`. Guarda a Promise do objecto JÁ convertido — todos recebem o mesmo objecto, tratá-lo como só de leitura; uma falha (rede, HTTP ≥ 500, JSON inválido) sai da cache e a chamada seguinte tenta outra vez; um 404 fica como `null` (21/10/2026).
- **Campos sob pedido** — `src/data/courses.ts` (`loadCourses`: fusão FPG + away + melhorias + manuais, uma vez por sessão) e `src/context/CoursesContext.tsx` (`<CoursesGate withPlayers?>` + `useCourses()`). Só a /campos pede o `course-players.json`. O `AppContext` tem só `players`, `melhorias`, `playerCount` e `calUnlocked`; os totais de campos/tees da NavBar vêm do `master-courses.json` em segundo plano (21/10/2026).

### Modelo comum (`src/data/model/`)

Fase 0 do plano «reescrita por tipo de torneio» (22/10/2026, sessão `9bd8db8a`;
plano em `_CLAUDE_HISTORICO/auditoria/2026-10-22_plano-reescrita-por-tipo-de-torneio.md`).
Só código de dados (sem React), para os loaders servirem a todas as páginas (Drive,
rankings, inscrições, Kids 2, equipas) e aos scripts.

| Ficheiro | O quê |
|---|---|
| `types.ts` | `TournamentFormat` (`stroke`, `totals`, `matchplay-ind`, `matchplay-team`, `stroke-team`), `TournamentStatus` (`future`, `live`, `finished`), `CutInfo` (`afterRound`, `line`, `out`), `ParOrigin` (`oficial`, `total-only`, `none`), `PlayerIdentity`, `RoundDrawData`, `TotalsNotice`, `TotalsExtraCol`. Campos opcionais no `Tournament` e no `CircuitDivision` (`TournamentModel`) e `identity` no `Player`. |
| `tournament.ts` | `tournamentStatus/Format/Holes/Cut/ParOrigin/HasResults`, `tournamentModel`, `withTournamentModel`. Dizem o MESMO que as inferências antigas (testes com dados reais): estado = `_openRound` / resultados do `jovensCandidates`; cut = `_cutAfterRound` do `expandMultiRound` (memorizado por torneio — custava ~50 ms a cada reconstrução da /FPG); buracos = regra do `ScorecardLB`. |
| `division.ts` | `divisionModel`/`withDivisionModel` (results › totals › match play › só inscrições). Aplicado em todas as divisões: /FPG (todas as vistas), /drive, /uskids e Kids 2, /major, /ffg, /rfeg, GJGL, /egr, /wagr. O que o conversor já disse não é substituído. |
| `identity.ts` | `playerIdentity`/`enrichPlayerIdentity`, `sexOf`, `countryIsoOf` (nome/ISO-2/ISO-3/COI → ISO-2), `dobIso`. Preenchido no `buildFPGTournament` (todas as fontes de fora) e nos USKids. Ano ESTIMADO não entra; «Mixed» não dá sexo. |
| `escalao.ts` | Tabela única: Sub N (Sub/S/U/Under N, «N & Under», «N&U», «NU», «N/Under», «N and Under», com ou sem sexo), nomes ES/FR (os ambíguos — Benjamin, Junior, Juvenil, Cadet — só com a fonte `ffg`/`es`; acento espanhol «í» conta como `es`), idades/intervalos («Boys 10» → «10 anos», «13 & 14» → «13-14 anos»), adultos (Absoluto/«All Ages», Seniores, Mid-Amateur, Adultos), dois escalões («U18 & U16»). O desconhecido fica como veio. `escalaoFilterOptions` dá as opções que o filtro teria. |

- ⚠ **Ainda nada disto se vê no ecrã.** As páginas continuam a ler `_openRound`,
  `hasResults`, `_cut`, `_sex`, `country`, `escalao`… — os campos novos estão ao lado.
  Ligar o filtro «Escalão» do CircuitShell à tabela muda o ecrã: é decisão da
  Mariana (contagens antes/depois no relatório da fase 0).
- **Desenho escolhido pelos dados** (`ui/circuit/divisionPieces.tsx`):
  `roundDrawNode` (draw de uma volta → `DrawTab`; um `render` da página ganha) e
  `totalsDivisionView` (`totals` → prova `format: "totals"` do TournamentDetail). Usados
  pelo CircuitShell e pelo TournamentDetail (o adaptador IntlTournView foi apagado a 11/11/2026). Já são dados: draws
  GolfGenius e LGPIDF (/ffg) e USKids; totais EGR, WAGR, GJGL e LGPIDF. Ainda JSX:
  `renderFull` (FPG, Drive, MAJOR, USKids — o TournamentDetail com props da página; a sair
  desde 11/11/2026, substituído por `detail` em dados — /torneios-recentes já migrou),
  draws de Espanha (`DrawSaidaView`, com `playersDB` e estados vazios próprios),
  totais/destaques do NextCaddy, mapa do campo da LGPIDF e a Escócia.
- Divisão nova: entregar dados (`results`, `totals`, `roundDraws[].draw`,
  `admissions`, `matchplay`) e passar por `withDivisionModel`; JSX só quando não
  há peça partilhada.

### Dados

- **`players-nationality.json`: datas de nascimento com um dia a menos** em ~9 mil federados (meia-noite de Lisboa lida como UTC). O `loadFpgPlayersDB` (`src/data/fpgPlayersDB.ts`) usa a do `federados.json` (via `federados-lite.json`) quando existe (22/10/2026). Quem ler o `info[].dob` desse ficheiro noutro sítio (TitulosPage, JovensAnaliseView) tem o mesmo problema.
- **Layer de campos:** `extraCourses.ts` (manual) sobrepõe `away-courses.json` (pipeline). `_players` do pipeline é reaplicado por cima. CourseKeys devem coincidir com aliases do pipeline.
- **`players.json`:** carregado em paralelo, cross-referenciado por nome normalizado para enriquecer rivais com `fpgClub` e `dob`.
- Ficheiros "torneios completos" curados manualmente têm precedência sobre output do pipeline.
- Jogadores sem nome nos ficheiros de histórico são mantidos (potencial matching futuro).
- Filtros multi-select (circuitos, escalões) usam `Set`.
- **`rivalData.ts`**: dados estáticos de campos (par/SI/metros para Villa Padierna, Alferini, La Forêt, Venice, Marco Simone, Doral GP/SF), FIELD_2025 (WJGC stats), FIELD_CARDS (scorecards top players), TIER cores.

### Scripts — escrita de JSON, guardas e exit codes (auditoria 2026-10-20)

- **Escrita sempre atómica com fsync.** `scripts/lib/atomic-write.js` →
  `lib/atomic-write.js` (chunks + `fsync` + verificação de tamanho + rename +
  fsync da pasta). `writeJsonAtomic(path, data, { spaces })` para objectos,
  `writeAtomic(path, string)` para texto já serializado. O tmp+rename sem fsync
  (que havia no `pipeline.js`, no rich-players, no update-cgss…) **não chega** —
  foi assim que o `players.json` e o `drive-data-2026-06.json` ficaram truncados.
  Os ~45 scripts chamados pelos workflows passaram todos para aqui (codemod).
- **Guarda anti-encolhimento: `writeJsonGuarded`** (`scripts/lib/shrink-guard.js`)
  — grava atómico, excepto se o novo perder mais de `maxDrop` face ao disco
  (`count: (d) => …` para contar jogadores/torneios; sem `count` compara bytes).
  Ficheiro anterior ausente/ilegível → grava. `--force` (ou `force: true`) passa.
  Com `failOnRefuse: true` (builders) sai com 1 e escreve `::error::` no log do
  GitHub. Já a usam: os builders de França/Espanha/FFG/EGR/GJGL, `federados.json`,
  catálogos England/FFG, scopes NextCaddy/RFEGolf, `players.json` (pipeline, 10%),
  NextCaddy/RFEGolf/FFG/LGS por torneio.
- **Input corrupto = erro, nunca reparação silenciosa.** O agregador cortava NUL
  bytes e «fechava» JSONs truncados; hoje `readJsonSafe` lança `CorruptInputError`
  (exit 1). O mesmo para caches/scopes ilegíveis que antes eram tratados como
  vazios e depois regravados só com a corrida actual (rich-players flight-cache,
  `uskids-draws.json`, scope RFEGolf no `--merge`).
- **Exit codes:** `0` gravou · `2` nada de novo · `1` erro · `3` FPG em baixo.
  Um `process.exit(0)` no fim do script **apaga** o `process.exitCode = 1` que a
  guarda pôs — usar `process.exit(process.exitCode || …)` ou deixar acabar
  sozinho. Quem passa a devolver 2 tem de ter, no workflow,
  `node scripts/x.js || [ $? -eq 2 ]` (o bash dos Actions corre com `-e`).
  Excepções antigas e documentadas: as guardas do `fetch-uskids-field`,
  `build-course-players`, `build-recent-tournaments` e `discover-fcg-scope`
  recusam com 2 (o ficheiro anterior fica); o `verify-drive-rankings` usa 1 para
  «divergências».

### Normalização

- "Russian Federation"/"Russia" e "US"/"United States" devem ser deduplicados nos dropdowns.
- Emojis: verificar Unicode cuidadosamente (erros recorrentes).
- Nomes em ALL CAPS: usar `displayName()` (detecta >45% maiúsculas → Title Case).
- `normName()`: trim + lowercase + normalizar espaços + remover diacríticos (NFD).
- Mapeamento de país: `CC` dict no KIDSdataLoader converte códigos curtos ("PT") para nomes extensos ("Portugal"). Suporta ~80 países incluindo variantes (UK→United Kingdom, PHL→Philippines).

### Classificação de jogadores

- Pills de tipo (Elite, Top Contender, etc.) aplicam-se apenas a rivais dentro de ±2 escalões de Manuel.
- Filtro de idade (histórico): o `processMemberHistory` do loader antigo filtrava Boys 9-13; saiu — a identidade e os filtros vêm do agregador canónico.
- `MANUEL_BIRTH_YEAR = 2014` — usado para calcular o escalão do Manuel em cada torneio histórico.

---

