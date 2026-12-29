/**
 * src/ui/circuit/types.ts
 *
 * Contrato da página-mãe de circuitos (CircuitShell).
 *
 * Todas as páginas de circuito (RFEG, France/FFG, England, GJGL, MAJOR=Doral+BJGT)
 * normalizam os seus dados para estes tipos e entregam-nos ao <CircuitShell>.
 * Cada página passa a ser: loader + adaptador + config — sem layout próprio.
 *
 * O leaderboard é desenhado pelo <TournamentDetail> (o único detalhe de torneio),
 * que o shell chama num só sítio com os dados da divisão.
 */

import type { CircuitRanking } from "./CircuitRanking";
import type React from "react";
import type { Tournament as FPGTournament, ScorecardOptions } from "../../data/fpgTypes";
import type { MultiRoundRow, ExtraColumn } from "../multiRoundTypes";
import type { MatchplayFile } from "./matchplayTypes";
import type { FpgAdmissions } from "../../data/nacional2026Loader";
import type { AdmissionsExtraCol } from "../AdmissionsTab";
import type { TotalsPlayer } from "../../data/model/types";
import type { TournamentModel, RoundDrawData, TotalsNotice, TotalsExtraCol } from "../../data/model/types";
import type { EscLookup } from "../../utils/playerUtils";
import type { PlayersDB } from "../tournamentPrimitives";
import type { TournamentDetailProps } from "../../pages/fpg/TournamentDetail";
import type { EdicoesDaProva } from "./repetentes";

/** Draw de uma volta numa divisão: só DADOS (`draw`, `results`, `playersDB`…),
 *  desenhados pelo DrawTab partilhado — ver `divisionPieces.tsx`. (Até 11/11/2026
 *  havia um `render` para o desenho próprio de Espanha; já não há.) */
export type CircuitRoundDraw = RoundDrawData;

/** Sexo de uma divisão/escalão. "Mixed" → mostra dois badges (M+F). */
export type CircuitSex = "M" | "F" | "Mixed";

/** Extras que o shell passa a `renderFull` — as tabs "Edições anteriores"
 *  (construída do `editionKey`) e "Época" (do `seasonKey`), para as divisões
 *  que delegam no TournamentDetail a intercalarem via `extraTabs`. */
export interface CircuitRenderFullExtras {
  pastEditionsTab?: { key: string; label: string; content: React.ReactNode };
  /** «Scorecards anteriores» (04/11/2026): os cartões buraco a buraco das
   *  edições anteriores — as mesmas irmãs das «Edições anteriores». */
  pastScorecardsTab?: { key: string; label: string; content: React.ReactNode };
  seasonTab?: { key: string; label: string; content: React.ReactNode };
  repeatersTab?: { key: string; label: string; content: React.ReactNode };
  /** Os filtros de JOGADOR ligados na barra (🏆 Top 10, ✦ Veteranos,
   *  ↻ Regressados, ⬆ Subiram) como função — passar ao `playerFilter` do
   *  TournamentDetail, que os aplica só às classificações (10/11/2026: nas
   *  divisões com `renderFull` os chips não faziam nada). Nenhum ligado → ausente. */
  playerFilter?: (t: FPGTournament) => FPGTournament;
}

/** Uma aba própria da página (as do shell não se declaram: ele junta-as sempre). */
export interface CircuitTab { key: string; label: string; content: React.ReactNode }

/**
 * Detalhe «à FPG» em DADOS (11/11/2026 — substitui o `renderFull`, página a página).
 * A página diz COM QUÊ; quem monta o TournamentDetail é o shell, sobre os `results`
 * da divisão, e é ele que lhe junta — sempre, e sempre pela mesma ordem — as abas
 * comuns: Época → Edições anteriores → Scorecards anteriores → Scout, e os filtros
 * de jogador da barra. Com o `renderFull` cada página reencaminhava (ou esquecia)
 * essas abas à mão.
 *
 * «Edições anteriores» (tabela-resumo de cada ano) e «Scorecards anteriores» (os
 * cartões buraco a buraco) são DUAS abas diferentes e ficam as duas (Mariana, 11/11/2026).
 */
