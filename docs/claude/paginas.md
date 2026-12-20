# Páginas e rotas (tabela completa e páginas legadas)

> Detalhe tirado do CLAUDE.md a 2026-09-15 (o CLAUDE.md fica só com o essencial e
> aponta para aqui). Datas entre parênteses = quando a regra ou a medição foi feita.

### Páginas (lazy-loaded)

| Rota | Página | Dados |
|------|--------|-------|
| `/jogadores` | JogadoresListPage | federados.json + métricas (landing de /jogadores, tabela tipo FederatedsList) |
| `/jogadores/:fed` | JogadoresPage | data.json por jogador, player-stats.json |
| `/jogadores-por-ano` | JogadoresPorAnoPage | players/federados por coorte de ano de nascimento (utilidade, fora da NavBar) |
| `/torneios-recentes` (+ `/:key`) | RecentTournamentsPage | recent-tournaments.json — torneios recentes reconstruídos das voltas WHS dos nossos jogadores (utilidade, fora da NavBar); detalhe reutiliza `TournamentDetail` |
| `/campos/:courseKey?` | CamposPage | master-courses.json, away-courses.json, extraCourses.ts, course-players.json, {MANUEL}/analysis/data.json (tab "Como jogou") |
| `/uskids` | USKIDSPage | uskids-results.json, uskids_torneios_completos(1-41).json, uskids-field.json |
| — (`/kids` e `/kids-legacy` → redirect `/kids2`) | KIDSPage REMOVIDA 2026-08-06 (sunset — ver "Páginas legadas") | — |
| `/kids2` (+ `/scout/:tid`, `/inscricoes`, `/ranking`, `/ranking/:year`, `/:juniorId`, `/next-t`) | KIDS2Page | rebuild canonical-first do tracker de rivais; sub-rotas em `src/pages/kids2/`. `/next-t` (Próximos torneios) é um CircuitShell desde 20/10/2026 (`kids2/nextCircuit.tsx`; `?t=&esc=&tab=`, os links antigos `tab=players&vista=…` continuam) |
| `/FPG` (+ `/torneio/:tkey`, `/:filter`, `/:filter/:sub`; `/diversos` → redirect `/FPG`; o antigo `/FPG/clubes?ct=ccode-tcode` → `/FPG/torneio/ccode-tcode`) | FPGPage (estrutura em «A /FPG por dentro», abaixo) | pull-torneiosNNN.json, jovens_YYYY.json, CLUBES/clubes_sub_14&18, drive/aquapor-data (só os do `fpg-files-index.json`) |
| `/FPG/drive` (+ `/FPG/drive/torneio/:tkey`) — a série «Drive» da /FPG, dentro da FPGPage desde 20/12/2026; o antigo `/drive` (+ `/torneio/:tkey`) redirecciona, com o mesmo torneio e a query | FPGPage (`pages/drive/driveSerie.tsx`) | drive-data-YYYY-MM.json, aquapor-data-YYYY-MM.json |
| — (`/bjgt` e `/bjgt-legacy` → redirect `/major`) | BJGTPage.tsx é MÓDULO (bjgtMajorDivision, FStats/HoleDiff/ManuelDay) consumido pela MajorPage; os dados vivem em `src/data/major/bluegolf.ts` — UI standalone removida 2026-07-02 | brjgt*_*.json, wjgc_*.json |
| `/bjgt-analysis/:fed?` | BJGTAnalysisPage | data.json por jogador |
| `/major` (+ `/:source/:year`) | MajorPage | funde Doral + BJGT/EOWAGR no CircuitShell, agrupado por série/ano |
| — (`/doral` e `/doral-legacy` → redirect `/major`) | DORALPage.tsx é MÓDULO (doralEvoFor, doralMajorDivision) consumido pela MajorPage; os dados vivem em `src/data/major/doral.ts` — UI standalone removida 2026-07-02 | ftm_doral_*.json |
| `/comparar` | redirect no `App.tsx` (a vista é `pages/comparar/CompararCampos.tsx`) | **saiu da barra 2026-10-13** → `/campos?view=comparar` (vista «Comparar» dos Campos: Campo A vs B · Vantagem de Tee — `CamposCompareView`); comparar jogadores = `/jogadores/{fed}?comparar=1` (na ficha de um jogador, não na lista) (`pages/jogadores/CompararJogadores.tsx` na vista «⚔️ Comparar» dos Jogadores) |
| `/simulador` | SimuladorRedirect | **vista dos Campos desde 2026-10-13** → `/campos/<campo>?view=sim` |
| `/calendario` | CalendarioPage (dados em `src/data/calendarEvents.ts`) | players.json (aniversários) |
| `/draws` | — | **saiu da barra 2026-10-13** → `/jogadores/52884?view=draws` (vista «🤝 Draws» só na ficha do Manuel; DrawsPage embebida no PlayerDetail) |
| `/kids2/listas` | kids2/ListasPage | listas de inscritos (Entry Lists) com link para as fichas · hcp-listas-ligacoes.json (gerado pelo agregador) |
| `/om-cgss` | OmCgssPage | Ordem de Mérito Júnior CGSS de hoje (a tab `OmRankingTab` de `fpg/fpgOmRanking.tsx` sem prova aberta) · om-cgss-junior.json |
| `/titulos` (+ `/:tab`) | TitulosPage | vista histórica de campeonatos de jovens FPG (3 tabs) |
| `/titulos/nacional` | TitulosPage (tab Nacional) | fpg-nacionais-historico.json (Campeões Nacionais Sub-10→18, 2005-2026; reusa JovensAnaliseView) |
| `/ffg` (+ `/info/:key` — `joueurs` = lista de jogadores FR estilo /rfeg/info/jugadores, `categorias`) | FFGPage | ffgolf-catalog.json + ffgolf/{year}_{slug}.json (torneios juvenis franceses); france-players.json (roster c/ contagens, `src/pages/ffg/PlayersView.tsx`) |
| `/rfeg` (+ `/:compId`, `/:source/:id`) | RFEGPage | rfegolf-* + livegolfscoring + nextcaddy + fcg (torneios juvenis espanhóis) |
| `/provas` | ProvasPage (+ `pages/provas/`) | pja-provas-2027.json (as provas de Portugal, as mesmas do separador Provas do ranking PJA) + provas-intl-2027.json (os internacionais, de `docs/torneios-intl-2027`) + provas-egr-2027.json (as provas júnior do EGR de 2026, prováveis em 2027: `node scripts/build-provas-egr.js`, a correr depois do `build-provas-intl.js` e quando o EGR tiver eventos novos; as que já estão noutra fonte juntam-se-lhe em `juntar`) + resultados-ao-vivo.json. Calendário e análise, Comparar campos, Frequência do campo; estado no endereço (`?vista=&esc=&circ=&sexo=M|F&wagr=1&passadas=1&prova=&aba=&marca=`; o filtro de sexo só tira provas que dizem o sexo — as do EGR). Contas em `data/provas/provasModel.ts` **Datas (08/12/2026):** o calendário só mostra provas com a data de 2027 lida numa página (`scripts/provas-pesquisa-2027.json`, com a fonte e a citação na análise); as outras ficam atrás de «❔ Mostrar as sem data de 2027» (`?semdata=1`), com a data de 2026 dita como de 2026 — ver `docs/torneios-intl-2027/README.md`. **Sem o Drive Challenge (10/12/2026):** o Manuel não pode jogar (Sub 14 em 2027, índice abaixo do mínimo de 10,0 dos Termos); a página tira-o no carregador (`CIRCUITOS_FORA_DA_PAGINA`/`semCircuitosDeFora` em `provasModel.ts`) e o `pja-provas-2027.json` continua a tê-lo para o separador Provas do ranking PJA. **Fase 3 (09/12/2026), centrada no Manuel:** vista «🌍 WAGR e campos curtos» (`?vista=wagr`: as provas do WAGR com a força da última edição, o escalão, a marca, os metros e o SD do par do Manuel — `manuelNaProva`, `edicaoWagr`); a pílula WAGR traz a força; na análise, «⚠️ Nos mesmos dias» (`nosMesmosDias`: as outras provas com data que calham nos mesmos dias) e as ligações ao site — a /major (`prova.major`, tabela escrita à mão em `scripts/lib/provas-no-site.cjs`, que também dá a força de 2026 às provas de Portugal pelo nome igual na lista do WAGR → `wagrPt`) e o /calendario (`pages/provas/noCalendario.ts`: mesmo dia e mesmo nome; abre no mês, `?mes=AAAA-MM`). Prova nova na /major → acrescentar à tabela `MAJOR` e correr os dois construtores. |
| `/fig` (+ `/:id`) | FedergolfPage | federgolf-index.json + federgolf/{id}.json (provas juvenis da Federgolf, Itália: todas desde 2022, 2018–2021 só com portugueses) — ver [italia.md](italia.md) |
| `/england` (+ `/:source/:key`) | — | **arquivada 2026-10-13** → `/major/reidtrophy/<ano>` (dados england_* continuam no kids2; ver `scripts/_archive/england/LEIA-ME.md`) |
| `/global-junior` (+ `/:slug`) | GlobalJuniorPage | gjgl-catalog.json + gjgl/gjgl_{slug}.json (Global Junior Golf Live) |
| `/egr` (+ `/evt/:id`, `/info/jogadores`, `/jogador/:id`) | EGRPage | egr-ranking.json + egr/egr-events-list.json + egr/events/egr_{id}.json (European Golf Rankings) |
| `/wagr` (+ `/evt/:id`, `/info/jogadores`, `/jogador/:id`) | WAGRPage | wagr-ranking.json + wagr/wagr-events-list.json + wagr/events/wagr_{id}.json (World Amateur Golf Ranking) |
| `/faldo` (+ `/:source/:key`) | — | **arquivada 2026-10-13** → redirecciona para `/major/faldomadeira/2026` (ver `scripts/_archive/faldo/LEIA-ME.md`) |

