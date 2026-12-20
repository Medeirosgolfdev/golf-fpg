/**
 * src/pages/drive/driveSerie.tsx — a série «🏁 Drive» da /FPG (Drive Tour, Drive
 * Challenge e Circuito Portugal Golf, o antigo AQUAPOR).
 *
 * Desde 20/12/2026 vive DENTRO da FPGPage (Mariana: «não gosto de como ele está a navegar
 * diferente, tem de ser incluído totalmente no FPG»): a mesma página, a mesma barra e a
 * mesma lista; aqui ficam só as peças próprias do Drive — os filtros (séries, anos, ★
 * Manuel, zonas, «Classificação» por escalão), as entradas filtradas, a «Época», as
 * «Equipas» das Finais e o caminho do URL. Até então era a DrivePage, página à parte.
 *
 * URL (decisão A, `src/data/drive/driveUrl.ts`): a lista em `/FPG/drive`, o torneio aberto
 * NA SÉRIE em `/FPG/drive/torneio/{ccode}-{tcode}` e os filtros na query. As mesmas provas
 * abrem também no «Todos» (`/FPG/torneio/…`), com o mesmo detalhe (`comDetalheDoDrive`,
 * `useDriveRegras`).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import TabRow from "../../ui/TabRow";
import FilterPillRow from "../../ui/FilterPillRow";
import { ToolbarSep } from "../../ui/Toolbar";
import { ToggleChip } from "../../ui/FilterField";
import ExtLink from "../../ui/ExternalLink";
import TeamStrokeStandings from "../../ui/circuit/TeamStrokeStandings";
import { useMasterDetail } from "../../hooks/useMasterDetail";
import type { CircuitConfig, CircuitDivision, CircuitEntry } from "../../ui/circuit/types";
import type { Tournament } from "../../ui/driveTypes";
import { buildDriveEquipas } from "../../data/teamStroke";
import { DRIVE_ROUTE } from "../../utils/format";
import { driveSeasonRender, SERIE_LABELS } from "./driveEpoca";
import { driveCalendar } from "../../data/drive/driveCalendar";
import { buildDriveEntries, DRIVE_CONFIG } from "../../data/drive/driveCircuitData";
import { availEscaloes, countEvents, divisaoDoQuadro, driveEntriesByEsc, resolveEscForTournament, uniquePC } from "../../data/drive/driveSub12";
import { driveDefaultYear, driveEntradaPorOmissao, filterDriveSource } from "../../data/drive/driveSource";
import {
  driveDivTkey, driveFiltersForTkey, driveTournamentMatches, driveQueryString, driveRepDivision, legacyDriveT, parseDriveQuery,
  resolveDriveTkey, type DriveUrlState,
} from "../../data/drive/driveUrl";
import { DRIVE_REGIONS } from "../../data/drive/driveRegions";
import type { DriveDados } from "../../data/drive/useDriveData";

/** Os escalões da «Classificação» do Drive. */
const ESCALOES_DRIVE = ["Sub 10", "Sub 12", "Sub 14", "Sub 16", "Sub 18", "Absoluto", "Sénior"];

/** O detalhe de cada divisão em DADOS (o shell monta o TournamentDetail): a identidade
 *  do Drive e, nas Finais, a aba «Equipas». Igual na série Drive e no «Todos». */
export function comDetalheDoDrive(ents: CircuitEntry[], d: Pick<DriveDados, "equipasIdx" | "escLookup" | "pdb">): CircuitEntry[] {
  for (const e of ents) {
    for (const dv of e.divisions ?? []) {
      const t = dv.results;
      if (!t) continue;  // as divisões do Drive trazem sempre `results`
      const eqData = d.equipasIdx[`${t.ccode}-${t.tcode}`];
      dv.detail = {
        escLookup: d.escLookup, playersDB: d.pdb,
        extraTabs: eqData ? [{ key: "equipas", label: "Equipas", content: <TeamStrokeStandings model={buildDriveEquipas(eqData)}
          footnote={<>Fonte: <ExtLink href={eqData.fonte}>PDF «Resultados» da FPG</ExtLink>.</>} /> }] : undefined,
      };
    }
  }
  return ents;
}

/** O que o shell precisa para as abas próprias do Drive: a «Época» (grelha jogador ×
 *  etapa, `driveEpoca.tsx`) e as edições anteriores dos quadros do Circuito Portugal
 *  Golf (no AQUAPOR, até 2026, o quadro sai do torneio de todos pelo sexo e escalão). */
