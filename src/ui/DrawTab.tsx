/**
 * DrawTab.tsx — renderer da tab "Draw R{n}" num torneio.
 *
 * Usa o componente `ScorecardLeaderboard` (mesma tabela das classificações)
 * com `showScorecard={false}`. Cada linha é um jogador; em vez dos scores
 * mostra Hora e Buraco de saída.
 *
 * Colunas: # | Jogador | ESC | FED | CLUBE | HCP | TEE | Nasc. | ± | Tot | Hora | Buraco
 *
 * ⚠ REGRA do projecto: TODAS as colunas do cabeçalho têm de ser ordenáveis.
 * Usa `useSort` + `SortableHdr` nas colunas custom.
 */

import { birthCells, pillDoAno, birthSortValue, compareBirth, IdadeDoEscalaoCtx } from "./BirthCells";
import { Fragment, useContext, useMemo, useState } from "react";
import type { FpgDraw, FpgAdmissions } from "../data/nacional2026Loader";
import { isManuel } from "../constants/manuel";
import { TournPName, TeeDot } from "./tournamentPrimitives";
import type { PlayersDB } from "./tournamentPrimitives";
import { EscPill } from "./PillBadge";
import BirthPill from "./BirthPill";
import { useFedBirthdates, useFedGenders, useFedHcp } from "./InscricoesComponents";
import { useKidsDob } from "../hooks/useKidsDob";
import { kidsAcrescento, kidsDobLida } from "../data/kidsDob";
import { norm, fmtHcp, ageAtDate, escalaoAtDate, fmtDatePt, fmtToPar } from "../utils/format";
import { isoDaFonte } from "../utils/dias";
import { toneClass } from "../utils/scoreDisplay";
import { teeNameFor } from "../utils/teeRegulation";
import { formatPlayerName } from "../utils/playerUtils";
import { ScorecardLeaderboard, type ScorecardRow } from "./ScorecardLeaderboard";
import { useSort, compareNullsLast, compareTextNullsLast } from "../hooks/useSort";
import SortableHdr from "./SortableHdr";
import { lookupOm, OmCatBadge, type OmHit } from "../pages/fpg/fpgOmRanking";
import { isVirtualFed } from "../utils/fedKeys";
import { escalaoAgeCap, fitsEscalaoAgeCap } from "../data/fpgUtils";
import { displayFed } from "../utils/fedKeys";
import { isNoCardGross } from "../data/intlCommon";
import { RowsFilterBar, filterRows } from "./PlayerFilterBar";
import { EMPTY_FILTER, type PlayerFilter, type MultiRoundRow } from "./multiRoundTypes";
import ExtLink from "./ExternalLink";
import TabRow from "./TabRow";
import { MUTED } from "./tableCells";
import { CampoDaProvaCtx, corDoTeeDaDivisao } from "./campoDaProva";
import { RatingDoCampo } from "./InfoLine";
import { somaDe } from "../utils/mathUtils";

interface Props {
  draw: FpgDraw;
  roundNum?: number;
  playersDB?: PlayersDB;
  tournamentEscalao?: string;
  tournamentSex?: "M" | "F";
  /** Data do torneio (YYYY-MM-DD) — usada para calcular escalão histórico. */
  tournamentDate?: string | null;
  /** Admissions do mesmo torneio — usadas como snapshot temporal para HCP do
   *  evento quando o draw não o traz explicitamente. O valor em `admissions`
   *  foi capturado no momento da inscrição/draw e reflecte o HCP com que o
   *  jogador vai entrar em campo (≠ HCP actual, que já pode ter evoluído). */
  admissions?: FpgAdmissions;
  /** Link para o draw oficial no scoring.fpg.pt. Renderiza-se na toolbar
   *  como atalho "scoring.fpg.pt ↗" (mesmo padrão do AdmissionsTab). */
  fpgUrl?: string;
  /** Resultados da MESMA ronda do draw, para cruzar com os emparelhamentos e
   *  preencher as colunas ± (toPar) e Tot (gross). Map indexado por chave
   *  `fed` (string numérica) E por nome normalizado (`norm(nome)`) — ambos
   *  apontam para o mesmo registo, para o lookup funcionar quer o draw resolva
   *  o fed quer só tenha nome. Quando ausente (ronda ainda não jogada), as
   *  colunas mostram "–". */
  results?: Map<string, { gross: number; toPar: number | null }>;
  /** Resultados das voltas ANTERIORES à do draw (20/11/2026, Mariana: «o de amanhã devia
   *  mostrar o do dia anterior e depois de haver o do dia»): uma coluna por volta (R1, R2…),
   *  antes do ±/Tot da própria volta. Mesmo formato e chaves de `results`. */
  prevResults?: { round: number; results: Map<string, { gross: number; toPar: number | null }> }[];
  /** Esconde colunas que não se aplicam à fonte (ex: GolfGenius/internacional
   *  não expõe FED/HCP/Nasc.). Default: mostra todas. */
  hideCols?: { esc?: boolean; fed?: boolean; clube?: boolean; hcp?: boolean; tee?: boolean; nasc?: boolean };
  /** Rótulo da coluna do clube (ex.: «País» nas provas internacionais) — o mesmo do scorecard. */
  clubLabel?: string;
  /** Lookup fed/nome → categoria da Ordem de Mérito CGSS (buildOmLookup). Quando
   *  presente e não-vazio, o draw ganha uma coluna "OM" com a categoria+posição
   *  de cada inscrito. */
  omLookup?: Map<string, OmHit>;
}

/** Hora do draw sempre em 24 h («8:30 AM» do GolfGenius → «08:30»), como a
 *  FPG — 14/10/2026. Outros formatos ficam como vêm. */
function hora24(t: string | null | undefined): string {
  const s = String(t ?? "").trim();
  const m = s.match(/^(\d{1,2}):(\d{2})\s*([AaPp])\.?\s*[Mm]\.?$/);
  if (m) {
    let h = parseInt(m[1], 10) % 12;
    if (/p/i.test(m[3])) h += 12;
    return `${String(h).padStart(2, "0")}:${m[2]}`;
  }
  const m2 = s.match(/^(\d):(\d{2})$/);
  return m2 ? `0${m2[1]}:${m2[2]}` : s;
}

type SortKey = "pos" | "nome" | "esc" | "fed" | "clube" | "hcp" | "tee" | "nasc" | "idade" | "hora" | "buraco" | "toPar" | "gross" | "om" | "somaPrev" | `prev${number}`;

/** Registo de resultado de uma ronda usado para cruzar com o draw. */
export type DrawResult = { gross: number; toPar: number | null };

