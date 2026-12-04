/**
 * useAllRoundsData — dados do AllRoundsScorecardLB (scorecards de todas as voltas)
 *
 * Extrai toda a lógica de dados comum:
 *   - Row building (grouped + flat)
 *   - Ranking
 *   - Sorting (grouped + flat)
 *   - Filtering (PlayerFilter, a regra da barra de filtros partilhada)
 *   - Par/SI reference extraction
 *   - UI state (groupMode, showSC, filter, sort)
 *
 * As diferenças entre FPG e Drive (SD calculation, DNS filter, per-round refs)
 * são injectadas via opções.
 */

import { useState, useMemo } from "react";
import { isNoCardGross } from "../data/intlCommon";
import { distFromRound, emptyDist } from "../utils/analysisStats";
import { useSort, compareNullsLast, compareTextNullsLast } from "./useSort";
import type { Player, Tournament, RoundScore, PlayerFilter } from "../data/fpgTypes";
import { EMPTY_FILTER } from "../ui/multiRoundTypes";
import { filterRows } from "../ui/PlayerFilterBar";
import type { PlayersDB } from "../ui/tournamentPrimitives";
import { soma, somaDe } from "../utils/mathUtils";

/* ── Helpers de sort (Out/In a partir dos scores da ronda) ── */
function frontSum(rd: { scores: number[] }): number {
  return somaDe(rd.scores.slice(0, 9), v => (v > 0 ? v : 0));
}
function backSum(rd: { scores: number[] }): number {
  return somaDe(rd.scores.slice(9, 18), v => (v > 0 ? v : 0));
}

/* ── Types exportados ── */

/** As colunas que as duas vistas (por jogador e por volta) têm em comum —
 *  posição, nome, clube, tee, HCP e idade — ordenam-se aqui, uma só vez. */
function cmpColunasComuns(
  a: Pick<PRow, "pos" | "name" | "club" | "teeName" | "hcp" | "age">,
  b: Pick<PRow, "pos" | "name" | "club" | "teeName" | "hcp" | "age">,
  sortKey: string, d: 1 | -1,
): number {
  switch (sortKey) {
    case "pos":  return compareNullsLast(a.pos, b.pos, d);
    case "name": return d * a.name.localeCompare(b.name, "pt");
    case "club": return d * a.club.localeCompare(b.club, "pt");
    case "tee":  return compareTextNullsLast(a.teeName, b.teeName, d);
    case "hcp":  return compareNullsLast(a.hcp, b.hcp, d);
    case "age":  return compareNullsLast(a.age, b.age, d);
    default:     return 0;
  }
}

export interface RdData {
  scores: number[];
  gross: number;
  /** null = sem par (fonte sem par oficial e sem par total). */
  toPar: number | null;
  sd: number | null;
  eags: number;
  birds: number;
  pars: number;
  bogs: number;
  /** Pars por buraco PARA ESTA RONDA — usado pelo ScoreCells para colorir
   *  cada score (birdie/par/bogey) com base nas pars reais da ronda, e não
   *  das pars globais (que podem diferir quando R1 e R2 são em percursos
   *  com routing diferente, ex: Santo da Serra Desertas-Serras vs Serras-Serras). */
  holePars: number[];
}

interface PRow {
  key: string;
  /** O jogador da prova — o nome desenha-se com a peça comum (`NomeNaTabela`: bandeira, ficha,
   *  seta do Kids 2) e o destaque da linha (Manuel, português) sai dele. */
  player: Player;
  name: string;
  club: string;
  fed?: string;
  hcp: number | null;
  /** HCP estimado (mostrado a vermelho, como no Draw). */
  hcpEst?: boolean;
  esc: string;
  /** Idade no ano do torneio (player._age, ex: GolfBox) — coluna IDADE. */
  age: number | null;
  /** DOB completa quando a fonte a traz — tooltip da coluna IDADE. */
  dob: string | null;
  /** Ano CERTO sem data (Federgolf, GolfBox) — o filtro «Nasc.» (04/12/2026). */
  birthYear?: number | null;
  teeName?: string;
  rds: (RdData | null)[];
  total: number | null;
  totalTP: number | null;
  isWD: boolean;
  pos: number | null;
  _rdCount: number;
  _fullCount: number;
}

