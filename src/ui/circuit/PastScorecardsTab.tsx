/**
 * src/ui/circuit/PastScorecardsTab.tsx — a aba «Scorecards anteriores» em todos
 * os torneios (04/11/2026, Mariana: «este tab dos scorecards anteriores… também
 * podia aparecer sempre»). Era só do Kids 2 (histórico USKids); aqui monta as
 * edições a partir das MESMAS entradas irmãs das «Edições anteriores» (o shell
 * pelo `editionKey`, a /FPG pelo seu índice) e desenha a mesma tabela
 * (`HistoricScorecardsView`): top-N de cada edição, buraco a buraco, Agrupado
 * ou Independente, e a ecléctica.
 */
import { useEffect, useState } from "react";
import { compareNullsLast } from "../../hooks/useSort";
import { isNoCardGross } from "../../data/intlCommon";
import type { Tournament as FPGTournament, Player as FPGPlayer } from "../../data/fpgTypes";
import { computeRoundSDs, playerDob } from "../../data/fpgUtils";
import type { BirthInfo } from "../BirthCells";
import { loadFedBirthdates } from "../InscricoesComponents";
import type { CircuitDivision, CircuitEntry } from "./types";
import { matchDivision, entryDivisions } from "./pastEditions";
import {
  HistoricScorecardsView, tallyHoles,
  type Edition, type PlayerCard, type PlayerRound,
} from "../../pages/kids/HistoricScorecardsTab";
import LoadingState from "../LoadingState";
import EmptyState from "../EmptyState";
import { fmtMonthYear } from "../../utils/format";
import { parsePos } from "../../utils/classificacao";
import { MIN_GROSS_9H, MIN_GROSS_18H } from "../../data/uskids/memberHistory";
import { soma, somaDe } from "../../utils/mathUtils";

/** Menos do que isto não é um field (como no Kids 2). */
const MIN_FIELD = 3;

/** Nascimento de um jogador numa edição, para a coluna «Idade»: a data do
 *  federado (federados-lite, como as outras tabelas — `playerDob`) ou a da fonte;
 *  sem data, o ano — o da fonte, ou o que a idade da FPG dá. A FPG publica a idade
 *  que se faz NESSE ANO, não a do dia (ver `Player.age`): nunca se mostra como a
 *  idade no dia da prova (10/12/2026 — o Santiago Dias, nascido a 29/05/2012,
 *  aparecia com 14 anos no Morgado de 17/01/2026, e tinha 13). */
export function nascimentoNaEdicao(p: FPGPlayer, date: string | null, fedBirthdates?: Map<string, string>): BirthInfo {
  const ano = Number(String(date ?? "").slice(0, 4)) || null;
  return {
    dob: playerDob(p, { fedBirthdates }) ?? p.identity?.dob ?? null,
    birthYear: p.identity?.birthYear ?? (typeof p.age === "number" && ano ? ano - p.age : null),
  };
}

/** Uma edição (Tournament no formato FPG) → `Edition` da tabela: só os que
 *  jogaram todas as voltas, com os buracos de cada uma. Null sem cartões. */
