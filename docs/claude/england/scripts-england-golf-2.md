# England Golf (GolfGenius) — parte 2 de 2

> Parte de [england.md](../england.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — England Golf (GolfGenius) (continuação)

### Circuitos dos condados — GolfGenius (`scrape-gg-condados.js`, 03/11/2026)

Os circuitos de juniores dos condados (e o PING Junior Golf Tour, nacional) estão no GolfGenius, num **«customer directory»**: `https://www.golfgenius.com/leagues/{L}/v2_customer_directories/{D}/fetch_initial_data_for_directories` (Accept JSON + `X-Requested-With`) dá a lista de provas, cada uma com `startDate` e `resultsPath` (`/pages/{id}`). ⚠ Vem **20 a 20** (`&page=2`…); ⚠ a **época** escolhe-se com `page_id` quando o directório mostra outra por omissão (PING: 2027 por omissão, 2026 com `page_id=13087065347968736764`). O link de partida está no site do condado (`golfgenius.com/ggid/xxxx` → 302 para o directório).

- **Handicap de jogo:** cada escalão tem duas classificações, «… Gross - U14» e «… Net(t) - U14». **Gross − Net = handicap de jogo do dia** (negativo = plus). Não é o HI (depende do CR/slope e da percentagem), mas é o número real mais recente de quem não tem HI público. Vai para `hcpJogo` no resultado → pill «🎯 HCP de jogo 3 · Out/26 · …» na ficha do kids2. ⚠ Isto corrige o «HCP por jogador não exposto» acima: não está numa coluna, mas sai da diferença.
- **Cartões, tee, distâncias, CR e slope:** pelo motor do `scrape-golfgenius-node.js` (`scrapeEdition` + `applyTeeCards`). ⚠ Provas de uma volta: o cartão de tee vem **sem data** → o `applyTeeCards` aceita-o quando a divisão só tem uma volta (antes ficava «sem cartão de tee utilizável»). SI não publicado.
- ⚠ **Jardas vs metros:** o rótulo da linha («Yardage»/«Meters», e o `metricUnits` do directório) **não diz a unidade verdadeira** — a Faldo Madeira diz «Yardage» e os valores são os metros oficiais da FPG (Serras-Machico brancas 5594 m, CR 71/137). Cada circuito confirma-se contra o cartão público de um campo e leva `jardas: true` no scope (BB&O: Thorney Park 5829 = 5790–5816 jd; PING: Melton Mowbray 5586 = 5586 jd; Cheshire: Delamere Forest 6542 ≈ 6440–6588 jd). ⚠ **Por rever:** o `reidtrophy_2026.json` tem 6198 «m» no Porters Park, que são jardas (6365 jd nas brancas; 6198 m seriam 6778 jd) — o mesmo deve valer para outras provas GolfGenius inglesas/americanas já gravadas.
- **Fora:** classificações de 9 buracos (PING 6–12 anos) e por pontos (Stableford — Welsh Junior Tour até U14), jogos de equipa, eventos de pais/scramble. Sexo: o da classificação → o do nome da prova → `sexoPorProva` no scope (só o que o organizador diz; BB&O Futures = rapazes). Sem nada, fica sem sexo.
- **1.ª leitura (03/11/2026):** BB&O 11 provas (Futures Tour + campeonatos; o Development Tour fica fora — 9 buracos/pitch & putt), PING Junior Golf Tour 29 provas, Cheshire 4 → **903 fichas do kids2 com provas destes circuitos, 492 novas; 30 já cruzaram com o Manuel e têm todos HCP de jogo** (Emile Cuanalo 3, Joshua Hockenhull −2, Tommy Gorman 9 — os dois últimos estavam «sem HCP publicado» na Faldo Madeira). ⚠ Nomes comuns («Jake Smith») podem juntar homónimos — o matcher é por nome + país.
- **Ids:** o id de membro GolfGenius muda de prova para prova (não serve de chave) → cada miúdo junta-se pelo nome + país, como as outras fontes GolfGenius.
- **Scope:** `scripts/gg-condados-scope.json` (circuito → directórios, filtro/excluir, `prefixo`, `jardas`). **Saída:** `public/data/gg-condados/{circuito}_{data}_{evento}.json` (JobFile; uma prova já lida não se relê, `--reler` força) → fonte `ggcondados` do agregador. **Workflow:** `update-gg-condados.yml` (segunda 05:30 UTC).
- **Outros directórios encontrados (03/11/2026), ainda não ligados:** Wales Golf / PING Welsh Junior Tour (`leagues/4838193446009203077/v2_customer_directories/9073329627044276676`, Stableford até U14); Oxfordshire Ladies CGA (sem resultados); provas soltas sem directório — Hampshire Junior County Championships (league `12375962031075929995`), Sussex (`scgu-*.golfgenius.com`, SDT Plus em Stableford), Herts Boys U16, Midland Golf Union (Notts, Warwickshire, Worcestershire), Norfolk Boys 2027 (`udyy3e`), Leics & Rutland Ladies Junior Girls. Sem GolfGenius: Surrey, Kent, Essex, Glos, Somerset, Devon, Cornwall, Dorset, Wilts, Staffs, Shropshire, Leics, Lincs, Northants, Cambs, Lancs, Derbyshire (intelligentgolf); Herts Futures/iTour (PDF); Scottish Golf e Irish Kids Golf Tour (nada); Golf Ireland usa o «Golf Hub» (só JavaScript).

### Base pública de HCP da England Golf — não há (pesquisa de 03/11/2026)

- **MyEG / app England Golf:** procura-se qualquer jogador por **nome + clube** e vê-se o **HI actual** (o registo completo só do próprio clube ou de «Friends»). Exige conta: sócio de um clube inglês ou **iGolf** (~£47/ano, **só com morada em Inglaterra**). Não é base pública nem dá para ler em massa.
- **HowDidiDo, MasterScoreboard, listas de handicap dos clubes:** atrás do login de sócio. R&A e England Golf não publicam a lista de inscritos com HI (só o limite: Reid Trophy 8.0, Girls U16 Amateur 5.4, North of England U16 7.4).
- **O que há de público:** os opens dos clubes em intelligentgolf (HI actual de parte dos inscritos, acima), o Gross − Net dos circuitos GolfGenius (acima) e os **sites dos condados em intelligentgolf** (abaixo).

### Condados em intelligentgolf — resultados e HCP de jogo (`scrape-ig-condados.js`, 03/11/2026)

~22 associações de condado têm o site no mesmo sistema dos clubes (título «Competition List :: …»): Lancashire, Kent, Surrey, Sussex, Hampshire, Essex (`essexgolfunion.org`, `essexladiesgolf.org`), Devon, Dorset, Wiltshire, Cornwall, Bedfordshire, Derbyshire, Northants, Midland Golf Union, SWCGA, Cambridgeshire (`cagu.co.uk`), Gloucestershire, Leics & Rutland (`lrgu.co.uk`), Shropshire & Herefordshire (`shugc.com`), Somerset, Staffordshire, Warwickshire. A lista de endereços vem da página «County organisations» da England Golf (só abre no browser).

- **Resultados públicos:** `competition.php?compid=N` → posição, nome, **(handicap de jogo)**, clube, nett (`[Click for Gross]`), tee e campo no cabeçalho («White Tees, Leatherhead (95% handicap allowance)»); cartão em `viewround.php?roundid=N`; `roundmgmt.php?playerid=N` lista todas as provas do miúdo no condado, de vários anos, com gross e nett. **HI não:** a lista de inscritos só traz o clube e o gráfico «Handicap Index History» vem vazio.
- **Encontrar as provas:** `competition.php?showall=1` só mostra as próximas; as passadas encontram-se a recuar nos `compid` (sequenciais por site) lendo o `<title>` e a data.
- **Amostra:** Surrey (U12, U13–14, U15–16, U17–18 e Colts), Kent (Junior Championship, 60 jogadores; Summer Meeting) e Lancashire (U14 & U16): 12 provas, **298 juniores, 149 já no Kids 2, 5 já jogaram com o Manuel** (Ethan Kwan, Freddie White, Thomas Irwin, Harry Francis, Reuben Johnson). Muitas provas de Kent são Stableford (ficariam de fora).
- Sussex e Hampshire não devolvem a lista com `showall=1`; Isle of Man tem Cloudflare.

**Ligado ao kids2 no mesmo dia (pedido dela):**
- **Leitor:** `scripts/scrape-ig-condados.js` (páginas em `scripts/lib/ig-condados.js`, testes ao lado), condados em `scripts/ig-condados-scope.json` (`id`, `nome`, `base`, `prefixo`, `sementes` quando o site não mostra nenhum compid). Por condado: maior compid que o site mostra (próximas provas, página inicial, «latest results») + 40 → desce até passar 60 provas seguidas de antes de 1 de Janeiro do ano (`--desde`; só o ano corrente, como no intelligentgolf dos clubes). Vários condados ao mesmo tempo (`--paralelo`, 4), cada site com um pedido de cada vez (`--delay`, 250 ms). Uma prova que dá erro (Kent: HTTP 500) não pára o condado.
- **O que já se viu** fica em `data-archive/ig-condados-estado.json` (fora do deploy): provas de adultos, antigas, inexistentes, cobertas por outra e já gravadas não se voltam a pedir; as de juniores sem resultados sim.
- **Que provas:** `eProvaJuniorCondado` — boys/girls/junior/U1x, sem Stableford/pontos, pares (foursomes, greensomes), equipas, eliminatórias, inscrições («Sign Up»), adultos à mistura («Women & Girls»), Colts/Youth (vão até aos 21–25 anos), 9 buracos e pitch & putt (par < 56; o U12 de Surrey joga 18 buracos par 58 e fica).
- **Repetidas:** o site repete as mesmas voltas na prova-mãe e nas filhas (Kent «Junior Championship»: a geral e uma por tee; as de 36 buracos têm a R1 e a R2 como provas próprias) → `umaProvaPorVolta`: ficam as de várias voltas e depois as mais pequenas, cada volta numa só prova. Provas com o mesmo nome (sem «Round N») no mesmo dia juntam-se num torneio, uma divisão por escalão (e por tee quando o mesmo escalão joga de dois tees).
- **Por jogador:** gross, posição (WD/NR/DQ), clube, `hcpJogo` (o número entre parênteses; «−3» = plus 3 — gross 67, nett 70), playerid do site (`detailId` `{condado}-{playerid}`; nas de várias voltas sai das provas R1/R2), e o cartão de cada volta (`viewround.php`: pancadas, par, SI, «Yards» → metros, tee, data). CR e slope não se publicam.
- **Escalão:** sexo (Boys/Girls) + a MAIOR idade do nome («U13 & U14» → U14; «Under 16 & Under 14» → U16); a divisão do site (botão «Under 14 Championship») ganha. Sem sexo no nome, fica sem sexo.
- **Saída:** `public/data/ig-condados/{condado}_{data}_{compid}.json` (JobFile) → a MESMA fonte `ggcondados` do kids2 («Condados ENG»), que lê as duas pastas (`dirs` no `buildJobfileSource`). Série = o condado (`igc-surrey` / «Surrey»). **Workflow:** passo novo no `update-gg-condados.yml` (segunda 05:30 UTC).
- Sem compid de partida (não se lê): Cambridgeshire (`cagu.co.uk`). Fora: Hampshire (o site não mostra provas sem login; ⚠ a página inicial liga a provas de clubes — `compidDeTopo` só aceita ligações do próprio site). Sussex só tem provas antigas (juniores no GolfGenius).
- **1.ª leitura (03/11/2026):** 19 condados, **115 torneios, 3304 resultados, 2783 com handicap de jogo** (Northants 20, Surrey 18, Midland 9, Staffs 8, Lancashire e Somerset 7…). No kids2: **1904 fichas com estas provas, 1424 novas; 17 já jogaram com o Manuel** (Ethan Kwan 4 provas de Surrey, HCP de jogo 0; Harry-James Odell 6; Jake Servan-Smalley, Freddie White, Reuben Johnson…). ~10 mil pedidos, ~45 min com 6 condados ao mesmo tempo; as leituras semanais só abrem o que é novo.
- **Armadilhas encontradas na 1.ª leitura:** o `division=` vem a meio do endereço na vista Gross; a R1 e a R2 do mesmo dia podem ser provas separadas, e com divisões de nomes diferentes (Dorset U18: «Boys» e «U18 Boys») → as voltas juntam-se por jogador no torneio todo, e quem não fez todas fica «NR»; «Girls & Boys» é misto; nomes com espaços duplos e alcunhas («Ryan (Ryino) Salisbury», «(Jnr)») → `limparNome`; algumas provas dão HTTP 500 no próprio site (Kent, Lancashire) — saltam-se e ficam para a leitura seguinte.
- **Links das provas no kids2:** o rótulo sai do endereço («surreygolf.org — U14 ↗»; `collectLinks` do `jobfile.js` dizia sempre «GolfGenius», também nas provas GolfBox e golf.de).

### Limitações conhecidas — torneios que não passam

| Slug | Razão |
|---|---|
| `carris-trophy-2024`, `mcgregor-trophy-2023`, `english-girls-championship-2025` | "dropdown sem eventos" — England Golf arquivou e removeu os dados do GG |
| `english-girls-open-stroke-play-2023`, `junior-champion-club-2024`, `junior-champion-club-2025`, `england-u16-v-spain-u16-2025` | Iframe redirecciona para `campaigns/2261/run` (template homepage do England Golf), sem leaderboard real montada |
| `bronte-law-farnham-2026` | Idem — `campaigns/2263/run`. Tentados os DOIS ids (aterragem e "Results"). |
| `boys-county-finals-2025`, `boys-county-finals-2026` | **Match play entre condados** — o dropdown traz "Somerset vs Yorkshire", "Nottinghamshire vs Hampshire"… O `isStrokePlay` exclui match play **de propósito** (não há leaderboard individual para extrair). Não é falha do scraper nem da página. |
| `english-schools-team-2026`, `english-schools-scratch-team-2026` | Campeonatos por EQUIPAS (escolas) — "dropdown sem eventos" nos dois ids. |

Estes não são bugs do scraper. Confirmado via Chrome live: as páginas existem mas o iframe `tournament_results` nunca é carregado.

⚠ **Estas provas contam em `semDados`, NUNCA em `fail`** (2026-08-30) — e por isso
não fazem o cron ficar vermelho. Se contassem, o alarme tocava **todas as
semanas**, porque o catálogo tem provas permanentemente sem stroke play e porque
no início de cada época NENHUMA prova do ano tem ainda resultados. Um alarme que
toca sempre deixa de ser lido — que é, no fundo, como o England chegou a estar
três meses por scrapar. `fail` fica reservado a excepções (exit 1).

### Época de 2026 — o que ficou coberto

9 ficheiros / 8 provas (7 scrapadas a 2026-08-30, o Moor Allerton a 2026-09-07):

| Prova | Jogadores | Par |
|---|---|---|
| Carris Trophy (4 rondas) | 144 | 70 |
| Reid Trophy (3 rondas) | 144 | 70 |
| McGregor Trophy | 144 | 71 |
| English Girls' Open Stroke Play | 142 | 73 |
| English Girls' U16 & U14 (`_div1` + `_div2`) | 51 + 93 | 73 |
| Bronte Law — Royal Mid Surrey | 30 | 73 |
| Bronte Law — Edgbaston | 27 | 72 |
| Bronte Law — Moor Allerton | 34 | 73 |

Todas entram no canónico do kids2 (agregador: 30296 juniores · 20898 torneios,
9/9 sanity checks, Manuel×Dmitrii = 7 mantido).

### Bugs históricos resolvidos (2026-05-18)

Cadeia de 5 bugs que tornaram o output incrivelmente pobre durante várias iterações:
1. Iterator pegava 214 trs (sub-rows com link mas sem data-*) → fix com filtro `tr.aggregate-row, tr[data-aggregate-id]`
2. `eventPlayers.map()` em `scrapeOne` jogava fora memberIds/eventId/rank antes de chegar ao consolidate → fix mapeando explicitamente
3. `playerLatestRecord` no consolidate também não propagava → fix mapeando explicitamente
4. Refactor do dedup REVERTEU o fix #3 → re-aplicado (lição: editar funções monolíticas é frágil, validar sempre via output)
5. `transformToBjgtPerDivision` (que é onde o output JSON é montado) também ignorava os campos novos → fix mapeando + adicionando `divisions[]`, `meters[18]` top-level, `courses[]` multi-tee, e por ronda `teeColour`/`gender`/`parPlayed`/`metersPlayed`

Diagnóstico que desempatou: adicionar `[debug-lb-out]` no `scrapeOne` para imprimir `lb.players[0]` recém-saído de `fetchLeaderboard`, comparar com `[debug-consolidate]` impresso a partir do `playerLatestRecord`. Mostrou que os campos sumiam ENTRE os dois pontos (no `eventPlayers.map`).

**Página `/england`** — `src/pages/EnglandGolfPage.tsx`. Duplicação da BJGTPage com array `URLS` construído **dinamicamente** a partir do catálogo (não hardcoded). Carrega `england-golf-catalog.json` em runtime, tenta `england_{slug}.json` para cada entry, e auto-selecciona o torneio onde o Manuel jogou (ou o primeiro com dados). Sidebar agrupa por ano, tabs de escalão dentro do ano.

**Séries cobertas (Sub-10 a Sub-18, Boys + Girls, desde 2023):** Carris Trophy (U18 boys), McGregor Trophy (U16 boys), Reid Trophy (U14 boys), English U18 Amateur (mixed), English Girls' Open Stroke Play / Championship, English Girls' U16 & U14, Justin Rose Telegraph Junior, Bronte Law Junior Series (várias paragens), England U16 v Spain U16, Boys' County Finals, English Junior Champion Club.