### A /FPG por dentro (21/10/2026, depois dos passos 1–8)

| O quê | Onde vive |
|---|---|
| Rotas ↔ estado (`/FPG/jovens`, `/sto`, `/clubes`, `/pja`, `/inscricoesAbertas`, `/rankingPJA`, `/rankingSub12`, `/classificacoes`, `/inscritos`, `/jovens/inscritosCN`, o antigo `?ct=`) | `src/pages/fpg/routes.ts` |
| Vista «🟢 Inscrições abertas» (`/FPG/inscricoesAbertas`, 23/11/2026): torneios com inscrições abertas em todos os clubes; dados de `public/data/inscricoes-abertas.json` (`scripts/scrape-inscricoes-abertas.js`, workflow `update-inscricoes-abertas.yml`). Na barra da /FPG: **Torneios · Inscrições abertas · Classificações** — os rankings PJA e Sub-12 saíram da barra (pedido dela, 23/11/2026), os URLs continuam a abrir | `src/pages/fpg/InscricoesAbertasView.tsx` |
| Carregar os dados (pull-torneios, Clubes, Jovens, drive/aquapor mensais do PJA, playersDB) e as listas derivadas | `src/data/fpgPageLoader.ts` (hooks `useFpg*`) |
| Que ficheiros existem (pull-torneios, drive-data, aquapor-data) — **nada de sondar nomes até dar 404** | `public/data/fpg-files-index.json`, gerado no `predev`/`prebuild` por `scripts/build-fpg-files-index.js` (gitignored; o Vercel gera-o em cada deploy); lido por `src/data/fpgFilesIndex.ts`; os mensais do Drive/AQUAPOR entram só por `loadDriveMonthly` (`src/data/drive/driveLoader.ts`, `cachedFetchJson` — a /drive e o Ranking PJA da /FPG partilham o pedido) |
| Ranking Sub-12 e Classificações | `src/data/fpgRankingsLoader.ts` |
| Torneios → entradas do CircuitShell (Todos/STO/PJA, Jovens, Clubes), deep-link `tkey` → (entrada, escalão) | `src/pages/fpg/fpgCircuitData.ts` (`buildFpgEntries`, `buildJovensEntries`, `buildClubesEntries`, `resolveFpgTkey`) |
| Clubes: formatos de equipa, match play 3-way, nº de jogadores e voltas sem classificação por pancadas | `src/data/clubesFormats.ts` (`clubesIndividualTournament`) · abas «Grupos»/«Match Play» em `src/pages/fpg/fpgClubes.tsx` |
| Detalhe do torneio | `TournamentDetail` (via `division.renderFull`) + abas extra (`fpgPastEditions`, `fpgMatchplay`, `fpgOmRanking`) |
| A página | `src/pages/FPGPage.tsx` (~800 linhas): barra, escolha da vista, itens da sidebar, rankings e painel de inscrições |

