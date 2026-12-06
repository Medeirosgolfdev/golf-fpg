# França (FFG) e Espanha — categorias e torneios por jogador — parte 2 de 2

> Parte de [ffg-rfeg.md](../ffg-rfeg.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Espanha — guardas dos scrapers (2026-10-20)

As fontes espanholas respondem às vezes 200 com lixo (listas vazias, páginas de
erro). Regras actuais (`update-spain.yml` trata o exit 2 de todos):
- **`scrape-nextcaddy.js --discover`**: 0 tours, ou menos de metade do scope em
  disco → o scope NÃO é regravado (o scrape a seguir usa o anterior), exit 2.
  Por torneio: um `nextcaddy/{id}.json` com >30% menos jogadores
  (classificação + inscritos) não substitui o do disco. Exit 1 se todos falharam,
  2 se nada foi gravado.
- **`scrape-rfeg-competiciones.js`** (30/10/2026, substitui o discovery e o
  scraper do microsite antigo, arquivados em `scripts/_archive/rfegolf-site-antigo/`):
  calendário vazio = ERRO (a página mudou); perda >50% de inscritos recusada;
  sem inscritos novos ficam os que estavam; resultados e palmarés nunca se
  tocam. Exit 1 se tudo falhou, 2 se nada gravado.
- **`scrape-livegolfscoring.js`** (>30% menos entradas) e
  **`scrape-nextcaddy-horarios.js`** (horários com <70% dos jogadores já
  guardados) também já não regravam por cima; os dois e os `enrich-lgs-*`
  passaram a devolver 1/2 em vez de acabar sempre em 0.
- Os builders (`build-rfegolf-index`, `build-licencia-*-lookup`, `build-lgs-twins`,
  `build-fcg-rivals`, `build-spain-player-tournaments`, `build-spain-players-export`,
  `build-rfegolf-rivals`, e na França o `build-france-players`) recusam gravar um
  ficheiro com menos de metade dos bytes do anterior: `::error::` e exit 1
  (`--force` para gravar).
`--force` passa todas estas guardas.

## Espanha — hándicap oficial e rankings RFEG (2026-10-22)

Pedido da Mariana: «quero acompanhar os espanhóis» — o hándicap actual e o lugar
nos rankings da RFEG dos juniores espanhóis que jogam contra o Manuel. Refeito
sobre o main a partir do ramo nunca juntado `claude/eloquent-goldberg-ykatma`
(26/06), que lia o site ANTIGO (`serviciohandicap.aspx`, `RankingList.aspx`):
**em Set/2026 a RFEG mudou para WordPress e esses endereços redireccionam para
a página inicial.** Fontes actuais (públicas, sem cookies):

- **Hándicap:** `GET https://rfegolf.es/wp-json/handicap-search/v1/search?q=<licença|nome>&size=20`
  (o buscador de `rfegolf.es/aprende-mejora/consulta-handicap`). JSON com
  `guid_licence`, `full_name`, `handicap`, `date_hdc_updated_at`, `enum_gender`,
  `club_title`. Sem data de nascimento. Pesquisa aproximada (pode devolver
  licenças parecidas) e responde **429** a pesquisas seguidas.
- **Rankings:** lista em `rfegolf.es/competiciones/rankings-golf?rk_anio=&rk_comite=&rk_pagina=`
  (Juvenil = 9239; 24 cartões por página com id, título, data e PDF); as linhas
  vêm do botão «CSV»: `POST wp-admin/admin-ajax.php` `action=eqf_rankings_csv`
  + `nonce` (o `eqfRankings.nonce` da página da lista) + `ranking_id` →
  `{posicion, nombre, puntos}`. **A licença, a categoria (B/A/I/C) e a idade só
  estão no PDF** dos rankings juvenis (os de Sub-18/Boy não as têm) — lidas com
  o `pdf-parse` e casadas pelo nome do «CSV».

Scripts (lib partilhada `scripts/lib/rfeg-web.js`):
- **`scrape-rfeg-ranking.js`** → `public/data/rfeg-rankings/{ano}_{id}_{slug}.json`
  + `rfeg-rankings-index.json`. Por omissão Comité Juvenil do ano corrente
  (`--years`, `--comites juvenil,masculino…`). O id do post no nome acabou com a
  colisão de 26/06 (slug cortado aos 48 caracteres: Zona 6/8/9 M×F gravavam-se
  uns por cima dos outros); os 42 ficheiros antigos (`cb300750e7`) saíram.
- **Pesquisa de hándicap da RFEG bloqueada desde 01/12/2026** (HTTP 403 a todos os pedidos automáticos, do GitHub e de casa; não se contorna): quando TODOS os pedidos dão 403 e nenhum responde, o `scrape-federados-es.js` deixa um `::warning::` e sai com 2, sem regravar o `rfeg-hcp.json` — a action fica verde com aviso amarelo e volta a ler sozinha quando a RFEG levantar o bloqueio (06/12/2026). 403 só nalguns, ou outro erro, continua vermelho.
- **`scrape-federados-es.js`** → `public/data/rfeg-hcp.json` (`byLicencia`, chave =
  licença pedida). **Não enriquece as ~17 mil licenças** (o `--enrich` de 26/06
  parou aos 500): só os juniores do kids2 com licença RFEG nascidos 2010–2018
  (sem data: escalão Benjamín/Alevín/Infantil/Cadete) ou que já jogaram com o
  Manuel, mais as licenças dos rankings casadas por nome — ~1,1 mil pedidos, um
  de cada vez (pausa 1,2 s; 429 → espera e pára à 4.ª). Salta o que consultou
  há < 6 dias (`--max-dias`), grava a cada 100 e é aditivo.
- **Casamento** (`scripts/lib/rfeg-oficial.js`, o MESMO no scraper e no
  agregador): licença igual → mesmos 6 dígitos finais (mudança de clube; no
  hándicap também tem de haver nome compatível) → só para fichas SEM licença
  RFEG: nome (todas as palavras do kids2 no nome do ranking, ≥2) + ano de
  nascimento = ano do ranking − EDAD + mesmo sexo + um só candidato. Guardas:
  com data de nascimento e EDAD, >1 ano de diferença anula até o casamento por
  licença (num Sub-12 nunca aparece um adulto, nem um cadete); hándicap com o
  sexo trocado não entra; nunca se casa hándicap só pelo nome (sem idade).
- **Agregador** `util/rfeg-oficial.js` (corre depois do matcher, só enriquece):
  `junior.rfegOficial = { lic, hcp, hcpData, hcpClube, hcpVia }`. O `util/scout.js`
  prefere o hándicap oficial da RFEG ao da última inscrição (`h`, com
  `hr: [hcp, data]`).
- **O lugar nos rankings juvenis NÃO se mostra nem se guarda** (02/11/2026, a
  Mariana: «está parado, não serve de nada»): são rankings de pontos por
  participar, de zona, misturam os 11 aos 16 anos e a RFEG publica-os até Maio
  — punham o Dmitrii (HCP 0.3) atrás de jogadores de HCP 7. Saíram a coluna
  «Rk RFEG» do Scout e as pills da ficha do kids2. Os rankings ficam só para
  achar a licença (e por ela o hándicap) de quem não a tem, e na página /rfeg.
- **Interface:** Scout dos circuitos — tooltip do HCP com «oficial … actualizado
  a»; ficha do kids2 (`HeroIdentity`) — pill do HCP RFEG com a data.
- Workflow `update-rfeg-rankings.yml` (terça 05:00 UTC) → agregador → push.
  Testes: `scripts/lib/rfeg-oficial.test.js`.

## Espanha — provas da RFEG no site novo (2026-10-30)

O microsite antigo (`CompetenciaPaginas/*.aspx`) morreu em Set/2026: redirecciona
para a página inicial (403 a partir do GitHub). A 12/10 o scraper antigo gravou
a página inicial como prova «ok»; a 19/10 o erro por cima (9 provas repostas).

**`scripts/scrape-rfeg-competiciones.js`** (corre no `update-spain.yml`):
1. Calendário `rfegolf.es/competiciones/calendario-torneos?wpe_anyo=AAAA` (só o
   ano corrente e o seguinte); fica o comité juvenil + títulos juvenis.
2. Página `rfegolf.es/competicion/<slug>`: nome, datas de inscrição/competição,
   campo e ids GolfBox das fases (`data-cid`).
3. GolfBox espanhol `scores.golfbox.es` (handlers iguais aos do
   `scrape-golfbox.js`): tipo da prova e **inscritos** (`GetPlayers`) com
   licença, nascimento completo, clube, HCP (−20000 = +2,0, confirmado contra o
   hándicap oficial) e país ISO-2.

Grava `rfegolf-resultats/{compId}.json` no formato de sempre. Prova que já
existia (mesmo nome+ano, ou nome-base + mesmo dia) → actualiza esse ficheiro
(mantém compId, nome, categoria, estilo, palmarés e resultados). Prova nova →
compId = id do post WordPress (6 dígitos; os CompId antigos têm 5).

- **Os leaderboards do GolfBox da RFEG vêm vazios** (Sub-16/Sub-18 2026): os
  resultados continuam no mitarjeta/LGS. O GolfBox serve para os inscritos.
- A /rfeg só mostra provas com inscritos ou resultados — as de 2027 aparecem
  quando a RFEG abrir as inscrições.
- **LGS → mitarjeta.golf:** `rfegolf.livegolfscoring.es` responde 301 para
  `mitarjeta.golf` desde Out/2026; o `enrich-lgs-dates` segue o redirect e tira
  o ano do nome quando a página não o traz (Interclubes, Adaptado).
- **`meta.dateIso` do LGS = 1.º dia da prova** (02/11/2026): as provas lidas
  antes de Out/2026 tinham o último (183 de 295; «25 junio - 27 junio» com
  27/06), e o Campeonato de España Alevín caía em cima do Nacional Sub-12 da
  FPG. O `enrich-lgs-dates` corrige sem rede a data que está dentro do
  intervalo mas não é o 1.º dia; a conta vive em `scripts/lib/lgs-datas.js`
  (também a usa o agregador). Depois: `build-rfegolf-index` → `build-lgs-twins`
  → `build-spain-*` → `build-rfegolf-rivals` → agregador.
- `build-lgs-twins` ignora a edição em numeração romana ao casar nomes
  («XIV Memorial Blanca Mayor» RFEG = «Memorial Blanca Mayor» LGS).

## Espanha — federações regionais (2026-10-30)

- **Catalunha (FCG) e Galiza (FGG) → golfdirecto**, um só scraper
  (`scrape-fcg.js`). Listas: `discover-fcg-scope.js` (catgolf.com) e
  `discover-fgg-scope.js` (`fggolf.com/torneos.aspx`, só juvenis, acumula
  épocas). **API: `/api/v2/public/`** desde ~14/09/2026 (o `/web/home/` dá 404).
  A FGG repete cada escalão em Scratch/Hándicap/General — o scraper deixa cada
  jogador só na primeira (Scratch). Organizador = `game.tournament.clientName`;
  séries `fgg-*` no agregador. Prova sem jogadores não entra no índice.
- **Valência (FGCV)** → `scrape-fgcv.js` (PDFs Mastergolf cifrados, decifrados
  pelas licenças dos inscritos).
- **País Basco (FVG)** → `scrape-fvg.js` (`public/data/fvg/{uuid}.json`).
  Calendário: `POST wp-admin/admin-ajax.php` `action=fvgolf_get_torneos_por_anyo&anyo=AAAA`.
  Resultados só em PDF, um programa por clube; lêem-se por coordenadas os
  formatos com cabeçalho «LICENCIA»+«NOMBRE»: federação (R1..R4 em ±par; par da
  volta = moda de (STRS−TOT)/voltas), Laukariz/Vizcaya e o dos clubes (total =
  último número da linha). PDFs em imagem e listas só de campeões ficam de fora.
- **Baleares, Aragão, Múrcia, Cantábria, Extremadura (e País Basco, Valência)
  no golfdirecto** → `discover-golfdirecto-scope.js`: lista oficial
  `api/v2/public/tournament/last?limit=100&offset=…&filter[gameStatus][0]=finished|scheduled&filter[profile]=official&filter[name]=…`
  (o filtro por cliente dá erro — filtra-se depois por `client._id`, ids em
  `CLIENTES`). Cada torneio = um jogo (`nextGame._id`).
  - **Voltas:** um jogo «Ronda 2» só traz o cartão dessa volta; as anteriores
    estão em `previous[].day.strokeNumber`. Quando a soma do `previous` dá o
    acumulado, o `previous` já inclui a volta do jogo (provas de 1 volta).
  - **Uma prova = uma entrada, mesmo com um jogo por volta** (12/11/2026): os jogos
    com o mesmo `tournamentId` (o índice já o guarda) são a mesma prova. Na /rfeg
    fica só o jogo com mais voltas (`juntarJogosGolfdirecto`, `data/rfeg/entries.ts`),
    que leva os ficheiros dos anteriores; ao abrir, `juntarVoltasFcg`
    (`data/fcgVoltas.ts`) dá a cada jogador o buraco a buraco das voltas anteriores
    — com o tee DESSE dia, que muda de volta para volta — e junta no fim quem não
    chegou à última (sem lugar, WD/«INC»). Guarda: só é «volta anterior» um jogo com
    menos voltas e ≥ metade do plantel em comum (jogos da mesma prova que sejam
    categorias diferentes ficam separados). O id do jogo escondido fica em
    `memberIds`: os links antigos abrem a prova. Casos a 12/11/2026: os dois
    campeonatos da Galiza (Infantil/Alevín/Benjamín e Sub 25/18/16).
  - **PDF regional que contém um pedaço vindo de outra fonte** (12/11/2026,
    `juntarContidosNoPdf`, `data/rfeg/entries.ts`): quando uma entrada do
    golfdirecto/NextCaddy é só uma parte da prova que o PDF da federação traz
    inteira (Copa Vasca 2025: PDF com os 67 jogadores; o golfdirecto só a «Jornada 2»
    dos 8 primeiros de cada categoria, sem cartões e com os mesmos totais), fica a
    entrada do PDF e a outra esconde-se dentro dela (`entradasContidas`; o link
    antigo abre a do PDF). Ao abrir, as divisões da escondida só entram — como abas
    «Cartões · …» — se trouxerem buraco a buraco que o PDF não tem. Guardas: a mesma
    federação (`organizer` ↔ `federation`), o dia dentro das datas do PDF, ≥ 5
    jogadores e ≥ 85 % deles no PDF, e o PDF com mais jogadores. É o inverso do gémeo
    abaixo (em que a outra fonte cobre o PDF e é o PDF que sai do índice).
  - **Gémeos com PDF** (`scripts/lib/golfdirecto-twins.js`): provas golfdirecto
    **ou NextCaddy** a ±1 dia com ≥75% das licenças do PDF → o PDF sai do índice
    e dos rivais. Entre dois PDFs regionais só no **mesmo dia** (`registar`): as
    jornadas dos Juegos Deportivos de Navarra e os Puntuables da FGCLM em dias
    seguidos têm os mesmos jogadores e não são a mesma prova.
    Nos rivais (`build-rfegolf-rivals`) só conta como gémea uma prova que entra
    no Kids 2 (`gemeo(…, aceitar)`): uma NextCaddy sem par fica de fora e não
    pode levar o PDF com ela (4.ª jornada JJDD Navarra 2026 × nc72447). E
    «Sub 21/25» no nome da prova não exclui os blocos regionais com `categoria`
    juvenil (I Puntuable CLM 2026, Campeonato de Navarra Sub-21 2025).
  - A Cantábria publica as provas sem classificação (0 jogadores).
- **Navarra (FNG), Castela-La Mancha (FGCLM), Rioja (FRG)** → `scrape-fed-pdfs.js`
  (`public/data/{fng,fgclm,frg}/{chave}.json`; só relê quando a lista de PDFs muda).
  - FNG: `fnavarragolf.com/campeonatos/clasificaciones/` — título + PDFs. Ficam
    Zonais da Zona 9, Campeonato Sub-21, Juegos Deportivos a 18 buracos; fora
    todas as Ligas (9/4 buracos; a de Verão são várias jornadas num título).
    Um título com PDFs de semanas diferentes divide-se em ficheiros `{chave}-{aaaammdd}`.
  - FGCLM: `fedgolfclm.com/wp-json/wp/v2/posts?categories=198` (Juvenil); os
    PDFs de resultados acabam em `-01-AAAA.pdf`. Os Puntuables IX/X 2026 só
    estão no live scoring `backend.torneodegolf.es/public-ranking/data?id=N`
    (cartões e nome completo, **sem licença**) — não ligado.
  - FRG: notícias «Puntuable Zonal» (`frgolf.es/wp-json`, PDFs nos shortcodes
    `url:https%3A…`). PDF da Rioja Alta **sem licença** (só nome). Uma notícia
    pode repetir os PDFs da anterior — cada PDF fica na primeira.
  - Leitor comum: `scripts/lib/pdf-classificacoes.js` (também o da FVG) —
    formatos FGCLM «Puesto Jugador … Golpes» com «+6 (78)», Navarra «Tot 1ª 2ª»,
    programa do Gorraiz («POS JUGADOR», colunas coladas), Medal Bruto do Zuasti.
    A scratch geral (vários escalões) divide-se por escalão e sexo.
- **Astúrias:** `fedegolfasturias.com` só tem inscritos e circulares; sem
  resultados por prova publicados (30/10/2026). O Zonal Galiza–Astúrias vem da FGG.
- **Andaluzia, Madrid, Canárias, Castela e Leão** → NextCaddy (alguns clubes da
  Navarra e o I Zonal Madrid–CLM também).
- Prova de 1 volta só com totais: o `TournamentDetail` mostra a aba
  «Classificação» (AccumulatedLB) em vez do Scorecard vazio.

### Mérite Jeunes — Index também dos não classificados (03/11/2026)

O `scrape-ffgolf-merite.js` só abria a ficha (com o «Index») dos classificados — 1 040
de 5 342 com índice. Agora abre também a dos **rapazes não classificados nascidos em
2010–2018** (~1 770 pedidos a mais por mês, no workflow mensal): Jean Imperiali, RANK
«-», tem 11.7. Raparigas não (decisão dela). O índice chega à ficha pelo
`france-players.json` (`merite.idx`, `month`) e pelo `util/hcp-listas.js`.
**No Kids 2 (04/11/2026):** o `sources/ffgolf.js` passa a ler do `france-players.json` o
`birthYear` da categoria do Mérite (`catSrc: "merite"`) como ano CERTO (`dobRange` do
ano + `extra.birthYear`) e o Index do Mérite no `hcpHistory` (source `ffg-merite`, dia 1
do mês). Antes não lia nenhum dos dois: os franceses do Venice/European tinham HCP e
nenhum ano. Anos certos no scout 1 713 → 5 679; 14 fichas duplas juntas pelo ano
(Arthur Malenfant tinha duas contas USKids). Teste: `sources/ffgolf-merite.test.js`. Quadro de
todas as fontes europeias de nascimento/HCP: [nascimento-hcp-europa.md](../nascimento-hcp-europa.md).

### Mérite Jeunes e Guide des golfs (pesquisa de 30/10/2026)

- **Mérite Jeunes** — `pages.ffgolf.org/merite/datas/jeunes/{messieurs|dames}/{AAAAMM}` (JSON, sem login, mensal desde 202411; 757 rapazes classificados em Out/2026, ~2,5 mil com os não classificados). Traz `CATEGORIE` (Poucet 1 … Minime 2), que é o **ano de nascimento exacto**, coisa que o portal de resultados não dá (ver «Categoria FFG de um jogador», acima, inferida). Ficha: `/merite/merite_details/{AAAAMM}/jeunes?h={CODE}` (index FFG e Moy.SSS por prova).
- **SSS que a FFG usou numa prova** = média das voltas − Moy.SSS da ficha. Ricardo Castro Ferreira (Out/2026): GPJ PIF 1 68,9 (CR RMS9 67,9), PIF 2 70,0 (68,0), PIF 3 69,0 (67,0), PIF 5 2025 65,5 (64,5) — 1 a 2 pancadas acima do CR, ou seja a FFG aplicou PCC nesses dias. É a mesma ordem do +1/+2 que aparece nos SD importados pela FPG.
- **Guide des golfs** — `guidegolfs.ffgolf.org/fcapi/golfs/…` (calculadora de handicap de jogo): Slope/SSS/par de cada repère normal de todos os campos franceses, por sexo. Os repères das provas jovens não estão lá (só no RMS9).
- Endereços e exemplos em `docs/links-conhecidos.html`.

**Ligado ao site (30/10/2026)** — `scripts/scrape-ffgolf-merite.js` (workflow `update-ffgolf-merite.yml`, dias 6 e 12):
- `public/data/ffgolf-merite-jeunes.json`: `players` por `sexo|APELIDO|NOME` (escalão, `by` = ano de nascimento = ano do mês − idade do escalão, lugar, médias, index da ficha) e `rows` (trnId → jogador → voltas + Moy.SSS). Aditivo: o que sai da janela de 12 meses fica. `--history` lê os meses desde 202411.
- **Escalão exacto:** o `build-france-players.js` liga por sexo + `nameNom` + `namePrenom` (homónimos no portal não se ligam) e põe `birthYear`, `catSrc: "merite"`, `merite {rank, rankAnn, moy, moy6, nbt, idx, cat, month}`; o `cat` passa a ser o do ano corrente pelo ano de nascimento. 4437 de 13502 ligados; 1891 mudaram de escalão (quase todos por a inferência ser de uma época antiga, ou por jogarem acima do escalão). Colunas «Nasc.» e «Mérite» na /ffg/info/joueurs.
- **SSS por série:** cada linha da ficha liga-se ao jogador no ficheiro de resultados por nome E voltas iguais; SSS = média das voltas − Moy.SSS, mediana por série (`serieCourseKey`) → `public/data/ffgolf-merite-sss.json` `{ tournaments: { trnId: { SERIE: { sss, n, lo, hi } } } }` (402 séries de 125 provas; em quase todas `lo = hi`). O site mostra «SSS FFG» ao lado do RMS9/HCP de jogo (`ratingSss`) e, **sem PCC escrito à mão**, `withMeritePcc` (`ffgEntries.ts`) põe PCC = arred.(SSS − CR) em todas as voltas, se a faixa ≤ 1,5 e o PCC em −1…+3. Os `pcc` à mão do `ffgolf-course-overrides.json` ganham sempre.
- ⚠️ O `date_parution` do JSON é a data da **próxima** edição (Setembro 2026 → 01/10, Outubro → 05/11, Dezembro 2025 → 05/02/2026, sem edição de Janeiro); a vista mostra-o como «próxima actualização».
- **Vista «🏅 Mérite Jeunes»** (`/ffg/info/merite`, menu ⓘ Info; `src/pages/ffg/MeriteView.tsx`): a classificação do mês como a da FFG (Garçons/Filles, filtro por escalão, «Só classificados», ordenável), ▲▼ face ao mês anterior, 🇵🇹 pelo nome, e ao clicar as provas da ficha com link para `/ffg/t/ffgres:{trnId}`. Lê `public/data/ffgolf-merite-ranking.json` (`cols` + `rows` em listas, `prov` por `sexo|APELIDO|NOME`; ~1,4 MB). Cada linha usa os valores da própria lista da FFG — dois homónimos partilham a chave e não recebem provas nem index. As provas de match play não têm link na ficha (trnId null). Teste: `src/data/__tests__/ffgMerite.test.ts`.
- ⚠️ Onde há PCC à mão (deduzido dos SD da FPG), o SSS da FFG concorda nas PIF 2/3 2026 e PIF 5 2025, mas não na PIF 1 2026 (FFG +1, FPG +2), na 2e Division B U16, no Evian 2026 e nos Internacionais U14 2026 (FFG 0, FPG +2). Fica o da FPG, que é o que dá os SD oficiais.
