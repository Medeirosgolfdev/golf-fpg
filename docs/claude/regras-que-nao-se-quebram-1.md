# Regras que não se quebram (1 de 2)

> **Faz parte do `CLAUDE.md`** da raiz, que o importa com a linha `@docs/claude/regras-que-nao-se-quebram-1.md`: o Claude Code carrega este ficheiro sozinho em cada conversa, junto com o `CLAUDE.md`. É a secção «Regras que não se quebram», passada para aqui a 02/12/2026 (`9bf1e5d6`) para nenhum ficheiro passar de 30 KB (o Claude só lê ~48 KB de cada vez). Os caminhos são relativos à raiz do repositório, como no `CLAUDE.md`.


### Código e interface
- **Todas as tabelas ordenáveis por clique no cabeçalho** — `useSort`
  (`src/hooks/useSort.ts`) + `SortableHdr` (`src/ui/SortableHdr.tsx`). No
  `ScorecardLeaderboard`, as colunas extra (`prefixHeaderCells`/
  `postScorecardHeaderCells`) ordenam-se à mão (ver `AdmissionsTab.tsx`, `DrawTab.tsx`).
  **Vazios («—», sem cartão) SEMPRE no fim, nas duas direcções** (03/11/2026):
  comparar com `compareNullsLast`/`compareTextNullsLast`/`compareValuesNullsLast`
  (`src/hooks/useSort.ts`), nunca trocar o vazio por 999/0/-1/Infinity e multiplicar
  pela direcção (os «—» saltavam para o topo ao inverter).
- **Sexo: sempre `<SexBadge sex="M|F" />`**, nunca os símbolos ♂/♀.
- **Trava do aspecto global** (30/10/2026, pedido dela: «todas as páginas
  parecidas e alimentadas por módulos globais»): `scripts/estilo-global.test.js`
  falha se um `.tsx` ganhar um `style={…}` (qualquer — `{{…}}` ou variável), cores
  hex, letra/cantos em número ou uma `<table>` sem classe global (baseline por
  ficheiro; ficheiro novo = zero). **Desde 03/11/2026 o site tem ZERO estilos à
  mão** (pedido dela: «queria 0 estilos à mão»): valores fixos → classes/utilitários
  `.u-*` no fim do `App.css` (com os tokens); escolhas entre valores fixos →
  className condicional; valores que vêm dos DADOS (cor do tee, cor de uma série,
  largura de barra, nº de colunas, posição de um popup) → as peças de
  `src/ui/DataStyle.tsx` — `Tint` (bg/fg/bd), `Fill` (barra), `Cols` (grelha),
  `Place` (left/top/largura/altura máx.) — o ÚNICO sítio com `style`. Só ficam de
  fora as imagens de partilha (`ui/overlay/`, `OverlayExport.tsx`). Depois de arrumar,
  `node scripts/estilo-global-baseline.js` aperta a trava (`--force` só para
  casos legítimos, ex. eixos dos gráficos).
- **Cores só via `src/tokens.css`**; `colors.ts` espelha-os para JS. Excepções de
  propósito: `OverlayExport.tsx` (o html-to-image não lê variáveis CSS),
  `--pill-intl-bg: #00FF00` e as cores de tees da FPG em `teeColors.ts`. Um
  `var(--x)` sem definição faz falhar o `scripts/css-vars.test.js`.
- **Arranque leve:** o App só espera pelo `players.json` e pelo `melhorias.json`.
  Os campos (~13 MB) carregam-se nas páginas que os usam — `<CoursesGate>` +
  `useCourses()` (`src/context/CoursesContext.tsx`); não os voltar a pôr no
  `AppContext`. As setas ↗ dos circuitos (e da /FPG) leem o `juniors-links.json`
  (~2 MB: id, nome, aliases, memberId, fed, país, sexo), nunca o `juniors.json`
  (~52 MB). Resumos dos juniores = **um só** `juniors-scout.json` (Scout, Ranking
  e ficha do kids2, Próximos torneios: nível, nascimento, forma, provas com o
  Manuel, resultados WJGC/Doral/EOWAGR) — acrescentar lá, não criar outro.
  Nascimento/sexo/país/HCP por federado → `federados-lite.json` (~0,9 MB, gerado
  no build), nunca o `federados.json` (~19 MB) só para isso; inscrições do Drive
  (`/FPG/drive`) → `fpg-admissions-draws-drive.json` (só Drive e Circuito Portugal Golf, ex-AQUAPOR).