- **Todas as vistas de torneios passam pelo `CircuitShell`** (Todos, STO, PJA, Jovens, Clubes). Ficam fora: Ranking PJA, Ranking Sub-12 por SD, Classificações (`PJARankingView`, que usa a vista da capacidade `ranking` — `CircuitRankingView`: 📊 Tabela + 🏆 Ranking, contas em `src/data/ranking/fpgRanking.ts`) e o painel de inscrições (`InscricoesPanel`).
- **O torneio aberto sai só do URL** (`/FPG/torneio/{ccode}-{tcode}`): `resolveFpgTkey` sobre as entradas da vista aberta dá `selectedId`/`selectedDivKey` ao shell; clicar na sidebar navega (`onSelectEntry`/`onSelectDivision`). Não há `selected`/`cur` nem efeitos URL↔estado do torneio (saíram no passo 8). O único estado é a vista (`seriesFilter`, `navMode`): um `/FPG/torneio/…` mantém a vista em que se estava.
- **Interruptor «Circuito» na barra** (09/12/2026, ela: «cria um filtro GJG e PJT… para conseguir ver apenas essas provas ou não as ver»): `Todas · GJG · PJT · GJG+PJT · Sem GJG/PJT`, o mesmo `TabRow` das séries (uma caixa de escolha destoava — «não tem nada a ver com nada»), depois da Série; não aparece nos Clubes. Vive no URL (`?circ=gjg|pjt|gjg-pjt|sem`) e filtra as entradas antes do shell (`shellEntriesVistas`); a prova aberta fica sempre na lista, e mudar o filtro com uma prova que não passa volta à lista da série. A que circuito pertence uma prova: `src/data/circuitoDaProva.ts` — a marca `circuito: "GJG" | "PJT"` das entradas em destaque (`featuredTournaments.ts`, também pelo `tcodeReal`), senão o nome (`GJG`/`GjG`/«Global Junior Golf»; «International Junior Classic»/«Portugal Junior Tour»). Prova nova do PJT/GJG em destaque → levar a marca.
- **🇵🇹 PT na /FPG e na /drive = há portugueses nos resultados, nas inscrições OU no draw** (09/12/2026, ela: «quando seleciono o botão PT desaparecem as provas… mas há PT inscritos… o do Manuel funciona»). `tournamentHasPt` (`src/data/fpgUtils.ts`, ao lado do `tournamentHasManuel`) dá o `hasPt` da entrada: conta quem a fonte marca como português (`_isPortuguese`/`isPortuguese`, o Manuel), quem tem país Portugal (`country`, ou o «clube» que é um país) e as listas sem país nenhum (as da FPG — federados); os desinscritos não contam. Antes só contavam os resultados com `_isPortuguese`: as provas por jogar e as só da FPG saíam todas e o PT era quase um segundo ★ Manuel (106 de 644). Agora saem só as provas sem nenhum português (na prática, GJG/PJT só com estrangeiros ou ainda sem inscritos).
- Deep-link de um torneio que não está na vista aberta: match play de Clubes → passa para Clubes (`tkeyToClubes`); Drive e Circuito Portugal Golf → `/FPG/drive/torneio/…` (`tkeyDriveTarget`: pelos mensais do PJA, ou pelo nome nos torneios lidos — os quadros do Circuito que a /provas liga). Enquanto falta algum lote de dados o shell fica «a carregar» (`tkeyPending`), para não reescrever o URL com o torneio por omissão.

