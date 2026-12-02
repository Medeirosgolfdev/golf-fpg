# kids2 — KIDSdataLoader e agregador de juniores — parte 3 de 4

> Parte de [kids2-agregador.md](../kids2-agregador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Ano de nascimento CERTO sem data (2026-11-03)

Fontes que publicam só o ANO (Federgolf — ranking juvenil; GolfBox) entram com
`dobRange` de um ano inteiro. Sem data completa, o `buildJunior` guarda esse ano em
`junior.birthYear` (+ `birthYearSource`); o `juniors-scout.json` leva-o em `y`, e
`src/data/kidsDob.ts` usa-o como ano LIDO (pílula na cor do escalão), por cima da
estimativa dos escalões USKids (`ne`, a vermelho). Antes perdia-se: os italianos do
Venice Open apareciam estimados apesar de a FIG dar o ano. Ordem: `d` > `y` > `ne`.
⚠ Só fontes que PUBLICAM o ano: Federgolf (`extra.anosNascimento`) e as com
`extra.birthYear` (GolfBox…), nunca a GJGL (`birthYearEst`, estimado) nem a EGR; e o
scout não dá `y` se contradiz os escalões USKids (`ne`) — sinal de duas pessoas na
mesma ficha (caso Paul Berger, «2015» a jogar Boys 12). Também o `hcpJogo` dos
condados ingleses entra no `hcpHistory` (source `hcp-jogo`, não é o HI).

**HCP com data para o SD:** a Federgolf põe o `indice` de cada prova no `hcpHistory`
(source `fig`); o scout leva `hh` (até 6 `[data, hcp]`, também o RFEG oficial) e
`kidsDob.hcpAt` dá o mais perto da data do torneio (≤183 dias) a quem não tem
`hcpExact` — o `SDPill` pinta o SD com ele (Venice Open 2026: 20 de 31; antes só o Manuel).

**HCP de cada prova em todas as fontes (03/11/2026):** peça comum
`util/hcp-historico.js` (`criarHistorico(source)` → `registar(chave, data, hcp, prova)` e
`aplicar(players, chavesDe)`) — rfeg, fcg (golfdirecto, `hcpExact`) e gjgl. O
`util/jobfile.js` passa a guardar o `hcp` (índice) que as fontes JobFile publicam por
jogador: DGV (7 287), EJT (3 200), EJO, EYM, Evian, AV Trophy, EATC/EBTC/EGTC, ELG,
Faldo Madeira — antes só o `hcpJogo` dos condados. Juniores com HCP datado
14 791 → 18 442 (61 872 pontos). Teste: `util/hcp-historico.test.js`. Fonte nova com HCP
por prova → `criarHistorico`, nunca guardar só o último.

**HCP de cada prova espanhola (03/11/2026):** o `sources/rfeg.js` guarda no
`hcpHistory` (source `rfeg`, com a data e o nome da prova) o HCP que cada classificação
traz (RFEG, Basco, Navarra, CLM, Rioja, NextCaddy — o NextCaddy deixa os «+N» de fora)
e o das listas de inscritos `rfegolf-resultats/*.json` (admitidos e convidados), que
cobrem as provas que ficam no Kids 2 pela gémea do LiveGolfScoring, sem HCP. É o índice
WHS do jogador — também dos estrangeiros (licença «XXXXX…» → chave pelo nome). Antes só
ficava o último, sem data (Junes Chirband: 1 HCP → 3). 4021 jogadores; 14 791 juniores
com HCP datado no scout. Teste: `sources/rfeg-hcp-historico.test.js`.

**Só no ranking juvenil da Federgolf** (sem prova nos `federgolf/*.json`): o `fig.js`
acrescenta-os sem provas (`extra.soRanking`, com ano e clube). O passo 5b junta-os
à ÚNICA ficha italiana (alguma entidade com país IT) com esse nome, mesmo sexo e
ano compatível; sem ela não fazem ficha (fichas sem provas caem no passo 8).
Venice 2026: Orlando Borghi, Francesco Monosi e Michael Spivak ganharam ano e clube.

**Fichas manuais (`juniors-overrides.json` → `manualPlayers`, 03/11/2026):** para
quem interessa e ainda não jogou nada que as fontes tragam (os irmãos Pérez Granell,
inscritos no Spanish Open). Cada uma: `{ key, canonicalName, sex, country, club,
sources: { rfeg: { lic } }, reason }`. O `identity-matcher` (`fonteManual`) põe-nas
como fonte `manual` sem provas; o matcher, o `fundir-torneios` e o scout mantêm-nas
mesmo com 0 provas. Com licença RFEG: id `r<licença>`, `sources.rfeg.manual` e o
`scrape-federados-es.js` inclui-as sempre no âmbito → hándicap oficial actualizado
sozinho (para uma licença nova já: `--lics A,B --max-dias 0`). Quando os resultados
chegarem, junta-as um `forceMerge` (`manual:<key>` + `uskids:<id>`) ou o nome + país.
Também levam `dob` e `club` de um registo oficial que não é fonte — com um
`forceMerge` para a ficha existente, a data entra e o clube passa à frente (`primary`).
Suecos: o golfdata.se (ranking da federação, `sgfranking/Players_searchpage`, fichas
`players_startpage?PlayerID=N`) dá data e clube de quem joga provas do ranking (≈13+);
HCP sueco só no Min Golf, com login. Feito para Erik Groth, Henri Sandqvist Lidholm e
Junes Chirband (European Championship 2026).

**Raparigas e quem não está no member-history USKids:** sem memberId os resultados
caem no matcher e não há ficha (as raparigas do Venice ficaram sem seta). Testado a
03/11/2026 dar ficha a todos pelo nome + país (5,4 mil novas) e desfeito — ela não
as quer («as raparigas não me são relevantes»).

## Órfãs e cauda de duplicados (`find-orphan-duplicates.js`, 2026-09-18)

O `find-junior-duplicates.js` exige idade (quase nunca há DOB) e desconfia de países diferentes (cada fonte regista coisas diferentes: residência, licença, nacionalidade) — por isso não apanhava a cauda. O `scripts/find-orphan-duplicates.js` usa:
- **idade pelos escalões** (Boys 9 em 2023 → nasceu 2013-2014; intersecção de todas as participações) e **sexo pelos escalões**;
- vetos: **jogaram juntos** no mesmo torneio, ou **torneios diferentes no mesmo dia** (Michael Egan GB ≠ US);
- nome tolerante com regras aprendidas em amostras reais: contido só com o mesmo 1.º nome; variante só com todos os apelidos do curto no longo e 1.º nome = diminutivo ou 1 letra (só se um dos dois for raro); variantes com países diferentes ou nomes do leste asiático não; nome curto a acabar num nome próprio comum ("Juan Pablo") não serve de dono; nomes muito comuns exigem mesmo país E idade;
- **candidato único** (fichas com historial: recíproco).

```bash
node scripts/find-orphan-duplicates.js            # só órfãs (1 torneio), relatório
node scripts/find-orphan-duplicates.js --todos    # todas as fichas
node scripts/find-orphan-duplicates.js --todos --apply   # forte + média → forceMerge (auto)
```

1.ª aplicação (18/09): 413 junções + 10 reposições; 30.354 → 29.932 fichas; 0 junções perdidas (verificado contra o juniors.json da manhã; só o Michael Egan, errado, foi separado). **Tecto medido:** pares com nome compatível + idade/sexo compatíveis + nunca juntos = 736 em 30 mil fichas; 10.547 das 10.981 órfãs têm um nome que não se parece com nenhum outro — são miúdos de quem só temos 1 torneio, não duplicados. Cruzar pelos resultados (mesmas pancadas na mesma semana) foi testado e **descartado**: sem cartões buraco a buraco dos dois lados, coincidências ao acaso (Doral 2022 ≡ Mexico City 2022).

Correcções na fonte do mesmo dia: UA Worlds com país da `location`; FFG com licenças `E…` juntas por estrangeiro e sem FR assumido; `normName` trata `’ ‘ ´ ʼ` como `'`.

## EGR — fichas de jogador (2026-09-18)

`node scripts/scrape-egr.js --players --skip-existing --concurrency 3 --id <ids>` → `public/data/egr/players/egr_{id}.json`. A ficha traz os eventos da **janela do ranking (~2 anos)**, não a carreira toda (Felix Dietz: 8 na ficha, 13 nos nossos eventos). O `sources/egr.js` junta-os: evento que não scrapámos entra como **torneio parcial** (`extra.parcial`, só os jogadores com ficha; posição + voltas). Chave do jogador = nome+país, igual às classificações (confirmado).
1.ª corrida: U12+U14 do ranking (gerações 2012-2015; o `birthYear` só existe em ~10%) — 2.985 fichas, ~40 min; 1.098 fichas existentes ganharam 2.389 participações, 181 órfãs deixaram de o ser, +441 miúdos que não tínhamos, 591 torneios parciais; 0 junções perdidas. 2.ª corrida: todos os 9.696 jogadores dos nossos eventos EGR (`--ids-file ids.txt` — a linha de comando do Windows não aguenta ~7 mil ids): 10.282 fichas, 4.547 fichas ganharam 18.150 participações, 606 órfãs resolvidas, 0 junções perdidas; ~6 min a 3 em paralelo.

## EGR — eventos antigos (2026-09-19)

As classificações dos eventos EGR continuam publicadas depois dos 2 anos (só os pontos caducam). Calendário por ano: `/events/search?date[year]=Y` (o de 2018 dá HTTP 500 — o `scrape-egr.js` agora salta o ano e continua). `--events --year 2019 … --year 2024 --skip-existing`: +1.864 eventos juvenis (934 → 2.798); 37.859 fichas; 5.759 fichas existentes ganharam 27.857 participações; 892 órfãs resolvidas; 0 junções perdidas.

## Fontes Swiss Golf (Suíça) e RBGF (Bélgica) — federações no GolfBox (2026-11-04)

Pedido dela: «traz as provas suíças de 2025 e 2026 para enriquecer os dados do EGR».
`scripts/scrape-golfbox-federacao.js --fed swissgolf|rbgf` lê o calendário GolfBox da federação (Swiss Golf customer 1085,
RBGF customer 22; época corrente e anterior), escolhe as provas juvenis individuais já jogadas (Junior
Tour, National Events U14, National Championships U10–U18, finais U10–U18; fora os
jogos por equipas contra regiões, acompanhantes, camps, indoor e U25) e reaproveita o
`scrapeOne` do `scrape-golfbox.js` → `public/data/{swissgolf|rbgf}/{competitionId}.json`
(JobFile) → adapters `sources/swissgolf.js` e `sources/rbgf.js`, os dois pelo `util/golfbox-federacao.js` (fonte FRACA: nome +
país; chave `gb{RefID}`). Só kids2 — não vai à `/major`. Federação nova no GolfBox = uma entrada em `FEDERACOES` + um adapter de 5 linhas.
- **Bálticos (\`baltico\`, 04/11/2026):** Letónia (federação, customer 911: BTA Latvijas Junioru golfa tūre e Latvian Junior Open) + Lithuanian Junior Open (a federação lituana não está no GolfBox; está no calendário do clube organizador, customer 884). Uma fonte pode ler vários calendários (\`calendarios\` em \`FEDERACOES\`) e tirar classes (\`classesFora\`: «Neto» = net, «LGF Dāmas/Kungi» = adultos, «Autobuss»). 19 provas de 2025–26.
- **Irlanda (`irlanda`, 04/11/2026):** a Golf Ireland publica os campeonatos no GolfGenius (uma `/pages/{id}` por campeonato) e não tem directório público — a lista vem da EGR (eventos com país Ireland e link GolfGenius). `scripts/scrape-golf-ireland.js` usa o `runOne` do `scrape-golfgenius-node.js` com duas opções novas: `outDir` (grava em `public/data/irlanda/`, fora da /major) e `transform` (acerta o resultado ANTES da comparação com o disco: país pela EGR — o GolfGenius da Golf Ireland só mostra o clube e o leitor cairia em «US» —, sem país quando a EGR não o tem; fora as classes vazias e as «Best Net»; o sexo vem do nome do campeonato quando a classe não o diz). As provas de 2026 na plataforma «GolfHub» (`golfhub.golfgenius.com/events/{uuid}`) resolvem-se pela API pública `api.golfhub.golfgenius.com/api/v1/events/{uuid}` (campo `gg_portal_url` → redirecciona para a página clássica `/pages/{id}`); a lista completa de eventos do hub e as voltas/cartões da GolfHub pedem login. HCP de jogo: as classes «Best Net/Nett» dão Gross − Net (dividido pelas voltas; só um inteiro plausível) → `hcpJogo`, como nos condados ingleses. O «Flogas Order of Merit» do topgolfer.ie é de ADULTOS (Junior/Senior Scratch Cups = categorias de handicap, não idade) — não entra. Corre no workflow das federações.
- **Noruega, Finlândia, Polónia (`ngf`, `sgl`, `stars5`, 04/11/2026):** GolfBox — Norges Golfforbund (customer 18: Srixon Tour U19 e Junior NM por pancadas; fora o Jr NM Match, Future Camps, Winter Open), Suomen Golfliitto (332: FootJoy Finnish Junior Tour, Junior SM, Finnish International Junior U14/U16, qualificação do JR SM; fora reikäpeli, Challenge/Haastaja, simulador, short course e o GJG, que já vem pela gjgl) e o 5 Stars Junior Cup by Adrian Meronk (2299; fora a «HCP klasa»). O `parseDivGolfbox` lê «Gutter/Jenter 16-19 år», «G19-klassen», «Tytöt-18», «Man/Woman». 15 + 22 + 12 provas de 2025–26.
- **Áustria (`oegv`, 04/11/2026):** `scripts/scrape-oegv-nexxchange.js` — a página pública do torneio no golf.at (data, campo, par/SI) embute a classificação do **nexxchange** (`tournament.nexxchange.com/de/at/{ano}/{clube nt-club-nr}/{torneio}/live-score`, pública): separadores por classe («Burschen/Mädchen U14»), bandeira, jogador com o HANDICAP entre parênteses («Uraki Leo (-2,4)», plus em negativo), clube, voltas e total. O buraco a buraco (`…/live-score-hole-by-hole`) só traz a ÚLTIMA volta; os cartões completos não são públicos. Lista pela EGR (país Austria, link golf.at). 15 torneios (AJGT 1–5 e Final, Austrian Girls & Boys, Wiener Meisterschaften Jugend), 1653 resultados.
- **Escócia (`scottishgolf`, 04/11/2026):** `scripts/scrape-scottishgolf.js` (peças em `scripts/lib/scottishgolf.js`) — a API pública do scottishgolf.org (a mesma das páginas `tournament-leaderboard`): calendário do ano (`GetPastTournaments`, clubWebsiteId 1002; ⚠ os parâmetros vazios TÊM de ir na query), classificação (`GetTournamentLeaderboard`) e o cartão de cada volta (`GetRsScoreV2`: pancadas, par, jardas → metros; sem SI nem CR/Slope). Os 7 campeonatos juvenis em stroke play por TournamentId fixo: 7 Boys' Open, 5 Girls' Open (U18), 12/16 Boys'/Girls' Under 16 Open, 13/14 Boys'/Girls' Amateur (a fase de stroke play; em 2026 o match play partilha o TournamentId → sai pelo nome) e 15 Under 14 Open — misto desde 2024 (Gender «A»): o sexo sai do tee, o mais comprido é o dos rapazes. Girls' U16/U14 2023: as divisões «Leading U16/U14» dão o escalão e as posições recontam-se dentro de cada uma. `ClubCountry` = clube dos escoceses, país dos estrangeiros (`clubeDe`). Sem nascimento nem HCP — fonte fraca. Na API só há resultados desde 2023 (antes: outro sistema, `championships/#/competition/…`). A Junior Tour Scotland continua fora. Prova acabada e gravada não se volta a pedir.
- **Dinamarca (`dgu`, 04/11/2026):** Dansk Golf Union (GolfBox customer 15): Dormy Elite Tour (Drenge U22 / Piger) e a Finale, o DM Juniorer (slagspil) e o Girls Only Tour (só a Mesterrække; a classe «GOT» não diz o sexo → `parseDiv` próprio). Fora o match play (hulspil), seniores, para-golf, as classes «Damer» e «WAGR» (vista repetida) e as filas A/B do Girls Only. Os adultos do U22 saem pelo ano de nascimento. 20 provas de 2025–26, 807 resultados.
- **Suécia (`sgf`, 04/11/2026):** SGF Juniortävlingar (customer 4) — só o nível nacional: Svenska Juniortouren Elit, a Final e o ANNIKA Invitational Europe (só raparigas; a classe não o diz → `parseDiv` próprio no `sources/sgf.js`). Fora as ~350 regionais (Juniortouren Div./Vinter), as taças de clubes e o match play (JSM Match, Nordic Junior Match). Classes «Pojkar»/«Flickor». 13 provas de 2025–26.
- **Bélgica (RBGF):** Junior U12 & U14, Junior Opens (54 buracos, 3 voltas de 18), National Juniors, Junior Masters, finais U12/U14. Fora: Interclubs (equipas), Bélgica × Países Baixos, Kids Tour (iniciação), canceladas e o Albert Vermeiren (fica na fonte `avtrophy`: o leitor salta tudo o que já está no `golfbox-scope.json`). Classes «Boys»/«Girls» = overall: sem idade, perdem para o escalão.

- O EGR já tinha ~140 provas suíças, só com o total de cada volta e quase sem U10/U12/U16.
  Esta fonte traz ano de nascimento, clube, HCP do dia (→ `hcpHistory`), cartões buraco a
  buraco, par/SI/CR/Slope; o dedup genérico do EGR (`util/egr-dedup.js`) tira a versão EGR.
- No Junior Tour o U16 repete os miúdos do U18 e nos Nacionais o U12 repete o U14: os
  ficheiros guardam as classes como vêm; o `umaDivisaoPorJogador` do `jobfile.js` deixa
  cada miúdo no escalão mais específico.
- **EGR: juntar, não apagar (04/11/2026, pedido dela).** Quando o dedup do EGR tira um evento porque outra fonte já o traz, a prova que fica guarda-o em `extra.egr` (sourceKey, nome, link) e ganha o link «European Golf Rankings»; o filtro «EGR» do Kids 2 conta-a. Cada prova liga também ao evento na federação/organizador de onde vem (`collectLinks` do `jobfile.js`: link por classe; sem ele, o do evento — Faldo/Evian no GolfGenius; o Evian antigo «(trnId N)» vira a página FFG real pelo `ffgolf-resultats-index.json`; `linkSite` dá o nome da federação, «Swiss Golf»/«RBGF Bélgica» em vez de «golfbox.dk»). Na página `/egr`, os eventos que a EGR foi buscar ao GolfBox e que nós lemos inteiros (Suíça, Bélgica, Albert Vermeiren, Estonian Junior Open…) mostram o ficheiro completo (cartões, clube, HCP, draw): `scripts/build-egr-fontes-ricas.js` (prebuild, gitignored) → `egr/egr-fontes-ricas.json` {id EGR → ficheiro + classes}; além do nº GolfBox, usa `egr/egr-cobertos.json` (gravado pelo agregador: evento EGR → fonte + chave da prova que o cobre) para as fontes em JobFile — DGV, Faldo, Evian, condados ingleses, JOB; FFG, FIG, RFEG e England (formatos próprios) ficam com os totais, lido em `src/pages/egr/egrCircuit.tsx`. A classe escolhe-se pelos JOGADORES em comum (o «U18» da EGR é muitas vezes o campo todo; o «U16/U14» junta duas classes); menos de metade em comum → fica com os totais. 94 eventos ligados; 3 suíços de 2025 em que a EGR aponta para a competição errada ficam com os totais.
- Workflow `update-golfbox-federacoes.yml` (as duas federações; segunda 06:30 UTC, só de Abril a Novembro — 1× por semana chega, decisão dela). Pedidos um a um, pausa de 2 s.

