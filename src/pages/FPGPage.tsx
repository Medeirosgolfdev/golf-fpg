// @refresh reset
/**
 * FPGPage.tsx — /FPG: torneios da federação portuguesa
 *
 * Vistas: Torneios (Todos / Jovens / Clubes / STO / PJA — todas pelo
 * CircuitShell), Ranking PJA, Ranking Sub-12 e Classificações (PJARankingView)
 * e o painel de inscrições. O torneio aberto sai só do URL (`tkey` →
 * resolveFpgTkey → shell); não há estado do torneio na página.
 *
 * Dados e contas fora da página (mapa em docs/claude/paginas.md):
 *   - src/data/fpgPageLoader.ts     — loaders (hooks) e listas derivadas
 *   - src/data/fpgFilesIndex.ts     — que pull-torneios/drive/aquapor existem
 *   - src/pages/fpg/fpgCircuitData.ts — torneios → entradas do CircuitShell
 *   - src/data/fpgRankingsLoader.ts — Ranking Sub-12 e Classificações
 *   - src/data/clubesFormats.ts     — formatos de equipa e match play dos Clubes
 *   - src/pages/fpg/fpgClubes.tsx   — abas «Grupos» e «Match Play» dos Clubes
 */
import { useEffect, useState, useMemo, useCallback } from "react";
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { SIDEBAR_ACCENT, EscPill, PillBadge } from "../ui/PillBadge";
import { TournSidebarItem, SSERRA_CCODE, type SidebarItemTournament } from "../ui/TournSidebarItem";
import { Toolbar, ToolbarTitle, ToolbarSep } from "../ui/Toolbar";
import { CircuitToolbarSlotCtx } from "../ui/circuit/toolbarSlot";
import ExtLink from "../ui/ExternalLink";
import { tournamentUrl, parseTournKey, fmtDateShort } from "../utils/format";
import { PJARankingView } from "../ui/PJARankingView";
import InscricoesAbertasView from "./fpg/InscricoesAbertasView";
// Tipos e utilitários FPG — fonte canónica em ../data/fpgTypes.ts e ../data/fpgUtils.ts
import type { Tournament } from "../data/fpgTypes";
import { buildDisplayList, tournamentHasManuel, isDriveOrAquapor } from "../data/fpgUtils";
import {
  useFpgPlayersDB, useFpgMainData, useFpgJovensData, useFpgPjaExtra,
  dedupDisplayTournaments, jovensCandidates, selectJovens, buildTcodePills,
} from "../data/fpgPageLoader";
import { useLazyRanking, SUB12_RANKING_URL, CLASSIFICACOES_URL } from "../data/fpgRankingsLoader";
import { isClubesMatchPlay } from "../data/clubesFormats";
import { isDNS } from "../ui/driveUtils";
import { InscricoesPanel, buildJovensGroups, buildEventGroups, type JovensGroup, type EventGroup } from "../ui/InscricoesComponents";
import { DataSourcesChip, DataSourcesProvider, type DataSource } from "../ui/DataSources";
import { somaDe } from "../utils/mathUtils";
// Re-exports para consumidores que ainda importam de FPGPage
export type { RoundScore, Player, Tournament, ScorecardOptions } from "../data/fpgTypes";
export { expandMultiRound } from "../data/fpgUtils";
export { ScorecardLB, AccumulatedLB, AllRoundsScorecardLB } from "../ui/LeaderboardComponents";
export { TournamentDetail } from "./fpg/TournamentDetail";

import { TOURN_PILLS } from "./fpg/constants";
import { isPJACore } from "../../ranking-pja/pja-rules.mjs";
import {
  type FpgNavMode,
  type SeriesKey, URL_TO_FILTER, URL_TO_NAV, NAV_TO_URL, FILTER_TO_URL, INSCRITOS_SHORTCUTS,
  clubesCtRedirect, urlDaSerie,
} from "./fpg/routes";
import FpgSeparadores from "./fpg/FpgSeparadores";
import { buildFpgEditionsIndex, fpgPastEditionsTabs, fpgEdicoesDaProva, separarPeloTcodeReal } from "./fpg/fpgPastEditions";
import { fpgOmRankingTabs } from "./fpg/fpgOmRanking";
import { fpgMatchplayTabs, useFpgMatchplay, type FpgMatchplayData } from "./fpg/fpgMatchplay";
import { clubesLeadingTabs, CLUBES_DEFAULT_TAB } from "./fpg/fpgClubes";
import CircuitShell from "../ui/circuit/CircuitShell";
import type { CircuitConfig, CircuitEntry } from "../ui/circuit/types";
import {
  buildFpgEntries, buildJovensEntries, buildClubesEntries, fpgRepDivision, resolveFpgTkey, fpgMemberKey,
  FPG_CONFIG, CLUBES_CONFIG,
} from "./fpg/fpgCircuitData";
import TabRow from "../ui/TabRow";
import SearchInput from "../ui/SearchInput";
import { circuitoDaProva, passaFiltroCircuito, FILTRO_CIRCUITO } from "../data/circuitoDaProva";

/** Junta o tab do Match Play (Taça da Federação) e o da Ordem de Mérito (CGSS)
 *  aos tabs de "Edições anteriores". O «⛳ O campo» junta-o o TournamentDetail. */
function fpgExtraTabs(editionsIndex: Parameters<typeof fpgPastEditionsTabs>[0], t: Parameters<typeof fpgOmRankingTabs>[0], playersDB?: Parameters<typeof fpgPastEditionsTabs>[2], matchplay?: FpgMatchplayData | null) {
  const tabs = [...(fpgMatchplayTabs(matchplay ?? null, t) ?? []), ...(fpgOmRankingTabs(t) ?? []), ...(fpgPastEditionsTabs(editionsIndex, t, playersDB) ?? [])];
  return tabs.length ? tabs : undefined;
}