export function useDriveRegras(d: DriveDados, classEsc: string[]) {
  const { data, pdb, escLookup, temporalEscLookup, fedBirthdates, fedGenders, allSrc } = d;
  const seasonRender = useMemo(() => data ? driveSeasonRender({
    expanded: data.tournaments, pdb, escLookup, temporal: temporalEscLookup, fedBirthdates, fedGenders,
    classEsc,
    calendar: (s, y) => driveCalendar(allSrc, s, y),
  }) : undefined, [data, pdb, escLookup, temporalEscLookup, fedBirthdates, fedGenders, classEsc, allSrc]);
  const matchDivision = useCallback((divs: CircuitDivision[], label: string) =>
    divisaoDoQuadro(divs, label, (p, t) => resolveEscForTournament(p, t, escLookup, pdb, temporalEscLookup, fedBirthdates)),
  [escLookup, pdb, temporalEscLookup, fedBirthdates]);
  return { seasonRender, matchDivision };
}

export interface DriveSerie {
  entries: CircuitEntry[];
  config: CircuitConfig;
  loading: boolean;
  selectedId: string;
  selectedDivKey?: string;
  onSelectEntry: (e: CircuitEntry) => void;
  onSelectDivision: (e: CircuitEntry, d: CircuitDivision) => void;
  /** Na barra, a seguir aos separadores da /FPG: séries, anos e ★ Manuel. */
  filtros: React.ReactNode;
  trail: React.ReactNode;
  /** Por baixo da barra: zonas e «Classificação» por escalão. */
  below: React.ReactNode;
}

/** A série Drive aberta na FPGPage. `ativa` = é a série escolhida (só então o URL é
 *  dela: abrir o torneio por omissão, resolver deep-links); `urlTkey` = o torneio de
 *  `/FPG/drive/torneio/{tkey}`. */
