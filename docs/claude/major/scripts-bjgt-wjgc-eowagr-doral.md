# MAJOR — BJGT/Doral e campeonatos juvenis internacionais (GolfGenius, GolfBox) — parte 1 de 3

> Parte de [major.md](../major.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Scripts — BJGT / WJGC / EOWAGR / Doral

> Os ficheiros BJGT / WJGC / EOWAGR / FCG / JWGC (`brjgt*_*`, `wjgc_*`,
> `eowagr*`, `fcg*`, `jwgc*`) vêm da BlueGolf, que dá **403** aos pedidos
> automáticos desde 30/11/2026.
> São lidos pela `/major` e pelo agregador.

**Recolha pelo Chrome dela (Dez/2026, `395e153f`)** — com o 403, as páginas lêem-se por um
`fetch` na própria aba do BlueGolf (cada subdomínio — `brjgt.`, `fcg.`, `jwgc.` — precisa da sua
aba e pede a verificação de robô, que é ela quem resolve). O HTML fica em
`data-archive/bluegolf-html/<AAAA-MM_prova>/cN/` (+ `mapa-enderecos.json`) e extrai-se offline
pelo `scrape-bluegolf.js` contra um servidor local. Séries que entraram assim:
- `eowagr26_contest{1,5,9,13,17,21}.json` — European Open 2026 (Bogogno, 28–30/07; o contest 27
  «WAGR Series» repete os cartões dos 14-15 e 16-18 e fica de fora). Datas no `EDICAO` do
  `scripts/aggregator/sources/eowagr.js`.
- `bjgtcl2627_farleigh_*` — qualifier FCG/JWC 2027 em Farleigh (27/10/2026), série `bjgtcl`.
- **`fcgint261_{boys|girls}_{idade}.json` — série nova `fcgint`** (FCG International 2026, Pala
  Mesa, 29/06–03/07), separada da `fcg` (Callaway World). No BlueGolf o campo «país» traz «ano de
  fim de secundário, terra»: grava-se `country: ""`, `hometown` e `gradYear` (nunca como país).
- **Posições empatadas (08/12/2026):** o `scrape-bluegolf.js` (e os `scrape-eowagr25*.js`) lia a
  posição com `parseInt` e «T4» ficava vazio. Corrigido; os `jwgc261_boys_*` de 2026 foram
  gravados antes e ainda têm o defeito.

**Inscritos antes da prova e «Edições ant.» (10/12/2026)** — a lista «Approved Players» de uma
edição por jogar vive em `public/data/bjgtinscritos_<ano>.json` (`BLUEGOLF_INSCRITOS`,
`bluegolf.ts`) e entra nas Inscrições por `aceitesParaInscricoes`. A BlueGolf escreve o mesmo
jogador de maneiras diferentes de ano para ano («Manuel Medeiros» em 2025, «Manuel Francisco
Medeiros» em 2026; «Miroslavs Bogdanovs» nos resultados e «Miroslav» na lista de 2027), e a coluna
«Edições ant.» só casava pelo nome igual. Agora: quando o nome do inscrito não está numa edição,
vale a ficha do Kids 2 — a da seta ↗ (`fichaDoKids`, passada como `fichaDe` a
`repetentesDasEdicoes`/`useRepetentes`); nunca contra o federado FPG, nunca quando o nome está lá
mas é de várias pessoas. Se nem o Kids 2 conhece a grafia da lista, liga-se à mão no ficheiro dos
inscritos com `juniorId` + `juniorIdNota` (a prova) — ex. Bogdanovs → `u634886`.
**Actualizar a lista (17/12/2026: de 183 para 193, ninguém saiu):** no Chrome dela, ler a `contest/0/contestant`
(todos, com país e residência) e comparar com o ficheiro; o escalão de quem é novo lê-se nas páginas
`contest/{n}/contestant` de cada escalão (números no doc 04 da base, `bluegolf.md`). As Girls 14-15
(#77) mostram a MESMA lista das Girls 16-18 (#69): no ficheiro ficam só em Girls 16-18. Quem sair
fica, marcado como desistente (regra das listas copiadas à mão). Depois: `node scripts/build-major-catalog.js`.
20/12/2026 (193 → 197): o browser da app recebe «Let's confirm you are human» (não se passa) — usar o Claude in
Chrome no **Chrome Beta** («Browser 1»). Mais rápido que abrir cada escalão: na `contest/0`, o link «cartão» de cada
linha traz o número do concurso (`contest/{n}/contestant/{id}/scorecard.htm`) e, com a coluna Division, dá o escalão —
5 Boys 8-9, 9 Boys 12-13, 21 Girls 10-11, 29 Girls 8-9, 37 Girls 7&U, 53 Boys 14-15 e 16-18, 57 Boys 10-11,
65 Girls 14-18 (→ Girls 16-18 no ficheiro), 73 Boys 7&U, 133 Girls 12-13. A saída do `javascript_tool` é cortada aos
1 000 caracteres: comparar dentro da página (com a lista do ficheiro colada) e devolver só as diferenças.

**Pill «WAGR» (08/12/2026, `395e153f`)** — `WAGR_DO_CATALOGO` no `build-major-catalog.js` liga
À MÃO cada prova do catálogo aos eventos do `public/data/wagr/wagr-events-list.json` (a ligação
automática por palavras enganava-se); grava `wagr: { ids, power }` e o CircuitShell mostra a
`ui/WagrPill` na carta. O calendário usa a mesma pill quando a modalidade diz «WAGR»
(`contaWagr`). Id sem evento na lista, ou prova que saiu do catálogo → o construtor acaba com erro.

Se um ficheiro destes for acrescentado à mão: copiar o JSON para `public/data/` e garantir que o adapter do agregador (`scripts/aggregator/sources/wjgc.js`) o lê → `node scripts/aggregator/index.js` (o `KIDSdataLoader` já não tem lista de ficheiros; lê o canónico).

**scrape-golfgenius.js** — Doral (First Tee Miami). v2: fix coluna "total", B8-9 suporta 9H back-9.
```bash
node scripts/scrape-golfgenius.js                    # 2025 (URL default)
node scripts/scrape-golfgenius.js ftm_doral_2024.json https://2024firstteemiamidoraljrclassic.golfgenius.com/pages/4894994
```

**Doral — lista de ACEITES antes do torneio (20/11/2026).** Desde 2026 o field
é limitado (obras no Doral) e a comissão escolhe quem entra; a lista sai numa
página de texto do portal (2026: `pages/6172185`, publicada a 16/11).
`scripts/doral-editions.json` tem, por ano, `acceptedPageId`, `leagueId`, as
datas oficiais e o campo do ano (`course`; 2026 = Red Tiger para todos, final
dos 14+ no Blue Monster).
```bash
node scripts/scrape-doral-aceites.js --year 2026     # fetch do widget text_pages → accepted[] por escalão
node scripts/build-major-catalog.js
```
- Grava `accepted: [{ name: "Apelido, Nome", country: ISO-2, countryRaw?, divisionRaw? }]`
  em cada divisão do `ftm_doral_{ano}.json` (`players` ficam vazios até haver
  resultados) e `acceptedList { url, published, total }` + `startDate`/`endDate` no topo.
  Leitura e normalização em `scripts/lib/doral-aceites.js` (com teste): país
  escrito à mão → ISO-2 (desconhecido fica vazio, com o original); gralhas de
  escalão só corrigidas com prova nos dados (`CORRECCOES` — Henry Sokol
  «Boys 14 & 16» → 14 & 15, gémeo do Jack, 12-13 em 2024 e 14-15 em 2025).
- Na `/major`: cada escalão ganha a aba **«Inscrições»** (`doralAdmissions`,
  `src/data/major/doral.ts`) e o link «Lista de aceites»; as «Edições
  anteriores», «Scorecards anteriores» e o Scout ligam-se sozinhos pela fonte
  `doral`. O catálogo conta os aceites como `playerCount` enquanto não há
  voltas e usa as datas oficiais. Campo do ano ≠ campo habitual do escalão →
  metros e CR/Slope do escalão não se usam.
- O Kids 2 (agregador) só leva escalões com resultados — um ano só com a
  lista não entra lá.
- **Resultados: `node scripts/scrape-doral-resultados.js --year 2026`** (29/12/2026;
  `fetch` puro, motor do `scrape-fsga.js`; `--dry-run`, `--force`; exit 2 = igual).
  Precisa de `resultsPageId` (2026: `6172188`; a `6172157` é só a página de
  boas-vindas) e `yardagePageId` (`6172174`) em `doral-editions.json`. Mantém a
  lista e as datas (`manterAceites`). Leitura em `scripts/lib/doral-resultados.js`:
  par e metros da página oficial de distâncias, conferidos com o par dos cartões
  (diferente → pára sem gravar); volta noutro campo leva `card` (a final dos 14+
  no Blue Monster, par 71); país como a página o escreve. O `metres` da divisão
  são os tees do ano — com ele o CR/Slope habitual do escalão não se usa.
- O `scrape-golfgenius-v3.js` (Playwright) fica para os anos anteriores. Tomava a
  R3 pelo total nas provas de 3 voltas e usa um par fixo por escalão, que não
  serve para todos os anos. **`node scripts/fix-doral-totais.js`** (29/12/2026;
  `--dry-run`, idempotente) corrigiu 2018-2025: totais dos 14+ de 2020 a 2025, par
  de 18 escalões (página oficial de distâncias de cada ano) e 5 voltas em falta;
  só grava um total que bata com o ±par oficial. Correr depois de reler um ano
  antigo. ⚠ O par tirado das cores do cartão falha nas pancadas altas: a fonte é
  a página de distâncias. Sem cartões na fonte: Boys 7 & Under de 2022.
- ⚠ 2026: a lista publicada a 16/11 **não tem Boys 10-11, Boys 12-13 nem
  Girls 12-13** (em 2025 eram 35 + 73 + 17) e esses escalões não se jogaram:
  9 escalões, 156 jogadores com resultados.

---

## Scripts — MAJOR: campeonatos juvenis internacionais (2026-07-03)

> **⚡ Catálogo + lazy load (2026-07-06)** — a `/major` deixou de pedir ~127
> ficheiros (~14.6 MB, incl. ~48 pedidos 404 por adivinhar anos) no arranque.
> Agora pede SÓ `public/data/major-catalog.json` (~160 KB em Set 2026 — ~50 KB quando foi criado; gerado por
> `scripts/build-major-catalog.js`): a lista lateral sai desse índice (name,
> campo, datas, nº jog/esc/rondas, hasManuel/hasPt) e o detalhe de cada torneio
> (scorecards) carrega **lazy** ao clicar, via `loadDivisions` no `CircuitShell`
> (que já suportava + cacheia — mesmo padrão do FFG/England). Cada fonte lê só
> a fatia mínima: bjgt/eowagr → ano + irmão 2025↔2026 (evo `bjgtEvoFor`); doral →
> todos os anos ≤ seleccionado (evo multi-ano `doralEvoFor`); gg-job → [ano-1, ano]
> (evo `jobEvoFor`).
>
> **Onde está o código (21/10/2026):** os dados vivem em `src/data/major/` —
> `bluegolf.ts` (BJGT/EOWAGR/FCG/JWGC: `BLUEGOLF_FILES`, `normalizeBlueGolf`,
> `blueGolfToTournament`, `flagForLocation`), `doral.ts` (`DORAL_FILES`,
> metadados por escalão, `normalizeDoralFile`, `doralEntryToTournament`),
> `jobFile.ts` (tipos JobFile, `jobDivisionToTournament`, `jobDrawsToFpg`,
> `jobEvoFor`, `jobEntryId`, `jobFileDivisions`) e `majorLoader.ts` (tipos do
> catálogo, `MAJOR_JOB_SOURCES` com os ficheiros e opções de cada fonte,
> `loadBlueGolfDefs`/`loadDoralEntries`/`loadMajorJobData`). A `MajorPage` só
> desenha: `blueGolfDivisions`/`doralDivisions`/`jobDivisions`/`ggJobDivisions`
> + `loadDivisionsFor`. O FM é uma fonte `gg` como as outras (`eventName`,
> `defaultCourse`, `sortByAge`). Os metadados da lista (nome, campo, nº de
> jogadores…) vêm **só** do catálogo — os builders da página que os recalculavam
> (e cujo resultado o modo lazy deitava fora) saíram. Testes:
> `src/data/__tests__/majorConverters.test.ts`. O `veteranIndex` (toggle ✦ Veteranos) vem pré-calculado no
> catálogo (o shell não tem os jogadores em memória no modo lazy).
>
> ⚠ Correr `node scripts/build-major-catalog.js` sempre que um ficheiro de dados
> MAJOR muda. Automatizado em `build-major-catalog.yml` (push nos ficheiros
> de dados de todas as fontes MAJOR — brjgt/eowagr/ftm_doral/orangebowl/ftm_fm,
> as JobFile GolfGenius e GolfBox (fsga/uajt/uaworlds/mexnacional/coc/reidtrophy/
> optimist/faldo/icopa/interzonas/avtrophy/ebtc2/egtc/elg/eatc/eatc2/eym/ejo/ejt) e
> fcg/jwgc — + o próprio script). A metadata da lista (name/playerCount/etc.)
> calcula-se **só** no script; os ids têm de bater com o `jobEntryId`
> (`src/data/major/jobFile.ts`).
>
> **`vetKey` (2026-07-24)** — o `veteranIndex` (toggle ✦ Veteranos) e a tab de
> internacionalizações usam agora `vetKey` (`src/utils/normName.ts`): `normName`
> + vírgulas removidas + **tokens ordenados alfabeticamente**, para "Apelido, Nome"
> (Doral) e "Nome Apelido" (Future Masters/GolfGenius) darem a MESMA chave — antes
> a mesma pessoa contava 2× (o Axel Monssoh saltou de 8→15 presenças). O
> `build-major-catalog.js` espelha o `vetKey`; o `CircuitShell` faz o lookup com o
> mesmo; o índice de veteranos de Espanha (`src/data/rfeg/useRfegData.ts`) usa o `vetKey` partilhado.
>
> **`major-veterans.json` + tab "✈️ Internacionalizações" (2026-07-24)** — o mesmo
> `build-major-catalog.js` emite um 2º ficheiro (`public/data/major-veterans.json`,
> ~1,3 MB em Set 2026, jogadores com ≥2 torneios: nome, país dominante, flags pt/usa, nº
> torneios/anos/circuitos, séries e lista de entradas). A tab (menu ⓘ Info da
> /major, `src/pages/major/MajorVeteransView.tsx`) carrega-o **lazy** e mostra um
> ranking ordenável com filtros (procura, circuito, mín. torneios, 🇵🇹 Só PT,
> 🚫🇺🇸 Esconder EUA); cada linha expande para os torneios do jogador com link
> para `/major`. O `build-major-catalog.yml` committa ambos os ficheiros.

Fonte única `/major` cresceu com campeonatos juvenis mundiais/nacionais. Dois
formatos de output e dois caminhos de scrape:

| Torneio | Plataforma | URL | Scraper | Output | Estado |
|---|---|---|---|---|---|
| **FSGA — 72nd Boys' Junior Championship** | GolfGenius (v2tid) | `v2tournaments/4708880` + `4739657` | `scrape-fsga.js` | `fsga_2026.json` (JobFile, 2 divisões) | ✅ ligado a `/major` (source `fsga`) |
| **Under Armour — Summer National Championship** | GolfGenius (pages) | `pages/12770450567004716088` | **`scrape-golfgenius-node.js`** (Node-puro) | `uajt_2026.json` (JobFile, 10 divisões) | ✅ ligado (source `uajt`) |
| **México — Campeonato Nacional Infantil Juvenil (LXXV)** | GolfGenius (multi-liga) | `pages/5989156` (hub JS) | **`scrape-golfgenius-node.js --v2tids`** | `mexnacional_2026.json` (JobFile, 12 divisões) | ✅ ligado (source `mexnacional`) |
| **México — Copa Bobby Díaz (7-15)** | GolfGenius | `pages/5666137` (liga 502696) | `scrape-golfgenius-node.js --v2tids` | `icopa_2025.json` (4 divisões c/ jogadores) | ✅ ligado (source `icopa`) |
| **México — Nacional Interzonas Lorena Ochoa (LXV)** | GolfGenius | `pages/5897587` + v2tid `4619271` INDIVIDUAL GENERAL | `scrape-golfgenius-node.js --v2tids "Individual General=4619271"` | `interzonas_2026.json` | ✅ ligado (source `interzonas`) — tem o Andres Marcos Cantu |
| **'Champion of Champions' World Championship** | GolfGenius (pages) | `pages/12114827382448210411` (2026) | **`scrape-golfgenius-node.js --scope`** | `coc_{2023,2024,2025,2026}.json` (JobFile, 8-10 divisões) | ✅ ligado (source `coc`) — cron `update-golfgenius.yml` |
| **Optimist International Junior Championships** (600+/ano, 25+ países; PGA National→Trump Doral) | GolfGenius (microsites `tndm-*`) | 3 FASES/ano por escalões (P1 = Boys 10-11/12-13 + Girls 10-12 ⭐ universo do Manuel; P2 = 14-15/13-14; P3 = 16-18/15-18) — URLs por fase em `golfgenius-scope.json` | **`scrape-golfgenius-node.js --scope`** (país+gradYear do roster "Players"; `stop` = nº da fase) | `optimist{1..3}_{2023..2026}.json` (JobFile; ids `optimist:{ano}:{fase}` como o ejt) | ✅ ligado (source `optimist`, 2026-08-06) — cron `update-golfgenius.yml`. ⚠ `optimist3_2023` é vista agregada sem divisões (o GG de 2023 não tem select — fica 1 flight). ⚠ o site ShotStat (optimist.shotstat.com) só tem o Tournament of Champions, NÃO o International |
| **The Amundi Evian Juniors Cup** (Evian Resort, França; Sub-14 M+F por seleções) | GolfGenius (microsite francês) | `pages/13066045314769662975` (Classement) + `pages/13066045313830138878` (Départs) | **`scrape-golfgenius-node.js --scope`** (slug `evianjc`) | `evianjc_{2022..2026}.json` (JobFile, Boys/Girls, HCP) | ✅ ligado (source `evianjc`, `preField`, 2026-09-21) — ver secção abaixo |
| **Faldo Junior Tour Madeira** (Clube de Golf Santo da Serra, «Machico Serras»; Boys/Girls 16&U e 21&U) | GolfGenius | league `12568227982616858257` · `pages/12568228117405011890` (Results) + `pages/12568228116431933361` (Tee Sheets) | **`scrape-golfgenius-node.js --scope`** (slug `faldomadeira`) | `faldomadeira_2026.json` (JobFile, Boys/Girls pelo tee White/Yellow; HCP+dob+clube dos PT pelos federados FPG — `fpgFederados`, homónimos por `fpgFed`) | ✅ ligado (source `faldomadeira`, `preField`, 2026-10-13) — estrangeiros sem HCP (o GG não o publica). SI e CR das raparigas vêm da FPG (scope `si` + `teeRatings`: a FPG não tem Machico-Serras → Machico 1-9 + Serras 10-18; o GG dava às Yellow o CR masculino 68,7/132 em vez de 74,0/136) |
| **Faldo Junior Tour Europa** (as 11 etapas europeias de 2026 com força WAGR ≥ 20: Itália, Brocket Hall, Portal, Alemanha, Chéquia, Astbury, Gales, Escócia, Eslováquia, Bélgica, Áustria) | GolfGenius | directório «Faldo Junior Tour Europe» (`leagues/8621276101123018309/customer_directories/8621569753338646412/directory_iframe` — só se lê no browser); a página **Results** de cada etapa vai no scope | **`scrape-golfgenius-node.js --scope`** (slugs `faldo1`…`faldo12`, `stop` = nº da etapa por data; todas `disabled`, encerradas — a `faldo12` desde 19/11/2026, com as 3 voltas) | `faldo{1..11}_2026.json` — **8 com dados**: Chéquia (5), Eslováquia (9) e Áustria (11) não têm resultados publicados no GG; a Alemanha (4) só tem os totais por volta (o organizador não meteu buracos). Nomes de campo limpos à mão (`courseSource`). (JobFile: Boys/Girls 16&U e 21&U + gerais «(WAGR)» e «Overall», que o agregador corta — uma linha por jogador) | ✅ ligado (source `faldo`, «Faldo Europa», `preField`, 2026-11-02) — escolhidas pela força WAGR (`wagr-events-list.json`, pedido da Mariana: perceber o nível para 2027). Etapa nova = mais uma entrada `faldo{n}` no scope e subir o nº em `majorLoader.ts`/`build-major-catalog.js`. **`faldo12` = 30.ª European Grand Final** (Al Ain Equestrian, Shooting & Golf Club, EAU, 17-19 Nov 2026; league `12545252302765723197`, Results `pages/12545252473557782325`, Player List `12545252472282713908`; pedido da Mariana a 17/11/2026): activa no cron até à R3, **`jardas: true`** (6764 jd nas Black = 6185 m, confirmado na 1Golf/Hole19), `fpgFederados` (Santiago Dias, 42908). Desde então o `applyFpgFederados` dá o país pelo `country_prefix` da FPG («@1» = GB-ENG) e ignora o 99 «Sem HCP» — antes punha PT e HCP 99 ao Alwin Türklitz, alemão federado na Quinta do Lago |
| **Rock Golf League** (ex-Robert Rock Junior Golf Tour; provas com WAGR: European Masters e World WAGR Series em La Manga, Al Hamra (EAU) e Fairmont St Andrews; U12 9/18 buracos, U14, U16, U21 M/F) | GolfGenius (pages + microsites `rrjt-*`) | La Manga 2024 `pages/9479512358092039662` · 2025 `10492114261977883689` (Fev) e `11428269948439389651` (Out) · 2026 `11442592152777942324`; St Andrews 2025 `rrjt-worldwagrseries-standrewsfairmont…/pages/10931457273930737022`, 2026 `rrjt-worldwagrseries-fairmontstandrews…/pages/12216280883409216634`; Al Hamra 2026 `rrjt-worldwagrseriesatalhamragolfclub…/pages/11706305173553964113` (nos microsites é a página «Results», não a raiz). Calendário: `rockgolfleague.com/schedule/` (2027 por publicar) | **`scrape-golfgenius-node.js --scope`** (slugs `rockleague1…3`, `stop` = ordem no ano; todas `disabled`) | `rockleague{n}_{ano}.json` (JobFile) | ✅ ligado (source `rockleague`, «Rock League», 04/11/2026) — pedido dela: as provas sub-14 passam a ser as importantes (alternativa ao USKids). As outras etapas do circuito (UK, domingos) são net/gross de clube sem WAGR e não entram. Cor e rótulo no Kids 2 (`kids2Sources.ts`/`tokens.css`/filtro de fontes) por fazer — esses ficheiros tinham trabalho por publicar de outra sessão |
| **Hurricane Junior Golf Tour** (HJGT, EUA) — só as provas pedidas; a 1.ª é o PGA National Junior Open 2026 (26-27/12, The Fazio; Boys 10-11 a 16-18 + Girls 14-18) | ShotStat | `tournaments.hjgt.org/Scoreboard?TournamentID=33021`; API `service.shotstat.com/Scoreboard/GetInitialScoreboard` (classificação) e `GetPlayerScorecard` (par, jardas e pancadas por buraco); SI na página da prova; horários em `/Tournament/Pairings` (outra volta = POST do formulário) | **`scrape-shotstat.js`** (Node puro; provas em `scripts/shotstat-scope.json`; leitura em `scripts/lib/shotstat.js`) | `hjgt{n}_{ano}.json` (JobFile, draws, `links`, gradYear; n = a prova, igual todos os anos) | ✅ ligado (source `hjgt`, `preField`, 2026-12-27) — sem cron, corre-se à mão. ⚠ «USA» com estado «INT» = sem país (a fonte contradiz-se). ⚠ Tee partilhado por rapazes e raparigas traz UM rating: conferir o sexo na USGA e pôr o escalão errado em `ratingDoOutroSexo`. Prova nova com n > 1: subir o `stops(1` no `majorLoader.ts` e o `[1]` no `build-major-catalog.js` |
| **Belgian International U14 — Albert Vermeiren Trophy** | GolfBox | `scores.golfbox.dk` comp `5388972` | `scrape-golfbox.js` | `avtrophy_2026.json` (JobFile, CR/Slope+HCP) | ✅ ligado (source `avtrophy`) |
| **Estonian Junior Open** (Estonian Golf Association; o campeonato nacional EMV corre DENTRO do Open) | GolfBox | comp 2026 `5417057` (2025 `4931278`, 2024 `4393974`, … até 2013 — ver golf.ee/voistlused/estonian-junior-open) | `scrape-golfbox.js` (`classRe` no scope filtra as classes sobrepostas EMV/combinadas) | `ejo_{2019..2026}.json` (JobFile, 10 divisões Boys/Girls U12-U21 — 9 em 2019, CR/Slope+HCP+birthYear 100%) | ✅ ligado (source `ejo`, `showAges: true` → coluna IDADE) — 2026 no scope do cron |
| **Estonian Junior Tour** (circuito EGA estónio, 5-7 etapas/ano U9-U21 + o EJO como major do circuito) | GolfBox | comps 2026: `5417113` (EGCC, 1 Jun) · `5417123` (White Beach, 29 Jun) · `5417127` (Rae, 21 Jul) · `5417128` (Saaremaa, 11 Ago) · `5417129` (Otepää, 19 Ago) · `5417080` (FINAL Pärnu Bay, 24-25 Ago). **Histórico 2021-2025 (34 provas)**: IDs descobertos via `OrderOfMeritsHandler/GetOrderOfMerit/OrderOfMeritId/{id}` (os OoMs por categoria listam as provas da época; IDs dos OoMs na página golf.ee/voistlused/estonian-junior-tour) | `scrape-golfbox.js` — **1º circuito MULTI-EVENTO/ano**: 1 ficheiro por etapa, `stop` no scope → id `ejt:{ano}:{n}` (catálogo + MajorPage, range 1-8); `classRe` filtra as vistas HCP-Stroke/Scratch (e as LAT de 2023 — jogadores letões confirmados presentes nas classes por escalão) | `ejt{1..7}_{2021..2026}.json` (JobFile, 8 divisões Boys/Girls U9-U21) | ✅ ligado (source `ejt`, showAges) — 6 etapas 2026 no scope do cron (futuras dormentes até terem scores); histórico scrapeado ad-hoc (não está no scope — nunca muda); tab "Época" (`seasonKey`) junta as etapas do ano, "Edições anteriores" compara a MESMA etapa entre anos |
| **EGA — European Boys' Team Championship, Div. 2** | GolfBox | `ega-golf.ch/…#/competition/5731554/leaderboard` | `scrape-golfbox.js` | `ebtc2_2026.json` (JobFile) | ✅ ligado (source `ebtc2`) — começa 7 Jul 2026 |
| **EGA — European Girls' Team Championship (U18)** | GolfBox | `ega-golf.ch/…#/competition/5478100/` | `scrape-golfbox.js` | `egtc_2026.json` (JobFile) | ✅ ligado (source `egtc`) — U18, GCC Zürich; começa 7 Jul 2026 |
| **FCG Callaway World Championship** | — | — | `scrape-bluegolf.js` (site dá 403 desde 30/11/2026) | `fcg251_*` (2025) + `fcg268_{cat}.json` (2026; formato BJGT) | último scrape a 2026-07-08 |
| **Uswing Mojing Junior World (JWGC)** | — | — | `scrape-bluegolf.js` (idem) | `jwgc261_{cat}.json` (formato BJGT) | idem |

### GolfBox (`scores.golfbox.dk`) — EGA European Team Championships + avtrophy

Sites tipo `ega-golf.ch` (Drupal) embutem o leaderboard GolfBox
(`scores.golfbox.dk/api/js/leaderboard/competitionid/{id}/template/ega`). O
`scrape-golfbox.js` (Node-puro, JSONP público, **sem cookies**) lê a competição
pelo `competitionId` e escreve um JobFile `{slug}_{ano}.json` — mesmo formato dos
GolfGenius, com CR/Slope + HCP + ano de nascimento (`showRatings: true` na
`MajorPage`). Usa a `PlayerClass` "Individual" (ignora a `TeamClass`) → leaderboard
individual, com o `team` de cada jogador guardado.

**Inscritos + DOB completa (`entries: true` no scope / `--entries`, 2026-08-05):**
`PlayersHandler/GetPlayers/CompetitionId/{id}` responde para provas passadas E
futuras (medido 2021→2026) e traz o que o leaderboard não tem: **DOB completa**
(o leaderboard só dá o ano), clube e HCP (formato ×10000; `EntryStatus` 0 =
inscrito, 1 = jogou — muda quando a prova acontece; `Entries` vive DENTRO de
`Classes.C{id}`, não no top-level). O scraper usa-o para (1) enriquecer os
jogadores do leaderboard com `dob`/clube → matching FORTE nome+DOB no agregador
(ejo/ejt, como o fcg), e (2) em provas FUTURAS (leaderboard vazio) semear a
divisão com o ROSTER de inscritos (0 voltas) — o `util/jobfile.js` tem uma
guarda que NÃO os transforma em participações, e o catálogo MAJOR ignora-os
(sem scores). O kids2 `/next-t` consome esses rosters via `JOBFILE_INTL`
(FieldRivaisDashboard) — etapas EJT futuras aparecem com o field inscrito.

**Automação:** as competições vivem em `scripts/golfbox-scope.json`; o
`update-golfbox.yml` (cron diário 21:00 UTC + `workflow_dispatch`) scrapa TODO o
scope, regenera juniores + **`major-catalog.json`** e committa. Adicionar um evento
= 1 entrada no scope (`competitionId`/`slug`/`name`) + ligar a fonte na `MajorPage`
(`sourceColors`/`sourceLabels`) e em `MAJOR_JOB_SOURCES` (`src/data/major/majorLoader.ts`), no `build-major-catalog.js`
(`GG_SOURCES`) e nos paths do `build-major-catalog.yml`. Eventos futuros (sem campo/
scores ainda) são **saltados** pelo catálogo até terem jogadores — aparecem sozinhos
quando o cron os apanha.

⚠ **O GolfGenius devolve 403 a browsers automatizados** (Playwright headless *e*
o Chrome do utilizador em modo automação) **mas responde a `fetch` puro.** Por
isso o `scrape-junior-orange-bowl.js` (Playwright) parte-se nestes eventos (UA
deu "browser closed"; a hub JS do México deu "0 tids"). **A via correcta é
Node-puro** via `scrape-golfgenius-node.js` (descoberta pela API v2tournaments) —
corre em qualquer lado, sem browser.

