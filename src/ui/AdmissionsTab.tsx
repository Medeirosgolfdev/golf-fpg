/**
 * AdmissionsTab.tsx — renderer da tab "Inscrições" num torneio.
 *
 * Usa o componente partilhado `ScorecardLeaderboard` (mesma tabela das
 * classificações) com `showScorecard={false}` — oculta os buracos e
 * mostra apenas prefix do jogador + colunas específicas em postScorecardCells.
 *
 * Colunas: # | Jogador | ESC | FED | CLUBE | HCP | TEE | Nasc. | ± | Tot | VAC | Registo | Status
 *
 * ⚠ REGRA do projecto: TODAS as colunas do cabeçalho têm de ser ordenáveis.
 * Usa `useSort` + `SortableHdr` nas colunas custom (ScorecardLeaderboard só
 * sabe ordenar pos/name/gross/toPar por ele próprio).
 */

import { useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { FpgAdmissions, FpgAdmissionPlayer } from "../data/nacional2026Loader";
import { fmtHcp, escalaoAtDate, birthYearOf, isRecentHours, fmtDatePt, todayIso, fmtSignTipo, fmtOrd } from "../utils/format";
import { formatPlayerName } from "../utils/playerUtils";
import { MANUEL_FED } from "../constants/manuel";
import { TournPName, TeeDot } from "./tournamentPrimitives";
import type { PlayersDB } from "./tournamentPrimitives";
import { EscPill, Pill } from "./PillBadge";
import { birthCells, escDoAno, birthSortValue, compareBirth, IdadeDoEscalaoCtx } from "./BirthCells";
import { useFedCountries, useFedBirthdates, useFedGenders, useFedHcp } from "./InscricoesComponents";
import { parseSubNumber, teeNameFor, type TeeRule } from "../utils/teeRegulation";
import { ScorecardLeaderboard, type ScorecardRow } from "./ScorecardLeaderboard";
import { useSort, compareNullsLast, compareTextNullsLast, compareValuesNullsLast } from "../hooks/useSort";
import SortableHdr from "./SortableHdr";
import { displayFed } from "../utils/fedKeys";
import { RowsFilterBar, filterRows } from "./PlayerFilterBar";
import { EMPTY_FILTER, type PlayerFilter, type MultiRoundRow } from "./multiRoundTypes";
import { KidsLinkCtx } from "./KidsLink";
import { useJson } from "../hooks/useJson";
import { makeKidsDobLookup, kidsDobLida, kidsAcrescento } from "../data/kidsDob";
import { fichaDoKids } from "../data/kidsFicha";
import { formaDe, nivelPoucoSeguro, type ScoutFile, type JuniorScout } from "./circuit/scoutModel";
import { getTierLabel, type TierKey } from "../pages/kids2/juniorCalc";
import ExtLink from "./ExternalLink";
import { MUTED } from "./tableCells";
import { useRepetentes } from "../hooks/useRepetentes";
import { SoQuemJogaCtx, naoVaiJogar } from "./circuit/soQuemJoga";
import { somaDe } from "../utils/mathUtils";
import { CampoDaProvaCtx, useMetrosDoTee, corDoTeeDaDivisao } from "./campoDaProva";
import { RatingDoCampo } from "./InfoLine";
import type { EdicoesDaProva, FichaDoJogador, Participacao } from "./circuit/repetentes";

interface Props {
  admissions: FpgAdmissions;
  playersDB?: PlayersDB;
  date?: string | null;
  fpgUrl?: string;
  tournamentEscalao?: string;
  tournamentSex?: "M" | "F";
  /** Esconde VAC/Registo/Status — fontes sem esses dados (ex.: NextCaddy/España). */
  hidePostCols?: boolean;
  /** Regra de "área de partida" por escalão+sexo (ver src/utils/teeRegulation.ts).
   *  Quando presente, o tee é calculado POR JOGADOR (do escalão dele à data + sexo)
   *  e mostrado como quadradinho de cor. Usado por torneios multi-escalão cujo
   *  regulamento define os tees (ex.: Miramar Open U25). */
  teeRule?: TeeRule;
  /** Colunas próprias de uma página, depois do TEE (ex.: forma WHS dos
   *  Nacionais; HCP actual e edição anterior das listas do kids2). */
  extraCols?: AdmissionsExtraCol[];
  /** Esconde colunas que a fonte não tem (sem afectar as outras páginas). */
  hideCols?: { esc?: boolean; nasc?: boolean; fed?: boolean; tee?: boolean; vac?: boolean; registo?: boolean };
  /** Inscrições recentes: linha destacada + «NOVO» + aviso por cima (default 48 h;
   *  null desliga). Só conta quem traz `dataInscricao`. */
  recentHours?: number | null;
  /** Desistências recentes (nomes) para o mesmo aviso. */
  removidos?: string[];
  /** Mais coisas na linha de informação (contadores, estado da cache…). */
  infoExtra?: ReactNode;
  /** Etiqueta do estado «reserva» (default «pendente»; listas: «espera»). */
  reservaLabel?: string;
  /** Conteúdo da coluna # (default: o número na ordem confirmados → reservas). */
  posContent?: (p: FpgAdmissionPlayer) => ReactNode;
  /** Coluna «HCP actual»: o handicap de hoje na FPG (federados-lite) de quem
   *  traz federado — para comparar com o HCP da inscrição (listas em PDF de
   *  semanas atrás; 29/10/2026). */
  hcpActual?: boolean;
  /** Colunas do Kids 2 (nível, torneios, vitórias, forma) para quem casa com
   *  uma ficha — circuitos de fora, onde a inscrição só traz nome e cidade
   *  (USKids, 30/10/2026). */
  kidsCols?: boolean;
  /** As edições da prova (as da aba «Edições anteriores») → coluna «Edições ant.»:
   *  quem já jogou uma edição anterior, em qualquer escalão (30/11/2026). Sem
   *  repetentes a coluna não aparece. */
  edicoes?: EdicoesDaProva;
}

/** Pancadas face ao par: «(+2)», «(−1)», «(E)»; sem par, nada. */
function fmtParDe(x: Participacao): string {
  return x.total != null && x.toPar != null ? ` (${x.toPar === 0 ? "E" : fmtSignTipo(x.toPar)})` : "";
}

/** Uma participação numa edição anterior, em texto: «2025 · Sub 12 · 227 (+11)». */
function fmtParticipacao(x: Participacao, pancadas = ""): string {
  return [String(x.year || "?"), x.division, x.total != null ? `${x.total}${pancadas}${fmtParDe(x)}` : "sem cartão"].filter(Boolean).join(" · ");
}

/** Linha do tooltip, com o lugar (no escalão) e as voltas de quem não acabou. */
function fmtParticipacaoLonga(x: Participacao): string {
  const voltas = x.total != null && x.voltas < x.voltasProva ? ` (${x.voltas} de ${x.voltasProva} voltas)` : "";
  const lugar = x.pos != null ? ` · ${fmtOrd(x.pos)}` : "";
  return `${fmtParticipacao(x, " pancadas")}${voltas}${lugar}${x.label ? ` — ${x.label}` : ""}`;
}

/** Célula «Edições ant.»: quantas vezes jogou («3×») e a última participação,
 *  com as pancadas e o resultado face ao par; todas no tooltip (01/12/2026: o
 *  «+N» das outras edições não se percebia). */
function CelRepetente({ ps }: { ps: Participacao[] }) {
  if (!ps.length) return MUTED;
  const ult = ps[0];
  const incompleta = ult.total != null && ult.voltas < ult.voltasProva;
  return (
    <span className="u-ws-nowrap" title={ps.map(fmtParticipacaoLonga).join("\n")}>
      <b>{ps.length}×</b> {fmtParticipacao(ult)}{incompleta && <span className="c-muted"> ({ult.voltas}v)</span>}
    </span>
  );
}

/** Coluna própria (ordenável) da AdmissionsTab. */
export interface AdmissionsExtraCol {
  key: string;
  label: ReactNode;
  title?: string;
  cell: (p: FpgAdmissionPlayer) => ReactNode;
  sort?: (p: FpgAdmissionPlayer) => number | string | null;
  dir?: "asc" | "desc";
}


/** «2026/09/15 16:05» (FPG) → «15/09 16:05», o formato de datas do resto da
 *  app (14/10/2026). O ano só aparece se não for o corrente. Outros formatos
 *  ficam como vêm. */
function fmtRegisto(s: string | null | undefined): string {
  const m = String(s || "").match(/^(\d{4})[/-](\d{2})[/-](\d{2})(?:[ T](\d{2}:\d{2}))?/);
  if (!m) return s || "–";
  const ano = m[1] !== String(new Date().getFullYear()) ? `/${m[1]}` : "";
  return `${m[3]}/${m[2]}${ano}${m[4] ? ` ${m[4]}` : ""}`;
}

type SortKey = "pos" | "nome" | "esc" | "fed" | "clube" | "hcp" | "tee" | "nasc" | "idade" | "pts" | "vac" | "registo" | "status" | `x:${string}`;

/** Último lugar ocupado pelos confirmados — a lista de espera numera-se a seguir.
 *  Normalmente é o nº de confirmados; numa lista com lugares por atribuir (ex.:
 *  wild cards 1-12 com só alguns nomeados e os outros em 13-42) é a maior posição,
 *  para a espera não repetir números dos confirmados. */
function ultimoLugar(ps: readonly FpgAdmissionPlayer[]): number {
  let n = 0, max = 0;
  for (const p of ps) if (p.status === "confirmed") { n++; if (p.pos != null && p.pos > max) max = p.pos; }
  return Math.max(n, max);
}


/** Chave da ficha do Kids 2 — as colunas recebem a cópia enriquecida do jogador. */
const scoutKey = (p: FpgAdmissionPlayer) => `${p.fed ?? ""}|${p.nome ?? ""}`;

const TIER_ORDEM: TierKey[] = ["elite", "strong", "solid", "developing", "beginner"];

const NO_COLS: AdmissionsExtraCol[] = [];
const NO_HIDE: NonNullable<Props["hideCols"]> = {};
const NO_NAMES: string[] = [];
const NO_PARTS: Participacao[] = [];

export default function AdmissionsTab({
  admissions, playersDB, date, fpgUrl,
  tournamentEscalao, tournamentSex, hidePostCols, teeRule,
  extraCols: extraColsProp = NO_COLS, hideCols = NO_HIDE, recentHours = 48, removidos = NO_NAMES, infoExtra, reservaLabel, posContent,
  hcpActual = false, kidsCols = false, edicoes,
}: Props) {
  // A MESMA barra de filtros do scorecard e do draw (13/10/2026 — «tudo igual»).
  const [pFilter, setPFilter] = useState<PlayerFilter>(EMPTY_FILTER);
  // «✓ Só quem joga» do CircuitShell: esconde a lista de espera e os desinscritos
  // (as contagens e os lugares continuam a ser os da lista toda).
  const soQuemJoga = useContext(SoQuemJogaCtx);
  const fedCountries = useFedCountries();
  const fedBirthdates = useFedBirthdates();
  const fedGenders = useFedGenders();
  const fedHcp = useFedHcp();
  const players = admissions.players || [];
  // Ficha do Kids 2 de cada inscrito — a mesma da seta ↗ (data/kidsFicha.ts:
  // o `juniorId` da lista, senão o nome; um homónimo com outro federado não
  // conta). Dá o nascimento e o sexo a quem a inscrição não traz — como no Draw
  // e no Resumo: data lida → ano certo de uma federação → ano estimado pelos
  // escalões USKids (a vermelho) — e, com `kidsCols`, as colunas do Kids 2.
  const kidsMap = useContext(KidsLinkCtx);
  const precisaScout = kidsMap.size > 0 && (kidsCols || players.some(p => !p.dob && !p.fed));
  const scout = useJson<ScoutFile>(precisaScout ? "/data/juniors-scout.json" : null).data;
  const scoutOf = useMemo(() => {
    const m = new Map<string, JuniorScout>();
    if (!scout) return m;
    for (const p of players) {
      const id = fichaDoKids(kidsMap, p)?.id;
      const sc = id ? scout.players[id] : undefined;
      if (sc) m.set(scoutKey(p), sc);
    }
    return m;
  }, [scout, players, kidsMap]);
  // A data do Kids 2 pela regra comum (src/data/kidsDob.ts — a mesma do Draw e do Resumo).
  const kidsDobOf = useMemo(() => makeKidsDobLookup(kidsMap, scout), [kidsMap, scout]);
  // Repetentes: as participações de cada inscrito nas edições anteriores da prova
  // (todas as divisões — `ui/circuit/repetentes.ts`). A ficha do Kids 2 (a da seta)
  // junta o mesmo jogador com o nome escrito de outra maneira noutra edição.
  const fichaDe = useCallback<FichaDoJogador>((q) => fichaDoKids(kidsMap, q)?.id, [kidsMap]);
  const repetentes = useRepetentes(edicoes, fichaDe);
  const partsOf = useMemo(() => {
    const m = new Map<string, Participacao[]>();
    if (!repetentes) return m;
    for (const p of players) {
      const ps = repetentes(p.fed, p.nome, p.juniorId);
      if (ps.length) m.set(scoutKey(p), ps);
    }
    return m;
  }, [repetentes, players]);
  const extraCols = useMemo<AdmissionsExtraCol[]>(() => {
    const cols = [...extraColsProp];
    if (hcpActual) cols.push({
      key: "hcpActual", label: "HCP actual", title: "Handicap de hoje na FPG (só quem tem federado)",
      sort: (p) => (p.fed ? fedHcp.get(p.fed) : undefined) ?? null,
      cell: (p) => fmtHcp(p.fed ? fedHcp.get(p.fed) : undefined),
    });
    if (partsOf.size > 0) {
      const ps = (p: FpgAdmissionPlayer) => partsOf.get(scoutKey(p)) ?? NO_PARTS;
      // Ordena pela edição mais recente que jogaram (quem jogou a última edição
      // primeiro) e, dentro dela, pelas pancadas — o 1.º dessa edição fica no
      // topo (01/12/2026). Sem cartão no fim da sua edição.
      const quando = (x: Participacao) => x.date ?? String(x.year);
      const ordemEdicao = new Map([...new Set([...partsOf.values()].filter(x => x.length).map(x => quando(x[0])))]
        .sort((a, b) => b.localeCompare(a)).map((k, i) => [k, i]));
      cols.push({
        key: "repetente", label: "Edições ant.", dir: "asc",
        title: "Já jogou uma edição anterior desta prova (em qualquer escalão): quantas vezes («3×») e a última — ano · escalão · pancadas (face ao par). Ordena pela última edição e, nela, pelas pancadas. O lugar e as outras edições ficam no tooltip.",
        sort: (p) => { const x = ps(p)[0]; return x ? (ordemEdicao.get(quando(x)) ?? 0) * 10000 + (x.total ?? 9999) : null; },
        cell: (p) => <CelRepetente ps={ps(p)} />,
      });
    }
    if (kidsCols && scoutOf.size > 0) {
      const sc = (p: FpgAdmissionPlayer) => scoutOf.get(scoutKey(p));
      const sem = MUTED;
      cols.push(
        { key: "k2nivel", label: "Nível", title: "Nível no Kids 2 (pancadas no último ano, na geração; «?» = poucas voltas)",
          sort: (p) => { const t = sc(p)?.t; return t ? TIER_ORDEM.indexOf(t) : null; }, cell: (p) => { const s = sc(p); return s?.t ? getTierLabel(s.t) + (nivelPoucoSeguro(s) ? " ?" : "") : sem; } },
        { key: "k2n", label: "Torn.", title: "Torneios na carreira (Kids 2)", dir: "desc",
          sort: (p) => sc(p)?.n ?? null, cell: (p) => sc(p)?.n ?? sem },
        { key: "k2w", label: "Vit.", title: "Vitórias na carreira (Kids 2)", dir: "desc",
          sort: (p) => sc(p)?.w ?? null, cell: (p) => sc(p) ? (sc(p)!.w ?? 0) : sem },
        { key: "k2forma", label: "Forma", title: "Forma no Kids 2: as voltas dos últimos 3 meses medidas pela dificuldade de cada volta, na escala do Nível (pancadas acima do par numa volta média do escalão; mais baixo = melhor)",
          sort: (p) => formaDe(sc(p)),
          cell: (p) => { const f = formaDe(sc(p)); return f == null ? sem : f === 0 ? "E" : fmtSignTipo(f); } },
      );
    }
    return cols;
  }, [hcpActual, extraColsProp, fedHcp, kidsCols, scoutOf, partsOf]);
  const { sortKey, sortDir, toggleSort } = useSort<SortKey>("pos", "asc", {
    pts: "desc", ...Object.fromEntries(extraCols.filter(c => c.dir).map(c => [`x:${c.key}`, c.dir!])),
  });
  const isNovo = (p: { dataInscricao?: string | null }) => recentHours != null && isRecentHours(p.dataInscricao, recentHours);

  // Listas de apurados (finais Drive) trazem os pontos do ranking que os apurou.
  const hasPts = players.some(p => p.pts != null);
  const confirmedCount = admissions.totalInscritos ?? players.filter(p => p.status === "confirmed").length;
  const reservasCount = admissions.reservas ?? players.filter(p => p.status === "reserva").length;
  const desistentesCount = players.filter(p => p.status === "desistente").length;
  // Lista de convocados de uma final Drive: «inscritos» / «por inscrever».
  const convocados = !!admissions._apurados;
  const teeName = teeNameFor(tournamentEscalao, tournamentSex);
  // O campo da prova (dado pelo TournamentDetail): a coluna TEE leva a distância do tee de
  // cada um (20/12/2026, ela: «quero que apareça aqui as distâncias»). Com um tee único da
  // divisão (USKids: as jardas do escalão) a coluna aparece mesmo sem nome de tee.
  const campoProva = useContext(CampoDaProvaCtx);
  // Escalão de uma só idade (USKids «Boys 12»): sem a coluna Idade.
  const semIdade = useContext(IdadeDoEscalaoCtx) != null;
  const metrosDoTee = useMetrosDoTee();
  const teeDaDivisao = corDoTeeDaDivisao(campoProva);

  // Enriquecer clube a partir de playersDB (scraper nem sempre captura)
  const enriched = useMemo(() => players.map(p => {
    const bd = p.fed && playersDB ? (playersDB[p.fed] as any) : undefined;
    const nomeFormatted = formatPlayerName(p.nome || "");
    // Dob: override do jogador (NextCaddy) → playersDB (curado) → federados.json (FPG)
    // A ficha RFEG (_rfeg) entra por ultimo, mas e a unica fonte de dob/sexo
    // para quem nao tem federado portugues — sem ela os internacionais ficam
    // sem escalao e sem marcacao calculada pelo regulamento.
    const dobSemKids: string | undefined =
      p.dob || bd?.dob || (p.fed ? fedBirthdates.get(p.fed) : undefined) || (p as any)._rfeg?.dob;
    // Kids 2 (só para quem a fonte não dá a data): a data lida, o ano certo de
    // uma federação ou o ano estimado — a regra comum do kidsDob.ts.
    const kidsLido = !dobSemKids ? kidsDobOf(p.nome, p.fed, p.juniorId) : undefined;
    const kidsNasc = kidsLido ? kidsAcrescento({ birthYear: p.birthYear }, kidsLido) : null;
    const dob: string | undefined = dobSemKids || kidsDobLida(kidsNasc ?? undefined);
    // Sem data, o ano solto: o da fonte (ex.: ranking da Federgolf), senão o da ficha — idade «~».
    const dobYear = birthYearOf(dob) ?? p.birthYear ?? (kidsNasc && "birthYear" in kidsNasc ? kidsNasc.birthYear : null);
    const kidsEst = dobYear == null && kidsNasc && "birthYearEst" in kidsNasc ? kidsNasc : null;
    const ficha = fichaDoKids(kidsMap, p);
    let clube = p.clube;
    if (!clube && bd) {
      const club = typeof bd.club === "string" ? bd.club : bd.club?.short;
      clube = club || clube;
    }
    // Escalão: calculado da dob (autoritativo). NÃO cair em `tournamentEscalao`
    // porque torneios combinados (Regional Sub 14-24, Sub 10+12) misturam vários
    // escalões — o genérico engana.
    // Só com o ano (lido), o escalão é o desse ano — a FPG conta pelo ano civil.
    const escHist = p.escalao || escalaoAtDate(dob, date || undefined) || escDoAno(dobYear, date) || null;
    // Tee por REGULAMENTO (escalão do jogador + sexo) — só quando o torneio
    // traz uma `teeRule`. Sexo: override do jogador → playersDB → federados.json.
    const sex: "M" | "F" | undefined =
      ((p as any).sex as "M" | "F" | undefined) ||
      (bd?.sex as "M" | "F" | undefined) ||
      (p.fed ? fedGenders.get(p.fed) : undefined) ||
      ((p as any)._rfeg?.sex as "M" | "F" | undefined) ||
      ficha?.sexo ||
      tournamentSex;
    const ruleTee = teeRule ? teeRule(parseSubNumber(escHist), sex) : undefined;
    return {
      ...p,
      _nomeFormatted: nomeFormatted,
      _clube: clube || "",
      _dob: dob,
      _dobYear: dobYear,
      _est: kidsEst,
      _escHist: escHist,
      _ruleTee: ruleTee,
      // O quadradinho do TEE: o do regulamento; sem ele, o da tabela FPG pelo escalão da
      // prova — menos quando a fonte já escreve o tee (NextCaddy: «5498 m»).
      _teeDot: ruleTee ?? (p.teeName ? undefined : teeName ?? teeDaDivisao),
      _sex: sex,
    };
  }), [players, playersDB, fedBirthdates, fedGenders, date, teeRule, tournamentSex, kidsDobOf, kidsMap, teeName, teeDaDivisao]);
  // Metros do tee de cada um no campo da prova (o tee pelo nome e pelo sexo do jogador).
  const metrosDe = useCallback((p: (typeof enriched)[number]): number | null =>
    metrosDoTee(p._teeDot, p._sex), [metrosDoTee]);

  // Colunas sem nada para mostrar escondem-se sozinhas; o ESC. também quando
  // todos são do mesmo escalão (USKids: a divisão já é o escalão, 30/10/2026).
  const hide = useMemo(() => {
    const escs = new Set(enriched.map(p => p._escHist || ""));
    return {
      ...hideCols,
      esc: hideCols.esc || escs.size <= 1,
      nasc: hideCols.nasc || !enriched.some(p => p._dobYear != null || p._est),
      fed: hideCols.fed || !enriched.some(p => displayFed(p.fed)),
      hcp: !enriched.some(p => p.hcp != null),
      tee: hideCols.tee || (!teeName && !enriched.some(p => p._ruleTee || p.teeName || metrosDe(p))),
    };
  }, [hideCols, enriched, teeName, metrosDe]);

  // Cada inscrito na forma das linhas do scorecard, para a barra de filtros comum.
  const asRow = (p: (typeof enriched)[number], i: number): MultiRoundRow => ({
    key: String(i), name: p._nomeFormatted, fed: p.fed ?? undefined, club: p._clube || undefined,
    esc: p._escHist ?? undefined, teeName: p._ruleTee ?? undefined, dob: p._dob ?? null,
    toPar: null, gross: null, pos: p.pos ?? 0, rounds: [],
  });
  const filterRowsAll = useMemo(() => enriched.map(asRow), [enriched]);
  const filtered = useMemo(() => {
    // Nº de federado escrito na pesquisa → procura pelo fed (a barra só vê nome/clube).
    const q = pFilter.name.trim();
    const byFed = /^\d+$/.test(q);
    const f = byFed ? { ...pFilter, name: "" } : pFilter;
    const keep = new Set(filterRows(filterRowsAll, f, playersDB).map(r => r.key));
    return enriched.filter((p, i) => keep.has(String(i)) && (!byFed || (p.fed || "").includes(q))
      && !(soQuemJoga && naoVaiJogar(p)));
  }, [enriched, filterRowsAll, pFilter, playersDB, soQuemJoga]);

  // Ordenar: confirmed e reservas misturam-se conforme a sortKey escolhida.
  // Só `pos` e `status` fazem separação explícita (faz sentido para a ordem natural
  // da inscrição). As restantes colunas (hcp, vac, nome, nasc, ...) ordenam a lista
  // toda junta — o estado reserva/confirmed continua distinguível pelo pill da última
  // coluna ("Status").
  const sorted = useMemo(() => {
    const INF = 9999;
    const mult = sortDir === "asc" ? 1 : -1;
    // Posição absoluta: confirmed 1..N, reservas N+1.., desistentes por último.
    // Sobre a lista COMPLETA: com um filtro ligado o nº da lista de espera mudava.
    const nConf = ultimoLugar(enriched);
    const nRes = enriched.filter(p => p.status === "reserva").length;
    const absPos = (p: typeof filtered[number]) =>
      p.status === "confirmed" ? (p.pos ?? INF)
        : p.status === "reserva" ? nConf + (p.pos ?? INF)
        : nConf + nRes + (p.pos ?? INF);
    return [...filtered].sort((a, b) => {
      let v = 0;
      switch (sortKey) {
        case "pos": {
          // Quem se desinscreveu não tem lugar: sempre no fim, nas duas direcções.
          const da = a.status === "desistente", db = b.status === "desistente";
          if (da !== db) return da ? 1 : -1;
          v = absPos(a) - absPos(b); break;
        }
        case "nome":    v = a._nomeFormatted.localeCompare(b._nomeFormatted, "pt"); break;
        // Vazios (sem escalão, sem HCP, sem cartão…) sempre no fim, nas duas direcções.
        case "esc":     return compareTextNullsLast(a._escHist, b._escHist, mult);
        case "fed":     return compareTextNullsLast(a.fed, b.fed, mult);
        case "clube":   return compareTextNullsLast(a._clube, b._clube, mult);
        case "hcp":     return compareNullsLast(a.hcp, b.hcp, mult);
        // Pela distância (a do campo, ou a que a fonte escreve — «5498 m»).
        case "tee":     return compareNullsLast(metrosDe(a) ?? (parseFloat(a.teeName ?? "") || null), metrosDe(b) ?? (parseFloat(b.teeName ?? "") || null), mult);
        // Nasc. e Idade têm cada uma a sua chave (10/11/2026); pela data inteira, não só o ano.
        case "nasc":
        case "idade":   return compareBirth(sortKey, birthSortValue(a._dob, a._dobYear ?? a._est?.birthYearEst), birthSortValue(b._dob, b._dobYear ?? b._est?.birthYearEst), mult);
        case "pts":     return compareNullsLast(a.pts, b.pts, mult);
        case "vac":     return compareNullsLast(a.vac, b.vac, mult);
        case "registo": return compareTextNullsLast(a.dataInscricao, b.dataInscricao, mult);
        case "status":  v = a.status.localeCompare(b.status); break;
        default: {
          const col = extraCols.find(c => `x:${c.key}` === sortKey);
          return compareValuesNullsLast(col?.sort?.(a), col?.sort?.(b), mult);
        }
      }
      return mult * v;
    });
  }, [filtered, enriched, sortKey, sortDir, extraCols, metrosDe]);

  const rows: ScorecardRow[] = useMemo(() => {
    // Posição contínua: confirmed 1..N, reservas N+1..N+M. Mostra números únicos
    // mesmo quando confirmed e reservas aparecem misturadas por sort custom.
    const nConf = ultimoLugar(enriched);
    const nRes = enriched.filter(p => p.status === "reserva").length;
    return sorted.map((p, i) => {
      const manuel = p.fed === MANUEL_FED;
      const isReserva = p.status === "reserva";
      const isDesist = p.status === "desistente";
      // Wild card (tag da fonte: «Wild card» das listas FPG, «Wildcard» da Federgolf).
      const wildCard = p.status === "confirmed" && !!p.tags?.some(t => /^wild ?card$/i.test(t));
      const desinscritoEm = (p as any).desinscritoEm as string | undefined;
      // Nasc. + Idade pela peça comum (BirthCells): lido em pílula com a cor do
      // escalão, só o ano → idade «~12a», estimativa do Kids 2 a vermelho. Só o
      // ano na coluna, como no Resumo (a data completa fica no tooltip).
      const nasc = birthCells({ dob: p._dob, birthYear: p._dobYear, showDate: false,
        ...(p._est ? { birthYearEst: p._est.birthYearEst, birthYearEstMax: p._est.birthYearEstMax, estNote: p._est.estNote } : {}) },
        date || todayIso());
      // Desistentes não ocupam número de posição (a inscrição foi anulada);
      // confirmed 1..N, reservas N+1.., desistentes fora da numeração.
      const numPos = isDesist ? null : isReserva ? nConf + (p.pos ?? i + 1) : (p.pos ?? i + 1);
      const novo = isNovo(p);
      const nameNode = (
        // A bandeira é desenhada pelo TournPName (lookup country via playersDB).
        // NÃO adicionar CountryFlag aqui — senão estrangeiros ficam com bandeira a dobrar.
        <TournPName
          name={p._nomeFormatted || "–"}
          fed={p.fed || undefined}
          // Internacionais: id do agregador vindo da licenca federativa. O
          // match por nome falha aqui — o clube publica "Diego Gross", o
          // agregador tem "Diego Gross Paneque".
          juniorId={p.juniorId ?? (p as any)._rfeg?.juniorId}
          playersDB={playersDB}
          // País da própria fonte (circuitos estrangeiros marcam-no na linha) —
          // o playersDB só cobre quem tem federado nosso.
          country={(p as { country?: string }).country}
          highlight={manuel}
        />
      );
      // Convocado da Selecção que entrou por wild card: ao lado do nome só
      // «Selecção Nacional» — o wild card já está na coluna Status (Mariana,
      // 30/11/2026: «só selecção chega»). A etiqueta fica nos dados.
      const selecao = !!p.tags?.some(t => /^selec[çc][ãa]o nacional$/i.test(t));
      const tagsNome = (p.tags ?? []).filter(t => !(selecao && /^wild ?card$/i.test(t)));
      // Pílulas ao lado do nome, no aspecto das outras (30/11/2026, pedido dela):
      // wild card = o verde da coluna Status, abreviado «WILDc»; Selecção Nacional =
      // a pílula NACIONAL (verde e amarelo) com a bandeira e «SN».
      const tagPill = (t: string) =>
        /^wild ?card$/i.test(t) ? <Pill key={t} className="p-good fw-700" title="Wild card">WILDc</Pill>
        : /^selec[çc][ãa]o nacional$/i.test(t) ? <Pill key={t} tourn className="p-nacional" title="Selecção Nacional">🇵🇹 SN</Pill>
        : <span key={t} className="chip fs-10">{t}</span>;
      const nameWithTags = tagsNome.length
        ? <span className="inline-flex items-center gap-4">{nameNode}{tagsNome.map(tagPill)}</span>
        : nameNode;
      return {
        key: `${p.fed ?? p.nome}-${i}`,
        pos: posContent ? posContent(p) : isDesist ? MUTED : numPos,
        gross: 0,
        toPar: null,
        scores: [],
        isManuel: manuel,
        // Português numa lista de fora — marcado pela fonte, como no DrawTab (20/11/2026).
        isPortuguese: !manuel && !isDesist && !!p.isPortuguese,
        sortPos: numPos ?? (nConf + nRes + (p.pos ?? i + 1)),
        sortName: p._nomeFormatted,
        rowBg: manuel ? undefined
          : novo ? "color-mix(in srgb, var(--score-eagle) 10%, transparent)"
          : isDesist ? "color-mix(in srgb, var(--text-muted) 10%, transparent)"
          : isReserva ? "color-mix(in srgb, var(--text-muted) 6%, transparent)" : undefined,
        nameContent: isDesist
          ? <span className="u-td-line-through u-op-0_6">{nameWithTags}</span>
          : nameWithTags,
        prefixCells: (
          <>
            {!hide.esc && <td className="lb-esc">
              {p._escHist ? <EscPill esc={p._escHist} /> : MUTED}
            </td>}
            {/* Nasc. + Idade como no Draw e no Resumo (BirthCells, colunas próprias). */}
            {!hide.nasc && <>
            <td className="lb-esc" title={nasc.tip}>{nasc.nasc}</td>
            {!semIdade && <td className="lb-esc" title={nasc.tip}>{nasc.idade}</td>}
            </>}
            {/* Chaves virtuais (`kids:`/`intl:`) sao ids internos derivados do
                nome — mostrar "–", que e a informacao verdadeira: sem federado.
                O `fed` cru continua a ir para o TournPName, que precisa dele
                para o perfil e para o link ↗. */}
            {!hide.fed && <td className="lb-fed">{displayFed(p.fed) || "–"}</td>}
            <td className="lb-club" title={p._clube}>{p._clube || "–"}</td>
            {!hide.hcp && <td className="lb-hcp">{fmtHcp(p.hcp)}</td>}
            {!hide.tee && <td className="lb-tee">{
              // 1) tee do regulamento (escalão+sexo) → quadradinho de cor;
              // 2) teeName explícito (ex.: NextCaddy = distância "5498 m") → texto;
              // 3) fallback: tee genérico do escalão global → quadradinho.
              // Com o campo da prova, o quadradinho leva os metros desse tee.
              p._teeDot ? <TeeDot teeName={p._teeDot} metros={metrosDe(p)} />
                : p.teeName ? <span className="fs-11 u-ws-nowrap">{p.teeName}</span>
                : <TeeDot metros={metrosDe(p)} />
            }</td>}
            {hasPts && (
              <td title={p.ptsInfo || ""} className="u-ta-center u-ws-nowrap">
                {/* Uma linha só (como o scorecard): «674 · 1º Madeira». */}
                {p.pts != null ? (
                  <>
                    <b>{p.pts}</b>
                    {p.ptsRank && <span className="muted fs-10"> · {p.ptsRank}</span>}
                  </>
                ) : MUTED}
              </td>
            )}
            {extraCols.map(c => <td key={c.key} className="u-ta-center fs-11 u-tnum">{c.cell(p)}</td>)}
          </>
        ),
        postScorecardCells: hidePostCols ? undefined : (
          <>
            {!hide.vac && <td className="lb-hcp">{fmtHcp(p.vac)}</td>}
            {!hide.registo && <td className="fs-11 u-ws-nowrap">
              {fmtRegisto(p.dataInscricao)}
            </td>}
            <td className="u-ta-center">
              {isDesist
                ? <Pill className="p-estado p-desinscrito"
                    title={desinscritoEm ? `Desinscreveu-se (já não estava na lista a ${fmtDatePt(desinscritoEm)})` : "Desinscreveu-se"}>desinscreveu-se</Pill>
                : isReserva
                ? <Pill className="p-estado p-muted">{reservaLabel ?? (convocados ? "por inscrever" : "pendente")}</Pill>
                : wildCard
                ? <Pill className="p-estado p-good" title="Entra por wild card da organização">wild card</Pill>
                : novo
                ? <Pill className="p-estado p-novo" title={`Inscrito nas últimas ${recentHours} h`}>novo</Pill>
                : <span className="muted fs-10">✓</span>}
            </td>
          </>
        ),
      };
    });
  }, [sorted, playersDB, fedCountries, date, hidePostCols, hasPts, convocados, extraCols, hide, recentHours, reservaLabel, posContent, metrosDe]);

  if (admissions.error) {
    return <div className="detail-toolbar u-p-16px">
      <span className="muted">Não foi possível carregar inscrições: {admissions.error}</span>
    </div>;
  }
  // Lugares guardados pela organização para grupos, ainda sem nome (Entry Lists do
  // Portugal Junior Tour) — um por grupo, como na secção «Reservations» do PDF.
  const reservados = admissions.reservados ?? [];
  const linhaReservados = reservados.length > 0 && (
    <div className="u-d-flex u-fwr-wrap u-gap-8px u-ai-center u-m-4px-0-6px">
      <span title="Lugares que a organização guardou para grupos e que ainda não têm jogador">
        {somaDe(reservados, r => r.lugares)} lugares reservados, ainda sem nome:
      </span>
      {reservados.map(r => <span key={r.grupo} className="chip">{r.grupo} · {r.lugares}</span>)}
    </div>
  );
  if (players.length === 0) {
    const dataInicio = date ?? admissions.date ?? null;
    return <div className="detail-toolbar u-p-16px">
      {reservados.length > 0 ? <>
        <div className="lb-info-line flex-wrap u-d-flex u-ai-center u-gap-10px">
          <span>Ainda ninguém inscrito com nome</span>
          {dataInicio && <span>· início {fmtDatePt(dataInicio)}</span>}
          {admissions.status && <span className="chip" title="Estado da lista">{admissions.status}</span>}
        </div>
        {linhaReservados}
      </> : <span className="muted">Ainda não há inscritos registados.</span>}
    </div>;
  }

  const effDate = date ?? admissions.date ?? null;
  const recentes = players.filter(p => p.status !== "desistente" && isNovo(p));
  const nRepetentes = players.filter(p => p.status !== "desistente" && partsOf.has(scoutKey(p))).length;
  const nPost = hidePostCols ? 0 : 3 - (hide.vac ? 1 : 0) - (hide.registo ? 1 : 0);
  // Os tees de quem joga (para o CR/Slope da linha de resumo).
  const teesDasLinhas = enriched.filter(p => p.status !== "desistente").map(p => ({ teeName: p._teeDot, sexo: p._sex }));

  const prefixHeaderCells = (
    <>
      {/* Ordem e aspecto das colunas = Resumo: ESC. · Nasc. · Idade · FED · Clube · HCP · TEE */}
      {!hide.esc && <SortableHdr k="esc"    sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">ESC.</SortableHdr>}
      {!hide.nasc && <>
      <SortableHdr k="nasc"   sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">Nasc.</SortableHdr>
      {!semIdade && <SortableHdr k="idade"  sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-esc">Idade</SortableHdr>}
      </>}
      {!hide.fed && <SortableHdr k="fed"    sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-fed">FED</SortableHdr>}
      <SortableHdr k="clube"  sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-club">Clube</SortableHdr>
      {!hide.hcp && <SortableHdr k="hcp"    sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-hcp">HCP</SortableHdr>}
      {!hide.tee && <SortableHdr k="tee" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-tee"
        title="Tee de cada jogador e, quando o campo da prova está na lista de campos, a distância desse tee">TEE</SortableHdr>}
      {hasPts && (
        <SortableHdr k="pts" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)}
          className="u-ta-center" title="Pontos no ranking que o apurou (e a posição nesse ranking)">PTS</SortableHdr>
      )}
      {extraCols.map(c => (
        <SortableHdr key={c.key} k={`x:${c.key}`} sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)}
          className="u-ta-center" title={c.title}>{c.label}</SortableHdr>
      ))}
    </>
  );
  const postScorecardHeaderCells = (
    <>
      {!hide.vac && <SortableHdr k="vac"     sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} className="lb-hcp">VAC</SortableHdr>}
      {!hide.registo && <SortableHdr k="registo" sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} >Registo</SortableHdr>}
      <SortableHdr k="status"  sortKey={sortKey} sortDir={sortDir} onSort={(k) => toggleSort(k as SortKey)} >Status</SortableHdr>
    </>
  );

  // Linha de resumo + barra de filtros: o MESMO formato e ordem do scorecard e do draw.
  const filterBar = (
    <>
      <div className="lb-info-line flex-wrap u-d-flex u-ai-center u-gap-10px">
        {convocados
          ? <span>{filtered.length !== players.length ? `${filtered.length}/${players.length}` : players.length} convocados · {confirmedCount} inscritos{reservasCount > 0 && ` · ${reservasCount} por inscrever`}{desistentesCount > 0 && ` · ${desistentesCount} desinscreveram-se`}</span>
          : <span>{filtered.length !== players.length ? `${filtered.length}/${players.length}` : players.length} jog · {confirmedCount} confirmados{reservasCount > 0 && (reservaLabel ? ` · ${reservasCount} em ${reservaLabel}` : ` · ${reservasCount} pendentes`)}{desistentesCount > 0 && ` · ${desistentesCount} desinscreveram-se`}</span>}
        {effDate && <span>· início {fmtDatePt(effDate)}</span>}
        <RatingDoCampo sep tees={teesDasLinhas} />
        {nRepetentes > 0 && <span title="Inscritos (sem os que se desinscreveram) que já jogaram uma edição anterior desta prova, em qualquer escalão — coluna «Edições ant.»">· {nRepetentes} {nRepetentes === 1 ? "já jogou uma edição anterior" : "já jogaram edições anteriores"}</span>}
        {admissions.status && <span className={`chip${/fechad/i.test(admissions.status) ? " chip-fechado" : ""}`} title="Estado FPG">{admissions.status}</span>}
        {infoExtra}
        {fpgUrl && (
          <ExtLink href={fpgUrl}
            className="fs-11 u-c-chart-2 u-ml-auto">
            scoring.fpg.pt ↗
          </ExtLink>
        )}
      </div>
      {linhaReservados}
      {/* Inscrições e desistências recentes (era o aviso do painel dos Nacionais). */}
      {(recentes.length > 0 || removidos.length > 0) && (
        <div className="u-d-flex u-fwr-wrap u-gap-8px u-p-6px-12px u-bg-bg-muted u-br-radius u-m-4px-0-6px u-fs-fs-12">
          {recentes.length > 0 && (
            <span className="u-c-color-good">
              <span className="fw-700">+{recentes.length} inscrito{recentes.length > 1 ? "s" : ""} ({recentHours}h):</span>{" "}
              {recentes.map(p => formatPlayerName(p.nome || "")).join(", ")}
            </span>
          )}
          {removidos.length > 0 && (
            <span className="u-c-color-danger">
              <span className="fw-700">-{removidos.length} desistência{removidos.length > 1 ? "s" : ""}:</span>{" "}
              {removidos.join(", ")}
            </span>
          )}
        </div>
      )}
      <RowsFilterBar rows={filterRowsAll} filter={pFilter} onChange={setPFilter} total={players.length} playersDB={playersDB} />
    </>
  );

  return (
    <div className="adm-tab">
    <ScorecardLeaderboard
      par={[]}
      rows={rows}
      prefixHeaderCells={prefixHeaderCells}
      postScorecardHeaderCells={hidePostCols ? undefined : postScorecardHeaderCells}
      postScorecardColCount={nPost}
      showScorecard={false}
      // Inscrições não têm resultados: as colunas ± e Tot estariam sempre vazias.
      hideTotals
      filterBar={filterBar}
      // Sorting da pos e nome: delegamos a useSort externo
      onSortPos={() => toggleSort("pos")}
      onSortName={() => toggleSort("nome")}
      activeSortKey={sortKey}
      activeSortDir={sortDir}
    />
    </div>
  );
}