export function useDriveSerie(d: DriveDados, ativa: boolean, urlTkey: string | undefined): DriveSerie {
  const { data, pdb, escLookup, temporalEscLookup, fedBirthdates, allSrc, loading, allLoaded, admissionsReady, equipasIdx } = d;
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const md = useMasterDetail();
  const st = useMemo(() => parseDriveQuery(searchParams), [searchParams]);
  const tabParam = searchParams.get("tab");
  const legacyT = searchParams.get("t");
  const { series, manuel: filterManuel, region: regionFilter, esc: escFilter } = st;
  /** Muda filtros. Com `keepTkey` o torneio aberto fica (se deixar de estar visível, o
   *  shell abre o mais recente); sem ele volta-se a /FPG/drive. */
  const go = useCallback((patch: Partial<DriveUrlState>, keepTkey = true) => {
    const pathname = keepTkey && urlTkey ? location.pathname : DRIVE_ROUTE;
    navigate({ pathname, search: driveQueryString({ ...st, ...patch }) }, { replace: true });
  }, [navigate, location.pathname, urlTkey, st]);
  /** Abre um torneio (tkey canónico); a aba fica só na aterragem (sem tkey). */
  const goTkey = useCallback((tk: string | null) => {
    if (!tk) return;
    const pathname = `${DRIVE_ROUTE}/torneio/${tk}`;
    if (pathname === location.pathname) return;
    navigate({ pathname, search: driveQueryString(st, urlTkey ? null : tabParam) }, { replace: true });
  }, [navigate, location.pathname, st, urlTkey, tabParam]);

  const ofSeries = useCallback((sr: DriveUrlState["series"]) =>
    allSrc.filter(t => sr === "all" || (t.series || "tour") === sr), [allSrc]);
  // Anos da série: os dos torneios com resultados (sem as sub-rondas expandidas) e os
  // dos que só têm inscrições (a época seguinte já anunciada).
  const yearsOf = useCallback((sr: DriveUrlState["series"]) => {
    const s = new Set<string>();
    for (const t of data?.tournaments ?? []) {
      if ((sr === "all" || t.series === sr) && (!t._roundLabel || t._roundLabel === "Resumo")) {
        const y = t.date?.split("-")[0];
        if (y) s.add(y);
      }
    }
    for (const t of ofSeries(sr)) { const y = t.date?.slice(0, 4); if (y) s.add(y); }
    return [...s].sort((a, b) => b.localeCompare(a));
  }, [data, ofSeries]);
  const availYears = useMemo(() => yearsOf(series), [yearsOf, series]);
  // Ano do URL só se existir na série; por omissão o do torneio mais recente com gente
  // (driveDefaultYear) — o mesmo que o filterDriveSource usa para a lista.
  const yearFilter = st.year && (availYears.length === 0 || availYears.includes(st.year)) ? st.year : null;
  const activeYear = yearFilter ?? driveDefaultYear(ofSeries(series)) ?? availYears[0] ?? null;

  const entries = useMemo(() => {
    if (allSrc.length === 0) return [];
    const src = filterDriveSource(allSrc, { series, year: yearFilter, region: regionFilter });
    let ents = buildDriveEntries(src);
    // ★ Manuel e a «Classificação» por escalão (decisão H: no Tour/AQUAPOR fica cada
    // torneio só com esse escalão, em cópias com as posições refeitas; no Challenge, os
    // eventos com esse escalão).
    if (filterManuel) ents = ents.filter(e => e.hasManuel);
    if (escFilter.length > 0) {
      ents = driveEntriesByEsc(ents, escFilter, (p, t) => resolveEscForTournament(p, t, escLookup, pdb, temporalEscLookup, fedBirthdates));
    }
    return comDetalheDoDrive(ents, { equipasIdx, escLookup, pdb });
  }, [allSrc, series, yearFilter, regionFilter, filterManuel, escFilter, pdb, escLookup, temporalEscLookup, fedBirthdates, equipasIdx]);

  // ── Torneio aberto = o do caminho ────────────────────────────────────
  const shellSel = useMemo(() => resolveDriveTkey(entries, urlTkey), [entries, urlTkey]);
  // Um deep-link é «consumido» uma vez: se o torneio não está visível, mudam-se série/
  // ano/zona/escalão/★Manuel para ele aparecer; depois disso, mudar filtros que o
  // escondam abre o mais recente.
  const [tkeyDone, setTkeyDone] = useState<string | null>(null);
  // Só com o ano mais recente carregado (decisão I): um link para outro ano, um torneio
  // que ainda não chegou ou um `?t=` esperam pelos restantes meses.
  const needAll = !allLoaded && (!!legacyT || (!!st.year && !availYears.includes(st.year))
    || (!!urlTkey && !allSrc.some(t => driveTournamentMatches(t, urlTkey))));
  const ready = ativa && !loading && admissionsReady && allSrc.length > 0 && !needAll;
  useEffect(() => {
    if (!ready || !urlTkey || tkeyDone === urlTkey) return;
    const patch = shellSel.id ? null : driveFiltersForTkey(allSrc, urlTkey, st, false);
    // Os filtros que o torneio pede juntam-se à query SEM perder a aba do link.
    if (patch) { navigate({ pathname: location.pathname, search: driveQueryString({ ...st, ...patch }, tabParam) }, { replace: true }); return; }
    setTkeyDone(urlTkey);
    // Link antigo (`…_R1`, o tcode de um provisório): passa ao tkey canónico.
    const div = shellSel.id ? entries.find(e => e.id === shellSel.id)?.divisions?.find(dv => dv.key === shellSel.divKey) : undefined;
    const canon = driveDivTkey(div);
    if (canon && canon !== urlTkey) goTkey(canon);
  }, [ready, urlTkey, tkeyDone, shellSel.id, shellSel.divKey, entries, allSrc, st, navigate, location.pathname, tabParam, goTkey]);
  // `?t={id}` antigo → /FPG/drive/torneio/{ccode}-{tcode}.
  useEffect(() => {
    if (!ready || !legacyT) return;
    const tk = legacyDriveT(buildDriveEntries(allSrc), legacyT);
    navigate({ pathname: tk ? `${DRIVE_ROUTE}/torneio/${tk}` : location.pathname, search: driveQueryString(st, tabParam) }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, legacyT]);
  // Enquanto o deep-link (ou o `?t=`) não está resolvido, não se escolhe o torneio por
  // omissão (escolhia-se e reescrevia-se o URL).
  const tkeyPending = !shellSel.id && (!!legacyT || (!!urlTkey && tkeyDone !== urlTkey));
  // Por omissão: o mais recente que já tem gente (resultados ou inscritos), nunca um só
  // anunciado — `driveEntradaPorOmissao`. É a série que escolhe, não o shell.
  useEffect(() => {
    if (!ready || shellSel.id || tkeyPending || entries.length === 0) return;
    goTkey(driveDivTkey(driveRepDivision(driveEntradaPorOmissao(entries) ?? entries[0])));
  }, [ready, shellSel.id, tkeyPending, entries, goTkey]);

  const { seasonRender, matchDivision } = useDriveRegras(d, escFilter);
  const config = useMemo<CircuitConfig>(() => ({ ...DRIVE_CONFIG, color: "var(--color-good-dark)", filters: { search: true }, seasonRender, matchDivision }),
    [seasonRender, matchDivision]);

  // ── Contagens dos filtros ─────────────────────────────────────────────
  const doAno = useCallback((t: Tournament) => !activeYear || !!t.date?.startsWith(activeYear), [activeYear]);
  const tudo = data?.tournaments ?? [];
  const tourT    = useMemo(() => tudo.filter(t => t.series === "tour" && doAno(t)), [tudo, doAno]);
  const challT   = useMemo(() => tudo.filter(t => t.series === "challenge" && doAno(t)), [tudo, doAno]);
  const aquaporT = useMemo(() => tudo.filter(t => t.series === "aquapor" && doAno(t)), [tudo, doAno]);
  const allT     = useMemo(() => tudo.filter(doAno), [tudo, doAno]);
  const seriesT = series === "all" ? allT : series === "tour" ? tourT : series === "challenge" ? challT : aquaporT;
  const availRegions = useMemo(() => {
    const s = new Set(seriesT.map(t => t.region));
    return DRIVE_REGIONS.filter(r => s.has(r.id));
  }, [seriesT]);
  const regionT = useMemo(() => regionFilter ? seriesT.filter(t => t.region === regionFilter) : seriesT, [seriesT, regionFilter]);
  const uniquePCRegion = useMemo(() => uniquePC(regionT), [regionT]);
  // Com «Todos» os escalões são fixos (evita percorrer todos os jogadores).
  const availEscs = useMemo(() => (series === "all" ? ESCALOES_DRIVE
    : availEscaloes(regionT, escLookup, pdb, temporalEscLookup, fedBirthdates)),
  [series, regionT, escLookup, pdb, temporalEscLookup, fedBirthdates]);

  const filtros = (<>
    <ToolbarSep />
    <TabRow
      className="drive-tabrow"
      tabs={[
        { key: "all",       label: "Todos" },
        { key: "tour",      label: "🏌️ Tour", count: countEvents(tourT) },
        { key: "challenge", label: "⚡ Challenge", count: countEvents(challT) },
        { key: "aquapor",   label: `💧 ${SERIE_LABELS.aquapor}`, count: countEvents(aquaporT), title: "O antigo Circuito AQUAPOR (até 2026)" },
      ]}
      active={series}
      onChange={(k) => {
        const kk = k as DriveUrlState["series"];
        const ys = yearsOf(kk);
        const year = yearFilter && ys.includes(yearFilter) ? yearFilter : kk === "all" ? driveDefaultYear(ofSeries(kk)) : null;
        go({ series: kk, region: null, esc: [], year });
      }}
    />
    {availYears.length > 1 && (<>
      <ToolbarSep />
      <TabRow ariaLabel="Ano" active={activeYear} tabs={availYears.map(y => ({ key: y, label: y }))}
        onChange={y => go({ year: y === activeYear && availYears.length > 1 ? null : y })} />
      <ToolbarSep />
      <ToggleChip checked={filterManuel} onChange={v => go({ manuel: v })} label="★ Manuel" className="u-ws-nowrap" manuel />
    </>)}
  </>);
  const trail = (
    <ExtLink href="https://competicoes.fpg.pt/ranking/"
      className="p p-sm drive-rank-link"
      title="Rankings oficiais da FPG (competicoes.fpg.pt)">🏆 Rankings FPG</ExtLink>
  );
  // Linha 2: zonas + escalões; quebra para a linha seguinte, alinhada à esquerda.
  const below = (availRegions.length > 1 || availEscs.length > 0) ? (
    <div className={"drive-below" + (md.isMobile ? " is-mobile" : "")}>
      {availRegions.length > 1 && (<>
        <FilterPillRow inline single
          allLabel={md.isMobile ? `Todas ${countEvents(seriesT)}` : `Todas (${countEvents(seriesT)})`}
          items={availRegions.map(reg => {
            const rt = seriesT.filter(t => t.region === reg.id);
            const nT = countEvents(rt);
            const nJ = uniquePC(rt);
            return { key: reg.id, label: md.isMobile ? `${reg.label} ${nT}·${nJ}` : `${reg.emoji} ${reg.label} (${nT}T · ${nJ} jog)` };
          })}
          active={regionFilter ? [regionFilter] : []}
          onChange={sel => go({ region: sel[0] ?? null, esc: [] })} />
        <ToolbarSep />
      </>)}
      {/* Não é o filtro da tabela: refaz a classificação só com estes escalões. */}
      <FilterPillRow inline label="Classificação:" title="Classificação só com estes escalões (as posições são recalculadas)"
        allLabel={md.isMobile ? `Todos ${uniquePCRegion}` : `Todos (${uniquePCRegion} jog)`}
        items={ESCALOES_DRIVE.map(e => ({ key: e, label: e, disabled: !availEscs.includes(e) }))}
        active={escFilter}
        onChange={esc => go({ esc })}
      />
    </div>
  ) : null;

  return {
    entries, config,
    // «A carregar» até chegarem as inscrições: os torneios por jogar só entram com elas.
    loading: loading || !admissionsReady || needAll,
    // Nunca indefinido: o torneio por omissão escolhe-o a série (efeito acima).
    selectedId: shellSel.id ?? "__drive-pending__",
    selectedDivKey: shellSel.divKey,
    onSelectEntry: (e) => goTkey(driveDivTkey(driveRepDivision(e))),
    // Só o escalão do torneio do URL (o shell também chama isto para o escalão por
    // omissão do que mostra enquanto espera).
    onSelectDivision: (e, dv) => { if (e.id === shellSel.id) goTkey(driveDivTkey(dv)); },
    filtros, trail, below,
  };
}
