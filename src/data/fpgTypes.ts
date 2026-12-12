import type React from "react";
import type { BaseRoundScore, BasePlayer, BaseTournament } from "../ui/sharedTypes";
import type { FpgAdmissions, FpgDraw } from "./nacional2026Loader";
import type { MatchPlayData } from "./clubesMatchplayTypes";
import type { PlayerIdentity, TournamentModel } from "./model/types";

/**
 * fpgTypes.ts — Tipos partilhados do pipeline FPG
 *
 * Usados por FPGPage, DrivePage, DORALPage, BJGTPage, USKIDSPage.
 * Extraídos de FPGPage.tsx para evitar imports circulares.
 * Extends base types from sharedTypes.ts for consistency across domains.
 */

/** FPG-specific round score with full hole-by-hole data */
export interface RoundScore extends BaseRoundScore {
  // Extends BaseRoundScore with FPG-specific additions if any
}

/** FPG-specific player with full scoring history and internal flags */
export interface Player extends BasePlayer {
  scoreId: string;
  fed?: string;
  fedCode?: string;
  hcpExact?: number;
  hcpPlay?: number;
  parTotal?: number;
  scores?: number[];
  par?: number[];
  si?: number[];
  meters?: number[];
  roundScores?: RoundScore[];
  /** Escalão do jogador nesta entrada (torneios multi-escalão trazem-no por linha). */
  escalao?: string | null;
  /** Idade e sexo dados pela FPG na própria classificação (`player_age`/
   *  `player_gender`; gravados desde 12/11/2026). ⚠ A idade é, quase sempre, a que
   *  o jogador faz NESSE ANO (ano da prova − ano de nascimento), não a do dia:
   *  medido a 10/12/2026 em 12 365 linhas com data no federados-lite, 11 481 batem
   *  com o ano e só 552 apenas com o dia. Serve para o escalão (a FPG conta-o pelo
   *  ano); a idade no dia vem da data de nascimento (`playerDob`). */
  age?: number | null;
  sex?: "M" | "F";
  /** Campo jogado (presente em linhas de scorecard/volta individual). */
  course?: string;
  // flags internas de multi-ronda (não vêm do JSON — atribuídas por expandMultiRound)
  _wd?: boolean;          // desistiu em ≥1 ronda
  _cut?: boolean;         // eliminado no cut (rondas completas mas N < maxR)
  _incomplete?: boolean;  // jogou menos rondas que o máximo disponível
  _roundsPlayed?: number; // rondas válidas jogadas
  _dp?: number;           // display position (atribuído pela ScorecardLB para ranking)
  /** HCP estimado (sem fonte com o HCP do evento) — mostrado a vermelho, como no Draw. */
  _hcpEst?: boolean;
  /** O lugar foi contado dentro de uma parte da prova (um escalão de uma prova
   *  conjunta, um sexo de uma prova mista — `soComEstes` em pages/fpg/fpgPastEditions.tsx):
   *  não é o lugar da FPG, que é o da geral (30/11/2026). */
  _lugarNoGrupo?: boolean;
  /** A FPG deixou-o sem lugar («-» fora de concurso, «DQ»…): não tem lugar nem conta
   *  para o lugar dos outros (`semLugarDaFonte`, `comLugarFinal` em pages/fpg/fpgPastEditions.tsx). */
  _semLugar?: boolean;
  _hcpNote?: string | null;
  /** Marca jogador português em páginas internacionais (FFG, etc.) — aplica
   *  highlight verde néon na linha. Atribuído pelo adaptador da página. */
  _isPortuguese?: boolean;
  /** Identidade no modelo comum (sexo, país ISO, nascimento, escalão
   *  canónico) — `enrichPlayerIdentity` (src/data/model/identity.ts). Ao lado
   *  dos campos antigos, que continuam a ser os que a interface lê. */
  identity?: PlayerIdentity;
}

/** FPG-specific tournament with full structure and metadata. Os campos do
 *  modelo comum (formato, estado, buracos, cut, origem do par) vêm de
 *  `TournamentModel` (src/data/model). */