> **Páginas legadas** — `/bjgt-legacy` e `/doral-legacy` foram **removidas** 2026-07-02 (redirect → `/major`, que tem paridade total via CircuitShell; BJGTPage.tsx/DORALPage.tsx sobrevivem como módulos de dados+componentes ricos consumidos pela MajorPage). **`/kids-legacy` (KIDSPage) foi REMOVIDA em 2026-08-06** (sunset; redirect → `/kids2`). As 4 funcionalidades que bloqueavam o sunset resolveram-se assim: **(1)** tabela H2H detalhada → o `kids2/components/MatchupVsManuel.tsx` foi elevado à paridade (±par por lado, coluna Resultado c/ tinte, Dif. em ±par, médias de posição; e corrigidos 2 bugs: `totalGross ?? 0` a poluir médias e confrontos perdidos quando um jogador está em 2 flights do mesmo torneio, caso England cross-trophy); **(2-4)** Previsão WHS, Course Tab e Scorecards históricos NUNCA foram exclusivas — vivem no `kids/FieldRivaisDashboard.tsx`, que o kids2 renderiza em `/kids2/next-t` (tabs `?tab=previsao|campo|scorecards`). Apagados: `KIDSPage.tsx` + cadeia legacy-only (`kids/RivalDetail`, `RivalCharts`, `H2HSortableTable`, `RivaisSidebar`, `AnaliseSection`, `MemberHistTable`, `TournScorecard`, `courseScorecards`, `dobInference`, `tournDef`, `types`). **Mantêm-se** em `src/pages/kids/`: `FieldRivaisDashboard.tsx` + `CourseTab`/`PrevisaoTab`/`previsaoModel`/`HistoricScorecardsTab` (partilhados com o kids2). O array manual `D` da KIDSPage morreu com ela (a armadilha D vs TG_D ficou resolvida).
>
> **Junior Tour Scotland:** a página (363 linhas, nunca ligada às rotas) saiu do `src/` a 23/10/2026 para `scripts/_archive/ScotlandPage_v1_ate-2026-10-23.tsx` (ver `LEIA-ME.md`). **Decisão 2026-07-02: os dados NÃO são úteis/fiáveis — só volta com uma fonte de dados boa.** Os `scotland-jts-*.json` e o `scrape-junior-tour-scotland.js` ficam.
>
> **`NacionaisJovensPage.tsx` foi REMOVIDA em 2026-07-02** (era código morto: lazy-importada sem `<Route>`). A funcionalidade vive na tab **`/titulos/nacional`** (`TitulosPage`), que reusa o mesmo `JovensAnaliseView` com os mesmos dados. A secção "Página `/nacionais-jovens`" mais abaixo descreve o pipeline de dados (continua válido) mas a página/rota já não existem.

