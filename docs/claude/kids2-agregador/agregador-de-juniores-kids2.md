# kids2 — KIDSdataLoader e agregador de juniores — parte 2 de 4

> Parte de [kids2-agregador.md](../kids2-agregador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Agregador de juniores (kids2) — fontes e regras (2026-07-02)

`scripts/aggregator/index.js` orquestra os adapters de `scripts/aggregator/sources/`
e escreve `public/data/{juniors,juniors-tournaments*,tournament-catalog}.json`
(consumidos pelo `KIDS2Page`). Corre no `build-juniors.yml` (push nos paths de
input + workflow_dispatch). ~30.4k juniores / ~21.2k torneios (2026-09-15);
38 672 juniores / 27 987 torneios a 2026-10-20.

### Guardas de escrita e de input (2026-10-20)

Os outputs somam ~185 MB e são committados — um canónico truncado ou com
metade dos jogadores partia o kids2 e os Scouts dos circuitos.
- **Escrita atómica com fsync** em tudo (`util/io.js` → `writeJson`/`writeAtomic`:
  `juniors.json`, manifest + shards, catálogo, `hcp-listas-ligacoes`, form, scout).
- **Input corrupto = erro (exit 1).** `readJsonSafe` só devolve o default quando
  o ficheiro NÃO existe; se existir e tiver NUL bytes ou JSON inválido lança
  `CorruptInputError`, que o `runAdapter` não engole (antes cortava os NUL e
  «fechava» o JSON à força, e um adapter que caía levava a fonte inteira em
  silêncio). Resolver: repor o ficheiro do git ou voltar a correr o scraper.
- **Sanity checks realistas** (`validate/sanity-check.js`): pisos de **29 000
  juniores / 21 000 torneios** (eram 100/500) e **queda máxima de 10%** face ao
  canónico em disco (`readPrevious`: `juniors.json` + `totalTournaments` do
  manifest). Falhou → nada é gravado e o exit é **1** (era 2, que se lia como
  «nada de novo»). `--force` passa por cima (ex: uma limpeza grande de
  duplicados, ou `--only=…` de debug sem `--dry-run`).

### Fontes (os 11 adapters originais — hoje são ~30, ver `scripts/aggregator/sources/`)

| Adapter | Lê | Tipo |
|---|---|---|
| `uskids` | member-history-slim + results + completos | **forte** (memberId) |
| `fpg` | players.json + pull-torneios (whitelist: Nacionais/PJA/GG/QDL/Finais Drive; Drive/Aquapor regionais fora; **+ as provas de jovens do Manuel, sem Madeira nem Drive Challenge**, ver abaixo) | **forte** (fed) |
| `rfeg` | spain-players.json (roster) + rfegolf-rivals.json | **forte** (licencia) |
| `ffgolf` | france-players.json + ffgolf-juniors-slim.json | **forte** (lic) |
| `eowagr` / `wjgc` / `doral` / `fm` | eowagr*/wjgc_*+brjgt*_*/ftm_doral_*/ftm_fm_* | fracas (nome+país) |
| `fcg` (2026-07-02) | fcg-rivals.json (Catalunha, golfdirecto) | fraca (nome+**dob** ~58%) |
| `england` (2026-07-02) | england_{slug}*.json | fraca (nome+país; memberIds GG são por-torneio) |
| `gjgl` (2026-07-02) | gjgl/gjgl_*.json (exclui U23) | fraca (nome+país + dobRange do birthYearEst) |

⚠ **FCG NÃO pode ir dentro do sourceId `rfeg`**: as licenças catalãs (ex:
`CB35994870`) vivem noutro keyspace — um miúdo com licença RFEG (roster) + FCG
seria 2 entidades "fortes" da mesma fonte e o identity-matcher RECUSA o merge
(invariante de 1 chave forte por fonte). Como fonte fraca separada, funde por
nome+DOB.

⚠ **O slim FFG não filtra pelo escalão da PROVA** (corrigido 2026-08-19). O
`build-ffgolf-juniors-slim.js` só deixava passar séries U10/U12/U14 e ainda
cortava provas cujos miúdos "já teriam >15 hoje" (`MAX_AGE_TODAY`) — confundia a
idade do JOGADOR com o escalão da PROVA. Um miúdo pode inscrever-se acima do
escalão dele (nunca abaixo): o Ricardo Castro-Ferreira (PT, fed 49085, n. 2015)
jogou a "2e Division B U16 Garçons" de 2026 com 11 anos e a prova nunca chegava
ao kids2. Como o corpus do `scrape-ffgolf-all-jeunes.js` já é 100% juvenil, o
slim guarda agora TODAS as séries (escalões U10→U18 + `ageGroup: null` quando
desconhecido): 1129 → 2034 séries, 6,4 → 11,7 MB, +12.1k participações de 2.6k
juniores que já eram entidades canónicas. **Regra:** se o jogador já existe no
corpus, todos os resultados dele devem entrar — filtra-se pela idade do miúdo,
nunca pelo nome do escalão da prova.

### O Nível — em pancadas, só o último ano (05/11/2026)

O Nível (Elite · Forte · Sólido · Em Dev. · Iniciante) é o percentil na geração (ano de
nascimento × sexo) do **nível em pancadas** — `src/pages/kids2/nivelPancadas.ts`
(`calcularNiveis`), corrido pelo agregador em `util/scout.js` e gravado no `r` do
`juniors-scout.json` como `[ano, sexo, posição, nível, peso]`. Cortes (`rankingAt`, no
`juniorCalc.ts`): **Elite = primeiros 5 %** (`PERCENTIL_ELITE = 95`; eram 10 % até
12/11/2026 — decisão da Mariana, caso Benji Botham, 128.º de 1267 rapazes de 2015) · Forte
até 30 % · Sólido até 55 % · Em Dev. até 80 % · Iniciante o resto. As vitórias não entram.

- Cada volta: ±par = nível do jogador + dificuldade da volta (+ efeito do tee quando há tees
  diferentes na mesma volta). A dificuldade mede-se por quem jogou a volta — field, força do
  field, campo e distância entram sozinhos. Formatos de equipa (Parent/Child…) não contam.
- **Só o último ano conta para o jogador** (pedido dela: «a evolução dos juniores é muito
  rápida»), meia-vida de 6 meses; as voltas até 3 anos só medem a dificuldade das voltas.
  Testado: 6 meses é pior (poucas voltas, o nível oscila).
- Entra no ranking quem tem ≥ 3 voltas no último ano (`MIN_VOLTAS_RANKING`). Peso < 6
  (`PESO_POUCAS_VOLTAS`) → «?»/«poucas voltas» (`nivelIncerto`, `nivelPoucoSeguro`, `TierBadge incerto`).
- Substituiu o índice antigo (top-5 de posições × estrelas × field × distância, com o tecto
  pelo ±par): acerta quem faz menos pancadas numa volta futura em 70% dos pares, contra 64%.
- O Scout prevê quem não tem provas em comum pela diferença de nível para o Manuel.
- **Testado e recusado (19/12/2026):** pesar a distância pela fórmula de comprimento da USGA
  (0,55 pancadas/100 m) e ancorar a dificuldade no CR/Slope oficial (FPG pela base de campos,
  USKids pelo `TEES_LOOKUP`) — 6 versões, todas com o mesmo acerto (70,9% de 5,4 M pares); o CR
  oficial dá os campos de Portugal como mais fáceis do que se jogam (medido pelos jogadores que
  jogam nos dois lados: FPG +0,6 acima do CR, USKids −1,0), e piorava o Nível de quem joga cá.

### A Forma — do mesmo modelo, últimos 3 meses (19/12/2026)

`calcularNiveis` devolve também `forma`/`formaVoltas`: as voltas dos últimos 90 dias
(`diasForma`), cada uma contra a dificuldade dessa volta (a mesma do Nível, com o efeito do tee
e o corte de ±10), encolhidas para o nível do jogador com o peso de 1 volta (`LAMBDA_FORMA`).
Mesma escala do Nível: abaixo dele = em boa forma. O agregador grava-a no `f` do
`juniors-scout.json` (`[forma, voltas]`); a coluna «Forma» das Inscrições (`AdmissionsTab`) e a
ordem/dica dos «Últimos torneios» do Scout lêem-na por `formaDe` (`scoutModel.ts`). Era a média
crua do ±par dos últimos 5 torneios (`formaMedia`, apagada), que não via campo, distância nem
field: acertava 67,6% dos pares contra 69,6% (+7,2 do Manuel no Holiday 2026 → +12,4).

### Distância do tee — `metros` (05/11/2026)

Um só formato, em METROS, para todas as fontes (`scripts/aggregator/util/metros.js`:
`somaMetros`, `metrosDeJardas`, `validar` — média por buraco fora de 30–650 m = lixo → null):

- `flight.metros` — comprimento do tee do escalão numa volta (só os buracos jogados).
- `round.metros` — o tee que ESTE jogador jogou nesta volta, quando a fonte o dá. Ganha ao do
  flight (provas «Geral»/«Overall» e categorias SCRATCH misturam tees).
- `flight.yards` fica como estava (compatibilidade): USKids em jardas, FPG em metros.

De onde vem: USKids → `byEscalao` do `uskids-member-history-slim.json` (por escalão; antes todos
os escalões ficavam com o tee mais comprido); FPG → `roundScores[].meters` por jogador; RFEG →
`roundScores[].meters` do NextCaddy (passa pelo `build-rfegolf-rivals.js` como `mt`; o
`course.meters` do NC é UM tee para todas as categorias e não se usa); FCG → `gameTee.meters1_18`
(via `build-fcg-rivals.js`, `mt`); França → `ffgolf-rms9-tees.json` por série; Itália →
`campo.metros`; EGR → `lengthMeters` do ficheiro da prova; BlueGolf (WJGC/BJGT/FCG World/JWGC,
EOWAGR) → `yards` convertidas; England, Future Masters e as ~20 fontes do `jobfile.js` →
`divisions[].meters`/`metersTotal` e `rounds[].meters`.
Sem distância: WAGR, GJGL, DGV, OEGV, Doral, e as provas EGR «parciais» (só das fichas).
Irlanda, Rock League e COC têm `metrosPorConfirmar: true` (GolfGenius sem marca de conversão —
podem ser jardas). Cobertura no último ano: 51% das voltas (eram 17%).

### Regras do identity-matcher que os adapters têm de respeitar

- **Resultados só contam se o adapter também declarar o jogador em `players[]`**
  — `playerSourceKey` sem entidade correspondente é descartado em silêncio.
- Chaves `anon|{normname}` são tratadas como fracas mesmo em fontes fortes
  (vão para `sources._secondary` como `{sid}-anon`).
- Juniores sem nenhum torneio agregado são dropped (`droppedNoTourn`).

### rfegolf-rivals.json — 3 fontes espanholas num só ficheiro

`scripts/build-rfegolf-rivals.js` consolida: **lgs** (LiveGolfScoring),
**nc{id}_{cat}** (NextCaddy) e **rfeg{compId}_{cat}_{sexo}** (microsite
rfegolf.es — blocos de `results` dos `rfegolf-resultats/*.json`, incl. blocos
mitarjeta com lic+dob+club+holeScores). Dedup de gémeos via
`rfegolf-lgs-twins.json`: compIds em `twins` são saltados (versão LGS ganha) e
lgsIds em `lgsSuppressed` são removidos (versão mitarjeta, mais rica, ganha).
⚠ **No `update-spain.yml`, `build-lgs-twins.js` corre ANTES de
`build-rfegolf-rivals.js`** — inverter a ordem faria o rivals usar twins do run
anterior. O `build-lgs-twins` casa pelo nome+ano e, para os que sobram, pelo
plantel (≥ 0,85, ≤ 7 dias — a RFEG dá nomes diferentes ao mesmo evento em cada
plataforma); depende das datas do LGS certas (`enrich-lgs-dates.js` relê as que
ficaram fora do `dateRange`).

**Uma linha por jogador e prova** (31/10/2026): o NextCaddy e o golfdirecto
publicam a mesma volta em várias classificações (Scratch + Hándicap, escalão +
geral Juvenil/Sub-18/Sub-25). `scripts/lib/uma-categoria.js` deixa cada jogador
numa só: scratch antes de hándicap, escalão mais específico, posições da fonte
(no `build-rfegolf-rivals` e no `build-fcg-rivals`). O id NextCaddy é
`nc{tour}_{escalão}_{m|f}_{sc|hcp}` — sem o sexo, «Scratch Alevín Masculino» e
«… Femenino» colidiam e a última apagava a outra. A linha que fica ganha os
campos que só a repetida tinha (cartões, nascimento, clube); a posição não.

### Provas repetidas — fundir, nunca só apagar (01/11/2026)

A mesma prova publicada 2× (EGR com dois ids; Evian no `evianjc` e na FFG;
Orange Bowl no `job` e no WAGR; FFG com a mesma volta em duas competições;
golfdirecto + PDF da FVG) passa a ser uma só em
`scripts/aggregator/util/fundir-torneios.js`, logo depois do identity-matcher.
Pedido da Mariana: «merge as entradas repetidas para ficar com toda a
informação disponível».

- **Quando são a mesma:** datas a ≤ 3 dias, ≥ 3 jogadores (mesmo `juniorId`)
  com as MESMAS pancadas (total e voltas comuns) em ≥ 90 % dos comparáveis.
  Com nº de voltas diferente só contam as voltas comuns, não o total (Aisha Wu
  na Berlin 2026: 85 no EGR, 85+56 no GJGL — era isso que a deixava separada).
  **Gémeo declarado pela fonte** (03/11/2026): um PDF regional espanhol que o
  `build-rfegolf-rivals.js` marca `gemeoDe` (jogo do golfdirecto/NextCaddy — antes
  saía inteiro, agora entra marcado e a /rfeg não o conta) funde com 1 cartão igual
  e ≥ 50 % a bater (escalões de 2 jogadoras, gralhas no PDF). A marca pode errar —
  o Laukariz 2025 não é o Puntuable da véspera (0 cartões iguais) e fica à parte.
  Na FPG, a mesma prova em `pull-torneios` e `jovens_` fica a mais rica completada
  pela outra (`completarCopia` em `sources/fpg.js`); o EGR removido pelo
  `egr-dedup` só perde os pontos do evento (clube e país vêm das fichas EGR).
  Voltas diferentes no mesmo dia (9 buracos de manhã e de tarde) têm pancadas
  diferentes e não se tocam.
- **Qual fica:** fonte dedicada > federação > EGR/WAGR; em empate,
  a com mais voltas (golfdirecto publica «Ronda 1» e «Ronda 3» à parte — as
  posições finais estão na segunda), depois a com mais cartões buraco-a-buraco.
  Cada campo que lhe falta (posição, total,
  ±par, voltas, buracos, par/metros, campo, datas, ligações) vem das outras;
  quem só estava numa cópia passa para a principal, no flight dos colegas —
  se os colegas estão em vários escalões (o «Geral» do EGR sobre U14 e U18 do
  GJGL), fica num flight à parte «Geral Rapazes (EGR)»/«Geral Raparigas (EGR)»
  (sexo pelas fichas), sem escalão inventado. `extra.fundidoCom` lista as cópias.
- **Classificação transversal** (WJGC/EOWAGR «Boys WAGR» por cima dos
  escalões; FFG «Junior Series» por cima de «U16 et U14»): liga-se a provas que
  não se ligam entre si, ou o nome acaba em «WAGR» — só saem as linhas
  repetidas (enriquecendo a do escalão); quem só lá está fica.
- **Fonte rica partida por escalão no EGR** (Estonian Junior Open, GJGL): as
  cópias EGR fundem-se nela, não o contrário.
- Mesmo nome com outra ficha e as mesmas pancadas conta como o mesmo jogador
  — a linha funde-se e as duas fichas juntam-se (ver «Fichas duplas» abaixo).
- O que sobra no mesmo dia (~370 grupos em 01/11) tem pancadas diferentes e,
  revisto caso a caso, quase tudo é a mesma pessoa em provas de vários dias que
  se cruzam (UA Worlds e USKids local, R&A Boys e uma prova de fim de semana) ou
  datas erradas de uma das fontes — não são homónimos. Diagnóstico: por ficha,
  pares de provas de fontes diferentes cujas datas (início–fim) se sobrepõem.

### Fichas duplas e homónimos (01/11/2026)

`scripts/aggregator/util/juntar-fichas.js`, logo a seguir às provas repetidas
(passo «Fichas duplas juntas» no log). Junta duas fichas só com PROVA:
- o mesmo nome com as MESMAS pancadas na mesma prova publicada 2× (Francisca
  Costa da FPG = a licença «E77995991» da FFG na Evian 2024; Marius Dupraz,
  Arthur Haghedooren, Maria Sueiro Nieves com duas licenças RFEG do mesmo sufixo);
- uma ficha só com licença «E…» da FFG (a FFG dá uma nova ao estrangeiro em
  cada prova) com o mesmo nome e nascimento de UMA ficha a sério — as outras
  «E…» com o mesmo nome e nascimento vão com ela (Louis Dirickx tinha 3).
Fica a ficha com mais provas; a chave da outra vai para o histórico da fonte
(`historicalLicenses`/`historicalFeds`/`historicalMemberIds`) e passa tudo o
que ela não tinha. O «(U18)» que a FFG cola ao nome sai no `ffgolf.js`.

**Homónimos do EGR:** o EGR distingue jogadores com o mesmo nome por uma marca
entre parênteses («Callum (ENG) Brown», «Callum (SCO) Brown», «Jack (RMS)
Turner»). O `normName` tira os parênteses, e 95 fichas juntavam pessoas
diferentes. Agora o identity-matcher veta (como o `notDuplicates`) juntar
entidades EGR do mesmo nome com marca diferente — 127 pares em 01/11. Quando o
próprio EGR mostra a mesma pessoa com e sem marca na mesma prova (Danny Lyne,
James Walsh), as mesmas pancadas voltam a juntá-las.

Casos à mão no `juniors-overrides.json` (01/11): Paul Martin n. 2009 (FFG
041933301) ≠ Paul Martin de Maisons-Laffitte (551742239) ≠ Paul-Antoine Martin
(514734273); Jack Smith US (USKids 574084) ≠ Jack Smith FR (4 provas de um dia
no mesmo dia nos dois lados do Atlântico); Jake Williams US ≠ o do EGR (Welsh
Closed); Isabel Sirel com três datas de nascimento na GolfBox = uma só.
⚠ No `notDuplicates`, uma regra com mais de 2 chaves veta TODOS os pares entre
elas (também entre as do mesmo lado) — escrever pares.

**Datas do LiveGolfScoring:** em 46 de 72 provas o `dateIso` é o ÚLTIMO dia
(«25 junio - 27 junio» → 2025-06-27). O `sources/rfeg.js` usa o primeiro dia
do `dateRange` (`datasDoIntervalo`, com `endDate`); sem isto o Campeonato de
España Alevín caía em cima do Nacional de Jovens Sub-12 e o Raul Pazos e a
Sabrina Crisóstomo pareciam dois. O `rfegolf-rivals.json` em si não mudou.

O adapter `rfeg` resolve resultados **sem licença** (todo o LGS + blocos
nativos do microsite) por lookup de nome normalizado contra `spain.byName`
(nomes ambíguos ficam fora), com fallback `anon|`. Sem isto, os torneios LGS
existiam no kids2 mas não creditavam nenhum jogador. Jogadores vistos em
resultados mas fora do roster ganham RawPlayer próprio (com dob/club quando o
mitarjeta os traz).

### Veto pela idade e fichas sem país (12/11/2026)

O Santiago Dias português (FPG 42908, n. 2012) estava junto a um USKids
brasileiro com o mesmo nome (610461, Boys 6 & Under em 2024, n. 2018). A ponte
era a ficha do Champion of Champions 2023, **sem país nem data**: o passo 5
aceitava «um dos países em falta» e ligava-a aos dois. Agora, no
`identity-matcher.js`:

- **Veto pela idade no `tryUnion`** (`anosIncompativeis`): dois grupos cujos
  anos de nascimento certos (data exacta, ou o intervalo dos escalões USKids)
  ficam a 2+ anos nunca se juntam. As estimativas (GJGL `birthYearEst`, anos de
  rankings) não contam. O `forceMerge` continua a passar por cima.
- **Fichas sem país nem nascimento (`semIdentidade`) ligam-se no passo 5a**,
  depois das outras, a todos os homónimos como antes, mas por esta ordem:
  primeiro o grupo que já tem outra ficha da MESMA fonte (outra edição da prova)
  e depois o maior. Assim, quando o veto só deixa ligar a um, fica no certo.
- ⚠ Deixar sozinhas as fichas ambíguas (1.ª tentativa) partia 73 fichas certas
  (Dmitrii perdia o EOWAGR/WJGC): muitas uniões só se completam depois, no
  forceMerge e no passo 5.9.
- Mudaram 6 fichas: Santiago Dias, Connor Wilson, Miguel Freitas, Santiago
  Concha, Oliver Smith (o fed 45647, n. 2008, saiu da ficha britânica; ficou o
  51612, n. 2013, ligado só pelo nome) e Michael Egan. Teste em
  `identity-matcher.test.js`.

### UI kids2 — checklist ao adicionar uma fonte

1. `Kids2SourceKey` + `SOURCE_PILLS` em `KIDS2Page.tsx` e `SourceKey` em `kids2/Sidebar.tsx` (o filtro para fontes fracas funciona via `tournament.sourceId`, sem mais código).
2. Token `--source-{id}` em `tokens.css` + `SOURCE_COLORS`/`SOURCE_LABELS` no `kids2/components/EvolutionChart.tsx`.
3. Matcher de domínio em `kids2/tournamentLinks.ts` (nota: `eg-*.golfgenius.com` → england tem de vir ANTES do matcher genérico `golfgenius.com` → doral).
4. Paths de trigger no `build-juniors.yml` (o workflow NÃO instala dependências: um adapter não pode precisar de `node_modules`).
5. Sanity: Manuel×Dmitrii = **7 confrontos** (EC26, Venice25, Venice26, QDL25, EOWAGR LTQ25, WJGC25, WJGC26).

### Limpeza de duplicados — `scripts/find-junior-duplicates.js` (2026-07-08)

**Limpeza de nomes no intake do matcher (2026-07-09):** `stripDupAbbrev()`
(`aggregator/util/names.js`) conserta nomes corrompidos "Jessica WangJ. Wang"
(o EGR e alguns leaderboards antigos colam nome completo + abreviatura na célula) antes do matching E
do display; o `normName` do agregador remove anotações entre parênteses
("(IRE)", "(AJ)", "(jr)") só para matching. Sem isto havia ~185 entidades
fantasma que nenhum merge apanhava.

O matcher é conservador de propósito, por isso sobram duplicados no canónico:
mesmo miúdo federado em 2 países (país difere → matcher recusa), nome abreviado
("J. Smith"), só 1 dos sobrenomes ("Tomás Silva" vs "Tomás Costa Silva"), nome
invertido ("Ziyang Guo" vs "Guo Ziyang"). O detector lê `juniors.json` +
shards de torneios e gera pares candidatos com score/evidência.

Sinais positivos: relação de nome (exacto/invertido/subset/inicial/prefixo/
sobrenome parcial) + mesma DOB (+35) + mesmo país (+10) + mesmo clube (+12) +
**sufixo RFEG igual** (+30 — mudar de clube muda o prefixo da licença mas os
últimos 6 dígitos mantêm-se, ex: LV60968059↔LV70968059; gera `preferStrongKey`
+ `manualHistoricalIds` automáticos no snippet) + **nome raro** (+15,
2026-07-09 — nome exacto/invertido cujo multiset de tokens só existe nas 2
entidades do par em TODO o corpus E com ≥1 token raro, visto em ≤3 juniores,
ex: "Bernardini"; um "João Silva" que por acaso só aparece 2× NÃO conta porque
os tokens são comuns). Com DOB igual OU nome raro, país diferente NÃO penaliza
(é o caso multi-país/2-bandeiras que procuramos: miúdos com pais de
nacionalidades diferentes escolhem a bandeira consoante o torneio — caso
Victor Bernardini FR↔BE, fundido nessa passagem). Sinais negativos/kill: sexo
diferente, DOB exacta diferente, **escalão impossível** (dos flights jogados —
ageMax + ano — infere-se o ano de nascimento mínimo; jogar para cima é
permitido, para baixo não), e **co-ocorrência no mesmo flight do mesmo torneio**
(lado a lado na leaderboard → 2 pessoas; `--include-coplay` desactiva). Mesmo
torneio em flights diferentes = −15 + flag (irmãos?). Chaves fortes
conflituantes na mesma fonte sem sufixo RFEG igual = −25 + flag.

**Ambiguidade:** se um junior aparece em vários pares (ex: "Pablo Garcia" bate
com 3 nomes completos), todos os seus pares ficam marcados ambíguos → só
revisão manual, nunca auto-merge.

**Auto-merge (`--apply`):** candidatos com CERTEZA (nome exacto/invertido/
contido + mesma DOB, ou sufixo RFEG igual, ou **nome raro** — este último nunca
em pares ambíguos) ou corroborados (mesmo clube/país + score ≥ `--merge-min`,
default 55), sem ambiguidade nem flags, são acrescentados ao `forceMerge` do
`juniors-overrides.json` com `"auto": true`. Primeira passagem 2026-07-08: 221
merges aplicados (17195→16952 juniores), 9/9 sanity. Segunda passagem
2026-07-09 (com nome raro, pós-EGR): 208 merges (22373→22165), 9/9 sanity.

```bash
node scripts/find-junior-duplicates.js                # relatório (score ≥45)
node scripts/find-junior-duplicates.js --apply        # aplicar merges seguros
node scripts/find-junior-duplicates.js --player gao   # filtrar por nome
```

Outputs: `reports/duplicate-candidates.{json,html}` + `proposed-merges.json`
(gitignored). O HTML é o fluxo de revisão dos restantes: cada card tem 2
snippets prontos a copiar — ✅ mesma pessoa → `forceMerge`; ❌ pessoas
diferentes → **`notDuplicates`** (lista no `juniors-overrides.json`, formato
`{sourceKeys:[a,b], reason}`) que suprime a sugestão em runs futuros **e, desde
2026-08-14, é também um VETO no identity-matcher** (o `tryUnion` recusa juntar
grupos que ponham um par listado na mesma entidade; `forceMerge` explícito
continua a ganhar) — usado para desfazer fusões automáticas de homónimos, ex:
o "Luis Maier" do Doral ≠ Luis Maier DE do USKids (confirmado pelo próprio:
há 3 miúdos DE com este nome no mesmo escalão). Ciclo:
`aggregator/index.js` → detector → rever HTML → colar overrides → repetir.
Pares já cobertos por `forceMerge`/`notDuplicates` nunca são re-sugeridos.
Testes: `scripts/find-junior-duplicates.test.js` (vitest apanha
`scripts/**/*.test.js`).