interface FlatRow {
  key: string;
  playerKey: string;
  /** O jogador da prova (ver `PRow.player`). */
  player: Player;
  name: string;
  club: string;
  fed?: string;
  hcp: number | null;
  /** HCP estimado (mostrado a vermelho, como no Draw). */
  hcpEst?: boolean;
  esc: string;
  age: number | null;
  dob: string | null;
  /** Ano CERTO sem data (Federgolf, GolfBox) — o filtro «Nasc.» (04/12/2026). */
  birthYear?: number | null;
  teeName?: string;
  rd: RdData;
  ri: number;
  rdLabel: string;
  isWD: boolean;
  pos: number | null;
}

export interface RoundRef {
  pars: number[];
  si: number[];
  meters?: number[];
  cr?: number;
  slope?: number;
}

/** Função injectável para calcular o SD de uma ronda */
export type ComputeRoundSD = (
  player: Player,
  capped: number[],
  rs: RoundScore,
  ref: RoundRef,
  gross: number,
) => number | null;

export interface UseAllRoundsOptions {
  tournament: Tournament;
  /** Máximo de score por buraco (cap). Default: sem tecto. */
  maxHoleScore?: number;
  /** Função para resolver escalão. Se omitida, usa "" */
  resolveEsc?: (p: Player) => string;
  /** Filtro de jogadores antes de processar (e.g. isDNS). Se omitida, inclui todos */
  playerFilter?: (p: Player) => boolean;
  /** Cálculo de SD por ronda. Se omitida, sd = null */
  computeRoundSD?: ComputeRoundSD;
  /** References por ronda (pars/si/cr/slope). Se omitida, usa R1 para todas */
  roundRefs?: RoundRef[];
  /** Para o filtro M/F e Nasc. (sexo/data de nascimento dos federados). */
  playersDB?: PlayersDB;
}

export interface AllRoundsResult {
  /* Dados de referência */
  par: number[];
  si: number[];
  meters: number[];
  /** Metros por tee distinto jogado — uma entrada por cada tee usado pelos
   *  jogadores (rapazes/raparigas/escalões jogam tees diferentes). Permite
   *  mostrar TODAS as distâncias jogadas e não só a do primeiro jogador. */
  teeMeters: { teeName: string; meters: number[] }[];
  nh: number;
  is9: boolean;
  parF9: number;
  parB9: number;
  parTot: number;
  hasSI: boolean;
  hasMeters: boolean;
  playedRounds: number;
  roundRefs: RoundRef[];

  /* Rows processados */
  gDisplayed: PRow[];
  displayed: FlatRow[];

  /* UI state */
  groupMode: boolean;
  setGroupMode: (v: boolean) => void;
  showSC: boolean;
  setShowSC: React.Dispatch<React.SetStateAction<boolean>>;
  filter: PlayerFilter;
  setFilter: (f: PlayerFilter) => void;
  sortKey: string;
  sortDir: "asc" | "desc";
  toggleSort: (k: string) => void;
  /** Todas as linhas agrupadas, antes do filtro (opções da barra de filtros). */
  allGrouped: PRow[];
}

/* ── Hook ── */