export interface Tournament extends BaseTournament, TournamentModel {
  /** Override BaseTournament.players (BasePlayer[]) com o tipo FPG completo,
   *  para que `t.players[i].roundScores` etc. tipem correctamente em fpgUtils. */
  players: Player[];
  ccode?: string;
  clube?: string;
  circuit?: string;
  series?: string;
  region?: string;
  escalao?: string | null;
  num?: number;
  /** Mapa clube → letra de equipa do sorteio oficial (torneios de clubes).
   *  Usado por autoGruposByClub para mostrar as letras oficiais (A/B/C…) em
   *  vez de uma atribuição alfabética automática. */
  teamLetters?: Record<string, string>;
  links?: Record<string, string>;
  /** Links extra do torneio (regulamento, página do evento, etc.) — aparecem
   *  na toolbar do detalhe ao lado de Inscrições/Draw/Scoring. */
  extraLinks?: Array<{ label: string; url: string; icon?: string }>;
  rounds?: number;
  playerCount: number;
  _sourceFile?: string;
  _sourceIndex?: number;
  _isSynthetic?: boolean;
  _subRounds?: Tournament[];
  // Multi-round metadata
  _multiGroup?: string;    // parent tcode (shared by R1/R2/Total)
  _roundLabel?: string;    // "R1", "R2", "Resumo"
  _totalRounds?: number;   // e.g. 2
  _isIncomplete?: boolean; // true for players missing rounds
  /** Nº da ronda que está A DECORRER (parte do campo ainda em jogo). Quem não
   *  saiu para ela não é um jogador incompleto — sem isto o acumulado marcava
   *  metade do field como eliminado no cut a meio da manhã. */
  _openRound?: number;
  /** A posição do Resumo é a OFICIAL da fonte (`pos` de cada jogador), não a do
   *  total de pancadas — provas stroke play + match play e leaderboards parciais
   *  (WAGR: o vencedor do match play não é quem fez menos pancadas). */
  _officialPos?: boolean;
  /** Override do label do botão/tab de escalão na Jovens view. Usar quando o
   *  `escalao` canónico (ex: "Sub 10") não descreve bem o torneio — p.ex. num
   *  Regional combinado Sub 10/12 ou Sub 14 a 24, o label fica "Sub 10 e 12"
   *  ou "Sub 14 a 24" apenas no botão, mantendo o `escalao` para sorting/pills. */
  _tabLabel?: string;
  /** tcode REAL da prova no scoring da FPG quando a entrada ainda vive com um
   *  tcode provisório (`tcodeReal` em featuredTournaments.ts): é o que a carta e
   *  o detalhe mostram e para onde apontam os links da Federação. */
  _tcodeFpg?: string;
  /** Para onde vai o 🔗 da carta quando a prova vive com tcode provisório e ainda
   *  não tem real (`semLinksFpg`): a página da prova no organizador — o primeiro
   *  dos `extraLinks` do destaque. Sem isto, o 🔗 abria a classificação da FPG
   *  com o tcode provisório, uma página que não existe (02/12/2026). */
  _linkProva?: string;
  /** Inscrições e draws tal como vêm no JSON do torneio (CLUBES{ano}.json,
   *  fpg-nacionais-historico.json). O detalhe lê as versões `_admissions`/`_draws`. */
  admissions?: FpgAdmissions;
  draws?: Record<string, FpgDraw>;
  /** Inscrições/draws resolvidos pelo loader (fpg-admissions-draws.json ou os
   *  embebidos) — é o que o TournamentDetail mostra nas abas Inscrições/Draw. */
  _admissions?: FpgAdmissions;
  _draws?: Record<string, FpgDraw>;
  /** Torneios de clubes: escalão da equipa ("sub14" | "sub18" | "midam") e ano. */
  _clubesEsc?: string;
  _clubesYear?: string;
  /** Torneios de jovens: ano da edição (agrupa a sidebar de /FPG/jovens). */
  _jovensYear?: string;
  /** Clubes em match play 3-way: confrontos e pontos (ver clubesMatchplayTypes). */
  matchPlayResults?: MatchPlayData;
  /** Voltas sem classificação por pancadas (match play, ou cartões de só parte
   *  do campo — `clubesIndividualTournament`): o resumo do Manuel não diz
   *  «líder» nem «+N do líder» nelas. */
  _noStrokeRankRounds?: number[];
  /** CR/Slope ESTIMADOS (não publicados): o SD calculado mostra-se a vermelho,
   *  com esta nota no tooltip (FFG Rennes 2026, U12 Garçons — 22/10/2026). */
  _sdEstimate?: string;
  /** De onde vem o CR/Slope e o que outras fontes dizem (FFG: RMS9 do
   *  organizador e o deduzido do handicap de jogo dos jogadores). */
  _ratingFontes?: { fonte: string; cr: string; slope: string; title?: string }[];
  /** Torneio manual (pull-torneios003.json) e a sua origem ("PJA", …). */
  _manual?: boolean;
  _origin?: string;
  /** O mesmo torneio com outro ccode-tcode, fundido nesta entrada pelo displayList. */
  _mergedFrom?: string;
  /** Todos os ccode-tcode fundidos nesta entrada (a /drive junta até três: provisório,
   *  inscrições e resultados) — os endereços antigos continuam a abrir a prova. */
  _mergedKeys?: string[];
}

