# `/campos`, `/simulador` e Vantagem de Tee — parte 2 de 2

> Parte de [campos-simulador.md](../campos-simulador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## CamposPage — "Quem jogou neste campo" (cruzamento jogador↔campo) — 2026-06-13

A secção `CoursePlayersSection` da `CamposPage` mostra, por campo, quem lá jogou
e os resultados. Os dados vêm de **dois ficheiros gerados** que cruzam as voltas
dos jogadores (`output/<nfed>/analysis/data.json`) com os campos do master.

### Pipeline (correr por esta ordem no PC — NÃO no sandbox Cowork, que trunca os JSON)

```bash
node scripts/add-paco-do-lumiar.js        # (1×) adiciona campos manuais ao master
node scripts/build-course-players.js      # → public/data/course-players.json
node scripts/build-course-player-names.js # → public/data/course-player-names.json
```

A fusão dos campos (`buildAllCourses` em `src/data/courses.ts`, até 21/10/2026 no
`App.tsx`) anexa o `course-players.json` aos campos PT do master por `courseKey`
em runtime (os campos *away* já trazem `_players` do pipeline). Os campos já não
se carregam no arranque: só as páginas dentro de `<CoursesGate>`
(`src/context/CoursesContext.tsx`) os pedem — a /campos com `withPlayers` (é a
única que lê este ficheiro de ~10 MB); /jogadores/:fed, /simulador e as abas
Campo/Previsão do Kids 2 só com master + away. Ler com `useCourses()`. O ficheiro é
`{ generated, source, courses, links, players: { [courseKey]: { [fed]: [voltas] } } }`
e cada volta `{ date, gross, toPar, holes, tee, event, sd }` (`holes` = 9 ou 18;
as de 18 trazem também `f9`/`f9tp`/`b9`/`b9tp`).

### `scripts/lib/course-aliases.cjs` — ESPELHO Node de `src/utils/courseAliases.ts`

Escrito quando o Node ainda não corria `.ts` (hoje, Node ≥ 22.18, corre — é
assim que os scripts usam o `whsCalc.ts` via `scripts/lib/whs.cjs`; estes
espelhos `.cjs` podiam passar a esse padrão). O cruzamento precisa da MESMA canonização de nomes
que a app usa em runtime — senão perde ~16% das voltas (nomes FPG curtos/variantes
que não batem com o master). **Manter sincronizado** com `courseAliases.ts`
(precedente: `colors.ts` espelha `tokens.css`).

Resolução de courseKey por volta (`resolveCourseKey` em `build-course-players.js`),
por ordem:
1. **Por par[]** (mais fiável; par vem de `HOLES[scoreId].p`):
   - Santo da Serra → combos/loops (par dos nines; a FPG troca etiquetas, o par manda)
   - Multi-loop (Vila Sol, Pinheiros Altos, Castro Marim) → combo pelos 2 nines; **nine
     isolado (9h) → combo onde é o front-nine** (aparece na linha "9b" na UI)
   - Ribagolfe I/II → Lakes/Oaks (VERIFICADO por par: I→Lakes, II→Oaks, 100%)
   - Aroeira II → No.1/No.2 (só por par; sem par fica por casar — ambíguo de propósito)
2. **Fallbacks por nome** (voltas sem scorecard): Santo da Serra, multi-loop, Ribagolfe.
3. **`canonicalCourseName`** (sufixos CNJ/CN + `COURSE_NAME_ALIASES`) → `masterByNorm`.

Aliases novos (2026-06-13): `Tróia→Troia Golf`, `Porto Santo→Porto Santo Golfe`,
`Santo Estevão→Santo Estevão Golf`, `Oceânico Faldo→Faldo Course`.

**Sentinelas filtradas:** gross `0`/`998`/`999` (toPar absurdo = "sem cartão") → `gross:null`
(continuam a contar como volta mas não entram em Melhor/Média).

O script imprime no fim o diagnóstico "Voltas sem campo correspondente" (top 30). O que
resta aí é esperado: nomes-lixo (`NONE`/`INTERNACIONAL`/`Campo desconhecido`), campos
**internacionais** (geridos pelo pipeline *away*) e `Aroeira II` sem par.

### `scripts/build-course-player-names.js`

Resolve fed→nome contra `players.json` + `federados.json` + `federados-inativos.json`.
**Lê os 3 ficheiros de campos:** `away-courses.json`, `master-courses.json` E
`course-players.json` (este último era ignorado, fazendo os jogadores dos campos PT
aparecerem como NÚMERO de federado).

### `scripts/add-paco-do-lumiar.js`

Adiciona o **Paço do Lumiar** (campo público de 9 buracos par-3, par 29) ao
`master-courses.json`. Reconstruído dos scorecards reais; representado como 18 buracos
(9 jogados 2× = par 58), 3 tees (Brancas/Amarelas/Vermelhas, +F nas da frente).
CR/Slope `null` (par-3 sem rating publicado). Idempotente, escrita atómica. ~900 voltas
órfãs recuperadas. Padrão a reusar para outros campos PT em falta no master.

### UI da `CoursePlayersSection` (tabela ordenável)

- Tabela ordenável por cabeçalho (Voltas/Melhor/Média/Última); **Manuel fixo no topo**,
  fora da ordenação. Default: mais voltas primeiro.
- **Duas linhas de estatística por jogador: `18b` e `9b`** (nunca misturadas — uma volta
  de 9 buracos não é comparável com uma de 18). `roundHoles()` usa `r.holes`; se faltar,
  deriva do par (`gross − toPar`).
- Cor só no TEXTO do to-par (`tpTextColor`), nunca fundos berrantes.
- Clicar na linha expande as voltas individuais (data + resultado, info completa no hover);
  sentinelas mostradas como "s/ cartão".

### Vista por-tee — `CoursePlayersByTee` (tab "Como jogou", 2026-07-10)

A `CoursePlayersSection` foi refactorizada: o corpo da tabela é agora
`PlayersTable` (componente reutilizável, `{entries, title, onSelectPlayer}`) e a
construção dos resumos vive em `buildSummaries(raw, players, nameMap, teeFilter?)`
(o `teeFilter` opcional restringe as voltas a um tee). Dois consumidores:
- **`CoursePlayersSection`** (tab **Scorecard**): lista geral, todos os tees →
  `Jogadores (N)`.
- **`CoursePlayersByTee`** (tab **Como jogou**, a seguir aos KPIs por tee):
  UMA `PlayersTable` por tee (Brancas, Amarelas, Azuis, Vermelhas, …) com os nossos
  jogadores e os scores que fizeram NESSE tee. Agrupa por `teeCanonicalLabel(r.tee)`
  (junta variantes M/F da mesma cor), ordena back→front (`TEE_COLOR_ORDER`; "Sem
  tee" por último). Cada tee é um **cartão com o mesmo look dos KPIs** (faixa
  superior da cor + header tingido `teeTint` com ponto `teeDot`, nome, **distância +
  CR/Slope ♂/♀** vindos de `useTeeInfoMap`); a `PlayersTable` renderiza em modo
  `bare` (sem o wrapper `.course-players-section`/título) dentro do cartão. Cada
  tabela mantém sort próprio (regra: todas as tabelas ordenáveis). Helpers de
  aspecto (`teeTint`/`teeDot`/`useTeeInfoMap`) são partilhados com o `CourseTeeKpis`.

**KPIs por cor de tee — `CourseTeeKpis` (topo do "Como jogou", 2026-07-10).** O tab
"Como jogou" deixou de mostrar os KPIs genéricos (Par/Tees/Jogadores — esses ficam
só no Scorecard) e a média-por-buraco do Manuel passou para o fim. Lidera com um
**cartão por cor de tee**, cada um com: header (ponto de cor + **distância + CR/Slope**
do sexo/volta seleccionados, vindos de `physicalTeeGroups`), nº jogadores + voltas, e
o **TOP-3 de cada escalão** (Sub-10→Absoluto) com nome (link), to-par colorido,
**data com ano** (`fmtDMYfull`) e **SD** da volta do recorde. Extras:
- **Dois toggles** (`Seg`): **♂ Rapazes / ♀ Raparigas** (separa por sexo, `meta.sex`)
  e **18 buracos / Front 9 / Back 9** (`roundValue`; F9/B9 vêm de `r.f9`/`r.b9` — o
  `build-course-players.js` passou a emitir `f9`/`f9tp`/`b9`/`b9tp` por volta de 18 a
  partir do `HOLES[scoreId].g`). As ratings (CR/Slope) do header seguem o toggle
  (h18/f9/b9).
- **Ordenado por distância** (dificuldade) desc, não por cor.
- **Cartão do Manuel sempre no topo** (`MANUEL_FED`): o seu recorde por tee (ordenado
  por distância), com escalão à data, data e SD — independente do filtro de sexo.
- **Nota de fonte** (canto): "dados: voltas dos nossos · última {data}" com tooltip a
  explicar a origem (course-players.json, regen semanal `update-data.yml`).

O escalão é calculado **à data da volta** (`escalaoAtDate`: coorte FPG por ano de
nascimento vs ano do evento) — o mesmo miúdo aparece como Sub-12 numa volta antiga e
Sub-14 noutra. Precisa da **DOB**: o `build-course-player-names.js` emite `dob` + `sex`
por fed (além de `names`); o loader expõe-os via `useCoursePlayerMeta()`
(`loadCoursePlayerMeta` substitui o antigo `loadCoursePlayerNames`).

## Tab "Vantagem de Tee" (`/comparar`) — conselho de tee para júnior (2026-06-14)

`src/pages/comparar/TeeAdvisorView.tsx`, 2ª tab (de 4: Campos · Vantagem de Tee · Jogadores · Simulador) da comparação de campos (`src/pages/comparar/CompararCampos.tsx`, vista «Comparar» da /campos — até 11/11/2026 `pages/ComparePage.tsx`). Compara dois tees
de um campo e dá um **conselho fundamentado** sobre se o Manuel deve subir de tee.
Sessão grande de 2026-06-14 transformou-o de heurística mecânica em conselho
ancorado em **evidência real** e em **literacia WHS**. Sem gráficos.

### Toolbar / inputs
Campo, sexo dos tees, **HCP** (default = índice actual do Manuel), **Drive (m)**
default **185**, **2ª panc. (m)** default 160. A barra "📏 Distância habitual" é
editável (override) e mostra o valor automático.

### Distância de competição (P70, não mediana)
`habitualDistance()` = **percentil 70** dos metros das últimas 20 voltas 18B — a
distância que ele **já joga a sério**, não a típica (a mediana caía no aglomerado
dos tees curtos de treino). As voltas internacionais sem metros no `data.json`
(Marco Simone, Villa Padierna, Glen, La Forêt…) são recuperadas via
`resolvePlayedMeters` (mesmo util da JogadoresPage, com override `MANUEL_AWAY_TEE`)
— senão eram excluídas em silêncio e o valor vinha baixo demais.

### Conclusões pontuadas (veredicto A vs B)
1. **⚖️ Saldo: perdão vs perigos** — pancadas de perdão que o tee longo dá (playing
   handicap WHS) MENOS nº de perigos que cria (buracos fora de alcance em regulação).
   **Banda morta ±1 = empate** (uma pancada de margem para um perigo não é vantagem —
   se o dia corre mal não há folga); só saldo ≥2 favorece o tee longo, ≤−2 o curto.
2. **📏 Ajuste à distância de competição** — premia jogar PERTO da distância de
   competição; penaliza tanto jogar muito ACIMA (estica o jogo) como muito ABAIXO
   (tira o desafio — um júnior não cresce a recuar de tee).
3. **⚠️ Buracos de alerta** — informativo (não pontua); lista buracos fora de alcance
   e a estratégia.
4. **📊 Histórico real neste campo** — **por tee**, mostra mesmo quando só há voltas
   de UM tee (é a transição em análise). Usa o **resultado típico recente = mediana
   das últimas ≤4 voltas** (a mesma janela em todo o lado: tabela, conclusão,
   recomendação — não divergir). Só pontua quando há ≥2 voltas em AMBOS.

### Recomendação — modos (não há "arrisca sempre")
Computa um `mode` por prioridade: **go** 🚀 (avança), **suit** 🎯 (o tee curto não
premia o jogo dele — tira o driver da mão, distâncias *tweener* — o longo pode
encaixar melhor), **caution** 🤔 (tem distância mas o **saldo é negativo** ou **não
conhece o campo** → o tee curto/conhecido é a escolha sensata), **master** 🛡️ (ainda
não domina nem o tee curto deste campo → consolida primeiro), **hold** 🛡️ (longo
ainda é grande demais). Âncoras: distância de competição + forma recente no campo
(mediana) + desempenho em campos longos + jogar ao handicap no curto (= superou-o).
A janela 24-28× do drive é **referência secundária**.

### Desempenho em campos longos — métrica WHS-correcta
`longTeePerformance()` **NÃO usa a média** de score differential. Razão: o índice
WHS é a **média das 8 MELHORES de 20** voltas (potencial num bom dia) e só se joga
ao índice **~1 em cada 5 voltas** → a média de differential fica sempre vários pontos
acima do índice e seria enganadora (um índice ~10 tem médias 14-15). Em vez disso
conta as voltas jogadas **ao nível do índice ou melhor** (`sd ≤ index`) e guarda o
**melhor differential**. Só os **últimos 12 meses** (um júnior cresce depressa — não
comparar com o que era capaz há 15 meses).

### Correspondência robusta campo↔volta (teeHistory)
Usa `courseKeyName` (ignora travessão vs hífen, pontuação) + `teeKey` (ignora o
prefixo "USKids": "Boys 11" ↔ "USKids Boys 11") + fallback a `resolvePlayedTee`
(override/cor curados). Sem isto perdiam-se voltas inteiras (ex: 3 voltas em
Montecchia não apareciam).

### Helpers e detalhes
- `toNum` (sd às vezes vem string), `median`, `teeKey`, `ClubDistanceTable` (tabela
  de distâncias do saco reactiva ao Drive — % constantes do drive).
- `HoleDiffTable` tem linhas "após drive faltam" E "após 2ª pancada faltam" (par 4/5),
  agrupadas por tee (amarelas juntas, vermelhas juntas, com espaço entre).
- Dois colapsáveis didácticos: **📐 Porquê 24–28× a distância de drive?** e
  **📊 Porquê contamos voltas ao nível do índice — e não a média?**
- `playedDistance.ts` passou a **exportar `courseKeyName`**.

## Análise das voltas (torneios de várias voltas)

`src/utils/roundAnalysis.ts` (`analyzeRounds`) compara as voltas de um jogador e
escreve-as em frases: total vs volta anterior, front/back nine, birdies vs
duplos+, bogeys, par 3/4/5, buracos que mudaram ±2, arranque/fecho, posição após
cada volta e, no torneio, ponto forte/fraco por tipo de par, buracos sempre acima
do par e onde ganhou/perdeu face à média do campo. O painel «🧠 Análise das
voltas» (`src/ui/RoundAnalysisPanel.tsx`) aparece no separador **Resumo**
(completa, `ShareRoundsPanel analysis`) e em cada separador de volta **R2, R3…**
só com essa volta contra a anterior (`RoundAnalysisFor`, calculada com as voltas
até ela). Não aparece no Draw, na R1 nem nos Scorecards. Manuel por omissão; o
campo são as mesmas opções do Resumo (`shareOptionsForTournament`).

## Filtro «Origem» — USKids (2026-10-30)

Na `/campos`, o filtro Origem tem Portugal · Internacional · Torneios · **USKids**.
USKids = campo com pelo menos um tee cujo nome começa por «USKids» (`isUSKidsCourse`
na `CamposPage`) — os tees de torneio curados dos PDFs em `extraCourses.ts`. Um campo
novo de torneio USKids entra aí sozinho se os tees se chamarem «USKids …». O SI não
vem nos PDFs da USKids: tirá-lo do cartão do campo, conferindo os pares buraco a buraco.

## Duplicados com nome de país e tees inventados pelos clubes (2026-10-30)

O mesmo campo pode chegar em duas entradas away («X» e «X (Irlanda)») e com o
mesmo tee físico registado com cores diferentes por cada clube (Slieve Russell:
AZUIS/VERMELHAS/AMARELAS, todos CR 77,1/139). Resolve-se em três sítios: alias em
`courseAliases.ts` (a app funde já), alias em `course-aliases.json` (o
`extract-courses.js` funde na próxima corrida do update-data) e um tee oficial em
`extraCourses.ts` posto nas DUAS chaves, para a fusão por nome não trazer de volta
os tees dos cartões. Dados do tee: do organizador (brochura, EGA), nunca dos cartões.

## Revisão de todos os campos (2026-10-30)

- **Ratings da FPG:** `node scripts/check-fpg-course-ratings.js` confere o
  `master-courses.json` com o cartão oficial (`show_card.asp`), tee a tee e sexo a
  sexo. Corrigidos 51 ratings: o master (junção manual «lean-2») tinha os Azuis «M»
  com o rating de senhoras copiado, tees de senhoras com o de homens e ratings
  antigos. As colunas do cartão seguem `scorecardMeta.teeOrder.oldIndex`.
- **Cartões dos clubes (campos away):** SI 1..n seguido e par 4 em todos os
  buracos são inventados — o `buildAllCourses` trata-os como «sem dado» e preenche
  com o SI/par de outro tee do mesmo campo (o SI mais repetido entre cartões).
- **Fusões:** um nome que é alias nunca fica como canónico; entradas com nome de
  torneio/gralha que só trazem voltas ficam em `extraCourses.ts` sem tees.
- Por resolver: Guardizela (tees com metade do cartão FPG), «Vidago» antigo,
  Chantilly (dois desenhos de campo na mesma entrada: U14 e ELTC 2025), Evian
  (tees iguais com ratings de anos/sexos diferentes — fica o do 1.º cartão).

- **parRoutes** (course-aliases.json, `extract-courses.js`): o mesmo nome em dois percursos separa-se pelo par dos 18 buracos (Chantilly: Vineuil New par 71 vs Old Vineuil par 70, ELTC 2025).
- **lastPlayed** nos tees away: o mesmo tee re-avaliado fica com o rating da volta mais recente; um tee sem metros do outro sexo herda os metros do tee físico (não se perde).
- **Guardizela** mudou de desenho em 2026: `guardizela` = cartão actual, `guardizela-antigo` = par 62; voltas pelo par (`resolveGuardizelaKeyByPar`) ou, sem par, pelo dia (antes de 1/07/2026 = antigo, no `build-course-players.js`). «Vidago» (par 73) fica com o desenho antigo — todas as voltas nossas são dele.

- **«SD par»** (scorecard e 9 buracos): `calcSD(par do tee, CR, Slope)`, com destaque (`--accent-light`). Quando os tees de um campo têm pares diferentes (provas de escalão USKids com par 72 nas marcas de um tee par 69/70), o par de cada tee aparece ao lado do nome e uma nota explica que o SD é sempre sobre o CR — fazer o par são números de pancadas diferentes.