/** Total das voltas anteriores à do draw (é por ele que a organização ordena as saídas).
 *  Falta o cartão de uma delas → null: um total com menos voltas parecia melhor do que é. */
export function totalDasVoltas(voltas: (DrawResult | null)[]): DrawResult | null {
  const jogadas = voltas.filter((v): v is DrawResult => v != null);
  if (!jogadas.length || jogadas.length !== voltas.length) return null;
  return {
    gross: somaDe(jogadas, (v) => v.gross),
    toPar: jogadas.every((v) => v.toPar != null) ? somaDe(jogadas, (v) => v.toPar ?? 0) : null,
  };
}

/** Forma mínima de jogador aceite por `buildDrawResults`. */
type ResultPlayer = {
  name?: string;
  fed?: string | null;
  fedCode?: string;
  grossTotal?: number | string | null;
  toPar?: number | null;
  parTotal?: number;
  roundScores?: Array<{ round: number; gross: number; pars: number[] }>;
};

/**
 * Constrói o mapa de resultados de uma ronda para alimentar a prop `results`
 * da DrawTab. Indexa cada registo por `fed`/`fedCode` (autoritativo) E por
 * `norm(nome)`, para o lookup funcionar quer o draw resolva o fed quer só
 * tenha nome.
 *
 * Dois modos:
 *  - `perRoundEntry: true` — `players` já é a lista de UMA ronda (cada jogador
 *    tem `grossTotal`/`toPar` dessa ronda). Usa-os directamente. (DrivePage,
 *    RFEGPage — entradas já expandidas por ronda.)
 *  - default — `players` é o torneio completo multi-ronda; extrai a ronda via
 *    `roundScores.find(r => r.round === roundNum)`. Só cai em `grossTotal`
 *    quando é torneio de ronda única (senão `grossTotal` é o acumulado de
 *    todas as rondas e estaria errado como resultado de uma ronda só).
 *
 * Devolve `undefined` quando não há nenhuma ronda jogada (mapa vazio) — assim
 * a DrawTab mostra "–" em todas as linhas.
 */
export function buildDrawResults(
  players: ResultPlayer[] | undefined,
  roundNum: number,
  opts?: { perRoundEntry?: boolean },
): Map<string, DrawResult> | undefined {
  if (!players || roundNum < 1) return undefined;
  const perRound = !!opts?.perRoundEntry;
  const m = new Map<string, DrawResult>();
  const numOf = (v: number | string | null | undefined): number => {
    if (typeof v === "number") return isNaN(v) ? 0 : v;
    if (typeof v === "string") { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; }
    return 0;
  };
  for (const p of players) {
    let gross = 0;
    let toPar: number | null = null;
    const rs = p.roundScores?.find(r => r.round === roundNum);
    if (rs) {
      gross = rs.gross;
      // O par é o da PRÓPRIA volta (uma R2 de 9 buracos não se compara com o
      // par 72 da R1 — dava «−33»); o do jogador só quando a volta não o traz.
      const parT = somaDe((rs.pars || []), b => (b || 0)) || p.parTotal || 0;
      toPar = gross > 0 && parT > 0 ? gross - parT : null;
    } else if (perRound || (roundNum === 1 && !(p.roundScores?.length))) {
      // Entrada já-por-ronda (perRound) OU torneio de ronda única.
      gross = numOf(p.grossTotal);
      toPar = typeof p.toPar === "number" ? p.toPar : null;
    }
    if (gross <= 0) continue; // ronda não jogada por este jogador
    const rec: DrawResult = { gross, toPar };
    const fed = (p.fed || p.fedCode || "").toString().trim();
    if (fed) m.set(fed, rec);
    if (p.name) m.set(norm(p.name), rec);
  }
  return m.size ? m : undefined;
}



