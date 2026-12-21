/**
 * AllRoundsScorecardLB.tsx — All-rounds combined scorecard leaderboard
 *
 * Os dados vêm do useAllRoundsData; a tabela é a ScorecardLeaderboard partilhada
 * (as mesmas linhas de metros/S.I./Par, cores e ordenação) e a barra de filtros
 * é a RowsFilterBar. Dois modos: agrupado (as voltas de cada jogador seguidas)
 * e independente (uma linha por volta).
 */
import React, { useMemo, useState } from "react";
import type { EscLookup } from "../utils/playerUtils";
import type { Player, Tournament, ScorecardOptions } from "../data/fpgTypes";
import { resolveEsc, computeSD, isRoundInProgress, playerDob } from "../data/fpgUtils";
import { birthCells, birthFieldsOf } from "./BirthCells";
import { ToggleChip } from "./FilterField";
import { fmtHcp, fmtDobPt } from "../utils/format";
import { lugaresEmpatados, rotuloLugar } from "../utils/classificacao";
import { clubesSaoPaises } from "../utils/clubePais";
import SortableHdr from "./SortableHdr";
import EmptyState from "./EmptyState";
import { nomeNaTabela, destaqueDaLinha } from "./NomeNaTabela";
import { ScorecardLeaderboard, type ScorecardRow } from "./ScorecardLeaderboard";
import { RowsFilterBar } from "./PlayerFilterBar";
import { SDPill, type PlayersDB } from "./tournamentPrimitives";
import { useFedBirthdates } from "./InscricoesComponents";
import {
  useAllRoundsData,
  type ComputeRoundSD,
  type RdData,
} from "../hooks/useAllRoundsData";
import TabRow from "./TabRow";
import { MUTED } from "./tableCells";
import TeeSwatch from "./TeeSwatch";