### O Drive por dentro (22/10/2026, fase 1 da reescrita por tipo de torneio)

> **Desde 10/12/2026 o Drive é a série «Drive» da /FPG** (`/FPG/drive`, pedido da Mariana:
> «podia ir tudo para /FPG a não ser que fique muito pesado»). **Desde 20/12/2026 vive DENTRO
> da FPGPage** (ela: «não gosto de como ele está a navegar diferente, tem de ser incluído
> totalmente no FPG») — a DrivePage, página à parte, foi apagada. Os dados carregam-se sempre
> (`useDriveData`, `src/data/drive/useDriveData.ts`: os mensais de 2026 primeiro, os anos antes
> depois; ~0,8 MB gzip a mais); a série é um `SeriesKey` como as outras («drive»), e as suas
> peças — filtros, entradas, «Época», «Equipas», URL — estão em `pages/drive/driveSerie.tsx`
> (`useDriveSerie`). A série Drive sai do CAMINHO no mesmo render (`seriesFilter` derivado de
> `ehRotaDoDrive`): guardada em estado, ficava um render atrasada e o URL andava aos saltos
> entre o torneio por omissão do «Todos» e o da série. A barra é a da /FPG (Vista e Série,
> `FpgSeparadores`) e a seguir as séries Tour · Challenge · **Circuito Portugal Golf**, os
> anos e o ★ Manuel; por baixo, zonas e «Classificação». Sem a senha que a DrivePage tinha.
> O botão «🇵🇹 DRIVE» saiu da barra de cima; `/drive…` redirecciona (`DriveRedirect`,
> `App.tsx`); os links para torneios passam por `tournamentUrl("drive", …)` ou, pelo nome,
> `linkDoTorneioFpg` (`utils/format.ts`, `DRIVE_ROUTE`). O «🏅 Ranking por pontos» (e o
> Ranking Sub-12 do Drive, `nav=ranking-sub12`/`s12*`) **saíram** nesse dia; a «Época»
> ficou, agora pelo `seasonRender` do CircuitConfig. O Ranking Sub-12 da /FPG
> (`/FPG/rankingSub12`, fora da barra desde 23/11) é outro e não mudou.
>
> **No «Todos» da /FPG também aparecem as provas do Drive** (10/12/2026, ela: «em todos não estão
> a aparecer os drives»). Desde 20/12/2026 são as MESMAS entradas da série Drive (`buildDriveEntries`
> + `comDetalheDoDrive`, com «Época», «Edições anteriores» e «Equipas») e **abrem no próprio «Todos»**
> (`/FPG/torneio/…`): as de 2026 em diante (também as anunciadas) e, dos anos antes, as que os
> seguidos jogaram (as que vêm nos ficheiros da /FPG) — `driveNoTodos` na FPGPage. As regras da série
> (edições pela série + campo, «Época», quadros do Circuito) aplicam-se só a elas (`idsDoDrive`, que
> inclui as edições de 2021–25); nunca são a que a /FPG abre ao entrar (`foraDoDefault`). Um link
> `/FPG/torneio/…` para uma prova antiga que não está no «Todos» passa para a série Drive
> (`tkeyDriveTarget`). Ela: «os antigos não me chateia não estarem aqui».
>
> **Provas futuras na /FPG: até ao fim do mês seguinte** (20/12/2026, ela: «só mostra por default as
> provas até o final do mês seguinte… mas tem de haver um botão para ver todas»; substitui a regra de
> 03/12, «os anos futuros só com o ano escolhido»). Opção `futurosAteFimDoMesSeguinte` do CircuitShell
> (ligada no `FPG_CONFIG`): com «todos os anos», as provas depois de `fimDoMesSeguinte(hoje)`
> (`utils/dias.ts`) ficam escondidas, e o botão «📅 Todas as futuras» (só quando há alguma) mostra-as;
> escolher um ano mostra o ano inteiro. Contas em `ui/circuit/filtroAno.ts` (`passaJanelaFuturos`).
>
> **Circuito Portugal Golf = o antigo Circuito AQUAPOR** (a FPG mudou-lhe o nome em 2027):
> a mesma série, que por dentro continua `aquapor` (ficheiros `aquapor-data-*`, a chave
> `series`); as edições de 2024–26 são as anteriores. Quem é de que série diz-se pelo nome,
> numa só regra para o site e os scrapers: `DRIVE_NOME_RE`, `CPG_NOME_RE`,
> `serieDriveDoNome`, `ehProvaDoDrive` em `src/constants/drivePoints.ts` (os scripts por
> `scripts/lib/drive-points.cjs`). Desde 2027 cada torneio do Circuito vem em **8 quadros**
> da FPG (escalão × sexo: «… Sub14 H», «… + 18 S»; `quadroDoCircuito`), que a lista junta
> numa só entrada com um separador por quadro («Sub 14 Masculino»…, `mergeAquaporSexGroups`).
> Na lista, o cabeçalho diz o nome do ano (`nomeDaSerieDrive`: «Circuito AQUAPOR» até 2026),
> mas as edições casam pela série de sempre (`editionKey`): o Morgado de 2027 tem por edição
> anterior o AQUAPOR do Morgado de 2026. Como o AQUAPOR não tinha quadros, a edição anterior de
> um quadro é o torneio desse ano só com quem nele estaria — o sexo e o escalão do quadro
> (`quadroDoEscalao`: Sub 14 e mais novos, Sub 16, Sub 18, os outros +18), lugares refeitos
> (`divisaoDoQuadro`, `driveSub12.ts`, o `matchDivision` que `useDriveRegras` dá ao shell).

