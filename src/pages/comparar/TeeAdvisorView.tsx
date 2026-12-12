/**
 * TeeAdvisorView.tsx — Tab "Vantagem de Tee" da página /comparar
 *
 * Comparador aprofundado de tees de um campo para um júnior:
 *   1. Pancadas de perdão — playing handicap WHS por tee
 *      (PH = HI × Slope/113 + CR − Par). Tee mais longo costuma ter CR
 *      mais alto → mais pancadas recebidas → mais perdão.
 *   2. Distância habitual — percentil 70 dos metros das últimas voltas 18B
 *      do Manuel (a que joga mais vezes). Quanto mais perto, mais "em casa".
 *      Não é o máximo: as voltas de torneio dos últimos 12 meses à distância
 *      de um tee (voltasLongas) mostram que essa distância já não é nova.
 *   3. Perfil dos buracos — buracos alcançáveis em regulação dado o
 *      alcance de drive/2ª pancada do júnior. Lista os buracos que
 *      mudam de alcançável↔inalcançável entre tees.
 *   4. Histórico real — voltas do Manuel nesse campo/tee (média vs par).
 *
 * Conclusão final: veredicto ponderado com a contribuição de cada
 * critério visível e explicada. Quando o campo tem o tee das PROVAS dele
 * (marcas da página Provas pelo escalão na data da prova; sem provas, a regra
 * geral da FPG), a conclusão é a preparação para esse tee, seja qual for o par
 * do confronto: onde ele está entre os adversários dessas provas que jogaram
 * AQUI (`data/provas/quemJogaAqui.ts`). Nada de frases que repitam a tabela nem
 * de voltas de outros campos (10/12/2026).
 *
 * Estilos via classes existentes (.card, .dtable, .select, .input,
 * .muted) e tokens (sem hex hardcoded). Tabela ordenável (useSort +
 * SortableHdr) — regra absoluta do projecto.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { Course, Tee } from "../../data/types";
import { useCamposOrdenados } from "./useCamposOrdenados";
import { loadPlayerData, type PlayerPageData } from "../../data/playerDataLoader";
import { getParTotal } from "../../ui/CourseHeroCard";
import { useSort, compareValuesNullsLast } from "../../hooks/useSort";
import SortableHdr from "../../ui/SortableHdr";
import EmptyState from "../../ui/EmptyState";
import { Toolbar, ToolbarTitle, ToolbarMeta, ToolbarSep } from "../../ui/Toolbar";
import { norm, fmtToPar, fmtSign, fmtHcp, todayIso, escalaoAtDate, fmtDateSpan, yearOfDate, listaComE } from "../../utils/format";
import { median } from "../../utils/mathUtils";
import { calcCourseHcp } from "../../utils/whsCalc";
import { getTeeHex } from "../../utils/teeColors";
import SharedTeePill from "../../ui/TeePill";
import HoleDiffTable from "../../ui/HoleDiffTable";
import { reachBudget, buildReach, type HoleReach } from "../../utils/reach";
import { MANUEL_FED, MANUEL_BIRTH_YEAR } from "../../constants/manuel";
import { teeNameFor } from "../../utils/teeRegulation";
import { useJson } from "../../hooks/useJson";
import { ondePerdem, teeNoCampo, type CourseHoleField, type OndePerdem } from "../../data/buracosDoCampo";
import {
  ANO_PROVAS, ESC_NOME, anoDasProximasProvas, anosDoEscalao, escalaoNaData, marcasDoRapazNoCampo, semCircuitosDeFora,
  type AnosDoEscalao, type EscId, type Prova, type ProvasData,
} from "../../data/provas/provasModel";
import { resolvePlayedMeters, resolvePlayedTee, courseMatchKey } from "../../utils/playedDistance";
import ExtLink from "../../ui/ExternalLink";
import SexSelect from "../../ui/SexSelect";
import Select from "../../ui/Select";
import NumberInput from "../../ui/NumberInput";
import SectionTitle from "../../ui/SectionTitle";
import { Tint } from "../../ui/DataStyle";
import { CLUB_SCALE, secondShotClub } from "../../utils/clubScale";
import { isNoCardGross } from "../../data/intlCommon";
import { addMonthsIso } from "../../utils/dias";
import { useCoursePlayerMeta } from "../../hooks/useCoursePlayerMeta";
import { adversariosNoTee, type AdversarioNoTee } from "../../data/provas/quemJogaAqui";


/** Coerção segura para número — alguns campos do JSON vêm como string (ex: sd "14"). */
const toNum = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
};

/* ═══════════════════ Escala de distâncias do saco ═══════════════════ */
// A escala vive em utils/clubScale (também escolhe o taco de saída do Alcance).

type ClubSortKey = "club" | "pct" | "dist";

/**
 * Tabela de distâncias estimadas do saco para um dado drive. Reage em tempo
 * real ao input "Drive (m)" do topo da página (recebe `driveM` por prop).
 * Ordenável por cabeçalho — regra absoluta do projecto.
 */