export interface CircuitDetailSpec {
  /** Identidade FPG dos jogadores (escalão por federado, nascimento…) — é o que
   *  distingue um torneio da federação de um de fora. Sem eles (provas de fora
   *  com o detalhe «à FPG»: Future Masters, Orange Bowl…), ficam vazios. */
  escLookup?: EscLookup;
  playersDB?: PlayersDB;
  /** Abas próprias da página ANTES de tudo (ex.: «Grupos» dos Clubes). */
  leadingTabs?: CircuitTab[];
  /** Abas próprias da página DEPOIS das voltas/Resumo/Scorecards (ex.: Equipas,
   *  Ordem de Mérito, Match Play). As do shell vêm a seguir. */
  extraTabs?: CircuitTab[];
  /** Aba que abre sem `?tab=` (sem ela, a fase mais avançada da prova). */
  defaultTab?: string;
  /** Que colunas o Resumo e os draws mostram. (As opções dos cartões, as colunas a
   *  mais e o que vai por cima do Resumo são da DIVISÃO — `scOptions`, `evoCols`,
   *  `accHeader` —, iguais para todas as páginas: um só sítio, 11/11/2026.) */
  accShowCols?: TournamentDetailProps["accShowCols"];
  drawHideCols?: TournamentDetailProps["drawHideCols"];
  /** Aviso próprio por cima do detalhe (ex.: «reconstruído das voltas dos nossos»). */
  intro?: React.ReactNode;
  /** As edições da prova, quando é a PÁGINA que as sabe (a /FPG: clube + família
   *  do nome — `fpgPastEditions.tsx`); sem elas, as irmãs da `editionKey` do shell.
   *  Alimentam a coluna dos repetentes nas Inscrições (30/11/2026). */
  edicoes?: EdicoesDaProva;
}

/** Secções possíveis no detalhe (cada uma só aparece se tiver dados). */
export type CircuitSectionKind = "results" | "inscritos" | "draw" | "matchplay";

/** Modo de agrupamento da sidebar.
 *  - "year": um bloco por ano (default).
 *  - "series-year" / "source-year": 1º nível por série/fonte, 2º por ano.
 *  - "month-year": um bloco por MÊS ("Mai 2026"), sem 1º nível — usado pela
 *    FPGPage no separador "Todos" (os torneios FPG chegam a dezenas por ano, o
 *    mês é a granularidade útil). O bucket sai da data do torneio, não só do ano. */
type CircuitGrouping = "year" | "series-year" | "source-year" | "month-year";

/** Toggles rápidos da toolbar (subconjunto activado por página via config). */
export type CircuitToggle =
  | "manuel"      // só/destacar o Manuel (universal)
  | "pt"          // todos os portugueses, tratados como o Manuel (universal)
  | "top10"       // top 10 classificados (universal, precisa de resultados)
  | "veteranos"   // jogadores presentes em >= veteranoThreshold torneios (universal, cross-entry)
  | "results"     // só torneios com leaderboard publicado (universal)
  | "regressados" // jogou edição anterior do mesmo torneio (só séries anuais)
  | "subiram";    // subiu de escalão face à última edição (só séries anuais)

/**
 * Uma divisão (escalão) dentro de um torneio. Corresponde a um tab `.tab-under`
 * no detalhe. Tem pelo menos uma secção com dados. Os campos do modelo comum
 * (`format`, `status`, `holes`, `cut`, `parOrigin` — src/data/model) são
 * preenchidos pelos conversores com `withDivisionModel`.
 */
export interface CircuitDivision extends TournamentModel {
  /** Chave única dentro do entry (usada como key de React e no estado de tab). */
  key: string;
  /** Escalão canónico para pill/sorting (ex: "Boys 10-11", "Benjamín", "Sub-12"). */
  escalao: string;
  /** Override do label do tab quando o escalão canónico não descreve bem. */
  tabLabel?: string;
  /** Sexo da divisão (controla badges). */
  sex?: CircuitSex;
  /** True se o Manuel jogou esta divisão (marcador ★ no tab e selecção inteligente). */
  hasManuel?: boolean;

