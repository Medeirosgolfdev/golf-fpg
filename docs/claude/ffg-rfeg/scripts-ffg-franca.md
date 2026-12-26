# França (FFG) e Espanha — categorias e torneios por jogador — parte 1 de 2

> Parte de [ffg-rfeg.md](../ffg-rfeg.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — FFG (França)

### Categoria FFG de um jogador (`cat`/`catYear`) — 2026-07-23

A FFG **não expõe DOB**, por isso a categoria de cada jogador do
`france-players.json` é inferida. ⚠ **A série sozinha não chega**: no portal
resultats as divisões de uma prova juvenil chamam-se muitas vezes só
"Messieurs"/"Dames" (a idade vive no NOME — "1re Division U16 Garçons"). Antes
`cat` saía só do `lastSerie` e apenas **4560/13230** jogadores ficavam
classificados; os outros caíam fora de QUALQUER filtro de escalão e do toggle
"Só Jovens" da `/ffg/info/joueurs` (o Xan Iribarne, inscrito no torneio mais
recente, era invisível). O `build-france-players.js` passou a acumular os
escalões por ÉPOCA a partir de **série + nome da prova** (`addEsc`) → **13187/13230**.

`cat` = escalão **mais novo** da época mais recente com sinal de idade
(`categoriaDe` + `ffgEscalaoMaisNovo`), **não** o da última prova: um júnior
pode inscrever-se acima do escalão dele mas nunca abaixo, e o Xan (U12) fez a
"1re Division U16" em Julho — pelo máximo ficava Sub-16. `catYear` guarda a
época usada (tooltip da coluna Catégorie).

A regra canónica vive em `src/utils/ffgEscalao.ts` (`ffgEscalaoCanonico` +
`ffgEscalaoMaisNovo`), **espelhada** em `scripts/lib/ffg-escalao.cjs` para o
build Node — `scripts/ffg-escalao-mirror.test.js` compara as duas sobre os
labels reais do portal e falha se divergirem (padrão do `lib/course-aliases.cjs`).
Quem o usa importa-o de `src/utils/ffgEscalao.ts` (a `FFGPage` deixou de o
reexportar a 21/10/2026 — ninguém o lia de lá).

### Páginas «Categorias» e «Ranking juvenil» — peças comuns (02/11/2026)

Pedido da Mariana («se melhorarmos uma melhora a outra»): a «📚 Catégories d'âge» da
/ffg, a «📚 Categorías de edad» da /rfeg e a «📚 Categorias e legenda» da /fig são a
MESMA peça, `src/ui/info/CategoriasInfo.tsx` — cada página dá só os dados
(cabeçalho, aviso, tabela, secções, notas); tabelas ordenáveis por clique. O
«🏆 Ranking juvenil» da /rfeg (`src/pages/rfeg/RankingView.tsx`, dados
`src/data/rfeg/rankings.ts`: as 52 listas de `rfeg-rankings/`, nacionais primeiro)
e o da /fig usam `src/ui/ranking/RankingListaView.tsx` (+ `RankingTable`, a do
EGR/WAGR). A classe `.rfeg-es-notice` saiu (o aviso é `notice notice-info`).

### Onde está o código de França (21/10/2026)

A `FFGPage` só desenha (Catégories d'âge, totais e mapa LGPIDF, DrawTab). Os
dados vivem em `src/data/ffg/`: `types.ts`, `names.ts` (`normalizeName`,
`ffgPlayerName`, `ffgCountry`, `divisionLabel`, escalões do filtro),
`toTournament.ts` (`ffgResToFPGTournament`, `toFPGTournament`), `lgpidf.ts`
(`lgpidfAdmissions`/`lgpidfDraws`/`lgpidfTotais`), `golfgenius.ts`
(`ggDrawToFpgDraw`, `buildFfgMatchplay`, chave de evento, sexo/datas/escalão
inferidos), `ffgEntries.ts` (`loadFfgSources`, `buildFfgEntries`,
`ffgResLoadDivisions`, entradas GG/`gg:evt:…`/LGPIDF — o que se desenha entra
pelos `FfgRenderers` que a página passa) e o hook `useFfgData.ts`. Testes:
`src/data/__tests__/ffgConverters.test.ts`.

**Lista lazy (21/10/2026):** a /ffg já não descarrega no arranque os ficheiros
GolfGenius do catálogo nem os LGPIDF (eram ~5,8 MB de 7,3 MB; agora o arranque
pede 4 ficheiros, ~1,5 MB, quase tudo o `ffgolf-resultats-index.json`). A lista
GG/LGPIDF sai de `public/data/ffg-list-index.json`, **gerado no predev/prebuild**
por `scripts/build-ffg-list-index.js` (fora do git, como o `fpg-files-index.json`
— o Vercel gera-o em cada deploy, por isso nenhum workflow o regenera). O
script empacota `src/data/ffg/listIndex.ts` com o esbuild do Vite e corre as
mesmas funções do browser (`ggGroups` — gémeos, match play, fusão dos escalões
do CFJ em `gg:evt:…` —, `visibleLgpidf`, `ggGroupEntry`/`lgpidfEntry`); o
`entryListMeta` (`src/ui/circuit/entryState.ts`) guarda o que a sidebar e os
filtros leem (★ `hasManuel`, PT `hasPt`, 🕳️ `hasAce`, `escalao`, `sex`…) e
**lança** se uma divisão trouxer um escalão/sexo que os metadados não cobrem.
Cada ficheiro só se pede ao abrir o torneio (`ffgListLoadDivisions`). Teste:
`src/data/__tests__/ffgListIndex.test.ts` (entrada lazy = eager).

### CR/Slope, metros e SI oficiais — RMS9 do organizador (29/10/2026)

O live scoring da FFG é o RMS9/A9online do **organizador** (tenant 9401 Ligue PIDF, 9406 Occitanie, 9411 Bretagne, 8023 FFG). A API é pública com cabeçalhos `x-tenant-id: fr_{tenant}`, `x-access-token` vazio e `Accept-Language: fr_FR`:

- `GET https://{tenant}.rms9.fr/a9online/v1/rs/cs/tournaments?archived={true|false}&page=0&size=2000&sort=startDate,asc&startDateFrom=YYYY-MM-01&startDateTo=YYYY-MM-31` (perguntar com os dois `archived`);
- `GET …/tournaments/{id}/course-assignments` → por tee: `cr`, `slope`, `par`, `length`, `holes[]` (par, si, length), `ageClasses` (série) e `courseValidFrom`.

Os valores vão para `public/data/ffgolf-course-overrides.json` → `resultats.{trnId}.series.{chave}` (chave = `serieCourseKey`), com `pcc` por volta deduzido dos SD oficiais de um jogador conhecido (com NDB): em 2025 deu +1, em 2026 +2. Não estão no RMS9: Evian 2021/2024 e Internacionais U14 2021/2024. Nos Internacionais U14 fica o CR/Slope que a FPG usou nos SD oficiais (o RMS9 dá 71/137 em 2025 e 71,4/136 · 74,4/142 em 2026) — do RMS9 só os metros.

### Botões da prova FFG e CR/Slope por fonte (29/10/2026)

- `ffgResEntry` (`src/data/ffg/ffgEntries.ts`) põe os links conhecidos: Resultados FFG, **Partidas FFG** (`pages.ffgolf.org/departs/competition/{trnId}`), **Live FFG** (`live-recording/{partKey}/{trnId}`), **RMS9** (`{tenant}.rms9.fr/a9online/#/tournaments/view/{id}/`), mais GolfGenius/Página FFG quando há.
- O RMS9 de cada prova vem de `public/data/ffgolf-rms9.json`, feito por `scripts/scrape-ffgolf-rms9.js` (tenant = `glfOrg` do torneio, depois 94+liga, depois 8023; casa por data ±1 dia e nome). Corre no `update-ffgolf-resultats.yml` antes do índice; o `build-ffgolf-resultats-index.js` copia-o para `rms9` de cada entrada. Cobertura (29/10/2026): nacionais quase todas desde 2024; GP Jeunes ~40% (os outros clubes não usam RMS9). Antes de 2024 o RMS9 quase não tem provas.
- Em `ffgolf-course-overrides.json`, cada série pode ter `ratingRms9 {cr, slope}` e `ratingHcp {cr:[min,max], slope:[min,max], n}` — este deduzido do HCP de jogo de todos os jogadores da lista de partidas do RMS9 (HCP = arred.(Index × Slope/113 + CR − Par)). A página mostra os dois ao lado do CR/Slope usado (`_ratingFontes`, `RatingFontes` em `InfoLine.tsx`); uma faixa larga (Slope > 15 ou CR > 1,5) não se mostra.
- **Todas as provas ligadas (29/10/2026):** `scripts/scrape-ffgolf-rms9-tees.js` lê o `course-assignments` de cada torneio de `ffgolf-rms9.json` e liga cada tee à série FFG por (escalão, sexo) — «U12G», «BENJ F», «H/U14», «Repères Benjamins Garçons»…; uma série sem escalão («Messieurs») fica com o único tee desse sexo. → `public/data/ffgolf-rms9-tees.json` (226 provas, 656 séries; faltam sobretudo U8/U10 em 9 buracos). Corre no workflow diário. Conferido contra os 36 valores verificados à mão: 0 diferenças.
- `public/data/ffgolf-rms9-hcp.json` — `ratingHcp` por série, deduzido no browser a 29/10/2026 (494 séries de 151 provas; em todas o CR/Slope do RMS9 cabe no deduzido). É um retrato: não corre no CI. A Mariana decidiu usar estas listas apesar de estarem marcadas «não publicadas» (29/10/2026).
- O site junta os três (`loadFfgSerieCourses`, `ffgEntries.ts`): RMS9 → HCP de jogo → overrides à mão por cima. Nas provas só com RMS9 assume-se PCC 0.
- ⚠️ A lista de partidas do RMS9 (`tournaments/rounds/{roundId}/start-list`) só responde a um browser (a pedidos de script dá 401) — o `ratingHcp` foi tirado pelo browser, só para as provas com override. As provas nacionais da FFG (8023) não publicam a lista no RMS9.

### Torneios+resultados por jogador — `ffgolf-player-tournaments.json` (2026-07-23)

Clicar numa linha da `/ffg/info/joueurs` expande a lista de **todos os torneios
do jogador com o resultado** (data · torneio · série · posição · voltas ·
total), e o nome do torneio abre a leaderboard completa em `/ffg/t/{entryId}`.
UI: `src/pages/ffg/PlayerTournaments.tsx`.

Gerado pelo **mesmo passo** que o `france-players.json`
(`build-france-players.js`, 2ª saída) — de propósito: a dedup de participações
é a MESMA que a da coluna 📊 Tot (por `trnId`; um jogador aparece por vezes em
2 séries do mesmo torneio), por isso o nº de linhas bate sempre certo. O
builder avisa se divergir.

Formato compacto (~95k participações → 2,5 MB): catálogo `tournaments[]`
partilhado + labels de série internados em `series[]`, e cada linha é
`[ti, pos, total, [gross por volta], si]`. Carregado só quando o utilizador
expande a primeira linha (não pesa no load da página).

⚠ **O `pos` do portal FFG é a classificação do TORNEIO INTEIRO, não da série** —
medido: em 1212/1225 provas o máximo bate certo com o nº de licenças do torneio,
e há séries de 41 jogadores com gente em 42º. Por isso o "N.º de" vem de
`tournaments[].np` (licenças distintas de todo o `trnId`) e não do tamanho da
série. Duas sentinelas: `pos ≥ 900` = sem classificação, e **sem score não há
posição** (nas provas por jogar / só com tee sheet o `pos` é a ordem da linha na
lista de partida — dava "91º" a quem nem jogou; nesses casos mostra-se
"inscrito").

### Torneios+resultados por jogador (ES) — `spain-player-tournaments.json` (2026-07-23)

Gémeo espanhol do `ffgolf-player-tournaments.json`: clicar numa linha da
`/rfeg/info/jugadores` expande as provas do jogador com posicao e voltas, e o
nome abre a classificacao em `/rfeg/{source}/{id}`. UI partilhada com a FFG:
`src/ui/PlayerTournamentsPanel.tsx` + adaptador `src/pages/rfeg/PlayerTournaments.tsx`.
⚠ O painel recebe TODAS as licencas do jogador (a lista agrupa quem mudou de
clube) e deduplica por prova.

**Substituiu o `build-spain-player-results.js`** (removido): esse gerava um
`spain-player-results.json` de 9,6 MB, era corrido e committado pelo workflow
mas **nunca teve consumidor no `src/`** — a UI nunca chegou a ser feita. O que
tinha de bom foi portado (matching de nome contra os inscritos da propria prova,
FCG/golfdirecto, e o unswap `licencia`↔`nivel` do NextCaddy).

Linhas = inscricoes (`sources[]` do `licencia-dob-lookup.json`) ∪ classificacoes.
As inscricoes trazem provas em que o jogador nao chegou a jogar — mostradas com
o estado (baja/reserva/no admitido). As classificacoes trazem os **Campeonatos
de España publicados so no LiveGolfScoring** (164 provas), que nao tem lista de
inscritos na RFEGolf e por isso nao apareciam em `sources[]` nenhuma.

⚠ **`counts` (tot/ano) vem deste ficheiro para o `spain-players.json`** — o
`build-spain-players-export.js` le-os, para a coluna 📊 Tot ser exactamente o nº
de linhas do painel. Logo **a ordem no `update-spain.yml` importa**:
`build-lgs-twins` → `build-fcg-rivals` → `build-spain-player-tournaments` →
`build-spain-players-export`.

Armadilhas medidas (todas com caso real):
- **`pos` do NextCaddy é dentro da CATEGORIA**, e um tour junta 12 categorias →
  o "de N" é por LINHA (tamanho da categoria), não do torneio: "34º de 768" era
  na verdade 34º de 113.
- **Os blocos do microsite RFEGolf são muitas vezes de UMA jornada**
  ("Clasificación - 3ª Jornada", 60 jogadores). Quando a prova tem gémeo LGS, o
  **LGS ganha** — senão o Sub-16 2025 dizia "1º de 60" a quem foi 3º de 90.
- **Classificações por handicap trazem LÍQUIDOS** nos campos de gross → preferir
  sempre a scratch (mesma regra da memória "NextCaddy par real = tarjeta").
- **Gémeos RFEGolf↔LGS que o `rfegolf-lgs-twins.json` não apanha** (cruza por
  nome+ano, e a RFEG baptiza o mesmo evento de forma diferente em cada
  plataforma) são detectados aqui por ROSTER — possível porque os nomes do LGS
  ficam resolvidos em licenças. Guardas contra o falso gémeo: as duas datas têm
  de existir e ficar a ≤7 dias, ≥5 licenças e ≥80% de sobreposição. Sem o guard
  de data, a "Copa S.M. El Rey" (sem data) fundia com um Sub-16 de outro ano a
  0,81 — a mesma coorte de juniores de topo joga tudo.
- **Deep-link para provas agrupadas**: o `buildRfegEntries` funde as categorias
  de um Campeonato numa entrada `grp-…`, e um link `/rfeg/{source}/{id}` não
  batia com entrada nenhuma. As entradas combinadas passaram a levar
  `memberIds[]` (novo campo opcional em `CircuitEntry`) e o `selectedId` da
  RFEGPage resolve o membro → grupo.

### Onde está o código de Espanha (21/10/2026)

A `RFEGPage` só desenha. Os dados vivem em `src/data/rfeg/`: `types.ts` (formatos
das fontes e dos lookups por licença — `DobLookup`/`HcpLookup` vivem em `src/data/intlCommon.ts`, partilhados com o
`fcgAdapter`), `text.ts` (`normEs`, `esDateToIso`), `escalao.ts` (`ageToSubN`,
`escaloEsForPlayer`…), `flags.ts` (`rfegPlayerFlag`, overrides de nacionalidade),
`adapters.ts` (`adaptLgs`, `adaptNextCaddy`), `toTournament.ts` (LGS/NextCaddy/
RFEGolf/mitarjeta → Tournament FPG), `horarios.ts`, `roundDraw.ts`
(`rfegRoundDraw`: o draw de uma volta já enriquecido), `divisionData.ts`
(`loadRfegDivisionData`: detalhe lazy de um torneio — inscrições, links de PDF,
voltas com draw, totais/destaques NextCaddy, divisão M/F), `entries.ts`
(`buildRfegEntries`: sidebar, gémeos, `grp-…`), `lookups.ts` e o hook
`useRfegData.ts`. NextCaddy sem cartões: `ncTotalsPlayers`/`ncHighlightPlayers`
(divisionData) dão os `totals` da divisão (Resumo comum do TournamentDetail) e a
lista de destaques (`RankingTable`). Destaque PT
(22/10/2026): `isPtCountry` sobre o país da fonte; RFEGolf PDF e mitarjeta não
trazem país e vão buscá-lo às listas de inscritos (`rfegPaisLookup`), e o LGS
com gémeo RFEGolf aos inscritos do gémeo (`lgsWithTwinCountries`). **Gémeos
RFEGolf↔LGS fundem as inscrições** (12/11/2026, `data/rfeg/gemeo.ts`): a página
mostra o LGS (buraco a buraco) e esconde o do site da RFEG, mas a aba «Inscrições»
passa a ser a lista OFICIAL do gémeo — admitidos, convidados e reservas, com licença,
handicap de inscrição e nascimento — em vez de «quem jogou». Regras da fusão
(`inscritosComGemeo`): a lista oficial é a base; um português mantém o federado e o
clube da FPG (na lista vem com licença espanhola e a federação regional como clube);
campos vazios e licenças-fantasma («XXXXXPOR04») preenchem-se com os de quem jogou;
quem jogou e não consta junta-se no fim; «a mesma pessoa» = o mesmo nome ou, com UMA
só candidata, apelidos a mais/menos — na dúvida não se casa. Os limites de handicap
da entrada vêm do gémeo no índice (`limitesHcp` em `entries.ts`). O ficheiro do gémeo
já se descarregava para os países, por isso não há pedidos a mais. ⚠ Os links dos PDFs
oficiais (`/Lists/Resultados/Attachments/…`) NÃO se juntam: dão 404 desde que a RFEG
mudou de site (testado a 12/11/2026). Escalão:
`escaloEsForPlayer` também no golfdirecto (coorte de ano; sem nascimento, o
nome da categoria por `escaloEsFromCategory`). Sem par (RFEGolf PDF, LGS/NextCaddy/golfdirecto sem cartão
do campo) não se inventa par (22/10/2026): o ±par é o da fonte (PDF,
leaderboard LGS, `onlyGross` do golfdirecto) e no NextCaddy com cartões e sem
par fica «–». As fichas por nome (`loadFedByName`, `loadGolfboxPlayers`)
passaram para `src/data/playerLookups.ts`. Testes:
`src/data/__tests__/rfegConverters.test.ts`.

## Espanha — destaques NextCaddy pedidos pela VOLTA (2026-11-18)

`stats/scoreTypes/{id}` (birdies/eagles/hole-in-one em tempo real — os «Destaques» da /rfeg nas
provas só com PDF) quer o número de uma **volta** (`roundId` de `stats/rounds/{tourId}`), não o da
prova. O `scrape-nextcaddy.js` pedia-o com o `tourId` e gravava os destaques da volta com esse
número, de OUTRA prova: 1378 dos 2279 ficheiros com datas tinham estatísticas de outra prova (a
tour 73284, Liga de Verano em Córdoba, tinha os de Azata 22/02; o teste da 74579, um Benjamín de
18/10, fixava três adultos de 12/04). Agora `destaquesDasVoltas()` pede por volta e cada jogador leva
o `roundNumber`. Limpeza: `--limpar-destaques` (tirados de 4603 ficheiros; os já pedidos por volta
ficam) e `--destaques [--max N]` (volta a pedi-los só onde a /rfeg os mostra — sem classificação nem
totais; marca `destaquesVistoEm`): 809 com destaques, 1015 sem; 650 com datas iguais às da prova,
6 com buracos registados uns dias antes/depois, 154 sem data na prova.

## Espanha — provas gémeas LGS↔RFEG fundidas e licenças pelo sufixo (2026-11-03)

Regra dela: das provas repetidas fica uma linha com o MÁXIMO de informação. O
`build-rfegolf-rivals.js` saltava a gémea inteira (compId em `twins` → só o LGS;
lgsId em `lgsSuppressed` → só a RFEG). Agora funde os jogadores pelo nome (palavras
ordenadas, só nomes únicos dos dois lados):
- **fica o LGS** → ganha da RFEG (resultados + listas de inscritos admitidos/convidados)
  licença, HCP, data de nascimento, clube, sexo e escalão; e na prova `compId`, CR, slope;
- **fica a RFEG** → ganha do LGS o buraco a buraco (quando o nº de voltas bate) e o país.
Licenças «XXXXX…» (estrangeiros) não contam. Efeito no rivals: HCP 10 910 → 15 285
jogadores-prova, licença 12 756 → 17 014, data 416 → 4 138. Junes Chirband no
Internacional 2026 (lgs388): cartões do LGS + HCP −4.6 da RFEG.

A licença nova trazia um problema: o cadastro tem a mesma pessoa com duas licenças do
mesmo sufixo (uma com data, outra sem) e passavam a ser duas fichas. No `sources/rfeg.js`:
- **2b)** licenças com os mesmos 6 dígitos finais e o mesmo nome juntam-se num jogador
  (`historicalLicenses`), salvo datas diferentes; a data vem de qualquer uma;
- um resultado com licença antiga, nova (mesmo sufixo + nome) ou histórica vai sempre para
  a licença ACTIVA (`licCadastro`, `licPorSufixo`) — com a antiga ficava sem dono;
- no índice pelo nome, as licenças da mesma pessoa contam como uma (senão era «ambíguo»).
Kids 2: 42 319 → 42 249 fichas (70 duplicados juntados, nenhuma perdida; +24
participações). Manuel × Dmitrii = 7. Teste: `sources/rfeg-hcp-historico.test.js`.

## Espanha — filtros 🇵🇹 PT e ★ Manuel (2026-11-02)

`build-rfegolf-index.js` marca `hasPt`/`hasManuel` em **todas** as fontes
(`marcasPtManuel`): percorre o ficheiro inteiro — classificação, cartões e
inscritos, cada fonte com os seus campos (`name`/`playerName`/`firstName`+
`surname`; `pais`/`country`/`countryCode`) — com as regras do site
(`isPtCountry`, `isManuelByName`, empacotadas do `src` com o esbuild, como o
`build-ffg-list-index.js`). Não contam `meta`, `game`, `club`, `course`,
`tournament`, `team` nem o `palmares` (vencedores de outros anos). O índice
só grava o `true`; a página (`entries.ts`) lê a falta como «não».
Até 02/11 só os inscritos do site da RFEG contavam: as provas das outras
fontes ficavam sem marca e o filtro deixava-as todas passar. O NextCaddy não
traz o país de ninguém → nunca entra no filtro PT.

**Provas acabadas não se relêem** (26/12/2026, Mariana: «as provas fechadas não deviam voltar a ser scrapeadas»): `scripts/lib/ffgolf-prova-fechada.js`, usado pelo `scrape-ffgolf-gg-fetch.js` e pelo `scrape-ffgolf.js`. Fechada = tem jogadores e o último dia (voltas ou draws) foi há mais de 3 dias; nem o `--force` a relê, só pedindo-a por `--slug`. E um ficheiro com cartões nunca é trocado por um com menos 30% de cartões. Porquê: a 24/12/2026 o GolfGenius passou a responder **204 vazio** em `/tournaments2/details/{id}?player_stats_for_portal=true` e a rotina diária, que relia o ano todo com `--force`, apagou os cartões de 15 provas (repostos da versão de 23/12, `3ef41497bd`).