/** Região/organização de um torneio de jovens pelo ccode (pill na sidebar de /FPG/jovens). */
const REGION_LABEL: Record<string, string> = {
  "000": "Nacional", "988": "Sul", "987": "Norte",
  "985": "Tejo", "983": "Açores", "982": "Madeira",
  "051": "Açores", "007": "Madeira", "910": "Norte",
  "059": "Palheiro", "005": "Açores",
};

function Content() {
  const location = useLocation();
  const navigate = useNavigate();
  const params   = useParams<{ filter?: string; sub?: string; tkey?: string }>();

  // Resolver filtro inicial pela URL. Dois formatos válidos para inscrições:
  //   /FPG/jovens/inscritosCN  (canónico, nested)
  //   /FPG/inscritosCN         (atalho top-level — também funciona)
  const urlSeg = (params.filter || "").toLowerCase();
  const urlSub = (params.sub    || "").toLowerCase();
  const isInscritosShortcut = INSCRITOS_SHORTCUTS.has(urlSeg);
  const startSeries: SeriesKey = isInscritosShortcut
    ? "jovens"
    : (URL_TO_FILTER[urlSeg] ?? "");
  // Painel de inscrições (InscricoesPanel) — sai só do URL: /FPG/jovens/inscritosCN
  // ou os atalhos /FPG/inscritosCN e /FPG/inscritos. Fica fora do CircuitShell.
  const showInscricoes = !params.tkey && (isInscritosShortcut
    || (startSeries === "jovens" && INSCRITOS_SHORTCUTS.has(urlSub)));
  // Link antigo de Clubes (`/FPG/clubes?ct={ccode}-{tcode}`) → o URL canónico
  // do torneio (ver clubesCtRedirect). O <Navigate> vai no fim do render.
  const ctRedirect = clubesCtRedirect(urlSeg, location.search);
  // Pesquisa dos rankings sincronizada com o URL (`?q=pedro`). Declarado ANTES
  // dos useStates que dependem dele (Temporal Dead Zone).
  const [searchParams, setSearchParams] = useSearchParams();
  const [navMode, setNavMode]         = useState<FpgNavMode>(
    URL_TO_NAV[urlSeg] ?? "torneios"
  );
  const [seriesFilter, setSeriesFilter] = useState<SeriesKey>(showInscricoes ? "jovens" : startSeries);
  const [searchQuery, setSearchQuery]  = useState(() => searchParams.get("q") || "");  // filtro de texto dos rankings: jogador ou clube
  // ── Dados (src/data/fpgPageLoader.ts, fpgRankingsLoader.ts) ──────────────
  const { playersDB, escLookup } = useFpgPlayersDB();
  // pull-torneios + Clubes (os Clubes chegam primeiro, já com inscrições/draws)
  const {
    tournaments, fileMeta, loading, error,
    clubesTournaments, clubesLoaded, clubesMeta,
  } = useFpgMainData();
  // Drive/Aquapor mensais (Ranking PJA 2026+) — fora do displayList principal.
  const { pjaExtraTournaments, pjaExtraReady, pjaMembers, pjaPdfSnapshot } = useFpgPjaExtra();
  // Jovens: arrancam no mount, para aparecerem também em "Todos".
  const { jovensTournaments, jovensLoaded, jovensMeta, admissionsMeta } = useFpgJovensData();
  // Ranking Sub-12 e Classificações: ficheiros pré-construídos, lidos ao abrir o tab.
  const { tournaments: sub12Tournaments, loading: sub12Loading } = useLazyRanking(SUB12_RANKING_URL, navMode === "ranking-sub12");
  const { tournaments: classifTournaments, loading: classifLoading } = useLazyRanking(CLASSIFICACOES_URL, navMode === "classificacoes");

  // Sincronização state → URL (query string). Só parâmetros com valor
  // não-default vão para o URL. replace:true evita poluir o histórico.
  useEffect(() => {
    if (ctRedirect) return;  // o <Navigate> do link antigo trata do URL
    const sp = new URLSearchParams(searchParams);
    // search
    if (searchQuery.trim()) sp.set("q", searchQuery.trim()); else sp.delete("q");
    // Normaliza links antigos: `shell` já não faz nada (o CircuitShell é o
    // default das vistas de torneios); `year` e `manuel` eram os filtros da
    // lista antiga de Clubes (hoje são os do CircuitShell).
    sp.delete("shell");
    sp.delete("year");
    sp.delete("manuel");
    if (sp.toString() !== searchParams.toString()) {
      setSearchParams(sp, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  // ── Sync URL→seriesFilter quando o utilizador navega entre /FPG, /FPG/jovens,
  //     /FPG/sto, /FPG/clubes, /FPG/pja sem remontar a página.
  // useState só inicializa UMA vez → se o user entrou em /FPG/jovens e depois
  // clica no topo em "FPG" (→ /FPG), o seriesFilter ficaria preso em "jovens".
  // Este effect alinha o estado com a URL sempre que urlSeg muda.
  //
  // ⚠ Early-return em `/FPG/torneio/:tkey`: essa rota não tem `:filter`, logo
  // urlSeg="" — o effect interpretaria como "volta a Todos" e arrancaria o
  // utilizador da tab em que está (Jovens/Santo/PJA). Nesse caso, a selecção
  // de torneio deve ser local à tab; não é uma mudança de tab.
  useEffect(() => {
    if (params.tkey) {
      // rota /FPG/torneio/:tkey → preservar a série actual. Mas um torneio no URL
      // é SEMPRE a vista «Torneios»: ao «Retroceder» de um ranking para um
      // torneio, o `navMode` ficava no ranking e era ele que se via (10/11/2026).
      if (navMode !== "torneios") setNavMode("torneios");
      return;
    }

    // Navegação por tabs (Ranking PJA / Ranking Sub-12 / Torneios)
    const targetNav = URL_TO_NAV[urlSeg] ?? "torneios";
    if (targetNav !== navMode) setNavMode(targetNav);

    // Series-filter (apenas relevante em navMode=torneios)
    const targetSeries: SeriesKey = isInscritosShortcut
      ? "jovens"
      : (URL_TO_FILTER[urlSeg] ?? "");
    if (targetSeries !== seriesFilter) {
      setSeriesFilter(targetSeries);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSeg, urlSub, isInscritosShortcut, params.tkey]);

  const { melhorias } = useAppContext();

  const tcodePills = useMemo(() => buildTcodePills(melhorias), [melhorias]);

  // Tab JOVENS: Nacionais Jovens + sintéticos + torneios juvenis de outras
  // fontes (pelo nome). Ano, ★Manuel e pesquisa são os do CircuitShell (como em
  // Todos/STO/PJA), por isso aqui só saem Drive/Aquapor e clubes em match play.
  const jovensGroups = useMemo(
    () => buildJovensGroups(selectJovens(separarPeloTcodeReal(jovensCandidates(jovensTournaments, tournaments)), { filterManuel: false, yearFilter: null, searchTerm: "" })),
    [jovensTournaments, tournaments]
  );

  /** pull-torneios + clubes + jovens, UMA entrada por torneio (ver
   *  dedupDisplayTournaments). As provas do Drive e do Circuito Portugal Golf que
   *  aqui vêm (as que os seguidos jogaram) só entram no «Todos» (`todosList`). */
  const displayList = useMemo(
    () => buildDisplayList(separarPeloTcodeReal(dedupDisplayTournaments(tournaments, jovensTournaments))),
    [tournaments, jovensTournaments]
  );

  /** Índice de "edições anteriores" (clube + família do nome → edições noutros
   *  anos). Construído uma vez sobre TODOS os torneios carregados; a tab só
   *  aparece nos torneios com ≥2 edições. Ver fpgPastEditions.tsx. */
  const editionsIndex = useMemo(
    () => buildFpgEditionsIndex([...tournaments, ...jovensTournaments]),
    [tournaments, jovensTournaments],
  );
  /** Quadros de match play (Taça da Federação) — tab "Match Play" na qualificação. */
  const matchplayData = useFpgMatchplay();

  /** Lista de torneios indexados pelo seu ficheiro de origem — alimenta o
   *  popover do clique-direito no FileBadge. Inclui clubes e jovens (que têm
   *  _sourceFile próprio) além dos pull-torneios. */
  const providerTournaments = useMemo(() => {
    const base = [...tournaments, ...jovensTournaments];
    return base.map(t => ({
      _sourceFile: t._sourceFile,
      name: t.name,
      date: t.date,
      tcode: t.tcode,
      ccode: t.ccode,
    }));
  }, [tournaments, jovensTournaments]);

  /** Lista de todos os ficheiros lidos pela página — alimenta o DataSourcesChip. */
  const allSources = useMemo<DataSource[]>(() => {
    const main: DataSource[] = fileMeta.map(m => ({
      path: m.file,
      status: "loaded",
      count: m.count,
      source: m.source,
      lastUpdated: m.lastUpdated,
      group: "main",
    }));
    return [...main, ...clubesMeta, ...jovensMeta, ...admissionsMeta];
  }, [fileMeta, clubesMeta, jovensMeta, admissionsMeta]);

  // Event-groups globais — os mesmos torneios agrupados por (date+ccode) com
  // nome simplificado e split por Jaccard<0.5. Usado pelos tabs "Todos",
  // "Santo" e "PJA" para mostrar 1 linha por evento físico (não 1 por tcode).
  // «Todos» = todas as séries, também o Drive e o Circuito Portugal Golf (10/12/2026,
  // ela: «em todos não estão a aparecer os drives»): os que vêm nos ficheiros da /FPG
  // (os que os seguidos jogaram, de qualquer ano) e os de 2026 em diante que a /FPG
  // já carrega para o Ranking PJA (pjaExtraTournaments). Abrem no separador Drive —
  // uma só versão de cada prova, com a Época e os quadros juntos: o item da lista
  // liga para lá, um deep-link também (tkeyDriveTarget), e nunca abrem por omissão
  // (`foraDoDefault`). Os torneios de clubes em MATCH PLAY vivem na vista
  // /FPG/clubes (um deep-link para eles passa para lá — ver tkeyToClubes) — não
  // fazem sentido na lista strokeplay "Todos".
  const todosList = useMemo(() => {
    const chave = (t: Tournament) => `${t.ccode}-${t.tcode}-${String(t.date ?? "").slice(0, 4)}`;
    const ja = new Set(displayList.map(chave));
    return [
      ...displayList.filter(t => !isClubesMatchPlay(t)),
      ...pjaExtraTournaments.filter(t => !ja.has(chave(t))),
    ];
  }, [displayList, pjaExtraTournaments]);
  const allEventGroups = useMemo(
    () => buildEventGroups(todosList, { mergeEditions: true }),
    [todosList]
  );
  /** Grupos do «Todos» que são provas do Drive: abrem no separador Drive. */
  const gruposDoDrive = useMemo(
    () => new Set(allEventGroups.filter(g => g.entries.every(isDriveOrAquapor)).map(g => g.key)),
    [allEventGroups]
  );

  // Lista PJA (modo circuito) — apenas torneios com "PJA" no nome ou
  // registados em TOURN_PILLS como PJA. Exclui SSerra (tab próprio).
  //
  // Excepção: "Greatgolf Junior Open" não tem "PJA" no nome mas é considerado
  // parte do circuito PJA pela Mariana — incluído explicitamente.
  const pjaList = useMemo(
    () => displayList.filter(t => {
      if (t.ccode === SSERRA_CCODE) return false;  // SSerra tem tab próprio
      if (/PJA/i.test(t.name)) return true;
      if (/greatgolf.*junior/i.test(t.name)) return true;
      const tcodes = t.tcode?.split("+") || [];
      return tcodes.some(tc => TOURN_PILLS[tc] === "PJA");
    }),
    [displayList]
  );

  // Lista EXPANDIDA para o Ranking PJA — a partir de 2026 o ranking inclui,
  // além dos torneios exclusivos PJA, os torneios Drive Tour (FPG), Aquapor
  // (2 primeiros do ano) e Greatgolf Junior Open. Para anos anteriores,
  // mantém o comportamento antigo (só torneios PJA exclusivos).
  // A classificação do tipo e aplicação das regras (GG só R2+R3, Aquapor só
  // para quem não jogou DT, etc.) é feita dentro de PJARankingView.
  const pjaRankingList = useMemo(
    () => {
      const isPJA = (t: Tournament) => {
        // Torneios manuais marcados explicitamente como PJA
        if (t._manual && t._origin === "PJA") return true;
        if (t.ccode === SSERRA_CCODE) return false;
        // Regras partilhadas com a página standalone ranking-pja.vercel.app —
        // fonte única em ranking-pja/pja-rules.mjs (alterar as regras LÁ).
        return isPJACore(t);
      };
      // Combinar displayList (pull-torneios) + drive/aquapor mensais,
      // deduplicando por tcode+ccode+date.
      const out: Tournament[] = displayList.filter(isPJA);
      const seen = new Set(out.map(t => `${t.ccode || "?"}/${t.tcode ?? "?"}/${t.date || "?"}`));
      for (const t of pjaExtraTournaments) {
        if (!isPJA(t)) continue;
        const k = `${t.ccode || "?"}/${t.tcode ?? "?"}/${t.date || "?"}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(t);
      }
      return out;
    },
    [displayList, pjaExtraTournaments]
  );

  const pjaEventGroups = useMemo(() => buildEventGroups(pjaList), [pjaList]);

  // ── Santo da Serra ──
  const santoList = useMemo(
    () => displayList.filter(t => t.ccode === SSERRA_CCODE),
    [displayList]
  );
  const santoEventGroups = useMemo(() => buildEventGroups(santoList), [santoList]);

  // ── Vista de Torneios via CircuitShell (Todos / Jovens / Clubes / Santo da Serra / PJA) ──
  // As vistas de torneios usam o shell partilhado (mesmo componente de /rfeg,
  // /drive, /major, …). Os rankings têm UI própria mais abaixo. O detalhe é
  // delegado ao TournamentDetail da FPG.
  const isJovensView = seriesFilter === "jovens";
  const isClubesView = seriesFilter === "clubes";
  const shellGroups: EventGroup[] = isJovensView ? jovensGroups
    : seriesFilter === "santo" ? santoEventGroups
    : seriesFilter === "" ? allEventGroups
    : pjaEventGroups;

  // Clubes: um torneio = uma entrada (ver buildClubesEntries). O detalhe é o
  // TournamentDetail com as abas «Grupos» e «Match Play» à frente das de
  // resultados, e abre em Grupos. `byId` dá o torneio original ao item da sidebar.
  const clubesShell = useMemo(() => {
    const ents = buildClubesEntries(clubesTournaments);
    const byId = new Map<string, Tournament>();
    ents.forEach((e, i) => {
      const orig = clubesTournaments[i];
      byId.set(e.id, orig);
      for (const d of e.divisions ?? []) {
        const t = d.results!;
        // Em DADOS (11/11/2026 — era um `renderFull`): o shell monta o detalhe.
        d.detail = {
          escLookup, playersDB,
          leadingTabs: clubesLeadingTabs(orig, playersDB), defaultTab: CLUBES_DEFAULT_TAB,
          extraTabs: fpgExtraTabs(editionsIndex, t, playersDB, matchplayData),
          edicoes: fpgEdicoesDaProva(editionsIndex, t),
        };
      }
    });
    return { entries: ents, byId };
  }, [clubesTournaments, escLookup, playersDB, editionsIndex, matchplayData]);

  const shellEntries = useMemo(() => {
    if (isClubesView) return clubesShell.entries;
    // Jovens: ano da edição e contagem de inscritos nos torneios por disputar.
    const ents = isJovensView ? buildJovensEntries(jovensGroups) : buildFpgEntries(shellGroups);
    // O detalhe em DADOS (11/11/2026 — era um `renderFull`), como em todas as
    // páginas: a identidade FPG (escLookup/playersDB) e as abas da página; o shell
    // monta o TournamentDetail e aplica os filtros de jogador da barra.
    // Na FPG cada ESCALÃO é um torneio próprio (ccode-tcode), por isso é a página
    // que sabe quais são as edições irmãs (índice por clube + família do nome, com
    // os aliases curados — fpgPastEditions.tsx) e entrega as abas «Edições
    // anteriores», «Scorecards anteriores» e «Scout» já com elas — desenhadas pelas
    // MESMAS peças do shell (CircuitPastEditionsTab, CircuitPastScorecardsTab,
    // ScoutProva). A config não define editionKey.
    for (const e of ents) for (const d of e.divisions ?? []) {
      const t = d.results!;
      // As edições da prova também para a coluna dos repetentes nas Inscrições (30/11/2026).
      d.detail = { escLookup, playersDB, extraTabs: fpgExtraTabs(editionsIndex, t, playersDB, matchplayData), edicoes: fpgEdicoesDaProva(editionsIndex, t) };
    }
    return ents;
  }, [isClubesView, clubesShell, isJovensView, jovensGroups, shellGroups, escLookup, playersDB, editionsIndex, matchplayData]);

  // Deep-link /FPG/torneio/{ccode}-{tcode} → (grupo, escalão) — ver resolveFpgTkey.
  const shellSel = useMemo(() => resolveFpgTkey(shellEntries, params.tkey), [params.tkey, shellEntries]);

  // Filtro «Circuito» da barra (09/12/2026, ela: «cria um filtro GJG e PJT… para conseguir
  // ver apenas essas provas ou não as ver»): só as provas da Global Junior Golf / do Portugal
  // Junior Tour, ou sem elas. Vive no URL (`?circ=gjg|pjt|gjg-pjt|sem`), como a pesquisa. A
  // prova aberta fica sempre na lista (um link directo para uma prova filtrada abre-a na mesma).
  const circFiltro = searchParams.get("circ") ?? "";
  const entradaPassa = useCallback((e: CircuitEntry, filtro: string) =>
    (e.divisions ?? []).some((d) => passaFiltroCircuito(filtro, circuitoDaProva(d.results ?? {}))), []);
  const shellEntriesVistas = useMemo(
    () => (circFiltro ? shellEntries.filter((e) => e.id === shellSel.id || entradaPassa(e, circFiltro)) : shellEntries),
    [circFiltro, shellEntries, shellSel.id, entradaPassa]);
  // Mudar o filtro: se a prova aberta não passa, volta-se à lista da série (o shell abre a
  // mais recente das que ficam); a aba é de cada prova, sai.
  const mudaCircuito = useCallback((v: string) => {
    const sp = new URLSearchParams(location.search);
    if (v) sp.set("circ", v); else sp.delete("circ");
    sp.delete("tab");
    const aberta = shellEntries.find((e) => e.id === shellSel.id);
    const seg = FILTER_TO_URL[seriesFilter];
    const base = !v || (aberta && entradaPassa(aberta, v)) ? location.pathname : (seg ? `/FPG/${seg}` : "/FPG");
    const s = sp.toString();
    navigate(base + (s ? `?${s}` : ""), { replace: true });
  }, [location.search, location.pathname, shellEntries, shellSel.id, seriesFilter, entradaPassa, navigate]);

  // Um torneio do Drive ou do Circuito Portugal Golf pedido em /FPG/torneio/ (vem
  // nos drive-data mensais, ou chega pelas inscrições — os quadros do Circuito que
  // a /provas liga —, e não entra nas listas daqui) → a série Drive, onde ele vive.
  const tkeyDriveTarget = useMemo(() => {
    if (!params.tkey) return null;
    // Aberto no «Todos» mas é uma prova do Drive → o separador Drive.
    const doDrive = !!shellSel.id && seriesFilter === "" && gruposDoDrive.has(shellSel.id);
    if (shellSel.id && !doDrive) return null;
    const p = parseTournKey(params.tkey);
    if (!p) return null;
    if (doDrive) return tournamentUrl("drive", p.ccode, p.tcode);
    const casa = (t: Tournament) => t.ccode === p.ccode && String(t.tcode ?? "").split("+").includes(p.tcode);
    const hit = pjaExtraTournaments.some(casa)
      || jovensTournaments.some(t => casa(t) && isDriveOrAquapor(t))
      || tournaments.some(t => casa(t) && isDriveOrAquapor(t));
    return hit ? tournamentUrl("drive", p.ccode, p.tcode) : null;
  }, [params.tkey, shellSel.id, seriesFilter, gruposDoDrive, pjaExtraTournaments, jovensTournaments, tournaments]);

  // ⚠ Deep-link por resolver: os torneios chegam em lotes (jovens e drives
  // mensais, pequenos, costumam chegar ANTES dos pull-torneios). Com
  // `selectedId` indefinido o shell aplica o seu default — o mais recente do
  // que já chegou (ex.: um jovens) — e reescreve o URL: o deep-link perdia-se e
  // os links da /draws abriam todos o mesmo torneio. Enquanto QUALQUER lote
  // faltar, o shell fica em "a carregar" com um id sentinela.
  //
  // Torneio de clubes que não existe na vista aberta (os de match play não
  // entram em Todos/Jovens; ex.: link de fora para /FPG/torneio/059-10685) →
  // passa para a vista Clubes, onde ele vive. Os que existem na vista aberta
  // ficam nela: clicar num torneio de clubes a partir de Todos NÃO muda para
  // Clubes (a mesma regra «não arrastar» de Jovens).
  const tkeyClubesHit = !isClubesView && !!params.tkey && !shellSel.id
    && !!resolveFpgTkey(clubesShell.entries, params.tkey).id;
  // Match play: sabe-se logo que não está em Todos/Jovens; os outros esperam
  // que a vista aberta acabe de carregar.
  const tkeyToClubes = tkeyClubesHit && (
    isClubesMatchPlay(parseTournKey(params.tkey!) ?? {}) || (!loading && jovensLoaded && pjaExtraReady));
  const tkeyPending = !isClubesView && !!params.tkey && (!!tkeyDriveTarget || (!shellSel.id
    && (loading || !jovensLoaded || !pjaExtraReady || tkeyClubesHit)));

  useEffect(() => {
    if (tkeyToClubes) setSeriesFilter("clubes");
  }, [tkeyToClubes]);

  useEffect(() => {
    if (tkeyDriveTarget) navigate(tkeyDriveTarget + location.search, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tkeyDriveTarget]);

  /** Deep-link canónico de um torneio (ccode-firstTcode), PRESERVANDO a query
   *  menos `tab` (a aba é de cada torneio). */
  const tournHref = useCallback((ccode: string | undefined, tcode: string | undefined): string | undefined => {
    const firstTcode = String(tcode ?? "").split("+")[0];
    const path = ccode && firstTcode ? tournamentUrl("FPG", ccode, firstTcode) : undefined;
    if (!path) return undefined;
    const sp = new URLSearchParams(location.search);
    sp.delete("tab");
    const s = sp.toString();
    return s ? `${path}?${s}` : path;
  }, [location.search]);

  // Navega o URL para o tcode canónico de uma divisão. Sem `tab`, o
  // TournamentDetail abre na sua aba por omissão (Grupos nos Clubes).
  const shellNavToDiv = useCallback((divKey: string, replace: boolean) => {
    const p = parseTournKey(divKey);
    if (!p) return;
    const target = tournHref(p.ccode, p.tcode);
    if (target && location.pathname + location.search !== target) navigate(target, { replace });
  }, [location.pathname, location.search, navigate, tournHref]);

  const shellConfig: CircuitConfig = isClubesView ? CLUBES_CONFIG : {
    ...FPG_CONFIG,
    grouping: seriesFilter === "" ? "month-year" : "year",
    ...(seriesFilter === "" ? { foraDoDefault: (e: CircuitEntry) => gruposDoDrive.has(e.id) } : {}),
    escalaoSource: "fpg",
    title: seriesFilter === "santo" ? "⛳ Santo da Serra"
      : seriesFilter === "" ? "🇵🇹 FPG — Todos"
      : isJovensView ? "🏆 Jovens" : "🏆 PJA",
  };
  const shellView = (
    <CircuitShell
      // Clubes remonta o shell: os filtros começam com ★Manuel ligado
      // (CLUBES_CONFIG.defaultToggles), como na lista antiga.
      key={isClubesView ? "clubes" : "fpg"}
      entries={shellEntriesVistas}
      config={shellConfig}
      // Jovens: os ficheiros jovens_*.json chegam à parte — sem esta espera o
      // shell abria um juvenil dos pull-torneios e reescrevia o URL. Clubes só
      // espera pelos seus ficheiros (chegam antes dos pull-torneios).
      loading={isClubesView ? !clubesLoaded : (loading || tkeyPending || (isJovensView && !jovensLoaded))}
      selectedId={shellSel.id ?? (tkeyPending ? "__tkey-pending__" : undefined)}
      selectedDivKey={shellSel.divKey}
      onSelectEntry={(e) => {
        const rep = fpgRepDivision(e.divisions ?? []);
        if (rep) shellNavToDiv(rep.key, true);
      }}
      onSelectDivision={(_e, d) => shellNavToDiv(d.key, true)}
      // Paridade total da sidebar: reusa o MESMO TournSidebarItem do render
      // clássico (pills NACIONAL/JUNIOR/9H/SSerra/Clube, 🔗 por-tcode, FileBadge
      // da fonte, contagem de inscritos), mas com click/href do shell.
      // O grupo vem por id (= EventGroup.key). Jovens tem item próprio (região,
      // dd/mm, REGIONAL + escalões) e Clubes também (progresso «R2/3»).
      renderSidebarItem={(entry, { active, onSelect }) => {
        if (isClubesView) {
          const t = clubesShell.byId.get(entry.id);
          return t ? renderClubesSidebarItem(t, entry, { onClick: onSelect, href: tournHref(t.ccode, t.tcode), isActive: active }) : null;
        }
        const g = shellGroups.find(gr => gr.key === entry.id);
        if (!g) return null;
        // Prova do Drive no «Todos»: o item leva ao separador Drive.
        if (seriesFilter === "" && gruposDoDrive.has(g.key)) {
          const drive = tournamentUrl("drive", g.entries[0]?.ccode, String(g.entries[0]?.tcode ?? "").split("+")[0]);
          return renderSidebarItem(g, { onClick: () => navigate(drive), href: drive, isActive: false });
        }
        const href = tournHref(g.entries[0]?.ccode, g.entries[0]?.tcode);
        const jg = isJovensView ? jovensGroups.find(gr => gr.key === entry.id) : undefined;
        return jg
          ? renderJovensSidebarItem(jg, { onClick: onSelect, href, isActive: active })
          : renderSidebarItem(g, { onClick: onSelect, href, isActive: active });
      }}
    />
  );

  // Vistas de torneios servidas pelo CircuitShell (Todos/Jovens/Clubes/Santo/
  // PJA). O shell traz a sua própria pesquisa + toggle de sidebar, por isso os
  // equivalentes da toolbar exterior são escondidos aqui (evita chrome
  // duplicado). O painel de inscrições e os modos Ranking/Classificações
  // mantêm a toolbar exterior.
  const shellTorneios = navMode === "torneios" && !showInscricoes;

  /** Item de sidebar da vista Clubes: o mesmo TournSidebarItem, com o campo
   *  seguido do progresso («· R2/3») quando o torneio vai a meio, «N jog»
   *  (num match play, os jogadores dos confrontos) e ★Manuel também pelos
   *  confrontos. Cor de Clubes na borda. */
  function renderClubesSidebarItem(t: Tournament, entry: CircuitEntry, opts: { onClick: () => void; href?: string; isActive: boolean }) {
    const playedR = Math.max(0, ...t.players.map(p => p.roundScores?.length ?? 0));
    const nR = t.rounds || 1;
    const progressSuffix = nR > 1 && playedR > 0 && playedR < nR ? ` · R${playedR}/${nR}` : "";
    const sidebarT: SidebarItemTournament = {
      ...t,
      playerCount: entry.playerCount,
      campo: (t.campo || "") + progressSuffix,
      _manuelInscrito: !!entry.hasManuel,
    };
    return (
      <TournSidebarItem
        key={entry.id}
        t={sidebarT}
        isActive={opts.isActive}
        onClick={opts.onClick}
        href={opts.href}
        accentColor={SIDEBAR_ACCENT.clubes}
      />
    );
  }

  /** Item de sidebar da vista Jovens: nome do evento, ★Manuel (também pré-jogo),
   *  «N jog» somado dos escalões, pill REGIONAL + um EscPill por escalão e, no
   *  rodapé, a região/organização (pelo ccode) e a data dd/mm (o ano está no
   *  cabeçalho de secção). Sem ClubePill nem data automática do item. */
  function renderJovensSidebarItem(g: JovensGroup, opts: { onClick: () => void; href?: string; isActive: boolean }) {
    const t0 = g.entries[0];
    const totalJog = somaDe(g.entries, e => (e.playerCount || e.players.length));
    const regionLabel = REGION_LABEL[t0.ccode ?? ""] ?? t0.ccode ?? "";
    const ddmm = g.date ? fmtDateShort(g.date) : "";
    const sidebarT: SidebarItemTournament = {
      ...t0,
      name: g.name,
      playerCount: totalJog,
      escalao: null,
      ccode: "",        // sem ClubePill automático
      date: undefined,  // sem data automática
      _manuelInscrito: g.entries.some(tournamentHasManuel),
    };
    return (
      <TournSidebarItem
        key={g.key}
        t={sidebarT}
        isActive={opts.isActive}
        onClick={opts.onClick}
        href={opts.href}
        accentColor={SIDEBAR_ACCENT.tour}
        extraPills={
          <span className="inline-flex flex-wrap gap-3 mt-2">
            {g.isRegional && !g.isNacional && <PillBadge pill="REGIONAL" />}
            {g.entries.map(e => <EscPill key={e.tcode} esc={e.escalao ?? ""} />)}
          </span>
        }
        footer={
          <div className="flex-center gap-6 mt-3">
            {regionLabel && <span className="region-pill">{regionLabel}</span>}
            <span className="fs-11 c-muted">{ddmm}</span>
          </div>
        }
      />
    );
  }

  /** Renderiza item de sidebar para uma EventGroup.
   *  - Singleton (entries.length === 1): comportamento idêntico ao anterior.
   *  - Grupo (entries.length > 1): nome simplificado + pill "N escalões" +
   *    pills agregados de todas as entradas. */
  function renderSidebarItem(g: EventGroup, opts: { onClick: () => void; href?: string; isActive: boolean }) {
    const isMulti = g.entries.length > 1;
    // Escalão aberto no URL dentro do grupo (ou o primeiro) — é dele que sai o
    // campo/tcode/players do `tData`.
    const activeEntry = g.entries.find(e => fpgMemberKey(e) === shellSel.divKey) ?? g.entries[0];

    // Pill dinâmico (REGIONAL, NACIONAL, etc.) agregando todos os tcodes do grupo.
    // Por CLUBE + tcode: a FPG repete tcodes entre clubes (o NACIONAL de 000-10825
    // aparecia no «XII Aberto CGSS», 007-10825).
    const pillVal = g.entries.flatMap(e => (e.tcode || "").split("+").map(tc =>
      TOURN_PILLS[tc] || tcodePills?.[`${String(e.ccode ?? "").padStart(3, "0")}-${tc}`])).find(Boolean);

    // Contagem de escalões (só se houver mais que 1 entrada).
    const counterPill = isMulti ? (
      <span className="p p-sm p-muted" title={g.entries.map(e => e.escalao || "?").join(" · ")}>
        {g.entries.length} esc.
      </span>
    ) : null;
    const tournPill = pillVal && pillVal !== "PJA" && pillVal !== "SSERRA"
      ? <span className={`p p-sm p-tourn p-${pillVal.toLowerCase()}`}>{pillVal}</span>
      : null;
    const extraPills = (counterPill || tournPill) ? <>{counterPill}{tournPill}</> : null;

    // Número de jogadores: quando grupo, soma distinct por jogador (um player
    // pode aparecer em múltiplos escalões se o organizador o listou assim —
    // raro). Simples e suficiente: somar playerCount de cada entrada.
    const nJog = isMulti
      ? somaDe(g.entries, e => (e.playerCount || e.players.filter(p => !isDNS(p)).length))
      : (activeEntry.playerCount || activeEntry.players.filter(p => !isDNS(p)).length);

    // Nome a mostrar: simplificado se grupo; original se singleton (preserva
    // aspectos como "R1/R2/Total" em torneios multi-ronda sintéticos).
    const displayName = isMulti ? g.name : (activeEntry.name || g.name);

    // tcode "combinado" para a chave React — apenas para diferenciar elementos.
    const keyTcodes = g.entries.map(e => e.tcode).join("+");

    const tData: SidebarItemTournament = {
      ...activeEntry,
      name: displayName,
      // Escalão: só mostrar no pill quando é singleton; em grupo o escalão
      // varia por entrada → não cabe num pill único.
      escalao: isMulti ? null : activeEntry.escalao,
      playerCount: nJog,
      pill: pillVal,
      _manuelInscrito: g.entries.some(tournamentHasManuel),
    };
    // `opts` (click/href/isActive) vem do CircuitSidebar: o click navega
    // preservando a query e o href é o deep-link canónico (ccode-firstTcode).
    return (
      <TournSidebarItem
        key={(activeEntry._isSynthetic ? "synth_" : "") + keyTcodes + "_" + g.date}
        t={tData}
        isActive={opts.isActive}
        onClick={opts.onClick}
        extraPills={extraPills}
        href={opts.href}
      />
    );
  }

  // Controlos da barra — na barra do CircuitShell (Torneios) ou na própria (outros modos).
  const fpgLead = (<>
          <ToolbarTitle>🏌️ FPG</ToolbarTitle>
          <DataSourcesChip sources={allSources} />
          {/* Pesquisa exterior: só nos modos Ranking/Classificações (filtra
              jogadores). Nas vistas de torneios é o CircuitShell que pesquisa. */}
          {!loading && navMode !== "torneios" && (<>
            <ToolbarSep />
            <SearchInput value={searchQuery} onChange={setSearchQuery} ariaLabel="Pesquisar"
              placeholder={navMode === "inscricoes-abertas" ? "torneio, clube ou zona…" : navMode === "ranking-sub12" ? "jogador…" : "jogador ou clube…"} />
          </>)}
          {!loading && (<>
            {/* Vista e Série (com o «Drive», que é a página /FPG/drive): a peça
                partilhada com a DrivePage. */}
            <FpgSeparadores vista={navMode} serie={seriesFilter}
              onVista={(key) => {
                setNavMode(key);
                setSeriesFilter("");
                const seg = NAV_TO_URL[key];
                const target = seg ? `/FPG/${seg}` : "/FPG";
                if (location.pathname !== target) navigate(target);
              }}
              onSerie={(key) => {
                if (key === "drive") { navigate(urlDaSerie(key)); return; }
                setSeriesFilter(key);
                // Preserva a query (ex.: ?q=…); remove `tab` (é por-torneio).
                const _sp = new URLSearchParams(location.search);
                _sp.delete("tab");
                const _s = _sp.toString();
                navigate(urlDaSerie(key) + (_s ? `?${_s}` : ""));
              }} />
            {navMode === "torneios" && (<>
              {/* Circuitos de fora na /FPG: Global Junior Golf e Portugal Junior Tour —
                  só essas provas, ou sem elas (`circuitoDaProva`). Os Clubes não têm. */}
              {seriesFilter !== "clubes" && (<>
                <ToolbarSep />
                {/* O mesmo interruptor segmentado das séries e dos anos (09/12/2026, ela: a caixa
                    de escolha «não tem nada a ver com nada»). */}
                <TabRow ariaLabel="Circuito" active={circFiltro}
                  tabs={FILTRO_CIRCUITO.map(({ key, label, title }) => ({ key: key as string, label, title }))}
                  onChange={mudaCircuito} />
              </>)}
            </>)}
            </>)}
  </>);
  const fpgTrail = (<>
            {!loading && (<>
            <ExtLink href="https://scoring-pt.datagolf.pt/scripts/tournaments.asp?club=ALL&ack=XH256YF45T"
              className="ext-link-outline fs-11 fw-600">
              FPG Torneios ↗
            </ExtLink>
          </>)}
          {/* Slot de portal: o PJARankingView renderiza os seus filtros (anos,
              sexo, escalões) aqui via createPortal em vez de ter toolbar própria.
              ⚠ FORA do guard `!loading`: a vista de ranking monta antes de a
              FPGPage acabar de carregar e procura o slot no primeiro render —
              se ele ainda não existisse, os filtros caíam na toolbar de
              fallback e apareciam numa segunda linha. */}
          {(navMode === "ranking-pja" || navMode === "classificacoes" || navMode === "ranking-sub12") && <>
            {!loading && <ToolbarSep />}
            <div id="pja-toolbar-slot" className="u-d-contents" />
          </>}
  </>);

  // Link antigo `/FPG/clubes?ct=…` → `/FPG/torneio/…` (depois de todos os hooks).
  if (ctRedirect) return <Navigate to={ctRedirect} replace />;

  return (
    <DataSourcesProvider tournaments={providerTournaments}>
    <div className="tourn-layout">

      {/* ── Toolbar mobile-first: scroll horizontal em vez de grid ── */}
      {/* Uma só barra (13/10/2026): nas vistas do shell (Torneios) os controlos
          da página entram na barra do CircuitShell (CircuitToolbarSlotCtx). */}
      {!shellTorneios && (
      <div className="u-bb-1px-solid-border-light">
        <Toolbar>
          {fpgLead}
          <div className="flex-1 u-minw-8px" />
          {fpgTrail}
        </Toolbar>
      </div>
      )}

      {error && (
        <div className="fw-600 fs-13 c-danger u-p-16px-20px">
          ⚠️ {error}
        </div>
      )}

      {/* Torneios (Todos / Jovens / Clubes / Santo da Serra / PJA) — vista via CircuitShell */}
      {shellTorneios && (
        <CircuitToolbarSlotCtx.Provider value={{ lead: fpgLead, trail: fpgTrail, hideTitle: true }}>
          {shellView}
        </CircuitToolbarSlotCtx.Provider>
      )}

      {/* Painel de inscrições dos Nacionais de Jovens — /FPG/jovens/inscritosCN,
          /FPG/inscritosCN, /FPG/inscritos. Fora do CircuitShell. A entrada na
          sidebar foi desligada a 2026-04-27 (inscrições do Nacional Sub-12
          fechadas); as rotas e o InscricoesPanel ficam para próximas edições. */}
      {navMode === "torneios" && showInscricoes && (
        <div className="fpg-pane-scroll">
          <InscricoesPanel />
        </div>
      )}

      {/* Inscrições abertas em todos os clubes (23/11/2026) — scripts/scrape-inscricoes-abertas.js */}
      {navMode === "inscricoes-abertas" && (
        <div className="flex-1 u-oy-auto u-ox-hidden u-minh-0">
          <InscricoesAbertasView query={searchQuery} />
        </div>
      )}

      {/* Ranking Sub-12 (e abaixo) — média dos 8 melhores SD oficiais de cada
          miúdo. Ver scripts/build-sub12-ranking.js. */}
      {navMode === "ranking-sub12" && (
        <div className="flex-1 u-oy-auto u-ox-hidden u-minh-0">
          <PJARankingView
            pjaList={sub12Tournaments}
            playersDB={playersDB}
            loading={sub12Loading}
            externalFilterName={searchQuery}
            specialRules={false}
            metric="sd"
            showMeters
            hcpFilterMax={25}
            emptyLabel="Sem torneios Sub-12."
          />
        </div>
      )}

      {/* CLASSIFICAÇÕES — ranking do calendário dos jogadores de referência
          (ver scripts/build-classificacoes.js). Reusa a vista do ranking PJA
          com as regras específicas do circuito PJA desligadas. */}
      {navMode === "classificacoes" && (
        <div className="flex-1 u-oy-auto u-ox-hidden u-minh-0">
          <PJARankingView
            pjaList={classifTournaments}
            playersDB={playersDB}
            loading={classifLoading}
            externalFilterName={searchQuery}
            specialRules={false}
            emptyLabel="Sem torneios para classificar."
          />
        </div>
      )}

      {/* Ranking PJA */}
      {navMode === "ranking-pja" && (
        <div className="flex-1 u-oy-auto u-ox-hidden u-minh-0">
          <PJARankingView pjaList={pjaRankingList} playersDB={playersDB} loading={loading} pjaMembersByYear={pjaMembers} pjaPdfSnapshotByYear={pjaPdfSnapshot} externalFilterName={searchQuery} />
        </div>
      )}
    </div>
    </DataSourcesProvider>
  );
}

export default function TorneiosAnalisePage() {
  return <Content />;
}