  // ── Secções (pelo menos uma) ──────────────────────────────────────
  /** Leaderboard de resultados (hole-by-hole se houver). Alimenta o TournamentDetail. */
  results?: FPGTournament;
  /**
   * Conteúdo de resultados à medida, renderizado em vez do TournamentDetail quando
   * não há resultados. Para só totais, usar `totals` (dados — o shell passa-os
   * ao TournamentDetail como prova sem buraco a buraco); isto fica para o que
   * não são resultados (destaques de live scoring do NextCaddy).
   * Se `results` existir, tem precedência sobre `customResults`.
   */
  customResults?: React.ReactNode;
  /** Os jogadores do `customResults` quando é uma tabela só de totais (EGR,
   *  WAGR, GJGL, LGPIDF — 20/10/2026): com isto o Scout conhece o field e as
   *  «Edições anteriores» têm com que fazer as colunas de cada ano. */
  totals?: {
    players: TotalsPlayer[];
    parPerRound: number | null;
    /** Data do torneio (idades/nascimento). */
    tournamentDate?: string;
    /** Aviso por cima da tabela (ex.: WAGR «só os que pontuaram»). */
    notice?: TotalsNotice;
    /** Colunas extra (ex.: pontos WAGR). */
    extra?: TotalsExtraCol[];
    /** A posição do Resumo é a `pos` de cada jogador (a oficial), não a do
     *  total — WAGR: parcial e com provas stroke play + match play. */
    officialPos?: boolean;
  };
  /** Inscrições, no formato da FPG — desenhadas pelo AdmissionsTab partilhado
   *  (o mesmo da FPG/Drive). Cada jogador pode trazer dob/país/escalão/tee. */
  admissions?: FpgAdmissions;
  /** Colunas próprias da fonte no separador Inscrições (as `extraCols` do
   *  AdmissionsTab — ex.: Qual., OdM e WAGR da Federgolf). */
  admissionsExtraCols?: AdmissionsExtraCol[];

  /** Links de origem desta divisão (ex: BlueGolf/GolfGenius do escalão) —
   *  mostrados no header do detalhe junto aos links do torneio. */
  links?: CircuitLink[];

  // ── Opções de display do leaderboard ──────────────────────────────
  scOptions?: ScorecardOptions;
  /** Labels de ronda, ex: ["R1 · 25 Fev", "R2 · 26 Fev"]. */
  roundLabels?: string[];
  siLabel?: string;

  // ── Evolução ano-a-ano (`evoDaDivisao`, ui/evo) e o que vai por cima do Resumo ──
  // (A análise por baixo das classificações — dificuldade por buraco, análise do
  // Manuel — é do TournamentDetail, igual em todas as páginas: até 11/11/2026
  // havia aqui `roundExtra`/`accExtra`/`renderAccSection`/`renderRoundSection`.)
  evoCols?: ExtraColumn<MultiRoundRow & { _pos?: number | null }>[];
  accHeader?: React.ReactNode;