| O quê | Onde |
|---|---|
| Mensais `drive-data`/`aquapor-data` (pelo índice, `cachedFetchJson`; partilhados com o Ranking PJA da /FPG), arranque (`loadDriveData`: crus + voltas expandidas + players), equipas das Finais (`loadDriveEquipas`), inscrições/draws (`loadDriveAdmissions`) | `src/data/drive/driveLoader.ts` |
| Lista de torneios do Drive: `attachDriveAdmissions` (⚠ pendura nos próprios objectos), `buildDriveSource` (futuros sintéticos + provisório da Final fundido), `filterDriveSource` (série/ano/zona) | `src/data/drive/driveSource.ts` |
| Adaptador para o CircuitShell (`buildDriveEntries`, `DRIVE_CONFIG`, `mergeDrivePlaceholders`) | `src/data/drive/driveCircuitData.ts` |
| Pontos da «Época» e Classificação por escalão (`buildSub12Data`, `filterBySub12Series`, `filterTournByEsc`, `driveEntriesByEsc`) | `src/data/drive/driveSub12.ts` |
| A «Época» de cada torneio (grelha jogador × etapa, `DriveSeason`): `driveSeasonRender` → `seasonRender` do CircuitConfig | `src/pages/drive/driveEpoca.tsx` |
| Os dados (mensais, inscrições, equipas, fonte da lista, edições) | `src/data/drive/useDriveData.ts` |
| A série dentro da FPGPage (filtros, URL, barra, entradas, «Época», «Equipas») | `src/pages/drive/driveSerie.tsx` (+ `pages/fpg/FpgSeparadores.tsx`, `FPGPage.tsx`) |

