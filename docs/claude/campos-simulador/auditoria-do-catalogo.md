# `/campos`, `/simulador` e Vantagem de Tee — parte 1 de 2

> Parte de [campos-simulador.md](../campos-simulador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## Auditoria do catálogo de campos — trava de regressão (2026-10-22)

`scripts/audit-courses.js` (`npm run audit:courses`; `--no-fail` para só ver,
`--json` para máquinas) mede o catálogo **como o site o mostra**: empacota com o
esbuild o próprio `buildAllCourses`/`splitCourses` (`src/data/courses.ts`) e
corre-o sobre master + away + `melhorias.json` + `extraCourses.ts` — não há uma
segunda cópia da fusão nem dos aliases (`courseAliases.ts`). Tectos em
`BASELINE`: grupos duplicados (mesmo campo com nomes que a canonização não
junta), torneios como campos (fora de `tournamentCourses.ts`), campos away sem
metros, tees no pior campo. Corre no `update-data.yml` logo a seguir ao
`extract-courses`; se passar um tecto, os dados publicam-se na mesma e o job
acaba vermelho. **Corrigir a origem e descer o tecto — nunca subir.** Regras
testadas em `scripts/audit-courses.test.js`. Veio do ramo
`arquivo/course-data-single-source` (17/08), refeito sobre o main.

## PNGs da volta nos torneios (2026-10-16)

Os PNGs do simulador (`OverlayExport`) também saem de qualquer volta do Manuel
num torneio: por baixo do leaderboard de cada volta (`ScorecardLB` — FPG,
MAJOR, FFG, RFEG, circuitos) aparece «📷 Partilhar volta», já preenchido com
campo, tee, metros, SI, scores, HI/CH, SD, torneio, volta, data e posição.
Os dados montam-se em `src/ui/overlay/fromRound.ts` (`overlayFromRound`); o
painel é `src/ui/ShareRoundPanel.tsx` (carrega o `OverlayExport` só ao abrir).
Quando o torneio da volta só traz o escalão (MAJOR: `name` = divisão, `campo`
vazio), o nome e o campo vêm de `ScorecardOptions.shareEvent`/`shareCourse`.
Cobre todos os torneios com cartão buraco a buraco: FPG, MAJOR, FFG, RFEG,
Global Junior, circuitos, USKids (também pelo `ScorecardLB`) e o Drive (o
`TournamentDetail` e o `ScorecardLB` local da vista antiga). Sem CR/Slope
(USKids) há PNG na mesma, só sem SD/CH; SI só entra se for 1..n sem repetidos
(a USKids põe metros no `si` quando não tem SI); datas pelo `isoDate`
(«M/D/AAAA» da USKids é americano). Só ficam de fora as tabelas só com totais.

**Resumo / Scorecards** (torneios de várias voltas, que ABREM no Resumo): o
painel lista o **torneio completo** de cada jogador com 2+ voltas («Torneio ·
1º · Nome — 78+72 = 150», junta as voltas pelo fed — o `scoreId` da FPG muda
de volta para volta) e cada volta («R2 · 10º · …»); por omissão o torneio do
Manuel. Com o torneio completo só aparecem os desenhos «🏁 Resumo do torneio»
(`designs/resumo.tsx`: Resumo do Torneio, Voltas lado a lado com a linha Δ
buraco a buraco, Evolução «78 → 72»); com uma volta, os outros. Opções em
`overlay/shareOptions.ts`; o SD da volta é o `computeRoundSD` (fpgUtils).

No painel: **«🖼 Ver sobre uma foto»** (pré-visualização sobre uma foto do
telemóvel — não entra no PNG) e o **estilo fica guardado** no browser
(`ov_style`: fundo, opacidade, texto, o que mostrar, posição/tamanho do logo).
Sombras no texto NÃO (pedido antigo: «zero sombras», ver `TS` em shared.tsx).

Regras dos desenhos (revistos todos a 2026-10-16, com uma volta real):
- **Vão para cima de fotografias:** nenhum bloco é 100% opaco — cabeçalhos,
  barras e cartões claros usam `fillA(cor, fa)` (`overlay/shared.tsx`), com a
  opacidade do seletor «Opacidade do fundo» do painel (`P.fa`).
- **Números dos buracos com a largura da célula** que está por baixo (o
  «Tour + Nome» tinha 36 px sobre quadrados de 28 e desalinhava).
- **Quadrados como no cartão:** bogey 1, duplo 2, triplo ou pior 3; birdie 1
  círculo, eagle 2 (`Rings`/`ringsFor` em `overlay/badges.tsx`, por cima da
  célula, sem mudar o tamanho). Legenda: Tri (+3) e Quad+ (+4…), contados em
  `countHoles`.
- **Largura = a do cartão dos buracos** (`width: min-content` no contentor,
  no `OverlayExport`): campo, torneio e barras quebram em linhas em vez de
  esticar o PNG — é para o IG, por cima de imagens. Os verticais ficam de fora.
- Os anéis ficam encostados ao bordo e o meio fica sempre livre para o
  algarismo (a letra encolhe um pouco se for preciso) — por baixo cortavam o 9.
- **Nome completo** do jogador da volta (`data.player`); no painel dos torneios
  escolhe-se qualquer jogador que acabou a volta (o Manuel por omissão).
- **Logos** (`overlay/logos.ts`, ficheiros na galeria `public/Logos/` (o 📁), PNG
  transparentes recortados): escolhem-se no painel (em cima/em baixo, S/M/L) e
  entram no PNG; altura fixa, nunca alargam o cartão. `match` escolhe-o à
  partida pelo nome do torneio (CGSS + Faldo nos torneios Faldo). Para juntar
  outro logo: pôr o PNG em `public/Logos/` e uma linha em `OVERLAY_LOGOS`.
- **Partilha só com o ficheiro** (`navigator.share({ files })`): com `title`, o
  «Copiar» do iPhone copiava o texto e não a imagem.

## Simulador dentro dos Campos (2026-10-13)

O `/simulador` passou a ser a **3.ª vista do `/campos`** (Scorecard · Como jogou ·
Simulador), pedido da Mariana. `SimuladorView` (em `SimuladorPage.tsx`) recebe o
campo da lista dos Campos e o sexo da barra; tee, buracos, jogador, HI, PCC,
allowance e o modo manual (botão «Sem campo») ficam na própria vista. URL:
`/campos/<campo>?view=sim&tee=…&player=…` (`view=manuel` = Como jogou). O
`/simulador` antigo redirecciona (`SimuladorRedirect`: `?course=X` → caminho).
Na barra, «Campos» passou para 3.º lugar e «Simulador» saiu. O Comparar ficou
de fora de propósito (é jogador contra jogador, não depende de campo).

## Redesign /campos + /simulador (2026-06-13)

Sessão grande de melhorias visuais e funcionais às páginas `/campos` e
`/simulador`. **Sem gráficos** (decisão da utilizadora). Doc de pesquisa/ideias
em `docs/melhorias-campos-simulador.md`.

### Módulos partilhados novos

| Ficheiro | Exporta | Papel |
|---|---|---|
| `src/utils/teeGroups.ts` | `physicalTeeGroups(tees)`, `physicalTeeKey(tee)`, `sexesIn(groups, pick)`, tipos `SexKey`/`TeeRating`/`PhysTeeGroup` | Agrupa tees por **tee FÍSICO** (cor + distância total). O mesmo tee aparece como entradas M e F separadas (CR/Slope diferentes) — aqui junta-se tudo: `h18`/`f9`/`b9` (ratings por sexo) + `teeBySex` (objecto Tee por sexo, para selecção). Chave = `teeGroupHex(name, scorecardMeta.teeColor)|round(distances.total)|teeNameBase(teeName)`. |
| `src/ui/TeeBars.tsx` | `TeeBars` (default) | Barras de tees partilhadas entre Campos e Simulador. Uma barra por tee físico: **só a bolinha colorida** (`.tee-dot`, sem nome) + distância (bold, tamanho normal) + CR/Slope por sexo. Três modos: **display** (Campos, M/F como texto), **selector por sexo** (`onSelectTee`+`selectedTeeId`, Simulador — M/F viram botões), **selector de grupo** (`onSelectGroup`+`selectedGroupKey`, Campos — barra inteira clicável). |

⚠ **Regra do tee físico:** um campo tem N tees físicos (cor/distância); o CR e o
Slope é que diferem entre M e F — é o MESMO tee. Nunca listar "Amarelas M" e
"Amarelas F" como tees distintos (inflaciona a contagem). Usar `physicalTeeGroups`
/`physicalTeeKey` em todo o lado que conte ou liste tees.

### SimuladorPage

- **Persistência URL + localStorage** (`SIM_LS_KEY = "simulador_state_v1"`):
  campo, tee, modo de buracos, sexo, HI, PCC, allowance e jogador. URL tem
  prioridade no arranque (`readInitialSimState`); efeito espelha estado →
  query params (replace) + localStorage. Refrescar já não perde nada.
- **Selector de jogador** na toolbar (de `players.json`, default Manuel via
  `MANUEL_FED`): escolher um jogador carrega o `PlayerPageData` via
  `loadPlayerData(fed)`; o HI e o sexo seguem o jogador (ver "janela WHS,
  score-alvo e selector" abaixo — só em "Jogador (HI manual)" vale o HI escrito).
- **Simulador "E se?"** — reutiliza o `RoundSimulator` (que já existia na
  JogadoresPage). Projecta o HI após uma volta simulada (best-N de 20 via
  `whsQtyCalc`/tabela 5.2a + regra Exceptional Score), top-N, rondas
  deslocadas, tabela gross→HCP. Recebe `hcp=playerData.HCP_INFO`, `whs20`
  (últimas 20 com SD válido), `playerData` e `storageKey` (prop nova:
  persiste em páginas sem `:fedId` no URL).
- Selector de tees passou a usar o `TeeBars` partilhado (modo selector por
  sexo) — clicar num botão M/F continua a fixar o tee+rating do cálculo.

### SimuladorPage — janela WHS, score-alvo e selector (2026-09-15)

- **Cálculo único em `src/utils/whsCalc.ts`** (ver "Contas de handicap — um só
  sítio"): tabela 5.2a (quantas contam — **12 resultados → 4**, não 3
  — e o ajuste −2/−1/−1 para 3/4/6), resultados extraordinários, soft/hard cap
  com o `HCP_INFO.lowHcp` e máximo de 54. Validado contra o HI oficial: **178 de
  207 jogadores iguais à décima** (eram 133). Dos que falham, cerca de metade têm
  no site menos voltas do que a FPG conta; os outros são miúdos com muitas voltas
  de 9 buracos.
- ⚠ **`Number("")` é 0**: o `data.json` tem voltas com SD vazio. Filtrar a janela
  com `!isNaN(Number(r.sd))` deixava-as ocupar lugares nas 20, e o "E se?"
  tratava-as como SD 0. Usar sempre `parseFloat` (SimuladorPage, AnalysisView e
  RoundSimulator já o fazem). A ficha do jogador (`AnalysisView`) marca as
  melhores com o mesmo cálculo (`topRanks` + `historicExceptionalAdj`).
- ⚠ **A janela tem de levar os extraordinários JÁ aplicados pela FPG**
  (`historicExceptionalAdj`): cada volta extraordinária baixa-se a si e às 19
  anteriores. Sem isto o HI do pai (54907) saía 24,9 em vez de 23,3 e o
  score-alvo dele dizia "desce com ≤ 109". O `hi` de cada volta do site é o
  índice ANTES da volta — é contra ele que se mede o extraordinário. Teste com as
  20 voltas reais do pai em `whsCalc.test.ts`.
- **Score-alvo** (desce / entra nas N melhores / sobe / extraordinário, com o SD
  de cada limite e a posição nas melhores da volta que sai) e **"Esta volta no
  handicap"** (projecção do scorecard preenchido, com botão para o "E se?").
- **HI e sexo seguem o jogador escolhido**; só em "Jogador (HI manual)" (ou ao
  escrever no campo do HI) se usa o HI escrito. Abre sempre no Manuel.
- **Selector por grupos**: Manuel · Absolutos (`SIM_NAMED_PLAYERS`) · Madeira ·
  PJA · Percurso dos juniores. A Madeira junta a região do `players.json`, os
  escolhidos e o Drive da Madeira dos últimos 12 meses (Drive Tour + Challenge
  Sub-12/14) de `simulador-players.json`. Os escolhidos e os do Drive entraram no
  `players.json` com a tag `simulador` (o prune não os corta).
- **Lista de campos**: os mais jogados pelo jogador primeiro; o tee abre no
  habitual dele nesse campo. O casamento volta↔campo usa `courseMatchKey`
  (`playedDistance.ts`), que ignora a ordem das palavras — "Desertas+Machico" é o
  campo "Machico-Desertas" e "Serras" é "Serras-Serras".

### CamposPage

- **Hero KPI cards** (`<KpiCard>` em `.kpi-row`): Par, Tees (FÍSICOS), Jogadores. Distância
  e CR/Slope NÃO vão aqui (são por tee → vivem nas barras/tabela).
- **Header legível**: deixou de expor a `courseKey` crua; mostra tipo de campo
  (PT/Internacional/Torneio).
- **Barras de tees** (`TeeBars`, modo grupo): clicáveis — seleccionar um tee
  realça a linha na tabela e abre a coluna **Δm** (diferença de metros total
  para o tee seleccionado; sinal +/− = mais longo/curto; clicar de novo
  desactiva).
- **Tabela unificada (Scorecard + Ratings 18h)** — `ScorecardGrid`. Eliminou-se
  o split de tabs Scorecard/Ratings. Estrutura: **PAR e SI no topo, ACIMA da
  linha de cabeçalho** (para o cabeçalho colar aos tees), cabeçalho com colunas
  **CR/Slope por sexo** (cada M/F é uma CAIXA sem linhas internas), depois
  buracos 1-18 + OUT/IN/TOT. OUT e IN fechados dos dois lados (`.sc-col-out`/
  `.sc-col-in`). PAR/SI: rótulo com merge da coluna Tee+ratings, alinhado à
  direita; CR/Slope em branco (sem "–"). CR/Slope dos tees sem M ou F → célula
  vazia (sem "–").
- **Bloco F9/B9** — `CourseNineRatings`, **colapsável** (`<details>`), agrupado
  Front9/Back9 → sexo (caixa) → CR/Slope.
- **Tab "Como jogou"** — `CourseHoleAverages`: média por buraco do Manuel neste
  campo (formato scorecard, buracos em colunas), cruzando `loadPlayerData(MANUEL_FED)`
  com o campo por `canonicalCourseName`.
- **Sidebar + contadores** usam tees FÍSICOS (`physicalTeeKey` dedup).

### CSS (`.sc-table`, local à CamposPage — usado também em CourseNineRatings/CourseHoleAverages)

- `.sc-wrap`: `width: fit-content; max-width: 100%` — o fundo (cartão) acaba
  onde a tabela acaba; em ecrãs estreitos limita à viewport + scroll-x.
- Fonte: **sans normal + `tabular-nums`** (não monoespaçada) — alinhar com os
  scorecards de análise da casa.
- OUT/IN/TOT mantêm a banda verde (`accent-light`) + divisores (`.sc-col-out`/
  `.sc-col-in`). PAR/SI sem bandas de cor (estilo limpo), separador 2px sob SI.

### ⚠ Sandbox Cowork não compila este repo

`npx tsc --noEmit` / `npm run build` / `npm test` dão erros FALSOS no sandbox
(o mount lê os .tsx com bytes NUL + encoding misto pelos emojis/acentos). A
validação corre SEMPRE no PC da utilizadora. Ver memória `cowork-sandbox-build-scripts`.

---

- **Filtro «Jogador…» da barra (18/11/2026):** mostra na lista só os campos onde o jogador jogou, mas NÃO fecha o campo aberto (nem a vista Simulador) — `filteredSemJogador` guarda a lista sem o filtro de jogador e o `selected` cai nela. Lista vazia → «Este jogador não jogou em nenhum destes campos». O jogador do simulador é outro: o selector dentro da vista.
- **Campos juntados somam as voltas** (18/11/2026): `juntarVoltas` no `mergeCourses` — quem jogou nos dois nomes fica com as voltas dos dois (antes ficavam só as de um). O campo que fica com o URL e tem um nome antigo (alias) mostra o nome actual (Palmela Village Golf → Arrábida Resort & Golf Academy). Para encontrar repetidos: comparar os metros buraco a buraco de todos os tees entre campos (o `audit-courses.js` só vê nomes parecidos). Uma volta com o cartão de outro campo corrige-se pelo par em `course-aliases.json` → `parRoutes` (Garden City CC → Sand Creek Station).
- **Sexo no Simulador** (20/11/2026): o jogador escolhido põe o filtro de sexo da barra no dele (o Manuel abre por omissão → «Masculino», só os ratings M). Ao passar para «Jogador (HI manual)» esse filtro volta a «Ambos os sexos» e os cartões dos tees mostram M e F (ela: «não aparecem os CR e Slope das senhoras… deve ser bug por vir o Manuel escolhido por default»). Um sexo escolhido à mão na barra não se desfaz (`sexoDoJogador` em `SimuladorPage.tsx`).
- **Mudar o nome com que um campo aparece** (18/11/2026): campo do pipeline (`away-*`) → alias em `COURSE_NAME_ALIASES` (nome antigo → nome novo); o campo fica com a mesma chave/URL e mostra o nome novo (passo final do `buildAllCourses`), e as voltas com o nome antigo continuam a casar. Assim saíram os países colados ao nome («County Louth Irlanda» → «County Louth Golf Club», «Fontanals - Espanha» → «Fontanals Golf», «Cinder Ridge Golf Course - USA» → «Cinder Ridge Golf Course»). Campo de `extraCourses` → mudar o `name` lá e apontar os aliases antigos para o novo (Le Touquet: «Golf du Touquet - La Forêt» / «- La Mer»). País em falta → `course-aliases.json` → `countryMap` + `node scripts/extract-courses.js --force` (Ferragudo → Portugal). ⚠ Os nomes da FPG com dois espaços («PGA␣␣Aroeira No.1/No.2», «Palmares Golf␣␣Alvor - Lagos») são CHAVE nos dados (aliases, rotação da Aroeira No.2, `lib/helpers.js`) — não se mexem; o browser já os mostra com um espaço.
- **Ordem alfabética dos campos** nas listas (Campos, Simulador «E se?», Comparar): `compareNomeCampo` (`utils/nomeCampo.ts`), que ignora o «The» inicial.
- **Cartão com outro nome que é um campo curado** (San Roque Golf Resort 2024 = New Course): alias em `courseAliases.ts`; no `mergeCourses`, um tee do cartão com a mesma cor + sexo + metros de um tee do `extraCourses` não entra (traria o par/rating do cartão do clube).