  /**
   * Detalhe «à FPG» em dados — ver `CircuitDetailSpec`. Precisa de `results`.
   * É o caminho novo: uma página que o use não escreve o detalhe nem escolhe as
   * abas do shell.
   */
  detail?: CircuitDetailSpec;
  /**
   * ⚠ A SAIR (11/11/2026): usar `detail`. Fica enquanto /drive, /major, /uskids e
   * /FPG não migram.
   * Substituição TOTAL do detalhe da divisão (header + section-tabs + conteúdo).
   * Quando definido, o shell desenha só as tabs de escalão e delega TUDO o resto
   * neste node — a DrivePage usa-o para montar o `TournamentDetail` da FPGPage
   * (tabs flat Inscrições·Draw·R1·R2·Resumo·Scorecards). Outras páginas não o
   * definem e mantêm o render por secções do shell.
   */
  renderFull?: (extras?: CircuitRenderFullExtras) => React.ReactNode;
  /**
   * Só relevante com `renderFull`: mantém o DetailHeader do shell (título do
   * torneio + campo + pills) por cima do conteúdo `renderFull`. A FM usa isto
   * para ter o mesmo cabeçalho que os restantes torneios (JOB/Doral/BJGT) ao
   * mesmo tempo que delega o corpo no `TournamentDetail` (tabs flat com draws).
   * A DrivePage NÃO o define — lá o `TournamentDetail` traz o seu próprio header
   * com o nome real do torneio, e o do shell seria redundante.
   */
  renderFullKeepHeader?: boolean;
  /**
   * Draws POR RONDA (cada um um DrawTab partilhado), intercalados com os
   * resultados na barra principal (Inscrições · Draw R1 · R1 · Draw R2 · R2 · …):
   * o shell passa-os ao `TournamentDetail`, que insere cada "Draw R{n}" antes da
   * ronda n. Sem resultados de ronda, aparecem na secção "Draw". `round` é
   * 1-based. Pode incluir rondas ainda não jogadas (só os pairings).
   */
  roundDraws?: CircuitRoundDraw[];
  /** Abas próprias da divisão (ex.: mapa do campo da LGPIDF): no fim da barra
   *  quando há resultados de ronda, senão na barra de secções. */
  extraSections?: { key: string; label: string; content: React.ReactNode }[];
  /**
   * MATCH PLAY (brackets) do torneio — schema `MatchplayFile` gerado pelo
   * `scrape-golfbox-matchplay.js` (ETC no GolfBox: {slug}_matchplay_{ano}.json).
   * Com resultados de ronda, aparece como aba "Match Play" no FIM da barra do
   * TournamentDetail (é a fase final, depois da qualificação stroke play); sem
   * rondas, entra na barra de secções. Renderizado pelo <MatchplayView>.
   */
  matchplay?: MatchplayFile;
}

/**
 * Um torneio na sidebar. Pode ter várias divisões (escalões) → tabs no detalhe.
 */
export interface CircuitEntry {
  /** ID estável para deep-linking (vai para a URL). */
  id: string;
  /** Ano civil (agrupamento da sidebar). Null → grupo "Sem data". */
  year: number | null;
  /** Nome do torneio. */
  name: string;
  /** Série para agrupamento extra (BJGT vs EOWAGR; FFG vs LGPIDF). */
  series?: string;
  /** Código do torneio (ex: "10615") — mostrado como pill na sidebar. */
  tcode?: string;
  /** Fonte de dados (RFEGolf/NextCaddy/...) — controla cor do chip na sidebar. */
  source?: string;
  /** Ids das entradas FUNDIDAS numa entrada combinada (ex: as categorias de um
   *  Campeonato de España). Permite que um deep-link para um id membro
   *  seleccione o grupo — sem isto a URL não corresponde a entrada nenhuma. */
  memberIds?: string[];
  /** Liga/região (FFG: ligue) — alimenta o filtro `liga` da toolbar. */
  liga?: string;
  /** TODAS as ligas onde o torneio aparece (dedup multi-liga do portal FFG).
   *  Quando presente, o filtro e as pills usam esta lista; `liga` é o fallback. */
  ligas?: string[];
  /** Marca torneio internacional (FFG: Internationaux) — alimenta o filtro INTL. */
  intl?: boolean;
  /** Conta para o WAGR — pill «WAGR» na carta (ids dos eventos e força do mais forte). */
  wagr?: { ids: string[]; power: number };
  /** Campo. */
  course?: string;
  dateStart?: string;
  dateEnd?: string;
  /** Federação organizadora (mostrada no header). */
  federation?: string;
  /** Link para o leaderboard/microsite oficial. */
  sourceUrl?: string;
  /**
   * Links de ação no header do detalhe (Inscrições/Draw/Scoring/Regulamento/PDF…).
   * Renderizados ao estilo da FPGPage, à direita do título. O `sourceUrl`, se
   * existir, é adicionado automaticamente como "Leaderboard oficial".
   */
  links?: CircuitLink[];
  /** Limites de HCP (mostrados no header se preenchidos). */
  hcpLimit?: { men?: number; women?: number };