export default function DrawTab({
  draw, roundNum, playersDB,
  tournamentEscalao, tournamentSex, tournamentDate,
  admissions, fpgUrl, results, prevResults, hideCols, clubLabel, omLookup,
}: Props) {
  const hc = hideCols || {};
  const showOm = !!(omLookup && omLookup.size);
  const [omFilter, setOmFilter] = useState<string | null>(null); // categoria OM a filtrar (null = todas)
  // Filtros do scorecard (pesquisa · escalões · tees · clube · M/F · Nasc.) — a MESMA barra.
  const [pFilter, setPFilter] = useState<PlayerFilter>(EMPTY_FILTER);
  // Em ISO para as idades (a USKids dá a data à americana, «12/21/2026»).
  const effDate = isoDaFonte(tournamentDate || draw.date);
  const fedBirthdates = useFedBirthdates();
  const fedHcp = useFedHcp();
  // Nascimento do Kids 2 para quem o draw não identifica (internacionais sem federado).
  const kidsDob = useKidsDob((draw.groups || []).some(g => (g.players || []).some(p => !(p as { dob?: string | null }).dob && !(p as { fed?: string | null }).fed)));
  // Sem tee pelo regulamento, o tee único da divisão (USKids: o do escalão), que dá a
  // distância a todo o draw (20/12/2026).
  const campoProva = useContext(CampoDaProvaCtx);
  // Escalão de uma só idade (USKids «Boys 12»): sem a coluna Idade.
  const semIdade = useContext(IdadeDoEscalaoCtx) != null;
  const teeName = teeNameFor(tournamentEscalao, tournamentSex) ?? corDoTeeDaDivisao(campoProva);
  const fedGenders = useFedGenders();
  const { sortKey, sortDir, toggleSort } = useSort<SortKey>("pos", "asc", { om: "desc" });

  // Snapshot temporal de HCP — HCP do evento, capturado das admissões.
  // Usado como fonte autoritativa quando o draw em si não traz `hcp` por jogador.
  const admHcpByFed = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of (admissions?.players || [])) {
      if (p.fed && typeof p.hcp === "number") m.set(p.fed, p.hcp);
    }
    return m;
  }, [admissions]);
  const admHcpByName = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of (admissions?.players || [])) {
      if (p.nome && typeof p.hcp === "number") m.set(norm(p.nome), p.hcp);
    }
    return m;
  }, [admissions]);

  // Fed REAL por nome a partir das admissões — fonte autoritativa para este
  // torneio. Tem de ter prioridade sobre `nameToFed` (playersDB global), porque
  // o playersDB pode conter entradas virtuais `intl:...` (vindas de
  // juniors-links.json para internacionais) que mascaram o fed português real
  // com que o jogador se inscreveu. Ex: Joe Short (GB) tem entrada
  // `intl:joe_short` no playersDB, mas inscreveu-se com fed 51804 — só as
  // admissões sabem disso. Sem este mapa, o draw mostrava `intl:joe_short`
  // na coluna FED + ESC vazio + Nasc. vazio (cascata por dob desconhecida).
  const admFedByName = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of (admissions?.players || [])) {
      if (p.nome && p.fed) m.set(norm(p.nome), p.fed);
    }
    return m;
  }, [admissions]);

  // Multi-map: nome normalizado → TODOS os feds com esse nome (numéricos +
  // virtuais `intl:*` + `kids:*`). Substitui o antigo Map<nome, fed> que só
  // guardava o último valor → causava dois bugs:
  //   1. Homónimos numéricos (3 Miguel Nunes em players-nationality.json: o
  //      Sub-10 fed 48052, o adulto fed 21118, o sénior fed 54075) — o que era
  //      inserido por último ganhava, mesmo que fosse o errado para o
  //      escalão do torneio.
  //   2. Entradas virtuais `kids:*` criadas a partir do juniors-links.json
  //      (Sabrina, Ricardo, etc. — portugueses que jogam internacionais)
  //      sobrescreviam o fed numérico real do players.json, deixando a
  //      coluna FED a mostrar `kids:nome_normalizado` e ESC/Nasc. vazios.
  //
  // A escolha do candidato certo passa para `pickBestFed()` no `flat()`,
  // onde temos o contexto do torneio (escalão + data) para desempatar.
  const nameToFeds = useMemo(() => {
    const m = new Map<string, string[]>();
    if (!playersDB) return m;
    for (const [fed, bd] of Object.entries(playersDB)) {
      const nm = (bd as any)?.name as string | undefined;
      if (!nm) continue;
      const k = norm(nm);
      const arr = m.get(k);
      if (arr) arr.push(fed);
      else m.set(k, [fed]);
    }
    return m;
  }, [playersDB]);

  // Achatar flights + enriquecer com dados do playersDB
  const flat = useMemo(() => {
    const out: Array<{
      pos: number;
      groupIdx: number;
      teeTime: string;
      startHole: number | null;
      tee: string | null;
      nome: string;
      juniorId?: string;
      clube: string;
      fed: string | null;
      /** true = visitante sem federação FPG (draw curado) — proíbe lookups por nome. */
      noFed: boolean;
      hcp: number | null;
      hcpCurrent: boolean;
      /** HCP da ficha do Kids 2 (sem outra fonte) — a data em que foi visto. */
      hcpKidsDate?: string | null;
      dob?: string;
      dobYear: number | null;
      dobShown?: string | null;
      /** Valores estimados pela fonte do draw (MAJOR) → itálico vermelho. */
      hcpEstimated?: boolean;
      birthYearEst?: number | null;
      birthYearEstMax?: number | null;
      idadeLida?: { idade: number; data: string } | null;
      countryEstimated?: boolean;
      estNote?: string | null;
      escHist: string | null;
      gross: number;
      toPar: number | null;
      /** Voltas anteriores (pela ordem de `prevResults`); null = sem cartão. */
      prev: ({ gross: number; toPar: number | null } | null)[];
      isPortuguese: boolean;
      country?: string;
      /** Jogou outro escalão (flight misto) — marcado e fora do total. */
      otherDivision?: string;
    }> = [];
    let idx = 0;
    // Heurística: o scraper do draw às vezes mete o fed no campo `clube` (só dígitos 4-6 chars).
    // Quando isto acontece: reaproveitar como fed (se fed ainda não tem valor) e limpar clube.
    const looksLikeFed = (s: string | undefined): boolean => !!s && /^\d{4,6}$/.test(s.trim());

    // Contexto do torneio usado para desempatar homónimos em `pickBestFed`.
    const isVirtual = (f: string) => isVirtualFed(f);
    const escCapMatch = (tournamentEscalao || "").match(/Sub\s*(\d+)/i);
    const escCap = escCapMatch ? parseInt(escCapMatch[1], 10) : null;
    // Tecto para EXCLUIR homónimos: o maior "Sub N" do rótulo (um "Sub 14-24"
    // admite os de 24). Separado do `escCap` acima, que serve só para ordenar
    // preferências entre candidatos e continua a usar o primeiro número.
    const escCapMax = escalaoAgeCap(tournamentEscalao);
    const tornYear = effDate ? parseInt(String(effDate).slice(0, 4), 10) : null;

    // Escolhe o melhor fed entre candidatos com o mesmo nome.
    // Ordem de preferência:
    //   1. Match exacto de escalão histórico (player.dob → escalaoAtDate)
    //      vs. `tournamentEscalao`. Ex: 3 Miguel Nunes diferentes; só o de
    //      2014 dá "Sub 10" em 2024.
    //   2. Elegível por idade (yearNasc >= tornYear - escCap) — apanha
    //      torneios de cap genérico tipo Sub-24 (player Sub-12 também é
    //      elegível). Preferir o mais novo (proxy razoável para a fase
    //      júnior em torneios juvenis).
    //   3. Numérico > virtual (`kids:*` / `intl:*`) — fix do bug em que
    //      Sabrina/Ricardo apareciam com `kids:...` em vez do fed real.
    //   4. Primeiro candidato (preserva ordem de inserção como último
    //      recurso — comportamento antigo).
    const dobYearOf = (fed: string): number | null => {
      const dob = (playersDB as any)?.[fed]?.dob as string | undefined;
      if (!dob) return null;
      const y = parseInt(String(dob).slice(0, 4), 10);
      return Number.isFinite(y) ? y : null;
    };
    // Num Sub-12 não há "Absoluto": jogar ACIMA do escalão é permitido, abaixo
    // não. Um candidato demasiado velho para o tecto do torneio é homónimo, não
    // a pessoa — e isso vale mesmo quando é o ÚNICO candidato. Era esse o
    // buraco (2026-08-20, Paul McGinley U12): o `candidates.length === 1`
    // devolvia sem verificar nada, e o "Luis Mateus" alemão, que a folha da FPG
    // dá como não federado ("-"), herdava o fed 34417 de um adulto português
    // homónimo — aparecia no draw do Sub-12 com escalão "Absoluto".
    // Sem tecto (Absoluto/sénior) ou sem dob, o filtro deixa passar: excluir por
    // falta de dados apagaria jogadores legítimos.
    // O escalão do PRÓPRIO jogador no draw (classe do GolfBox: «U14 Boys» → «Sub 14») também
    // é tecto, e vale mesmo quando a prova não tem escalão único (Morgado PJT 2026: U23 + U14
    // juntos, `tournamentEscalao` vazio → o «Miguel Ferreira» do U14 herdava o 25496, de 1999;
    // Mariana, 03/12/2026: «nitidamente este miúdo estando inscrito em u14 não é absoluto»).
    const fitsTournament = (fed: string, capJogador: number | null): boolean =>
      isVirtual(fed) || (fitsEscalaoAgeCap(dobYearOf(fed), escCapMax, tornYear)
        && fitsEscalaoAgeCap(dobYearOf(fed), capJogador, tornYear));

    const pickBestFed = (allCandidates: string[], capJogador: number | null): string | null => {
      const candidates = allCandidates.filter((f) => fitsTournament(f, capJogador));
      if (candidates.length === 0) return null;
      if (candidates.length === 1) return candidates[0];

      // 1. Match exacto via escalaoAtDate
      if (tournamentEscalao && effDate) {
        const target = norm(tournamentEscalao);
        for (const fed of candidates) {
          if (isVirtual(fed)) continue;
          const bd = (playersDB as any)?.[fed];
          const dob = bd?.dob as string | undefined;
          if (!dob) continue;
          const esc = escalaoAtDate(dob, effDate);
          if (esc && norm(esc) === target) return fed;
        }
      }

      // 2. Elegível por cap de idade (preferir mais novo)
      if (escCap != null && tornYear != null) {
        let best: { fed: string; year: number } | null = null;
        for (const fed of candidates) {
          if (isVirtual(fed)) continue;
          const bd = (playersDB as any)?.[fed];
          const dob = bd?.dob as string | undefined;
          if (!dob) continue;
          const y = parseInt(dob.slice(0, 4), 10);
          if (isNaN(y)) continue;
          if (tornYear - y > escCap) continue; // demasiado velho para o cap
          if (!best || y > best.year) best = { fed, year: y };
        }
        if (best) return best.fed;
      }

      // 3. Numérico > virtual
      const numeric = candidates.find(f => !isVirtual(f));
      if (numeric) return numeric;

      // 4. Fallback
      return candidates[0];
    };

    let groupIdx = -1;
    for (const g of (draw.groups || [])) {
      groupIdx++;
      for (const p of g.players) {
        idx++;
        const nomeFormatted = formatPlayerName(p.nome || "");
        // Obter fed (em ordem de prioridade):
        //   1. Campo `p.fed` — quando a fonte o forneceu (ex: PDFs manuais curados)
        //   2. Campo `p.clube` se parecer um fed — a coluna Federado da folha
        //      oficial do draw lida como Clube pelo parser antigo. Este número é
        //      AUTORITATIVO para este torneio e tem de ganhar ao match por nome,
        //      que erra em homónimos (ex: 3 "Vicente Rodrigues" diferentes).
        //   3. Match por nome nas ADMISSÕES (fonte autoritativa para este torneio:
        //      tem o fed real com que o jogador se inscreveu, mesmo que seja
        //      internacional registado na FPG)
        //   4. Match por nome no playersDB (players.json) — pode ter `intl:...`
        const pFed = (p as any).fed as string | null | undefined;
        // `noFed: true` no draw curado = jogador SEM federação FPG (visitante,
        // ex: clube "Internacional") — proíbe o fallback de match por nome, que
        // atribuía o fed de um homónimo federado (caso João Rocha, Calheta Viva
        // 2026: visitante a herdar o fed do júnior do Estoril).
        const noFed = (p as any).noFed === true;
        let fed: string | null = pFed && String(pFed).trim() ? String(pFed).trim() : null;
        let clubeRaw = p.clube || "";
        if (!fed && !noFed && looksLikeFed(clubeRaw)) {
          // fed vindo da própria folha do draw (autoritativo) → usar e limpar clube
          fed = clubeRaw.trim();
          clubeRaw = "";
        }
        if (!fed && !noFed) {
          fed = admFedByName.get(norm(p.nome)) || admFedByName.get(norm(nomeFormatted)) || null;
        }
        if (!fed && !noFed) {
          const candidates = nameToFeds.get(norm(p.nome)) || nameToFeds.get(norm(nomeFormatted)) || [];
          fed = pickBestFed(candidates, escalaoAgeCap((p as { escalao?: string | null }).escalao));
        }
        if (looksLikeFed(clubeRaw)) {
          // fed já conhecido por outra via; clube ainda contém um número → limpar
          clubeRaw = "";
        }
        const bd = fed && playersDB ? (playersDB[fed] as any) : undefined;
        // Preferir clube do playersDB (dados curados); cair para clubeRaw só se playersDB
        // não tiver info útil para este jogador.
        const clubeFromDB = bd?.club
          ? (typeof bd.club === "string" ? bd.club : (bd.club.short || bd.club.name || ""))
          : "";
        const clube = clubeFromDB || clubeRaw || "";
        // HCP — preferir o snapshot temporal do evento; cair no HCP actual só como
        // último recurso:
        //   1. `p.hcp` do draw (PDF oficial / scrape da folha do draw)
        //   2. Admissions HCP (por fed ou nome normalizado) — capturado na inscrição
        //   3. HCP ACTUAL do federado (`federados.json` por fed) — fallback para
        //      jogadores no draw mas ausentes das admissões (draw > inscritos
        //      capturados). É o HCP de hoje, não o do evento → marcado `hcpCurrent`
        //      para o render sinalizar (title) que não é o snapshot temporal.
        // Sem NENHUMA fonte, mostra-se "–".
        const pHcp = (p as any).hcp as number | null | undefined;
        const drawHcp = typeof pHcp === "number" ? pHcp : null;
        const admHcp = fed ? admHcpByFed.get(fed) : undefined;
        const admHcpByN = admHcpByName.get(norm(p.nome)) ?? admHcpByName.get(norm(nomeFormatted));
        const snapshotHcp = drawHcp ?? admHcp ?? admHcpByN ?? null;
        const currentHcp = snapshotHcp == null && fed ? (fedHcp.get(fed) ?? null) : null;
        const hcpCurrent = snapshotHcp == null && currentHcp != null;
        const juniorIdSrc = ((p as { juniorId?: string | null }).juniorId ?? (p as any)._rfeg?.juniorId) as string | undefined;
        //   4. Sem nenhuma destas: o HCP da ficha do Kids 2 mais perto da data da prova
        //      (`hcpAt`, até 6 meses) — o mesmo que os cartões das voltas já usam
        //      (`withKidsDob`). Era o que faltava aos draws USKids (18/11/2026, Mariana:
        //      «o HCP é importante aparecer»), onde a fonte não dá HCP nenhum.
        const kidsH = snapshotHcp == null && currentHcp == null ? kidsDob?.hcpAt?.(p.nome, fed, effDate, juniorIdSrc) : undefined;
        const hcp: number | null = snapshotHcp ?? currentHcp ?? kidsH?.hcp ?? null;
        // Dob: playersDB (curado) → federados.json (base FPG) → ficha RFEG.
        // A RFEG entra por ultimo mas e a UNICA fonte para quem nao tem
        // federado portugues: sem ela os internacionais ficavam sem escalao,
        // apesar de a data de nascimento estar gravada em _rfeg.
        // Draws internacionais (MAJOR) trazem a dob — ou só o ano — da própria fonte.
        const srcDob = ((p as { dob?: string | null }).dob) || undefined;
        const srcBirthYear = (p as { birthYear?: number | null }).birthYear ?? null;
        const dobSemKids: string | undefined =
          srcDob || bd?.dob || (fed ? fedBirthdates.get(fed) : undefined) || ((p as any)._rfeg?.dob as string | undefined);
        // Kids 2: a data lida, ou o ano estimado pelos escalões USKids (a vermelho).
        const kidsLido = !dobSemKids ? kidsDob?.(p.nome, fed, juniorIdSrc) : undefined;
        const kidsNasc = kidsLido
          ? kidsAcrescento({ birthYear: srcBirthYear, birthYearEst: (p as { birthYearEst?: number | null }).birthYearEst }, kidsLido) ?? undefined
          : undefined;
        const dob: string | undefined = dobSemKids || kidsDobLida(kidsNasc);
        const kidsEst = kidsNasc && "birthYearEst" in kidsNasc ? kidsNasc : null;
        // Sem data: o ano da fonte, senão o ano CERTO da ficha do Kids 2 (Federgolf, GolfBox).
        const dobYear = dob ? parseInt(dob.slice(0, 4), 10)
          : srcBirthYear ?? (kidsNasc && "birthYear" in kidsNasc ? kidsNasc.birthYear : null);
        // Data completa visível na coluna (só quando vem da fonte do draw).
        const dobShown = srcDob ? fmtDatePt(srcDob) : null;
        // Escalão: calculado da dob (fonte autoritativa). NÃO caímos em
        // `tournamentEscalao` porque torneios combinados (Regional Sub 14-24,
        // Sub 10+12) têm múltiplos escalões em disputa — o genérico engana.
        // Sem nascimento: o escalão em que jogou NESTA prova, quando a fonte o dá
        // (categoria da classificação NextCaddy) — nunca o genérico do torneio.
        const escHist = escalaoAtDate(dob, effDate || undefined)
          || (p as { escalao?: string | null }).escalao || null;
        // Cruzar com os resultados da ronda (quando disponíveis): tentar por
        // fed primeiro (autoritativo), depois por nome normalizado. Sem match
        // → gross 0 / toPar null (a tabela mostra "–").
        // O nome da FPG (`nomeFpg`, quando o draw leva o da lista — `drawsDaLista`) é o
        // dos resultados do tcode real.
        const achar = (m?: Map<string, DrawResult>) => m
          ? (fed ? m.get(fed) : undefined) ?? m.get(norm(p.nome)) ?? m.get(norm(nomeFormatted))
            ?? (p.nomeFpg ? m.get(norm(p.nomeFpg)) : undefined)
          : undefined;
        const res = achar(results);
        const prev = (prevResults ?? []).map((pr) => { const r = achar(pr.results); return r && !isNoCardGross(r.gross) && r.gross > 0 ? r : null; });
        out.push({
          prev,
          pos: idx,
          groupIdx,
          teeTime: hora24(g.teeTime),
          startHole: g.startHole,
          // Tee por jogador (flights com tees mistos M/F) tem prioridade sobre o tee do grupo.
          tee: ((p as any).tee as string | null | undefined) ?? g.tee,
          nome: nomeFormatted,
          clube,
          fed,
          // Id do agregador dos internacionais (_rfeg.juniorId, gravado no
          // fpg-admissions-draws.json). Sem o copiar para aqui perdia-se: este
          // objecto e construido de raiz, nao e um spread do original.
          juniorId: juniorIdSrc ?? undefined,
          noFed,
          hcp,
          hcpCurrent,
          hcpKidsDate: kidsH?.date ?? null,
          dob,
          dobYear,
          dobShown,
          hcpEstimated: !!(p as { hcpEstimated?: boolean }).hcpEstimated,
          birthYearEst: (p as { birthYearEst?: number | null }).birthYearEst ?? kidsEst?.birthYearEst ?? null,
          ...("birthYearEstMax" in (p as object) ? { birthYearEstMax: (p as { birthYearEstMax?: number | null }).birthYearEstMax ?? null }
            : kidsEst ? { birthYearEstMax: kidsEst.birthYearEstMax } : {}),
          estNote: (p as { estNote?: string | null }).estNote ?? kidsEst?.estNote ?? null,
          idadeLida: (p as { idadeLida?: { idade: number; data: string } | null }).idadeLida ?? null,
          countryEstimated: !!(p as { countryEstimated?: boolean }).countryEstimated,
          escHist,
          // Gross ≥ 900 (998/999) é «sem cartão» — regra comum: mostra «–», sem ±.
          gross: res && !isNoCardGross(res.gross) ? res.gross : 0,
          toPar: res && !isNoCardGross(res.gross) ? res.toPar ?? null : null,
          // Draws internacionais (MAJOR): conterrâneos vêm marcados na fonte
          // (`fmDrawsToFpg`) → `.row-portuguese`. Nos draws FPG o campo não
          // existe (todos são PT — destacar todos não distinguiria nada).
          isPortuguese: !!(p as { isPortuguese?: boolean }).isPortuguese,
          // Nacionalidade da fonte (draws internacionais) → bandeira no nome.
          country: ((p as { country?: string | null }).country) || undefined,
          otherDivision: (p as { otherDivision?: string }).otherDivision,
        });
      }
    }
    return out;
  }, [draw, nameToFeds, admFedByName, playersDB, fedBirthdates, fedHcp, effDate, tournamentEscalao, admHcpByFed, admHcpByName, results, prevResults, kidsDob]);
  // Colunas das voltas anteriores que têm pelo menos um resultado.
  const prevVisiveis = useMemo(() => (prevResults ?? []).map((pr, i) => ({ i, round: pr.round }))
    .filter(({ i }) => flat.some((p) => p.prev[i])), [prevResults, flat]);
  // Total antes desta volta: só com 2+ voltas anteriores (com uma era a própria coluna R1).
  const mostraTotal = prevVisiveis.length >= 2;
  const totalAntes = (p: { prev: (DrawResult | null)[] }) => totalDasVoltas(prevVisiveis.map(({ i }) => p.prev[i]));

  // Ordenar por sortKey
  const sorted = useMemo(() => {
    const mult = sortDir === "asc" ? 1 : -1;
    return [...flat].sort((a, b) => {
      let v = 0;
      // Colunas das voltas anteriores (`prev0`, `prev1`…): pelas pancadas.
      if (String(sortKey).startsWith("prev")) {
        const i = Number(String(sortKey).slice(4));
        return compareNullsLast(a.prev[i]?.gross ?? null, b.prev[i]?.gross ?? null, mult);
      }
      switch (sortKey) {
        case "somaPrev": return compareNullsLast(totalAntes(a)?.gross ?? null, totalAntes(b)?.gross ?? null, mult);
        case "pos":    v = a.pos - b.pos; break;
        case "nome":   v = a.nome.localeCompare(b.nome, "pt"); break;
        // Vazios (sem escalão/HCP/resultado…, gross 0 = sem cartão) sempre no fim, nas duas direcções.
        case "esc":    return compareTextNullsLast(a.escHist, b.escHist, mult);
        case "fed":    return compareTextNullsLast(a.fed, b.fed, mult);
        case "clube":  return compareTextNullsLast(a.clube, b.clube, mult);
        case "hcp":    return compareNullsLast(a.hcp, b.hcp, mult);
        case "tee":    return compareTextNullsLast(a.tee, b.tee, mult);
        case "nasc":
        case "idade": {
          // Data completa quando há; senão o ano (lido ou estimado) a meio do ano —
          // as estimativas ordenam-se junto das datas reais, não no fim. Nasc. e
          // Idade têm cada uma a sua chave (10/11/2026).
          const k = (p: typeof a) => birthSortValue(p.dob, p.dobYear ?? p.birthYearEst);
          return compareBirth(sortKey, k(a), k(b), mult);
        }
        case "hora":   v = a.teeTime.localeCompare(b.teeTime); break;
        case "buraco": return compareNullsLast(a.startHole, b.startHole, mult);
        case "toPar":  return compareNullsLast(a.toPar, b.toPar, mult);
        case "gross":  return compareNullsLast(a.gross || null, b.gross || null, mult);
        case "om": {
          const oa = lookupOm(omLookup, a.fed, a.nome), ob = lookupOm(omLookup, b.fed, b.nome);
          return compareNullsLast(oa ? oa.pts : null, ob ? ob.pts : null, mult);
        }
      }
      return mult * v;
    });
  }, [flat, sortKey, sortDir, omLookup, prevVisiveis]);

  // Filtro por categoria da Ordem de Mérito (mostra só os jogadores de uma OM).
  // Cada linha do draw na forma das linhas do scorecard, para a barra de filtros comum.
  const asRow = (p: (typeof sorted)[number]): MultiRoundRow => ({
    key: `${p.pos}-${p.fed ?? p.nome}`, name: p.nome, fed: p.fed ?? undefined, club: p.clube || undefined,
    esc: p.escHist ?? undefined, teeName: p.tee ?? undefined, dob: p.dob ?? null,
    toPar: null, gross: null, pos: p.pos, rounds: [],
  });
  const filterRowsAll = useMemo(() => sorted.map(asRow), [sorted]);
  const visibleSorted = useMemo(() => {
    let list = sorted;
    if (omFilter) list = list.filter(p => {
      const hit = lookupOm(omLookup, p.fed, p.nome);
      return omFilter === "none" ? !hit : hit?.catKey === omFilter;
    });
    const keep = new Set(filterRows(list.map(asRow), pFilter, playersDB).map(r => r.key));
    return list.filter(p => keep.has(`${p.pos}-${p.fed ?? p.nome}`));
  }, [sorted, omFilter, omLookup, pFilter, playersDB]);

  // Buraco de saída: só interessa quando há saídas fora do 1 (shotgun / tee 10).
  const showHole = flat.some((p) => p.startHole != null && p.startHole !== 1);
  // TEE: fora quando a página o esconde, ou quando não há tee nenhum (nem nas linhas, nem
  // pelo regulamento, nem o da divisão com a distância).
  const semTee = !!hc.tee || (!teeName && !campoProva?.tee && !flat.some((p) => p.tee));
  // Nasc./Idade: fora quando a página as esconde ou ninguém tem nascimento (nem estimado).
  const semNasc = !!hc.nasc || !flat.some((p) => p.dob || p.dobYear != null || p.birthYearEst != null || p.idadeLida);
  // HCP: escondido pela página ou sem um único valor (como nas Inscrições) — uma coluna só de «–» não diz nada.
  const hideHcp = !!hc.hcp || !flat.some((p) => p.hcp != null);
  const rows: ScorecardRow[] = useMemo(() => {
    // Separador de grupos: linha mais grossa entre flights quando a ordenação
    // respeita o agrupamento natural (sort por `pos`, `hora` ou `buraco` — rows
    // do mesmo grupo ficam consecutivas). Com outros sorts (nome/hcp/...) os
    // flights quebram-se e a linha deixaria de marcar grupos coerentes, por isso
    // só aparece nestes. O grupo é identificado por `groupIdx` (ordem em
    // `draw.groups`), NÃO por `teeTime` — senão num shotgun (todos à mesma hora)
    // nunca havia mudança de grupo e não se desenhava nenhuma linha.
    //
    // Linha fina (1px, um tom acima das linhas normais) — o mesmo aspecto do
    // scorecard, que não tem traços grossos (13/10/2026). A
    // `ScorecardLeaderboard` aplica o `groupSep` nos <td> que controla
    // (pos/nome/±Tot/buracos); aqui propagamos a mesma classe aos <td> custom em
    // `prefixCells`/`postScorecardCells` para o traço atravessar a linha toda.
    const groupingActive = sortKey === "pos" || sortKey === "hora" || sortKey === "buraco";
    return visibleSorted.map((p, i) => {
      // Por fed (FPG) OU por nome: nos draws MAJOR (fmDrawsToFpg) não há fed
      // nenhum (playersDB vazio) e o Manuel ficava sem .row-manuel/estrela.
      const manuel = isManuel({ fed: p.fed ?? undefined, name: p.nome });
      // Sem dob mas com o ano (fonte internacional) → idade aproximada (~) no ano da prova.
      const age = ageAtDate(p.dob, effDate || undefined)
        ?? (p.dobYear != null && !p.dob && effDate ? Number(String(effDate).slice(0, 4)) - p.dobYear : null);
      const isFirstOfGroup = groupingActive && i > 0 && visibleSorted[i - 1].groupIdx !== p.groupIdx;
      const bt = isFirstOfGroup ? " u-bt-2px-solid-border" : "";
      return {
        key: `${p.pos}-${p.fed ?? p.nome}`,
        pos: p.pos,
        gross: p.gross,
        toPar: p.toPar,
        scores: [],
        isManuel: manuel,
        isPortuguese: !manuel && p.isPortuguese,
        sortPos: p.pos,
        sortName: p.nome,
        groupSep: isFirstOfGroup ? "strong" : undefined,
        // A bandeira é desenhada pelo próprio TournPName (resolve country por
        // fed/nome no playersDB). NÃO adicionar aqui uma CountryFlag por cima —
        // senão os estrangeiros ficam com a bandeira a dobrar.
        nameContent: (
          <span className="inline-flex items-center">
            {/* `noFed` (visitante sem federação FPG) suprime TAMBÉM os lookups
                por nome do TournPName (sex/kidsHash/country do playersDB) e o
                KidsLink — senão o visitante herdava o perfil/links de um
                homónimo federado (caso João Rocha, Calheta Viva 2026). */}
            <TournPName
              name={p.nome}
              fed={p.fed || undefined}
              juniorId={p.juniorId}
              playersDB={p.noFed ? undefined : playersDB}
              country={p.country}
              highlight={manuel}
            />
            {p.otherDivision && (
              <span className="p p-sm p-muted ml-4" title={`Joga noutro escalão (${p.otherDivision}) — está aqui por ser do mesmo grupo`}
>{p.otherDivision}</span>
            )}
            {/* Seta ↗ kids2 via KidsLinkCtx (CircuitShell — MAJOR/England/…).
                Sem duplicação com a seta do próprio TournPName (kidsHash):
                quem tem kidsHash no playersDB (FPGPage) NÃO fornece o ctx, e
                quem fornece o ctx passa playersDB sem kidsHash. */}
            {/* A seta ↗ e desenhada pelo proprio TournPName, que agora tambem
                consulta o KidsLinkCtx. Antes havia aqui um <KidsLink> irmao e
                as duas apareciam na mesma linha. */}
          </span>
        ),
        prefixCells: (
          <>
            {showOm && (() => {
              const hit = lookupOm(omLookup, p.fed, p.nome);
              return <td className={"u-p-6px-8px u-ws-nowrap" + bt}>
                {hit ? <OmCatBadge hit={hit} /> : MUTED}
              </td>;
            })()}
            {!hc.esc && (
              <td className={"lb-esc" + bt}>
                {p.escHist ? <EscPill esc={p.escHist} /> : MUTED}
              </td>
            )}
            {!semNasc && (() => {
              // Nasc. + Idade: o mesmo componente do scorecard (BirthCells) —
              // pílulas neutras; estimativas a vermelho.
              const bc = birthCells({ dob: p.dob ?? (p.dobShown ? p.dobShown.split("/").reverse().join("-") : null),
                showDate: !!p.dobShown,   // data completa só se a prova a publica
                birthYear: p.dobYear, birthYearEst: p.birthYearEst,
                ...("birthYearEstMax" in p ? { birthYearEstMax: p.birthYearEstMax } : {}), estNote: p.estNote, idadeLida: p.idadeLida }, effDate);
              return <>
                <td className={"lb-esc" + bt} title={bc.tip}>{bc.nasc}</td>
                {!semIdade && <td className={"lb-esc" + bt} title={bc.tip}>{age != null && !p.dob && p.dobShown == null ? <BirthPill {...pillDoAno(p.dobYear, effDate)}>~{age}a</BirthPill> : bc.idade}</td>}
              </>;
            })()}
            {!hc.fed && <td className={"lb-fed" + bt}>{displayFed(p.fed) || "–"}</td>}
            {!hc.clube && <td className={"lb-club" + bt} title={p.countryEstimated ? `Estimativa — ${p.estNote || "país deduzido"}` : p.clube}>{p.clube ? (p.countryEstimated ? <span className="est-value">{p.clube}</span> : p.clube) : "–"}</td>}
            {!hideHcp && (
              <td className={"lb-hcp" + bt}
                title={p.hcpCurrent ? "HCP actual (federado) — snapshot do evento indisponível"
                  : p.hcpKidsDate ? `HCP da ficha do Kids 2, visto a ${fmtDatePt(p.hcpKidsDate)}`
                  : p.hcpEstimated ? `Estimativa — ${p.estNote || "sem fonte com o HCP"}` : undefined}>
                {p.hcpCurrent ? <span className="u-c-color-danger u-fw-700">*</span> : null}{p.hcp != null ? (p.hcpEstimated ? <span className="est-value">{fmtHcp(p.hcp)}</span> : fmtHcp(p.hcp)) : "–"}
              </td>
            )}
            {!semTee && <td className={"lb-tee" + bt}><TeeDot teeName={p.tee || teeName} inicio={p.startHole} /></td>}
            {/* As voltas anteriores com as MESMAS colunas «± / Tot» da volta do dia (lb-topar/lb-gross). */}
            {prevVisiveis.map(({ i, round }) => {
              const r = p.prev[i];
              return <Fragment key={`prev${round}`}>
                <td className={`lb-topar ${r ? toneClass(r.toPar) : ""}${bt}`}>{r ? fmtToPar(r.toPar) : "–"}</td>
                <td className={"lb-gross" + bt}>{r ? r.gross : "–"}</td>
              </Fragment>;
            })}
            {mostraTotal && (() => {
              const t = totalAntes(p);
              return <>
                <td className={`lb-topar ${t ? toneClass(t.toPar) : ""}${bt}`}>{t ? fmtToPar(t.toPar) : "–"}</td>
                <td className={"lb-gross" + bt}>{t ? t.gross : "–"}</td>
              </>;
            })()}
          </>
        ),
        postScorecardCells: (
          <>
            <td className={"fs-11 u-tnum u-ws-nowrap u-ta-center" + bt}>
              {p.teeTime}
            </td>
            {showHole && (
              <td className={"fs-11 u-ta-center" + bt}>
                {p.startHole != null ? `T${p.startHole}` : "–"}
              </td>
            )}
          </>
        ),
      };
    });
  }, [visibleSorted, playersDB, teeName, effDate, sortKey, hc.esc, hc.fed, hc.clube, hideHcp, semTee, semNasc, semIdade, showHole, prevVisiveis]);

  if (draw.error) {
    return <div className="detail-toolbar u-p-16px">
      <span className="muted">Erro a carregar draw: {draw.error}</span>
      {fpgUrl && (
        <ExtLink href={fpgUrl}
          className="ml-auto fs-11 u-c-chart-2">
          scoring.fpg.pt ↗
        </ExtLink>
      )}
    </div>;
  }
  if ((draw.groups || []).length === 0) {
    return <div className="detail-toolbar u-p-16px">
      <span className="muted">{draw.note || "Draw ainda não publicado."}{roundNum ? ` (Ronda ${roundNum})` : ""}</span>
      {fpgUrl && (
        <ExtLink href={fpgUrl}
          className="ml-auto fs-11 u-c-chart-2">
          scoring.fpg.pt ↗
        </ExtLink>
      )}
    </div>;
  }

  const prefixHeaderCells = (
    <>
      {showOm && <SortableHdr k="om" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="u-p-7px-8px" title="Categoria na Ordem de Mérito CGSS">OM</SortableHdr>}
      {/* Ordem e aspecto das colunas = Resumo: ESC. · Nasc. · Idade · FED · Clube · HCP · TEE */}
      {!hc.esc && <SortableHdr k="esc"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">ESC.</SortableHdr>}
      {!semNasc && <SortableHdr k="nasc"  sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">Nasc.</SortableHdr>}
      {!semNasc && !semIdade && <SortableHdr k="idade" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">Idade</SortableHdr>}
      {!hc.fed && <SortableHdr k="fed"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-fed">FED</SortableHdr>}
      {!hc.clube && <SortableHdr k="clube" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-club">{clubLabel ? clubLabel.charAt(0) + clubLabel.slice(1).toLowerCase() : "Clube"}</SortableHdr>}
      {!hideHcp && <SortableHdr k="hcp"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-hcp">HCP</SortableHdr>}
      {!semTee && <SortableHdr k="tee"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-tee">TEE</SortableHdr>}
      {prevVisiveis.map(({ i, round }) => (
        <Fragment key={`prev${round}`}>
          <th className="lb-topar" title={`±par na volta ${round}`}>±</th>
          <SortableHdr k={`prev${i}`} sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-gross" title={`Pancadas na volta ${round}`}>R{round}</SortableHdr>
        </Fragment>
      ))}
      {mostraTotal && <>
        <th className="lb-topar" title={`±par no total (${prevVisiveis.map((v) => `R${v.round}`).join(" + ")})`}>±</th>
        <SortableHdr k="somaPrev" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-gross" title={`Total antes desta volta (${prevVisiveis.map((v) => `R${v.round}`).join(" + ")})`}>Total</SortableHdr>
      </>}
    </>
  );
  const postScorecardHeaderCells = (
    <>
      <SortableHdr k="hora"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="u-p-7px-8px u-ta-center">Hora</SortableHdr>
      {showHole && <SortableHdr k="buraco" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="u-p-7px-8px u-ta-center">Buraco</SortableHdr>}
    </>
  );

  // Quem joga outro escalão (só está no grupo) não conta no total.
  const total = flat.filter((p) => !p.otherDivision).length;
  const nOther = flat.length - total;
  const visibleOwn = visibleSorted.filter((p) => !p.otherDivision).length;
  // Draws sintetizados (gerados pelo TournamentDetail a partir do acumulado das
  // rondas anteriores quando a FPG ainda não publicou o oficial) trazem `note`
  // mesmo com groups populados. Mostra-se um banner de aviso antes da tabela e
  // marca-se " (estimado)" no título da toolbar.
  const isEstimated = !!draw.note && (draw.groups?.length ?? 0) > 0;
  // Os tees de quem joga, com o sexo (o CR/Slope de um tee muda de M para F).
  const teesDasLinhas = flat.filter((p) => !p.otherDivision).map((p) => ({
    teeName: p.tee || teeName,
    sexo: tournamentSex ?? (p.fed ? fedGenders.get(p.fed) ?? (playersDB?.[p.fed] as { sex?: string } | undefined)?.sex : undefined),
  }));
  const filterBar = (
    <>
      {/* Linha de resumo no formato do scorecard: «N jog · N grupos · data». */}
      <div className="lb-info-line flex-wrap u-d-flex u-gap-4px u-ai-baseline">
        <span>{visibleOwn !== total ? `${visibleOwn}/${total}` : total} jog{nOther ? ` (+${nOther} de outro escalão)` : ""} · {(draw.groups || []).length} grupos{roundNum ? ` · R${roundNum}` : ""}{isEstimated ? " (estimado)" : ""}</span>
        {draw.date && <span>· {fmtDatePt(draw.date)}</span>}
        <RatingDoCampo sep tees={teesDasLinhas} />
        {fpgUrl && (
          <ExtLink href={fpgUrl}
            className="ml-auto fs-11 u-c-chart-2 u-ml-auto">
            scoring.fpg.pt ↗
          </ExtLink>
        )}
      </div>
      <RowsFilterBar rows={filterRowsAll} filter={pFilter} onChange={setPFilter} total={total} playersDB={playersDB} />
      {showOm && (
        <div className="detail-toolbar u-gap-6px u-fwr-wrap">
          <span className="muted fs-11">Ordem de Mérito:</span>
          <TabRow ariaLabel="Ordem de Mérito" active={omFilter ?? "all"} onChange={k => setOmFilter(k === "all" ? null : k)}
            tabs={[{ key: "all", label: "Todas" }, { key: "junior", label: "Júnior" }, { key: "homens", label: "Homens" }, { key: "senhoras", label: "Senhoras" },
              { key: "seniores", label: "Seniores" }, { key: "superSeniores", label: "Super Sen." }, { key: "none", label: "Sem OM" }]} />
        </div>
      )}
      {isEstimated && (
        <div className="fs-12 fw-600 u-p-8px-14px u-m-6px-12px u-bg-var-bg-warn-subtle-fef3c7 u-bd-1px-solid-color-warn u-br-radius u-c-text-1 u-lh-1_4">
          ⚠️ {draw.note}
        </div>
      )}
    </>
  );

  return (
    <div className="draw-tab">
    <ScorecardLeaderboard
      par={[]}
      rows={rows}
      prefixHeaderCells={prefixHeaderCells}
      postScorecardHeaderCells={postScorecardHeaderCells}
      postScorecardColCount={2}
      showScorecard={false}
      // Ronda por jogar: ± e Tot estariam todos vazios — escondem-se (como nas Inscrições).
      hideTotals={!rows.some(r => r.toPar != null || (r.gross ?? 0) > 0)}
      // Com voltas anteriores, o «Tot» da volta do dia diz qual é (R2…), como as outras.
      grossLabel={prevVisiveis.length ? `R${roundNum}` : undefined}
      filterBar={filterBar}
      // Sorting da pos e nome: delegamos a useSort externo
      onSortPos={() => toggleSort("pos")}
      onSortName={() => toggleSort("nome")}
      onSortToPar={() => toggleSort("toPar")}
      onSortGross={() => toggleSort("gross")}
      activeSortKey={sortKey}
      activeSortDir={sortDir}
    />
    </div>
  );
}
