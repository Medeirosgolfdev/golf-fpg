// @refresh reset
/**
 * DrivePage.tsx — a série «Drive» da /FPG (`/FPG/drive`): Drive Tour, Drive
 * Challenge e Circuito Portugal Golf (o antigo AQUAPOR, que a FPG renomeou em 2027).
 * Até 10/12/2026 era a página /drive (agora redirecciona para aqui). É página à parte
 * da FPGPage para só carregar os dados do Drive quando se abre, mas mostra a mesma
 * barra da /FPG (`FpgSeparadores`, com o separador «Drive» aceso). O «Ranking por
 * pontos» saiu nesse dia; a classificação de cada época fica na aba «Época».
 */
import { useEffect, useState, useMemo, useCallback } from "react";
import TabRow from "../ui/TabRow";
import FilterPillRow from "../ui/FilterPillRow";
import { useParams, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { usePasswordGate } from "../hooks/usePasswordGate";
import PasswordGate from "../ui/PasswordGate";
import { resolveFedsInTournaments, buildEscLookup } from "../utils/playerUtils";
import { buildTemporalEscLookup } from "../data/fpgUtils";
import { DataSourcesChip, DataSourcesProvider, type DataSource } from "../ui/DataSources";
import { ToolbarTitle, ToolbarSep } from "../ui/Toolbar";
import { CircuitToolbarSlotCtx } from "../ui/circuit/toolbarSlot";
import { useFedBirthdates, useFedGenders } from "../ui/InscricoesComponents";
import { availEscaloes, countEvents, divisaoDoQuadro, driveEntriesByEsc, resolveEscForTournament, uniquePC } from "../data/drive/driveSub12";
import { useMasterDetail } from "../hooks/useMasterDetail";
import LoadingState from "../ui/LoadingState";
import type { PlayersDB } from "../ui/tournamentPrimitives";
import type { DriveEquipasData } from "../data/drive/driveLoader";
import TeamStrokeStandings from "../ui/circuit/TeamStrokeStandings";
import { buildDriveEquipas } from "../data/teamStroke";
import { driveSeasonRender, SERIE_LABELS } from "./drive/driveEpoca";
import { driveCalendar } from "../data/drive/driveCalendar";
import { DRIVE_ROUTE } from "../utils/format";
import CircuitShell from "../ui/circuit/CircuitShell";
import type { CircuitDivision } from "../ui/circuit/types";
import { buildDriveEntries, DRIVE_CONFIG } from "../data/drive/driveCircuitData";
import { loadDriveAdmissions, loadDriveDataProgressive, loadDriveEquipas } from "../data/drive/driveLoader";
import { attachDriveAdmissions, buildDriveSource, driveDefaultYear, driveEntradaPorOmissao, filterDriveSource, type DriveAdmissionsIndex } from "../data/drive/driveSource";
import {
  driveDivTkey, driveFiltersForTkey, driveTournamentMatches, driveQueryString, driveRepDivision, legacyDriveT, parseDriveQuery,
  resolveDriveTkey, type DriveUrlState,
} from "../data/drive/driveUrl";
import type { Tournament, DriveData } from "../ui/driveTypes";
import ExtLink from "../ui/ExternalLink";
import ErrorState from "../ui/ErrorState";
import { ToggleChip } from "../ui/FilterField";
import { DRIVE_REGIONS } from "../data/drive/driveRegions";
import { somaDe } from "../utils/mathUtils";
import FpgSeparadores from "./fpg/FpgSeparadores";
import { NAV_TO_URL, urlDaSerie } from "./fpg/routes";

function DriveContent() {
  const [data, setData]           = useState<DriveData | null>(null);
  const [pdb, setPdb]             = useState<PlayersDB>({});
  const [loading, setLoading]     = useState(true);
  const [allLoaded, setAllLoaded] = useState(false);
  const [admDrawsIdx, setAdmDrawsIdx] = useState<DriveAdmissionsIndex>(new Map());
  const [raw, setRaw] = useState<Tournament[]>([]);
  const [admissionsMeta, setAdmissionsMeta] = useState<DataSource[]>([]);
  const [error, setError]         = useState<string | null>(null);
  // Fallback DOB p/ federados fora de players.json curado.
  const fedBirthdates = useFedBirthdates();
  const fedGenders = useFedGenders();
  // O URL é a única fonte de verdade (decisão A, src/data/drive/driveUrl.ts):
  // o torneio/escalão no caminho /FPG/drive/torneio/{ccode}-{tcode}, os filtros na
  // query. Só as acções do utilizador mudam a query — nada se perde ao montar.
  const { tkey: urlTkey } = useParams<{ tkey?: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const st = useMemo(() => parseDriveQuery(searchParams), [searchParams]);
  const tabParam = searchParams.get("tab");
  const legacyT = searchParams.get("t");
  const { series, manuel: filterManuel, region: regionFilter, esc: escFilter } = st;
  /** Muda filtros. Com `keepTkey` o torneio aberto fica (se deixar de estar
   *  visível, o shell abre o mais recente); sem ele volta-se a /FPG/drive. */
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
  const md = useMasterDetail();

  const [monthlyMeta, setMonthlyMeta] = useState<DataSource[]>([]);

  useEffect(() => {
    // Primeiro o ano mais recente, depois tudo (decisão I): os botões dos outros
    // anos e as «Edições anteriores» completam-se ~1 s depois; o resultado final
    // é o de sempre.
    let alive = true;
    // Inscrições e draws da FPG (uma vez), por ccode-tcode. Os restantes meses
    // só se pedem depois delas: são elas que abrem o torneio certo (decisão B).
    const adm = loadDriveAdmissions().then(({ idx, meta }) => {
      if (!alive) return;
      if (meta.status === "loaded") setAdmDrawsIdx(idx);
      setAdmissionsMeta([meta]);
    });
    loadDriveDataProgressive(({ raw: rawTournaments, tournaments: allTourns, meta, players: pp }, complete) => {
      if (!alive) return;
      setMonthlyMeta(meta);
      setRaw(rawTournaments);
      const driveData: DriveData = {
        lastUpdated: "",
        source: "scoring.datagolf.pt",
        totalTournaments: allTourns.length,
        totalPlayers: somaDe(allTourns, t => t.playerCount),
        totalScorecards: 0,
        tournaments: allTourns,
      };
      setData(driveData); setPdb(pp); setLoading(false); setAllLoaded(complete);
      // Fed por nome (mexe nos jogadores) só depois do 1.º desenho.
      setTimeout(() => {
        if (!alive) return;
        resolveFedsInTournaments(driveData.tournaments, pp);
        setData({ ...driveData });
      }, 0);
    }, adm).catch(e => { if (alive) { setError(e.message); setLoading(false); } });
    return () => { alive = false; };
  }, []);

  // Classificação por equipas (regiões) das Finais. Opcional: sem o ficheiro a
  // página funciona igual, só não aparece o separador «Equipas».
  const [equipasIdx, setEquipasIdx] = useState<Record<string, DriveEquipasData | null>>({});
  useEffect(() => {
    loadDriveEquipas().then((d) => { if (d) setEquipasIdx(d); });
  }, []);

  // Inscrições + draws da FPG (uma vez), por ccode-tcode.

  // ── CircuitShell: entries a partir da lista CRUA (não-expandida) ─────────
  // O TournamentDetail desenha as tabs de ronda a partir de results.players[].roundScores;
  // as secções Inscritos/Draw vêm de _admissions/_draws (anexados por tcode base).
  // Todos os torneios (resultados + por jogar), sem filtros: deep-links e `?t=`.
  const allSrc = useMemo(() => {
    if (raw.length === 0) return [];
    attachDriveAdmissions(raw, admDrawsIdx);
    return buildDriveSource(raw, admDrawsIdx);
  }, [raw, admDrawsIdx]);
  const ofSeries = useCallback((sr: DriveUrlState["series"]) =>
    allSrc.filter(t => sr === "all" || (t.series || "tour") === sr), [allSrc]);
  // Anos disponíveis na série — os dos torneios com resultados (exclui sub-rondas
  // expandidas) e os dos que só têm inscrições (a época seguinte já anunciada).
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

  // Ano do URL só se existir na série (um `year` de outra série é ignorado, sem
  // reescrever o URL); por omissão o do torneio mais recente com gente
  // (driveDefaultYear) — o mesmo que o filterDriveSource usa para a lista.
  const yearFilter = st.year && (availYears.length === 0 || availYears.includes(st.year)) ? st.year : null;
  const activeYear = yearFilter ?? driveDefaultYear(ofSeries(series)) ?? availYears[0] ?? null;
  const escLookup = useMemo(() => buildEscLookup(pdb, data?.tournaments ?? []), [pdb, data]);
  // Lookup temporal: fedCode → Map<year, escalão> — construído dos torneios Challenge históricos
  const temporalEscLookup = useMemo(
    () => buildTemporalEscLookup(data?.tournaments ?? []),
    [data]
  );
  const admissionsReady = admissionsMeta.length > 0;
  const driveEntries = useMemo(() => {
    if (allSrc.length === 0) return [];
    const src = filterDriveSource(allSrc, { series, year: yearFilter, region: regionFilter });
    let ents = buildDriveEntries(src);
    // Filtros ao nível da entrada: ★ Manuel e a «Classificação» por escalão
    // (decisão H: no Tour/AQUAPOR fica cada torneio só com esse escalão, em
    // cópias com as posições refeitas; no Challenge, os eventos com esse escalão).
    if (filterManuel) ents = ents.filter(e => e.hasManuel);
    if (escFilter.length > 0) {
      ents = driveEntriesByEsc(ents, escFilter, (p, t) => resolveEscForTournament(p, t, escLookup, pdb, temporalEscLookup, fedBirthdates));
    }
    // Detalhe IDÊNTICO à FPGPage, em DADOS (11/11/2026 — era um `renderFull`): cada
    // divisão (escalão) diz com que se monta o detalhe e o shell monta o
    // TournamentDetail — tabs flat (Inscrições·Draw·R1·R2·Resumo·Scorecards), que
    // busca inscrições/draws sozinho por ccode-tcode — e junta-lhe Época · Edições
    // anteriores · Scorecards anteriores · Scout. Da página só a aba «Equipas».
    for (const e of ents) {
      for (const d of e.divisions ?? []) {
        const t = d.results;
        if (!t) continue;  // as divisões do Drive trazem sempre `results`
        const eqData = equipasIdx[`${t.ccode}-${t.tcode}`];
        d.detail = {
          escLookup, playersDB: pdb,
          extraTabs: eqData ? [{ key: "equipas", label: "Equipas", content: <TeamStrokeStandings model={buildDriveEquipas(eqData)}
            footnote={<>Fonte: <ExtLink href={eqData.fonte}>PDF «Resultados» da FPG</ExtLink>.</>} /> }] : undefined,
        };
      }
    }
    return ents;
  }, [allSrc, series, yearFilter, regionFilter, filterManuel, escFilter, pdb, escLookup, temporalEscLookup, fedBirthdates, equipasIdx]);

  // Pool INTEGRAL para a tab "Edições anteriores" — TODOS os torneios (todos os
  // anos/séries/regiões), sem os filtros da sidebar nem os sintéticos futuros.
  // O Drive repete o mesmo evento várias vezes por ano (etapas), por vezes no
  // mesmo campo; a tab mostra-os todos como colunas. Sem este pool integral, as
  // irmãs ficavam limitadas ao ano/série/região filtrados na sidebar.
  const driveEditionsPool = useMemo(() => (raw.length === 0 ? [] : buildDriveEntries(raw)), [raw]);

  // ── Torneio aberto = o do caminho ────────────────────────────────────
  const shellSel = useMemo(() => resolveDriveTkey(driveEntries, urlTkey), [driveEntries, urlTkey]);
  // Um deep-link é «consumido» uma vez: se o torneio não está visível, mudam-se
  // série/ano/zona/escalão/★Manuel para ele aparecer; depois disso, mudar
  // filtros que o escondam abre o mais recente (o shell escolhe).
  const [tkeyDone, setTkeyDone] = useState<string | null>(null);
  // Só com o ano mais recente carregado (decisão I): um link para outro ano, um
  // torneio que ainda não chegou ou um `?t=` esperam pelos restantes meses.
  const needAll = !allLoaded && (!!legacyT || (!!st.year && !availYears.includes(st.year))
    || (!!urlTkey && !allSrc.some(t => driveTournamentMatches(t, urlTkey))));
  const ready = !loading && admissionsReady && allSrc.length > 0 && !needAll;
  useEffect(() => {
    if (!ready || !urlTkey || tkeyDone === urlTkey) return;
    const patch = shellSel.id ? null : driveFiltersForTkey(allSrc, urlTkey, st, false);
    // Os filtros que o torneio pede (série, ano…) juntam-se à query SEM perder a
    // aba do link (`?tab=sc-edicoes` ficava pelo caminho — 10/12/2026).
    if (patch) { navigate({ pathname: location.pathname, search: driveQueryString({ ...st, ...patch }, tabParam) }, { replace: true }); return; }
    setTkeyDone(urlTkey);
    // Link antigo (`…_R1`, o tcode de um provisório): passa ao tkey canónico.
    const div = shellSel.id ? driveEntries.find(e => e.id === shellSel.id)?.divisions?.find(d => d.key === shellSel.divKey) : undefined;
    const canon = driveDivTkey(div);
    if (canon && canon !== urlTkey) goTkey(canon);
  }, [ready, urlTkey, tkeyDone, shellSel.id, shellSel.divKey, driveEntries, allSrc, st, navigate, location.pathname, tabParam, goTkey]);
  // `?t={id}` antigo → /FPG/drive/torneio/{ccode}-{tcode}.
  useEffect(() => {
    if (!ready || !legacyT) return;
    const tk = legacyDriveT(buildDriveEntries(allSrc), legacyT);
    navigate({ pathname: tk ? `${DRIVE_ROUTE}/torneio/${tk}` : location.pathname, search: driveQueryString(st, tabParam) }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, legacyT]);
  // Enquanto o deep-link (ou o `?t=`) não está resolvido, não se escolhe o
  // torneio por omissão (escolhia-se e reescrevia-se o URL).
  const tkeyPending = !shellSel.id && (!!legacyT || (!!urlTkey && tkeyDone !== urlTkey));
  // Por omissão (sem torneio no URL, ou o do URL escondido pelos filtros): o
  // mais recente que já tem gente (resultados ou inscritos), nunca um só
  // anunciado — `driveEntradaPorOmissao`, a mesma regra do ano. É a página que
  // escolhe, não o shell, que desempata pelo nome.
  useEffect(() => {
    if (!ready || shellSel.id || tkeyPending || driveEntries.length === 0) return;
    goTkey(driveDivTkey(driveRepDivision(driveEntradaPorOmissao(driveEntries) ?? driveEntries[0])));
  }, [ready, shellSel.id, tkeyPending, driveEntries, goTkey]);

  const inYear = (t: Tournament) => !activeYear || t.date?.startsWith(activeYear);

  const tourT    = useMemo(() => data?.tournaments.filter(t => t.series === "tour"      && inYear(t)) ?? [], [data, activeYear]);
  const allT     = useMemo(() => data?.tournaments.filter(t => inYear(t)) ?? [], [data, activeYear]);
  const challT   = useMemo(() => data?.tournaments.filter(t => t.series === "challenge" && inYear(t)) ?? [], [data, activeYear]);
  const aquaporT = useMemo(() => data?.tournaments.filter(t => t.series === "aquapor"   && inYear(t)) ?? [], [data, activeYear]);
  // escLookup definido acima (antes de driveEntries).




  // «Época» de cada torneio: a grelha jogador × etapa (driveEpoca.tsx).
  const seasonRender = useMemo(() => data ? driveSeasonRender({
    expanded: data.tournaments, pdb, escLookup, temporal: temporalEscLookup, fedBirthdates, fedGenders,
    classEsc: escFilter,
    calendar: (s, y) => driveCalendar(allSrc, s, y),
  }) : undefined, [data, pdb, escLookup, temporalEscLookup, fedBirthdates, fedGenders, escFilter, allSrc]);
  // Edições anteriores dos quadros do Circuito Portugal Golf: no AQUAPOR (até 2026)
  // o quadro sai do torneio de todos, pelo sexo e pelo escalão de cada jogador.
  const matchDivision = useCallback((divs: CircuitDivision[], label: string) =>
    divisaoDoQuadro(divs, label, (p, t) => resolveEscForTournament(p, t, escLookup, pdb, temporalEscLookup, fedBirthdates)),
  [escLookup, pdb, temporalEscLookup, fedBirthdates]);
  const shellConfig = useMemo(() => ({ ...DRIVE_CONFIG, color: "var(--color-good-dark)", filters: { search: true }, seasonRender, matchDivision }),
    [seasonRender, matchDivision]);

  // Série normal (tour/challenge/aquapor)
  const seriesT = series === "all" ? allT : series === "tour" ? tourT : series === "challenge" ? challT : aquaporT;
  const availRegions = useMemo(() => {
    const s = new Set(seriesT.map(t => t.region));
    return DRIVE_REGIONS.filter(r => s.has(r.id));
  }, [series, seriesT]);

  const regionT = useMemo(() => regionFilter ? seriesT.filter(t => t.region === regionFilter) : seriesT, [seriesT, regionFilter]);
  const uniquePCRegion    = useMemo(() => uniquePC(regionT), [regionT]);
  const countTour         = useMemo(() => countEvents(tourT), [tourT]);
  const countChall        = useMemo(() => countEvents(challT), [challT]);
  const countAquapor      = useMemo(() => countEvents(aquaporT), [aquaporT]);

  // Para series="all" mostramos sempre todos os escalões (fixo) — evita iterar todos os jogadores
  const availEscs = useMemo(() => {
    if (series === "all") return ["Sub 10","Sub 12","Sub 14","Sub 16","Sub 18","Absoluto","Sénior"];
    return availEscaloes(regionT, escLookup, pdb, temporalEscLookup, fedBirthdates);
  }, [series, regionT, escLookup, pdb, temporalEscLookup, fedBirthdates]);


  if (loading) return <LoadingState />;
  if (error)   return <div className="jogadores-page"><ErrorState className="drive-error" message="Erro ao carregar os dados do Drive" detail={error} /></div>;
  if (!data)   return null;

  const allSources: DataSource[] = [...monthlyMeta, ...admissionsMeta];
  const providerTournaments = (data?.tournaments ?? []).map(t => ({
    _sourceFile: t._sourceFile,
    name: t.name,
    date: t.date,
    tcode: t.tcode,
    ccode: t.ccode,
  }));
  // Controlos da página na barra do CircuitShell: a barra da /FPG (Vista e Série,
  // com o «Drive» aceso) e a seguir as séries, os anos e o ★ Manuel do Drive.
  const driveLead = (<>
          <ToolbarTitle>🏌️ FPG</ToolbarTitle>
          <DataSourcesChip sources={allSources} />
          <FpgSeparadores vista="torneios" serie="drive"
            onVista={(v) => navigate(NAV_TO_URL[v] ? `/FPG/${NAV_TO_URL[v]}` : "/FPG")}
            onSerie={(k) => { if (k !== "drive") navigate(urlDaSerie(k)); }} />
          <ToolbarSep />
            <TabRow
              className="drive-tabrow"
              tabs={[
                { key: "all",       label: "Todos" },
                { key: "tour",      label: "🏌️ Tour", count: countTour },
                { key: "challenge", label: "⚡ Challenge", count: countChall },
                { key: "aquapor",   label: `💧 ${SERIE_LABELS.aquapor}`, count: countAquapor, title: "O antigo Circuito AQUAPOR (até 2026)" },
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
              {/* Anos: o mesmo interruptor segmentado das vistas. */}
              <TabRow ariaLabel="Ano" active={activeYear} tabs={availYears.map(y => ({ key: y, label: y }))}
                onChange={y => go({ year: y === activeYear && availYears.length > 1 ? null : y })} />
              <ToolbarSep />
              <ToggleChip checked={filterManuel} onChange={v => go({ manuel: v })} label="★ Manuel" className="u-ws-nowrap" manuel />
            </>)}
  </>);
  const driveTrail = (
    <ExtLink href="https://competicoes.fpg.pt/ranking/"
      className="p p-sm drive-rank-link"
      title="Rankings oficiais da FPG (competicoes.fpg.pt)">🏆 Rankings FPG</ExtLink>
  );
  const driveBelow = (<>
        {/* Linha 2: regiões + escalões. Quebra para a linha seguinte (todos os
            botões ao mesmo nível, alinhados à esquerda) — antes, em desktop,
            a linha não quebrava e os escalões embrulhavam-se sozinhos no meio
            do ecrã ao estreitar a janela (14/10/2026). */}
        {(availRegions.length > 1 || availEscs.length > 0) && (
          <div className={"drive-below" + (md.isMobile ? " is-mobile" : "")}>
            {availRegions.length > 1 && (<>
              {/* Regiões: a peça global dos filtros, uma de cada vez (11/11/2026 — eram botões à mão). */}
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
            {/* Não é o mesmo que o filtro da tabela: este refaz a classificação
                só com o(s) escalão(ões) escolhido(s). */}
            <FilterPillRow inline label="Classificação:" title="Classificação só com estes escalões (as posições são recalculadas)"
              allLabel={md.isMobile ? `Todos ${uniquePCRegion}` : `Todos (${uniquePCRegion} jog)`}
              items={["Sub 10","Sub 12","Sub 14","Sub 16","Sub 18","Absoluto","Sénior"].map(e => ({
                key: e,
                label: e,
                disabled: !availEscs.includes(e),
              }))}
              active={escFilter}
              onChange={esc => go({ esc })}
            />
          </div>
        )}
  </>);

  return (
    <DataSourcesProvider tournaments={providerTournaments}>
    <div className="jogadores-page">

      {/* Uma só barra: os controlos da página entram na barra do CircuitShell
          (CircuitToolbarSlotCtx). */}
        <CircuitToolbarSlotCtx.Provider value={{ lead: driveLead, trail: driveTrail, below: driveBelow, hideTitle: true }}>
        <CircuitShell entries={driveEntries} pastEditionsPool={driveEditionsPool} config={shellConfig}
          // «A carregar» até chegarem as inscrições: os torneios por jogar (a Final
          // de 07/11) só entram com elas, e o shell escolhia antes o penúltimo (B, 22/10/2026).
          loading={loading || admissionsMeta.length === 0 || needAll}
          // Nunca indefinido: o torneio por omissão escolhe-o a página (efeito acima).
          selectedId={shellSel.id ?? "__drive-pending__"}
          selectedDivKey={shellSel.divKey}
          onSelectEntry={(e) => goTkey(driveDivTkey(driveRepDivision(e)))}
          // Só o escalão do torneio do URL (o shell também chama isto para o
          // escalão por omissão do que mostra enquanto espera).
          onSelectDivision={(e, d) => { if (e.id === shellSel.id) goTkey(driveDivTkey(d)); }} />
        </CircuitToolbarSlotCtx.Provider>


    </div>
    </DataSourcesProvider>
  );
}

export default function DrivePage() {
  const { unlocked, unlock } = usePasswordGate();
  if (!unlocked) return <PasswordGate onUnlock={unlock} />;
  return <DriveContent />;
}