export function editionFromTournament(
  t: FPGTournament,
  meta: { id: string; year: number; name?: string | null; course?: string | null; date?: string | null },
  fedBirthdates?: Map<string, string>,
): Edition | null {
  const date = meta.date || t.date || null;
  const comCartao = (t.players || []).filter((p) => (p.roundScores || []).some((r) => (r.scores || []).filter((x) => x > 0).length >= 9));
  if (!comCartao.length) return null;
  const ref = comCartao[0].roundScores!.find((r) => (r.scores || []).length) ?? comCartao[0].roundScores![0];
  const hpr = (ref.pars?.length || ref.scores?.length || 18) <= 9 ? 9 : 18;
  const is9 = hpr === 9;
  const par = ref.pars?.length ? ref.pars.slice(0, hpr) : null;
  const parOk = par && par.length === hpr && par.every((v) => v > 0) ? par : null;
  const parPerRound = parOk ? soma(parOk) : 0;
  const metersPerHole = ref.meters?.length ? ref.meters.slice(0, hpr).map((m) => m || 0) : null;
  const meters = metersPerHole ? soma(metersPerHole) || undefined : undefined;
  const minGross = is9 ? MIN_GROSS_9H : MIN_GROSS_18H;

  const players: PlayerCard[] = [];
  let nRoundsMax = 0;
  for (const p of comCartao) {
    const rds: PlayerRound[] = [];
    let total = 0;
    // SD de cada volta pela regra única (oficial → AGS com o HCP → pelo gross, sem Net Double Bogey).
    const sds = computeRoundSDs(p, date);
    (p.roundScores || []).forEach((r, i) => {
      const strokes = (r.scores || []).slice(0, hpr);
      const gross = r.gross || somaDe(strokes, b => (b || 0));
      if (!(gross >= minGross) || isNoCardGross(gross)) return;
      const t9 = tallyHoles(strokes, r.pars?.length ? r.pars : parOk);
      rds.push({
        rn: r.round || i + 1, gross, strokes,
        toPar: parPerRound ? gross - parPerRound : 0,
        birds: t9.birds, pars: t9.pars, bogeys: t9.bogeys, worse: t9.worse,
        out: somaDe(strokes.slice(0, 9), b => (b || 0)),
        inn: is9 ? 0 : somaDe(strokes.slice(9, 18), b => (b || 0)),
        sd: sds[i] ?? null,
      });
      total += gross;
    });
    if (!rds.length) continue;
    rds.sort((a, b) => a.rn - b.rn);
    nRoundsMax = Math.max(nRoundsMax, rds.length);
    // Lugar pela regra única («T4» → 4 — um empatado ficava sem lugar oficial).
    const pos = parsePos(p.pos);
    players.push({
      memberId: String(p.fed || p.fedCode || p.name),
      name: p.name,
      country: p.identity?.countryIso || "",
      birth: nascimentoNaEdicao(p, date, fedBirthdates),
      officialPlace: pos,
      total,
      rounds: rds,
    });
  }
  const completos = players.filter((pl) => pl.rounds.length === nRoundsMax);
  if (completos.length < MIN_FIELD) return null;
  completos.sort((a, b) => compareNullsLast(a.officialPlace, b.officialPlace, 1) || a.total - b.total);
  return {
    tcode: meta.id,
    name: meta.name || t.name,
    year: String(meta.year),
    date,
    course: meta.course || t.campo || undefined,
    par: parOk,
    metersPerHole,
    parPerRound,
    parF9: parOk ? soma(parOk.slice(0, 9)) : 0,
    parB9: parOk && !is9 ? soma(parOk.slice(9, 18)) : 0,
    holesPerRound: hpr,
    is9,
    nRoundsMax,
    fieldSize: completos.length,
    meters,
    sdEstimate: t._sdEstimate,
    players: completos,
  };
}

/** A aba: as edições ANTERIORES (todas as irmãs menos a de hoje), mais
 *  recente primeiro, no escalão correspondente. */
export function CircuitPastScorecardsTab({ editions, division, currentId, match = matchDivision }: {
  editions: CircuitEntry[];
  division: string;
  currentId?: string | null;
  match?: (divisions: CircuitDivision[], label: string) => CircuitDivision | null;
}) {
  const [state, setState] = useState<{ loading: boolean; eds: Edition[] }>({ loading: true, eds: [] });
  useEffect(() => {
    let alive = true;
    setState({ loading: true, eds: [] });
    (async () => {
      const anteriores = editions.filter((e) => e.id !== currentId);
      const [fedBirthdates, loaded] = await Promise.all([
        loadFedBirthdates(),
        Promise.all(anteriores.map(async (e) => {
          try { return { e, divs: await entryDivisions(e) }; } catch { return { e, divs: [] as CircuitDivision[] }; }
        })),
      ]);
      const eds: { ed: Edition; stamp: string }[] = [];
      for (const { e, divs } of loaded) {
        const dv = match(divs, division);
        if (!dv?.results) continue;
        const ed = editionFromTournament(dv.results, { id: e.id, year: e.year ?? 0, name: e.name, course: dv.results.campo || e.course, date: e.dateStart }, fedBirthdates);
        if (ed) eds.push({ ed, stamp: e.dateStart || String(e.year ?? 0) });
      }
      eds.sort((a, b) => (b.stamp < a.stamp ? -1 : b.stamp > a.stamp ? 1 : 0));
      // Várias edições no mesmo ano, ou do ano da prova de hoje (as etapas do
      // Drive no mesmo campo): o mês e o ano na coluna «Ano», senão confundem-se.
      const porAno = new Map<string, number>();
      for (const x of eds) porAno.set(x.ed.year, (porAno.get(x.ed.year) ?? 0) + 1);
      const anoHoje = String(editions.find((e) => e.id === currentId)?.year ?? "");
      for (const x of eds) if (((porAno.get(x.ed.year) ?? 0) > 1 || x.ed.year === anoHoje) && /^\d{4}-\d{2}/.test(x.stamp)) x.ed.year = fmtMonthYear(x.stamp);
      if (alive) setState({ loading: false, eds: eds.map((x) => x.ed) });
    })();
    return () => { alive = false; };
  }, [editions, division, currentId, match]);

  if (state.loading) return <LoadingState message="A carregar os scorecards das edições anteriores…" />;
  if (!state.eds.length) return <EmptyState size="md" message="Sem scorecards buraco a buraco nas edições anteriores." />;
  return <HistoricScorecardsView editions={state.eds} />;
}