  // ── Metadados leves para a sidebar (quando as divisões são lazy) ──────
  /** Escalão para o EscPill da sidebar (quando divisions ainda não carregadas). */
  escalao?: string;
  /** Escalões contidos numa entrada COMBINADA multi-escalão (lazy): o `escalao`
   *  único não chega e `divisions` ainda não carregaram. Alimenta o filtro e o
   *  dropdown de escalão para a entrada combinada continuar a aparecer. */
  escaloes?: string[];
  /** Sexo para badge na sidebar. */
  sex?: CircuitSex;
  /** Nº de jogadores (sidebar). Fallback: soma das divisões carregadas. */
  playerCount?: number;
  /** Nº de rondas (RoundPill na sidebar). */
  roundsCount?: number;
  /** Nº de escalões/divisões (sidebar). Fallback: divisions.length ?? 1. */
  divisionCount?: number;

  /**
   * Divisões (escalões) — tabs no detalhe.
   * EAGER (Doral/BJGT/England/GJGL): fornecer já aqui.
   * LAZY (RFEG/FFG, centenas de torneios): deixar `undefined` e fornecer
   * `loadDivisions`, que o shell chama ao seleccionar o torneio.
   */
  divisions?: CircuitDivision[];
  /** Carregamento lazy das divisões — chamado pelo shell na selecção (com cache). */
  loadDivisions?: () => Promise<CircuitDivision[]>;

  /** Divisão que abre por omissão (antes da do Manuel e da 1.ª) — a /uskids
   *  abre os torneios por disputar na grelha «Todos». */
  defaultDivKey?: string;

  /** True se o Manuel jogou alguma divisão (marcador ★ na sidebar + filtro Manuel). */
  hasManuel?: boolean;
  /** True se há ≥1 jogador português (filtro PT da toolbar). Para páginas lazy
   *  deve vir do índice; para páginas eager o shell calcula das divisões. */
  hasPt?: boolean;
  /** True se houve hole-in-one (marcador 🕳️ na sidebar). Para páginas lazy
   *  deve vir do índice; para páginas eager o shell calcula das divisões. */
  hasAce?: boolean;
  /** True se há leaderboard publicado (≥1 classificado). Alimenta o toggle
   *  "Com resultados". `undefined` = desconhecido → nunca escondido pelo filtro. */
  hasResults?: boolean;
}

/** Item especial fixo no topo da sidebar (ex: Categorias de idade, Federações). */
export interface CircuitSpecialItem {
  key: string;
  label: string;
  render: () => React.ReactNode;
}

/**
 * Link de ação no header do detalhe (à direita do título), ao estilo da
 * FPGPage: Inscrições / Draw / Scoring / Regulamento / PDF / leaderboard oficial.
 * Renderizado como `.tourn-ext-link` (abre em nova aba).
 */
export interface CircuitLink {
  label: string;
  url: string;
  /** Emoji/ícone opcional antes do label. */
  icon?: string;
  /** Tooltip (title). */
  title?: string;
}

/**
 * Configuração ("personalidade") de uma página de circuito.
 */
export interface CircuitConfig {
  /** Base de rota para deep-linking (ex: "/rfeg"). */
  routeBase: string;
  /** Título na toolbar (ex: "🇪🇸 RFEG"). */
  title: string;
  /** Cor do circuito (CSS var, ex: "var(--color-doral-mid)"). */
  color?: string;
  /** Cor do texto sobre `color` nas etiquetas de ano. */
  textColor?: string;