export function useAllRoundsData(opts: UseAllRoundsOptions): AllRoundsResult {
  const {
    tournament,
    // Sem tecto por omissão: o gross tem de ser o oficial (10/11/2026 — o 10
    // de antes baixava o total de quem fez mais de 10 num buraco, em 141 torneios).
    maxHoleScore = Infinity,
    resolveEsc: resolveEscFn,
    playerFilter,
    computeRoundSD,
    playersDB,
  } = opts;

  // UI state
  const [filter, setFilter] = useState<PlayerFilter>(EMPTY_FILTER);
  const [showSC, setShowSC] = useState(true);
  const [groupMode, setGroupMode] = useState(true);
  const { sortKey, sortDir, toggleSort } = useSort<string>("pos");

  // Rondas jogadas
  const playedRounds = useMemo(
    () => Math.max(0, ...tournament.players.map((p) => p.roundScores?.length ?? 0)),
    [tournament],
  );

  // References por ronda
  const roundRefs: RoundRef[] = useMemo(() => {
    if (opts.roundRefs) return opts.roundRefs;
    // Fallback: usa R1 para todas
    for (const p of tournament.players) {
      const rs = p.roundScores?.find((r) => r.round === 1);
      if (rs?.pars?.length) return [{ pars: rs.pars, si: rs.si || [], meters: rs.meters || [] }];
    }
    const p0 = tournament.players[0];
    if (p0?.par?.length) return [{ pars: p0.par, si: p0.si || [], meters: (p0 as any).meters || [] }];
    return [{ pars: [], si: [], meters: [] }];
  }, [tournament, opts.roundRefs]);

  const ref0 = roundRefs[0] ?? { pars: [], si: [], meters: [] };
  const par = ref0.pars;
  const si = ref0.si;
  const meters = ref0.meters || [];
  const nh = par.length || 18;
  const is9 = nh <= 9;
  const parF9 = soma(par.slice(0, 9));
  const parB9 = !is9 ? soma(par.slice(9)) : 0;
  const parTot = soma(par);
  const hasSI = si.length >= nh;

  // Metros por tee distinto — recolhe de TODOS os jogadores/rondas (não só o
  // primeiro). Cada tee usado gera uma linha "m" própria no scorecard.
  const teeMeters = useMemo(() => {
    const map = new Map<string, number[]>();
    for (const p of tournament.players) {
      const rsList = p.roundScores?.length
        ? p.roundScores
        : ([{ meters: (p as any).meters, teeName: p.teeName }] as { meters?: number[]; teeName?: string }[]);
      for (const rs of rsList) {
        const tn = rs.teeName || p.teeName;
        const m = rs.meters?.length ? rs.meters : (p as any).meters;
        if (
          tn &&
          Array.isArray(m) &&
          m.length >= nh &&
          m.slice(0, nh).some((v) => Number(v) > 0) &&
          !map.has(tn)
        ) {
          map.set(tn, m);
        }
      }
    }
    return Array.from(map.entries())
      .map(([teeName, m]) => ({
        teeName,
        meters: m,
        _tot: somaDe(m.slice(0, nh), b => (Number(b) || 0)),
      }))
      // Ordenar por distância total — tee mais comprido primeiro (convenção de scorecard).
      .sort((a, b) => b._tot - a._tot)
      .map(({ teeName, meters }) => ({ teeName, meters }));
  }, [tournament, nh]);

  // Linha de metros só aparece quando há distâncias reais (> 0), seja por tee
  // ou na referência da ronda.
  const hasMeters =
    teeMeters.length > 0 || meters.slice(0, nh).some((v) => Number(v) > 0);

  // Build round data para um jogador + ronda
  function buildRdData(p: Player, rdNum: number): RdData | null {
    const rs = p.roundScores?.find((r) => r.round === rdNum);
    if (!rs) return null;
    if (isNoCardGross(rs.gross) || (rs.scores?.length > 0 && rs.scores.every((s) => s === 0)))
      return null;
    const ref = roundRefs[rdNum - 1] ?? ref0;
    const refPars = rs.pars?.length ? rs.pars : ref.pars;
    const capped = rs.scores?.map((s) => Math.min(s, maxHoleScore)) ?? [];
    const gross = capped.length ? soma(capped) : rs.gross;
    // Par da ronda = par dos buracos EFECTIVAMENTE JOGADOS. Com o par de todos
    // os buracos, um cartão incompleto (ou uma volta de 9 guardada como 18 com
    // zeros) dava um to-par enganador — o gross só conta os jogados.
    const rdPar = capped.length
      ? (somaDe(capped, (s, i) => (s > 0 ? (refPars?.[i] ?? par[i] ?? 0) : 0))
         || soma(refPars) || parTot)
      : (soma(refPars) || parTot);
    // Sem par por buraco (fonte sem par oficial): sem contagens nem ±par por
    // buraco; o ±par da volta só com o par total real e o cartão inteiro.
    const holePar = (h: number): number | undefined => refPars?.[h] ?? par[h];
    const semPar = !refPars?.length && !par.length;
    const parTotalReal = typeof p.parTotal === "number" && p.parTotal > 0 ? p.parTotal : null;
    const fullCard = !capped.length || capped.filter((s) => s > 0).length >= nh;
    const toPar = semPar ? (parTotalReal != null && fullCard ? gross - parTotalReal : null) : gross - rdPar;
    // Contas em utils/analysisStats (buraco por jogar ou sem par não conta).
    const dist = semPar ? emptyDist() : distFromRound(capped, capped.map((_, h) => holePar(h) ?? 0));
    const sd = computeRoundSD ? computeRoundSD(p, capped, rs, ref, gross) : null;
    return { scores: capped, gross, toPar, sd, eags: dist.eagles, birds: dist.birdies, pars: dist.pars, bogs: dist.bogeys + dist.dbPlus, holePars: refPars || [] };
  }

  // Jogadores filtrados
  const players = useMemo(
    () => (playerFilter ? tournament.players.filter(playerFilter) : tournament.players),
    [tournament, playerFilter],
  );

  /* ── Grouped rows ── */
  const groupedRows: PRow[] = useMemo(() => {
    return players.map((p) => {
      const rds = Array.from({ length: playedRounds }, (_, ri) => buildRdData(p, ri + 1));
      const validRds = rds.filter((r) => r != null) as RdData[];
      const anyWD = rds.some(
        (r, ri) => r == null && !!p.roundScores?.find((rs) => rs.round === ri + 1),
      );
      const total = validRds.length ? somaDe(validRds, r => r.gross) : null;
      const totalTP = validRds.length && validRds.every((r) => r.toPar != null) ? somaDe(validRds, r => (r.toPar as number)) : null;
      return {
        key: p.scoreId || p.name,
        player: p,
        name: p.name,
        club: p.club || "",
        fed: (p as any).fed || p.fedCode,
        hcp: p.hcpExact ?? null,
        hcpEst: p._hcpEst,
        esc: resolveEscFn ? resolveEscFn(p) : "",
        age: (p as any)._age ?? null,
        dob: (p as any).dob ?? null,
        birthYear: (p as any).birthYear ?? null,
        teeName: p.teeName,
        rds,
        total,
        totalTP,
        isWD: anyWD || !!(p as any)._wd,
        pos: null,
        _rdCount: validRds.length,
        _fullCount: 0,
      };
    });
  }, [players, playedRounds, resolveEscFn]);

  // Volta A DECORRER (`_openRound` — resultados ao vivo, 04/12/2026): um cartão a meio dessa volta
  // não é desistência, é quem ainda está a jogar. O lugar sai do ±par de todos os que o têm (com
  // quem vai a meio ou ainda não saiu para a de hoje), como no leaderboard da fonte — pelo total
  // de pancadas, quem levava 4 buracos ficava em 1.º e os outros todos apareciam como «WD».
  const voltaAberta = tournament._openRound ?? null;

  const rankedGrouped = useMemo(() => {
    const fullCount = Math.max(0, ...groupedRows.map((r) => r._rdCount));
    // Buracos-padrão do campo por ronda = máximo jogado por qualquer jogador nessa
    // ronda. Auto-adapta a flights de 9 buracos e a rondas ainda em curso (se TODOS
    // jogaram parcial, ninguém fica "curto" → sem falsos WD). Uma ronda parcial
    // (WD/DNF a meio, ex: Ryan Kim jogou 9/18 na R3 do JWGC) deflaciona o total e
    // NÃO pode ranquear entre finalistas — senão aparecia indevidamente como vencedor.
    const stdHoles: number[] = [];
    for (let ri = 0; ri < playedRounds; ri++) {
      let mx = 0;
      for (const r of groupedRows) {
        const rd = r.rds[ri];
        if (rd) mx = Math.max(mx, rd.scores.filter((s) => s > 0).length);
      }
      stdHoles[ri] = mx;
    }
    // Volta só com o total (sem cartão buraco a buraco — ex.: R1 do WJGC) não é
    // curta: conta o gross. Curta é o cartão começado e por acabar.
    const hasShortRound = (r: PRow) =>
      r.rds.some((rd, ri) => {
        if (rd == null || ri + 1 === voltaAberta) return false;
        const n = rd.scores.filter((s) => s > 0).length;
        return (n > 0 || !rd.gross) && n < (stdHoles[ri] || 0);
      });
    const pm = new Map<string, number>();
    const aoVivo = voltaAberta != null;
    const valor = (r: PRow): number => (aoVivo ? r.totalTP! : r.total!);
    const complete = groupedRows
      .filter((r) => (aoVivo ? r.totalTP != null : r._rdCount === fullCount) && r.total != null && !r.isWD && !hasShortRound(r))
      .sort((a, b) => valor(a) - valor(b));
    let cnt = 1;
    complete.forEach((r, i) => {
      if (i > 0 && valor(r) !== valor(complete[i - 1])) cnt = i + 1;
      pm.set(r.key, cnt);
    });
    // Quem não terminou (ronda parcial) é marcado WD → vai para o fundo da tabela.
    return groupedRows.map((r) => ({
      ...r,
      isWD: r.isWD || hasShortRound(r),
      pos: pm.get(r.key) ?? null,
      _fullCount: fullCount,
    }));
  }, [groupedRows, playedRounds, voltaAberta]);

  /* ── Flat rows ── */
  const flatRows: FlatRow[] = useMemo(() => {
    const out: FlatRow[] = [];
    for (const p of players) {
      const isWD = !!(p as any)._wd;
      for (let ri = 0; ri < playedRounds; ri++) {
        const rd = buildRdData(p, ri + 1);
        if (rd == null) continue;
        out.push({
          key: `${p.scoreId || p.name}_${ri}`,
          playerKey: p.scoreId || p.name,
          player: p,
          name: p.name,
          club: p.club || "",
          fed: (p as any).fed || p.fedCode,
          hcp: p.hcpExact ?? null,
          hcpEst: p._hcpEst,
          esc: resolveEscFn ? resolveEscFn(p) : "",
          age: (p as any)._age ?? null,
          dob: (p as any).dob ?? null,
          birthYear: (p as any).birthYear ?? null,
          teeName: p.teeName,
          rd,
          ri,
          rdLabel: `R${ri + 1}`,
          isWD,
          pos: null,
        });
      }
    }
    return out;
  }, [players, playedRounds, resolveEscFn]);

  const rankedFlat = useMemo(() => {
    // Ao vivo, pelo ±par (há voltas a meio); sem ±par, fica sem lugar.
    const valor = (r: FlatRow): number | null => (voltaAberta != null ? r.rd.toPar : r.rd.gross);
    const valid = [...flatRows.filter((r) => !r.isWD && valor(r) != null)].sort((a, b) => valor(a)! - valor(b)!);
    const pm = new Map<string, number>();
    let cnt = 1;
    valid.forEach((r, i) => {
      if (i > 0 && valor(r) !== valor(valid[i - 1])) cnt = i + 1;
      pm.set(r.key, cnt);
    });
    return flatRows.map((r) => ({ ...r, pos: pm.get(r.key) ?? null }));
  }, [flatRows, voltaAberta]);

  /* ── Sorting ── */
  // Regex específica para sort por buraco (h0..h17). Não confundir com "hcp",
  // que também começa por "h" — daí o \d+ exige pelo menos um dígito.
  const HOLE_RE = /^h\d+$/;
  const sortedGrouped = useMemo(() => {
    // Vazios (sem volta, buraco por jogar, sem lugar/HCP/idade) sempre no fim,
    // nas duas direcções. `nd` = direcção invertida (birdies/pares: mais primeiro em asc).
    const d: 1 | -1 = sortDir === "asc" ? 1 : -1;
    const nd: 1 | -1 = sortDir === "asc" ? -1 : 1;
    function cmp(a: PRow, b: PRow) {
      if (sortKey === "topar" || sortKey === "gross" || HOLE_RE.test(sortKey)) {
        const bestVal = (row: PRow): number | null => {
          const vals = row.rds
            .filter((rd) => rd != null)
            .map((rd) => {
              if (sortKey === "topar") return rd!.toPar ?? null;
              if (sortKey === "gross") return rd!.gross ?? null;
              const v = rd!.scores?.[parseInt(sortKey.slice(1))];
              return v && v > 0 ? v : null;
            })
            .filter((v): v is number => v != null);
          return vals.length ? Math.min(...vals) : null;
        };
        return compareNullsLast(bestVal(a), bestVal(b), d);
      }
      // Out / In — melhor (menor) volta nas 9 da frente / de trás
      if (sortKey === "out" || sortKey === "in") {
        const f = sortKey === "out" ? frontSum : backSum;
        const best = (row: PRow): number | null => {
          const vals = row.rds.filter((rd): rd is RdData => rd != null).map(f).filter((v) => v > 0);
          return vals.length ? Math.min(...vals) : null;
        };
        return compareNullsLast(best(a), best(b), d);
      }
      // Birdies / Pares / Bogeys — melhor ronda do jogador no torneio
      if (sortKey === "eag" || sortKey === "bird" || sortKey === "par" || sortKey === "bog") {
        const pick = (rd: RdData) => sortKey === "eag" ? rd.eags : sortKey === "bird" ? rd.birds : sortKey === "par" ? rd.pars : rd.bogs;
        const agg = (row: PRow): number | null => {
          const vals = row.rds.filter((rd): rd is RdData => rd != null).map(pick);
          if (!vals.length) return null;
          return sortKey === "bog" ? Math.min(...vals) : Math.max(...vals);
        };
        // bird/par: mais primeiro em asc. bog: menos primeiro em asc.
        return compareNullsLast(agg(a), agg(b), sortKey === "bog" ? d : nd);
      }
      return cmpColunasComuns(a, b, sortKey, d);
    }
    // WD vão sempre ao fundo, mas ENTRE WDs também respeitam o cmp escolhido.
    return [
      ...rankedGrouped.filter((r) => r.total != null && !r.isWD).sort(cmp),
      ...rankedGrouped.filter((r) => r.total == null && !r.isWD).sort(cmp),
      ...rankedGrouped.filter((r) => r.isWD).sort(cmp),
    ];
  }, [rankedGrouped, sortKey, sortDir]);

  const sortedFlat = useMemo(() => {
    const d: 1 | -1 = sortDir === "asc" ? 1 : -1;
    const nd: 1 | -1 = sortDir === "asc" ? -1 : 1;
    function cmp(a: FlatRow, b: FlatRow) {
      if (sortKey === "topar") return compareNullsLast(a.rd.toPar, b.rd.toPar, d);
      if (sortKey === "gross") return compareNullsLast(a.rd.gross, b.rd.gross, d);
      if (HOLE_RE.test(sortKey)) {
        const h = parseInt(sortKey.slice(1));
        const va = a.rd.scores?.[h];
        const vb = b.rd.scores?.[h];
        return compareNullsLast(va && va > 0 ? va : null, vb && vb > 0 ? vb : null, d);
      }
      if (sortKey === "out" || sortKey === "in") {
        const f = sortKey === "out" ? frontSum : backSum;
        return compareNullsLast(f(a.rd) || null, f(b.rd) || null, d); // 0 = sem buracos jogados
      }
      if (sortKey === "eag" || sortKey === "bird" || sortKey === "par" || sortKey === "bog") {
        const pick = (rd: RdData) => sortKey === "eag" ? rd.eags : sortKey === "bird" ? rd.birds : sortKey === "par" ? rd.pars : rd.bogs;
        return compareNullsLast(pick(a.rd), pick(b.rd), sortKey === "bog" ? d : nd);
      }
      return cmpColunasComuns(a, b, sortKey, d);
    }
    return [
      ...rankedFlat.filter((r) => !r.isWD).sort(cmp),
      ...rankedFlat.filter((r) => r.isWD).sort(cmp),
    ];
  }, [rankedFlat, sortKey, sortDir]);

  /* ── Filtering (a mesma regra da barra de filtros partilhada) ── */
  const gDisplayed = useMemo(() => filterRows(sortedGrouped, filter, playersDB), [sortedGrouped, filter, playersDB]);
  const displayed = useMemo(() => filterRows(sortedFlat, filter, playersDB), [sortedFlat, filter, playersDB]);

  return {
    par, si, meters, teeMeters, nh, is9, parF9, parB9, parTot, hasSI, hasMeters, playedRounds, roundRefs,
    gDisplayed, displayed,
    groupMode, setGroupMode, showSC, setShowSC,
    filter, setFilter,
    sortKey, sortDir, toggleSort,
    allGrouped: sortedGrouped,
  };
}
