# MAJOR — BJGT/Doral e campeonatos juvenis internacionais (GolfGenius, GolfBox) — parte 2 de 3

> Parte de [major.md](../major.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — MAJOR: campeonatos juvenis internacionais (2026-07-03) (continuação)

### scrape-fsga.js — GolfGenius Node-puro (v2tid, sem Playwright)
Já ligado. Deriva o **par por buraco dos marcadores** (birdie=círculo,
bogey=quadrado…) porque a FSGA não expõe `leagueId` no domínio público (portal
SPA + fsga.org atrás de Cloudflare) → sem `course_analytics` (metros/SI ficam
`null`). Multi-campo: **R1 Roost, R2/R3 Karoo** (par hole-by-hole diferente,
ambos 72) → cada ronda leva o seu `pars[18]` (consenso por campo). Divisões via
`EDITIONS[].divisions[{label,v2tid}]` (Overall 4708880 + 13-15 4739657); um
jogador pode aparecer nas duas (cross-divisão, como no England Golf).
```bash
node scripts/scrape-fsga.js                 # EDITIONS (72nd Boys' Junior)
node scripts/scrape-fsga.js 4708880 4739657 # v2tids ad-hoc (uma edição, várias divisões)
```
Wiring: entrada `fsga` em `MAJOR_JOB_SOURCES` (`src/data/major/majorLoader.ts`), desenhada por
`ggJobDivisions` (`MajorPage.tsx`); os anos vêm do `major-catalog.json`. `jobDivisionToTournament` ganhou suporte a `pars` por
ronda (retrocompatível — FM/JOB sem `pars` usam o par da divisão).

### scrape-golfgenius-node.js — GolfGenius genérico Node-puro (pages/v2tids) ⭐
**A via preferida para eventos GolfGenius multi-divisão** (UA, México). Sem
Playwright — usa a API v2tournaments (mesmo motor que o `scrape-fsga.js`, que
reexporta `scrapeEdition`/`ggGet`/`courseNamesLabel`). Descoberta:
`/pages/{id}` → `leagueId` → `/leagues/{lid}/widgets/tournament_results?page_id={id}`
(o `<select name="round">` lista `(divisão × ronda)`) → escolhe a vista agregada
("Final Round" = todas as rondas) de cada divisão → `&round={optVal}` devolve o
**v2tid dessa divisão** (leaderboard multi-ronda). Depois: leaderboard +
scorecards + par por buraco dos marcadores (como FSGA).
```bash
node scripts/scrape-golfgenius-node.js "https://www.golfgenius.com/pages/12770450567004716088"  # UA → uajt_2026.json (10 divisões auto)
node scripts/scrape-golfgenius-node.js <url> --league 528939       # página 100% JS sem leagueId no HTML
node scripts/scrape-golfgenius-node.js <url> --skip-scorecards     # só leaderboards (rápido)
```
**Slug/nome**: `SLUG_OVERRIDES` (UA→`uajt`, "infantil juvenil"→`mexnacional`,
"champion of champions"→`coc`) ou `--slug/--name/--year`. Output
`{slug}_{ano}.json` (JobFile).

**Modo `--scope` (cron, 2026-07-23):** `--scope scripts/golfgenius-scope.json`
corre uma lista de eventos (`{url|v2tids, slug, name, year, league, country,
skipScorecards, profiles, disabled, rosterPage, stop}`); `--slug X` filtra a um.
**Provas acabadas ficam de fora do cron** (17/12/2026, Mariana: «deixa de descarregar as
antigas!»): com `year` no scope, se `{slug}_{year}.json` já tem classificação e o último dia
foi há mais de 7 dias (`provaJaAcabada`), o run salta-a; `--slug X` corre-a na mesma. E o
`mergeWithDisk` mantém o HCP (draw e jogador) que já estava em disco — o re-scrape do Evian
JC 2026 a 17/12 tinha trazido os 83 HCP a null.
⚠ **Toda a prova activa do scope leva `year`** (sem ele a regra não se aplica) e **os cartões
pedem-se como AJAX** (26/12/2026): desde 24/12 o GolfGenius responde 204 vazio às rotas
`/tournaments2/` (cartão do jogador e do tee) sem `X-Requested-With: XMLHttpRequest`. O `ggGet`
põe-no sozinho e trata o 204 como erro; se todos os cartões de uma divisão falharem, a prova não se
grava. Coc, Reid Trophy, UA Worlds e UAJT 2026 (sem `year`) perderam o par e o cartão a 24/12 —
repostos. Trava: `scripts/scrape-golfgenius-ajax.test.js`.
`stop` (2026-08-06) = nº de etapa/fase para eventos multi-ficheiro por ano
(Optimist Phase 1-3) — vai para o JobFile e dá ids `{source}:{ano}:{stop}`
como o ejt. O `fetchRoster` aceita tanto "Handle|Home Club|Country" (England)
como "Last Name|First Name|Graduation Year|Country" (Optimist — junta
First+Last e guarda `gradYear`, que o agregador converte em dobRange de 2 anos
via `dobRangeFromGrad`); a página de roster é auto-descoberta pelo link de nav
"List of Players" OU "Players". ⚠ inferCountry é case-insensitive (o roster
Optimist escreve "UNITED STATES OF AMERICA" em caixa alta). O ficheiro só é
reescrito quando o conteúdo muda (comparação ignorando o `scrapedAt`) → **exit
0** = houve novidades, **2** = nada novo (não é erro), **1** = tudo falhou.
Workflow: `update-golfgenius.yml` (diário 22:00 UTC), que a seguir regenera o
agregador de juniores + o `major-catalog.json` e committa. `--country none`
desliga o país por defeito "US" (ver CoC abaixo).

**Tee sheets = draws REAIS (2026-07-23).** ⚠ O widget dos tee sheets chama-se
**`next_round`** — `tee_times`, `pairings`, `tee_sheet` e `tee_sheets` dão todos
404. A página é descoberta sozinha: o HTML da página de resultados anuncia-a num
input escondido `tee_sheet_button` (⚠ que em edições antigas vem VAZIO apesar de
a página existir — CoC 2024 — daí o fallback pelo link "Tee Sheets" da nav). O `<select>` do widget lista as rondas
(`&round_id=…`) e cada uma traz a tabela `by_tee_times_table` com pares
(hora, jogadores); cada jogador leva a afiliação **e a divisão**, que é o que
permite dar a cada escalão o seu draw (um flight pode juntar escalões — o grupo
entra no draw de todos os que estão nele). Vai para `divisions[].draws` do
JobFile, que a `MajorPage` já converte para as abas Draw R1/R2/R3.
Sem isto o `TournamentDetail` só mostrava draws **estimados** do acumulado
(`synthesizeDrawFromCumulative`) — e nunca para a R1, que não tem ronda anterior
de onde inferir. `--skip-tee-sheets` desliga.

**Merge ADITIVO (default, `--no-merge` desliga):** re-scrapar uma prova a
decorrer apanha jogadores a meio da volta e devolveria MENOS buracos do que já
temos guardado. Antes de escrever, cada volta é casada com a de disco **pela
DATA** (não pelo índice — quem falta a uma ronda desalinha os dias) e fica a que
tem **mais buracos**; voltas que só existem em disco são mantidas. Posição,
total e ±par vêm sempre do scrape novo (autoritativo). Assim pode-se correr o
scraper as vezes que se quiser durante a prova sem perder nada.

⚠ **México é multi-LIGA** (uma liga por categoria de idade, cada uma com Varonil
+ Femenil; a hub `pages/5989156` é 100% JS sem leagueId). Não dá para descobrir
por 1 página → passa-se a lista curada de v2tids com labels (2026, ligas
528936-528949, excluir Scramble/Nassau/Prueba):
```bash
node scripts/scrape-golfgenius-node.js --slug mexnacional --year 2026 --country MX \
  --name "Campeonato Nacional Infantil Juvenil (México)" \
  --v2tids "Varonil 18=4582829,Femenil 18=4582833,Varonil 15=4582863,Femenil 15=4582876,Varonil 12-13=4582867,Femenil 12-13=4582880,Varonil 10-11=4582871,Femenil 10-11=4582884,Varonil 8-9=4582898,Femenil 8-9=4582906,Varonil 7=4582894,Femenil 7=4582902"
```
`--country MX` corrige o país: o `inferCountry` do motor cai em "US" quando a
afiliação é só um clube (sem país) → força "MX" nesses. Para reencontrar as
ligas/v2tids doutro ano: varrer o range de `leagueId` à volta da liga "18 y
menores" e ficar com os v2 cujo `event.name` bate `/VARONIL|FEMENIL/` (excluir
Scramble/Nassau/Prueba). O `discoverDivisions` (modo pages, ex: UA) já **exclui
side events** (`isSideEvent`: Adult/Par 3/Scramble/Nassau/Prueba) e **ordena** as
divisões Boys→Girls, idade crescente.

