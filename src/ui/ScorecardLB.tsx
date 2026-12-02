/**
 * ScorecardLB.tsx — Single-round scorecard leaderboard
 *
 * Extracted from LeaderboardComponents.tsx
 * Displays leaderboard with hole-by-hole scorecard for a single round.
 *
 * Columns: ESC · FED · CLUBE · HCP · TEE · Tot · ± · SD · 🐦 · Par · ■
 */
import { birthCells } from "./BirthCells";
import React, { useState, useMemo } from "react";
import { normLoose } from "../utils/normName";
import type { EscLookup } from "../utils/playerUtils";
import type { Player, Tournament, ScorecardOptions, PlayerFilter, SDResult } from "../data/fpgTypes";
import { numGross, resolveEsc, playerDob, computeRoundSD, filterPlayers, fillBlankHoles, isRoundInProgress } from "../data/fpgUtils";
import { useSort, compareNullsLast, compareValuesNullsLast } from "../hooks/useSort";
import { isNoCardGross } from "../data/intlCommon";
import { temCartao } from "../utils/classificacao";
import { resumoJogado } from "../utils/parJogado";
import { fmtHcp, ageAtDate, fmtDobPt, medal as medalOf } from "../utils/format";
import { distFromRound } from "../utils/analysisStats";
import { medalNet, stablefordNet, sdNormalizado9, sdFaceAoHi, WHS_9H_EXPECTED_FROM } from "../utils/whsCalc";
import { fmtSignTipo } from "../utils/format";
import { toneClass } from "../utils/scoreDisplay";
import { modoDaModalidade, type ModoClassif } from "../data/fpgModalidades";
import { flag as flagOf, nomePais, normCountry } from "../utils/flagUtils";
import { semBandeira, clubeEhPais } from "../utils/clubePais";
import { EMPTY_FILTER } from "./multiRoundTypes";
import { ScorecardLeaderboard, type ScorecardRow } from "./ScorecardLeaderboard";
import { EscPill } from "./PillBadge";
import { HoleBadge, MUTED } from "./tableCells";
import { InfoGroup, InfoItem, RatingFontes, TeeDistances } from "./InfoLine";
import TeeSwatch from "./TeeSwatch";
import SexBadge from "./SexBadge";
import SortableHdr from "./SortableHdr";
import EmptyState from "./EmptyState";
import {
  isManuel,
  fmtTP,
  TeeDot,
  TournPName,
  SDPill,
  type PlayersDB,
} from "./tournamentPrimitives";
import { PlayerFilterBar } from "./PlayerFilterBar";
import { useFedBirthdates } from "./InscricoesComponents";
import { displayFed } from "../utils/fedKeys";
import ShareRoundPanel from "./ShareRoundPanel";
import { shareOptionsForRound } from "./overlay/shareOptions";
import ModoClassifTabs from "./ModoClassifTabs";
import { soma, somaDe } from "../utils/mathUtils";

/* PName — alias local */
const PName = ({
  name,
  fedCode,
  playersDB,
  highlight,
  country,
}: {
  name: string;
  fedCode?: string;
  playersDB: PlayersDB;
  highlight?: boolean;
  country?: string;
}) => <TournPName name={name} fedCode={fedCode} playersDB={playersDB} highlight={highlight} country={country} />;

/* SortKey — usado pelo ScorecardLB */
type SortKey =
  | "pos"
  | "name"
  | "club"
  | "esc"
  | "age"
  | "class"
  | "hcp"
  | "gross"
  | "toPar"
  | "tee"
  | "sd"
  | "sdn"
  | "sdhi"
  | "eag"
  | "bird"
  | "par-stat"
  | "bog"
  | "f9"
  | "b9"
  | "modo"
  | `hole:${number}`;

/** Modalidade da classificação (Mariana, 30/10/2026: «ver as três modalidades no
 *  tab de resultados» — os torneios do clube são quase sempre por pontos).
 *  Stroke Play = pancadas sem handicap (a grelha de sempre); Medal Net e
 *  Stableford Net contam com o HCP de jogo de cada um (whsCalc). */
type Modo = ModoClassif;