- **«Hoje» = `todayIso()`** (`utils/format.ts`, dia em Lisboa), nunca
  `new Date().toISOString().slice(0, 10)` (dia em UTC). **Níveis por z-score =
  `zTier`** (`utils/mathUtils.ts`).
- **Scorecard:** eagle âmbar, birdie vermelho, par branco, bogey azul de cantos rectos.
- **Tee físico:** um tee é cor + distância; M e F são só ratings diferentes do
  mesmo tee — contar e listar com `physicalTeeGroups`/`physicalTeeKey`.
- **Distância do tee SEMPRE ao lado do quadradinho** (20/12/2026, ela: «no draw e no resumo também… sempre»):
  o `TeeDot` mostra os metros em todas as tabelas do torneio (Inscrições, Draw, voltas, Resumo). O campo é
  o que o `TournamentDetail` encontra para «⛳ O campo» (`useCampoTabs`), dado por contexto
  (`ui/campoDaProva.ts`: `CampoDaProvaCtx`, `useMetrosDoTee`, `metrosDoTee`, `teeDoCampo`); nas voltas
  ganham os metros do próprio cartão. 9 buracos → a volta pelo buraco de saída; sem ele, sem metros.
  USKids: a distância do escalão (o tee montado das jardas). Nada de contas de metros por tabela.
- **Detalhe de torneio: um só componente, `TournamentDetail`**
  (`src/pages/fpg/TournamentDetail.tsx`) — FPG, Drive, MAJOR, França, Espanha,
  Global Junior, USKids (cada escalão) e a análise BJGT. Tem tudo (Inscrições,
  Draws, voltas, Pré-Cut, Resumo, Scorecards, análise, partilhar volta, tabs
  extra, encaixes por volta/Resumo) e cada página esconde o que não precisa por
  props. As abas «⛳ O campo» e «🔮 Previsão» (a do Kids 2, no tee do Manuel:
  draw → voltas → regulamento/escalão) junta-as ele sozinho sempre que o campo
  da prova é conhecido (`useCampoTabs`, `pages/fpg/fpgCourseTab.tsx`; reserva: o
  `course` do CircuitShell) — as páginas não as acrescentam. **Campo que não está na lista (provas de FORA): as duas abas montam-se do cartão da própria prova** (11/11/2026, «O campo e previsão são abas que eu quero que apareçam» → «Sim, constrói»): `data/campoDoCartao.ts` faz um `Course` no formato da base com o par, os metros e o SI por buraco e o CR/Slope que a fonte dá (cada cartão diferente = um tee) — só com par oficial E metros em todos os buracos; sem isso não há aba. Nunca nas provas da FPG nem nos torneios reconstruídos (os cartões podem ser os dos clubes). Em França os metros vêm do RMS9 do organizador (`ffgolf-rms9-tees.json`); os GP Jeunes de clubes sem RMS9 não têm metros, logo não têm aba. **Há UMA versão destas duas abas** (11/11/2026 — o Kids 2 tinha as suas): fontes do campo, por ordem — o histórico USKids quando a página o tem carregado (`HistoricoUskids`, contexto em `fpgCourseTab`; resolvedor em `data/uskids/campoDoHistorico.ts`: par e jardas do escalão → sede → edição anterior) → a sede → a lista de campos → o cartão da prova. O shell diz a prova e o escalão abertos (`ProvaDoCircuito`). A ficha é sempre a `FichaDoCampo` (aviso de onde veio, `CourseHeroCard`, e «Como jogou» quando o campo está na lista). **O «Scout» é UM só
  e igual em todas as páginas** (05/11/2026, «EU QUERO QUE EM TODAS AS PÁGINAS
  APAREÇA O MESMO»): `ui/circuit/ScoutProva.tsx` — field por `currentField`
  (draw → resultados → inscrições), edições anteriores no bloco «Nesta prova»,
  WHS e Previsão WHS para quem tem federado (o da prova, senão o da ficha do Kids 2).
  A FPG e o CircuitShell (`ScoutDoCircuito`) dão-lhe as edições; nas outras
  páginas junta-o o TournamentDetail. Nada de Scouts próprios por página. Não há adaptadores (o `IntlTournView` foi apagado a 11/11/2026): as regras das provas de fora — sem cabeçalho FPG, sem previsão de draw, nome com a seta do Kids 2 — vivem DENTRO do TournamentDetail, que as aplica quando a prova não traz federados (`escLookup`). Funcionalidade
  nova entra no TournamentDetail. A aba vive no URL (`?tab=`; `tabParam` muda o
  nome — a `/uskids` usa `rt`).