- **Abrir o torneio certo (decisão B, 22/10/2026):** o CircuitShell da /drive fica
  «a carregar» até chegarem as inscrições (`fpg-admissions-draws.json`) — os
  torneios por jogar (a Final de 07/11) só entram na lista com elas, e o shell
  escolhia antes o penúltimo. Teste com os dados reais:
  `src/data/drive/__tests__/driveOpenLatest.realdata.ts` (o `realDataFetch.ts` põe o
  `fetch` a ler `public/data`).
  **Qual abre (02/12/2026):** o mais recente que já tem gente — resultados ou
  inscritos (`driveEntradaPorOmissao`, `src/data/drive/driveSource.ts`; o ano por
  omissão, `driveDefaultYear`, é o dele). Os torneios só anunciados, sem ninguém,
  nunca passam à frente: a regra de 30/10 («o ano do próximo torneio») saltava para
  2027 mal passava o último Challenge de 2026 e abria o de 27/02/2027 com 0
  jogadores. Num ano escolhido à mão em que ninguém tem gente, abre o próximo por
  jogar. Os testes com dados reais correm com o dia de hoje: verificam a regra,
  nunca um ano fixo (o antigo esperava 2026 no Challenge e falhou a 02/12/2026).

- **O URL é a única fonte de verdade (decisão A, 22/10/2026;
  `src/data/drive/driveUrl.ts`)** — como a /FPG: o torneio E o escalão abertos
  vivem só no caminho `/FPG/drive/torneio/{ccode}-{tcode}` (`resolveDriveTkey` →
  `selectedId`/`selectedDivKey` do shell; clicar na sidebar ou num escalão navega
  com `replace`). Os filtros vivem na query (`parseDriveQuery`/`driveQueryString`:
  `series`, `manuel`, `region`, `esc`, `year`, e a aba em `tab`; os do antigo
  Ranking — `nav`, `s12*` — ignoram-se); só as acções do utilizador os mudam — não há
  efeitos de «reset» ao montar. Não há estado do torneio na página nem efeitos
  URL↔estado: **não os voltar a pôr.**
  - Torneio por omissão (sem torneio no URL, ou escondido pelos filtros): é a
    página que escolhe — o primeiro por data, na ordem da lista (o shell
    desempata pelo nome e escolhia outro na Final Nacional do Challenge). Ao shell
    passa-se sempre um `selectedId` (sentinela enquanto não há), para ele nunca
    escolher sozinho.
  - Deep-link de outra série/ano/zona: é «consumido» uma vez
    (`driveFiltersForTkey` muda série/ano/zona/escalão/★Manuel para ele aparecer);
    depois, mudar filtros que o escondam abre o mais recente.
  - Links antigos: `?t={id da entrada}` redirecciona para o caminho
    (`legacyDriveT`); `…_R1`/`…_Total` abrem o torneio.
  - Torneios com várias voltas ficam com o tcode da FPG (acabou a reescrita
    para `…_R1`, que saía da lista antiga `buildGroups`, apagada).
  - Testes: `src/data/drive/__tests__/driveUrl.realdata.ts` (com os dados reais).