export function ScorecardLB({
  tournament,
  escLookup,
  playersDB,
  siLabel,
  parLabelColSpan: parLabelColSpanProp,
  options,
}: {
  tournament: Tournament;
  escLookup: EscLookup;
  playersDB: PlayersDB;
  siLabel?: string;
  parLabelColSpan?: number;
  options?: ScorecardOptions;
}) {
  /* hideHCP = «esconder se não houver HCP»: a coluna aparece sempre que os dados
     o trazem (no Draw via-se o HCP e nos resultados da mesma prova não). */
  const anyHcp = tournament.players.some((p) => p.hcpExact != null);
  // Colunas sem dados escondem-se sozinhas (20/10/2026, pedido da Mariana):
  // ESC/FED/CLUBE/HCP/TEE só aparecem se ALGUÉM ALÉM DO MANUEL tiver o dado —
  // num torneio internacional só o Manuel tem escalão, federado e HCP, e as
  // colunas ficavam cheias de «–».
  const outros = tournament.players.filter((p) => !isManuel(p));
  const temOutros = (f: (p: Player) => boolean) => outros.some(f);
  const hideHCP_ = ((options?.hideHCP ?? false) && !anyHcp) || !temOutros((p) => p.hcpExact != null);
  // SD: a coluna só aparece se houver CR/Slope (ou SD oficial) para alguém —
  // a mesma regra em todas as secções (14/10/2026; antes umas escondiam-na
  // sempre e outras mostravam-na vazia).
  const anyRating = tournament.players.some((p) => (p as any).sd != null
    || (p.roundScores || []).some((rs) => rs.sd != null || ((rs.courseRating ?? 0) > 0 && (rs.slope ?? 0) > 0))
    || (((p as any).courseRating ?? 0) > 0 && ((p as any).slope ?? 0) > 0));
  const hideSD_ = (options?.hideSD ?? false) || !anyRating;
  const hideEscOpt = options?.hideEsc ?? false;
  const hideFed = (options?.hideFed ?? false) || !temOutros((p) => !!displayFed(p.fedCode));
  // TEE: também quando todos jogam do mesmo tee (já está na linha de
  // informação por cima da tabela — uma coluna igual em todas as linhas).
  const hideTee = (options?.hideTee ?? false) || !temOutros((p) => !!p.teeName)
    || new Set(tournament.players.map((p) => p.teeName || "")).size <= 1;
  // «Clube» que é só o país (USKids, torneios internacionais: IT, GB-ENG…): a
  // bandeira passa para antes do nome e a coluna sai — menos uma coluna (pedido
  // da Mariana, 20/10/2026). Com clubes a sério a coluna fica.
  // O código pode vir sozinho («IT») ou já com a bandeira à frente («🇮🇹 IT», USKids).
  // (leitura partilhada com o Resumo — utils/clubePais)
  const clubesSaoPaises = tournament.players.some((p) => p.club) && tournament.players.every((p) => !p.club || clubeEhPais(p.club));
  const hideClub_ = (options?.hideClub ?? false) || !temOutros((p) => !!p.club) || clubesSaoPaises;
  const showAge_ = options?.showAge ?? false;
  const showClass_ = options?.showClass ?? false;
  // Idade do jogador — o mesmo componente do Draw e das Inscrições (BirthCells).
  // Nas voltas não há coluna Nasc. (a idade chega — 16/10/2026); a data fica no tooltip.
  const birthOf = (p: any) => birthCells({ dob: p.dob, birthYear: p.birthYear, birthYearEst: p.birthYearEst,
    ...("birthYearEstMax" in p ? { birthYearEstMax: p.birthYearEstMax } : {}), estNote: p.estNote, idadeLida: p.idadeLida }, tournament.date);
  const clubLabel_ = options?.clubLabel ?? "CLUBE";
  const startHole_ = options?.startHole ?? 1;
  const nameDecorator_ = options?.nameDecorator;
  const noInfer = options?.noInferBlanks ?? false;
  const { sortKey, sortDir, toggleSort: handleSort } = useSort<SortKey>("pos");
  const [showScorecard, setShowScorecard] = useState(true);
  // Abre na modalidade oficial da prova (options.modalidade, Mariana 30/10/2026);
  // escolha de quem está a ver ganha, até mudar de torneio.
  const modoDaProva = modoDaModalidade(options?.modalidade);
  const [modoEscolhido, setModo] = useState<Modo | null>(null);
  const modo: Modo = modoEscolhido ?? modoDaProva ?? "stroke";
  const [filter, setFilter] = useState<PlayerFilter>(EMPTY_FILTER);

  // Reset filtros quando muda de torneio
  const [lastTcode, setLastTcode] = useState(tournament.tcode);
  if (tournament.tcode !== lastTcode) {
    setLastTcode(tournament.tcode);
    setFilter(EMPTY_FILTER);
    setModo(null);
  }

  // Quem tem cartão buraco a buraco e também quem só tem o total (ex.: R1 do
  // WJGC sem buraco a buraco para quase todos; R2 da Final PJA 2026, só com os
  // totais do GameBook, sem cartão nenhum — 30/11/2026: a volta aparecia vazia)
  // — com o gross e o ±par e os buracos em branco, em vez de desaparecer.
  const hasCard = (p: Player) => !!(p.scores && p.scores.length > 0);
  const rawPlayers = tournament.players.filter((p) => hasCard(p) || (!p._wd && temCartao(numGross(p))));

  // ─── Calcular ref, par, posições ANTES de qualquer early return ───────────
  // (React exige que todos os hooks sejam chamados incondicionalmente)
  const refP = rawPlayers[0];
  const refRs0 = refP?.roundScores?.[0];
  // ⚠ O par da grelha vem da volta MAIS LONGA, não do 1º jogador: numa ronda a
  // decorrer há cartões de 9 buracos ao lado de cartões de 18 e, como a lista
  // vem ordenada por gross, o 1º era um dos que ainda ia a meio — a grelha
  // encolhia para 9 colunas e escondia os buracos de quem já tinha acabado.
  // (A maioria também não serve: a meio da tarde os incompletos são a maioria.)
  const parOf = (p: Player) => (p.par?.length ? p.par : p.roundScores?.[0]?.pars) || [];
  let longest: number[] = [];
  for (const p of rawPlayers) { const pp = parOf(p); if (pp.length > longest.length) longest = pp; }
  const par = longest.length ? longest : (refP?.par?.length ? refP.par : refRs0?.pars || []);
  // Sem par (fonte sem par oficial): o nº de buracos sai dos cartões — com
  // `par.length` dava 0 buracos. Nada de ±par por buraco, cores nem contagens.
  const hasPar = par.length > 0;
  const longestCard = Math.max(0, ...rawPlayers.map((p) => (p.scores?.length ? p.scores : p.roundScores?.[0]?.scores)?.length ?? 0));
  const nh = hasPar ? par.length : longestCard > 9 ? 18 : longestCard > 0 ? 9 : (refP?.nholes || 18);
  // Provas de 9 buracos (método WHS desde 2024): «SD 9×2» e «±HI» ao lado do SD
  // oficial (02/12/2026, ela: «A e B») — o SD oficial soma uma parte que sai do HI.
  const show9 = !hideSD_ && nh === 9 && (tournament.date ?? "") >= WHS_9H_EXPECTED_FROM;
  // Par por buraco do PRÓPRIO jogador (o campo que ele jogou nesta ronda). Em
  // torneios cujo campo se divide por vários percursos numa mesma ronda (ex:
  // FSGA joga R1 Roost / R2 Karoo por ondas), cada jogador tem o par do seu
  // campo — usá-lo para colorir e contar birdies/pares/bogeys. Fallback: `par`.
  const playerPar = (p: Player): number[] => {
    const pp = p.par?.length ? p.par : p.roundScores?.[0]?.pars;
    return pp && pp.length >= nh ? pp : par;
  };

  // Scores crus (sem estimativa NDB) — usado quando noInferBlanks está ligado:
  // os buracos por jogar ficam a 0 (→ em branco na grelha), nunca estimados.
  const rawFilled = (p: Player): { scores: number[]; inferred: boolean[] } => {
    const rs0 = p.roundScores?.[0];
    const raw = (p.scores?.length ? p.scores : rs0?.scores) || [];
    const n = p.nholes || raw.length || nh || 18;
    const scores = raw.slice(0, n).map((v) => (typeof v === "number" && v > 0 ? v : 0));
    return { scores, inferred: new Array(scores.length).fill(false) };
  };
  const parTotal = soma(par);
  const si = refP?.si?.length ? refP.si : refRs0?.si || [];

  // Colectar metros por tee (cada tee distinto gera uma linha)
  const teeMetersMap = new Map<string, number[]>();
  for (const p of rawPlayers) {
    const prs = p.roundScores?.[0];
    const tn = p.teeName || prs?.teeName;
    const m = prs?.meters?.length ? prs.meters : p.meters;
    if (tn && m?.length && m.length >= nh && !teeMetersMap.has(tn)) {
      teeMetersMap.set(tn, m);
    }
  }
  const teeMeters = Array.from(teeMetersMap.entries()).map(([teeName, meters]) => ({
    teeName,
    meters,
  }));

  // Metros dos buracos jogados (9 buracos a sair do 10 → os da 2.ª volta).
  const playedMeters = (m: number[]): number => {
    const off = nh === 9 && m.length >= 18 && startHole_ === 10 ? 9 : 0;
    return somaDe(m.slice(off, off + nh), b => (b || 0));
  };

  // Colectar CR/Slope distintos por tee (para metaLine multi-tee)
  const teeCrSlopeMap = new Map<string, { cr: number; slope: number }>();
  for (const p of rawPlayers) {
    const prs = p.roundScores?.[0];
    const tn = p.teeName || prs?.teeName;
    const cr = p.courseRating ?? prs?.courseRating;
    const sl = p.slope ?? prs?.slope;
    if (tn && cr && sl && !teeCrSlopeMap.has(tn)) {
      teeCrSlopeMap.set(tn, { cr, slope: sl });
    }
  }
  const teeCrSlopes = Array.from(teeCrSlopeMap.entries());

  // SD desta volta: o oficial da FPG ou, sem ele, o calculado com o HCP da
  // inscrição (ver computeSD). O CR/Slope/SI podem viver na ronda (GolfBox —
  // ebtc2/egtc/elg/avtrophy — trazem-nos em roundScores[]) e não no jogador.
  const sdOf = (p: Player): SDResult => computeRoundSD(p, tournament.date);
  const sdNOf = (p: Player): number | null => {
    const s = show9 ? sdOf(p).sd : null;
    return s != null && p.hcpExact != null ? sdNormalizado9(s, p.hcpExact) : null;
  };
  const sdHiOf = (p: Player): number | null => {
    const n = sdNOf(p);
    return n != null && p.hcpExact != null ? sdFaceAoHi(n, p.hcpExact) : null;
  };

  // Sem cartão = desistiu: a marca `_wd`, sem gross, ou o gross «sem cartão»
  // (≥ 900: 997/998/999). UMA regra para a lista, a posição, a ordenação e a
  // linha (10/11/2026 — a linha já dizia «WD» a quem tinha 998, mas esse jogador
  // continuava entre os classificados, com lugar e a contar para o HCP de jogo).
  const semCartao = (p: Player): boolean => {
    const g = numGross(p);
    return !!p._wd || p.grossTotal == null || Number.isNaN(g) || isNoCardGross(g);
  };
  const nonWD = rawPlayers.filter((p) => !semCartao(p));
  const wdOnly = rawPlayers.filter(semCartao);
  // ⚠ Ordenar só por gross põe quem NÃO terminou a volta em 1º: 13 buracos
  // somam 54 e 18 somam 68 (caso Johanna Janisch, ELG 2026 R2). Quem tem a
  // volta completa vem primeiro; os que ainda vão a meio ficam no fim, por
  // gross. Rondas sem cartão hole-by-hole (só totais) não são afectadas: aí
  // ninguém tem buracos e a chave é neutra.
  const holesOf = (p: Player) => (p.scores || []).filter(Boolean).length;
  const anyHoles = nonWD.some((p) => holesOf(p) > 0);
  // Buraco riscado (0 pancadas, com o gross oficial a contá-lo) não é volta a
  // decorrer — a regra do isRoundInProgress. Contar só os buracos com pancadas
  // punha o Diogo Gouveia (79, buraco 15 riscado) em 37.º no RALI 2026 em vez
  // de 7.º (30/10/2026).
  const emCurso = (p: Player) => holesOf(p) < nh && (!(numGross(p) > 0)
    || isRoundInProgress({ gross: numGross(p), scores: p.roundScores?.[0]?.scores ?? p.scores, pars: p.roundScores?.[0]?.pars ?? p.par }));
  const done = (p: Player) => (anyHoles ? (emCurso(p) ? 0 : 1) : 1);
  const byGross = [...nonWD].sort((a, b) => (done(b) - done(a)) || (numGross(a) - numGross(b)));
  let posCounter = 1;
  byGross.forEach((p, i) => {
    const prev = byGross[i - 1];
    if (i > 0 && (numGross(p) !== numGross(prev) || done(p) !== done(prev))) posCounter = i + 1;
    (p as any)._pos = posCounter;
  });
  wdOnly.forEach((p) => {
    (p as any)._pos = 9999;
  });

  // Medal Net / Stableford Net: precisam do HCP de jogo e do SI. O selector só
  // aparece quando a maioria do campo tem HCP de jogo (torneios da FPG). Contas
  // no whsCalc, sobre o cartão tal como está (buraco a 0 = 0 pontos).
  const siOf = (p: Player): number[] => (p.si?.length ? p.si : p.roundScores?.[0]?.si) || si;
  const cardOf = (p: Player): number[] => (p.scores?.length ? p.scores : p.roundScores?.[0]?.scores) || [];
  const comHcpJogo = nonWD.filter((p) => p.hcpPlay != null);
  const temModos = hasPar && comHcpJogo.length > 0 && comHcpJogo.length * 2 >= nonWD.length && si.length >= nh;
  const modoAtivo: Modo = temModos ? modo : "stroke";
  /** Valor do jogador na modalidade activa (null = não se calcula: sem HCP de jogo
   *  ou, no Stableford, sem cartão buraco a buraco). */
  const valorModo = (p: Player): number | null => {
    if (modoAtivo === "stroke" || semCartao(p) || p.hcpPlay == null) return null;
    const g = numGross(p);
    if (!temCartao(g)) return null;
    if (modoAtivo === "medalNet") return medalNet(g, p.hcpPlay);
    const card = cardOf(p);
    return card.some((v) => v > 0) ? stablefordNet(card, playerPar(p), siOf(p), p.hcpPlay) : null;
  };
  // Posição na modalidade: menos pancadas (Medal Net) ou mais pontos
  // (Stableford) primeiro; empates partilham a posição; quem ainda vai a meio
  // da volta fica depois de quem acabou; sem valor, no fim.
  const posModo = new Map<Player, number>();
  if (modoAtivo !== "stroke") {
    const melhor = (v: number) => (modoAtivo === "stbNet" ? -v : v);
    const comValor = nonWD.filter((p) => valorModo(p) != null)
      .sort((a, b) => (done(b) - done(a)) || (melhor(valorModo(a)!) - melhor(valorModo(b)!)));
    comValor.forEach((p, i) => {
      const prev = comValor[i - 1];
      posModo.set(p, i > 0 && valorModo(p) === valorModo(prev) && done(p) === done(prev) ? posModo.get(prev)! : i + 1);
    });
  }
  const posOf = (p: Player): number => (modoAtivo === "stroke" ? (p as any)._pos : posModo.get(p) ?? (semCartao(p) ? 9999 : 9998));
  // A média só junta voltas COMPLETAS (do tamanho da grelha) — misturar quem
  // fez 9 buracos com quem fez 18 dava "Média 44.6 (−26)" numa ronda a decorrer.
  // "completa" = buracos com score, não o tamanho do array (os buracos por
  // jogar de uma volta a decorrer vêm a zero para as colunas não desalinharem).
  // Buracos riscados (0 pancadas, gross oficial) NÃO são volta a decorrer — a
  // regra é a do isRoundInProgress, a mesma do Resumo. Antes contavam-se os
  // buracos com pancada e o 50 Anos de Autonomia dizia «63 a decorrer» na R2
  // de um torneio acabado (22/10/2026).
  const complete = byGross.filter((p) => {
    const g = numGross(p);
    if (!temCartao(g)) return false; // sem gross ou «sem cartão» (WD)
    return holesOf(p) === nh
      || !isRoundInProgress({ gross: g, scores: p.roundScores?.[0]?.scores ?? p.scores, pars: p.roundScores?.[0]?.pars ?? p.par });
  });
  const grosses = (complete.length ? complete : byGross).map((p) => numGross(p)).filter((g) => !isNaN(g));
  const avg = grosses.length ? soma(grosses) / grosses.length : 0;
  // Só as voltas mesmo a meio (sem contar os «sem cartão», que são WD).
  const nIncompletos = byGross.filter((p) => temCartao(numGross(p))).length - complete.length;

  // Hooks têm de vir ANTES de qualquer return condicional
  const fedBirthdates = useFedBirthdates();
  // ESC: escalão ou idade — conta quem os tenha, além do Manuel (o escalão da
  // prova, igual para todos, não conta).
  const hideEsc = hideEscOpt || !outros.some((p) =>
    !!resolveEsc(p, escLookup, { tournamentDate: tournament.date, playersDB, fedBirthdates }) || !!playerDob(p, { playersDB, fedBirthdates }));
  // Calcular colSpan dinâmico: base 5 (ESC+FED+CLUBE+HCP+TEE) menos as colunas
  // ocultas, mais 1 se IDADE estiver ligada (showAge)
  const parLabelColSpan =
    (parLabelColSpanProp ??
    (5 - (hideEsc ? 1 : 0) - (hideFed ? 1 : 0) - (hideClub_ ? 1 : 0) - (hideHCP_ ? 1 : 0) - (hideTee ? 1 : 0)
       + (showAge_ ? 1 : 0) + (showClass_ ? 1 : 0)))
    + (modoAtivo !== "stroke" ? 1 : 0);
  const filteredPlayers = useMemo(
    () => filterPlayers(rawPlayers, filter, escLookup, playersDB, { tournamentDate: tournament.date, fedBirthdates }),
    [rawPlayers, filter, escLookup, playersDB, tournament.date, fedBirthdates]
  );

  /** Stats por jogador (birds/pars/bogs) + scores/inferred — calculados uma
   *  única vez para servir tanto o sort comparator como o render dos rows.
   *  Usa fillBlankHoles (Net Double Bogey reconciliado) para coerência com
   *  o que aparece na UI. */
  const statsByPlayer = useMemo(() => {
    const m = new Map<Player, { eags: number; birds: number; pars: number; bogs: number; scores: number[]; inferred: boolean[] }>();
    for (const p of rawPlayers) {
      const { scores, inferred } = !hasCard(p) ? { scores: [] as number[], inferred: [] as boolean[] } : noInfer ? rawFilled(p) : fillBlankHoles(p);
      const pp = playerPar(p);
      // Contas em utils/analysisStats (buracos por jogar e buracos sem par não contam).
      const d = distFromRound(scores, pp);
      m.set(p, { eags: d.eagles, birds: d.birdies, pars: d.pars, bogs: d.bogeys + d.dbPlus, scores, inferred });
    }
    return m;
  }, [rawPlayers, par]);

  /** ±par MOSTRADO de um jogador. A mesma conta serve a célula e a ordenação por
   *  «±» (10/11/2026: a ordenação fazia gross − par dos 18 e numa volta a
   *  decorrer não seguia o valor à vista — 41 pancadas em 9 buracos, «+5»,
   *  ordenava como −31). */
  const toParOf = (p: Player): number | null => {
    if (semCartao(p)) return null;
    const gross = numGross(p);
    const stats = statsByPlayer.get(p);
    const scores = stats?.scores ?? [];
    const inferred = stats?.inferred ?? [];
    const pp = playerPar(p);
    const ppTotal = pp === par ? parTotal : soma(pp);
    // Cartão INCOMPLETO sem gross oficial (o `inferred` só reconcilia quando há
    // gross publicado): comparar a soma dos buracos jogados com o par de TODOS
    // dava um ±par falso — 16 buracos em 81 apareciam como "+9" (caso Tomás
    // Câmara, Regional de Clubes 2026). Sem cartão completo não há ±par.
    // ⚠ EXCEPÇÃO: volta a DECORRER. Aí o gross publicado é o dos buracos já
    // jogados (36 ao fim de 9) — o cartão é coerente consigo próprio e o ±par
    // desses buracos é exactamente o que qualquer leaderboard live mostra.
    // Distingue-se do caso acima por `gross === soma dos buracos publicados`.
    const scoredHoles = scores.filter(Boolean).length;
    // Pancadas e par só dos buracos jogados (utils/parJogado).
    const { pancadas: playedSum, par: playedParSum } = resumoJogado(scores, pp, 0, pp.length);
    // Par TOTAL real sem par por buraco (MAJOR: total − toPar da fonte).
    const parTotalReal = typeof p.parTotal === "number" && p.parTotal > 0 ? p.parTotal : null;
    if (pp.length < nh || !pp.length) {
      // Sem par por buraco: só há ±par com o par total real e a volta inteira.
      return parTotalReal != null && (scoredHoles === 0 || scoredHoles >= nh) ? gross - parTotalReal : null;
    }
    if (noInfer) {
      // Torneio interrompido / a decorrer: nunca estimar buracos por jogar.
      if (scoredHoles >= nh) return ppTotal > 0 ? gross - ppTotal : null;   // volta completa
      if (scoredHoles > 0) return playedSum - playedParSum;                 // a meio → só os jogados
      // Sem cartão hole-by-hole: só há ±par se o gross for um total de volta
      // completa credível (não um total a correr de uma volta parada).
      return ppTotal > 0 && gross >= nh && gross >= ppTotal - 12 ? gross - ppTotal : null;
    }
    const inProgress = scoredHoles > 0 && scoredHoles < pp.length && playedSum === gross;
    const isPartial = scoredHoles > 0 && scoredHoles < pp.length && inferred.every(v => !v) && !inProgress;
    // Par só dos buracos jogados quando a volta ainda vai a meio.
    return isPartial ? null : gross - (inProgress ? playedParSum : ppTotal);
  };

  const sorted = useMemo(() => {
    // Vazios (buraco por jogar, sem lugar/HCP/SD, gross «sem cartão»…) sempre no
    // fim, nas duas direcções; os WD ficam abaixo de todos.
    const d: 1 | -1 = sortDir === "asc" ? 1 : -1;
    const grossOf = (p: (typeof filteredPlayers)[number]) => {
      const g = numGross(p);
      return Number.isFinite(g) && g > 0 && !isNoCardGross(g) ? g : null;
    };
    return [...filteredPlayers].sort((a, b) => {
      // WD players sempre no fim, independentemente do sortKey
      const aWD = semCartao(a);
      const bWD = semCartao(b);
      if (aWD && !bWD) return 1;
      if (!aWD && bWD) return -1;

      // Sort por buraco específico: "hole:N" (0-based)
      if (typeof sortKey === "string" && sortKey.startsWith("hole:")) {
        const hi = parseInt(sortKey.slice(5), 10);
        const sa = statsByPlayer.get(a)?.scores[hi];
        const sb = statsByPlayer.get(b)?.scores[hi];
        return compareNullsLast(sa && sa > 0 ? sa : null, sb && sb > 0 ? sb : null, d);
      }
      // Sort por Out (f9) ou In (b9)
      if (sortKey === "f9" || sortKey === "b9") {
        const sumHalf = (p: typeof a) => {
          const s = statsByPlayer.get(p)?.scores ?? [];
          const arr = sortKey === "f9" ? s.slice(0, 9) : s.slice(9, 18);
          const valid = arr.filter(v => v > 0);
          if (!valid.length) return null;
          return somaDe(arr, v => (v || 0));
        };
        return compareNullsLast(sumHalf(a), sumHalf(b), d);
      }

      let av: number | string | null | undefined, bv: number | string | null | undefined;
      let flip = false; // eagles/birdies/pares: mais primeiro quando asc
      switch (sortKey) {
        case "pos":
        case "modo":
          av = posOf(a);
          bv = posOf(b);
          break;
        case "name":
          av = a.name;
          bv = b.name;
          break;
        case "club":
          av = a.club;
          bv = b.club;
          break;
        case "esc":
          av = (a.escalao || resolveEsc(a, escLookup, { tournamentDate: tournament.date, playersDB, fedBirthdates }) || "");
          bv = (b.escalao || resolveEsc(b, escLookup, { tournamentDate: tournament.date, playersDB, fedBirthdates }) || "");
          break;
        case "age":
          av = (a as any)._age;
          bv = (b as any)._age;
          break;
        case "class":
          av = (a as any)._classYear;
          bv = (b as any)._classYear;
          break;
        case "hcp":
          av = a.hcpExact;
          bv = b.hcpExact;
          break;
        case "gross":
          av = grossOf(a);
          bv = grossOf(b);
          break;
        case "toPar":
          // O valor que está na coluna (ver toParOf).
          av = toParOf(a);
          bv = toParOf(b);
          break;
        case "tee":
          av = a.teeName;
          bv = b.teeName;
          break;
        case "sd":
          av = sdOf(a).sd;
          bv = sdOf(b).sd;
          break;
        case "sdn":
          av = sdNOf(a);
          bv = sdNOf(b);
          break;
        case "sdhi":
          av = sdHiOf(a);
          bv = sdHiOf(b);
          break;
        case "eag":
          // Mais eagles primeiro quando asc.
          av = statsByPlayer.get(a)?.eags;
          bv = statsByPlayer.get(b)?.eags;
          flip = true;
          break;
        case "bird":
          // Mais birdies primeiro quando asc (mais útil) — invertemos a direcção.
          av = statsByPlayer.get(a)?.birds;
          bv = statsByPlayer.get(b)?.birds;
          flip = true;
          break;
        case "par-stat":
          av = statsByPlayer.get(a)?.pars;
          bv = statsByPlayer.get(b)?.pars;
          flip = true;
          break;
        case "bog":
          // Bogeys: menos primeiro quando asc (clássico — quem fez menos bogeys jogou melhor).
          av = statsByPlayer.get(a)?.bogs;
          bv = statsByPlayer.get(b)?.bogs;
          break;
        default:
          av = 0;
          bv = 0;
      }
      return compareValuesNullsLast(av, bv, flip ? (d === 1 ? -1 : 1) : d);
    });
  }, [filteredPlayers, sortKey, sortDir, parTotal, escLookup, playersDB, tournament.date, fedBirthdates, statsByPlayer, posModo]);

  // Agora é seguro fazer early return — todos os hooks já foram chamados
  if (!rawPlayers.length) return <EmptyState size="sm" message="Scorecards não disponíveis." />;

  const rows: ScorecardRow[] = sorted.map((p, idx) => {
    const isWDPlayer = semCartao(p);
    const gross = isWDPlayer ? 0 : numGross(p);
    const dp = posOf(p);
    const showPos = idx === 0 || dp !== posOf(sorted[idx - 1]);
    const medalEmoji = medalOf(dp);
    const vModo = valorModo(p);
    const semModo = modoAtivo !== "stroke" && vModo == null;
    const posDisplay =
      isWDPlayer ? "WD" : semModo ? "–" : sortKey === "pos" || sortKey === "modo" ? (showPos ? medalEmoji ?? dp : "") : medalEmoji ?? dp;
    const esc = resolveEsc(p, escLookup, { tournamentDate: tournament.date, playersDB, fedBirthdates }) || tournament.escalao || "";
    const { sd } = sdOf(p);
    const rowManuel = isManuel(p);
    // Conterrâneo (FFG, etc.) — adaptador de página marca via _isPortuguese.
    const rowPortuguese = !rowManuel && !!(p as any)._isPortuguese;
    const rowBg = rowManuel ? "var(--bg-success-subtle)" : undefined;
    const stickyBg = rowManuel ? "var(--bg-manuel-sticky)" : undefined;

    // Scores por buraco com buracos vazios (cartão incompleto) preenchidos pelo
    // valor inferido (Net Double Bogey, reconciliado com o gross oficial). A
    // máscara `inferred` marca quais foram estimados — para a UI os pintar a
    // cinzento. Não altera os ficheiros de dados.
    // Reutilizamos statsByPlayer (calculado uma vez para sort + render).
    const stats = statsByPlayer.get(p);
    const scores = stats?.scores ?? [];
    const inferred = stats?.inferred ?? [];
    const eags = stats?.eags ?? 0;
    const birds = stats?.birds ?? 0;
    const pars = stats?.pars ?? 0;
    const bogs = stats?.bogs ?? 0;
    const pp = playerPar(p);
    const toParVal = toParOf(p);

    return {
      key: p.scoreId || idx,
      pos: posDisplay,
      gross,
      toPar: toParVal,
      scores,
      holePars: pp,
      inferredHoles: inferred,
      startHole: (p as { startHole?: number }).startHole,
      rowBg,
      stickyBg,
      isManuel: rowManuel,
      isPortuguese: rowPortuguese,
      fedCode: p.fedCode || undefined,
      nameContent: ((): React.ReactNode => {
        const sex = (p as any)._sex as ("M" | "F" | null | undefined);
        const noLink = options?.noPlayerLink === true;
        // Em RFEG (noPlayerLink), licenças espanholas não correspondem a fed codes
        // FPG — render plain text para não criar link /jogadores/{fed} inútil.
        const baseInner = noLink ? (
          // Mesma classe que TournPName usa noutras páginas (.tourn-pname =
          // font-weight 700) — sem isto os nomes RFEG ficavam normais enquanto
          // os das vistas Resumo/Inscritos e das outras páginas são bold.
          <span className="tourn-pname">{p.name}</span>
        ) : (
          <PName
            name={p.name}
            fedCode={p.fedCode}
            playersDB={playersDB}
            highlight={isManuel(p)}
            // O país do «clube» vai para DENTRO do nome: o TournPName desenha UMA
            // bandeira (a da ficha do Kids 2 ou esta). Pô-la também aqui fora dava
            // duas bandeiras a quem tem ficha (USKids, 20/11/2026).
            country={clubesSaoPaises ? semBandeira(p.club) || undefined : undefined}
          />
        );
        // Bandeira ANTES do nome só no ramo `noLink` (RFEG/LGS: um <span> nu; a
        // fonte marca o país em `_country` ou no «clube»). No ramo com TournPName
        // a bandeira vem SEMPRE de lá (o país do «clube» vai-lhe por prop).
        // ⚠ Aqui os PORTUGUESES levam bandeira também. Na maior parte da app PT
        // é o default e a bandeira seria ruído; num torneio estrangeiro é o
        // contrário — é a razão de se olhar para a lista. A linha continua
        // destacada (`_isPortuguese`); as duas coisas somam-se.
        const ccFonte = (p as { _country?: string | null })._country;
        const cc = noLink ? (ccFonte || (clubesSaoPaises ? semBandeira(p.club) || null : null)) : null;
        const withFlag = cc ? (
          <span className="u-d-inline-flex u-ai-center u-gap-4px">
            <span aria-label={nomePais(cc) || cc} title={nomePais(cc) || cc}>{flagOf(cc)}</span>
            {baseInner}
          </span>
        ) : baseInner;
        // Pill de sexo após o nome (só renderiza se _sex foi injectado pelo
        // adapter da página — RFEG/intl). Usa SexBadge (NUNCA texto/símbolo Unicode).
        const decorated = sex === "M" || sex === "F" ? (
          <span className="u-d-inline-flex u-ai-center u-gap-4px">
            {withFlag}
            <SexBadge sex={sex} />
          </span>
        ) : withFlag;
        // ⚠ O `nameDecorator` das paginas de circuito (TournamentDetail, MajorPage)
        // serve so para acrescentar a seta ↗ do kids2 -- e o <TournPName> acima
        // JA a desenha. Aplica-lo aos dois punha DUAS setas em cada linha (o
        // mesmo bug que o comentario em tournamentPrimitives.tsx ja descreve;
        // ficou por corrigir deste lado). So no ramo `noLink` (RFEG), onde o
        // nome e um <span> simples sem TournPName, e que a seta tem de vir daqui.
        //
        // Nunca se perde uma seta com isto: o TournPName resolve por juniorId,
        // kidsHash E KidsLinkCtx, enquanto o <KidsLink> do decorator so le o
        // KidsLinkCtx -- e portanto um SUBCONJUNTO do que o TournPName ja cobre.
        const base: React.ReactNode = nameDecorator_ && noLink
          ? nameDecorator_(p.name, decorated)
          : decorated;
        // Marker para jogadores acrescentados de torneio simultâneo (ex: Sub 12
        // que jogou no Absoluto). _absolutoNote dá o tooltip completo.
        if (!(p as any)._fromAbsoluto) return base;
        return (
          <span className="u-d-inline-flex u-ai-center u-gap-4px u-fwr-wrap">
            {base}
            <span title={(p as any)._absolutoNote || "Jogou em torneio simultâneo"}
              className="u-fs-fs-9 u-lh-1_4 u-p-1px-6px u-br-radius-lg u-bg-var-bg-warn-subtle-fef3c7 u-c-color-warn-dark u-bd-1px-solid-color-warn u-cur-help u-fw-700 u-ws-nowrap">⚠ Abs</span>
          </span>
        );
      })(),
      prefixCells: (
        <>
          {!hideEsc && (
            <td className="lb-esc u-w-70px u-minw-70px u-ws-nowrap">
              {(() => {
                if (esc) return <EscPill esc={esc} />;
                // Sem escalão — tentar idade via DOB (playersDB[fed].dob,
                // fedBirthdates, ou lookup por nome em playersDB).
                let dob: string | undefined =
                  playerDob(p, { playersDB, fedBirthdates }) || undefined;
                if (!dob && p.name) {
                  // ⚠ Match por NOME é arriscado: um homónimo sénior era cruzado
                  // com o miúdo inscrito (ex: "Luis Mateus" 47a no Sub-12). Só
                  // aceitar candidato ÚNICO e de idade plausível PARA ESTE
                  // torneio — tecto = escalão da prova (Sub N / U N / Under N),
                  // com +1 de margem para aniversários no limite; vários
                  // candidatos válidos = ambíguo → não mostrar.
                  const capNums = `${tournament.escalao || ""} ${tournament.name || ""}`
                    .match(/\b(?:sub|under|u)\s*(\d{1,2})\b/gi)
                    ?.map(m => parseInt(m.replace(/\D/g, ""), 10))
                    .filter(n => Number.isFinite(n)) || [];
                  const ageCap = capNums.length ? Math.max(...capNums) + 1 : 25;
                  const norm = normLoose;
                  const nn = norm(p.name);
                  const juniorDobs: string[] = [];
                  for (const k in playersDB) {
                    const e = (playersDB as any)[k];
                    if (!e?.dob || !e?.name || norm(e.name) !== nn) continue;
                    const a = ageAtDate(e.dob, tournament.date);
                    if (a != null && a >= 0 && a <= ageCap) juniorDobs.push(e.dob);
                  }
                  if (juniorDobs.length === 1) dob = juniorDobs[0];
                }
                const age = ageAtDate(dob, tournament.date);
                if (age != null && age >= 0 && age < 100) {
                  return (
                    <span className="p p-sm p-muted" title={dob ? `${dob} (${age} anos no torneio)` : ""}
>
                      {age}a
                    </span>
                  );
                }
                return MUTED;
              })()}
            </td>
          )}
          {showClass_ && (
            // Coluna NASC. — ano de nascimento ESTIMADO a partir do class year
            // (US: gradua-se ~aos 18 → nascido ≈ classYear − 18; Manuel 2014 → 2032).
            // Sortable. Guarda-se o class year cru em _classYear; aqui mostra-se o nascimento.
            <td className="lb-age u-w-52px u-minw-52px u-ta-center">
              {(() => {
                const cy = (p as any)._classYear as (number | null | undefined);
                if (cy == null) return MUTED;
                const birth = cy - 18;
                return (
                  <span className="p p-sm p-muted" title={`Class of ${cy} · ≈ nascido ${birth}`}
>~{birth}</span>
                );
              })()}
            </td>
          )}
          {showAge_ && (
            // Coluna IDADE (separada de ESC, sortable por número). Tooltip com a
            // DOB completa quando a fonte a traz (ex: GolfBox via GetPlayers).
            <td className="lb-age u-w-44px u-minw-44px u-ta-center" title={birthOf(p).tip}>
              {(() => {
                const age = (p as any)._age as (number | null | undefined);
                // Sem idade lida: a estimativa (a vermelho), como no Draw.
                if (age == null || age < 0) return birthOf(p).idade;
                const dob = fmtDobPt((p as any).dob);
                return (
                  <span className={"p p-sm u-bg-bg-muted u-c-text-2 u-border-color-transparent" + (dob ? " u-cur-help" : "")} title={dob ? `Nascido a ${dob}` : undefined}>{age}a</span>
                );
              })()}
            </td>
          )}
          {!hideFed && <td className="lb-fed">{displayFed(p.fedCode) || "–"}</td>}
          {!hideClub_ && (() => {
            // Em torneios internacionais (ex: Castro Marim U14), o "clube"
            // é frequentemente um código de país ISO-3 (FRA, ESP, SUI, EST,
            // POR, USA). Detectar e mostrar bandeira em vez do código —
            // mantém compatibilidade com clubes normais (Vila Sol, Belas).
            const club = p.club || "";
            const upper = club.trim().toUpperCase();
            // Critério: 2-3 letras maiúsculas + flag conhecida (não 🏳️)
            const isCountryCode = /^[A-Z]{2,3}$/.test(upper);
            const flagEmoji = isCountryCode ? flagOf(club) : null;
            if (isCountryCode && flagEmoji && flagEmoji !== "🏳️") {
              const code = normCountry(club).toUpperCase();
              return (
                <td className="lb-club" title={nomePais(club) || code}>
                  <span className="u-fs-1_1em">{flagEmoji}</span>
                </td>
              );
            }
            return <td className="lb-club">{club || "–"}</td>;
          })()}
          {!hideHCP_ && (
            <td className="lb-hcp" title={p._hcpEst ? `Estimativa — ${p._hcpNote || "sem fonte com o HCP"}` : undefined}>
              {p._hcpEst ? <span className="est-value">{fmtHcp(p.hcpExact)}</span> : fmtHcp(p.hcpExact)}
            </td>
          )}
          {!hideTee && (
            <td className="lb-tee">
              <TeeDot teeName={p.teeName} />
            </td>
          )}
          {/* Valor na modalidade escolhida, ao lado do ± e do Tot (que ficam em pancadas). */}
          {modoAtivo !== "stroke" && (
            <td className="lb-modo u-ta-center u-fw-700 u-c-accent"
              title={vModo == null ? (p.hcpPlay == null ? "Sem HCP de jogo" : "Sem cartão buraco a buraco") : `HCP de jogo ${p.hcpPlay}`}>
              {vModo ?? MUTED}
            </td>
          )}
        </>
      ),
      postScorecardCells: (
        <>
          {!hideSD_ && (
            <td className="lb-sd">
              {sd != null ? (
                <SDPill sd={sd} hcp={p.hcpExact ?? null} est={tournament._sdEstimate} />
              ) : (
                MUTED
              )}
            </td>
          )}
          <td className="lb-eag">{eags || ""}</td>
          <td className="lb-bird">{birds || ""}</td>
          <td className="lb-par-stat">{pars || ""}</td>
          <td className="lb-bog">{bogs || ""}</td>
          {show9 && (() => {
            const n = sdNOf(p);
            const h = sdHiOf(p);
            return (
              <>
                <td className="lb-calc lb-calc-first">{n != null ? <SDPill sd={n} hcp={p.hcpExact ?? null} /> : MUTED}</td>
                <td className={"lb-calc u-fw-700 " + toneClass(h)}>{h != null ? fmtSignTipo(h, 1) : MUTED}</td>
              </>
            );
          })()}
        </>
      ),
    };
  });

  // «📷 Partilhar volta»: os PNGs do simulador com a volta de quem a acabou.
  const share = shareOptionsForRound(tournament, { event: options?.shareEvent, course: options?.shareCourse, date: options?.shareDate });

  return (
    <>
    <ScorecardLeaderboard
      par={par}
      holes={nh}
      si={si.length >= nh ? si : undefined}
      siLabel={siLabel}
      teeMeters={teeMeters.length ? teeMeters : undefined}
      rows={rows}
      parLabelColSpan={parLabelColSpan}
      postTotalColCount={0}
      startHole={startHole_}
      showScorecard={showScorecard}
      onToggleScorecard={() => setShowScorecard((v) => !v)}
      metaLine={
        <>
          <InfoGroup>
            <InfoItem v={rawPlayers.length} l="jog" />
            {nIncompletos > 0 && <InfoItem v={nIncompletos} l="a decorrer" muted />}
          </InfoGroup>
          {/* Buracos e distância jogada (22/10/2026): um tee → total; vários → por tee, com a cor. */}
          <InfoGroup>
            <HoleBadge hc={nh} />
            {teeMeters.length > 0 && <TeeDistances list={teeMeters.map(({ teeName, meters }) => ({ tee: teeName, meters: playedMeters(meters) }))} />}
            {hasPar && <InfoItem pre="Par" v={parTotal} />}
          </InfoGroup>
          <InfoGroup>
            {avg > 0 && (
              <InfoItem pre="Média" v={avg.toFixed(1)} l={hasPar ? `(${fmtTP(Math.round(avg - parTotal))})` : undefined}
                title={nIncompletos > 0 ? `Média só das ${grosses.length} voltas completas (${nIncompletos} ainda a decorrer)` : undefined} />
            )}
          </InfoGroup>
          <InfoGroup>
            {/* Campo só se a volta foi noutro campo que não o do torneio (esse já
                está no cabeçalho) — 14/10/2026: aparecia repetido. */}
            {refP.course && (options?.showCourse || refP.course.trim() !== String(tournament.campo || "").trim()) && <InfoItem v={`📍 ${refP.course}`} />}
            {teeCrSlopes.length === 1 && <InfoItem pre="CR" v={teeCrSlopes[0][1].cr} />}
            {teeCrSlopes.length === 1 && (
              <InfoItem pre="Slope" v={teeCrSlopes[0][1].slope} l={tournament._sdEstimate ? "(estimados)" : undefined}
                title={tournament._sdEstimate ? `Estimados — ${tournament._sdEstimate}` : undefined} />
            )}
            {teeCrSlopes.length > 1 && teeCrSlopes.map(([tn, { cr, slope }]) => (
              <span key={tn} className="info-it u-gap-3px" title={tn}>
                <TeeSwatch tee={tn} /><b className="info-v">{cr}</b><span className="info-l">/</span><b className="info-v">{slope}</b>
              </span>
            ))}
          </InfoGroup>
          <RatingFontes list={tournament._ratingFontes} />
          {temModos && (
            <ModoClassifTabs active={modoAtivo} onChange={setModo} modoDaProva={modoDaProva} />
          )}
        </>
      }
      filterBar={
        <PlayerFilterBar
          players={rawPlayers}
          filter={filter}
          onChange={setFilter}
          escLookup={escLookup}
          playersDB={playersDB}
          total={rawPlayers.length}
          tournamentDate={tournament.date}
        />
      }
      prefixHeaderCells={
        <>
          {!hideEsc && (
            <SortableHdr
              k="esc"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-esc u-w-70px u-minw-70px"

            >
              ESC.
            </SortableHdr>
          )}
          {showClass_ && (
            <SortableHdr
              k="class"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-age u-w-52px u-minw-52px"

              title="Ano de nascimento estimado (≈ class year − 18)"
            >
              Nasc.
            </SortableHdr>
          )}
          {showAge_ && (
            <SortableHdr
              k="age"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-age u-w-44px u-minw-44px"

            >
              Idade
            </SortableHdr>
          )}
          {!hideFed && <th className="lb-fed">FED</th>}
          {!hideClub_ && (
            <SortableHdr
              k="club"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-club"
            >
              {clubLabel_}
            </SortableHdr>
          )}
          {!hideHCP_ && (
            <SortableHdr
              k="hcp"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-hcp"
            >
              HCP
            </SortableHdr>
          )}
          {!hideTee && (
            <SortableHdr
              k="tee"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-tee"
            >
              TEE
            </SortableHdr>
          )}
          {modoAtivo !== "stroke" && (
            <SortableHdr
              k="modo"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-modo"
              title={modoAtivo === "medalNet" ? "Medal Net: pancadas menos o HCP de jogo" : "Stableford Net: pontos com o HCP de jogo"}
            >
              {modoAtivo === "medalNet" ? "Net" : "Pts"}
            </SortableHdr>
          )}
        </>
      }
      postScorecardHeaderCells={
        <>
          {!hideSD_ && (
            <SortableHdr
              k="sd"
              sortKey={sortKey}
              sortDir={sortDir}
              onSort={handleSort}
              className="lb-sd"
            >
              SD
            </SortableHdr>
          )}
          <SortableHdr
            k="eag"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            className="lb-eag"
            title="Clique para ordenar por nº de eagles (descendente)"
          >
            🦅
          </SortableHdr>
          <SortableHdr
            k="bird"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            className="lb-bird"
            title="Clique para ordenar por nº de birdies (descendente)"
          >
            🐦
          </SortableHdr>
          <SortableHdr
            k="par-stat"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            className="lb-par-stat"
            title="Clique para ordenar por nº de pares (descendente)"
          >
            Par
          </SortableHdr>
          <SortableHdr
            k="bog"
            sortKey={sortKey}
            sortDir={sortDir}
            onSort={handleSort}
            className="lb-bog"
            title="Clique para ordenar por nº de bogeys"
          >
            ■
          </SortableHdr>
          {show9 && (
            <>
              <SortableHdr k="sdn" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="lb-calc lb-calc-first"
                title="Cálculo nosso, não é dado oficial. SD normalizado: o diferencial dos 9 buracos jogados a dobrar, sem a parte que o SD oficial de 9 buracos tira do HCP — o mesmo jogo dá o mesmo número a um HCP 8 e a um HCP 30">
                SD 9×2
              </SortableHdr>
              <SortableHdr k="sdhi" sortKey={sortKey} sortDir={sortDir} onSort={handleSort} className="lb-calc"
                title="Cálculo nosso, não é dado oficial. SD 9×2 menos o HCP: abaixo de zero jogou melhor do que o próprio handicap">
                ±HI
              </SortableHdr>
            </>
          )}
        </>
      }
      activeSortKey={sortKey}
      activeSortDir={sortDir}
      onSortPos={() => handleSort("pos")}
      onSortName={() => handleSort("name")}
      onSortToPar={() => handleSort("toPar")}
      onSortGross={() => handleSort("gross")}
      onSortHole={(i) => handleSort(`hole:${i}` as SortKey)}
      onSortF9={() => handleSort("f9")}
      onSortB9={() => handleSort("b9")}
    />
    {share.options.length > 0 && <ShareRoundPanel key={tournament.tcode} options={share.options} defaultKey={share.defaultKey} />}
    </>
  );
}