- **A análise por baixo das classificações é do TournamentDetail, igual em todas as
  páginas** (11/11/2026 — eram blocos só do BJGT): `ui/AnaliseDaVolta.tsx` —
  «📊 Dificuldade por buraco» (por baixo de cada volta e do Resumo; média do campo
  por buraco, **uma tabela por tee**, nunca a misturar campos: mesmo par + tee +
  metros, mínimo 3 jogadores com cartão, só com par oficial; contas em
  `data/dificuldadeBuraco.ts`) e «🇵🇹 Análise Manuel — R{n}» (quando ele tem o cartão
  completo). As páginas não lhes tocam: já não há `roundExtra`/`accExtra`/
  `renderAccSection`/`renderRoundSection` na divisão. A evolução ano-a-ano de uma
  divisão (marcar regressados + colunas + resumo) é `evoDaDivisao` (`ui/evo.tsx`),
  espalhada na divisão; só o Doral tem colunas próprias (histórico de vários anos).
- **As abas comuns têm UMA definição: `ui/circuit/abasComuns.tsx`** (11/11/2026) —
  `abasDeEdicoes` («Edições anteriores» + «Scorecards anteriores»: chave, nome, ≥2
  edições, cada uma no seu error boundary) e `abaScout`. Usa-as o CircuitShell (todas
  as páginas) e a /FPG, que só lhes dá as SUAS edições: lá a identidade de uma prova é
  dado da FPG (clube + família do nome + nomes rebaptizados à mão, uma prova por
  código — `pages/fpg/fpgPastEditions.tsx`) e não passa para o shell. Mudar o nome ou a
  regra de uma aba faz-se aí e muda em todo o lado.
- **Uma página de torneios entrega DADOS ao CircuitShell; quem monta o detalhe e as
  abas é o shell** — **num só caminho, com uma única chamada ao TournamentDetail** (Mariana, 11/11/2026: «simplifica ao máximo, que seja tudo igual, que quando eu mudar uma coisa mude em todo o lado; não quero adaptadores; as abas só aparecem quando há essa informação») (Mariana, 11/11/2026: «as páginas todas são circuit shell…
  porquê que não são todas iguais?»). A divisão dá `results`/`totals`/`roundDraws`/
  `admissions` e, nos torneios da federação, **`detail`** (`CircuitDetailSpec`:
  `escLookup`, `playersDB`, as abas PRÓPRIAS da página em `leadingTabs`/`extraTabs`,
  `defaultTab`, `intro`, e que colunas se vêem — `accShowCols`, `drawHideCols`). **As opções dos cartões, as colunas a mais e o que vai por cima do Resumo são da DIVISÃO — `scOptions`, `evoCols`, `accHeader` —, um só sítio para todas as páginas** (11/11/2026; o que a página põe em `scOptions` ganha às opções por omissão do shell). O shell junta sempre, e pela mesma ordem, as abas comuns:
  Época → Edições anteriores → Scorecards anteriores → Scout, e os filtros de
  jogador. **«Edições anteriores» (tabela-resumo de cada ano) e «Scorecards
  anteriores» (os cartões) são DUAS abas e ficam as duas.** O `renderFull` (a página a desenhar o detalhe) SAIU de todas as páginas de torneios a 11/11/2026 (/torneios-recentes, /drive, /major, /uskids, /FPG); só o usa a grelha «Todos» dos torneios por disputar da /uskids, que não é um detalhe de torneio. A trava `scripts/detalhe-pelo-shell.test.js` não deixa voltar: o TournamentDetail só é chamado pelo shell (e pela análise BJGT), e uma página nova nunca o usa. Migrar uma página =
  comparar o texto do detalhe antes/depois em 2–3 torneios, aba a aba (tem de dar igual; esperar ~18 s antes do retrato — «⛳ O campo» e «🔮 Previsão» chegam depois, com os campos).
