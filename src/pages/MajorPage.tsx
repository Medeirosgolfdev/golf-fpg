/**
 * MajorPage.tsx — 🏆 MAJOR (Doral + BJGT/EOWAGR + GolfGenius/GolfBox) no CircuitShell.
 *
 * Funde as antigas páginas Doral e BJGT numa única página-mãe assente no
 * CircuitShell, agrupada por série e ano. Cada série/ano é um "torneio" com
 * divisões por categoria (escalão). O detalhe reutiliza os módulos ricos de
 * cada origem (HoleDiff/ManuelDay/Field Stats + evolução ano-a-ano) via os
 * helpers exportados `bjgtMajorDivision` / `doralMajorDivision`.
 *
 * Os dados (catálogo, ficheiros de cada fonte, conversão para o formato FPG,
 * draws, evolução) vivem em src/data/major/ desde 21/10/2026; aqui fica o que
 * se desenha (tabs, colunas, TournamentDetail).
 *
 * As rotas antigas /doral e /bjgt redireccionam para /major (ver App.tsx).
 */
import { withDivisionModel } from "../data/model/division";
import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useJson } from "../hooks/useJson";
import { usePasswordGate } from "../hooks/usePasswordGate";
import PasswordGate from "../ui/PasswordGate";
import LoadingState from "../ui/LoadingState";
import CircuitShell from "../ui/circuit/CircuitShell";
import type { CircuitEntry, CircuitConfig, CircuitDivision } from "../ui/circuit/types";
import MatchplayView from "../ui/circuit/MatchplayView";
import { bjgtEvoFor, bjgtMajorDivision } from "./BJGTPage";
import { evoDaDivisao } from "../ui/evo";
import { doralEvoFor, doralMajorDivision } from "./DORALPage";
import MajorVeteransView from "./major/MajorVeteransView";
import { C } from "../utils/colors";
import type { BlueGolfInscritosFile, TDef } from "../data/major/bluegolf";
import { aceitesParaInscricoes } from "../data/major/aceites";
import type { DoralEntry } from "../data/major/doral";
import { JOB_DIV_LABELS, JOB_DRAW_HIDE_COLS, jobFileDivisions, jobScorecardOptions } from "../data/major/jobFile";
import {
  BLUEGOLF_SOURCE_URL, isBlueGolfSource, loadBlueGolfDefs, loadBlueGolfInscritos, loadDoralEntries, loadMajorJobData,
  type MajorCatalog, type MajorCatalogEntry, type MajorJobData,
} from "../data/major/majorLoader";



/** Ordena escalões: Boys antes de Girls, idade crescente (7&U→…→16-18), WAGR no fim. */
function majorDivCompare(a: CircuitDivision, b: CircuitDivision): number {
  const key = (d: CircuitDivision): [number, number] => {
    const lab = d.tabLabel || d.escalao;
    // Boys/Girls no início ("Boys 13-14") ou no FIM ("Under 12 Boys" — CoC).
    const g = /^\s*boys/i.test(lab) ? 0 : /^\s*girls/i.test(lab) ? 1
      : /\bboys\b/i.test(lab) ? 0 : /\bgirls\b/i.test(lab) ? 1 : 2;
    const m = lab.match(/\d+/);
    const age = /wagr/i.test(lab) ? 999 : (m ? parseInt(m[0], 10) : 998);
    return [g, age];
  };
  const ka = key(a), kb = key(b);
  return ka[0] - kb[0] || ka[1] - kb[1];
}

/* ═══════════════════════════════════════════════════════════════════════
   Divisões do CircuitShell (o que se desenha) a partir dos dados de
   src/data/major/. Carregamento LAZY: a lista sai do major-catalog.json e o
   detalhe de cada torneio só carrega ao clicar (`loadDivisions`).
   ═══════════════════════════════════════════════════════════════════════ */

/** BJGT / EOWAGR / FCG / JWGC: os escalões do ano (os do ano-irmão só entram
 *  na evolução ano-a-ano). */