export function AllRoundsScorecardLB({
  tournament,
  escLookup,
  playersDB,
  options,
}: {
  tournament: Tournament;
  escLookup: EscLookup;
  playersDB: PlayersDB;
  options?: ScorecardOptions;
}) {
  // Como no ScorecardLB: com HCP nos dados, a coluna aparece.
  const hideHCP = (options?.hideHCP ?? false) && !tournament.players.some((p) => p.hcpExact != null);
  const hideSD = options?.hideSD ?? false;
  const showAge = options?.showAge ?? false;
  const startHole = options?.startHole ?? 1;
  const nameDecorator = options?.nameDecorator;
  const noPlayerLink = options?.noPlayerLink;
  const clubesPaises = clubesSaoPaises(tournament.players);

  // SD de cada ronda: o oficial da FPG ou, sem ele, o calculado com o HCP da
  // inscrição (ver computeSD).
  const fpgComputeSD: ComputeRoundSD = useMemo(() => {
    return (player, capped, rs, _ref, gross) => computeSD({
      ...player,
      sd: undefined,
      roundScores: [rs],
      scores: capped,
      par: rs.pars,
      si: rs.si,
      courseRating: rs.courseRating,
      slope: rs.slope,
      // ⚠ PCC é POR RONDA (por dia de jogo) — nunca cair no do jogador, que
      // vem da R1 via normalizePlayer: aplicava o PCC do dia 1 aos dias
      // seguintes ainda sem PCC publicado (visto no Amendoeira 2026 R2).
      pcc: rs.pcc,
      nholes: rs.pars?.length,
      grossTotal: gross,
    }, tournament.date).sd;
  }, [tournament.date]);

  const fedBirthdates = useFedBirthdates();
  const resolveEscFn = useMemo(
    () => (p: Player) => resolveEsc(p, escLookup, { tournamentDate: tournament.date, playersDB, fedBirthdates }) || tournament.escalao || "",
    [escLookup, tournament.escalao, tournament.date, playersDB, fedBirthdates],
  );

  const d = useAllRoundsData({
    tournament,
    computeRoundSD: fpgComputeSD,
    resolveEsc: resolveEscFn,
    playersDB,
  });

  const {
    par, si, meters, teeMeters, hasSI, hasMeters, playedRounds, parTot,
    gDisplayed: gDisplayedTodos, displayed: displayedTodos, allGrouped,
    groupMode, setGroupMode, showSC, setShowSC,
    filter, setFilter,
    sortKey, sortDir, toggleSort,
  } = d;

  /* Marca de tee — só o quadrado colorido (substitui a coluna de clube no scorecard) */
  function TeeLabel({ tee }: { tee?: string }) {
    if (!tee) return MUTED;
    return <TeeSwatch tee={tee} size="md" title={tee} />;
  }

  /** Pill de idade (coluna IDADE) — tooltip com a DOB completa quando existe. */
  function AgePill({ age, dob }: { age: number | null; dob: string | null }) {
    if (age == null || age < 0) return MUTED;
    const d = fmtDobPt(dob);
    return (
      <span className={"p p-sm u-bg-bg-muted u-c-text-2 u-border-color-transparent" + (d ? " u-cur-help" : "")} title={d ? `Nascido a ${d}` : undefined}>{age}a</span>
    );
  }

  // Ano de nascimento (Mariana, 04/12/2026: «quero tambem que nos scorecards me metas o ano de
  // nascimento dos jogadores») — a mesma pílula da coluna «Nasc.» do Resumo (BirthCells), só o ano.
  const nascOf = (p: Player) => birthCells({ dob: playerDob(p, { playersDB, fedBirthdates }), showDate: false, ...birthFieldsOf(p) }, tournament.date);
  const showNasc = tournament.players.some((p) => {
    const b = nascOf(p);
    return b.nasc !== MUTED;
  });
  const prefixCols = (showAge ? 1 : 0) + (showNasc ? 1 : 0) + 1 + (hideHCP ? 0 : 1) + 1; // IDADE · Nasc. · Tee · HCP · Rnd
  const postCols = (hideSD ? 0 : 1) + 4; // SD(opcional) 🦅 🐦 Par ■

  type Line = {
    player: Player; age: number | null; dob: string | null; teeName?: string;
    hcp: number | null; hcpEst?: boolean; isWD: boolean; pos: number | null;
  };
  // Empatados todos com «T17», como no livescoring (rotuloLugar, utils/classificacao).
  const posStr = (r: Line, empatados: ReadonlySet<number>) => (r.isWD ? "WD" : r.pos != null ? rotuloLugar(r.pos, empatados) : "–");
  // O nome com a peça da volta (bandeira, ficha, seta do Kids 2, sexo) — escrito aqui à mão ficava
  // sem bandeira (04/12/2026, ela: «aqui nos scorecards não está a mostrar a bandeira junto ao nome»).
  const nameOf = (r: Line) => nomeNaTabela(r.player, { playersDB, clubesSaoPaises: clubesPaises, noPlayerLink, nameDecorator });
  /** Linha de separação (a mesma do ScorecardLeaderboard): classe a juntar às células. */
  const sepCls = (sep?: "strong" | "light") => sep === "strong" ? " u-bt-2px-solid-border" : sep === "light" ? " u-bt-1px-solid-border-light" : "";
  /** Células entre o nome e o ±: IDADE · Tee · HCP · Rnd. Nas voltas seguintes
   *  do mesmo jogador (modo agrupado) só o HCP e a volta se repetem. */
  const prefixCells = (r: Line, rdLabel: string, first: boolean, sep?: "strong" | "light") => (
    <>
      {showAge && <td className={"lb-age u-ta-center" + sepCls(sep)}>{first ? <AgePill age={r.age} dob={r.dob} /> : ""}</td>}
      {showNasc && (() => { const b = nascOf(r.player); return <td className={"lb-age u-ta-center" + sepCls(sep)} title={first ? b.tip || undefined : undefined}>{first ? b.nasc : ""}</td>; })()}
      <td className={"lb-club" + sepCls(sep)}>{first ? <TeeLabel tee={r.teeName} /> : ""}</td>
      {!hideHCP && (
        <td className={"lb-hcp" + (first ? "" : " u-c-text-muted") + sepCls(sep)}>
          {r.hcpEst ? <span className="est-value">{fmtHcp(r.hcp)}</span> : fmtHcp(r.hcp)}
        </td>
      )}
      <td className={"lb-tee fw-600 fs-10 c-muted" + sepCls(sep)}>{rdLabel}</td>
    </>
  );
  const postCells = (rd: RdData, hcp: number | null, sep?: "strong" | "light") => (
    <>
      {!hideSD && (
        <td className={"lb-sd" + sepCls(sep)}>
          {rd.sd != null ? <SDPill sd={rd.sd} hcp={hcp} est={tournament._sdEstimate} /> : MUTED}
        </td>
      )}
      <td className={"lb-eag" + sepCls(sep)}>{rd.eags || ""}</td>
      <td className={"lb-bird" + sepCls(sep)}>{rd.birds || ""}</td>
      <td className={"lb-par-stat" + sepCls(sep)}>{rd.pars || ""}</td>
      <td className={"lb-bog" + sepCls(sep)}>{rd.bogs || ""}</td>
    </>
  );

  // «✓ Só quem acabou» (Mariana, 04/12/2026) — o mesmo botão do Resumo e da volta: ao vivo,
  // esconde quem ainda vai a meio da volta de hoje; os lugares ficam os do campo todo.
  const [soAcabados, setSoAcabados] = useState(false);
  const acabouHoje = (p: Player): boolean => {
    const rs = (p.roundScores || []).find((r) => r.round === tournament._openRound);
    return !!rs && (rs.gross ?? 0) > 0 && !isRoundInProgress(rs);
  };
  const vivos = tournament._openRound != null ? allGrouped.filter((r) => !r.isWD) : [];
  const nAcabados = vivos.filter((r) => acabouHoje(r.player)).length;
  const temEmCurso = nAcabados < vivos.length;
  const filtra = soAcabados && temEmCurso;
  const gDisplayed = filtra ? gDisplayedTodos.filter((r) => acabouHoje(r.player)) : gDisplayedTodos;
  const displayed = filtra ? displayedTodos.filter((r) => acabouHoje(r.player)) : displayedTodos;

  const rows: ScorecardRow[] = useMemo(() => {
    if (groupMode) {
      // ── Agrupado: as voltas de cada jogador seguidas, a 1ª com o nome ──
      const empG = lugaresEmpatados(gDisplayedTodos.filter((r) => !r.isWD).map((r) => r.pos));
      return gDisplayed.flatMap((row, playerIdx) => {
        const playerBg = playerIdx % 2 === 0 ? undefined : "var(--bg-muted)";
        const firstRi = row.rds.findIndex((r) => r != null);
        return row.rds.flatMap((rd, ri): ScorecardRow[] => {
          if (rd == null) return [];
          const first = ri === firstRi;
          const bg = first ? playerBg
            : playerBg ? "color-mix(in srgb,var(--bg-muted) 60%,transparent)" : "var(--bg-stripe)";
          const sep = first && playerIdx > 0 ? "strong" as const : undefined;
          return [{
            key: `${row.key}:${ri}`, fedCode: row.fed,
            // Manuel e portugueses destacados em todas as voltas do jogador, como na volta.
            ...destaqueDaLinha(row.player),
            pos: first ? posStr(row, empG) : "",
            gross: rd.gross, toPar: rd.toPar, scores: rd.scores,
            holePars: rd.holePars.length ? rd.holePars : par,
            rowBg: bg, stickyBg: bg, groupSep: sep,
            nameContent: first ? nameOf(row) : <span className="muted fs-10 u-pl-8px">↳</span>,
            prefixCells: prefixCells(row, `R${ri + 1}`, first, sep),
            postScorecardCells: postCells(rd, row.hcp, sep),
          }];
        });
      });
    }
    // ── Independente: uma linha por volta ──
    const empI = lugaresEmpatados(displayedTodos.filter((r) => !r.isWD).map((r) => r.pos));
    return displayed.map((row, idx): ScorecardRow => {
      const bg = idx % 2 === 0 ? undefined : "var(--bg-muted)";
      const sep = idx > 0 ? "light" as const : undefined;
      return {
        key: row.key, fedCode: row.fed,
        ...destaqueDaLinha(row.player),
        pos: posStr(row, empI),
        gross: row.rd.gross, toPar: row.rd.toPar, scores: row.rd.scores,
        holePars: row.rd.holePars.length ? row.rd.holePars : par,
        rowBg: bg, stickyBg: bg, groupSep: sep,
        nameContent: nameOf(row),
        prefixCells: prefixCells(row, row.rdLabel, true, sep),
        postScorecardCells: postCells(row.rd, row.hcp, sep),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupMode, gDisplayed, displayed, par, showAge, showNasc, fedBirthdates, hideHCP, hideSD, nameDecorator, noPlayerLink, playersDB, clubesPaises]);

  if (!tournament.players.length) return <EmptyState size="sm" message="Sem dados." />;

  const hdr = (k: string, cls: string, label: React.ReactNode) =>
    <SortableHdr k={k} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className={cls}>{label}</SortableHdr>;
  // As chaves do hook (topar · h0..h17 · out · in) no vocabulário da tabela partilhada.
  const activeSortKey = sortKey === "topar" ? "toPar" : sortKey === "out" ? "f9" : sortKey === "in" ? "b9"
    : /^h\d+$/.test(sortKey) ? `hole:${sortKey.slice(1)}` : sortKey;

  return (
    <ScorecardLeaderboard
      par={par}
      si={hasSI ? si : undefined}
      teeMeters={hasMeters ? (teeMeters.length ? teeMeters : [{ teeName: "", meters }]) : undefined}
      rows={rows}
      startHole={startHole}
      showScorecard={showSC}
      onToggleScorecard={() => setShowSC((v) => !v)}
      metaLine={
        <span className="muted fs-11 u-d-inline-flex u-ai-center u-gap-8px">
          <span>
            {groupMode ? gDisplayed.length : displayed.length} {groupMode ? "jogadores" : "scorecards"} · {playedRounds}R{parTot > 0 ? ` · Par ${parTot}` : ""}
          </span>
          <TabRow<boolean> className="seg-sm" active={groupMode} onChange={setGroupMode}
            tabs={[{ key: true, label: "Agrupado" }, { key: false, label: "Independente" }]} />
        </span>
      }
      filterBar={
        <>
          {temEmCurso && (
            <div className="filter-bar">
              <ToggleChip checked={soAcabados} onChange={setSoAcabados}
                label={`✓ Só quem acabou (${nAcabados})`}
                title="Esconde quem ainda está a jogar a volta de hoje; os lugares são os do campo todo" />
            </div>
          )}
          <RowsFilterBar rows={allGrouped} filter={filter} onChange={setFilter} total={allGrouped.length} playersDB={playersDB} />
        </>
      }
      parLabelColSpan={prefixCols}
      prefixHeaderCells={
        <>
          {showAge && hdr("age", "lb-age", "IDADE")}
          {showNasc && hdr("age", "lb-age", "Nasc.")}
          {hdr("tee", "lb-club", "Tee")}
          {!hideHCP && hdr("hcp", "lb-hcp", "HCP")}
          <th className="lb-tee fs-10 c-muted fw-600">Rnd</th>
        </>
      }
      postScorecardColCount={postCols}
      postScorecardHeaderCells={
        <>
          {!hideSD && <th className="lb-sd">SD</th>}
          {hdr("eag", "lb-eag", "🦅")}
          {hdr("bird", "lb-bird", "🐦")}
          {hdr("par", "lb-par-stat", "Par")}
          {hdr("bog", "lb-bog", "■")}
        </>
      }
      onSortName={() => toggleSort("name")}
      onSortToPar={() => toggleSort("topar")}
      onSortGross={() => toggleSort("gross")}
      onSortHole={(i) => toggleSort(`h${i}`)}
      onSortF9={() => toggleSort("out")}
      onSortB9={() => toggleSort("in")}
      activeSortKey={activeSortKey}
      activeSortDir={sortDir}
    />
  );
}