- **Cada página de prova liga a TODA a informação que existe** (Mariana, 02/12/2026: «todas as
  páginas devem ter o máximo de links possíveis para toda a info que existe»): página do
  organizador, Termos, Entry Lists (a mais recente), inscrição, site do campo, página no calendário
  da FPG, livescoring/horários/resultados (GolfBox, GolfGenius…), regulamento, ranking e prémios do
  circuito — nos destaques, os `extraLinks` (`data/featuredTournaments.ts`; os do Portugal Junior
  Tour por `linksPjt`). Antes de pôr um link, confirmar que responde (o do campo do Morgado no site
  do PJT nem resolvia). Com tcode provisório (`semLinksFpg`), o 🔗 da carta abre o 1.º `extraLink`
  (`_linkProva`), nunca a FPG com um tcode que lá não existe. Nas provas da FPG, a página no calendário (competicoes.fpg.pt) e os Termos chegam sozinhos pelo índice `public/data/fpg-eventos.json` (`build-fpg-eventos.js`, diário; `data/fpgEventos.ts`), e o link das inscrições é SEMPRE o `fpgAdmissionsUrl` com ack (12/12/2026 — o `tournAdmissions.aspx` directo só abre com sessão).
- **O que a seta ↗ do Kids 2 sabe, a tabela mostra — pelo MESMO caminho** (Mariana,
  12/11/2026: «em todas as tabelas, de todas as páginas, da mesma forma que aparece a
  setinha para a página de kids2, também deve de vir de lá a info daquele jogador»). A ficha
  de uma linha é `fichaDoKids` (`src/data/kidsFicha.ts`: o `juniorId` da fonte, senão o nome
  pelo mapa das setas; um homónimo com outro federado não conta). Dela saem: bandeira e sexo
  (no `TournPName`, o nome de todas as tabelas de torneio — o índice `juniors-links.json` já
  os traz) e o nascimento/HCP (`data/kidsDob.ts`: data lida → ano certo de uma federação →
  ano estimado a vermelho), iguais nas Inscrições, no Draw, nas voltas e no Resumo, sempre
  pela peça `birthCells`. Preenchem-se as colunas que a tabela JÁ TEM; **não se acrescentam
  colunas do Kids 2** (Nível, Torn., Vit., Forma) a uma tabela sem ela pedir — isso é a aba
  Scout. A própria ficha (/kids2) mostra o mesmo: `computeDobInfo` usa o ano da federação
  (`junior.birthYear`) antes de deduzir a idade dos escalões — senão a tabela dizia «2014» e a
  ficha «2009 ou depois» e parecia outro jogador. Por fazer: as tabelas que só têm a seta solta (`<KidsLink>`: match play, equipas por
  pontos, rankings, grelha de campos) ainda não vão buscar nada à ficha.