function ClubDistanceTable({ driveM }: { driveM: number }) {
  const { sortKey, sortDir, toggleSort } = useSort<ClubSortKey>("pct", "desc", { club: "asc" });
  const rows = useMemo(
    () => CLUB_SCALE.map(c => ({ ...c, dist: Math.round((driveM * c.pct) / 100) })),
    [driveM]
  );
  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      if (sortKey === "club") return a.club.localeCompare(b.club, "pt") * dir;
      const av = sortKey === "pct" ? a.pct : a.dist;
      const bv = sortKey === "pct" ? b.pct : b.dist;
      return (av - bv) * dir;
    });
  }, [rows, sortKey, sortDir]);

  return (
    <div className="u-ox-auto u-pb-6px">
      <table className="dtable u-minw-320px">
        <thead>
          <tr>
            <SortableHdr k="club" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>Taco</SortableHdr>
            <SortableHdr k="pct" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Percentagem constante do drive">% drive</SortableHdr>
            <SortableHdr k="dist" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Distância estimada para o drive configurado no topo">Dist (m)</SortableHdr>
          </tr>
        </thead>
        <tbody>
          {sorted.map(c => (
            <tr key={c.abbr} className={c.abbr === "D" ? "u-fw-800" : undefined}>
              <td>{c.club} <span className="muted u-fs-fs-11">({c.abbr})</span></td>
              <td className="r mono">{c.pct}%</td>
              <td className="r mono u-fw-700">{c.dist}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ═══════════════════ Modelos de cálculo ═══════════════════ */


interface ReachInfo { hole: number; par: number; dist: number; budget: number; reachable: boolean }
interface ReachOutcome { reach: number[]; total: number; detail: ReachInfo[] }

/** Buracos alcançáveis em regulação dado alcance de drive + 2ª pancada. */
function reachableHoles(tee: Tee, driveM: number, secondM: number): ReachOutcome {
  const reach: number[] = [];
  const detail: ReachInfo[] = [];
  let total = 0;
  for (const h of tee.holes) {
    if (h.par == null || h.distance == null || h.par < 3) continue;
    total++;
    const budget = reachBudget(h.par, driveM, secondM);
    const reachable = h.distance <= budget;
    if (reachable) reach.push(h.hole);
    detail.push({ hole: h.hole, par: h.par, dist: h.distance, budget, reachable });
  }
  return { reach, total, detail };
}

/** Um cartão completo (18 buracos) do Manuel neste campo e tee. */
interface CartaoAqui { gross: number; g: number[]; p: number[] }

interface TeeHist {
  n: number; typVsPar: number | null; best: number | null;
  /** Cartões buraco a buraco das voltas dos últimos 12 meses (o mesmo último ano das outras contas), mais
   *  recente primeiro — só os completos. */
  cartoes: CartaoAqui[];
  /** Forma recente: nº de voltas consideradas e resultado típico (mediana) vs par das últimas (máx. 4). */
  recentN: number; recentTypVsPar: number | null;
}

/** Chave de tee robusta: ignora o prefixo "USKids" e a pontuação, para que
 *  "Boys 11" (etiqueta da volta) case com "USKids Boys 11" (tee do master). */
function teeKey(s: string): string {
  return norm(s).replace(/\buskids\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Histórico real do Manuel num campo+tee (voltas 18B com par conhecido).
 *  Devolve agregado (todas as voltas) e forma recente (últimas até 4, por data).
 *  A correspondência campo↔volta usa a mesma normalização robusta das distâncias
 *  (courseMatchKey + resolvePlayedTee, com o override curado MANUEL_AWAY_TEE), para
 *  não perder voltas por travessão vs hífen ou "Boys 11" vs "USKids Boys 11". */
function teeHistory(
  data: PlayerPageData | null, courseName: string, tee: Tee,
  simCourses: Course[], fedId: string,
): TeeHist {
  const empty: TeeHist = { n: 0, typVsPar: null, best: null, recentN: 0, recentTypVsPar: null, cartoes: [] };
  if (!data) return empty;
  // Sem ordem de palavras: a volta «Santo da Serra - Desertas+Machico» é o campo
  // «Santo da Serra - Machico-Desertas» (com o courseKeyName não casava — 10/12/2026).
  const ck = courseMatchKey(courseName);
  const tk = teeKey(tee.teeName);
  const rs: { vsPar: number; gross: number; d: number; id: string }[] = [];
  for (const c of data.DATA) {
    if (courseMatchKey(c.course) !== ck) continue;
    for (const r of c.rounds) {
      if (r.holeCount !== 18) continue;
      // Gross ≥ 900 (998/999) é «sem cartão» — o Camp. CGSS de Pares das Amarelas dava «+473 vs par».
      if (r.gross == null || r.par == null || r.gross <= 0 || isNoCardGross(r.gross)) continue;
      // Esta volta foi jogada no tee em análise? Tenta a chave de tee (ignora
      // "USKids"); só se falhar recorre a resolvePlayedTee (override/cor curados).
      const sameTee = teeKey(r.tee) === tk
        || resolvePlayedTee(c.course, r.tee, simCourses, fedId)?.teeId === tee.teeId;
      if (!sameTee) continue;
      rs.push({ vsPar: r.gross - r.par, gross: r.gross, d: r.dateSort, id: r.scoreId });
    }
  }
  if (rs.length === 0) return empty;
  rs.sort((a, b) => b.d - a.d); // mais recente primeiro
  const n = rs.length;
  // Mediana (não média): uma volta catastrófica não distorce o resultado típico.
  const typVsPar = median(rs.map(x => x.vsPar));
  const best = Math.min(...rs.map(x => x.gross));
  const recentN = Math.min(4, n);
  const recentTypVsPar = median(rs.slice(0, recentN).map(x => x.vsPar));
  const cartoes: CartaoAqui[] = [];
  const desde = Date.now() - 365 * 24 * 60 * 60 * 1000;
  for (const x of rs) {
    if (x.d < desde) continue;
    const h = data.HOLES[x.id];
    if (!h || h.g.length !== 18 || h.p.length !== 18) continue;
    const g = h.g.filter((v): v is number => v != null && v > 0);
    const pp = h.p.filter((v): v is number => v != null && v > 0);
    if (g.length === 18 && pp.length === 18) cartoes.push({ gross: x.gross, g, p: pp });
  }
  return { n, typVsPar, best, recentN, recentTypVsPar, cartoes };
}

type CourseRounds = PlayerPageData["DATA"][number];

/** Metros de uma volta de 18 buracos: os do registo quando válidos; senão, os do tee real do campo
 *  (`resolvePlayedMeters`, o mesmo da JogadoresPage, com o override curado `MANUEL_AWAY_TEE`) — os
 *  torneios internacionais vêm sem jardas (Marco Simone, Villa Padierna, Glen, La Forêt…). */
function metrosDaVolta(c: CourseRounds, r: CourseRounds["rounds"][number], simCourses: Course[]): number | null {
  const m = (r.meters != null && r.meters > 3000)
    ? r.meters
    : resolvePlayedMeters(c.course, r.tee, r.holeCount, simCourses, MANUEL_FED);
  return m != null && m > 3000 ? m : null;
}

/** Voltas de torneio dos últimos 12 meses a `minM` metros ou mais — a prova de que uma distância já
 *  não é nova, mesmo quando a distância habitual (o P70) fica abaixo (Mariana, 10/12/2026: «e ele já
 *  jogou torneios das brancas inclusive»). Entra na DECISÃO; no texto só o número de voltas, nunca o
 *  campo nem o torneio — «nem tem nada a ver com este campo». */
interface VoltasLongas { minM: number; n: number }
function voltasLongas(data: PlayerPageData | null, simCourses: Course[], minM: number): VoltasLongas {
  const out: VoltasLongas = { minM, n: 0 };
  if (!data) return out;
  const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
  for (const c of data.DATA) for (const r of c.rounds) {
    if (r.holeCount !== 18 || r.dateSort < cutoff || isNoCardGross(r.gross)) continue;
    const m = metrosDaVolta(c, r, simCourses);
    if (m != null && m >= minM) out.n++;
  }
  return out;
}
/** O limiar das voltas longas para um tee: a distância dele menos 150 m (a mesma folga da distância
 *  habitual), arredondada aos 50 m de baixo. */
const limiarLongas = (dist: number) => Math.floor((dist - 150) / 50) * 50;

/** O tee das provas do Manuel num campo: o nome da marca, o escalão, o ano e as provas de onde veio
 *  (vazio = a regra geral da FPG para o escalão; `provavel` = marcas ainda não confirmadas pelos Termos). */
interface TeeDasProvas { nome: string; esc: string; escId: EscId; ano: number; provas: Prova[] }
/** A marca da prova ainda é a provável (a fonte das marcas diz «Prováveis…» até saírem os Termos). */
const marcaProvavel = (p: Prova) => /prov[aá]ve/i.test(p.marcasFonteCurta ?? "");

/** Distância habitual = percentil 70 dos metros das últimas `cap` voltas 18B.
 *  O P70 inclina para o lado mais longo: representa a distância que o Manuel já
 *  joga com à-vontade em competição (Glen, Villa Padierna, Porto Santo…), sem
 *  ser puxada para baixo pelas voltas curtas de treino em casa — ao contrário
 *  da mediana, que caía no aglomerado dos tees curtos.
 *  A distância de cada volta vem do registo (`r.meters`) quando válido; quando
 *  vem vazio — típico dos torneios internacionais que a FPG regista sem jardas
 *  (Marco Simone, Villa Padierna, Glen, La Forêt…) — liga-se ao tee real do
 *  campo via `resolvePlayedMeters` (o MESMO que a JogadoresPage usa, incluindo
 *  o override curado `MANUEL_AWAY_TEE`). Assim as voltas longas internacionais
 *  deixam de ser excluídas em silêncio. */
function habitualDistance(
  data: PlayerPageData | null,
  simCourses: Course[],
  cap = 20,
): { value: number | null; n: number } {
  if (!data) return { value: null, n: 0 };
  const rounds: { m: number; d: number }[] = [];
  for (const c of data.DATA) for (const r of c.rounds) {
    if (r.holeCount !== 18) continue;
    const m = metrosDaVolta(c, r, simCourses);
    if (m != null) rounds.push({ m, d: r.dateSort });
  }
  if (rounds.length === 0) return { value: null, n: 0 };
  rounds.sort((a, b) => b.d - a.d);
  const recent = rounds.slice(0, cap).map(r => r.m).sort((a, b) => a - b);
  // Percentil 70 por nearest-rank sobre as voltas mais recentes (ascendentes).
  const idx = Math.min(recent.length - 1, Math.max(0, Math.ceil(0.7 * recent.length) - 1));
  return { value: recent[idx], n: recent.length };
}

interface LongPerf {
  thresholdM: number; index: number;
  nLong: number; nShort: number;
  /** Voltas com score differential ≤ índice (jogadas ao nível do índice ou melhor). */
  nLongGood: number; nShortGood: number;
  /** Melhor (menor) score differential em campos longos, com campo e metros. */
  bestLong: { sd: number; course: string; meters: number } | null;
  /** Melhor (menor) score differential em campos CURTOS — para saber se o melhor
   *  golfe do período foi mesmo num campo longo. */
  bestShortSd: number | null;
}

/** Desempenho do jogador em campos LONGOS vs curtos (últimos 12 meses), medido
 *  por score differential. NÃO usa a média: o índice WHS é a média das 8 MELHORES
 *  de 20 voltas (o potencial num bom dia), e um jogador só joga ao índice ~1 em
 *  cada 5 voltas — por isso a média de differential fica sempre acima do índice e
 *  seria enganadora. Em vez disso conta as voltas jogadas AO NÍVEL DO ÍNDICE ou
 *  melhor (as que formam o handicap) e guarda o melhor differential. Usa o mesmo
 *  fallback de metros que a distância habitual, para incluir os torneios intl. */
function longTeePerformance(
  data: PlayerPageData | null, simCourses: Course[], thresholdM: number, index: number,
): LongPerf {
  const empty: LongPerf = { thresholdM, index, nLong: 0, nShort: 0, nLongGood: 0, nShortGood: 0, bestLong: null, bestShortSd: null };
  if (!data) return empty;
  // Só os últimos 12 meses: um júnior cresce depressa — o que era capaz há mais
  // de um ano não representa o jogo de hoje.
  const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
  let longN = 0, shortN = 0, nLongGood = 0, nShortGood = 0;
  let bestLong: { sd: number; course: string; meters: number } | null = null;
  let bestShortSd: number | null = null;
  for (const c of data.DATA) for (const r of c.rounds) {
    if (r.holeCount !== 18 || r.dateSort < cutoff) continue;
    const sd = toNum(r.sd);
    if (sd == null) continue;
    const m = metrosDaVolta(c, r, simCourses);
    if (m == null) continue;
    const good = sd <= index;
    if (m >= thresholdM) {
      longN++; if (good) nLongGood++;
      if (bestLong == null || sd < bestLong.sd) bestLong = { sd, course: c.course, meters: m };
    } else {
      shortN++; if (good) nShortGood++;
      if (bestShortSd == null || sd < bestShortSd) bestShortSd = sd;
    }
  }
  return { thresholdM, index, nLong: longN, nShort: shortN, nLongGood, nShortGood, bestLong, bestShortSd };
}

/* ═══════════════════ Métricas por tee ═══════════════════ */

interface TeeMetrics {
  tee: Tee;
  dist: number | null;
  par: number;
  cr: number | null;
  slope: number | null;
  /** Pancadas recebidas (playing hcp arredondado) */
  ph: number | null;
  phRaw: number | null;
  /** Gross que joga ao handicap (SD = HI) */
  grossAlvo: number | null;
  deltaHab: number | null;
  gir: ReachOutcome;
  hist: TeeHist;
}

function buildMetrics(
  tee: Tee, hi: number, driveM: number, secondM: number,
  habitual: number | null, data: PlayerPageData | null, courseName: string,
  simCourses: Course[], fedId: string,
): TeeMetrics {
  const par = getParTotal(tee);
  const cr = tee.ratings?.holes18?.courseRating ?? null;
  const slope = tee.ratings?.holes18?.slopeRating ?? null;
  const dist = tee.distances?.total ?? null;
  const phRaw = cr != null && slope != null && par > 0 ? calcCourseHcp(hi, slope, cr, par) : null;
  const ph = phRaw != null ? Math.round(phRaw) : null;
  return {
    tee, dist, par, cr, slope, ph, phRaw,
    grossAlvo: ph != null ? par + ph : null,
    deltaHab: dist != null && habitual != null ? dist - habitual : null,
    gir: reachableHoles(tee, driveM, secondM),
    hist: teeHistory(data, courseName, tee, simCourses, fedId),
  };
}

/* ═══════════════════ Veredicto A vs B ═══════════════════ */

interface Conclusion {
  icon: string;
  title: string;
  text: React.ReactNode;
  /** >0 favorece A, <0 favorece B, 0 neutro */
  pts: number;
  available: boolean;
  /** Conclusão informativa (alerta) — não entra na pontuação do veredicto */
  informational?: boolean;
  /** Tom visual do cartão */
  tone?: "warn";
  /** Rótulo curto para o resumo do veredicto */
  short?: string;
}

interface ConclusionCtx {
  /** Voltas de torneio (12 meses) à distância de um tee, menos 150 m. */
  longas: (m: TeeMetrics) => VoltasLongas;
  /** O tee das provas, quando é um dos dois (a distância deixa de ser escolha). */
  daProva: TeeMetrics | null;
  driveM: number;
  secondM: number;
}


const PARES = [3, 4, 5] as const;

/** O taco para `m` metros do chão (sem driver); menos de 50 m é um chip. */
function tacoPara(m: number, driveM: number): string {
  if (m < 50) return "chip";
  return secondShotClub(m, driveM)?.abbr ?? "—";
}

/** O que muda no jogo de um tee para o outro, por tipo de buraco, em linguagem de golfe e com as
 *  distâncias DE AGORA (o drive e a 2.ª configurados lá em cima): com que tacos sai nos par 3, a que
 *  distância fica a pancada para o green nos par 4, quanto falta depois de 2 pancadas nos par 5, e os
 *  buracos que deixam de chegar ao green em regulação. Sem pancadas previstas: os cartões de há meses
 *  são de quando ele batia mais curto (Mariana, 10/12/2026: «o jogo dele vai evoluindo, bem como as
 *  distâncias»; antes, «achas que isto diz alguma coisa??» a uma versão só de números). */
function OndeSePerde({ longer, shorter, driveM, secondM }: { longer: TeeMetrics; shorter: TeeMetrics; driveM: number; secondM: number }) {
  const TL = <TeeNameSpan tee={longer.tee} />, TS = <TeeNameSpan tee={shorter.tee} />;
  const rL = buildReach(longer.tee, driveM, secondM), rS = buildReach(shorter.tee, driveM, secondM);
  const doPar = (r: HoleReach[], p: number) => r.filter(h => h.par === p && h.dist != null);
  const pares = PARES.filter(p => doPar(rL, p).length > 0 && doPar(rS, p).length > 0);
  // Os buracos desse par que, do tee longo, ficam fora de alcance em regulação («das X» só quando a
  // frase ainda não nomeou o tee longo no fim).
  const longe = (p: number, dizTee: boolean) => {
    const fora = longer.gir.detail.filter(d => d.par === p && !d.reachable);
    if (fora.length === 0) return null;
    const lista = listaComE(fora.map(d => `${d.hole} (${d.dist} m)`));
    const um = fora.length === 1;
    return <>; {dizTee ? <>das {TL}, </> : null}{um ? "fica" : "ficam"} fora de alcance em regulação {um ? "o" : "os"} {lista}</>;
  };
  const linha = (p: number) => {
    const cab = <><b>Par {p}</b> — </>;
    if (p === 3) {
      const tacos = (r: HoleReach[]) => listaComE([...new Set(doPar(r, 3).sort((x, y) => (y.dist ?? 0) - (x.dist ?? 0)).map(h => h.first?.abbr ?? "—"))]);
      const metros = (r: HoleReach[]) => { const ds = doPar(r, 3).map(h => h.dist!); return `${Math.min(...ds)}–${Math.max(...ds)} m`; };
      return <>{cab}das {TS} sais de {tacos(rS)} ({metros(rS)}); das {TL}, de {tacos(rL)} ({metros(rL)}){longe(3, false)}.</>;
    }
    if (p === 4) {
      // A pancada para o green: o que falta depois da 1.ª.
      const aprox = (r: HoleReach[]) => Math.round(median(doPar(r, 4).map(h => h.afterDrive?.m ?? 0)) ?? 0);
      const aS = aprox(rS), aL = aprox(rL);
      return <>{cab}a pancada para o green passa de ~{aS} m ({tacoPara(aS, driveM)}) para ~{aL} m ({tacoPara(aL, driveM)}){longe(4, true)}.</>;
    }
    // Par 5: o que falta depois de 2 pancadas.
    const falta = (r: HoleReach[]) => Math.round(median(doPar(r, p).map(h => h.after2?.m ?? 0)) ?? 0);
    const fS = falta(rS), fL = falta(rL);
    const onde = (m: number) => m <= 0 ? "chegas ao green em 2" : <>ficas a ~{m} m do green ({tacoPara(m, driveM)})</>;
    return <>{cab}depois de 2 pancadas, das {TS} {onde(fS)}; das {TL}, {onde(fL)}{longe(5, false)}.</>;
  };
  return <>{pares.map(p => <div key={p}>{linha(p)}</div>)}</>;
}

/** Os cartões dele neste campo e tee (último ano): os resultados e os buracos onde fez bogey ou pior em
 *  todas as voltas, com os metros (um bogey num par 3 de 93 m não é distância). Só factos: comparar com
 *  «a tua média em buracos destes» misturava meses de distâncias diferentes. */
function CartoesAqui({ m }: { m: TeeMetrics }) {
  const cs = m.hist.cartoes;
  const n = cs.length;
  const maus = n >= 2 ? cs[0].g.map((_, i) => i).filter(i => cs.every(c => c.g[i] > c.p[i])).map(i => i + 1) : [];
  const metros = (h: number) => m.tee.holes.find(x => x.hole === h)?.distance;
  return (
    <>
      Das <TeeNameSpan tee={m.tee} /> fizeste <b>{listaComE(cs.map(c => c.gross))}</b> no último ano.
      {maus.length > 0 && <>{" "}Bogey ou pior {n === 2 ? "nas duas voltas" : `nas ${n} voltas`}: {listaComE(maus.map(h => metros(h) != null ? `${h} (${metros(h)} m)` : String(h)))}.</>}
    </>
  );
}

/** A troca de tee numa frase: o perdão contra os buracos que ficam fora de alcance em regulação com as
 *  distâncias de agora — o mesmo saldo do cartão ⚖️. */
function Troca({ perdao, alerts, saldo }: { perdao: number; alerts: number; saldo: number }) {
  return <>+{perdao} de perdão para {alerts} buraco{alerts === 1 ? "" : "s"} fora de alcance em regulação (saldo <b>{fmtSign(saldo)}</b>)</>;
}

function buildConclusions(a: TeeMetrics, b: TeeMetrics, ctx: ConclusionCtx): Conclusion[] {
  const cs: Conclusion[] = [];
  const A = <TeeNameSpan tee={a.tee} />;
  const B = <TeeNameSpan tee={b.tee} />;

  // 1 — Saldo do tee longo: pancadas de perdão GANHAS vs buracos que deixa fora de alcance em regulação
  // com as distâncias DE AGORA (drive e 2.ª configurados). Sem previsões de pancadas tiradas de voltas
  // antigas — «o jogo dele vai evoluindo, bem como as distâncias» (Mariana, 10/12/2026): a média dos
  // cartões de há meses deu «79 das Vermelhas» a quem fez 75 e 75 aqui.
  const longer = (a.dist ?? 0) >= (b.dist ?? 0) ? a : b;
  const L = <TeeNameSpan tee={longer.tee} />;
  if (a.ph != null && b.ph != null) {
    const shorter = longer === a ? b : a;
    const perdao = (longer.ph ?? 0) - (shorter.ph ?? 0);
    const haveGir = longer.gir.total > 0;
    const fora = haveGir ? longer.gir.detail.filter(d => !d.reachable) : [];
    const saldo = perdao - fora.length;
    const veredicto = saldo >= 2 ? "o handicap paga a distância, com folga"
      : saldo >= 1 ? "o handicap paga a distância, à justa"
      : saldo > -1 ? "fica ela por ela"
      : saldo > -2 ? "o handicap quase paga a distância"
      : "a distância custa mais do que o handicap dá";
    // Banda morta: ±1 de saldo = empate (uma pancada de margem não é vantagem — se o dia corre mal
    // não há folga). Só ≥2 («com folga») favorece mesmo o tee longo; ≤−2 favorece o curto.
    const ptsLonger = Math.abs(saldo) <= 1 ? 0 : Math.max(-3, Math.min(3, saldo > 0 ? saldo - 1 : saldo + 1));
    cs.push({
      icon: "⚖️", title: "Saldo: o que o handicap dá vs o que a distância tira", short: "Saldo",
      text: <>
        Das {L} o handicap dá-te <b>{perdao} pancada{Math.abs(perdao) === 1 ? "" : "s"} a mais</b>.{" "}
        {haveGir
          ? <>
              Com o drive de {ctx.driveM} m e a 2.ª de {ctx.secondM} m,{" "}
              {fora.length === 0 ? "chegas a todos os greens em regulação"
                : fora.length <= 3 ? <>{fora.length === 1 ? "só o" : "os"} {listaComE(fora.map(d => `${d.hole} (${d.dist} m)`))} {fora.length === 1 ? "fica" : "ficam"} fora de alcance em regulação</>
                : <>{fora.length} buracos ficam fora de alcance em regulação</>}
              : <b>{veredicto}</b>.
              <div className="muted">As distâncias são as de cima: quando bateres mais, muda-as e a conta acompanha.</div>
            </>
          : <>Sem metros por buraco para ver o que a distância tira.</>}
      </>,
      pts: haveGir ? (longer === a ? ptsLonger : -ptsLonger) : 0,
      available: true,
      informational: !haveGir,
    });
  } else {
    cs.push({ icon: "⚖️", title: "Saldo: o que o handicap dá vs o que a distância tira", short: "Saldo", text: "Sem CR/Slope num dos tees — impossível calcular o perdão.", pts: 0, available: false });
  }

  // 2 — Ajuste à distância habitual (o P70 das últimas voltas: a que ele joga
  // mais vezes). O ideal é jogar PERTO dela: muito acima estica o jogo longo;
  // muito ABAIXO tira o desafio e trava o desenvolvimento — um júnior não cresce a
  // recuar de tee. Por isso penaliza os dois lados, não só o excesso. Mas o
  // habitual não é o máximo: se ele já jogou torneios à distância do tee longo
  // (as Brancas do Faldo Junior Tour, 10/12/2026), esticar não é território novo
  // e não penaliza. Quando um dos dois é o tee das provas, a distância não é
  // escolha e o cartão sai (os metros e o Δ hab. já estão na tabela — Mariana, 10/12/2026: «estas
  // frases estão TODAS PARVAS… sem acrescentar nada de útil nem de novo»).
  if (ctx.daProva) {
    // nada: a distância das provas não se escolhe
  } else if (a.deltaHab != null && b.deltaHab != null) {
    const fitA = Math.abs(a.deltaHab), fitB = Math.abs(b.deltaHab);
    const diff = fitB - fitA; // positivo → A ajusta-se melhor (mais perto do habitual)
    const best = fitA <= fitB ? a : b;
    const other = best === a ? b : a;
    const acima = other.deltaHab! > 200;
    const jaJogado = acima ? ctx.longas(other) : null;
    const naoENova = jaJogado != null && jaJogado.n >= 2;
    const meaningful = Math.abs(diff) >= 150 && !naoENova;
    const desc = (m: TeeMetrics) => {
      const g = Math.round(m.deltaHab!);
      if (g > 200) return `${g} m acima da distância habitual`;
      if (g < -200) return `${Math.abs(g)} m abaixo da distância habitual`;
      return `à distância habitual (${fmtSign(g)} m)`;
    };
    cs.push({
      icon: "📏", title: "Ajuste à distância habitual", short: "Distância",
      text: (
        <>
          {A}: {desc(a)} · {B}: {desc(b)}.{" "}
          {Math.abs(diff) < 150
            ? "Ambos perto da distância a que joga mais vezes — sem diferença relevante."
            : !acima
              ? <><TeeNameSpan tee={best.tee} /> está à distância a que joga mais vezes; <TeeNameSpan tee={other.tee} /> fica {Math.abs(Math.round(other.deltaHab!))} m abaixo disso — oferece menos desafio.</>
              : naoENova
                ? <>Já jogou {jaJogado!.n} voltas de torneio a {jaJogado!.minM} m ou mais nos últimos 12 meses — a distância das <TeeNameSpan tee={other.tee} /> não é nova.</>
                : <>Nos últimos 12 meses não jogou torneios à distância das <TeeNameSpan tee={other.tee} />.</>}
        </>
      ),
      pts: meaningful ? Math.sign(diff) * Math.min(2, Math.abs(diff) / 400) : 0,
      available: true,
      informational: !meaningful,
    });
  } else {
    cs.push({ icon: "📏", title: "Ajuste à distância habitual", short: "Distância", text: "Sem distância do tee ou sem histórico para estimar a distância habitual.", pts: 0, available: false });
  }

  // 3 — O que muda no jogo (informativo: o saldo já conta os buracos fora de alcance).
  if (a.gir.total > 0 && b.gir.total > 0) {
    const shorter = longer === a ? b : a;
    cs.push({
      icon: "📍", title: "O que muda no jogo", short: "Buracos",
      text: <OndeSePerde longer={longer} shorter={shorter} driveM={ctx.driveM} secondM={ctx.secondM} />,
      pts: 0, available: true, informational: true,
    });
  } else {
    cs.push({ icon: "📍", title: "O que muda no jogo", text: "Sem distâncias por buraco num dos tees.", pts: 0, available: false, informational: true });
  }

  // 4 — Histórico real (por tee). Mostra o que existe MESMO que só haja um tee
  // jogado — é normal jogar sempre o mesmo tee, e é precisamente essa transição
  // que se está a analisar. Só pontua quando há ≥2 voltas em AMBOS (comparável).
  if (a.hist.n === 0 && b.hist.n === 0) {
    cs.push({ icon: "📊", title: "Os teus cartões neste campo", short: "Histórico", text: "Sem voltas registadas neste campo.", pts: 0, available: false });
  } else {
    // Usa o típico RECENTE (mesma janela que a recomendação) para serem coerentes;
    // mostra o total de voltas entre parênteses.
    const desc = (m: TeeMetrics) => {
      if (m.hist.n === 0) return <><TeeNameSpan tee={m.tee} />: ainda sem voltas aqui</>;
      const v = m.hist.recentTypVsPar ?? m.hist.typVsPar;
      if (m.hist.n >= 2 && v != null)
        return <><TeeNameSpan tee={m.tee} />: típico {fmtToPar(Math.round(v))} vs par (últimas {m.hist.recentN}{m.hist.n > m.hist.recentN ? <> de {m.hist.n}</> : null} voltas)</>;
      return <><TeeNameSpan tee={m.tee} />: {m.hist.n} volta{m.hist.n === 1 ? "" : "s"}{v != null ? <> ({fmtToPar(Math.round(v))} vs par)</> : null}</>;
    };
    const comparable = a.hist.n >= 2 && b.hist.n >= 2 && a.hist.recentTypVsPar != null && b.hist.recentTypVsPar != null;
    const diff = comparable ? (b.hist.recentTypVsPar! - a.hist.recentTypVsPar!) : 0;
    // Com cartões buraco a buraco: os resultados e os buracos que lhe correram mal em todas as voltas.
    const linha = (m: TeeMetrics) => m.hist.cartoes.length > 0
      ? <div><CartoesAqui m={m} /></div>
      : <div>{desc(m)}.</div>;
    cs.push({
      icon: "📊", title: "Os teus cartões neste campo", short: "Histórico",
      text: (
        <>
          {linha(a)}
          {linha(b)}
          {comparable && <div>{Math.abs(diff) < 1 ? "Rendimento equivalente." : <>Melhor de <TeeNameSpan tee={(diff > 0 ? a : b).tee} />.</>}</div>}
        </>
      ),
      pts: comparable ? Math.max(-3, Math.min(3, diff)) : 0,
      available: true,
      informational: !comparable,
    });
  }

  return cs;
}

/* ═══════════════════ UI helpers ═══════════════════ */

/** Pill de tee — usa o componente partilhado (.p .p-tee), passando o hex já
 *  resolvido com a dica scorecardMeta.teeColor (que o partilhado não conhece). */
function TeePill({ tee }: { tee: Tee }) {
  return <SharedTeePill name={tee.teeName} hex={getTeeHex(tee.teeName, tee.scorecardMeta?.teeColor)} />;
}

/** Tee referido no corpo do texto: pill partilhada num tamanho compacto (0.92em),
 *  para encaixar no fluxo das frases sem quebrar a linha. */
function TeeNameSpan({ tee }: { tee: Tee | string }) {
  const name = typeof tee === "string" ? tee : tee.teeName;
  const hex = typeof tee === "string" ? getTeeHex(tee) : getTeeHex(tee.teeName, tee.scorecardMeta?.teeColor);
  return (
    <span className="u-fs-0_92em u-ws-nowrap">
      <SharedTeePill name={name} hex={hex} />
    </span>
  );
}

interface Adversarios extends AnosDoEscalao {
  /** Os anos do mesmo escalão no ano anterior ([2.º ano, 1.º ano]). */
  anterior: number[];
  lista: AdversarioNoTee[];
  /** Os do ano anterior que já mudaram de escalão: as voltas aqui no seu 1.º ano do escalão. */
  primeiroAno: { nasc: number; ano: number; lista: AdversarioNoTee[] }[];
}


/** A conclusão quando o campo tem o tee das provas: quais são as provas e quem jogou aqui DESSE tee
 *  no último ano — os adversários dele nas provas (o escalão dele em {ano}, e os que sobem) e, como
 *  referência, os do mesmo escalão no ano anterior. Só voltas reais desse tee (Mariana, 10/12/2026:
 *  «estes miúdos que mencionas vão subir de escalão?», «o ano passado ele jogou das vermelhas, podes
 *  fazer uma coisa COM SENTIDO E ÚTIL?»). Onde se ganham e perdem pancadas está nos cartões ⚖️ 📍 📊. */
/** Para falar de um grupo, pelo menos 3 jogadores e 5 voltas com cartão completo. */
const MIN_JOG_BURACOS = 3;
const MIN_VOLTAS_BURACOS = 5;

interface BuracosDoEscalao { primeiro: OndePerdem | null; segundo: OndePerdem | null }

/** Onde os do escalão dele perdem pancadas aqui, buraco a buraco: os 3 que mais custam e os 3 que menos,
 *  no 1.º ano (a fase dele no ano das provas) e no 2.º; e o que mais melhora de um ano para o outro. */
function OndePerdemAqui({ tdp, T, b, nomes }: { tdp: TeeDasProvas; T: React.ReactNode; b: BuracosDoEscalao; nomes: Record<string, string> }) {
  const v1 = (x: number) => fmtSign(Math.round(x * 10) / 10, 1);
  const buraco = (x: OndePerdem["buracos"][number], comDuplos: number | null) => (
    <>{x.hole} (par {x.par}{x.m != null ? `, ${x.m} m` : ""}: <b>{v1(x.vsPar)}</b>{comDuplos != null && x.duplos / comDuplos >= 0.3 ? ` — duplo bogey ou pior em ${x.duplos} de ${comDuplos} voltas` : ""})</>
  );
  const lista = (xs: OndePerdem["buracos"], voltas: number | null) => xs.map((x, i) => (
    <React.Fragment key={x.hole}>{i === 0 ? "no " : i === xs.length - 1 ? " e no " : ", no "}{buraco(x, i === 0 ? voltas : null)}</React.Fragment>
  ));
  const quem = (o: OndePerdem) => `${o.jogadores} jogadores, ${o.voltas} voltas, ~${Math.round(o.gross)} em média`;
  // Quem mais joga aqui nesse ano, um a um: onde ELE perde pancadas (Mariana, 10/12/2026: «o William Gao
  // e o David Filip, que são os jogadores daquele campo, é bom analisar o que é que eles fazem lá»).
  const nota = (x: OndePerdem["quem"][number]["buracos"][number], r: number) =>
    x.parOuMelhor === 0 ? `; nunca fez par em ${r}` : x.duplos / r >= 0.4 ? `; duplo bogey ou pior em ${x.duplos} de ${r}` : "";
  const umAUm = (o: OndePerdem) => o.quem.map(j => {
    const top = j.buracos.slice(0, 3);
    return (
      <div key={j.fed} className="u-pl-16px">
        ◦ {nomes[j.fed] ?? j.fed} ({j.voltas} voltas, {j.grossMin === j.grossMax ? j.grossMin : `de ${j.grossMin} a ${j.grossMax}`}): mais{" "}
        {top.map((x, i) => (
          <React.Fragment key={x.hole}>{i === 0 ? "no " : i === top.length - 1 ? " e no " : ", no "}{x.hole} ({v1(x.vsPar)}{nota(x, j.voltas)})</React.Fragment>
        ))}.
      </div>
    );
  });
  const { primeiro: p1, segundo: p2 } = b;
  const melhora = p1 && p2
    ? p1.buracos.map(x => ({ x, y: p2.buracos.find(y => y.hole === x.hole)! }))
        .filter(({ x, y }) => y && x.vsPar - y.vsPar >= 0.3)
        .sort((a, c) => (c.x.vsPar - c.y.vsPar) - (a.x.vsPar - a.y.vsPar)).slice(0, 2)
    : [];
  return (
    <>
      <div className="u-mt-4px">Onde os {tdp.esc} perdem pancadas aqui das {T} (acima do par, por volta; cartões dos jogadores que seguimos, cada um conta uma vez):</div>
      {p1 && (
        <>
          <div>• <b>1.º ano</b> ({quem(p1)}): perdem mais {lista(p1.buracos.slice(0, 3), p1.voltas)}; menos {lista(p1.buracos.slice(-3).reverse(), null)}.</div>
          {umAUm(p1)}
        </>
      )}
      {p2 && (
        <div>• <b>2.º ano</b> ({quem(p2)}): perdem mais {lista(p2.buracos.slice(0, 3), p2.voltas)}
          {melhora.length > 0 && <>. Do 1.º para o 2.º ano, o que mais melhora: {melhora.map(({ x, y }, i) => (
            <React.Fragment key={x.hole}>{i > 0 ? " e " : null}o {x.hole} ({v1(x.vsPar)} para {v1(y.vsPar)})</React.Fragment>
          ))}</>}.
        </div>
      )}
      {p2 && umAUm(p2)}
    </>
  );
}

function PreparacaoDaProva({ tdp, prova, adversarios, buracos, nomes }: {
  tdp: TeeDasProvas; prova: TeeMetrics; adversarios: Adversarios | null; buracos: BuracosDoEscalao | null;
  nomes: Record<string, string>;
}) {
  const T = <TeeNameSpan tee={prova.tee} />;
  const lista = adversarios?.lista ?? [];
  const eu = lista.find(a => a.fed === MANUEL_FED);
  const doAno = (y: number) => lista.filter(a => a.nasc === y && a !== eu);
  const quem = (as: AdversarioNoTee[]) => as.map((a, i) => (
    <React.Fragment key={a.fed}>{i > 0 ? "; " : null}{a.nome} <b>{a.gross.join(" · ")}</b></React.Fragment>
  ));
  const ad = adversarios;
  const rivais = ad ? [...ad.anos, ...ad.sobem] : [];
  const soReferencia = ad ? ad.anterior.filter(y => !rivais.includes(y)) : [];
  const rotulo = (y: number) => {
    if (!ad) return "";
    const ant = ad.anterior.indexOf(y);
    if (ant >= 0) return `${tdp.esc} do ${ant === 0 ? "2.º" : "1.º"} ano em ${tdp.ano - 1}`;
    if (y === MANUEL_BIRTH_YEAR) return "o teu ano";
    if (ad.sobem.includes(y)) return `sobem ao ${tdp.esc} ${ad.provasQueSobem.length === 1 ? "no" : "nos"} ${listaComE(ad.provasQueSobem.map(p => p.nome))}`;
    return `${tdp.esc} em ${tdp.ano}`;
  };
  const vazios = rivais.filter(y => doAno(y).length === 0);
  return (
    <>
      {tdp.provas.length > 0
        ? <>{tdp.provas.map((p, i) => (
            <React.Fragment key={p.id}>{i > 0 ? (i === tdp.provas.length - 1 ? " e " : ", ") : null}<b>{p.nome}</b> ({fmtDateSpan(p.ini, p.fim)}{marcaProvavel(p) ? ", marca provável" : ""})</React.Fragment>
          ))}.</>
        : <>É a regra geral da FPG para os rapazes {tdp.esc}; os Termos de cada prova confirmam.</>}
      {buracos && <OndePerdemAqui tdp={tdp} T={T} b={buracos} nomes={nomes} />}
      {ad && (
        <>
          <div className="u-mt-4px">Os teus adversários de {tdp.ano} que jogaram aqui das {T} no último ano:</div>
          {rivais.filter(y => doAno(y).length > 0).map(y => (
            <div key={y}>• <b>{y}</b> ({rotulo(y)}): {quem(doAno(y))}</div>
          ))}
          {vazios.length > 0 && <div>• Nascidos em {listaComE(vazios)}: nenhum.</div>}
          <div>• Tu: {eu ? <b>{eu.gross.join(" · ")}</b> : <>ainda não jogaste aqui das {T}.</>}</div>
          {soReferencia.filter(y => doAno(y).length > 0 || ad.primeiroAno.some(x => x.nasc === y && x.lista.length > 0)).map(y => {
            const pa = ad.primeiroAno.find(x => x.nasc === y && x.lista.length > 0);
            return (
              <div key={y} className="muted u-mt-4px">
                <div>Referência — os de <b>{y}</b> ({rotulo(y)}; já não jogam contigo):</div>
                {pa && <div>• em {pa.ano}, no 1.º ano de {tdp.esc} — a fase em que estás em {tdp.ano}: {quem(pa.lista)}</div>}
                {doAno(y).length > 0 && <div>• no último ano: {quem(doAno(y))}</div>}
              </div>
            );
          })}
        </>
      )}
    </>
  );
}

function NumInput({ value, onChange, step = 1, title }: {
  value: number; onChange: (v: number) => void; step?: number; title?: string;
}) {
  return (
    <NumberInput className="u-w-70px" value={value} step={step} title={title}
      onChange={t => { const v = parseFloat(t); if (Number.isFinite(v)) onChange(v); }} />
  );
}

/* ═══════════════════ Tabela de tees (ordenável) ═══════════════════ */

type TeeSortKey = "tee" | "dist" | "dhab" | "par" | "cr" | "slope" | "ph" | "alvo" | "gir" | "nh" | "avg";

const TEE_SORT_VAL: Record<TeeSortKey, (m: TeeMetrics) => number | string | null> = {
  tee: m => m.tee.teeName.toLowerCase(),
  dist: m => m.dist,
  dhab: m => m.deltaHab != null ? Math.abs(m.deltaHab) : null,
  par: m => m.par,
  cr: m => m.cr,
  slope: m => m.slope,
  ph: m => m.ph,
  alvo: m => m.grossAlvo,
  gir: m => m.gir.total > 0 ? m.gir.reach.length : null,
  nh: m => m.hist.n,
  avg: m => m.hist.recentTypVsPar,
};

function TeeTable({ rows, habitual }: { rows: TeeMetrics[]; habitual: number | null }) {
  const { sortKey, sortDir, toggleSort } = useSort<TeeSortKey>("dist", "desc", {
    tee: "asc", dhab: "asc", avg: "asc",
  });

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      return compareValuesNullsLast(TEE_SORT_VAL[sortKey](a), TEE_SORT_VAL[sortKey](b), dir);
    });
  }, [rows, sortKey, sortDir]);

  return (
    <div className="u-ox-auto u-pb-14px">
      <table className="dtable">
        <thead>
          <tr>
            <SortableHdr k="tee"   sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>Tee</SortableHdr>
            <SortableHdr k="dist"  sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r">Dist (m)</SortableHdr>
            <SortableHdr k="dhab"  sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Diferença para a distância habitual">Δ hab.</SortableHdr>
            <SortableHdr k="par"   sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r">Par</SortableHdr>
            <SortableHdr k="cr"    sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r">CR</SortableHdr>
            <SortableHdr k="slope" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r">Slope</SortableHdr>
            <SortableHdr k="ph"    sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Pancadas recebidas (playing handicap WHS)">Perdão</SortableHdr>
            <SortableHdr k="alvo"  sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Gross que joga ao handicap (SD = HI)">Gross alvo</SortableHdr>
            <SortableHdr k="gir"   sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Buracos alcançáveis em regulação com o alcance configurado">Alcanç.</SortableHdr>
            <SortableHdr k="nh"    sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Voltas 18B do Manuel neste tee">Voltas</SortableHdr>
            <SortableHdr k="avg"   sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="r" title="Resultado típico recente (mediana das últimas voltas) vs par — ignora voltas atípicas">Típico vs Par</SortableHdr>
          </tr>
        </thead>
        <tbody>
          {sorted.map(m => (
            <tr key={m.tee.teeId + "|" + (m.dist ?? "") + "|" + (m.cr ?? "")}>
              <td><TeePill tee={m.tee} /></td>
              <td className="r mono">{m.dist ?? "–"}</td>
              <td className={"r mono" + (m.deltaHab != null && Math.abs(m.deltaHab) <= 200 ? " u-c-color-good-dark" : "")}>
                {m.deltaHab != null && habitual != null ? fmtSign(m.deltaHab, 0) : "–"}
              </td>
              <td className="r mono">{m.par || "–"}</td>
              <td className="r mono">{m.cr != null ? m.cr.toFixed(1) : "–"}</td>
              <td className="r mono">{m.slope ?? "–"}</td>
              <td className="r mono u-fw-700">{m.ph != null ? m.ph : "–"}</td>
              <td className="r mono">{m.grossAlvo ?? "–"}</td>
              <td className="r mono">{m.gir.total > 0 ? `${m.gir.reach.length}/${m.gir.total}` : "–"}</td>
              <td className="r mono">{m.hist.n || "–"}</td>
              <td className="r mono">{m.hist.recentTypVsPar != null ? fmtToPar(Math.round(m.hist.recentTypVsPar)) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ═══════════════ Tabela de diferenças buraco a buraco (A vs B) ═══════════════ */

/* ═══════════════════ Vista principal ═══════════════════ */

export default function TeeAdvisorView({ simCourses, initialCourseKey }: { simCourses: Course[]; initialCourseKey?: string }) {
  // Campos por ordem alfabética e o campo com que a vista abre (o da lista, senão o Santo da Serra).
  const { sortedCourses, defaultCourseKey } = useCamposOrdenados(simCourses, initialCourseKey);

  const [courseKey, setCourseKey] = useState(defaultCourseKey);
  const [sexFilter, setSexFilter] = useState<"M" | "F">("M");
  const [hcp, setHcp] = useState<number>(10);
  const [hcpTouched, setHcpTouched] = useState(false);
  const [driveM, setDriveM] = useState(185);
  const [secondM, setSecondM] = useState(160);
  const [habOverride, setHabOverride] = useState<number | null>(null);
  const [teeAId, setTeeAId] = useState("");
  const [teeBId, setTeeBId] = useState("");

  const [manuelData, setManuelData] = useState<PlayerPageData | null>(null);
  useEffect(() => {
    let alive = true;
    loadPlayerData(MANUEL_FED)
      .then(d => { if (alive) setManuelData(d); })
      .catch(() => { /* sem dados do Manuel — a vista degrada graciosamente */ });
    return () => { alive = false; };
  }, []);

  // HCP default = HCP actual do Manuel (até o utilizador editar)
  useEffect(() => {
    if (!hcpTouched && manuelData) {
      const cur = manuelData.HCP_INFO?.current ?? manuelData.META?.latestHcp;
      if (cur != null && Number.isFinite(cur)) setHcp(cur);
    }
  }, [manuelData, hcpTouched]);

  const course = useMemo(
    () => sortedCourses.find(c => c.courseKey === courseKey) ?? sortedCourses[0],
    [sortedCourses, courseKey]
  );

  const tees = useMemo(() => {
    if (!course) return [];
    const seen = new Set<string>();
    return course.master.tees.filter(t => {
      if (t.sex !== sexFilter && t.sex !== "U") return false;
      const k = `${norm(t.teeName)}|${t.distances?.total ?? ""}|${t.ratings?.holes18?.courseRating ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [course, sexFilter]);

  const hab = useMemo(() => habitualDistance(manuelData, simCourses), [manuelData, simCourses]);
  const habEff = habOverride ?? hab.value;

  // O tee em que o Manuel joga as PROVAS neste campo (Mariana, 10/12/2026: «ele já vai ter de jogar as
  // amarelas…» e «já podes assumir que ele é sub-14; a próxima prova que jogar em Portugal é nesse
  // escalão»). Das marcas de cada prova da página Provas (o escalão dele na data da prova); num campo
  // sem provas, a regra geral da FPG para o escalão do ano das próximas provas. As USKids ficam de fora:
  // têm os seus tees, por idade.
  const { data: provasData, loading: provasLoading } = useJson<ProvasData>(`/data/pja-provas-${ANO_PROVAS}.json`);
  const teeDasProvas = useMemo((): TeeDasProvas | null => {
    if (!course || provasLoading || sexFilter !== "M") return null;
    const hoje = todayIso();
    const provas = provasData ? semCircuitosDeFora(provasData).provas : [];
    const aqui = marcasDoRapazNoCampo(provas, course.courseKey, MANUEL_BIRTH_YEAR, hoje);
    if (aqui.length) {
      const nome = aqui[0].marca.nome;
      const mesmas = aqui.filter(x => teeKey(x.marca.nome) === teeKey(nome));
      return {
        nome, esc: ESC_NOME[aqui[0].esc], escId: aqui[0].esc, ano: yearOfDate(aqui[0].prova.ini) ?? ANO_PROVAS,
        provas: mesmas.map(x => x.prova),
      };
    }
    const ano = anoDasProximasProvas(provas, hoje);
    const esc = escalaoNaData(MANUEL_BIRTH_YEAR, `${ano}-01-01`);
    const nome = teeNameFor(escalaoAtDate(String(MANUEL_BIRTH_YEAR), ano) ?? undefined, "M");
    return esc && nome ? { nome, esc: ESC_NOME[esc], escId: esc, ano, provas: [] } : null;
  }, [course, provasData, provasLoading, sexFilter]);
  const ehTeeDasProvas = useCallback((m: TeeMetrics | undefined) =>
    !!m && !!teeDasProvas && teeKey(m.tee.teeName) === teeKey(teeDasProvas.nome), [teeDasProvas]);

  // Quanto ele faz por tipo de buraco e metros, nos cartões dos últimos 12 meses (um júnior muda depressa).
  const metrics = useMemo(
    () => tees.map(t => buildMetrics(t, hcp, driveM, secondM, habEff, manuelData, course?.master.name ?? "", simCourses, MANUEL_FED)),
    [tees, hcp, driveM, secondM, habEff, manuelData, course, simCourses]
  );

  // Par A/B default: amarelas vs vermelhas; fallback mais longo vs mais curto
  const { teeA, teeB } = useMemo(() => {
    const byId = (id: string) => metrics.find(m => m.tee.teeId === id);
    let a = teeAId ? byId(teeAId) : undefined;
    let b = teeBId ? byId(teeBId) : undefined;
    if (!a || !b) {
      const amar = metrics.find(m => /amarel/i.test(m.tee.teeName));
      const verm = metrics.find(m => /vermelh/i.test(m.tee.teeName));
      if (amar && verm) { a = a ?? amar; b = b ?? verm; }
      else {
        const withDist = metrics.filter(m => m.dist != null).sort((x, y) => (y.dist ?? 0) - (x.dist ?? 0));
        a = a ?? withDist[0];
        b = b ?? withDist.find(m => m !== a) ?? withDist[1];
      }
    }
    if (a && b && a.tee.teeId === b.tee.teeId) b = metrics.find(m => m.tee.teeId !== a!.tee.teeId);
    return { teeA: a, teeB: b };
  }, [metrics, teeAId, teeBId]);

  const daProva = ehTeeDasProvas(teeA) ? teeA! : ehTeeDasProvas(teeB) ? teeB! : null;
  // O tee das provas neste campo, esteja ou não no confronto: com Brancas vs Vermelhas a conclusão
  // mandava «consolidar nas Vermelhas» a quem vai jogar das Amarelas (10/12/2026).
  const provaMetric = useMemo(() => metrics.find(ehTeeDasProvas) ?? null, [metrics, ehTeeDasProvas]);

  // Os adversários dele nas provas (os anos de nascimento do escalão dele, e os que sobem) que jogaram
  // AQUI do tee das provas no último ano — só voltas reais desse tee. Mariana, 10/12/2026: a 1.ª versão
  // comparava-o com os Sub-14 de 2026 (quase todos de 2012, Sub-16 em 2027: «estes miúdos que mencionas
  // vão subir de escalão?») e a 2.ª passava voltas das Vermelhas para as Amarelas pelo SD («o ano
  // passado ele jogou das vermelhas, podes fazer uma coisa COM SENTIDO E ÚTIL?»).
  const playerMeta = useCoursePlayerMeta();
  const adversarios = useMemo((): Adversarios | null => {
    if (!course || !teeDasProvas || !provaMetric) return null;
    const anos = anosDoEscalao(teeDasProvas.provas, teeDasProvas.escId, teeDasProvas.ano);
    // Os do mesmo escalão no ano anterior (1.º e 2.º ano) — referência, não o foco (Mariana, 10/12/2026:
    // «podes referir os sub 14 do ano anterior (de 1.º ano e de 2.º ano) quanto fizeram, mas isso não
    // deve ser o foco da conclusão»).
    const anterior = anosDoEscalao([], teeDasProvas.escId, teeDasProvas.ano - 1).anos;
    const todos = [...new Set([...anos.anos, ...anos.sobem, ...anterior])];
    const pl = course.master._players;
    const lista = adversariosNoTee(pl, playerMeta, todos, "M", addMonthsIso(todayIso(), -12), provaMetric.tee.teeName);
    // E, desses do ano anterior que já não jogam com ele, o que fizeram aqui no 1.º ano do escalão — a
    // mesma fase em que ele está em {ano} (Mariana, 10/12/2026: «podias também ir buscar as pancadas
    // destes jogadores no seu 1.º ano de sub-14»).
    const primeiroAno = anterior.filter(y => !anos.anos.includes(y) && !anos.sobem.includes(y)).flatMap(y => {
      const z = Array.from({ length: 6 }, (_, i) => teeDasProvas.ano - i)
        .find(z => { const as = anosDoEscalao([], teeDasProvas.escId, z).anos; return as[as.length - 1] === y; });
      return z == null ? [] : [{ nasc: y, ano: z, lista: adversariosNoTee(pl, playerMeta, [y], "M", `${z}-01-01`, provaMetric.tee.teeName, `${z}-12-31`) }];
    });
    return { ...anos, anterior, lista, primeiroAno };
  }, [course, teeDasProvas, provaMetric, playerMeta]);
  // Onde os do escalão dele perdem pancadas neste campo, do tee das provas — buraco a buraco, no 1.º e
  // no 2.º ano (Mariana, 10/12/2026: «quero saber onde é que os sub-14 de primeiro ano costumam perder
  // pancadas naquele campo… isso é que é interessante saber»).
  const { data: holeField } = useJson<CourseHoleField>("/data/course-hole-field.json");
  const buracosDoEscalao = useMemo((): BuracosDoEscalao | null => {
    if (!course || !teeDasProvas || !provaMetric) return null;
    const aqui = teeNoCampo(holeField, course, provaMetric.tee.teeName);
    const anos = anosDoEscalao([], teeDasProvas.escId, teeDasProvas.ano).anos;
    if (!aqui || anos.length === 0) return null;
    const grupo = (nasc: number) => {
      const o = ondePerdem(aqui, `M${teeDasProvas.ano - nasc}`, provaMetric.tee);
      return o && o.jogadores >= MIN_JOG_BURACOS && o.voltas >= MIN_VOLTAS_BURACOS ? o : null;
    };
    const primeiro = grupo(anos[anos.length - 1]);
    const segundo = anos.length > 1 ? grupo(anos[0]) : null;
    return primeiro || segundo ? { primeiro, segundo } : null;
  }, [course, teeDasProvas, provaMetric, holeField]);
  const conclusions = useMemo(
    () => (teeA && teeB
      ? buildConclusions(teeA, teeB, {
          longas: m => voltasLongas(manuelData, simCourses, limiarLongas(m.dist ?? 0)),
          daProva,
          driveM,
          secondM,
        })
      : []),
    [teeA, teeB, manuelData, simCourses, daProva, driveM, secondM]
  );

  // Recomendação ancorada na EVIDÊNCIA: a distância que o Manuel já joga em
  // competição (habEff) e se já joga ao handicap no tee curto (= superou-o). A
  // janela 24-28× do drive é só referência secundária — quando o que ele joga a
  // sério a ultrapassa, é sinal de que o alcance real é maior do que o drive configurado.
  const recommendation = useMemo(() => {
    if (!teeA || !teeB || teeA.dist == null || teeB.dist == null) return null;
    const longer = teeA.dist >= teeB.dist ? teeA : teeB;
    const shorter = longer === teeA ? teeB : teeA;
    const low = Math.round(24 * driveM), high = Math.round(28 * driveM);
    const alerts = longer.gir.detail.filter(d => !d.reachable).length;
    const perdao = longer.ph != null && shorter.ph != null ? longer.ph - shorter.ph : null;
    // Já jogou torneios à distância do tee longo nos últimos 12 meses? O habitual
    // (P70) não é o máximo: as Brancas do Faldo Junior Tour (5594 m) contam.
    const longas = voltasLongas(manuelData, simCourses, limiarLongas(longer.dist!));
    const jaJogouLonger = longas.n >= 2;
    const abaixoDoHabitual = habEff != null && longer.dist! <= habEff + 150;
    // Já joga o tee longo? (cabe no habitual, ou já jogou torneios a essa distância)
    const longerWithinPlayed = habEff != null && (abaixoDoHabitual || jaJogouLonger);
    // Quanto é que o tee curto fica abaixo da distância de competição (para a msg).
    const shorterBelowPlayed = habEff != null ? Math.round(habEff - shorter.dist!) : null;
    // Já joga ao handicap no tee curto? (melhor gross ≈ gross alvo) → superou-o
    const outgrewShorter = shorter.hist.n >= 1 && shorter.hist.best != null && shorter.grossAlvo != null
      && shorter.hist.best <= shorter.grossAlvo + 1;
    // Forma NESTE campo (a média vs par já desconta a dificuldade, porque o
    // playing handicap do tee sobe com o CR/Slope). Usa a forma recente quando há.
    const sForm = shorter.hist.recentTypVsPar ?? shorter.hist.typVsPar;
    const lForm = longer.hist.recentTypVsPar ?? longer.hist.typVsPar;
    // Ainda não faz bons resultados nem no tee CURTO deste campo (bem acima do
    // que o handicap aponta) → subir de tee aqui é prematuro.
    const strugglesShorterHere = shorter.hist.n >= 2 && sForm != null && shorter.ph != null && sForm > shorter.ph + 4;
    // Já joga BEM o tee longo NESTE campo → sinal forte para subir.
    const longGoodHere = longer.hist.n >= 2 && lForm != null && longer.ph != null && lForm <= longer.ph + 2;
    const beyondWindow = habEff != null && habEff > high;
    // Desempenho real em campos do comprimento do tee longo (ou acima), 12 meses.
    const perfThreshold = Math.round(((longer.dist ?? 0) - 150) / 50) * 50;
    const longPerf = longTeePerformance(manuelData, simCourses, perfThreshold, hcp);
    // Saldo: pancadas extra ganhas vs as que os metros a mais lhe custam (pelos cartões dele; sem
    // cartões com metros, o nº de buracos fora de alcance) — o mesmo do cartão ⚖️.
    const saldo = perdao != null ? perdao - alerts : null;
    const goodDeal = saldo != null && saldo >= 2;          // cobre os perigos com folga
    const badDeal = saldo != null && saldo <= -2;          // perigos superam o perdão
    const neverPlayedHere = shorter.hist.n === 0 && longer.hist.n === 0;
    // O handicap paga a distância: saldo com folga E poucos perigos (até 2, a regra
    // de quando não há histórico). Mariana, 10/12/2026: «se só tem 1 buraco de
    // perigo e tem mais 6 pancadas, esta resposta parece-me MUITO TONTA» — um saldo
    // +5 mandava ficar nas Vermelhas só por causa do habitual. Com 6 buracos fora
    // de alcance, um saldo +2 não chega.
    const handicapPaga = goodDeal && alerts <= 2;
    // Pronto pela distância: cabe no que já joga, já superou o tee curto, ou o handicap paga-a.
    const readyByDistance = habEff != null && (longerWithinPlayed || outgrewShorter || handicapPaga);
    // Há tee das provas neste campo → a conclusão é a preparação para ele, seja qual for o par.
    const prova = provaMetric;

    // Modo da recomendação (por prioridade). Não há "arrisca sempre": a distância
    // abre a porta, mas um saldo negativo (mais perigos que perdão) ou não conhecer
    // o campo podem desaconselhar subir já.
    type RecMode = "prova" | "go" | "suit" | "caution" | "master" | "hold";
    let mode: RecMode;
    if (prova) {
      mode = "prova";                              // o tee das provas: preparar, não escolher
    } else if (habEff == null) {
      mode = ((longer.dist! <= high && alerts <= 2) || handicapPaga) ? "go" : "hold";
    } else if (longGoodHere) {
      mode = "go";                                 // já joga BEM o tee longo aqui
    } else if (!readyByDistance) {
      mode = strugglesShorterHere ? "master" : "hold";
    } else if (badDeal) {
      mode = "caution";                            // tem distância, mas mau negócio aqui
    } else if (strugglesShorterHere) {
      mode = "suit";                               // curto não lhe assenta; longo pode encaixar
    } else {
      mode = "go";
    }
    const stepUp = mode === "go" || mode === "suit" || (mode === "prova" && prova === longer);

    return {
      longer, shorter, low, high, alerts, perdao, saldo, goodDeal, badDeal,
      mode, neverPlayedHere, prova, longas, jaJogouLonger, abaixoDoHabitual,
      longerWithinPlayed, shorterBelowPlayed, stepUp, beyondWindow,
      habitual: habEff, strugglesShorterHere, longGoodHere, sForm, lForm,
      shorterPh: shorter.ph,
      shortRecentN: shorter.hist.recentN, longRecentN: longer.hist.recentN,
      longPerf,
    };
  }, [teeA, teeB, driveM, habEff, manuelData, simCourses, hcp, provaMetric]);

  // Frase de evidência (dados reais) sobre o desempenho dele em campos longos —
  // partilhada pelas mensagens de recomendação que mandam subir de tee.
  const perfLine = useMemo(() => {
    const lp = recommendation?.longPerf;
    if (!lp || lp.nLong < 3) return null;
    // O índice WHS é o potencial num bom dia (média das 8 melhores de 20); só se
    // joga ao índice ~1 em cada 5 voltas. Por isso conta-se as voltas jogadas AO
    // NÍVEL DO ÍNDICE ou melhor, não a média (que é sempre mais alta).
    const pLong = lp.nLong ? lp.nLongGood / lp.nLong : 0;
    const pShort = lp.nShort ? lp.nShortGood / lp.nShort : 0;
    const asGoodAsShort = lp.nShort >= 3 && pLong >= pShort - 0.01;
    // 10/11/2026: cada afirmação só sai quando os números a suportam. Antes a
    // frase dizia SEMPRE «os dados dão-te confiança», «abaixo do teu índice» e «é
    // aí que mostras o teu melhor golfe» — mesmo com 0 voltas ao nível do índice.
    const confianca = lp.nLongGood >= 1 && (lp.nShort < 3 || asGoodAsShort);
    const best = lp.bestLong;
    const bestVsIndice = best == null ? null
      : best.sd < lp.index ? "abaixo do teu índice"
      : best.sd > lp.index ? "acima do teu índice"
      : "igual ao teu índice";
    // O melhor differential do período foi num campo longo?
    const melhorFoiLongo = best != null && best.sd <= lp.index && (lp.bestShortSd == null || best.sd <= lp.bestShortSd);
    return (
      <>
        {" "}{confianca ? "Os dados dão-te confiança" : "O que os dados dizem"}: nos <b>últimos 12 meses</b> jogaste <b>{lp.nLong} voltas em campos de {lp.thresholdM} m ou mais</b> e
        em <b>{lp.nLongGood}</b> delas jogaste ao nível do teu índice ({fmtHcp(lp.index)}) ou melhor
        {asGoodAsShort ? <> — tão frequente como nos campos curtos</> : null}.
        {best
          ? <> O teu melhor differential em campos longos neste período (<b>{best.sd.toFixed(1)}</b>, {bestVsIndice}) foi em {best.course} ({best.meters} m).</>
          : null}
        {asGoodAsShort
          ? <>{" "}Jogar longo não te tira qualidade{melhorFoiLongo ? " — é aí que mostras o teu melhor golfe" : ""}.</>
          : null}
      </>
    );
  }, [recommendation]);

  if (sortedCourses.length === 0) {
    return <EmptyState icon="🏌️" message="Sem campos disponíveis." />;
  }

  return (
    <>
      <Toolbar>
        <ToolbarTitle>⛳ Campo</ToolbarTitle>
        <Select value={course?.courseKey ?? ""} onChange={v => { setCourseKey(v); setTeeAId(""); setTeeBId(""); }}>
          {sortedCourses.map(c => <option key={c.courseKey} value={c.courseKey}>{c.master.name}</option>)}
        </Select>
        <ToolbarSep />
        <ToolbarMeta>Tees</ToolbarMeta>
        <SexSelect value={sexFilter} onChange={v => { setSexFilter(v); setTeeAId(""); setTeeBId(""); }} />
        <ToolbarSep />
        <ToolbarMeta>HCP</ToolbarMeta>
        <NumInput value={hcp} step={0.1} title="Handicap index do jogador" onChange={v => { setHcp(v); setHcpTouched(true); }} />
        <ToolbarSep />
        <ToolbarMeta>Drive (m)</ToolbarMeta>
        <NumInput value={driveM} step={5} title="Alcance médio de drive" onChange={setDriveM} />
        <ToolbarMeta>2ª panc. (m)</ToolbarMeta>
        <NumInput value={secondM} step={5} title="Alcance médio da 2ª pancada (madeira/híbrido)" onChange={setSecondM} />
      </Toolbar>

      <div className="card u-d-flex u-ai-center u-gap-10px u-fwr-wrap">
        <span className="u-fs-fs-22">📏</span>
        <span className="u-fw-800 u-fs-fs-15">Distância habitual</span>
        <NumberInput variant="big" className="u-w-110px" step={50}
          value={habEff != null ? Math.round(habEff) : ""}
          onChange={t => { const v = parseFloat(t); setHabOverride(Number.isFinite(v) ? v : null); }}
          title="Distância de referência a que o jogador está habituado — edita para simular outro cenário"
        />
        <span className="u-fw-700 u-fs-fs-15">m</span>
        {habOverride != null ? (
          <button
            type="button"
            onClick={() => setHabOverride(null)}
            className="btn"
          >
            ↺ Repor automático{hab.value != null ? ` (${hab.value.toFixed(0)} m)` : ""}
          </button>
        ) : (
          <span className="muted u-fs-fs-13">
            {hab.value != null
              ? <>percentil 70 das últimas {hab.n} voltas 18B do Manuel — a distância a que joga mais vezes</>
              : "sem histórico — introduz um valor"}
          </span>
        )}
      </div>

      {tees.length === 0 ? (
        <EmptyState icon="🔍" message="Este campo não tem tees para o filtro seleccionado." />
      ) : (
        <>
          <div className="card">
            <SectionTitle as="div" icon="🟡">Tees de {course?.master.name}</SectionTitle>
            <div className="muted u-fs-fs-12 u-mt-6px u-mb-10px">
              Perdão = pancadas recebidas WHS (HI×Slope/113 + CR − Par) · Gross alvo = gross que joga ao handicap (SD = HI) · Clica no cabeçalho para ordenar
            </div>
            <TeeTable rows={metrics} habitual={habEff} />
          </div>

          {teeA && teeB && (
            <div className="card u-bl-4px-solid-accent">
              <SectionTitle as="div" icon="🆚" right={<>
                <Tint bd={getTeeHex(teeA.tee.teeName, teeA.tee.scorecardMeta?.teeColor)} className="u-d-contents taa-tee-sel">
                  <Select value={teeA.tee.teeId} onChange={setTeeAId}>
                    {metrics.map(m => <option key={m.tee.teeId} value={m.tee.teeId}>{m.tee.teeName}{m.dist != null ? ` (${m.dist} m)` : ""}</option>)}
                  </Select>
                </Tint>
                <span className="muted">vs</span>
                <Tint bd={getTeeHex(teeB.tee.teeName, teeB.tee.scorecardMeta?.teeColor)} className="u-d-contents taa-tee-sel">
                  <Select value={teeB.tee.teeId} onChange={setTeeBId}>
                    {metrics.map(m => <option key={m.tee.teeId} value={m.tee.teeId}>{m.tee.teeName}{m.dist != null ? ` (${m.dist} m)` : ""}</option>)}
                  </Select>
                </Tint>
              </>}>
                Confronto de tees
              </SectionTitle>

              <div className="u-d-flex u-fd-column u-gap-10px u-mt-12px">
                {conclusions.map((c, i) => (
                  <div key={i} className={"advice-card" + (c.tone === "warn" ? " warn" : "") + (c.available ? "" : " off")}>
                    <span className="u-fs-fs-18 u-lh-1_2">{c.icon}</span>
                    <div className="u-fl-1">
                      <div className="u-fw-700 u-fs-fs-13">{c.title}</div>
                      <div className="u-fs-fs-13 u-lh-1_5 u-mt-2px">{c.text}</div>
                    </div>
                    {c.available && c.pts !== 0 && (
                      <span className="u-fsh-0" title={`Contribuição para o veredicto: ${fmtSign(c.pts, 1)}`}>
                        <TeePill tee={(c.pts > 0 ? teeA : teeB).tee} />
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="u-mt-16px">
                <SectionTitle as="div" icon="📋">Diferença buraco a buraco — {teeA.tee.teeName} vs {teeB.tee.teeName}</SectionTitle>
                <div className="muted u-fs-fs-12 u-mb-8px">
                  Linhas "após drive" = metros que faltam para o green depois da pancada do tee (0 = green alcançado; no par 3 a própria pancada do tee é a do green). Linhas "após 2ª pancada" = o que sobra depois da 2ª pancada grande (madeira/híbrido), só nos par 4/5 — num par 5 é o approach que entra no green. · ✗ = green fora de alcance em regulação
                </div>
                <HoleDiffTable tees={[{ tee: teeA.tee, label: <TeePill tee={teeA.tee} /> }, { tee: teeB.tee, label: <TeePill tee={teeB.tee} /> }]} driveM={driveM} secondM={secondM} />
              </div>

              {recommendation && (
                <div className="u-mt-14px u-p-14px-16px u-br-radius u-bg-accent-light u-bd-1px-solid-accent u-d-flex u-gap-12px u-ai-center u-fwr-wrap">
                  <span className="u-fs-fs-24">{
                    recommendation.mode === "prova" ? "🏁"
                    : recommendation.mode === "go" ? "🚀"
                    : recommendation.mode === "suit" ? "🎯"
                    : recommendation.mode === "caution" ? "🤔"
                    : "🛡️"
                  }</span>
                  <div className="u-fl-1 u-minw-220px">
                    <div className="u-fw-800 u-fs-fs-14 u-lh-1_5">
                      {recommendation.mode === "prova" && teeDasProvas
                        ? <>Nas provas de {teeDasProvas.ano} jogas das <TeeNameSpan tee={recommendation.prova!.tee} /></>
                        : recommendation.mode === "go"
                        ? <>Avança para as <TeeNameSpan tee={recommendation.longer.tee} /> — {recommendation.longerWithinPlayed || recommendation.longGoodHere ? "já jogas esta distância em competição" : "o handicap paga a distância"}</>
                        : recommendation.mode === "suit"
                          ? <>As <TeeNameSpan tee={recommendation.longer.tee} /> talvez sejam mais adequadas ao teu jogo</>
                          : recommendation.mode === "caution"
                            ? <>Aqui, as <TeeNameSpan tee={recommendation.shorter.tee} /> são a escolha sensata</>
                            : recommendation.mode === "master"
                              ? <>Primeiro, domina as <TeeNameSpan tee={recommendation.shorter.tee} /> neste campo</>
                              : <>Por agora, fica nas <TeeNameSpan tee={recommendation.shorter.tee} /> — o salto ainda é grande</>}
                    </div>
                    <div className="u-fs-fs-13 u-mt-4px u-lh-1_6">
                      {teeDasProvas && recommendation.mode !== "prova" && (
                        <>Nas provas os rapazes {teeDasProvas.esc} jogam das <TeeNameSpan tee={teeDasProvas.nome} />, que este campo não tem.{" "}</>
                      )}
                      {recommendation.mode === "prova" && teeDasProvas ? (
                        <PreparacaoDaProva tdp={teeDasProvas} prova={recommendation.prova!} adversarios={adversarios} buracos={buracosDoEscalao} nomes={playerMeta.names} />
                      ) : recommendation.mode === "suit" ? (
                        <>
                          Ainda não bateste as <TeeNameSpan tee={recommendation.shorter.tee} /> deste campo{recommendation.sForm != null && <> (resultado típico {fmtToPar(Math.round(recommendation.sForm))} vs par {recommendation.shortRecentN === recommendation.shorter.hist.n ? "" : "nas últimas "}{recommendation.shortRecentN} volta{recommendation.shortRecentN === 1 ? "" : "s"}, quando o handicap aqui aponta para ~{fmtToPar(recommendation.shorterPh ?? 0)})</>} — mas isso pode não ser falta de jogo. Um campo curto demais <b>tira-te o driver da mão</b>, deixa-te distâncias <i>tweener</i> (nem wedge cheio, nem ferro confortável) e não premia o teu comprimento. As <TeeNameSpan tee={recommendation.longer.tee} /> ({recommendation.longer.dist} m) estão dentro da distância que já jogas a sério{recommendation.habitual != null ? <> ({Math.round(recommendation.habitual)} m)</> : null} e devolvem-te o driver, pancadas cheias e <b>variedade de tacos</b> no approach — podem encaixar melhor no teu jogo.{perfLine}{recommendation.perdao != null && recommendation.perdao > 0 && <> A troca: <Troca perdao={recommendation.perdao} alerts={recommendation.alerts} saldo={recommendation.saldo!} />.</>} Vale a pena experimentá-las e comparar os resultados.{recommendation.neverPlayedHere && <> Como é a tua estreia no campo, ganha-lhe a medida nas primeiras voltas.</>}
                        </>
                      ) : recommendation.mode === "go" ? (
                        <>
                          <b>Estás pronto para as <TeeNameSpan tee={recommendation.longer.tee} /></b> ({recommendation.longer.dist} m):
                          {recommendation.habitual == null
                            ? <> está dentro do comprimento adequado ao teu drive de {driveM} m (24–28× ≈ {recommendation.low}–{recommendation.high} m).</>
                            : recommendation.abaixoDoHabitual
                              ? <> é uma distância que já enfrentas a sério em competição ({Math.round(recommendation.habitual)} m).</>
                              : recommendation.jaJogouLonger
                                ? <> já jogaste {recommendation.longas.n} voltas de torneio a {recommendation.longas.minM} m ou mais nos últimos 12 meses.</>
                                : <> fica {Math.round(recommendation.longer.dist! - recommendation.habitual)} m acima da distância a que jogas mais vezes ({Math.round(recommendation.habitual)} m), mas aqui o handicap paga essa distância.</>}
                          {perfLine}
                          {recommendation.longGoodHere && recommendation.lForm != null && (
                            <> E neste campo em concreto já lá jogas bem — resultado típico {fmtToPar(Math.round(recommendation.lForm))} {recommendation.longRecentN === recommendation.longer.hist.n ? "" : "nas últimas "}{recommendation.longRecentN} volta{recommendation.longRecentN === 1 ? "" : "s"}.</>
                          )}
                          {recommendation.perdao != null && recommendation.perdao > 0 && (
                            recommendation.alerts > 0
                              ? <> A troca: <Troca perdao={recommendation.perdao} alerts={recommendation.alerts} saldo={recommendation.saldo!} />{recommendation.goodDeal ? " — o handicap cobre-as com folga" : ""}.</>
                              : <> Ainda por cima recebes +{recommendation.perdao} pancada{recommendation.perdao === 1 ? "" : "s"} de perdão e nenhum buraco fica fora de alcance.</>
                          )}
                          {recommendation.beyondWindow && (
                            <> O teu alcance real já vai além da janela de {driveM} m de drive — não te limites a ela.</>
                          )}
                          {recommendation.neverPlayedHere
                            ? <> Como é a tua estreia neste campo, entra com plano de jogo e ganha-lhe a medida — a distância, essa, não é problema.</>
                            : <> Atira-te com confiança; as <TeeNameSpan tee={recommendation.shorter.tee} /> ficam como rede de segurança num dia mais difícil.</>}
                        </>
                      ) : recommendation.mode === "caution" ? (
                        <>
                          Tens distância para as <TeeNameSpan tee={recommendation.longer.tee} /> ({recommendation.longer.dist} m){recommendation.habitual != null && (recommendation.abaixoDoHabitual
                            ? <> — já jogas {Math.round(recommendation.habitual)} m em competição</>
                            : recommendation.jaJogouLonger ? <> — já jogaste {recommendation.longas.n} voltas de torneio a {recommendation.longas.minM} m ou mais nos últimos 12 meses</> : null)}. Mas <b>neste campo</b> a troca é <Troca perdao={recommendation.perdao ?? 0} alerts={recommendation.alerts} saldo={recommendation.saldo!} />: mais castigo do que recompensa.{recommendation.neverPlayedHere && <> E ainda não o conheces.</>} As <TeeNameSpan tee={recommendation.shorter.tee} /> ({recommendation.shorter.dist} m) já são um teste a sério{recommendation.shorterBelowPlayed != null && recommendation.shorterBelowPlayed <= 400 ? " (perto da tua distância de competição)" : ""} e alcanças {recommendation.shorter.gir.reach.length}/{recommendation.shorter.gir.total} greens em regulação. {recommendation.neverPlayedHere ? "Conhece o campo primeiro" : "Fica nelas por agora"} e guarda as <TeeNameSpan tee={recommendation.longer.tee} /> para quando o saldo jogar a teu favor.
                        </>
                      ) : recommendation.mode === "master" ? (
                        <>
                          {recommendation.longerWithinPlayed
                            ? <>Já jogas esta distância noutros campos, mas <b>aqui</b> ainda não tens bons resultados nem das <TeeNameSpan tee={recommendation.shorter.tee} /></>
                            : <>Ainda não tens bons resultados nas <TeeNameSpan tee={recommendation.shorter.tee} /> deste campo</>}
                          {recommendation.sForm != null && <> — resultado típico {fmtToPar(Math.round(recommendation.sForm))} {recommendation.shortRecentN === recommendation.shorter.hist.n ? "" : "nas últimas "}{recommendation.shortRecentN} volta{recommendation.shortRecentN === 1 ? "" : "s"}, quando o teu handicap aqui aponta para ~{fmtToPar(recommendation.shorterPh ?? 0)}</>}.
                          {" "}Consolida primeiro o teu campo nas <TeeNameSpan tee={recommendation.shorter.tee} /> e sobe de tee aqui quando os resultados acompanharem o que já fazes noutros campos longos.
                        </>
                      ) : (
                        <>
                          <TeeNameSpan tee={recommendation.longer.tee} /> ({recommendation.longer.dist} m) está
                          {recommendation.habitual != null
                            ? <> acima da distância a que jogas mais vezes ({Math.round(recommendation.habitual)} m) e nos últimos 12 meses não jogaste torneios a essa distância{recommendation.perdao != null && recommendation.alerts > 0 && (recommendation.goodDeal
                                ? <>; a troca dá +{recommendation.perdao} pancadas (saldo {fmtSign(recommendation.saldo!)}), mas deixa {recommendation.alerts} buracos fora de alcance em regulação — demasiados para jogar a sério</>
                                : <>; a troca: <Troca perdao={recommendation.perdao} alerts={recommendation.alerts} saldo={recommendation.saldo!} />, sem folga</>)}</>
                            : <> acima do comprimento adequado ao teu drive de {driveM} m (24–28× ≈ {recommendation.low}–{recommendation.high} m)</>}.
                          {" "}Consolida primeiro nas <TeeNameSpan tee={recommendation.shorter.tee} /> e sobe quando jogares esta distância com regularidade.
                        </>
                      )}
                    </div>
                  </div>
                  <TeePill tee={(recommendation.prova ?? (recommendation.stepUp ? recommendation.longer : recommendation.shorter)).tee} />
                </div>
              )}
            </div>
          )}

          <div className="muted u-fs-fs-11 u-lh-1_6 u-mt-4px">
            Metodologia: o <b>saldo</b> compara as pancadas de perdão que o tee mais longo dá
            (fórmula WHS de playing handicap — mais Course Rating = mais pancadas recebidas) com os
            buracos que deixa fora de alcance em regulação com o <b>drive e a 2.ª de agora</b> (os campos lá
            em cima — mudam-se quando ele bater mais). Não se prevêem pancadas a partir de voltas antigas: o
            jogo e as distâncias dele mudam de mês para mês. Saldo
            positivo = o handicap cobre esses buracos com folga — e então o tee longo está ao
            alcance seja qual for a distância habitual (o handicap paga-a). A <b>distância habitual</b> é o percentil 70
            das últimas 20 voltas de 18 buracos (a que ele joga mais vezes, com os torneios
            internacionais ligados ao tee real do campo); o ajuste premia jogar PERTO dela — muito
            acima estica o jogo longo, muito abaixo tira o desafio. Mas o habitual não é o máximo:
            contam-se à parte as <b>voltas de torneio dos últimos 12 meses</b> à distância de cada tee
            (menos 150 m) — com duas ou mais, essa distância já não é nova. O <b>tee das provas</b> sai
            das marcas de cada prova deste campo na página Provas (o escalão dele na data da prova —
            Sub-14 em 2027); sem provas aqui, da regra geral da FPG para esse escalão. As provas USKids
            não entram: têm os seus tees, por idade. Quando o campo tem o tee das provas, a conclusão é
            sempre a preparação para ele, seja qual for o par do confronto: as provas e as voltas que os
            teus adversários dessas provas (os anos de nascimento do teu escalão, e os que sobem) jogaram
            aqui desse tee no último ano — só voltas reais desse tee —, com os do mesmo escalão no ano
            anterior como referência. Os buracos de alerta assumem
            drive + 2ª pancada configurados acima (par 3 ≤ drive · par 4 ≤ drive+2ª · par 5 ≤ drive+2×2ª).
            A <b>forma no campo</b> usa a <b>mediana</b> ("resultado típico"), não a média — uma
            volta catastrófica não distorce o retrato — e dá prioridade às últimas voltas; o
            desempenho em campos longos usa só os <b>últimos 12 meses</b> (um júnior cresce depressa)
            e mede-se pelas voltas jogadas <b>ao nível do índice ou melhor</b>, não pela média: o índice
            WHS é a média das 8 MELHORES de 20 voltas (o potencial num bom dia) e só ~1 em cada 5 voltas
            se joga ao índice, por isso a média de differential fica sempre acima dele e seria enganadora.
            A recomendação NÃO empurra sempre para o tee longo: a distância abre a porta, mas se o
            <b> saldo for negativo</b> (mais perigos que perdão) ou ele <b>ainda não conhecer o campo</b>,
            aconselha cautela — o tee mais curto e conhecido é a escolha sensata. Se ainda não faz
            bons resultados nem no tee curto deste campo, manda dominá-lo primeiro; se já joga bem o
            tee longo aqui (ou se o tee curto não premia o seu jogo), manda subir. A janela
            Longleaf/USGA (24-28× o drive, dados Trackman da US Kids Golf Foundation + ASGCA) é só
            referência secundária — quando o que ele já joga a ultrapassa, é sinal de que o alcance
            real é maior do que o drive configurado.
          </div>

          <details className="card u-mt-8px">
            <summary className="u-cur-pointer u-fw-700 u-fs-fs-13">
              📐 Porquê 24–28× a distância de drive?
            </summary>
            <div className="u-fs-fs-13 u-lh-1_7 u-mt-10px">
              <p className="u-m-0-0-8px">
                <b>1 — O drive é o factor de escala do saco inteiro.</b> As medições Trackman
                recolhidas pela US Kids Golf Foundation e pela ASGCA mostram que as distâncias dos
                outros tacos são percentagens notavelmente constantes do drive, do profissional de
                tour ao júnior: o ferro 7 anda nos ~65–70% do drive, o wedge nos ~40–50%. Conhecendo
                o drive de um jogador, conhece-se o alcance do jogo todo.
              </p>
              <div className="u-m-0-0-12px u-p-10px-12px u-br-radius u-bg-bg-muted u-bd-1px-solid-border-light">
                <SectionTitle as="div">Distâncias estimadas do saco — drive de {driveM} m</SectionTitle>
                <div className="muted u-fs-fs-12 u-mb-8px">
                  Cada taco como percentagem constante do drive. Atualiza automaticamente
                  quando mudas o <b>Drive (m)</b> no topo da página.
                </div>
                <ClubDistanceTable driveM={driveM} />
              </div>
              <p className="u-m-0-0-8px">
                <b>2 — O multiplicador é a "conta de tacos" de uma volta.</b> Num par 72 medido em
                unidades de drive (D): 10 par 4 ≈ drive + ferro médio ≈ 1,65 D cada; 4 par 5 ≈ drive
                + madeira + approach ≈ 2,3 D cada; 4 par 3 ≈ 0,6 D cada. Somando, uma volta "à
                escala" mede ≈ 24–28 D. Um campo dentro desta janela pede a cada jogador a mesma
                mistura de pancadas que um campo de tour pede a um profissional: fairway com o
                drive, approaches com ferros médios, variedade de tacos.
              </p>
              <p className="u-m-0-0-8px">
                <b>3 — Confere com a realidade.</b> Um profissional de tour com drive de ~260 m joga
                campos de ~6.600 m (ratio ≈ 25×); um scratch amador com 220 m joga ~5.700 m (≈ 26×).
                Abaixo da janela, todos os approaches viram wedges — não se treinam ferros médios
                nem madeiras e o desafio desaparece. Acima, o jogador não chega aos greens em
                regulação, força o swing para ganhar metros que não tem e joga na defensiva — é aí
                que a USGA documenta perda de confiança e de desenvolvimento.
              </p>
              <p className="muted u-m-0">
                Nota: as tabelas Longleaf implicam ~22–26× (o ratio cresce ligeiramente com o
                drive); o Tee It Forward da USGA/PGA usa ~28×. A janela 24–28× usada nesta página é
                a síntese das duas referências.
              </p>
              <div className="u-mt-10px u-d-flex u-fd-column u-gap-4px u-fs-fs-12">
                <ExtLink href="http://www.longleafteesystem.com/">↗ Longleaf Tee System (US Kids Golf Foundation + ASGCA)</ExtLink>
                <ExtLink href="https://tournaments.uskidsgolf.com/play-and-learn/forward-tees/forward-tee-yardages">↗ U.S. Kids Golf — Forward Tee Yardages</ExtLink>
                <ExtLink href="https://www.usga.org/content/usga/home-page/course-care/green-section-record/61/issue-06/forward-tees-for-the-future.html">↗ USGA — Forward Tees for the Future</ExtLink>
                <ExtLink href="https://www.usga.org/content/usga/home-page/course-care/green-section-record/61/issue-11/helping-golfers-choose-their--best-tees--.html">↗ USGA — Helping Golfers Choose Their "Best Tees"</ExtLink>
                <ExtLink href="https://pdf.pgalinks.com/p-g-a/Tee_It_Forward_Guidelines.pdf">↗ PGA/USGA — Tee It Forward Guidelines (PDF)</ExtLink>
              </div>
            </div>
          </details>

          <details className="card u-mt-8px">
            <summary className="u-cur-pointer u-fw-700 u-fs-fs-13">
              📊 Porquê contamos voltas ao nível do índice — e não a média?
            </summary>
            <div className="u-fs-fs-13 u-lh-1_7 u-mt-10px">
              <p className="u-m-0-0-8px">
                <b>1 — O índice de handicap é potencial, não média.</b> No World Handicap System, o
                índice é a <b>média das 8 melhores</b> de entre as últimas 20 voltas (cada uma
                ajustada à dificuldade do campo). Mede o que o jogador é capaz de fazer <i>num bom
                dia</i> — de propósito, não o que faz em média. Um jogador "irregular" carrega um
                índice mais baixo do que o seu score médio sugeriria.
              </p>
              <p className="u-m-0-0-8px">
                <b>2 — Por isso só se joga ao índice ~1 em cada 5 voltas.</b> O WHS assume que um
                jogador iguala ou bate o seu índice cerca de <b>20% das vezes</b>. As outras 4 em 5
                voltas ficam acima — é o esperado, não um sinal de mau jogo. Consequência: a
                <b> média</b> de score differential de um jogador anda sempre vários pontos
                <i> acima</i> do índice (um índice ~10 tem médias na casa dos 14–15).
              </p>
              <p className="u-m-0-0-8px">
                <b>3 — Logo, comparamos as voltas certas.</b> Para saber se ele aguenta um
                comprimento, citar a "média de differential" seria enganador — pareceria mau quando
                é perfeitamente normal. Em vez disso contamos as voltas jogadas <b>ao nível do índice
                ou melhor</b> (as que efetivamente formam o handicap) e o <b>melhor differential</b>
                do período. Se essas voltas de qualidade aparecem tanto — ou mais — nos campos
                longos, é prova de que o comprimento não lhe tira nível.
              </p>
              <p className="muted u-m-0">
                Nota: tudo isto é medido nos <b>últimos 12 meses</b>, porque um júnior cresce
                depressa e o que fazia há mais de um ano já não representa o jogo de hoje.
              </p>
              <div className="u-mt-10px u-d-flex u-fd-column u-gap-4px u-fs-fs-12">
                <ExtLink href="https://www.usga.org/content/usga/home-page/handicapping/world-handicap-system/topics/handicap-index-calculation.html">↗ USGA — The Handicap Index Calculation (8 melhores de 20)</ExtLink>
                <ExtLink href="https://www.randa.org/en/roh/the-rules-of-handicapping/rule-5">↗ R&A — Rules of Handicapping, Rule 5</ExtLink>
                <ExtLink href="https://www.nationalclubgolfer.com/whs/odds-of-beating-your-handicap/">↗ National Club Golfer — odds de bater o teu handicap (~1 em 5)</ExtLink>
              </div>
            </div>
          </details>
        </>
      )}
    </>
  );
}