export interface GrupoJogador { nome: string; fed: string | null; hcp: number | string; }
export interface GrupoEntry   { grupo: string; clube: string; jogadores: GrupoJogador[]; suplente?: string; capitao?: string; }

/** Opções opcionais para adaptar o scorecard a contextos não-FPG (ex: Doral) */
export interface ScorecardOptions {
  /** Mostrar o campo na linha de informação (torneios com um campo por escalão/volta). */
  showCourse?: boolean;
  /** Modalidade oficial da prova (FPG/Termos: «Stableford Net», «Stroke Play»…) — o selector do Scorecard abre nela. */
  modalidade?: string | null;
  hideHCP?: boolean;      // ocultar coluna HCP
  hideSD?: boolean;       // ocultar coluna SD
  hideEsc?: boolean;      // ocultar coluna ESC (escalão)
  hideFed?: boolean;      // ocultar coluna FED (federação)
  hideTee?: boolean;      // ocultar coluna TEE
  hideClub?: boolean;     // ocultar coluna CLUB (usado em RFEG: clube é irrelevante)
  showAge?: boolean;      // mostrar coluna IDADE (separada da ESC, sortable; usa player._age)
  showClass?: boolean;    // mostrar coluna ANO de graduação/class year (sortable; usa player._classYear) — JWGC/FCG BlueGolf
  noPlayerLink?: boolean; // não criar link /jogadores/{fed} no nome (usado em RFEG: licenças espanholas não correspondem a fed codes FPG)
  clubLabel?: string;     // label alternativo para coluna Clube (ex: "País")
  startHole?: number;     // buraco inicial (default 1, back-9: 10)
  /** Decorador que envolve o conteúdo do nome (ex: para adicionar ↗ Kids link). */
  nameDecorator?: (name: string, content: React.ReactNode) => React.ReactNode;
  /** USKids / torneio a decorrer ou interrompido: NÃO estimar (Net Double
   *  Bogey) os buracos por jogar. Um cartão em branco = buraco por jogar (fica
   *  em branco), não um buraco por terminar; o ±par sai só dos buracos jogados
   *  (ou null), nunca gross − par total. */
  noInferBlanks?: boolean;
  /** «📷 Partilhar volta»: nome do torneio e campo quando o `tournament` da
   *  volta só traz o escalão (MAJOR/circuitos: `name` = divisão, `campo` vazio). */
  shareEvent?: string;
  shareCourse?: string;
  /** Data de início do torneio (ISO) — para a data da volta quando a fonte não a traz. */
  shareDate?: string;
}

export interface SDResult {
  sd: number | null;
  /** "fpg" = SD oficial da FPG (o `sgd` do WHS); "ags"/"raw" = calculado com o
   *  HCP da inscrição, quando ainda não há oficial (ver computeSD). */
  source: "ags" | "raw" | "fpg" | null;
}

export interface PlayerFilter {
  name: string;
  escs: string[];
  tees: string[];
  club: string;
  /** Filtro M/F: "" = todos, "M" = só masculino, "F" = só feminino. */
  sex?: "" | "M" | "F";
  /** Anos de nascimento seleccionados (vazio = todos os anos). */
  birthYears?: number[];
}