- **Peças únicas, nunca uma tabela própria por página:** inscrições →
  `AdmissionsTab`; quem não vai jogar (lista de espera, desinscritos; nunca o Manuel) →
  `naoVaiJogar` (`ui/circuit/soQuemJoga.ts`), que o filtro «✓ Só quem joga» do CircuitShell
  aplica às Inscrições (02/12/2026); draws → `DrawTab`, SEMPRE em dados (`roundDraws[].draw`, mais `results`/`playersDB`; já não há `render` próprio — Espanha passou a dados a 11/11/2026) (fontes de fora convertem para `FpgDraw`;
  no CircuitShell vão em `admissions`/`roundDraws` da divisão); barra de filtros
  de jogadores → `PlayerFilterBar.tsx`; linha «Rótulo: Todos · a · b» →
  `FilterPillRow`; escolha única e barras de navegação → `TabRow` (separador-link
  com `href`); filtro liga/desliga → pill
  `.tourn-tab tourn-tab-sm` (+ `active`; desligada SEMPRE cinzenta, ligada SEMPRE verde `--accent`, regra
  global — decisão dela, 31/10/2026); botão de acção → `.btn` (`.btn-link`,
  `.btn-round` para ‹ ›), nunca uma pill de filtro; «✕ Limpar» → `ClearButton`; «✕» de fechar → `CloseButton`; pesquisa → `SearchInput`; erro → `ErrorState`;
  sexo → `SexSelect`; caixa de escolha → `Select` (`variant`, `active`); título de secção → `SectionTitle` (`size`, `icon`, `sub`, `right`); rótulo por cima de um controlo → `FilterField` (`hint`, `asLabel`); datas → `utils/format` (`fmtDatePt`, `fmtDateShort`, `fmtDayMonth`, `fmtMonthYear`, `fmtDateSpan`, `fmtDateTime`, `yearOfDate`; nada de formatadores locais); ordem de escalões em bruto → `compareEscalaoRaw`; carregar um ficheiro de dados numa página → `useJson` (`src/hooks/useJson.ts`; nada de `useEffect` + `cachedFetchJson` à mão); cor «bom/mau» pelo sinal → `toneClass` (classes `.tone-*`, nunca a cor em `style`); ordinal → `fmtOrd` («3.º»); nome curto de torneio → `shortTournamentName`; título da barra lateral → `SidebarSectionTitle` (`icon`, `sticky`, `onClick`); pílulas de estado → `.p-good`/`.p-warn`/`.p-bad`; seta de tendência (▲▲ ▲ ● ▼ ▼▼) → `TrendArrow`; HCP em texto com o plus a dourado → `HcpText` (`ui/HcpPill`); cores rapaz/rapariga → `.c-male`/`.c-female`/`.bg-male`/`.bg-female`; filtro liga/desliga com rótulo → `ToggleChip`; «Mostrar mais» →
  `ShowMoreButton`; janela por cima → `Modal`; separadores sublinhados → `TabRow variant="under"`;
  célula vazia → `MUTED`; cor do tee → `TeeSwatch`; SD → `SDPill`; ⓘ → `InfoIcon`;
  seta ↗ Kids → `KidsArrow`; posição do Kids 2 → `TrophyPos`; legenda de níveis → `TierLegend`;
  dica (`title`) de uma bandeira = o país por extenso, em português → `nomePais` (`utils/flagUtils`:
  «EE» → «Estónia», «GB-ENG» → «Inglaterra»; nunca o código — 02/12/2026);
  sinal → `fmtSign`; HCP → `fmtHcp` (plus = «+1.2»); números com PONTO decimal; zero do
  ±par = «E»; um só cinzento esbatido (`--text-muted` = `--text-3`);
  abrir/fechar → `ExpandArrow` (▸/▾); link para fora → `ExtLink` (nada de
  `<a target="_blank">` à mão); nome que abre a ficha → `PlayerLink`; nome de
  um jogador nas tabelas de cartões (a volta e os Scorecards: bandeira, sexo, seta
  do Kids 2) e o destaque da linha (Manuel, português) → `nomeNaTabela` e
  `destaqueDaLinha` (`ui/NomeNaTabela.tsx`; 04/12/2026 — os Scorecards escreviam o
  nome à mão e ficavam sem bandeira nem portugueses destacados); cabeçalho
  ordenável → `SortableHdr` (▲▼); a carregar / sem dados → `LoadingState` /
  `EmptyState`; cartão de torneio na barra lateral → `SidebarCard`; número com
  ícone dos campos → `HeroStat`; tirar acentos → `stripAccents`; ordem dos
  escalões → `compareEscalao`/`ESC_ORDER_FULL`; ordinais «1.º»;
  paginação → `ui/Pager` + `usePaged`; espaçamento, letra e cantos no `App.css` sempre com `var(--space-*)`/`--fs-*`/`--radius-*` (só ficam em px os redondos, os negativos e o bloco de impressão); KPIs → `KpiCard` numa `.kpi-row`;
  cartão de buracos → `ScorecardTable` ou a grelha `.sc-table-modern`/`.sc-table-ec`
  + `.sc-grid`; tabela simples → `.dtable`, SEMPRE à largura toda — nunca `u-w-auto` (04/11/2026, «tabelas que se adaptam à janela e outras que não… não gosto»; trava `scripts/tabelas-largura.test.js`; larga demais → dentro de `.u-ox-auto`) (variantes `-sm`/`-lg`/`dt-compact`/
  `player-list-table` só JUNTO com `.dtable`; o aspecto vive no «MODELO ÚNICO DAS
  TABELAS», fim do `App.css`); só totais → dados `totals` da divisão, que o CircuitShell passa ao `TournamentDetail` como prova sem buraco a buraco (`totalsDivisionView`, um só caminho); lista +
  detalhe → `MasterDetail`; **rankings → capacidade `ranking` do CircuitShell**
  (`CircuitConfig.ranking`, `ui/circuit/CircuitRanking.tsx`: vista «Ranking» com
  linhas calculadas dos torneios visíveis, `RankingTable` ordenável, e a
  classificação acumulada na aba «Época»; EGR/WAGR entram pela `RankingPage`
  com `render` próprio; os rankings da /FPG usam a `CircuitRankingView` fora
  do shell, com as contas em `src/data/ranking/fpgRanking.ts`; qualquer lista
  de ranking é uma `RankingTable` — o Kids 2 também); página «📚 Categorias» dos circuitos de fora (/ffg, /rfeg, /fig) → `ui/info/CategoriasInfo` (cada página só dá os dados); lista «👥 Jogadores» de uma federação de fora (/ffg, /rfeg) → `ui/info/JogadoresFederacao` (esqueleto único: pesquisa, filtros, colunas vazias escondidas, ordenação, paginação, linha que abre os torneios; a página só dá as linhas, as suas colunas — as comuns vêm de `colunasComuns` — e o que é dela); «🏆 Ranking juvenil» (/fig, /rfeg) → `ui/ranking/RankingListaView`; evolução ano-a-ano → `ui/evo`; equipas em stroke play (Clubes FPG, Final Drive) → `ui/circuit/TeamStrokeStandings` (contas em `src/data/teamStroke.ts`; Cartões · Lista · Jogadores), equipas por pontos (match play) → `TeamPointsStandings`. Provas de fora da FPG:
  `intlScorecardOptions()` e `buildFPGTournament()` (`src/data/`).