### scrape-orangebowl-inscritos.js — inscritos do Junior Orange Bowl antes da prova

`fetch` ao widget `players` do GolfGenius → `orangebowl_{ano}.json` com uma só divisão
«Inscritos» (`accepted`; a fonte não diz o sexo e não se adivinha). Edição em `EDICAO`
(2027: liga e página). Nunca escreve por cima de resultados. Exit 2 = igual. O catálogo
e a `/major` mostram-na na aba «Inscrições» (29/12/2026).

### scrape-junior-orange-bowl.js — GolfGenius genérico (pages, Playwright, LEGADO p/ multi-divisão)
Serve o JOB/World Junior Girls (páginas simples). Tem UA + México no `EDITIONS` +
`SLUG_OVERRIDES` (incl. `romanToInt` para "LXXV"=75 → 2026) **mas parte-se em
eventos multi-divisão** (GG 403 ao browser / hub JS) — usar o
`scrape-golfgenius-node.js` para esses. Mantido para o JOB clássico:
```bash
node scripts/scrape-junior-orange-bowl.js   # EDITIONS (JOB + World Junior Girls)
```

### Ficheiros FCG / JWGC (históricos, sem scraper)

1 JSON por escalão (`{evSlug}_{cat}.json`, ex: `fcg268_boys_10-11.json`), no
formato dos BJGT (`{tournament,category,course,year,par,si,yards,parTotal,
players:[{name,country,pos,result,total,rounds:[{day,scores,f9,b9,gross}]}]}`) —
o mesmo dos `wjgc_*`/`brjgt*_*`. Ligar ao `/major` = registar no array `URLS`
(`BJGTPage.tsx`) com série/escalão/ano, como os BJGT/EOWAGR. Registados:
`fcg251_*` (2025), `fcg268_*` (2026, 10 escalões, 13-15 Jul) e `jwgc261_*`.