function blueGolfDivisions(year: number, defs: TDef[], inscritos?: BlueGolfInscritosFile | null): CircuitDivision[] {
  const ano = defs.filter((d) => d.year === year);
  const inscricoes = (cat: string) => {
    const dv = inscritos?.divisions.find((x) => x.category === cat);
    return dv ? aceitesParaInscricoes(cat, dv.accepted, inscritos?.acceptedList?.published, "Inscritos") : undefined;
  };
  const comResultados = ano.map((d) => {
    const { evo, evoYear } = bjgtEvoFor(d, defs);
    return bjgtMajorDivision(d, evo, evoYear, BLUEGOLF_SOURCE_URL.get(d.id), inscricoes(d.category));
  });
  // Edição por jogar: um escalão por divisão da lista de inscritos, sem resultados
  // (nem par — sem par oficial fica sem par).
  const soInscritos = (inscritos?.divisions ?? [])
    .filter((dv) => !ano.some((d) => d.category === dv.category))
    .map((dv) => bjgtMajorDivision({
      id: `${inscritos!.series}${year}_${dv.category}`, label: `${year} // ${dv.category}`, shortLabel: `${year} ${dv.category}`,
      manuelName: "", year, category: dv.category, series: inscritos!.series as TDef["series"],
      data: { tournament: inscritos!.tournament, course: inscritos!.course, par: [], parF9: 0, parB9: 0, parTotal: 0, players: [] },
    }, undefined, undefined, inscritos!.acceptedList?.url, inscricoes(dv.category)));
  return [...comResultados, ...soInscritos].sort(majorDivCompare);
}

/** Doral: os escalões do ano, com a evolução sobre todos os anos anteriores. */
function doralDivisions(year: number, entries: DoralEntry[]): CircuitDivision[] {
  return entries
    .filter((e) => e.year === year)
    .map((e) => doralMajorDivision(e, doralEvoFor(e, entries)))
    .sort(majorDivCompare);
}

/** Junior Orange Bowl: Rapazes/Raparigas no leaderboard do shell. Antes da prova só há a
 *  lista de inscritos, numa divisão única (a fonte não separa rapazes de raparigas). */
function jobDivisions({ file, files }: MajorJobData): CircuitDivision[] {
  return jobFileDivisions(file, files, (d, idx) => (d.accepted ? d.division : JOB_DIV_LABELS[idx] || d.division), false).map((d): CircuitDivision => {
    return {
      key: d.key,
      escalao: d.label,
      tabLabel: d.label,
      hasManuel: d.hasManuel,
      results: d.division.accepted ? undefined : d.results,
      admissions: aceitesParaInscricoes(d.label, d.division.accepted, file.acceptedList?.published, "Inscritos"),
      scOptions: jobScorecardOptions(),
      ...evoDaDivisao(d.results, d.evo, d.evoYear),
    };
  });
}

/** FM e eventos GolfGenius/GolfBox em formato JobFile de UMA ou VÁRIAS
 *  divisões (FSGA, Under Armour, México, CoC, Evian, Faldo, ETC, Estónia,
 *  Optimist…). Detalhe IDÊNTICO à FPGPage: TournamentDetail com tabs flat
 *  intercaladas (Draw R{n} · R{n} · Resumo · Scorecards) e a evolução
 *  ano-a-ano. `hideHeader`: o cabeçalho (nome + campo + pills) é o do shell
 *  (`renderFullKeepHeader`). A ordem das divisões é a do ficheiro, excepto no
 *  FM (`sortByAge`: 10 and Under → 11 & 12 → 13 & 14 → 15 …). */