- **Modelo comum por tipo de torneio: `src/data/model/`** (fase 0, 22/10/2026).
  Formato (`stroke | totals | matchplay-ind | matchplay-team | stroke-team`),
  estado (`future | live | finished`), buracos, cut e origem do par saem SEMPRE de
  `tournament.ts`/`division.ts` (os conversores gravam-nos com `withTournamentModel`/
  `withDivisionModel`); identidade do jogador (sexo, país ISO, nascimento, escalão)
  de `identity.ts`; nomes de escalão de `escalao.ts` (tabela única de sinónimos).
  **«Prova sem cartões» é o `format: "totals"` do modelo** (11/11/2026): é ele que o
  TournamentDetail lê para não mostrar «📋 Scorecards»; o conversor que o sabe passa
  `format: "totals"` ao `buildFPGTournament` (a marca `_noHbh` acabou). Os outros
  campos antigos NÃO são cópias do modelo e ficam: `_openRound` diz QUAL volta está
  aberta (o modelo tira daí o `live`), `_cut` é por jogador (o modelo dá o cut da
  prova) e `hasResults` é da entrada do índice, antes de a prova estar carregada.
  Nada de inferências novas por página. Divisões do CircuitShell com DADOS, não
  JSX: draws em `roundDraws[].draw`, só totais em `totals` — quem desenha é
  `ui/circuit/divisionPieces.tsx`. → [convencoes-e-armadilhas.md](docs/claude/convencoes-e-armadilhas/convencoes-de-codigo-2.md#modelo-comum-srcdatamodel)
