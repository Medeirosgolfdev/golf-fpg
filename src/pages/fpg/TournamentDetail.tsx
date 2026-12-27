/**
 * TournamentDetail.tsx — Componente que renderiza o detalhe de UM torneio FPG.
 *
 * Reusável por qualquer página que mostre torneios FPG individuais. Decide
 * automaticamente as tabs disponíveis (Inscrições → Draw R1 → R1 → Draw R2
 * → R2 → ... → Resumo → Scorecards) com base nos dados disponíveis no
 * objecto Tournament: `_admissions`, `_draws.{1,2,3}`, `players[]`, etc.
 *
 * Antes vivia inline em FPGPage.tsx (linhas 542-872) — extraído para reduzir
 * o ficheiro principal e permitir reuso.
 */
import type { CircuitRoundDraw } from "../../ui/circuit/types";
import { roundDrawNode } from "../../ui/circuit/divisionPieces";
import { ShareRoundsPanel, RoundAnalysisFor } from "../../ui/ShareRoundPanel";
import { DificuldadePorBuraco, AnaliseManuel } from "../../ui/AnaliseDaVolta";
import { compareNullsLast } from "../../hooks/useSort";
import ManuelResultPills from "../../ui/ManuelResultPills";
import React, { useCallback, useContext, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import type { Tournament, ScorecardOptions } from "../../data/fpgTypes";
import type { EscLookup } from "../../utils/playerUtils";
import type { PlayersDB } from "../../ui/tournamentPrimitives";
import { EMPTY_ESC_LOOKUP, EMPTY_PLAYERS_DB } from "../../ui/tournamentPrimitives";
import { KidsLink } from "../../ui/KidsLink";
import type { MultiRoundRow } from "../../ui/multiRoundTypes";
import { expandMultiRound, synthesizeDrawFromCumulative } from "../../data/fpgUtils";
import { tournamentHasManuel, tournamentPccs } from "../../data/fpgUtils";
import { fmtDate, fpgAdmissionsUrl, fpgDrawUrl, fpgScoringUrl, tournamentUrl, todayIso } from "../../utils/format";
import { playerKey } from "../../utils/playerKey";
import { posicoesComEmpates, temCartao } from "../../utils/classificacao";
import { FEATURED_TOURNAMENTS } from "../../data/featuredTournaments";
import { useLiveAdmissions } from "../../hooks/useLiveAdmissions";
import { useJson } from "../../hooks/useJson";
import { FPG_EVENTOS_URL, eventoDoTorneio, linksDoEvento, type FpgEventosFile } from "../../data/fpgEventos";
import { juntarDesistentes } from "../../data/desistentes";
import { useKidsDob } from "../../hooks/useKidsDob";
import { precisaKidsDob, withKidsDob } from "../../data/kidsDob";
import {
  EscPill, RoundPill, NineHPill, SserraPill, NacionalPill, JuniorPill,
  ClubePill, ManuelPill, ModalidadePill, OmPill, PccPill,
} from "../../ui/PillBadge";
import { omLevelOf, omTermosOf, useOmData, buildOmLookup, OmTermosPill } from "./fpgOmRanking";
import { useModalidadeProva } from "../../data/fpgModalidades";
import { SSERRA_CCODE } from "../../ui/TournSidebarItem";
import { LinksBar } from "../../ui/LinksBar";
import { ScorecardLB, AccumulatedLB, AllRoundsScorecardLB } from "../../ui/LeaderboardComponents";
import { sexoDaProva } from "../../utils/tournamentSex";
import Aroeira2AnaliseView from "../../ui/Aroeira2AnaliseView";
import AdmissionsTab from "../../ui/AdmissionsTab";
import { teeRuleFor } from "../../utils/teeRegulation";
import DrawTab, { buildDrawResults } from "../../ui/DrawTab";
import { TOURNAMENT_EXTRA_LINKS } from "./constants";
import { initialTabIndex, provaAindaDecorre } from "./detailTabs";
import { crossApuradosInscritos } from "../../data/drive/driveCircuitData";
import type { FpgAdmissions } from "../../data/nacional2026Loader";
import ExtLink from "../../ui/ExternalLink";
import TabRow from "../../ui/TabRow";
import { useCampoTabs, manuelTeeNaProva, provaComInscritos, CampoDoCircuito, TeesDaProvaPills, ProvaDoCircuito } from "./fpgCourseTab";
import { IdadeDoEscalaoCtx } from "../../ui/BirthCells";
import { idadeDoEscalao } from "../../data/model/escalao";
import { CampoDaProvaCtx, type CampoDaProva } from "../../ui/campoDaProva";
import ScoutProva from "../../ui/circuit/ScoutProva";
import { currentField } from "./repeatersModel";
import { soma, somaDe } from "../../utils/mathUtils";
import type { EdicoesDaProva } from "../../ui/circuit/repetentes";

/** Junta listas de links extra removendo repetidos pelo URL (a mesma página do
 *  clube pode vir do synthetic FEATURED e da config ao mesmo tempo). */
function dedupLinks(links: Array<{ label: string; url: string; icon?: string }>) {
  const seen = new Set<string>();
  return links.filter(l => !seen.has(l.url) && seen.add(l.url));
}

type TabContent = { key: string; label: string; content: React.ReactNode };

/** Tudo o que uma página de torneio pode ligar — O ÚNICO componente de detalhe
 *  de torneio da app (FPG, Drive, MAJOR, França, Espanha, Global Junior…), chamado
 *  pelo CircuitShell num só sítio. Cada página dá os dados; o que não há não aparece. */
export interface TournamentDetailProps {
  tournament: Tournament;
  /** Identidade FPG dos jogadores (escalão por federado, nascimento, ficha).
   *  SEM eles a prova é «de fora» (França, Espanha, MAJOR, USKids…) e o detalhe
   *  ajusta-se sozinho — ver `deFora` em baixo. As páginas não têm de saber as
   *  regras: basta darem, ou não, os federados (11/11/2026 — estas regras viviam
   *  num adaptador à parte, o IntlTournView). */
  escLookup?: EscLookup;
  playersDB?: PlayersDB;
  options?: ScorecardOptions;
  /** Tabs DEPOIS das voltas/Resumo/Scorecards (Match Play, Edições anteriores…). */
  extraTabs?: TabContent[];
  /** Tabs ANTES de tudo (ex.: Inscritos de uma fonte internacional). */
  leadingTabs?: TabContent[];
  /** Draws desenhados pela página (fontes internacionais), por volta — entram
   *  como «Draw R{n}» antes da volta n, em vez do DrawTab FPG. */
  roundDraws?: CircuitRoundDraw[];
  /** Etiquetas próprias das voltas (ex.: «R1 · 25 Fev»). */
  roundLabels?: string[];
  /** Etiqueta da linha de SI no scorecard (ex.: «m»). */
  siLabel?: string;
  accShowCols?: { esc?: boolean; fed?: boolean; tee?: boolean; club?: boolean; hcp?: boolean; age?: boolean; birthYear?: boolean };
  accExtraColumns?: React.ComponentProps<typeof AccumulatedLB>["extraColumns"];
  /** Por cima / por baixo do Resumo. (Por baixo de cada volta e do Resumo o
   *  detalhe põe sozinho a análise global — `ui/AnaliseDaVolta`.) */
  accHeader?: React.ReactNode;
  accExtra?: React.ReactNode;
  /** Nome no Resumo (ex.: bandeira + seta kids2). */
  renderAccName?: (row: MultiRoundRow) => React.ReactNode;
  drawHideCols?: React.ComponentProps<typeof DrawTab>["hideCols"];
  hideHeader?: boolean;
  /** Prever o draw da próxima volta a partir do acumulado (regra FPG). Default true. */
  synthDraws?: boolean;
  /** Parâmetro do URL que guarda a aba (default «tab»; a /uskids usa «tab»
   *  para as suas abas e passa outro). */
  tabParam?: string;
  /** Aba a abrir quando o URL não traz nenhuma (ex.: «grupos» nos torneios de
   *  clubes). Sem ela, abre na fase mais avançada do torneio. */
  defaultTab?: string;
  /** Filtro de jogadores das CLASSIFICAÇÕES (voltas, Pré-Cut, Resumo e
   *  Scorecards) — os chips Top 10/Veteranos/Regressados/Subiram do CircuitShell
   *  (`CircuitRenderFullExtras.playerFilter`). Cabeçalho, inscrições, draws e
   *  Scout ficam com o field todo. Tem de devolver sempre o mesmo objecto para o
   *  mesmo torneio (o do shell faz cache). */
  playerFilter?: (t: Tournament) => Tournament;
  /** As edições da prova (as da aba «Edições anteriores») — a coluna dos
   *  repetentes nas Inscrições (`AdmissionsTab`, 30/11/2026). */
  edicoes?: EdicoesDaProva;
  /** As inscrições que a página mostra na SUA aba (as da divisão do CircuitShell), quando
   *  não vêm dentro do torneio — para as abas do campo saberem quem está na prova (o tee
   *  do Manuel, o field da Previsão). 17/12/2026. */
  inscritos?: FpgAdmissions | null;
}

/** Colunas do Resumo numa prova de fora: sem ESC/FED/TEE (não há federados). */
const ACC_COLS_DE_FORA = { esc: false, fed: false, tee: false };
/** Nome numa prova de fora: com a seta ↗ para a ficha do Kids 2 (só aparece para
 *  quem lá está — resolve pelo KidsLinkCtx do CircuitShell). */
const kidsNameDecorator: NonNullable<ScorecardOptions["nameDecorator"]> = (name, content) => (
  <span className="inline-flex items-center">{content}<KidsLink nome={name} /></span>
);
const kidsAccName = (row: MultiRoundRow) => (
  <span className="tourn-pname inline-flex items-center">{row.countryFlag} {row.name}<KidsLink nome={row.name} /></span>
);

function TournamentDetail({ tournament: tournamentIn, escLookup: escLookupIn, playersDB: playersDBIn, extraTabs: extraTabsIn, leadingTabs, roundDraws, roundLabels, siLabel, options: optionsIn, accShowCols: accShowColsIn, accExtraColumns, accHeader, accExtra, renderAccName: renderAccNameIn, drawHideCols, hideHeader: hideHeaderIn, synthDraws: synthDrawsIn, tabParam = "tab", defaultTab, playerFilter, edicoes, inscritos }: TournamentDetailProps) {
  // ── Prova DE FORA da federação = sem federados. Um só sítio para as regras:
  //   · sem o cabeçalho FPG (a página-mãe tem o seu);
  //   · sem prever o draw da volta seguinte (a regra de emparelhamento é da FPG);
  //   · Resumo sem ESC/FED/TEE; nomes com a seta para o Kids 2.
  // Uma prop explícita ganha sempre ao valor por omissão.
  const deFora = !escLookupIn;
  const escLookup = escLookupIn ?? EMPTY_ESC_LOOKUP;
  const playersDB = playersDBIn ?? EMPTY_PLAYERS_DB;
  const hideHeader = hideHeaderIn ?? deFora;
  const synthDraws = synthDrawsIn ?? !deFora;
  const accShowCols = accShowColsIn ?? (deFora ? ACC_COLS_DE_FORA : undefined);
  const options = useMemo(
    () => (deFora && !optionsIn?.nameDecorator ? { ...optionsIn, nameDecorator: kidsNameDecorator } : optionsIn),
    [deFora, optionsIn]);
  const renderAccName = renderAccNameIn ?? (deFora ? kidsAccName : undefined);
  // Nascimento do Kids 2 para quem a fonte não o traz (USKids, MAJOR, FFG…) —
  // nas voltas, no Resumo e nos Scorecards (02/11/2026).
  const kidsDob = useKidsDob(precisaKidsDob(tournamentIn.players));
  const tournament = useMemo(() => withKidsDob(tournamentIn, kidsDob), [tournamentIn, kidsDob]);
  // «⛳ O campo» e «🔮 Previsão» em todos os torneios do CircuitShell, sempre
  // que o campo da prova é conhecido (04/11/2026; a Previsão só com o tee do
  // Manuel). Uma página que já traga as suas abas («campo»/«previsao») fica com elas.
  const abaPropria = (k: string) => !!(extraTabsIn?.some(et => et.key === k) || leadingTabs?.some(et => et.key === k));
  const campoProprio = abaPropria("campo") || abaPropria("previsao");
  const campoDoCircuito = useContext(CampoDoCircuito);
  const provaDoCampo = useMemo(() => provaComInscritos(tournament, inscritos), [tournament, inscritos]);
  const manuelTee = useMemo(() => manuelTeeNaProva(provaDoCampo), [provaDoCampo]);
  // Provas de fora cujo campo não está na lista: as duas abas montam-se do cartão
  // da própria prova (11/11/2026). Nas da FPG vale só a lista de campos.
  const campoDaProva = tournament.campo?.trim() || campoDoCircuito;
  const { abas: campoTabs, campo: campoAchado } = useCampoTabs(campoProprio ? null : campoDaProva, manuelTee, provaDoCampo, deFora && !campoProprio);
  // O campo encontrado vai por contexto para as tabelas (Inscrições, Draw, voltas, Resumo):
  // a distância do tee de cada jogador (20/12/2026, ela: «no draw e no resumo também…
  // sempre»). Buracos: os da prova; sem resultados, o Drive Challenge joga-se a 9.
  const buracosDaProva = tournament.holes ?? (tournament.series === "challenge" ? 9 : null);
  const campoDaProvaCtx = useMemo((): CampoDaProva | null =>
    (campoAchado ? { ...campoAchado, buracos: buracosDaProva } : null), [campoAchado, buracosDaProva]);
  // Escalão de uma só idade (USKids «Boys 12»): as tabelas não mostram a coluna Idade.
  const provaDoCircuito = useContext(ProvaDoCircuito);
  const idadeUnica = idadeDoEscalao(tournament.escalao || provaDoCircuito?.escalao);
  const isMulti = (tournament.rounds || 1) > 1 && tournament.players.some(p => (p.roundScores?.length ?? 0) > 1);
  const nRounds = tournament.rounds || 1;
  const hasAnyRounds = (tournament.players?.length ?? 0) > 0;
  // Uma volta só com totais (classificações em PDF das federações espanholas):
  // sem cartões o ScorecardLB fica vazio — mostra-se a classificação acumulada.
  /** Prova sem cartões buraco a buraco: o `format` do modelo comum (src/data/model),
   *  gravado pelos conversores — o mesmo Resumo, sem «📋 Scorecards». */
  const semCartoes = tournament.format === "totals";
  const soTotais = !isMulti && hasAnyRounds && !tournament.players.some(p => (p.scores?.length ?? 0) > 0);

  // Dados extra (admissions + draws) — injectados no loader Jovens
  const admissions = tournament._admissions;
  const draws      = tournament._draws;

  // ── Verificação LIVE das inscrições (torneios FEATURED futuros) ──────────
  // Ao abrir o detalhe de um torneio em destaque ainda não jogado, chama
  // /api/inscricoes (proxy) para buscar a lista ACTUAL de inscritos na FPG,
  // compara com o último scrape (fpg-admissions-draws.json) e mostra
  // "+N novos / −N saíram". A lista live substitui a scraped na tab
  // Inscrições; se o live falhar (cookies expirados, offline) cai no scrape.
  // Elegível para live: (a) está na config FEATURED (respeitando `live: false`),
  // ou (b) é um torneio sintético admissions-only (injectado a partir do
  // fpg-admissions-draws.json — inclui os Drive/jovens auto-detectados).
  // Em ambos os casos só enquanto não houver rondas jogadas.
  const featured = FEATURED_TOURNAMENTS.find(
    f => f.ccode === tournament.ccode && f.tcode === String(tournament.tcode));
  const syntheticAdm = tournament._sourceFile === "fpg-admissions-draws.json";
  // Código da prova no scoring da FPG — o que se mostra e para onde apontam os
  // links da Federação: o tcode REAL de uma entrada ainda provisória
  // (`tcodeReal`), nenhum se o provisório ainda não tem real (`semLinksFpg`),
  // senão o da própria entrada.
  const tcodeFpg = featured?.tcodeReal ?? (featured?.semLinksFpg ? null : (tournament.tcode ? String(tournament.tcode) : null));
  // A página da prova no calendário da FPG (competicoes.fpg.pt), os Termos e o ack das
  // inscrições, pelo índice gerado das páginas de evento (12/12/2026, `data/fpgEventos.ts`).
  const fpgEventos = useJson<FpgEventosFile>(tournament.ccode && tcodeFpg ? FPG_EVENTOS_URL : null);
  const eventoFpg = eventoDoTorneio(fpgEventos.data, tournament.ccode, tcodeFpg, tournament.date);
  // Inscrições já encerradas no último scrape → não vale a pena ir ao live
  // (a lista não muda mais e a FPG deixa de a servir): evita fetches inúteis.
  const admissionsClosed = /fechad|encerrad/i.test(admissions?.status || "");
  const liveEnabled = (featured ? featured.live !== false : syntheticAdm) && !hasAnyRounds && !admissionsClosed;
  const live = useLiveAdmissions(tournament.ccode, tournament.tcode, liveEnabled);
  const liveActive = live.status === "live" && live.players.length > 0;
  // Lista de convocados (final Drive): a lista live cruza-se outra vez com os
  // convocados — quem não está inscrito continua convocado, não «saiu».
  const convocados = admissions?._apuradosBase;
  // O estado («Inscrições em curso», …) também vem do live: o do scrape pode
  // ter dias e dizer «ainda não abertas» ao lado de uma lista já cheia.
  const effAdmissions = useMemo(() => {
    if (!liveActive) return admissions;
    // Quem estava inscrito no último scrape e já não está no live fica como
    // desistente (os «por inscrever» dos convocados não contam como inscritos).
    const anteriores = (admissions?.players ?? []).filter(p => p.status !== "reserva");
    const players = juntarDesistentes(anteriores, live.players)?.players ?? live.players;
    const base = { ...(admissions || {}), ...(live.estado ? { status: live.estado } : {}), players, error: undefined };
    return convocados
      ? crossApuradosInscritos<FpgAdmissions>({ players: convocados }, base)
      : { ...base, totalInscritos: live.players.length, reservas: 0 };
  }, [liveActive, admissions, convocados, live.players, live.estado]);
  const admissionsDiff = useMemo(() => {
    if (!liveActive) return null;
    // Convocados: compara só com quem já estava inscrito no último scrape.
    const scraped = (admissions?.players ?? []).filter(p => p.status !== "desistente" && (!convocados || p.status === "confirmed"));
    if (scraped.length === 0) return null;
    const keyOf = (p: { fed: string | null; nome: string }) => playerKey(p.fed, p.nome);
    const liveKeys = new Set(live.players.map(keyOf));
    const scrKeys = new Set(scraped.map(keyOf));
    return {
      novos: live.players.filter(p => !scrKeys.has(keyOf(p))),
      saidos: scraped.filter(p => !liveKeys.has(keyOf(p))),
    };
  }, [liveActive, live.players, admissions, convocados]);

  // Também quando a lista ainda só tem lugares reservados a grupos, sem nomes
  // (Palmares do Portugal Junior Tour, 02/12/2026: 58 reservados e 0 jogadores).
  const hasAdmissions = !!effAdmissions && !effAdmissions.error
    && ((effAdmissions.players?.length ?? 0) > 0 || (effAdmissions.reservados?.length ?? 0) > 0);
  const drawsByRound = useMemo(() => {
    const out = new Map<number, import("../../data/nacional2026Loader").FpgDraw>();
    if (draws) for (const [k, d] of Object.entries(draws)) {
      if (d && (d.groups?.length ?? 0) > 0) out.set(parseInt(k, 10), d);
    }
    // Sintetizar o draw da PRÓXIMA ronda ainda não jogada, a partir do
    // leaderboard acumulado (regra FPG: 1º+2º+3º acumulado juntos, depois
    // 4º+5º+6º…). É uma PREVISÃO — só faz sentido para a ronda que está prestes
    // a sair (torneio a decorrer), quando a FPG ainda não publicou o draw
    // oficial. O DrawTab mostra um aviso (note) a indicar que é estimado.
    //
    // ⚠ NUNCA sintetizar o draw de uma ronda JÁ JOGADA: nesse caso o
    // emparelhamento real existiu (e está na FPG) e a estimativa seria
    // enganadora — foi o que acontecia em torneios concluídos, que mostravam
    // um "Draw R2" fabricado apesar de a R2 já ter sido disputada.
    //
    // ⚠ E só ENQUANTO a prova decorre (10/11/2026): a Taça João Salazar de Sousa
    // (12/09/2026, só a R1 nos dados) mostrava «Draw R2 estimado… a FPG ainda não
    // publicou» dois meses depois. A regra está em `provaAindaDecorre` (detailTabs.ts).
    // ⚠ E nunca com uma volta ainda A DECORRER (`_openRound`, resultados ao vivo — 04/12/2026):
    // o acumulado a meio da volta não é a classificação que faz o draw seguinte.
    const nR = tournament.rounds || 1;
    const playedRounds = Math.max(0, ...(tournament.players ?? []).map(p => p.roundScores?.length ?? 0));
    const nextRound = playedRounds + 1;
    const aDecorrer = provaAindaDecorre(tournament.date, nR, todayIso());
    if (synthDraws && aDecorrer && tournament._openRound == null && nextRound >= 2 && nextRound <= nR && !out.has(nextRound)) {
      const synth = synthesizeDrawFromCumulative(tournament, nextRound);
      if (synth && (synth.groups?.length ?? 0) > 0) out.set(nextRound, synth);
    }
    return out;
  }, [draws, tournament, synthDraws]);
  // Draws desenhados pela página (internacionais) — ganham ao DrawTab FPG.
  // Voltas anteriores de cada Draw (R1 no Draw da R2…), tiradas do PRÓPRIO torneio — todas as
  // páginas do CircuitShell e a /FPG (20/11/2026, Mariana: «o de amanhã devia mostrar o do dia
  // anterior e depois de haver o do dia»; «em circuit shell para mostrar em todas as páginas»).
  const prevDoDraw = useCallback((r: number) => {
    const out: { round: number; results: Map<string, { gross: number; toPar: number | null }> }[] = [];
    for (let k = 1; k < r; k++) {
      const m = buildDrawResults(tournament.players, k);
      if (m) out.push({ round: k, results: m });
    }
    return out.length ? out : undefined;
  }, [tournament]);
  const customDraw = useMemo(() => new Map((roundDraws ?? []).map((d) => [d.round, () => roundDrawNode({ ...d, prevResults: d.prevResults ?? prevDoDraw(d.round) })] as const)), [roundDraws, prevDoDraw]);
  const hasDraw = (r: number) => drawsByRound.has(r) || customDraw.has(r);
  const allDrawRounds = useMemo(() => [...new Set([...drawsByRound.keys(), ...customDraw.keys()])].sort((a, b) => a - b), [drawsByRound, customDraw]);

  // «Scout» em TODOS os torneios, e sempre O MESMO (05/11/2026, Mariana: «QUERO
  // QUE APAREÇA SEMPRE, seja qual for o tipo de torneio»; «EU QUERO QUE EM TODAS AS
  // PÁGINAS APAREÇA O MESMO»): o ScoutProva. A FPG e o CircuitShell trazem-no com as
  // edições anteriores; nas outras páginas junta-o o detalhe, com o field que ele
  // próprio mostra — o draw (também o desenhado pela página), os resultados e as
  // inscrições (a lista live, quando a há).
  const scoutTourn = useMemo<Tournament | null>(() => {
    if (abaPropria("scout")) return null;
    const drawsPagina = Object.fromEntries((roundDraws ?? []).filter((d) => d.draw?.groups?.length).map((d) => [String(d.round), d.draw!]));
    const t = { ...tournament, _admissions: effAdmissions ?? undefined, _draws: { ...drawsPagina, ...Object.fromEntries(drawsByRound) } } as Tournament;
    return currentField(t).length ? t : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- abaPropria lê extraTabsIn/leadingTabs
  }, [tournament, drawsByRound, roundDraws, effAdmissions, extraTabsIn, leadingTabs]);
  const extraTabs = useMemo(() => {
    const scoutTab = scoutTourn
      ? [{ key: "scout", label: "Scout", content: <ScoutProva current={scoutTourn} playersDB={playersDB} escalaoProva={tournament.escalao ?? null} /> }]
      : [];
    const out = [...(extraTabsIn ?? []), ...scoutTab, ...campoTabs];
    return out.length ? out : extraTabsIn;
  }, [extraTabsIn, scoutTourn, campoTabs, tournament.escalao, playersDB]);

  // Expanded list: R1, R2, ..., Resumo
  const expanded = useMemo(() => expandMultiRound(tournament), [tournament]);
  // As classificações com os filtros de jogador da barra (Top 10, Veteranos…):
  // filtra-se ANTES de expandir, como o shell faz nas divisões sem `renderFull`.
  // As abas continuam a sair do torneio todo (`expanded`).
  const lbTournament = useMemo(() => (playerFilter ? playerFilter(tournament) : tournament), [tournament, playerFilter]);
  const expandedLb = useMemo(() => (lbTournament === tournament ? expanded : expandMultiRound(lbTournament)), [lbTournament, tournament, expanded]);

  // ── Pré-Cut ── (vem do expandMultiRound: _cutAfterRound no Resumo). Cut após
  // a R1 não gera tab (seria igual à própria R1).
  const cutAfterRound = useMemo(() => {
    const tot = expanded.find((t: any) => t._isTotal) as { _cutAfterRound?: number } | undefined;
    const n = tot?._cutAfterRound;
    return n != null && n >= 2 ? n : undefined;
  }, [expanded]);
  /** Classificação no momento do cut: quem tem score válido em TODAS as voltas
   *  1..cut, só com essas voltas (sem isso, quem faltou a uma volta ficava com
   *  toPar absurdo e em 1º). */
  const preCutTourn = useMemo(() => {
    if (!cutAfterRound) return null;
    const wanted = Array.from({ length: cutAfterRound }, (_, i) => i + 1);
    const trimmed = lbTournament.players.map((p) => {
      const rs = (p.roundScores || []).filter((r) => r.round <= cutAfterRound);
      const hasAll = wanted.every((rd) => rs.some((r) => r.round === rd && temCartao(r.gross)));
      const parPerRound = p.parTotal || (soma(rs[0]?.pars) || 0);
      const gross = somaDe(rs, r => (r.gross || 0));
      return { ...p, roundScores: rs, grossTotal: gross, toPar: gross - parPerRound * cutAfterRound, parTotal: parPerRound,
        _wd: false, _cut: false, _incomplete: false, _roundsPlayed: cutAfterRound, _hasAll: hasAll };
    }).filter((p) => p._hasAll);
    trimmed.sort((a, b) => compareNullsLast(a.grossTotal, b.grossTotal, 1));
    const lugares = posicoesComEmpates(trimmed, (p) => p.grossTotal ?? 0);
    for (const p of trimmed) (p as any)._pos = lugares.get(p);
    return { ...tournament, players: trimmed, rounds: cutAfterRound, _roundLabel: `Resumo Pré-Cut (R1–R${cutAfterRound})`, _isTotal: true } as unknown as Tournament;
  }, [tournament, lbTournament, cutAfterRound]);
  /** Etiqueta da volta i (0 = R1): a da página, a do expandMultiRound ou «R{n}». */
  const roundLabel = (i: number, fallback: string) => roundLabels?.[i] || fallback;
  /**
   * Ordem canónica das tabs:
   *   Inscrições → Draw R1 → R1 → Draw R2 → R2 → Draw R3 → R3 → Resumo → 📋 Scorecards
   * Só aparecem tabs cujos dados existem.
   *
   * Internamente cada tab é identificada por uma chave:
   *   "admissions", "draw:N" (N=1..3), "round:I" (I=índice em expanded, exclui Resumo),
   *   "resumo", "scorecards"
   */
  const COMBINED_TAB = "📋 Scorecards";
  type TabDef = { key: string; label: string };
  const tabs: TabDef[] = useMemo(() => {
    const out: TabDef[] = [];
    for (const lt of leadingTabs ?? []) out.push({ key: lt.key, label: lt.label });
    if (hasAdmissions) out.push({ key: "admissions", label: "Inscrições" });
    if (isMulti) {
      // expanded é [R1, R2, ..., RN, Resumo] — últio elemento é o Resumo.
      const rondas = expanded.filter((e: any) => !e._isTotal);
      const temResumo = expanded.some((e: any) => e._isTotal);
      for (let i = 0; i < rondas.length; i++) {
        const roundNum = i + 1;
        if (hasDraw(roundNum)) {
          out.push({ key: `draw:${roundNum}`, label: `Draw R${roundNum}` });
        }
        // Volta ainda por jogar (prova de 3 voltas a meio: o expandMultiRound cria
        // a R3 sem ninguém) → sem aba «R3» vazia; o draw dela, se o há, fica (10/11/2026).
        if (!rondas[i].players.length) continue;
        out.push({ key: `round:${i}`, label: roundLabel(i, (rondas[i] as any)._roundLabel || `R${roundNum}`) });
        if (cutAfterRound && roundNum === cutAfterRound && rondas.length > cutAfterRound) out.push({ key: "precut", label: `Pré-Cut R1–R${cutAfterRound}` });
      }
      // Draws de rondas FUTURAS ainda sem scores (ex: Draw R3 publicado na
      // véspera com R1-R2 jogadas — Reid Trophy) — o loop acima só intercala
      // draws de rondas que JÁ têm dados. O ramo de 1 ronda já fazia isto.
      const futureDrawsMulti = allDrawRounds.filter(r => r > rondas.length);
      for (const r of futureDrawsMulti) out.push({ key: `draw:${r}`, label: `Draw R${r}` });
      if (temResumo) out.push({ key: "resumo", label: "Resumo" });
      // Sem cartão buraco a buraco (formato «só totais» do modelo comum) não há Scorecards.
      if (!semCartoes) out.push({ key: "scorecards", label: COMBINED_TAB });
      // Tab "Análise Aroeira II" — só para o PJA Aroeira Masters 2026 (029/10543)
      if (tournament.ccode === "029" && tournament.tcode === "10543") {
        out.push({ key: "analise-aroeira2", label: "🎯 Análise" });
      }
    } else if (hasAnyRounds) {
      // 1-round OU multi-round parcialmente jogado (ex: R1 com scorecards, R2
      // ainda só draw publicado). Mostrar:
      //   - Draw R1 (se existir) → Scorecard (R1) → Draw R2..N (se houver)
      if (hasDraw(1)) out.push({ key: "draw:1", label: "Draw R1" });
      // «R1» também quando já há draw de uma volta seguinte (Faldo Madeira:
      // só a R1 jogada, Draw R2 publicado) — dizia «Scorecard» (16/10/2026).
      out.push({ key: "round:0", label: roundLabel(0, nRounds > 1 || allDrawRounds.some(r => r >= 2) ? "R1" : soTotais ? "Classificação" : "Scorecard") });
      // Draws de rondas futuras ainda não jogadas (R2, R3, ...)
      const futureDraws = allDrawRounds.filter(r => r >= 2);
      for (const r of futureDraws) {
        out.push({ key: `draw:${r}`, label: `Draw R${r}` });
      }
      // Em torneios multi-ronda, mostrar SEMPRE Resumo + 📋 Scorecards, mesmo
      // que só uma ronda esteja jogada. As rondas ainda não disputadas aparecem
      // como "–" no Resumo (AccumulatedLB) e são omitidas no combinado
      // (AllRoundsScorecardLB). Assim a página fica consistente com torneios já
      // concluídos e o utilizador não precisa de esperar pela última ronda.
      if (nRounds > 1) {
        out.push({ key: "resumo", label: "Resumo" });
        if (!semCartoes) out.push({ key: "scorecards", label: COMBINED_TAB });
      }
    } else {
      // Sem rondas jogadas — pode ter só draws (torneio prestes a começar)
      const drawKeys = allDrawRounds;
      for (const r of drawKeys) out.push({ key: `draw:${r}`, label: `Draw R${r}` });
    }
    // Tabs extra injectadas pelo parent (ex: scorecards de match play)
    for (const et of extraTabs ?? []) {
      if (!out.some(t => t.key === et.key)) out.push({ key: et.key, label: et.label });
    }
    return out;
  }, [hasAdmissions, isMulti, expanded, drawsByRound, hasAnyRounds, extraTabs, leadingTabs, allDrawRounds, roundLabels, cutAfterRound, tournament, semCartoes]);

  // Tab activa = URL state (?tab=KEY). Permite deep-links como
  //   /FPG/torneio/000-10935?tab=draw:1   → abre directo no Draw R1
  //   /FPG/torneio/000-10935?tab=admissions
  // Quando o URL não traz `tab` (ou traz uma key que não existe neste torneio)
  // selecciona-se o tab mais avançado na progressão natural do torneio:
  //   Inscrições → Draw R1 → R1 → Draw R2 → R2 → ... → Resumo
  // Assim, quem abre o torneio vai sempre para a fase mais recente disponível
  // (admissions enquanto só houver inscrições, draw R1 quando o sorteio sair,
  // R1 quando se jogar, draw R2 quando publicado, etc.). Os tabs de agregação
  // ("📋 Scorecards", "🎯 Análise") são vistas alternativas e ficam fora do
  // auto-select — quem quer essas vai por link explícito.
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTabKey = searchParams.get(tabParam);
  const lastProgressionIdx = useMemo(() => {
    // "matchplay" fora do auto-select: o default fica no Resumo (regra global);
    // a fase knockout vê-se por clique explícito na tab "Match Play".
    const SKIP = new Set(["scorecards", "analise-aroeira2", "matchplay", "precut"]);
    // As tabs extra injectadas pelo parent (Época, Edições anteriores, …) são
    // vistas SUPLEMENTARES — nunca podem ser o auto-default, senão um torneio
    // com resultados abre na "Época" (vazia) em vez do Resumo. Vêm no fim da
    // barra (a seguir a Scorecards) e só se abrem por clique / ?tab= explícito.
    const extraKeys = new Set([...(extraTabs ?? []), ...(leadingTabs ?? [])].map(et => et.key));
    for (let i = tabs.length - 1; i >= 0; i--) {
      if (!SKIP.has(tabs[i].key) && !extraKeys.has(tabs[i].key)) return i;
    }
    return 0;
  }, [tabs, extraTabs, leadingTabs]);
  const tab = initialTabIndex(tabs, urlTabKey, defaultTab, lastProgressionIdx);

  const activeTab = tabs[Math.min(tab, Math.max(0, tabs.length - 1))];
  const activeKey = activeTab?.key || "";
  const isAdmissionsTab = activeKey === "admissions";
  const isDrawTab = activeKey.startsWith("draw:");
  const drawRoundNum = isDrawTab ? parseInt(activeKey.slice(5), 10) : 0;
  const isResumoTab = activeKey === "resumo";
  const isCombinedTab = activeKey === "scorecards";
  const isAnaliseAroeiraTab = activeKey === "analise-aroeira2";
  const isPreCutTab = activeKey === "precut";
  const isRoundTab = activeKey.startsWith("round:");
  const roundIdx = isRoundTab ? parseInt(activeKey.slice(6), 10) : 0;

  // Resultados da ronda do draw activo — cruzados com os emparelhamentos no
  // DrawTab para preencher as colunas ± (toPar) e Tot (gross). Indexado por
  // `fed` (autoritativo) E por nome normalizado, para o lookup funcionar quer o
  // draw resolva o fed quer só tenha nome. Só entram rondas já jogadas (gross
  // numérico > 0); rondas futuras ficam de fora → DrawTab mostra "–".
  const drawResults = useMemo(
    () => (isDrawTab ? buildDrawResults(tournament.players, drawRoundNum) : undefined),
    [isDrawTab, drawRoundNum, tournament],
  );

  // Ordem de Mérito CGSS — nos torneios do clube (ccode 007) carregamos o
  // om-cgss-junior.json (que traz o roster das 5 categorias) e passamos um
  // lookup ao DrawTab, que ganha a coluna "OM".
  const isCgss = String(tournament.ccode ?? "").padStart(3, "0") === "007";
  const omData = useOmData(isCgss);
  const omLookup = useMemo(() => buildOmLookup(omData), [omData]);

  // Modalidade oficial da prova (FPG, pelos Termos da Competição): pill no
  // cabeçalho, e o «Scorecard» abre já nela. Prova que a FPG ainda não lista
  // (Taça Presidente na véspera, só-draw 9xxxx) → a dos Termos da OM, se a houver.
  const modalidadeFpg = useModalidadeProva(tournament.ccode, tournament.tcode);
  const modalidade = modalidadeFpg ?? omTermosOf(tournament)?.modalidade ?? null;
  const lbOptions = useMemo(() => ({ ...options, modalidade }), [options, modalidade]);

  // curT só é relevante para round/resumo tabs: a volta `roundIdx` (ou o Resumo)
  // das classificações — já com os filtros de jogador da barra, se os houver.
  const curT = (() => {
    if (isResumoTab) return expandedLb.find((e: any) => e._isTotal) ?? lbTournament;
    if (!isRoundTab) return lbTournament;
    const volta = (xs: Tournament[]) => xs.filter((e: any) => !e._isTotal)[roundIdx];
    // Filtrados que já não fazem uma prova de várias voltas (cada um só com uma):
    // a volta sai da do torneio todo, só com esses jogadores.
    if (lbTournament !== tournament && isMulti && expandedLb.length <= 1) {
      const full = volta(expanded);
      const fica = new Set(lbTournament.players.map((p) => playerKey(p.fed || p.fedCode, p.name)));
      return full ? { ...full, players: full.players.filter((p) => fica.has(playerKey(p.fed || p.fedCode, p.name))) } : lbTournament;
    }
    return volta(expandedLb) ?? lbTournament;
  })();
  const isAcc = isResumoTab;
  const isCombined = isCombinedTab;
  // «📷 Partilhar volta» no Resumo / Scorecards / Draw: torneio completo + cada
  // volta já jogada (no Draw da volta seguinte também — o Faldo abre aí).
  const shareRounds = isResumoTab || isCombinedTab || isDrawTab
    ? <ShareRoundsPanel key={tournament.tcode} rounds={isMulti ? expanded.filter((e: any) => !e._isTotal) : [tournament]} event={options?.shareEvent} course={options?.shareCourse} date={options?.shareDate} analysis={isResumoTab} />
    : null;

  // Info about tournament
  const refPlayer = tournament.players[0];
  const nholes = refPlayer?.nholes || refPlayer?.par?.length || refPlayer?.roundScores?.[0]?.pars?.length || 18;
  const parTotal = refPlayer?.parTotal || soma(refPlayer?.par) || soma(refPlayer?.roundScores?.[0]?.pars) || 0;

  // Seta ↗ para KIDS2 no Resumo: o AccumulatedLB não lê `options` (ao contrário
  // do ScorecardLB/AllRoundsScorecardLB), mas aceita um `renderName`. Quando o
  // caller injecta um `nameDecorator` (páginas MAJOR — ver MajorPage), aplicá-lo
  // também aqui. Base = nome a bold, igual ao fallback do MultiRoundLeaderboard
  // quando não há playersDB (o caso das fontes internacionais).
  const accRenderName = useMemo(
    () => renderAccName ?? (options?.nameDecorator
      ? (row: MultiRoundRow) => options.nameDecorator!(row.name, <span className="fw-700">{row.name}</span>)
      : undefined),
    [options, renderAccName],
  );

  return (
    <CampoDaProvaCtx.Provider value={campoDaProvaCtx}>
    <IdadeDoEscalaoCtx.Provider value={idadeUnica}>
    <div>
      {/* Cabeçalho — escondido quando o parent já desenha um header próprio
          (ex: o CircuitShell da página MAJOR, que mostra o nome do torneio +
          campo + pills por cima deste TournamentDetail). */}
      {!hideHeader && (
      <div className="detail-header">
        <div className="flex-wrap gap-8 u-d-flex u-ai-center">
          {/* Título clicável: link canónico `/FPG/torneio/{ccode}-{tcode}`.
              Preserva right-click "abrir em nova aba", Ctrl/Cmd+click, middle-click,
              preview de URL. O próprio h2 continua visualmente inalterado. */}
          {(() => {
            const canonicalUrl = tournamentUrl("FPG", tournament.ccode, tournament.tcode);
            return canonicalUrl ? (
              <ExtLink
                href={canonicalUrl}
                title="Link canónico do torneio (abrir em nova aba para partilhar)"
                className="u-c-inherit u-td-none">
                <h2 className="detail-title u-m-0">{tournament.name}</h2>
              </ExtLink>
            ) : (
              <h2 className="detail-title u-m-0">{tournament.name}</h2>
            );
          })()}
          <div className="gap-4 u-d-flex u-ai-center">
            {tournament.ccode && (
              <span title="tclub" className="fs-10 fw-600 mono u-bg-bg-hover u-c-text-muted u-bd-1px-solid-border u-br-radius-sm u-p-1px-6px u-ls-0_02em u-user-select-all u-cur-text">
                {tournament.ccode}
              </span>
            )}
            {tcodeFpg && (
              <span title="tcode" className="fs-10 fw-700 mono u-bg-accent u-c-fff u-br-radius-sm u-p-1px-6px u-ls-0_02em u-user-select-all u-cur-text">
                {tcodeFpg}
              </span>
            )}
          </div>
          {/* Links oficiais À DIREITA do título, como nas outras secções
              (CircuitShell: «Leaderboard oficial ↗») — 14/10/2026. */}
          <div className="gap-4 u-d-flex u-ai-center u-fwr-wrap u-ml-auto">
            {/* Botões INSCRIÇÕES + DRAW + SCORING — todos mesmo tamanho/estilo.
                Uniformizados para consistência em todas as páginas de torneio. */}
            {tournament._isSynthetic
              ? (tournament._subRounds ?? []).map((sr, i) => (
                  sr.ccode && sr.tcode
                    ? <React.Fragment key={sr.tcode}>
                        <ExtLink href={fpgAdmissionsUrl(sr.ccode, sr.tcode)}
                          title={`Inscrições do Dia ${i + 1}`}
                          className="tourn-ext-link">
                          Inscrições D{i + 1} ↗
                        </ExtLink>
                        <ExtLink href={fpgDrawUrl(sr.ccode, sr.tcode)}
                          title={`Draw do Dia ${i + 1}`}
                          className="tourn-ext-link">
                          Draw D{i + 1} ↗
                        </ExtLink>
                        <ExtLink href={fpgScoringUrl(sr.ccode, sr.tcode)}
                          title={`Classificação do Dia ${i + 1}`}
                          className="tourn-ext-link">
                          Scoring D{i + 1} ↗
                        </ExtLink>
                      </React.Fragment>
                    : null
                ))
              : tournament.ccode && tcodeFpg && (
                  <>
                    <ExtLink href={fpgAdmissionsUrl(tournament.ccode, tcodeFpg, eventoFpg?.torneio.ackInscricoes)}
                      title="Inscrições na Federação"
                      className="tourn-ext-link">
                      Inscrições ↗
                    </ExtLink>
                    <ExtLink href={fpgDrawUrl(tournament.ccode, tcodeFpg)}
                      title="Emparelhamentos (Draw) na Federação"
                      className="tourn-ext-link">
                      Draw ↗
                    </ExtLink>
                    <ExtLink href={fpgScoringUrl(tournament.ccode, tcodeFpg)}
                      title="Classificação (Scoring) na Federação"
                      className="tourn-ext-link">
                      Scoring ↗
                    </ExtLink>
                  </>
                )
            }
            {/* Links extra específicos do torneio — regulamento, página do
                clube/evento, etc. Três fontes, deduplicadas por URL:
                  1. Tournament.extraLinks (enxertado do synthetic FEATURED)
                  2. a config FEATURED directamente — fallback obrigatório: quando
                     os resultados reais chegam, a versão com resultados ganha o
                     dedup e pode não trazer extraLinks; sem este fallback os
                     links do clube desapareciam a meio da prova
                  3. TOURNAMENT_EXTRA_LINKS (mapa avulso em fpg/constants.ts)
                  4. a página da prova no calendário da FPG e os Termos (fpgEventos) */}
            {dedupLinks([
              ...(tournament.extraLinks || []),
              ...(featured?.extraLinks || []),
              ...(TOURNAMENT_EXTRA_LINKS[`${tournament.ccode}-${tournament.tcode}`] || []),
              ...linksDoEvento(eventoFpg),
            ]).map((lnk) => (
              <ExtLink key={lnk.url} href={lnk.url}
                title={lnk.label}
                className="tourn-ext-link">
                {lnk.icon ? `${lnk.icon} ` : ""}{lnk.label} ↗
              </ExtLink>
            ))}
          </div>
        </div>
        <div className="detail-sub">
          {tournament.campo && <span className="muted">📍 {tournament.campo}</span>}
          <span className="muted ml-8" >{fmtDate(tournament.date)}</span>
          {/* Pills individuais — reutilizam os componentes globais (consistência com a sidebar).
              Ordem: stats básicos (jog, ronda, 9H, par) → características do torneio (escalão,
              NACIONAL, JUNIOR, SSerra, Clube, Manuel). */}
          <span className="gap-4 ml-8 u-d-inline-flex u-ai-center u-fwr-wrap">
            {tournament.playerCount != null && (
              <span className="p p-sm p-muted">
                {tournament.playerCount} jog
              </span>
            )}
            {nRounds > 1 && <RoundPill nR={nRounds} />}
            {nholes <= 9 && <NineHPill />}
            {parTotal > 0 && (
              <span className="p p-sm p-muted">
                Par {parTotal}
              </span>
            )}
            {tournament.escalao && <EscPill esc={tournament.escalao} />}
            {/* O tee e a distância de que se joga (só provas com regra de tees própria). */}
            <TeesDaProvaPills tournament={tournament} sexo={sexoDaProva(tournament._tabLabel, tournament.escalao, tournament.name)} />
            {/NACIONAL/i.test(tournament.name || "") && <NacionalPill />}
            {/JUNIOR|J[ÚU]NIOR/i.test(tournament.name || "") && <JuniorPill />}
            {tournament.ccode === SSERRA_CCODE && <SserraPill />}
            {tournament.ccode !== SSERRA_CCODE && <ClubePill clube={tournament.clube} ccode={tournament.ccode} />}
            {modalidade && <ModalidadePill nome={modalidade}
              title={`Modalidade da prova: ${modalidade}${modalidadeFpg ? " (como o clube a configurou na FPG, pelos Termos da Competição)" : " (pelos Termos da Competição)"}`} />}
            {omLevelOf(tournament) && <OmPill level={omLevelOf(tournament)} />}
            <OmTermosPill tournament={tournament} />
            {tournamentPccs(tournament).map(x => <PccPill key={x.round} pcc={x.pcc} round={nRounds > 1 ? x.round : undefined} />)}
            {tournamentHasManuel(tournament) && <ManuelPill />}
          </span>

        </div>
        {/* Resultado do Manuel — as mesmas pílulas de todas as secções. */}
        <ManuelResultPills tournament={tournament} />
        <LinksBar links={tournament.links} escalao={tournament.escalao} />
      </div>
      )}

      {/* Nota editorial do torneio (_note) — usada para contexto cross-torneio
          (ex: "alguns jogadores jogaram simultaneamente no Absoluto").
          Estilo de ALERTA (amber/warning) para chamar à atenção. */}
      {(tournament as any)._note && (
        <div className="fs-12 fw-600 u-p-10px-14px u-m-8px-12px u-bg-var-bg-warn-subtle-fef3c7 u-bd-1px-solid-color-warn u-br-radius u-c-text-1 u-lh-1_45">
          ⚠️ {(tournament as any)._note}
        </div>
      )}

      {/* Tabs renderizadas como Link → cada tab tem URL próprio (?tab=KEY),
          deep-linkable e copiável via right-click. Só mostra se há >1 tab. */}
      {tabs.length > 1 && (
        <TabRow variant="under" active={tab} onChange={(i) => {
            const sp = new URLSearchParams(searchParams);
            sp.set(tabParam, tabs[i].key);
            setSearchParams(sp, { replace: true });
          }}
          tabs={tabs.map((t, i) => {
            const sp = new URLSearchParams(searchParams);
            sp.set(tabParam, t.key);
            return { key: i, label: t.label, href: `?${sp.toString()}` };
          })} />
      )}

      {/* Conteúdo */}
      {(() => {
        // Extra tab injectada pelo parent (ex: scorecards de match play)
        const extraTab = [...(extraTabs ?? []), ...(leadingTabs ?? [])].find(et => et.key === activeKey);
        if (extraTab) return extraTab.content;
        if (isAdmissionsTab && effAdmissions)
          return <>
            {/* Barra de estado da verificação live (só torneios FEATURED futuros) */}
            {liveEnabled && (
              <div className="fs-12 u-p-8px-12px-0 u-d-flex u-gap-10px u-ai-center u-fwr-wrap">
                {live.status === "loading" && <span className="muted">⏳ a verificar inscrições na FPG…</span>}
                {liveActive && (
                  <span className="fw-600 u-c-color-good">
                    🟢 live FPG
                    {live.fetchedAt ? ` · ${new Date(live.fetchedAt).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" })}` : ""}
                    {` · ${live.players.length} inscritos`}
                  </span>
                )}
                {liveActive && admissionsDiff && (
                  (admissionsDiff.novos.length > 0 || admissionsDiff.saidos.length > 0) ? (
                    <span className="fw-600">
                      {admissionsDiff.novos.length > 0 && (
                        <span className="u-c-color-good">
                          +{admissionsDiff.novos.length} novos: {admissionsDiff.novos.map(p => p.nome).join(", ")}
                        </span>
                      )}
                      {admissionsDiff.saidos.length > 0 && (
                        <span className={"u-c-var-color-warn-e07b00" + (admissionsDiff.novos.length > 0 ? " u-ml-8px" : "")}>
                          −{admissionsDiff.saidos.length} desinscreveram-se: {admissionsDiff.saidos.map(p => p.nome).join(", ")}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="muted">sem alterações desde o último scrape</span>
                  )
                )}
                {live.status === "error" && (
                  <span className="muted" title={live.error}>
                    💾 live indisponível — a mostrar o último scrape
                    {live.error ? <span className="u-op-0_75"> ({live.error})</span> : null}
                  </span>
                )}
              </div>
            )}
            <AdmissionsTab
              admissions={effAdmissions}
              playersDB={playersDB as any}
              date={tournament.date}
              fpgUrl={tournament.ccode && tcodeFpg ? fpgAdmissionsUrl(tournament.ccode, tcodeFpg, eventoFpg?.torneio.ackInscricoes) : undefined}
              reservaLabel={featured?.reservaLabel}
              hcpActual={featured?.hcpActual}
              edicoes={edicoes}
              tournamentEscalao={tournament.escalao || undefined}
              tournamentSex={sexoDaProva(tournament._tabLabel, tournament.escalao, tournament.name)}
              teeRule={teeRuleFor(tournament.ccode, tournament.tcode, tournament.name, tournament.date)}
            />
          </>;
        if (isDrawTab && customDraw.has(drawRoundNum))
          return <>{customDraw.get(drawRoundNum)!()}{shareRounds}</>;
        if (isDrawTab)
          return <><DrawTab
            draw={drawsByRound.get(drawRoundNum) || { groups: [] }}
            roundNum={drawRoundNum}
            playersDB={playersDB as any}
            tournamentEscalao={tournament.escalao || undefined}
            tournamentSex={sexoDaProva(tournament._tabLabel, tournament.escalao, tournament.name)}
            tournamentDate={tournament.date}
            admissions={effAdmissions}
            results={drawResults}
            prevResults={prevDoDraw(drawRoundNum)}
            hideCols={drawHideCols}
            clubLabel={options?.clubLabel}
            omLookup={omLookup}
            fpgUrl={tournament.ccode && tcodeFpg ? `https://scoring.fpg.pt/lists/linkpage.aspx?page=draw&club=${tournament.ccode}&tourn=${tcodeFpg}&round=${drawRoundNum}&ack=8428ACK987` : undefined}
          />{shareRounds}</>;
        if (isCombined)
          return <><AllRoundsScorecardLB tournament={lbTournament} escLookup={escLookup} playersDB={playersDB} options={options} />{shareRounds}</>;
        if (isAnaliseAroeiraTab)
          return <Aroeira2AnaliseView tournament={tournament} />;
        if (isPreCutTab && preCutTourn)
          return <AccumulatedLB tournament={preCutTourn} nRounds={cutAfterRound!} escLookup={escLookup} playersDB={playersDB} showCols={accShowCols} extraColumns={accExtraColumns} renderName={accRenderName} showCourse={options?.showCourse} modalidade={modalidade} />;
        if (isAcc) {
          const accLB = <AccumulatedLB tournament={curT} nRounds={nRounds} escLookup={escLookup} playersDB={playersDB} showCols={accShowCols} extraColumns={accExtraColumns} renderName={accRenderName} showCourse={options?.showCourse} modalidade={modalidade} />;
          // Por baixo: a dificuldade por buraco de todas as voltas (só as do Resumo aberto).
          const voltas = expandedLb.filter((e: any) => !e._isTotal);
          const total = (curT as { _isTotal?: boolean })._isTotal ? curT : undefined;
          return <>{accHeader}{accLB}<DificuldadePorBuraco voltas={voltas} total={total} rotulo={total ? "Todas as rondas" : undefined} />{accExtra}{shareRounds}</>;
        }
        if (soTotais)
          return <AccumulatedLB tournament={curT} nRounds={1} escLookup={escLookup} playersDB={playersDB} showCols={accShowCols} extraColumns={accExtraColumns} renderName={accRenderName} showCourse={options?.showCourse} modalidade={modalidade} />;
        if (isRoundTab || !isMulti) {
          const roundLB = <ScorecardLB tournament={curT} escLookup={escLookup} playersDB={playersDB} siLabel={siLabel} options={lbOptions} />;
          // Volta 2+: análise dessa volta contra a anterior
          const roundAn = isMulti && isRoundTab && roundIdx >= 1
            ? <RoundAnalysisFor key={`${tournament.tcode}-an${roundIdx}`} rounds={expanded.filter((e: any) => !e._isTotal)} round={roundIdx + 1} />
            : null;
          // Análise global da volta, igual em todas as páginas: a dificuldade por
          // buraco (campo comparável) e o cartão do Manuel em números.
          const numVolta = isMulti ? roundIdx + 1 : undefined;
          const anterior = isMulti && roundIdx >= 1 ? expanded.filter((e: any) => !e._isTotal)[roundIdx - 1] : undefined;
          return <>
            {roundLB}
            <DificuldadePorBuraco voltas={[curT]} rotulo={isMulti ? roundLabel(roundIdx, `R${roundIdx + 1}`) : undefined} numVolta={numVolta} />
            <AnaliseManuel volta={curT} anterior={anterior} numVolta={numVolta ?? 1} />
            {roundAn}
          </>;
        }
        return null;
      })()}
    </div>
    </IdadeDoEscalaoCtx.Provider>
    </CampoDaProvaCtx.Provider>
  );
}


export { TournamentDetail };