function ggJobDivisions({ def, file: f, files, matchplay }: MajorJobData): CircuitDivision[] {
  const linkLabel = def.linkLabel ?? "Resultados GolfGenius";
  // (a seta ↗ para o Kids 2 nos nomes é do próprio detalhe, em todas as provas de fora)
  const scOpts = jobScorecardOptions({ showRatings: def.showRatings, showAges: def.showAges });
  // Match play (brackets ETC) — tab extra no TournamentDetail.
  const mpBase = matchplay ? [{ key: "matchplay", label: "Match Play", content: <MatchplayView data={matchplay} /> }] : [];
  const shareEvent = def.eventName ? `${def.eventName} ${f.year}` : (f.tournament || `${def.series} ${f.year}`);
  const shareCourse = f.course || def.defaultCourse || undefined;
  const divisions = jobFileDivisions(f, files, (d) => d.division || def.series, true).map((d): CircuitDivision => {
    const dv = d.division;
    return {
      key: d.key,
      escalao: d.label,
      tabLabel: d.label,
      hasManuel: d.hasManuel,
      results: d.results,
      // Link para a página de resultados deste escalão (no FM cada age group
      // tem a sua própria página /pages/{id}). Fica no header do detalhe.
      // (`f.links`: as outras páginas da prova no organizador — informação, horários.)
      links: dv.source || f.links?.length
        ? [...(dv.source ? [{ label: linkLabel, icon: "🔗", url: dv.source }] : []), ...(f.links ?? []).map((l) => ({ ...l, icon: "🔗" }))]
        : undefined,
      // Detalhe IDÊNTICO à FPG, em DADOS (11/11/2026 — era um `renderFull`): o
      // shell monta o TournamentDetail com estas opções, sob o SEU cabeçalho
      // (título, campo, pílulas, link do escalão), e junta-lhe as abas comuns
      // (Época, Edições anteriores, Scorecards anteriores, Scout) e os filtros
      // de jogador da barra. Da página só a aba «Match Play».
      // As opções dos cartões, as colunas de evolução e o resumo dos regressados
      // são da divisão, como nas outras provas de fora (BJGT, Doral).
      scOptions: { ...scOpts, shareEvent, shareCourse },
      ...evoDaDivisao(d.results, d.evo, d.evoYear),
      detail: {
        accShowCols: { esc: false, fed: false, tee: false, hcp: !!def.showRatings },
        drawHideCols: {
          ...JOB_DRAW_HIDE_COLS,
          ...(dv.players.some((p) => typeof p.hcp === "number") ? { hcp: false } : {}),
          ...(dv.players.some((p) => p.dob || p.birthYear || p.birthYearEst) ? { nasc: false } : {}),
        },
        extraTabs: mpBase.length ? mpBase : undefined,
      },
    };
  });
  return def.sortByAge ? divisions.sort(majorDivCompare) : divisions;
}

/** Fontes com várias etapas/fases por ano (id `{src}:ano:n`). */
const MULTI_ETAPA = new Set(["ejt", "optimist", "faldo", "rockleague", "bjgtcl", "hjgt"]);

const MAJOR_CONFIG: CircuitConfig = {
  routeBase: "/major",
  title: "🎖️ MAJOR",
  color: C.major,
  textColor: C.white,
  grouping: "year",
  sourceColors: C.majorSrc,
  sourceLabels: { doral: "DORAL", bjgt: "BJGT", bjgtcl: "BJGT Classic",eowagr: "EU", job: "JOB", fm: "FM", fsga: "FSGA", uajt: "UA", mexnacional: "MÉX", icopa: "Bobby Díaz", interzonas: "Interzonas", avtrophy: "BEL U14", ebtc2: "ETC Boys", egtc: "ETC Girls", elg: "ETC Ladies", eatc: "ETC Men", eatc2: "ETC Men 2", eym: "Young Masters", ejo: "EST Jr Open", ejt: "EST Jr Tour", fcg: "FCG", fcgint: "FCG Intl", jwgc: "JWGC", coc: "CoC", uaworlds: "UA Worlds", reidtrophy: "Reid Trophy", optimist: "Optimist", evianjc: "Evian JC", faldomadeira: "Faldo Madeira", faldo: "Faldo Europa", rockleague: "Rock League", hjgt: "HJGT" },
  filters: { search: true, year: true, source: true, toggles: ["manuel", "pt", "top10", "veteranos", "regressados", "subiram"] },
  // Identidade de torneio entre anos = a FONTE (coc, fsga, uajt, bjgt, doral…).
  // O shell constrói a tab "Edições anteriores" das entradas irmãs e entrega-a
  // às divisões do TournamentDetail (trailing-tab) E às `renderFull` (via extras).
  // "Edições anteriores" = mesma prova ao longo dos anos. Nos multi-etapa/fase
  // (Estonian Junior Tour, Optimist Phase 1-3) a "mesma prova" é a MESMA
  // etapa/fase (nº no id `{src}:ano:n`) — sem isto as etapas de um ano
  // contavam como N "edições".
  editionKey: (entry) => (entry.source && MULTI_ETAPA.has(entry.source)
    ? `${entry.source}:${entry.id.split(":")[2] ?? ""}` : entry.source || null),
  // Tab "Época": as etapas/fases do MESMO ANO do circuito.
  seasonKey: (entry) => (entry.source && MULTI_ETAPA.has(entry.source) ? entry.source : null),
  veteranoThreshold: 3,
  loadingMessage: "A carregar MAJOR…",
  // Tab "✈️ Internacionalizações" (menu ⓘ Info): ranking de jogadores por nº de
  // torneios internacionais / anos / circuitos. Lê major-veterans.json lazy.
  specialItems: [
    {
      key: "internacionalizacoes",
      label: "✈️ Internacionalizações",
      render: () => (
        <MajorVeteransView sourceLabels={MAJOR_CONFIG.sourceLabels} sourceColors={MAJOR_CONFIG.sourceColors} />
      ),
    },
  ],
};

