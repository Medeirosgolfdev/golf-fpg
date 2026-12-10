# FPG — scripts do pipeline (resultados, Drive, inscrições, draws, federados, torneios recentes) — parte 3 de 3

> Parte de [fpg-pipeline.md](../fpg-pipeline.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Torneios recentes reconstruídos (`/torneios-recentes`) — 2026-07-10

Página utilitária (fora da NavBar) que lista os **últimos torneios em que os
nossos jogadores participaram**, mesmo os que NÃO temos scrapeados. Ideia:
cada volta WHS de um jogador (`output/{fed}/analysis/data.json`) traz
`eventName`, `ccode`/`tcode`, data, gross, tee e o scorecard buraco-a-buraco
(`HOLES[scoreId]`). Agregando por torneio (`ccode|tcode`) e juntando todos os
nossos que lá aparecem, reconstrói-se "quem dos nossos jogou + a pontuação".
Torneios com **muitos** dos nossos são bons candidatos a scrapear a sério.

- **Build:** `scripts/build-recent-tournaments.js` → `public/data/recent-tournaments.json`
  (formato "fpg-pull" — `tournaments[].players[].roundScores[]`, o MESMO que a
  FPGPage/DrivePage consomem). Só voltas `scoreOrigin==="Torn"` com tcode real
  (exclui actos administrativos: tcode `000000000`, "Transferência de Clube").
  Agrupa multi-dia pelo `ccode|tcode` (as rondas diferem por data; nome limpo
  via `cleanTournName` tira sufixos "D2"/"R3"). `date` em ISO (`toIsoDate`);
  `parTotal` = par de UMA ronda (convenção pull-torneios — os componentes
  multiplicam por nº de rondas). Cada torneio ganha `scraped` (já há leaderboard
  completa em pull-torneios/drive/aquapor/jovens?) e `nOurs` (nº de nossos).
  Janela default `--since 2024-01-01` (~2.8k torneios, ~10 MB). CLI:
  `--since`, `--min-ours`, `--all-origins`. Teste: `build-recent-tournaments.test.js`.
  Também emite `public/data/recent-tournaments-scrape-scope.json` (ver "Auto-scrape").
- **Página:** `src/pages/RecentTournamentsPage.tsx` no **CircuitShell** desde 23/10/2026 (fase 7 do plano
  de reescrita): lista por mês/ano, abre no ano corrente (são ~3 000); «✓ scrapeado / por scrapear»
  é a *fonte* (chip e filtro); ★ Manuel, pesquisa e «mín. nossos» na barra; `/:key` abre o torneio.
  Dados em `src/data/recentTournaments.ts`. O detalhe é o `TournamentDetail` da FPG (+ OM e Scout), com
  a nota «posição entre os nossos» e o link à leaderboard completa quando já scrapeada.
- **Auto-scrape dos valiosos (>5 nossos):** o build emite
  `recent-tournaments-scrape-scope.json` = `[{tclub,tcode,name,nOurs}]` dos
  **não scrapeados com ≥6 nossos** (só FPG, ccode presente), ordenado por `nOurs`
  desc. O `update-classif.yml` tem um passo que corre
  `scrape-classif-node.js --scope <esse ficheiro> --limit 80 --out <ficheiro-cauda dado por pull-torneios-tail.cjs> --concurrency 2`
  (`--limit` novo no scraper). Merge aditivo → o scope **auto-drena** a cada
  semana (à medida que ficam scrapeados, saem do scope no build seguinte) e a
  FPGPage passa a mostrar o leaderboard completo (lê `pull-torneios000..NNN`).
- **Automação:** regenerado no `update-data.yml` (a seguir a rebuild dos
  índices de campos), committa `recent-tournaments.json` + o scope.

---

### Pipeline de actualização de dados — arquitectura 2026-04-15

Três camadas de automação, escolhidas por onde fazem sentido:

**1. GitHub Actions (cloud, automático no fim-de-semana):**
- `update-drive.yml` (torneios públicos DRIVE/AQUAPOR)
- `update-data.yml` (WHS + scorecards dos jogadores seleccionados em players.json)
- `uskids-*.yml` (4 workflows USKids, 3 deles diários) + `update-uskids-rich-players.yml`
- Todos respeitam exit code 2 = "sem dados novos" → sem commit (não é erro)

**2. Scheduled Task Windows local (ao PC, 13:00 diário):**
- `scripts/setup-scheduled-task.ps1` regista tarefa
- Corre `scripts/fpg-scrape-node.js --all --concurrency 3` por default incremental (o `.bat` também passa `--new-only`, que o script ignora — é redundante)
- Útil para complementar actions (se for preciso running extra)
- Log em `logs/scheduled-task.log`

**3. Manual / ad-hoc:**
- `node scripts/fpg-scrape-node.js <fedcode>` — scrape de 1 jogador
- `node scripts/fpg-scrape-node.js --full <fedcode>` — re-fetch de tudo (lento)
- `node scripts/scrape-drive-node.js --months-back 99` — histórico completo anual
- `node scripts/test-fpg-auth.js` — validar cookies
- `node scripts/test-datagolf-node.js` — validar cookies scoring.datagolf.pt

### Cron schedules

Torneios FPG acontecem tipicamente **Sexta/Sábado/Domingo**. Crons:

```yaml
# update-drive.yml — scrape de torneios (scoring.datagolf.pt)
- cron: '0 21 * * 5,6,0'   # 21:00 UTC Sex+Sáb+Dom

# update-data.yml — WHS/scorecards dos nossos jogadores (gate público fedhcp)
- cron: '5 0 * * 0,1'      # 00:05 UTC Dom+Seg — depois do cut SD da meia-noite
```

21:00 UTC = 21:00 Lisboa no inverno (WET, UTC+0) / 22:00 no verão (WEST,
UTC+1), após os torneios estarem carregados. O drive corre também à Sexta para
apanhar torneios que começam nesse dia. A tabela "GitHub Actions — estado" tem
os restantes.

### Scripts Node-puros criados 2026-04-15

Substituem a abordagem Playwright antiga. Desde 2026-08-30/09-15 vão
**primeiro pela sessão pública** (`scripts/lib/fpg-session.js`); as cookies de
env (`FPG_COOKIES`/`DATAGOLF_COOKIES` no fpg-scrape; `DATAGOLF_SCORING_COOKIES` no scrape-drive) ou de
`api/.datagolf-cookies.json` / `api/.scoring-datagolf-cookies.json` ficam como
fallback — ver "Quem já corre sem cookies".

#### `scripts/fpg-scrape-node.js`
Scraper de WHS + scorecards: gate público `fedhcp` (`PlayerWHS.aspx/HCPWhsFederLST`
+ `fed_hcp.aspx/ScoreCard`, sem login), com `my.fpg.pt/Home/PlayerWHS.aspx/*`
(cookies) de fallback.

```bash
node scripts/fpg-scrape-node.js 52884                  # 1 jogador, incremental
node scripts/fpg-scrape-node.js --all --concurrency 3  # todos em players.json
node scripts/fpg-scrape-node.js --full 52884           # re-fetch completo
```

Por default **incremental** (--new-only implícito): só scorecards de rondas
novas (rápido, ~1-2s por jogador). Use `--full`/`--full-rebuild` para
re-fetch (lento, ~12s).

Respeita tag `no-scrape` (salta jogadores marcados) e tag `hidden` (idem).

Output em `output/{fed}/whs.json`, `scorecards.json`, `summary.json`.

Exit codes: 0=há novidades (commit), 2=sem novidades (skip), 1=erro.

#### `scripts/scrape-drive-node.js`
Scraper de torneios Drive/Aquapor via `scoring.datagolf.pt`.

```bash
node scripts/scrape-drive-node.js                    # mês corrente + anterior (default)
node scripts/scrape-drive-node.js --months-back 0    # só mês corrente
node scripts/scrape-drive-node.js --months-back 99   # ano inteiro
```

Output mensal em `public/data/drive-data-YYYY-MM.json` e
`public/data/aquapor-data-YYYY-MM.json`.

Re-implementação pura Node do antigo `scrape-drive-aquapor-v8.js` (browser
console). Elimina Playwright wrapper.

**Circuito Portugal Golf (10/12/2026):** o AQUAPOR mudou de nome em 2027. A pesquisa
procura «aquapor» e «portugal golf» e fica com o que bate `CPG_NOME_RE` (a regra única,
`scripts/lib/drive-points.cjs`); continua a gravar em `aquapor-data-*`. Cada torneio vem
em 8 quadros da FPG («… Sub14 H», «… + 18 S»): o escalão de cada um sai do nome
(`quadroDoCircuito`).

#### `scripts/cleanup-players-json.js`
Limpeza de `players.json` segundo regras que podem ser combinadas:

- **REMOVE:** qualquer jogador com tag `hidden` (já não está visível na UI)
- **REMOVE:** não-jovens com tag `no-priority`
- **KEEP:** todos os jovens (Sub-*) sem hidden
- **KEEP:** não-jovens PJA ou sem-tag negativa
- **ADICIONA:** Manuel Medeiros (fed 54907, marido)
- **MARCA no-scrape:** Sub-16/18 com hcp > 15 (ficam na UI mas scraper salta)
- **PRIORIDADE MÁXIMA:** fed codes em `inscricoes_nacionais.json` — sempre
  keep, nunca no-scrape (reavaliar quando o ficheiro for actualizado para
  um novo torneio)
- **ADICIONA:** inscritos em `inscricoes_nacionais.json` que faltem, com tag
  `inscrito-nacional` (vencem até o `hidden`; o `no-scrape` é-lhes retirado)

Dry-run por default, `--apply` aplica. Cria backup automático antes de
escrever.

#### `scripts/setup-scheduled-task.ps1`
Regista Windows Scheduled Task "GolfFPG-DailyScrape" que corre `fpg-scrape-node.js`
todos os dias às 13:00 locais. Output em `logs/scheduled-task.log`.

Correr como administrador. Re-correr para actualizar (remove e recria).

### Descobertas críticas do endpoint `ScoreCard` do my.fpg.pt

Duas armadilhas descobertas 2026-04-15 ao construir o scraper Node puro:

**1. `score_id` ≠ `id`.** O endpoint `HCPWhsFederLST` devolve para cada
ronda dois IDs:
- `id` (~2875259) = ID interno da entrada WHS
- `score_id` (~4244840) = ID do scorecard real

O endpoint `ScoreCard?score_id=X` quer o **segundo**. Usar o primeiro
retorna `"An error occurred while processing this request"` silenciosamente.

**2. `scoringtype` e `competitiontype` têm de estar na URL E no body.**
```
POST /Home/PlayerWHS.aspx/ScoreCard?score_id=X&scoringtype=Y&competitiontype=Z&pp=N
body: {score_id, scoringtype, competitiontype, pp:"N"}
```
Se faltarem na URL (mesmo estando no body), o servidor retorna o mesmo
erro genérico. Os valores vêm do record da lista WHS (`scoring_type_id`
e `competition_type_id`) — NÃO hardcodar 1/10 fixo porque algumas rondas
são 4/10, etc.

### Controlo "só commit se há mais informação"

`scripts/run-scrape-drive-headless.js` implementa 3 níveis (⚠ legado — nenhum
workflow o usa; o `update-drive.yml` chama o `scrape-drive-node.js`, que aplica a
mesma semântica de exit 0/2/1, mais o 3 = FPG em baixo):

1. **Comparar JSON normalizado** (ignorando timestamps `gerado_em`) — se
   igual byte-a-byte, é "inalterado"
2. **Comparar totais** (`totalTournaments`, `totalPlayers`,
   `totalScorecards`) — "mais informação" significa algum total aumentou
3. **Exit code semântico**: `0` = mais dados (commit), `2` = nada novo
   (skip commit, **não é erro**), `1` = erro real (workflow falha)

No workflow:
```yaml
- run: |
    set +e
    node scripts/run-scrape-drive-headless.js
    EXIT_CODE=$?
    if [ "$EXIT_CODE" = "1" ]; then exit 1; fi
    if [ "$EXIT_CODE" = "2" ]; then echo "Nada novo"; fi
    echo "exit_code=$EXIT_CODE" >> $GITHUB_OUTPUT
- if: steps.scrape.outputs.exit_code == '0'
  run: git commit ... && git push
```
