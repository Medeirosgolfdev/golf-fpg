# MAJOR — BJGT/Doral e campeonatos juvenis internacionais (GolfGenius, GolfBox) — parte 3 de 3

> Parte de [major.md](../major.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — MAJOR: campeonatos juvenis internacionais (2026-07-03) (continuação)

### The Amundi Evian Juniors Cup (`evianjc`) — 2026-09-21

Sub-14 de seleções nacionais no Evian Resort (22-24 Set 2026, 83 jogadores, 21
países; PT: Santiago Dias, Nuno Palmares, Laura Santos, Margarida Silva Pinto).
Entrou na véspera da R1, por isso o motor ganhou um **modo pré-torneio**:
- o widget `tournament_results` ainda não tem `<select>` nem v2tid → em vez de
  falhar, o `discoverDivisions` devolve `preField` se houver página de tee
  sheets, e o `runOne` semeia **uma divisão** com o campo tirado dos grupos
  (nome, país, HCP) + os draws. O label é o título da página, o mesmo que o
  modo normal dá a um evento de divisão única quando o leaderboard abrir;
- a página de tee sheets deste microsite chama-se **"Départs"** (o input
  `tee_sheet_button` vem vazio) — o fallback da nav aceita `Tee Sheets`,
  `Tee Times` e `Départs`;
- os nomes vêm **"APELIDO Nome (+1.3)"** → `cleanTeeName` tira o HCP (plus →
  negativo, como no GolfBox) e passa para "Nome Apelido". Aplica-se a todos os
  tee sheets, mas só mexe quando há tokens em maiúsculas à frente;
- o HCP do tee sheet passa para os jogadores do leaderboard e aparece na coluna
  HCP do draw (`drawHideCols` só a mostra quando a divisão tem HCP).
- **Sexo pelo tee de saída:** o GG não diz quem é rapaz ou rapariga e o
  `tee_abbr` dos grupos vem vazio, mas a mesma página tem uma tabela "por
  jogador" (`player_row`: Jogador | Tee Time | **Tee** | Other Players) —
  White = rapazes, Blue = raparigas (42/41 em 2026; confirmado com os 4 PT).
  `parsePlayerTees` lê-a e o `splitByTee` parte a divisão única nos escalões
  do `teeDivisions` do scope (`{"White":"Boys U14","Blue":"Girls U14"}`; CLI
  `--tee-divisions "White=Boys U14,Blue=Girls U14"`): cada jogador leva `tee`
  e `sex`, as posições do leaderboard misto são renumeradas dentro do escalão
  e os grupos do draw vão para o escalão de quem lá joga. Quem não tiver tee
  fica no label original, sem sexo. Testes: `scrape-golfgenius-tee-split.test.js`.
- **Labels:** o leaderboard GG (2025) vem em **Boys / Girls / Nations Cup** →
  o `teeDivisions` de 2026 usa os mesmos labels (a tab "Edições anteriores" só
  casa escalões com o mesmo nome sem dígitos). A **Nations Cup** é a
  classificação por PAÍS (sem jogadores nem cartões) → `isSideEvent`. Os nomes
  do leaderboard também vêm "APELIDO Nome" → `cleanTeeName` aplicado a todos.
  O microsite de 2025 escreve a afiliação em **francês** ("Espagne",
  "États-Unis") → nomes franceses no `COUNTRY_MAP` do `scrape-fsga.js`.

**Edições anteriores (2026-09-22):**

| Ano | Onde está | Como se importou |
|---|---|---|
| 2025 | GG `pages/11993002524782146538` (website `11993002505119249336`, subdomínio `ffg-theamundievianjuniorscup`) | `scrape-golfgenius-node.js <url> --slug evianjc --year 2025 --country none` |
| 2024 | portal FFG `trnId 2401276441` | `import-ffgolf-jobfile.js` |
| 2023 | portal FFG `trnId 2301099390` | idem |
| 2022 | portal FFG `trnId 2200909351` | idem |
| 2021 | portal FFG `trnId 2100752182` | idem |
| 2019 | portal FFG `trnId 1900544646` ("The Evian Juniors Cup - SP") | idem (24+23 sem nacionalidade → 37 preenchidos) |
| 2018 | portal FFG `trnId 1800457972` ("Evian Junior's Cup - SP") | idem — **2 voltas, par 72**, tees Yellow (rep. 3) / Red (rep. 5) |
| 2017 | portal FFG `trnId 1700381998` (⚠ `--part-key 93912b77f2639fe762bd0a1ae477b391`) | idem — 2 voltas, par 72, Yellow/Red |

2020 cancelada (COVID); 2016 não está no portal FFG (procurado em todos os tipos e
ligas); 2013-2015 existem (`1300107671`, `1400165020`, `1500228984`, mesmo
formato de 2017) mas a Mariana quis só até 2017. "Evian Junior Event" (Out.) e
"The Evian U18" são OUTRAS provas. Até 2018 o buraco 11 era par 5 (par 72).
⚠ CR/slope dos clubes que contradizem o mesmo tee noutra edição NÃO entram
(`otherEditionRatings`): 2021 — dois clubes registaram o White dos rapazes com
74/150 (a avaliação das raparigas) e a Blue com slope 146.

Todas com `--part-key 572da5febaee10b7e85bab9c6205c587` (tipo 01, liga 01 —
a Evian aparece em qualquer liga). O `ffgtid` do iframe RMS de 2024 (2401267416)
NÃO é o `trnId` do portal; o `trnId` sai da listagem
(`R.listCompetitions(ctx, {typeCompetition:'01', ligue:'01', annee})`, procurar
"Evian"). Os servidores RMS (`rms-scorer`/`rms-sport.ffgolf.org`, live scoring de
2023/2024) não respondem daqui (timeout em 80 e 443). 2022 na ffgolf.org só tem
PDFs — o portal tem-no completo.

`scripts/import-ffgolf-jobfile.js` (genérico — serve para outro torneio FFG que
precise de ir para a /major): séries → Boys/Girls; o `classement` FFG é da
classificação CONJUNTA → posições renumeradas por escalão; volta com estado ≠
"00" (10 = não jogou, 30 = sem cartão) não entra e quem não tem as voltas todas
fica sem total; 2023 veio com acentos trocados por espaço ("Am lia") e ~2/3 sem
nacionalidade → reparação por cruzamento com as outras edições do slug + o
canónico de juniores, só com candidato ÚNICO. Ficaram 40 sem país em 2023 e 2
nomes por reparar (Krist Na Kvetonova, Ol Via Grachov). Guarda anti-encolhimento
(< 80% → `--force`). Testes: `import-ffgolf-jobfile.test.js`.

⚠ **Reparação por cruzamento (22/09):** o `juniors.json` é `{ juniors: [...] }`
(não `players`) — com a chave errada o canónico não entrava e só se preenchiam 7
países em 2023 (agora 37). Candidatos únicos pelas palavras ORDENADAS (o canónico
tem "Amélia Gabin" e "Gabin Amélia") e cada espaço suspeito vale UMA letra
(`[a-z]`), senão a própria versão estragada que o canónico aprendeu do nosso
ficheiro ("Am lia Gabin") passava a ser candidata. 2023 fica com 10 sem país.

**Datas de nascimento:** o GG da Evian não as tem (nem no v2tournaments, nem no
cartão, nem fichas `/profiles`). Vêm pelo kids2: em 2026, 46 dos 83 já têm DOB
por outras fontes (USKids, FFG, RFEG, FPG).

**Países (cada seleção = 2 rapazes + 2 raparigas; França anfitriã às vezes mais):**
14 em 2022 → 17 → 19 → 20 → 21 em 2026. Sempre: AT, BE, CH, CZ, ES, FR, IT, MX,
PT, US (e FI/SK/TR quase sempre). Entraram: JP/MA (2023), KR/SI (2024), CN/DE
(2025), EE/LU (2026). Saíram: DK em 2026; BR só 2024; CO só 2023.
O `GG_SOURCES` tem `preField: true` (aparece na lista logo com o draw).

**Campo e tees (2026-09-22)** — o mesmo campo e o mesmo par 71 buraco a buraco
em todas as edições; os rapazes jogam o repère 2 (**White**), as raparigas o
repère 4 (**Blue**) — confirmado no portal FFG (`num_rep`) de 2022-2024 e no
cartão de tee do GG em 2025:

| Tee | Metros (1-18) | Total | CR / Slope |
|---|---|---|---|
| White (rapazes) | 365 148 325 351 172 346 479 177 462 · 369 322 361 395 178 475 138 305 437 | 5.805 | 72.4/140 (2022-24, FPG) · 72.0/140 (2025, GG) |
| Blue (raparigas) | 346 128 295 325 146 312 443 137 410 · 334 288 326 366 145 434 114 267 417 | 5.233 | 74/150 |

**Cartão de tee POR RONDA (2026-09-22):** o `fetchTeeCards` lê a data de cada
bloco do cartão do jogador e devolve um cartão por ronda; o `applyTeeCards`
guarda ao nível da divisão quando todas as rondas coincidem (o caso normal) e
**por ronda** quando não (`rounds[].meters/si/teeName/courseRating/slope`) — é o
caso de provas que mudam de campo a cada ronda (FSGA: R1 Roost, R2/R3 Karoo) ou
que remarcam os tees todos os dias. A `jobDivisionToTournament` usa o valor da
ronda à frente do da divisão. `cardRounds` guarda quantas rondas já foram lidas:
sem isso a divisão ficava com o cartão da R1 para sempre e a mudança nas rondas
seguintes passava despercebida. Rondas em que dois jogadores do mesmo escalão
dão tees diferentes são saltadas (não se escolhe por eles). Um `cardSource` de
outra fonte (cartões WHS, curado) nunca é sobreposto.
Medido: Evian 2025 = mesmo tee nas 3 rondas; 2026 = tees remarcados face a 2025
(White −24 m, Blue −19 m, todos os buracos ±1-16 m, par igual).

Fontes, por ordem de confiança: (1) **cartão de tee do GG** — `fetchTeeCards`
lê o link "expand tee details" (`/tournaments2/nets/{id}?event_id=…`) do cartão
do jogador; `applyTeeCards` preenche `meters`/`teeName`/`courseRating`/`slope`
de cada divisão só se as voltas de 2 jogadores derem o mesmo tee (genérico —
corre em todas as fontes GG com cartões; divisões multi-campo ficam intactas).
⚠ O `course_statistics` (lib `gg-course-stats.js`) NÃO serve com vários tees:
a coluna Meters vem como INTERVALO "346-365" e o parser ficava com o 1.º número;
(2) **cartões WHS da FPG dos portugueses** (`import-ffgolf-jobfile.js
--whs-course evian`) — ⚠ RECURSO, não oficial: numa volta internacional é o
clube do atleta que preenche o cartão (Mariana, 22/09: "preguiçosos"). Só
metros e CR/slope, com consenso entre cartões, e a divisão fica marcada
`cardSource: "whs-clubes-pt"` (as do GG: `"gg-tee-card"`). Os metros de
2022-24 batem ao metro com o cartão oficial de 2025; o CR 72.4 dos rapazes
(oficial 2025: 72.0) fica por confirmar — é o valor com que a FPG calculou o SD
oficial desses cartões.
Buracos: 2022 Girls sem metros (o único cartão, da Amélia Gabin, veio a 0).
**Durante a prova (2026-09-22, R1):** o GG abriu um leaderboard ÚNICO e
PARCIAL — só quem já tem cartão (6 de 83); às 10:46 UTC estava vazio e o cron
gravou um ficheiro com **0 divisões**. Correcções no `scrape-golfgenius-node.js`:
(1) numa divisão única, ou com `teeDivisions`, quem está nos tee sheets e ainda
não tem cartão entra no campo sem voltas (no escalão do seu tee, se o
leaderboard já vier partido — e o draw `__ALL__` é filtrado por escalão);
(2) `splitByTee` nunca deixa o ficheiro sem divisões; (3) **guarda
anti-encolhimento**: não grava com menos de metade dos jogadores do disco
(`--force` para forçar); (4) o cartão de tee lido no leaderboard misto só fica
no escalão desse tee e o `applyTeeCards` volta a correr depois do split.
2026: o White mudou — **5.781 m, CR 73 / 149** (cartão oficial GG).

⚠ **CR/slope por omissão do GG:** Optimist 2026 — 6 tees de 4.925 a 6.338 m,
todos "72 / 144". O `applyTeeCards` retira o CR/slope quando tees de
comprimentos diferentes da mesma prova têm todos a mesma avaliação (os metros
ficam) e grava `ggPlaceholderRatings` no ficheiro; as fases irmãs (mesmo slug
sem o número final, mesmo ano) também o rejeitam — a fase 3 só tinha um tee.

**SI (2026-09-22) — do cartão OFICIAL do clube**, não dos cartões WHS:
[2024_Scorecard.pdf](https://golf-club.evianresort.com/en/content/download/516/score_file/2024_Scorecard.pdf)
(PDF só com imagem JPEG 2000 — extraída com `pypdf` + Pillow; o `pdftotext` não
dá nada). SI 3,17,13,7,11,1,5,15,9 · 6,10,2,18,14,8,16,4,12. Aplicado **só a
2024-2026** (o cartão é a edição de 2024; para trás não se sabe se era o mesmo):
scope `si`/`siSource` no GG (2025 tem entrada `disabled` no scope só para isso)
e `--si`/`--si-source` no `import-ffgolf-jobfile.js`; `dv.siSource` guarda a fonte.
O GG não publica SI (nem no cartão de tee, nem nos `handicap-dots` — prova gross).
⚠ O SI dos cartões dos clubes (2022: 1,17,7,3…) estava ERRADO. E os SD oficiais
da FPG de 2023-25 NÃO servem para validar SI: foram calculados com o SI que os
clubes meteram (quase sempre 1..18 seguido) — por isso "acertam" mais com o SI
errado (seguido 23/33, clube-2022 22/33, oficial 18/33).
O cartão do clube é par 72 (13 = par 5); a Juniors Cup joga-o como par 4 (par 71)
desde 2019, e com tees próprios (White 2026 = 5.781 m; o White do clube = 6.488 yd). Sem SI, a `/major` calcula o SD
sobre o gross cru (sem Net Double Bogey). Desvios dos oficiais por PCC: +2 a
17/09/2024 e +1 a 21/09/2023 (todos os PT desses dias). `showRatings: true`
na `evianjc` (colunas HCP e SD). 2026: campo recriado no GG (outro course id)
→ os metros entram sozinhos no 1.º cron depois da R1.
⏳ Depois de 24/09: `disabled: true` no scope.

### Enriquecimento por DOB (ficha GG `/profiles`) — México
O `scrape-fsga.js` ganhou `fetchProfile(id)`: o scorecard detail page linka
`/profiles/{id}` (ficha do jogador), que a FMG-México expõe com **DATE OF BIRTH
+ CLUB + AÑO DE GRADUACIÓN**. `fetchScorecard` devolve `{rounds, profileId}` e,
com `opts.profiles`, faz um fetch por jogador → grava `dob`/`club`/`gradYear`.
Auto-ligado quando se passa `--country` no `scrape-golfgenius-node.js`. México
2026: **136/238 DOBs** (as divisões novas 8-9/7 não têm scorecards→sem perfil).
Ex: Mauricio Mijares Lugo → `dob 2014-10-07`, Campestre Torreón.

### MAJOR → kids2 (agregador) — 2026-07-03
Directiva "todos os dados de MAJORpage enriquecem KIDS2". Os ficheiros JobFile
(FSGA/UA/México) são lidos por 3 adapters novos em `scripts/aggregator/sources/`
(`fsga.js`, `uajt.js`, `mexnacional.js`) que partilham
`scripts/aggregator/util/jobfile.js` (`buildJobfileSource` + `parseSexAge`).
Registados no `SOURCES` do `index.js`. O **México passa `dob`** → matching FORTE
por nome+DOB (como o fcg catalão); UA/FSGA são fracas (nome+país US). UI kids2
registada (checklist completo): `Kids2SourceKey`/`SOURCE_PILLS`
(`KIDS2Page.tsx`), `SourceKey` (`kids2/Sidebar.tsx`), `--source-{fsga,uajt,
mexnacional}` (`tokens.css`) + `SOURCE_COLORS`/`SOURCE_LABELS`
(`EvolutionChart.tsx`), paths de trigger no `build-juniors.yml`. Build validado:
**15878 juniores** (+~1.6k), 9/9 sanity checks (Manuel×Dmitrii=6 mantido) —
números de 2026-07-03; hoje ~30.4k juniores e Manuel×Dmitrii = 7.
⚠ O matcher é conservador: "Mauricio Mijares" (uskids, sem DOB) **não** funde
automaticamente com "Mauricio Mijares Lugo" (mexnacional, com DOB) — nomes
diferentes + sem chave forte partilhada. Resolvido por `forceMerge` em
`juniors-overrides.json` (`uskids:564372` + `fm:fm-…` + `mexnacional:mexnacional-…`)
→ 1 entidade com 34 torneios. Padrão a repetir para outros casos MX↔US.

**Card México na ficha kids2** (`HeroIdentity.tsx`): jogadores com
`nationality/country === "MX"` mostram um `FedCard` "México" (clube + `FMG · N
torneios`) **em vez do FFG** (a FMG não expõe fed code/licença; só a ficha GG
com DOB/clube). Flag em `SOURCE_FLAGS.México = flagOf("Mexico")`.

> **Nota México — handicaps:** a FMG (`fmg.org.mx/ghin`) publica índices dos
> jovens mas o GHIN bloqueia consultas fora do México. Não incorporado.

## Sem par por buraco (22/10/2026)

Ficheiros JobFile sem `par[18]` (Champion of Champions 2023–2026, UA Junior
Tour, UA Worlds, Nacional do México, Copa Internacional) já não levam um par
«chato» por buraco: a linha PAR fica vazia (as voltas com `pars` próprios
continuam a usá-los). O par TOTAL de uma volta é o real (total − toPar de quem
os tem) e dá o ±par; sem ninguém com toPar não há par nenhum. Regra geral em
[convencoes-e-armadilhas.md](../convencoes-e-armadilhas.md).

## Jardas e metros no GolfGenius (04/11/2026)

O rótulo do cartão GolfGenius NÃO diz a unidade («Yardage» aparece também em provas em
metros — Faldo Madeira — e o course_statistics chama «Meters» a jardas). Campos britânicos e
americanos estão em JARDAS: confirmado no cartão dos clubes (Conwy, Faldo 2026: GG 6667 =
6667 jd; Porters Park, Reid Trophy 2026: GG 6198, tees do clube 6066–6520 jd).

- `scrape-golfgenius-node.js`: `jardas: true` + `jardasConfirmado` (porquê) na entrada do
  `golfgenius-scope.json` → `jardasParaMetrosJob` converte e marca cada divisão
  `distancias: "convertidas de jardas"`. Marcadas: reidtrophy, faldo2/3/6/7 (RU), uaworlds,
  uajt, optimist1–3 (EUA). Evento novo num campo britânico/americano → marcar.
- `scrape-england-golf.js` (England Golf): converte sempre (`jardasParaMetrosCurso`).
- Os ficheiros já gravados foram corrigidos uma vez com `scripts/fix-jardas-golfgenius.js`
  (61 ficheiros; idempotente pela marca). Ficam em metros: Faldo Itália/Bélgica, Faldo
  Madeira, Evian, GolfBox; os condados ingleses já convertiam (`gg-condados-scope.json`).
  Por confirmar: Irlanda e Rock League.