/** Devolve o `loadDivisions` adequado à fonte do torneio do catálogo. */
function loadDivisionsFor(cat: MajorCatalogEntry): () => Promise<CircuitDivision[]> {
  const load = async (): Promise<CircuitDivision[]> => {
    if (isBlueGolfSource(cat.source)) {
      const [defs, inscritos] = await Promise.all([
        loadBlueGolfDefs(cat.source, cat.year, cat.id.split(":")[2]),
        loadBlueGolfInscritos(cat.source, cat.year),
      ]);
      return blueGolfDivisions(cat.year, defs, inscritos);
    }
    if (cat.source === "doral") return doralDivisions(cat.year, await loadDoralEntries(cat.year));
    const data = await loadMajorJobData(cat);
    if (!data) return [];
    return data.def.layout === "job" ? jobDivisions(data) : ggJobDivisions(data);
  };
  // Modelo comum (src/data/model): formato, estado, buracos, cut, par.
  return async () => (await load()).map(withDivisionModel);
}

/** Entry LEVE (só metadata do catálogo) — o detalhe carrega lazy no shell. */
function catalogToEntry(cat: MajorCatalogEntry): CircuitEntry {
  return {
    id: cat.id,
    year: cat.year,
    name: cat.name,
    series: cat.series,
    source: cat.source,
    course: cat.course,
    dateStart: cat.dateStart,
    dateEnd: cat.dateEnd,
    sourceUrl: cat.sourceUrl,
    escalao: cat.escalao,
    playerCount: cat.playerCount,
    roundsCount: cat.roundsCount,
    divisionCount: cat.divisionCount,
    hasManuel: cat.hasManuel,
    hasPt: cat.hasPt,
    wagr: cat.wagr,
    loadDivisions: loadDivisionsFor(cat),
  };
}

function MajorContent() {
  const navigate = useNavigate();
  const params = useParams<{ source?: string; year?: string }>();
  // Sem catálogo (404 ou erro): a página abre vazia.
  const { data: catalog, loading } = useJson<MajorCatalog>("/data/major-catalog.json");

  const entries = useMemo(() => (catalog?.entries ?? []).map(catalogToEntry), [catalog]);

  // Índice de veteranos pré-calculado (o shell não tem os jogadores em memória
  // no modo lazy) — alimenta o toggle ✦ Veteranos.
  const veteranIndex = useMemo(() => {
    const m = new Map<string, number>();
    if (catalog?.veteranIndex) for (const [k, n] of Object.entries(catalog.veteranIndex)) m.set(k, n);
    return m;
  }, [catalog]);

  const config = useMemo<CircuitConfig>(() => ({ ...MAJOR_CONFIG, veteranIndex }), [veteranIndex]);

  // Torneio seleccionado via URL (/major/:source/:year → id "source:year").
  const selectedId = params.source && params.year ? `${params.source}:${params.year}` : undefined;

  if (loading) return <LoadingState message="A carregar MAJOR…" />;
  return (
    <CircuitShell
      entries={entries}
      config={config}
      selectedId={selectedId}
      onSelectEntry={(e) => {
        // Ids têm 2 segmentos ("ejo:2026") ou 3 nas etapas multi-evento do
        // Estonian Junior Tour ("ejt:2026:3"). Partir SÓ na primeira ":" e
        // manter o resto no segmento :year do URL (/major/ejt/2026:3) — split
        // em [src, yr] perdia a etapa e todas as etapas do ano caíam no mesmo
        // URL (só dava para abrir a default).
        const i = e.id.indexOf(":");
        navigate(`/major/${e.id.slice(0, i)}/${e.id.slice(i + 1)}`);
      }}
    />
  );
}

export default function MajorPage() {
  const { unlocked, unlock } = usePasswordGate();
  if (!unlocked) return <PasswordGate onUnlock={unlock} />;
  return <MajorContent />;
}
