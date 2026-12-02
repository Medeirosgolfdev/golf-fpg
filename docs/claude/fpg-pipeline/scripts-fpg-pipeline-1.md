# FPG — scripts do pipeline (resultados, Drive, inscrições, draws, federados, torneios recentes) — parte 1 de 3

> Parte de [fpg-pipeline.md](../fpg-pipeline.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — FPG Pipeline

Dois modos: **Browser Console** (colar no F12 num site específico) e **Node.js Terminal** (correr em `C:\golf-fpg\scripts\`).

> **⚠ Reorganização 2026-06-23 — localização dos scripts da raiz.** Na raiz fica
> o `pipeline.js` (o `scripts/fpg-scrape-node.js` invoca-o via `node pipeline.js
> --skip-import`) e os utilitários `pg-*.js`. Os restantes scripts que estavam
> soltos na raiz foram movidos:
> - **Activos** (sem substituto Node-puro) → `scripts/`: `find-tcodes.js`, `uskids_scrape_courses - PERFEITO COM DISTANCIAS.js`.
> - **Legados** (browser-console / Playwright / servidor-local, todos substituídos pelos `*-node.js` da era 2026-04) → `scripts/_archive/browser-console/`: `scraper-headless.js`, `update-jogadores.js`, `update-torneios.js`, `fpg-download-whs-only.js`, `scrape-consola-inscritos-campeonato-nacional.js`, `pull-torneios.js`, `scrape-drive-aquapor-v7.js`.
>
> **Os "Fluxos" abaixo (browser console + login.js + pipeline.js manual) são LEGADOS.** O fluxo de produção actual é 100% Node-puro via GitHub Actions (ver "GitHub Actions — estado" e os scripts `fpg-scrape-node.js` / `scrape-drive-node.js` / `scrape-classif-node.js`). Mantidos como referência / fallback manual.

### Fluxo: Atualizar jogadores FPG (LEGADO — usar `fpg-scrape-node.js` + Actions)

1. `node scripts/login.js` → `session.json` (abre browser para login manual em `area.my.fpg.pt`)
2. Browser Console em `scoring.fpg.pt`: `scripts/_archive/browser-console/fpg-download-whs-only.js` → `fpg-whs-all.json` (alt. headless: `node scripts/_archive/browser-console/scraper-headless.js --players`)
3. `node pipeline.js --batch` → `output/{fed}/analysis/data.json`
4. `node scripts/enrich-players.js` → `player-stats.json`

### Fluxo: Atualizar torneios (DRIVE/AQUAPOR/pull) (LEGADO — usar `scrape-drive-node.js` + Actions)

1. Browser Console em `scoring.datagolf.pt`: `scripts/_archive/browser-console/scrape-drive-aquapor-v7.js` → `drive-data.json` + `aquapor-data.json`
2. Browser Console em `scoring.datagolf.pt`: `scripts/_archive/browser-console/pull-torneios.js` → `pull-torneiosNNN.json` (editar `POR_CODIGO` com ccode/tcode)

### Prova do Drive fora do fim-de-semana — trazer à mão (02/12/2026)

O `update-drive.yml` só corre Sex/Sáb/Dom às 21:00 UTC: uma prova à semana (a Preparação 2027 do
Norte, 987/10263-10266, foi a 01/12, feriado) fica na /drive só com os inscritos até sexta — sem
resultados, campo, 9H/Par, draw nem PCC. A FPG publica tudo no próprio dia. Para trazer já:

1. `node scripts/scrape-drive-node.js --months-back 0` → `drive-data-AAAA-MM.json` do mês (resultados, cartões, tee/CR/Slope, PCC).
2. `node scripts/scrape-fpg-admissions-draws-node.js --tcodes 987:10263,987:10264,…` → inscritos finais + draw (ccode SEMPRE no token: estas provas não estão no scope).
3. `node scripts/build-fpg-files-index.js && node scripts/build-drive-admissions.js` → o servidor local vê o mês novo sem reiniciar (basta recarregar a página).

Publicar por fora (só o mensal novo e, no `fpg-admissions-draws.json`, só essas provas por cima do
`origin/main`): o ficheiro na pasta costuma ter entradas gravadas pelo servidor local (`_liveUpdatedAt`)
e por outras conversas.

**A FPG às vezes junta as provas por escalão numa só** (Preparação 2027 de 25/10: 985/10247 Jamor e
987/10255 Qtª da Barca ficaram com todos os escalões; os 985/10248-10250 e 987/10256-10258 deixaram de
existir na FPG). As inscrições antigas desses tcodes continuam no `fpg-admissions-draws.json` e a /drive
mostra-as como uma 2.ª entrada sem resultados.

### Fluxo: Descarregar inscrições + draws de torneios FPG

**LEGADO** — substituído pelo `scrape-fpg-admissions-draws-node.js` (Node puro desde 2026-04-22, descrito mais abaixo). O fluxo browser fica como referência dos URLs e fallback manual.

Duas páginas públicas são necessárias, em subdomínios diferentes:

- **Admissions:** `https://scoring.datagolf.pt/pt/tournAdmissions.aspx?ccode={ccode}&tcode={tcode}`
- **Draws:** `https://scoring-pt.datagolf.pt/scripts/draw.asp?club={ccode}&tourn={tcode}&round_number={n}&LANG_TXT=PT&ack=XH256YF45T`

⚠ **Entry-gate e redirects** (peculiaridade crítica):
- `https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=XH256YF45T` é um entry-gate que seta cookies de sessão nos DOIS subdomínios e **redireciona** para `scoring.datagolf.pt/pt/tournaments.aspx`.
- Ir directo a `scoring.datagolf.pt/pt/tournaments.aspx` sem passar pelo entry-gate → falha com HTTP 500.
- Passar pelo entry-gate deixa o tab em `scoring.datagolf.pt` — ideal para fetch same-origin de admissions. **Mas draws em `scoring-pt.datagolf.pt` dão erro CORS daí**.
- Para correr draws: abrir **directamente** uma URL de `scripts/draw.asp?...` (ex: `https://scoring-pt.datagolf.pt/scripts/draw.asp?club=000&tourn=10941&round_number=1&LANG_TXT=PT&ack=XH256YF45T`). Essa URL específica **não redireciona**, deixa o tab em `scoring-pt.datagolf.pt` e permite fetch same-origin dos restantes draws.

**Pipeline em 3 passos:**

1. **Admissions** — tab em `https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=XH256YF45T` (deixa redirecionar para scoring.datagolf.pt), F12 → Console, colar `scripts/browser-scrape-fpg-admissions-draws.js`. Descarrega `fpg-admissions-draws.json` (admissions OK, draws vazios por CORS).
2. **Draws** — tab em `https://scoring-pt.datagolf.pt/scripts/draw.asp?club=000&tourn=10941&round_number=1&LANG_TXT=PT&ack=XH256YF45T` (URL directa, sem redirect). F12 → Console, colar `scripts/browser-scrape-fpg-draws-only.js`. Descarrega `fpg-draws.json`.
3. **Merge** — copiar ambos os JSONs para `public/data/`, depois:
   ```bash
   node scripts/merge-fpg-admissions-draws.js
   ```
   Junta os dois em `public/data/fpg-admissions-draws.json` final.

**Scope embutido nos scripts** (107 torneios, regenerar ao adicionar novos):
- Drive + Aquapor 2026: ~86 torneios de `drive-data-2026-*.json` e `aquapor-data-2026-*.json`
- Jovens FPG: ~11 torneios de `pull-torneios*.json` com escalão Sub-* ou nome "Jovens"
- Nacional 2026 Aroeira: 10 escalões (tcodes 10935-10944, 01-03 Maio 2026)

**Taxa de sucesso esperada:** ~92/107 com draws (torneios futuros como Nacional 2026 ainda não têm draw publicado — é normal, não é erro).

**Output consolidado** (`public/data/fpg-admissions-draws.json`):
```json
{
  "scrapedAt": "ISO datetime", "total": 107, "source": "merged (admissions + draws)",
  "tournaments": [
    {
      "ccode": "000", "tcode": "10941",
      "name": "Campeonato Nacional de Jovens Sub 12 H", "date": "2026-05-01",
      "admissions": {
        "name": "...", "date": "...", "status": "Inscrições em curso",
        "totalInscritos": 15, "reservas": 2,
        "players": [{ "pos": 1, "fed": "51804", "nome": "Joe Short", "clube": "Vila Sol",
                      "hcp": 6.3, "vac": 81.3, "dataInscricao": "2026/04/01 09:52", "status": "confirmed" }]
        // reservas: pos reinicia em 1 e status="reserva"
      },
      "draws": { "1": { "totalJogadores": 23, "groups": [...] }, "2": {...}, "3": {...} }
      // cada grupo: { teeTime: "08:00", startHole: 10, tee: "Vermelhas", players: [{nome, clube}] }
    }
  ]
}
```

**Parsers Node em `scripts/fpg-admissions-draw-parser.js`** — `parseAdmissions`
(tournAdmissions.aspx), `parseAdmissionsPt` (admissions.asp pública) e
`parseDraw`. Usados pelos testes (`npm test`); os scripts browser têm parsers
inline equivalentes.

⚠ **O `parseDraw` mapeia as colunas pelo CABEÇALHO da tabela** (2026-08-20). Os
torneios de clube publicam `Hora | Tee | cor | Jogador | Federado | Club/Equipa
| HCP Exacto | HCP Jogo`, os da FPG trocam Federado/HCP por `V1 | Total | To
PAR`. Sem ler o cabeçalho, três coisas partiam-se nos torneios de clube com
estrangeiros (caso real: 962/10084, 12 dos 20 não federados): o `-` da coluna
Federado era lido como CLUBE (e o país real desaparecia), o nome do torneio
ficava `null` (a regex exigia que a célula da direita começasse por "Federa…",
verdade só nos torneios da FPG — daí os 962/* aparecerem na UI como "Torneio
10084") e os flights de tees MISTOS perdiam o tee de quem não jogava o tee do
grupo. Agora cada jogador leva `tee` próprio quando difere do grupo, mais `hcp`
exacto; `campo` e `clube` saem do bloco de meta.

**Script Node `scripts/scrape-fpg-admissions-draws.js` (legacy)** — existe mas **não funciona**. Servidor FPG rejeita (HTTP 500 ou HTML truncado) mesmo com cookies capturados de Chrome 90. Mantido como referência dos URLs e da tentativa; **usar o `scrape-fpg-admissions-draws-node.js`** (abaixo).

### Scripts FPG detalhados

**scripts/fpg-scrape-node.js** — o pipeline actual (é o que o `update-data.yml` corre e o que `npm run scrape` chama desde 2026-10-20): fetch puro, ficha pública primeiro e cookies de recurso; no fim dispara `pipeline.js --skip-import <feds com novidades>`. Exit 0 novidades · 2 nada de novo · 1 erro.
```bash
npm run scrape                                   # = node scripts/fpg-scrape-node.js --all
node scripts/fpg-scrape-node.js 52884            # um jogador (só rondas novas)
node scripts/fpg-scrape-node.js --full 52884     # re-descarregar tudo
node scripts/fpg-scrape-node.js --concurrency 4 --all
```

**scripts/golf-all.js** — ⚠ LEGADO, não usar: Playwright + login, e gravava o `players.json` sem escrita atómica nem guarda anti-encolhimento. Até 2026-10-20 era o alvo do `npm run scrape`; ficou só como referência.

**pipeline.js** — Pós-download: import → render → sync → enrich → extract.
```bash
node pipeline.js 52884              # import+render+sync
node pipeline.js --batch            # importar fpg-batch-*.json dos Downloads
node pipeline.js --all              # todos de players.json
node pipeline.js --skip-import 52884  # só processar
node pipeline.js --sync-players     # só actualizar players.json
node pipeline.js --sync-players --force  # gravar mesmo com >10% menos jogadores
```
Output: `data.json`, `players.json`, `player-stats.json`, `away-courses.json`

O `players.json` (raiz e `public/data/`) grava-se com `writeJsonGuarded`
(escrita atómica com fsync + guarda: recusa perder >10% dos jogadores face ao
disco, salvo `--force`; nesse caso sai com 1). Antes era tmp+rename sem fsync.

**login.js** (`scripts/login.js`, = `npm run login`) — Abre browser para login manual em `area.my.fpg.pt`. Depois navegar para `scoring.fpg.pt` e pressionar ENTER → guarda `session.json`.

**scraper-headless.js** (`scripts/_archive/browser-console/`) — **LEGADO** (substituído pelos `*-node.js`). Alternativa headless Playwright ao fluxo browser. Movido da raiz em 2026-06-23.
```bash
node scripts/_archive/browser-console/scraper-headless.js --tournaments
node scripts/_archive/browser-console/scraper-headless.js --players --feds 47078 52884
```

**update-jogadores.js / update-torneios.js** (`scripts/_archive/browser-console/`) — **LEGADO** (substituídos por `fpg-scrape-node.js` / `scrape-drive-node.js`). Servidor local (:3456) + script para colar no browser. Movidos da raiz em 2026-06-23.
```bash
node scripts/_archive/browser-console/update-jogadores.js --new
```
Depois no F12 do site correspondente: `fetch("http://localhost:3456/browser-script.js").then(r=>r.text()).then(eval)`

**scrape-drive-aquapor-v7.js** (`scripts/_archive/browser-console/`) — Colar no F12 de `scoring.datagolf.pt/pt/tournaments.aspx`. v7 fix: usa `classifAgregate.aspx/ScoreCard` (v6 tinha bug R1=R2). **Legacy** — substituído por `scrape-drive-node.js` (Node puro, correr em GitHub Actions). Movido da raiz para `scripts/_archive/browser-console/` em 2026-06-23.

### Rankings oficiais Drive/Aquapor — `scrape-drive-rankings.js` + `verify-drive-rankings.js` (2026-07-19)

O `RankingsClassifLST` (`scoring.fpg.pt/lists/rankings_classif.aspx`) publica os
rankings oficiais. **São QUATRO famílias de código, não uma** — e cada uma tem
regras próprias, todas medidas contra o oficial (não são suposições):

| Código | O que é | Clube | Regra |
|---|---|---|---|
| `DC_{ZONA4}{esc}{G\|N}{aa}` | Challenge, **fase regular** | 988 | melhores-4; **as Finais NÃO entram** |
| `RDT{M\|S\|T\|N\|A}{aa}` | Drive Tour por zona | 988 | melhores-N (3 ou 4) |
| `RFDC_{aa}{M\|N\|S\|T\|A\|C}{esc}{G\|N}` | Challenge, **ranking final** | 988 | total da fase regular **+ Final ×1.5** |
| `RCA{H\|S}{aa}` | Circuito Aquapor | **000** | nacional, **separado por sexo** |

- **Final ×1.5** (arredondado): 1º 250→375 · 2º 165→**248** · 3º 94→141 · 4º 75→**113** · 8º **38**→57.
  ⚠ **As Finais usam a tabela do TOUR (8º = 38), não a do Challenge (8º = 35)** — medido a
  2026-09-10: 16/16 oitavos lugares nas Finais oficiais valem 57, e a fase regular do Challenge
  dá 35 em 137/137. `DRIVE_POINTS_FINAL` + `tournamentPoints(field, series, tournName)` — sem o
  nome da prova o 8º de uma Final sai com 35. Apanhado pelo `drive-ranking-vs-oficial.test.js`
  na Final do Norte Sub 12 (4 Set 2026).
  A Final **Nacional** não entra em ranking regional nenhum.
- **Empates:** o Challenge/Tour desempata por **countback** (última volta →
  últimos 9 → 6 → 3 → 1 buraco — `scripts/lib/drive-countback.cjs`); o
  **Aquapor NÃO** — empatados partilham o lugar e **dividem os pontos**
  (2 no 14º → 22,5 cada; 3 no 12º → 24,3). O oficial publica 1 decimal.
- **Sentinelas:** gross ≥ 900 (999, 1044, 1080…) é "sem cartão" — não pontua
  nem ocupa lugar. Contá-las dava pontos a quem a FPG não pontua.
- **Aquapor — o `pos` guardado é o da classificação AGREGADA da FPG** (30/11/2026):
  o leaderboard combinado M+F, por pancadas, empatados no mesmo lugar (sem
  countback). Até 30/11/2026 era o lugar da R1 (o scraper só pedia a «D» da
  volta 1) — daí a nota antiga de que o Aquapor «não era por gross» (o «3º com
  143, 4º com 141» do 2º Aquapor 2025 eram lugares da R1). O ranking não usa esse
  `pos`: classifica **dentro do sexo** por gross (`aquaporPlaces`, sexo via
  `federados.json.gender`, com os próprios rankings como fonte primária para
  estrangeiros). Se o pedido agregado falhar, o `scrape-drive-node.js` deixa a
  versão em disco (um pedido falhado nunca grava o lugar da R1). Quando é a
  própria FPG que só classificou a R1 (cartões das duas voltas, «Volta 2» vazia —
  007/11067), grava-se o que a FPG publica, com `::warning::`; a interface conta
  essas provas pelo total (`comLugarFinal`).
- **Desfasamento:** o verify ignora provas nossas posteriores à última prova
  publicada no oficial (senão um torneio de ontem gera dezenas de falsos
  positivos).

`--details` é **incremental** (só refaz o detalhe de quem mudou de pontos);
`--force-details` ignora a cache. Estado 2026-07-19: **71 rankings iguais, 1
divergente** — o RDTN26, por causa do 3º Drive Tour Norte (2026-02-28), cujo
desempate não segue R1, R2 nem countback (anomalia da fonte).
No `update-drive.yml` estes dois passos correm **só ao Domingo** (ou em run
manual): mudam devagar e dominavam o tempo do workflow.

**O site calcula como a FPG** (2026-07-20): `src/constants/drivePoints.ts`
(+ espelho `scripts/lib/drive-points.cjs`) exporta `tournamentPoints(field,
series)` — pontos de UMA prova por federado, com empates partilhados (Aquapor
por sexo) — e `rankingTotal(results)` — melhores-4 da fase regular + Finais
regionais ×1.5 (Final Nacional fora). A `DrivePage` (`buildSub12Data`) usa-as
em vez de somar `drivePoints` de todas as provas.
Teste de integração `scripts/lib/drive-ranking-vs-oficial.test.js` confronta o
total calculado com os rankings oficiais reais do repo (RFDC_ quando existe).

**scrape-fpg-admissions-draws-node.js** — Node puro (2026-04-22). Substitui os browser-scripts `browser-scrape-fpg-admissions-draws.js` + `browser-scrape-fpg-draws-only.js` + `merge-fpg-admissions-draws.js`. Corre linkpage cross-domain (scoring.fpg.pt/lists) em paralelo, merge aditivo (preserva bons, rejeita `_suspect`), output único em `public/data/fpg-admissions-draws.json`. Scope: `scripts/fpg-admissions-scope.json` (~390 torneios em 2026-09; cresce com o `--auto-extend`). Exit code 2 = sem novidades. Workflow: `update-fpg-admissions-draws.yml` (Sex/Sáb/Dom 20:00 UTC) — **regenera também `public/data/manuel-pairings.json` via `pairings-build.js` e committa-o** (alimenta a página `/draws`). Secret: `FPG_ADMISSIONS_COOKIES`.

⚠ **Desinscritos ficam na lista (2026-11-02):** a FPG só mostra quem está inscrito agora. Ao trocar a lista guardada pela nova (mesmo torneio, mesma data), quem saiu volta com `status: "desistente"` e `desinscritoEm` (dia em que se deu pela saída, Lisboa); se saírem > 3 e > 30% de uma vez não se marca ninguém (fonte parcial?). A regra vive só em `src/data/desistentes.ts` — o scraper carrega-a por `scripts/lib/desistentes.cjs`, o gravador live do servidor local (`vite.config.ts`) e a lista live do `TournamentDetail` importam-na; na final Drive o `crossApuradosInscritos` mostra-os «desinscreveu-se» em vez de «por inscrever». Ack próprio de um torneio (o universal recusado): campo `ack` da entrada no scope (ver [fpg-apis.md](../fpg-apis.md)).

⚠ **Trava `_manual` (2026-06-14):** uma entrada de torneio com `"_manual": true` é **curada à mão** e o scraper preserva-a INTACTA (salta-a no merge — ver guarda no topo do loop em `scrape-fpg-admissions-draws-node.js`). Usar quando se inserem draws/admissions manualmente (ex: folhas de pairing fotografadas) que NÃO devem ser sobrescritos num run futuro — crítico porque a FPG reutiliza tcodes (um tcode antigo reaproveitado traria um draw "legítimo" `nScore>0` que de outra forma ganhava ao manual). Os draws por jogador podem ter `tee` próprio (flights com tees mistos M/F) — `FpgDrawFlight.players[].tee` em `nacional2026Loader.ts`, lido pelo `DrawTab` (`p.tee ?? g.tee`). Actualmente marcados (2026-09): `125/10370` (PJA Vale Pisão Dia 2), `152/10444` (AT&T Pebble Beach Royal Óbidos D1+D2), `059/10685`, `038/10754`, `003/10652`, `003/10653` e `988/90800` (placeholder de torneio só-draw).

⚠ **Congelamento automático de draws passados (2026-06-14):** além do `_manual`, o scraper congela AUTOMATICAMENTE qualquer torneio cujo evento terminou há >2 dias — os draws não mudam depois de o jogo ser jogado. `drawsAreFrozen()` estima o fim do evento por `date + (maxRound−1)` (nº de rondas já capturadas) + buffer `DRAW_FREEZE_BUFFER_DAYS=2` e remove esses torneios do scope ANTES do fetch (poupa requests + elimina overwrite por reutilização de tcode). Só congela quando JÁ há draws na base — eventos passados sem draw capturado ainda podem ser backfilled. `--tcodes` (escolha explícita) ignora a trava (escape hatch para forçar re-scrape).
```bash
node scripts/scrape-fpg-admissions-draws-node.js                # scope todo
node scripts/scrape-fpg-admissions-draws-node.js --year 2026    # só 2026
node scripts/scrape-fpg-admissions-draws-node.js --tcodes 10941,10937,10935
node scripts/scrape-fpg-admissions-draws-node.js --since 2026-01-01 --concurrency 3
```