⚠ **Localidade FCG/JWGC é preenchida pelo inscrito e vem suja** — resolvida pelo
`splitGradYearCountry` (`scripts/lib/*-location.js`). O campo "país" do perfil é `"CLASSE, LOCAL"` e o
LOCAL trazia (1) cidade estrangeira + sigla de estado dos EUA — "Bangkok, CA",
"Hong Kong, FL", "Mexico City, NM" → bandeira americana errada; (2) só a cidade
— "Auckland", "Tokyo", "宇都宮" → sem bandeira. Resolução por confiança:
**(a)** um segmento é um país (também colado no fim: "Cap Cana Dominican
Republic") → **(b)** dicionário de cidades, onde as inequívocas (`strong`)
GANHAM à sigla de estado e as ambíguas (London, Melbourne, Panama City,
Ontario, La Canada — todas com gémea nos EUA) só valem sem sigla → **(c)** sigla
→ EUA/Canadá (territórios GU/MP/PR/VI/AS com bandeira própria). Quando o país
resolvido não é EUA/Canadá a sigla é lixo e sai do `hometown` mostrado.
Tem testes ao lado (`*-location.test.js`).

O script de backfill de localidades (`scripts/backfill-*-location.js [--dry-run]`)
aplica a resolução aos `fcg*`/`jwgc*` já guardados (não há re-scrape possível;
a string original é reconstruída do `hometown`/`country` guardados). É
idempotente por uma guarda que salta jogadores cujo país já está resolvido — sem
ela a 2ª passagem re-derivava de um `hometown` já limpo ("Tamuning" sem ", GU")
e perdia o país. Passagem 2026-07-19: 552 jogadores corrigidos; ficam ~28
localidades genuinamente ambíguas (Santiago, San Jose, Victoria, Milton…) sem
país — de propósito, mostram só o texto da cidade.

### Tab "Edições anteriores" na `/major` (2026-07-23)

Última tab da barra de cada escalão (a seguir a Resumo/📋 Scorecards/Match
Play): uma coluna por EDIÇÃO do mesmo torneio+escalão, linhas = posição,
células = nome · total · ±par · pancadas de cada ronda. É o equivalente à tab
`scores` do `/kids2/next-t` (`HistoricTopNTable`), que só serve o mundo USKids
(lê `uskids-member-history-slim.json` + `autoRivals`) — daí um componente
próprio, `src/ui/circuit/PastEditionsTable.tsx`. Responde a "que score foi
preciso para ganhar / entrar no top-10 neste escalão ao longo dos anos".

Funciona em **TODAS** as fontes do MAJOR porque o `CircuitShell` monta o
`CircuitPastEditionsTab` (`src/ui/circuit/pastEditions.tsx`) a partir do
`editionKey` do config e carrega cada edição por `entry.loadDivisions` — na
MAJOR, o **`loadDivisionsFor`**, o mesmo loader que abre um torneio — em vez de
ler os JobFiles directamente. Anos vêm do `major-catalog.json`; tudo lazy (só ao
abrir a tab) e cacheado. O `isFullRound` vive em `pastEditions.tsx`.

Duas vias de injecção, conforme a divisão:
- **`renderFull`** (JOB, FM e as JobFile GolfGenius/GolfBox) → `extraTabs` do
  `TournamentDetail`;
- **render por secções do shell** (BJGT/EOWAGR/FCG/JWGC, Doral) → o
  `CircuitShell` acrescenta a tab aos `trailingTabs` quando o config define
  `editionKey` (o `pastEditionsTab` do `CircuitConfig` ficou como fallback legado).

⚠ **Ordenar por total põe quem NÃO acabou em 1º** — 2 voltas somam menos que 3
(168 < 205) e um WD aparecia como campeão; num caso real o vencedor (205, −11)
caía para 89º atrás de 88 desistências. A chave é **voltas completas** desc,
depois voltas com gross, e só então o total. "Volta completa" distingue os dois
motivos para um cartão ter buracos em branco: se o gross é MAIOR que a soma dos
buracos visíveis, o cartão é que está truncado na fonte (conta como completa);
se é IGUAL, a volta está a decorrer (não conta) — ver `isFullRound`. Os totais
de quem não acabou aparecem em itálico esbatido.

⚠ **O match de escalão entre edições exige o mesmo FORMATO de nome.** Só idade
±1 não chega: no Future Masters casava "10 and Under" com "11 & 12". A regra é
sexo igual + o nome sem dígitos igual ("Under 15 Girls"→"under girls" bate com
"Under 14 Girls"; "10 and Under"→"and under" não bate com "11 & 12").

⚠ **Destaque Manuel/PT é por CÉLULA** (`td.cell-manuel` / `td.cell-portuguese`
no `App.css`, mesmas cores das regras `.row-*`): cada coluna é um torneio
diferente, logo a linha tem jogadores distintos e `.row-manuel` pintaria a linha
toda. Nunca inventar tokens novos aqui — a 1ª versão usava
`var(--bg-manuel, …)`, token inexistente, e ficava com o fallback hardcoded
(cores diferentes do resto da app).

### Deep-link de abas (`?tab=…`) unificado — 2026-07-23

O `TournamentDetail` já sincronizava a aba com o URL; o `IntlTournView` (a barra
das páginas assentes no `CircuitShell` — MAJOR BJGT/Doral, RFEG, FFG, England,
GJGL, Drive) tinha a aba só em estado local, por isso `?tab=…` não abria nada
lá. Agora cada aba do `IntlTournView` tem uma `key` com o MESMO vocabulário
(`admissions` · `draw:N` · `round:I` · `precut` · `resumo` · `scorecards` +
a chave das leading/trailing tabs) e o `CircuitShell` liga-a ao `?tab=` via
`useSearchParams` (escrita com `replace` para não encher o histórico). O URL
manda enquanto apontar para uma aba existente; caso contrário mantém-se a
escolha automática (Resumo).

### ⚠ Campo hardcoded na família BJGT (corrigido 2026-07-23)

O `tDataToTournament` (hoje `blueGolfToTournament`, `src/data/major/bluegolf.ts`) fixava o campo em "Villa Padierna —
Flamingos"/"— Alferini", com uma excepção para o EOWAGR. Quando o **FCG** e o
**JWGC** entraram nesta família (mesmo formato de ficheiro) herdaram o hardcode: o FCG
Callaway World Championship aparecia a jogar-se em Villa Padierna em vez de
Desert Willow. Os ficheiros BJGT/WJGC trazem `course: "Villa Padierna"` sem o
percurso e o EOWAGR vem vazio — daí os hardcodes serem úteis — mas fcg/jwgc
trazem o campo certo, por isso agora só bjgt/eowagr usam o valor fixo e as
restantes séries usam `data.course`.

### 'Champion of Champions' World Championship (`coc`) — 2026-07-23

Convite mundial de campeões nacionais juvenis no **Lough Erne Resort** (Irlanda
do Norte), 3 voltas nos campos **Faldo (par 72)** e **Castle Hume (par 71)**;
~250 miúdos de 40+ países, escalões **Under 7/9/12/14/15/19 Boys+Girls** (o
Under 9 e o Under 7 jogam **27 buracos = 3×9**). Ficheiros
`coc_{2023,2024,2025,2026}.json`, source `coc` na `/major`.

⚠ **Os subdomínios `coc20…coc26.golfgenius.com` NÃO são um por ano** — só o
`coc26` existe (os outros caem em `golfgenius.com`), e qualquer um deles serve a
mesma página se lhe dermos o id. As edições anteriores vivem noutras ligas, com
o prefixo **`mpg-coc{YY}`** (MG Pro Golf, o organizador) — descobertas pelo CDX
do Wayback Machine, porque o site oficial (`championofchampions.co`) só linka a
edição em curso e, das passadas, publica apenas o campeão de cada escalão:

| Ano | Página de resultados | Como se chega lá |
|---|---|---|
| 2026 | `pages/12114827382448210411` | `coc26.golfgenius.com` |
| 2025 | `pages/10999123520230801498` | `mpg-coc25.golfgenius.com` |
| 2024 | `pages/10007590223342485762` | `mpg-coc24.golfgenius.com` ou `ggid/coc24` |
| 2023 | `pages/8989257390612300246`  | `ggid/cocwc23` |

2020-2022 **não estão no GolfGenius** (o torneio nasceu em 2020 em Powerscourt).

Quatro armadilhas resolvidas neste evento — todas no motor partilhado
(`scrape-fsga.js`), por isso valem para qualquer fonte GolfGenius:
1. **Uma vista, várias divisões.** O `<select name="round">` só muda de RONDA e
   o widget traz os 8-10 escalões empilhados. O agrupamento por label descobria
   "Round 1/2/3" em vez de divisões → `discoverDivisions` detecta labels que só
   nomeiam a ronda e passa a tratar **cada v2tid do widget** como uma divisão,
   com o label vindo do `event.name` ("54 Hole World Championship - Under 12
   Boys" → "Under 12 Boys").
2. **Rondas fora de ordem.** Com o evento a decorrer o GG devolve a ronda em
   curso PRIMEIRO (medido: R3, R1, R2) → a R1 ficava com o gross da ronda por
   jogar e o dia 1 saía a zero. `sortRounds()` reordena pela data de `ev.rounds`.
3. **Outro vocabulário de marcadores.** As células são `par-hole` /
   `birdie-hole` / `eagle-hole` / `plusN-hole` (não os `circle`/`square` do
   FSGA) → sem isso TODA a célula contava como par e o par derivado saía igual
   ao score ("Under 12 Girls par 82"). Ver `parAdjust`.
4. **Chave de campo colidia.** `courseKey` ficava-se pelo último segmento depois
   do "-": "Faldo - World Championship" e "Castle Hume - World Championship"
   davam ambos `world championship` e misturavam os pares dos dois campos. Passa
   a usar o nome completo (sem o tee entre parênteses).

Mais: `parseScorecard` passou a ler **cada nine em separado** (cartões de 9
buracos usam a mesma tabela de 18 com metade em branco) e a ronda leva
`startingHole`; o consenso de par aceita 9 ou 18 e a chave inclui `|f9`/`|b9`
(front e back do mesmo campo têm pares diferentes).

⚠ **Tecto por buraco = 30, não 15.** O Maximilian Oberlin fez **17** no buraco 8
da R2 de 2026: com o tecto antigo o `readNine` rejeitava o nine inteiro e a
volta de 100 entrava na UI como uma volta de **9 buracos** (só o back). O tecto
serve só para rejeitar lixo — a célula vazia (buraco por jogar) já é rejeitada
por não ser numérica.

⚠ **Nacionalidade:** a afiliação do GG é o PRÓPRIO PAÍS (~50 valores, incl.
"Great Britain and Ireland", "Golf Ireland", "Hong Kong, China", "Türkiye"),
mas **a edição de 2023 não publica afiliação nenhuma**. O default `US` do
`inferCountry` (correcto para FSGA/UA, cujas afiliações são cidades
americanas) carimbava 243 miúdos de 40 países como americanos → `inferCountry`
ganhou um `fallback` e o `--country none` passa `null`. Todas as entradas CoC
do scope usam `country: "none"`.