  /** Agrupamento da sidebar. */
  grouping: CircuitGrouping;
  /** Ordem das séries quando grouping = "series-year". */
  seriesOrder?: string[];
  /** Cores por fonte (chip colorido na sidebar). Ex: { rfegolf: "#aa151b" }. */
  sourceColors?: Record<string, string>;
  /** Labels legíveis por fonte (chip na sidebar). Ex: { rfegolf: "RFEGolf" }. */
  sourceLabels?: Record<string, string>;
  /** Labels legíveis por liga (FFG: ligue → nome da região) no dropdown. */
  ligaLabels?: Record<string, string>;
  /** De que federação são os nomes de escalão (resolve «Benjamin», «Junior»,
   *  «Juvenil», que mudam de país para país) — filtro «Escalão» pela tabela
   *  única de `src/data/model/escalao.ts`. */
  escalaoSource?: "fpg" | "ffg" | "es" | "uskids" | "it";
  /** Itens especiais fixos no topo da sidebar. */
  specialItems?: CircuitSpecialItem[];
  /** Ranking de jogadores como vista do shell (botão na barra, ou opção do menu
   *  Info com `inInfoMenu`) e na aba «Época» — ver `CircuitRanking.tsx`. Criar com
   *  `circuitRanking(…)`. */
  ranking?: CircuitRanking<unknown>;

  /** Filtros activos na toolbar. */
  filters?: {
    search?: boolean;
    year?: boolean;
    escalao?: boolean;
    sex?: boolean;
    source?: boolean;
    liga?: boolean;
    /** Botão INTL — mostra só torneios marcados `intl` (FFG: Internationaux). */
    intl?: boolean;
    toggles?: CircuitToggle[];
    /** Toggles ligados por defeito ao abrir a página (subconjunto de `toggles`).
     *  Ex: RFEG liga "results" para esconder futuros só-inscritos à partida. */
    defaultToggles?: CircuitToggle[];
    /**
     * Ano pré-seleccionado no filtro ao abrir a página — `"current"` = o ano
     * civil de hoje (o anterior enquanto o novo não tiver provas), ou um ano literal ("2026"). Ausente = "all" (todos), que
     * é o comportamento de sempre e o de todas as páginas menos a /wagr.
     *
     * ⚠ Existe por CUSTO DE RENDER, não por gosto: a /wagr traz ~8.000 eventos
     * (o mundo inteiro, 2 anos) e a sidebar renderiza TODAS as entradas — sem
     * isto, montar a página ou limpar um filtro custava segundos. Só usar em
     * páginas com milhares de entradas.
     * ⚠ Não afecta deep-links: o `cur` cai no `entries.find` quando a entrada
     * seleccionada está fora do filtro, por isso /wagr/evt/{id} de outro ano
     * continua a abrir.
     */
    defaultYear?: "current" | string;
    /** Com «todos os anos», as provas depois do FIM DO MÊS SEGUINTE ficam escondidas
     *  até se carregar em «📅 Todas as futuras» (Mariana, 20/12/2026, /FPG: «só mostra
     *  por default as provas até o final do mês seguinte… mas tem de haver um botão para
     *  ver todas»). Escolhendo um ano, vê-se o ano inteiro. Ver `filtroAno.ts`. */
    futurosAteFimDoMesSeguinte?: boolean;
  };

  /** Limiar de "muitos torneios" para o toggle Veteranos (default 3). */
  veteranoThreshold?: number;
  /**
   * Índice pré-calculado de presenças por jogador (normName → nº torneios),
   * para o toggle Veteranos em páginas com carregamento lazy (RFEG/FFG), onde
   * o shell não tem todos os jogadores em memória. Se omitido, o shell calcula
   * a partir das divisões EAGER carregadas.
   */
  veteranIndex?: Map<string, number>;

  /**
   * Identidade do TORNEIO entre anos, para a tab "Edições anteriores" embutida
   * no shell. Duas entradas com a mesma chave são a mesma prova em anos
   * diferentes (ex: MAJOR → `e.source`; England/GJGL → família do slug). Quando
   * definida, o shell constrói a tab automaticamente (entrega-a às divisões do
   * TournamentDetail como trailing-tab e às `renderFull` via argumento) usando as
   * próprias `entries` — sem cada página reimplementar o carregador. `null`/
   * ausente para uma entrada = sem tab. As abas são as de `abasComuns.tsx`
   * («Edições anteriores» + «Scorecards anteriores»), as mesmas que a /FPG usa
   * com as suas edições (lá a identidade é por código de prova, com nomes
   * rebaptizados à mão — `pages/fpg/fpgPastEditions.tsx`).
   *
   * ⚠ Semântica = "a MESMA prova": para a MAJOR/England é o torneio anual; para
   * o Drive é a MESMA prova NO MESMO CAMPO (série+campo), porque uma etapa Drive
   * é identificada pelo campo — as etapas noutros campos são provas diferentes.
   * Para a vista "toda a série neste ano" há o `seasonKey` (tab "Época").
   */
  editionKey?: (entry: CircuitEntry) => string | null;