- **«Classificação» por escalão (decisão H, 22/10/2026)** —
  `driveEntriesByEsc`/`filterTournByEsc` (`driveSub12.ts`): no Tour e no AQUAPOR
  (divisões sem escalão) cada torneio fica só com os jogadores do escalão
  (escalão do jogador no torneio, comparado pela tabela única `model/escalao.ts`)
  e as posições refazem-se em CÓPIAS; no Challenge ficam os eventos que têm esse
  escalão, com todos os escalões. Já não se reescreve `p.pos` dos jogadores
  partilhados (o efeito passava ao leaderboard e aos pontos do Ranking Sub-12).
- **Ranking (decisões D e G, 22/10/2026) — saiu a 10/12/2026** (ela: «ranking por
  pontos e ranking Sub-12 deixa de ser relevante, pode desaparecer»). Fica a aba
  «Época» de cada torneio: a grelha jogador × etapa da época (série/zona/ano), no
  escalão aberto ou todos, com os pontos de sempre; no Circuito Portugal Golf rapazes
  e raparigas à parte. Título «Circuito AQUAPOR» até 2026, «Circuito Portugal Golf»
  depois; as etapas por jogar vêm do calendário (`fpg_aquapor` até 2026, `dest_cpg` depois).
- **Bandeiras (decisão F, 22/10/2026)** — o playersDB da /drive é o da /FPG
  (`loadFpgPlayersDB`, `src/data/fpgPlayersDB.ts`): `players.json` +
  nacionalidades dos federados estrangeiros (bandeira antes do nome, nascimento
  e sexo) + os seguidos no /kids (↗). ⚠ O nascimento é o do `federados.json`
  (pelo `federados-lite.json`): o `players-nationality.json` tem-no um dia antes
  em ~9 mil federados. A seta ↗ prefere o id canónico do mapa das páginas de
  circuito ao link por nome do playersDB (`TournPName`).
- **Calendário (decisão E, 22/10/2026)** — sai dos dados: `driveCalendar`
  (`src/data/drive/driveCalendar.ts`) sobre os torneios do Drive (resultados dos
  mensais + os por jogar das inscrições da FPG), um por evento, da série e do ano
  da barra; «hoje» = `todayIso()`. A lista escrita à mão (`CAL_ENTRIES`) saiu —
  todas as datas que lá estavam existem nos dados (o «3º DT Sul» de 04/04 é na
  Quinta do Vale, não na «Penina (TBC)»); entram também os Açores e as Finais.
- **Abrir mais depressa (decisão I, 22/10/2026)** — (1) nascimento/sexo/país/HCP
  dos federados vêm do `federados-lite.json` (~0,9 MB, gerado no build por
  `scripts/build-federados-lite.js`, gitignored) em vez do `federados.json`
  (~19 MB): os hooks `useFedBirthdates`/`useFedGenders`/`useFedCountries`/`useFedHcp`
  (`ui/InscricoesComponents.tsx`) — servem todas as páginas de torneios; o
  `federados.json` fica para /jogadores, Draws, nomes→federado da /rfeg e scripts.
  **HCP (30/11/2026):** a lista de federados só se descarrega à quarta; para os
  jogadores seguidos, quando o histórico WHS (`output/{fed}/whs.json`, diário) foi
  apanhado depois da lista (`summary.json` `lastRun` > `generated`), o HCP do lite é
  o desse histórico — o mesmo «Índice» da ficha. É isto que mostra a coluna «HCP
  actual» das Inscrições (Harry Seabrook: 11.3 na lista de 26/11, 8.5 na ficha).
  (2) Mensais em dois tempos (`loadDriveDataProgressive`): primeiro só o ano mais
  recente (e o `players.json`), depois — já com as inscrições — tudo, com as
  nacionalidades; os botões de ano, as «Edições anteriores» e as bandeiras
  completam-se depois; um link para outro ano / torneio que ainda não chegou /
  `?t=` espera pelos restantes meses (`needAll`). (3) Inscrições só do Drive:
  `fpg-admissions-draws-drive.json` (~1,5 MB, `scripts/build-drive-admissions.js`)
  em vez do ficheiro de toda a FPG (~12 MB); `loadFpgAdmissionsDraws({ url })`
  guarda uma cache por ficheiro. Testes: `build-federados-lite.test.js`,
  `driveAdmissionsSubset.test.ts`, `driveProgressive.realdata.ts`.