  /**
   * Identidade da SÉRIE (não da prova) para a tab "Época" — todas as etapas do
   * mesmo circuito/região. O shell mostra, nessa tab, as etapas com o mesmo
   * `seasonKey` E o mesmo ANO do torneio aberto (a "época" em curso). É o
   * complemento do `editionKey` (que compara a mesma prova ao longo dos anos):
   * o Drive usa `editionKey` = série+campo e `seasonKey` = série+região.
   * Ausente = sem tab "Época".
   */
  seasonKey?: (entry: CircuitEntry) => string | null;
  /** Rótulo da tab "Época" (default "Época"). */
  seasonTabLabel?: string;
  /** «Época» própria (10/12/2026; era da capacidade `ranking`): quando devolve
   *  conteúdo, substitui a lista das etapas — o Drive põe aqui a grelha jogador ×
   *  etapa. `entries` = as etapas da época do torneio aberto; `division` = o
   *  escalão/divisão aberto (rótulo). */
  seasonRender?: (ctx: { entries: CircuitEntry[]; division?: string | null }) => React.ReactNode | null;

  /** Escalão correspondente noutra edição, para «Edições anteriores» — substitui
   *  o `matchDivision` partilhado (a /uskids não aceita o ±1 ano dele). */
  matchDivision?: (divisions: CircuitDivision[], label: string) => CircuitDivision | null;
  /** Escalões de uma edição anterior que entram no «Scout» (cada um uma coluna).
   *  Ausente = o mesmo escalão (`matchDivision`). A /uskids usa o escalão em que
   *  cada miúdo jogou ENTÃO (idade de hoje − anos de diferença). */
  scoutDivisions?: (cur: CircuitEntry, division: string, edition: CircuitEntry, divisions: CircuitDivision[]) => CircuitDivision[];
  /** Código USKids do torneio aberto — o Scout tira-o das «próximas inscrições». */
  scoutTCode?: (entry: CircuitEntry) => number | null;
  /** Parâmetro do URL das abas do detalhe (default "tab"; a /uskids usa "rt",
   *  porque o «tab» é dela — Torneios/Resultados/Rivais). */
  tabParam?: string;
  /** Ordem da barra lateral: "desc" (mais recente primeiro, default) ou "asc"
   *  (o mais próximo primeiro — torneios por disputar). */
  sidebarOrder?: "asc" | "desc";
  /** O que se abre ao aterrar sem torneio no URL: "recente" (o do topo da barra, por
   *  omissão) ou "proximo" — o próximo a jogar (o primeiro que ainda não acabou: a
   *  decorrer ou por jogar); sem nenhum, o mais recente. Na /FPG (20/12/2026, ela:
   *  «abre o próximo a jogar»). */
  abrirPorOmissao?: "recente" | "proximo";
  /** Entradas que o shell nunca abre por omissão (ao aterrar sem torneio no URL).
   *  No «Todos» da /FPG, as provas do Drive: abrem no separador Drive, e abrir uma
   *  por ser a mais recente levava a /FPG para lá sozinha (10/12/2026). */
  foraDoDefault?: (e: CircuitEntry) => boolean;
  /** Séries (grouping "series-year") com a ordem ao contrário da `sidebarOrder`
   *  — ex.: no Kids 2 os «Próximos» do mais próximo para o mais longe e os
   *  passados do mais recente para trás. */
  ascSeries?: string[];
  /** Com grouping "month-year": os anos anteriores ao corrente num bloco por
   *  ano em vez de um por mês. */
  olderYearsByYear?: boolean;

  /** Mensagem de loading. */
  loadingMessage?: string;
}
