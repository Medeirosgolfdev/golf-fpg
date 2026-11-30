/**
 * src/pages/DrawsPage.tsx
 *
 * Vista «🤝 Draws» da ficha do jogador (`/jogadores/:fed?view=draws`) — lista
 * de jogadores com quem foi parelhado em torneios, com cruzamento de scores.
 * Era só do Manuel; desde 23/11/2026 existe para todos os jogadores seguidos.
 *
 * Vertentes (tabs):
 *   - FPG           → pairings de torneios portugueses (fpg-admissions-draws)
 *   - Internacional → USKids (uskids-draws), tee sheets GolfGenius (MAJOR e
 *                     provas francesas) e, só no Manuel, os registos à mão
 *                     (WJGC/EOWAGR/Doral/voltas de treino)
 *
 * Fonte de dados (gerada por scripts/pairings-build.js): o Manuel em
 * public/data/manuel-pairings.json; os outros em public/data/pairings/{fed}.json.
 *
 * Display: 1 linha por jogador único (agregado por fed ou nome+país). Click
 * expande para ver cada ronda jogada em conjunto, com o score do jogador vs
 * score do companheiro nessa ronda.
 */

import { Fragment, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useSort, compareNullsLast, compareTextNullsLast } from "../hooks/useSort";
import SortableHdr from "../ui/SortableHdr";
import FichaLink from "../ui/FichaLink";
import { Toolbar, ToolbarTitle, ToolbarMeta } from "../ui/Toolbar";
import LoadingState from "../ui/LoadingState";
import EmptyState from "../ui/EmptyState";
import KpiCard from "../ui/KpiCard";
import TabRow from "../ui/TabRow";
import FilterPillRow from "../ui/FilterPillRow";
import { EscPill, roundPillClass, CircuitPill, type Circuito } from "../ui/PillBadge";
import { FLAG } from "../utils/flagUtils";
import { norm, escalaoAtDate, displayName, fmtToPar, medal as medalOf, fmtDatePt } from "../utils/format";
import { MANUEL_FED } from "../constants/manuel";
import { federadoPorNome, clubeCompativel } from "../utils/federadoPorNome";
import { playerKey } from "../utils/playerKey";
import { signupanytimeUrl } from "../utils/signupanytime";
import { clubLong, clubShort } from "../utils/playerUtils";
import { loadPlayers } from "../data/loader";
import { useJson } from "../hooks/useJson";
import { useTemDraws, pairingsUrl } from "../hooks/useTemDraws";
import type { PlayersDb } from "../data/types";
import ExpandArrow from "../ui/ExpandArrow";
import ExtLink from "../ui/ExternalLink";
import { compareEscalao } from "../data/model/escalao";
import SearchInput from "../ui/SearchInput";
import ErrorState from "../ui/ErrorState";
import { MUTED } from "../ui/tableCells";
import SectionTitle from "../ui/SectionTitle";
import { Fill } from "../ui/DataStyle";
import { somaDe } from "../utils/mathUtils";

// ── Tipos ─────────────────────────────────────────────────────────────

type Score = { gross: number; toPar: number | null } | null;

interface Companion {
  nome: string;
  fed: string | null;
  clube: string | null;
  pais: string | null;
  score: Score;
}

interface Round {
  circuito: "FPG" | "USKids" | "Intl";
  torneioId: string;
  torneioNome: string;
  data: string | null;
  ronda: number;
  teeTime: string | null;
  startHole: number | null;
  campo: string | null;
  jogadorScore: Score;
  companheiros: Companion[];
}

interface TorneioEntry {
  torneioId: string;
  nome: string;
  data: string | null;
  rondas: number;
}

interface CoverageBlock {
  rondasJogadas: number;
  rondasComDraw: number;
  torneiosJogados: number;
  torneiosComDraw: number;
  torneiosSemDraw?: string[];
  torneiosComDrawDetalhe?: TorneioEntry[];
  torneiosSemDrawDetalhe?: TorneioEntry[];
  torneiosSkippedDetalhe?: TorneioEntry[];
  skipCcodes?: string[];
}

interface PairingsFile {
  /** Só no ficheiro do Manuel (o dos outros não leva hora, para não mudar a cada corrida). */
  geradoEm?: string;
  fed: string;
  uskidsIds: string[];
  totalRondas: number;
  totalCompanheirosUnicos: number;
  cobertura?: { fpg: CoverageBlock; uskids: CoverageBlock };
  rondas: Round[];
}

// Linha agregada da tabela principal (1 por companheiro único)
interface CompanionRow {
  key: string;
  nome: string;
  fed: string | null;
  clube: string | null;
  pais: string | null;
  dob: string | null;
  escalao: string | null;
  vezes: number;
  ultimaData: string | null;
  primeiraData: string | null;
  circuitos: Set<"FPG" | "USKids" | "Intl">;
  rondas: Array<{
    data: string | null;
    torneioNome: string;
    torneioId: string;
    campo: string | null;
    ronda: number;
    circuito: "FPG" | "USKids" | "Intl";
    jogadorScore: Score;
    companheiroScore: Score;
  }>;
}

// Vista por torneio: 1 cartão por torneio, com o grupo do jogador em cada dia/ronda.
interface TournDayMember {
  nome: string;
  fed: string | null;
  clube: string | null;
  pais: string | null;
  escalao: string | null;
  score: Score;
}
interface TournDay {
  ronda: number;
  data: string | null;
  campo: string | null;
  teeTime: string | null;
  startHole: number | null;
  jogadorScore: Score;
  grupo: TournDayMember[];
}
interface TournView {
  torneioId: string;
  nome: string;
  circuito: "FPG" | "USKids" | "Intl";
  campo: string | null;
  dataMin: string | null;
  dataMax: string | null;
  dias: TournDay[];
}

// Tabs do UI: FPG (portugueses) vs Intl (USKids + Bluegolf/GolfGenius/etc.)
type Tab = "FPG" | "Intl";
type ViewMode = "companheiro" | "torneio";
type SortKey = "nome" | "escalao" | "clube" | "vezes" | "ultima";

// Link externo para tee times num site que não expõe API (Bluegolf/GolfGenius)
interface IntlLink {
  circuito: string;
  torneioId: string;
  nome: string;
  url: string;
  ronda: number | string;
  fonte: string;
  notas?: string;
}
interface IntlLinksFile {
  ultimaAtualizacao?: string;
  links: IntlLink[];
}

// ── Helpers ───────────────────────────────────────────────────────────


function fmtScore(s: Score): string {
  if (!s) return "—";
  const tp = s.toPar != null ? ` (${fmtToPar(s.toPar, "")})` : "";
  return `${s.gross}${tp}`;
}


// ── Resolução de identidade dos companheiros ──────────────────────────
// Os dados de draws trazem por vezes o nome invertido ("Apelido,Nome"), em
// MAIÚSCULAS, ou abreviado ("M.Medeiros" nos torneios de pares) e sem licença.
// Isto rebenta a deduplicação (o pai aparecia 2×) e impede o escalão. Aqui
// resolvemos cada companheiro para uma identidade canónica (fed + nome + dob)
// usando o players.json + federados-inativos-jovens.json carregados em runtime.

interface PlayerLite { fed: string; name: string; dob: string | null; clubNorm?: string }
interface Lookups {
  /** O próprio jogador — nunca é companheiro dele (o pai do Manuel tem o mesmo nome). */
  euFed: string;
  dobByFed: Map<string, string>;          // fed → dob (players + inativos + federados)
  byNorm: Map<string, PlayerLite[]>;      // nome exacto → TODOS os homónimos (um por federado)
  /** A lista de federados já chegou — só então se sabe se um nome é único. */
  homonimosCompletos: boolean;
  byISsmall: Map<string, PlayerLite[]>;   // "inicial|apelido" só players+inativos → resolve o pai
  byISfed: Map<string, PlayerLite[]>;     // "inicial|apelido" nos federados (c/ clube p/ scoping)
}
/** A prova onde o companheiro aparece — o escalão dela ajuda a excluir homónimos. */
interface ProvaCtx { torneioNome: string | null; data: string | null }

// "Apelido,Nome" → "Nome Apelido" (só quando há exactamente uma vírgula)
function flipComma(nome: string): string {
  const parts = nome.split(",");
  if (parts.length === 2 && parts[0].trim() && parts[1].trim()) {
    return `${parts[1].trim()} ${parts[0].trim()}`;
  }
  return nome.trim();
}

// Resolve um companheiro para { fed, nome, dob } canónicos.
function resolveCompanion(c: Companion, lk: Lookups, prova: ProvaCtx): { fed: string | null; nome: string; dob: string | null } {
  const nome = displayName(flipComma(c.nome));
  // 1) já tem licença → manter o nome (já corrigido) e buscar dob da BD
  if (c.fed) {
    return { fed: c.fed, nome, dob: lk.dobByFed.get(c.fed) || null };
  }
  // 2) só pelo nome — regra única de `federadoPorNome` (10/11/2026; antes ficava
  //    o 1.º homónimo das nossas listas, sem olhar aos outros federados): nome
  //    único em toda a federação, ou o clube/escalão da prova apontam para UM só;
  //    senão fica sem federado. Só depois de a lista de federados chegar.
  if (lk.homonimosCompletos) {
    // (o próprio jogador nunca é companheiro dele — o pai do Manuel tem o mesmo nome)
    const exact = federadoPorNome((lk.byNorm.get(norm(nome)) ?? []).filter(p => p.fed !== lk.euFed), {
      clube: c.clube, pais: c.pais, torneioNome: prova.torneioNome, data: prova.data,
    });
    if (exact) return { fed: exact.fed, nome: exact.name, dob: exact.dob };
  }
  // 3) abreviatura "I.Apelido"
  const m = nome.match(/^([A-Za-zÀ-ÿ])\.\s*(.+)$/);
  if (m) {
    const key = `${norm(m[1])}|${norm(m[2].split(/\s+/).pop() || "")}`;
    // 3a) índice pequeno (players+inativos): resolve o pai sem ambiguidade
    const small = (lk.byISsmall.get(key) || []).filter(p => p.fed !== lk.euFed);
    if (small.length === 1) return { fed: small[0].fed, nome: small[0].name, dob: small[0].dob };
    // 3b) federados, com scoping pelo clube do companheiro (desambigua nos torneios de pares)
    const fedC = (lk.byISfed.get(key) || []).filter(p => p.fed !== lk.euFed && clubeCompativel(c.clube, p.clubNorm));
    if (fedC.length === 1) return { fed: fedC[0].fed, nome: fedC[0].name, dob: fedC[0].dob };
  }
  return { fed: null, nome, dob: null };
}

// Escalão manual para jogadores sem licença/dob para resolver automaticamente
// (ex: emigrantes que jogam no verão). Chave = nome normalizado.
const MANUAL_ESCALAO: Record<string, string> = {
  "valentin bonnet": "Sub 12",
};


// Pill de ronda — usa as cores globais do projecto (roundPillClass: 2R cyan, 3R
// vermelho, 4R violeta). Rondas sem cor global (R1) ficam neutras.
// Ronda 0 = practice round (overrides manuais) → "PR".
// Ronda -1 = conhecido sem ronda jogada (entrada "Unknown" dos overrides) → "—".
function RondaPill({ n }: { n: number }) {
  return (
    <span
      className={roundPillClass(n)}
      title={n < 0 ? "Conhecido — nunca jogaram juntos (sem ronda registada)" : undefined}
    >
      {n < 0 ? "—" : n === 0 ? "PR" : `R${n}`}
    </span>
  );
}

/** Ronda jogada em conjunto (0 = practice round conta; -1 = «conhecido», não). */
const rondaJogada = (ronda: number) => ronda >= 0;

// Resultado do jogador (`eu`, primeiro nome) face ao companheiro numa ronda (`cls` = cor do ponto)
function h2hDot(jogador: Score, comp: Score, eu: string): { res: "W" | "D" | "L"; cls: string; title: string } | null {
  if (!jogador || !comp) return null;
  const a = jogador.toPar ?? jogador.gross;
  const b = comp.toPar ?? comp.gross;
  if (a == null || b == null) return null;
  if (a < b) return { res: "W", cls: "u-bg-color-good", title: `${eu} melhor nesta ronda` };
  if (a > b) return { res: "L", cls: "u-bg-color-danger", title: "Companheiro melhor nesta ronda" };
  return { res: "D", cls: "u-bg-text-muted", title: "Empate nesta ronda" };
}

// Registo do jogador face a um companheiro (só rondas com ambos os scores)
function h2hRecord(rondas: CompanionRow["rondas"]): { w: number; d: number; l: number; played: number } {
  let w = 0, d = 0, l = 0;
  for (const r of rondas) {
    const dot = h2hDot(r.jogadorScore, r.companheiroScore, "");
    if (!dot) continue;
    if (dot.res === "W") w++;
    else if (dot.res === "L") l++;
    else d++;
  }
  return { w, d, l, played: w + d + l };
}

// Agregação: percorre as rondas e produz 1 linha por companheiro único.
// `lk` resolve identidade (fed/nome/dob) antes de chavear → o pai deixa de
// aparecer 2× e os nomes invertidos/abreviados são corrigidos.
function aggregateCompanions(rondas: Round[], lk: Lookups): CompanionRow[] {
  const map = new Map<string, CompanionRow>();
  for (const r of rondas) {
    for (const c of r.companheiros) {
      const res = resolveCompanion(c, lk, { torneioNome: r.torneioNome, data: r.data });
      // Chave global do jogador (`playerKey`): o federado manda; só pelo nome, o
      // país separa homónimos de fora.
      const k = res.fed ? playerKey(res.fed, res.nome) : `${playerKey(null, res.nome)}|${c.pais || ""}`;
      let row = map.get(k);
      if (!row) {
        row = {
          key: k,
          nome: res.nome,
          fed: res.fed,
          clube: c.clube,
          pais: c.pais,
          dob: res.dob,
          escalao: null,
          vezes: 0,
          ultimaData: null,
          primeiraData: null,
          circuitos: new Set([r.circuito]),
          rondas: [],
        };
        map.set(k, row);
      }
      // actualizar campos (preferir valores não-null). O clube é o do encontro
      // mais recente (30/11/2026: ficava o da 1.ª ronda lida — o Salvador Ivo de
      // Carvalho aparecia com um clube antigo).
      const maisRecente = !!r.data && (!row.ultimaData || r.data >= row.ultimaData);
      if (c.clube && (!row.clube || maisRecente)) row.clube = c.clube;
      if (!row.pais && c.pais) row.pais = c.pais;
      if (!row.fed && res.fed) row.fed = res.fed;
      if (!row.dob && res.dob) row.dob = res.dob;
      // «Conhecido» (ronda -1) não é uma ronda jogada em conjunto (10/11/2026:
      // contava 1 e quem nunca jogou com o Manuel aparecia com «Rondas: 1»).
      if (rondaJogada(r.ronda)) row.vezes += 1;
      if (r.data) {
        if (!row.ultimaData || r.data > row.ultimaData) row.ultimaData = r.data;
        if (!row.primeiraData || r.data < row.primeiraData) row.primeiraData = r.data;
      }
      // acumular circuitos originais (FPG/USKids/Intl) para mostrar 1 badge por cada
      row.circuitos.add(r.circuito);
      row.rondas.push({
        data: r.data,
        torneioNome: r.torneioNome,
        torneioId: r.torneioId,
        campo: r.campo,
        ronda: r.ronda,
        circuito: r.circuito,
        jogadorScore: r.jogadorScore,
        companheiroScore: c.score,
      });
    }
  }
  // ordenar rondas internas por data desc + calcular escalão à data do último encontro
  for (const row of map.values()) {
    row.rondas.sort((a, b) => {
      const da = a.data || "0000-00-00";
      const db = b.data || "0000-00-00";
      if (da !== db) return db.localeCompare(da);
      return a.ronda - b.ronda;
    });
    row.escalao = escalaoAtDate(row.dob, row.ultimaData) || MANUAL_ESCALAO[norm(row.nome)] || null;
  }
  return [...map.values()];
}

// ── Componentes auxiliares ────────────────────────────────────────────

function CircuitBadge({ circuitos }: { circuitos: Set<Circuito> }) {
  const order: Circuito[] = ["FPG", "USKids", "Intl"];
  return (
    <span className="u-d-inline-flex u-gap-4px u-jc-center u-fwr-nowrap u-ws-nowrap">
      {order.filter(c => circuitos.has(c)).map(c => <CircuitPill key={c} circ={c} />)}
    </span>
  );
}

// ── Página principal ──────────────────────────────────────────────────

// Para cada torneio FPG agregado, devolvemos uma URL canónica
// `/{base}/torneio/{ccode}-{tcode}`. Drive Tour/Challenge e Aquapor vivem na
// DrivePage (drive-data-*): a FPGPage só carrega os drives mensais desde 2026,
// por isso um `/FPG/torneio/` de um drive de 2025 nunca era encontrado e o
// shell abria outro torneio no lugar dele.
const DRIVE_RX = /\b(drive|aquapor)\b/i;
function linkTorneioFPG(torneioId: string, nome?: string | null): string {
  return DRIVE_RX.test(nome || "") ? `/drive/torneio/${torneioId}` : `/FPG/torneio/${torneioId}`;
}

// Lista colapsável e ordenada de torneios — usada para "Com draw", "Sem draw"
// e "Excluídos". Cada item é clicável e abre a página do torneio na FPGPage.
function TorneiosList({
  titulo,
  corCls,
  items,
  emptyText,
  defaultOpen = true,
}: {
  titulo: string;
  /** Classe da cor do ponto (u-bg-*). */
  corCls: string;
  items: TorneioEntry[];
  emptyText: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="u-bd-1px-solid-border-light u-br-radius-lg u-bg-bg-card u-ov-hidden u-bs-shadow-sm">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={"draws-grupo-hdr" + (open ? " open" : "")}
      >
        <span className="u-c-text-3 u-fs-fs-11">
          <ExpandArrow open={open} />
        </span>
        <span className={`cor-dot cor-dot-9 ${corCls}`} />
        <span className="u-tt-uppercase u-ls-0_03em">{titulo}</span>
        <span className="chip ml-auto u-fw-700">
          {items.length}
        </span>
      </button>
      {open && (
        <div className="u-maxh-380px u-oy-auto">
          {items.length === 0 ? (
            <div className="muted p-10-12">
              {emptyText}
            </div>
          ) : (
            <ul className="u-m-0 u-p-4px-0 u-list-style-none">
              {items.map((t) => (
                <li
                  key={t.torneioId}
                  className="u-p-4px-12px u-d-flex u-ai-baseline u-gap-8px u-fs-fs-13 u-bb-1px-solid-border-light"
                >
                  <span
                    className="muted u-w-78px u-fsh-0 u-fvn-tabular-nums"

                  >
                    {fmtDatePt(t.data)}
                  </span>
                  <Link
                    to={linkTorneioFPG(t.torneioId, t.nome)}
                    className="courseLink u-fl-1 u-lh-1_3"
                  >
                    {t.nome || t.torneioId}
                  </Link>
                  {t.rondas > 1 && (
                    <span
                      className="muted u-fsh-0 u-fvn-tabular-nums"

                    >
                      {t.rondas}r
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}


// Info de saída de um dia: hora de tee + buraco de partida (quando ≠ 1)
function teeInfo(d: TournDay): string | null {
  const bits: string[] = [];
  if (d.teeTime) bits.push(`🕐 ${d.teeTime}`);
  if (d.startHole != null && d.startHole !== 1) bits.push(`buraco ${d.startHole}`);
  return bits.length ? bits.join(" · ") : null;
}

// ── Vista por torneio ─────────────────────────────────────────────────
// 1 cartão por torneio; dentro, o grupo do jogador em cada dia/ronda.
function TorneiosView({ torneios, q, nome, primeiro }: { torneios: TournView[]; q: string; nome: string; primeiro: string }) {
  return (
    <div className="u-d-flex u-fd-column u-gap-16px">
      {torneios.map((t) => {
        const isFpg = t.circuito === "FPG" && t.torneioId.includes("-");
        const rangeData = t.dataMin && t.dataMax && t.dataMin !== t.dataMax
          ? `${fmtDatePt(t.dataMin)} – ${fmtDatePt(t.dataMax)}`
          : fmtDatePt(t.dataMax || t.dataMin);
        return (
          <div key={t.torneioId} className="card u-m-0 u-p-14px">
            {/* Cabeçalho do torneio */}
            <div className="u-d-flex u-ai-baseline u-gap-8px u-fwr-wrap u-mb-4px">
              <CircuitBadge circuitos={new Set([t.circuito])} />
              <SectionTitle size="lg" className="u-m-0">
                {isFpg ? (
                  <Link to={linkTorneioFPG(t.torneioId, t.nome)} className="courseLink">{t.nome}</Link>
                ) : t.nome}
              </SectionTitle>
            </div>
            <div className="muted u-fs-fs-12 u-mb-10px u-fvn-tabular-nums">
              {rangeData}
              {t.campo && <span> · {t.campo}</span>}
              <span> · {t.dias.length} {t.dias.length === 1 ? "dia" : "dias"}</span>
            </div>

            {/* Um bloco por dia/ronda com o grupo do jogador */}
            <div className="u-d-flex u-fwr-wrap u-gap-12px">
              {t.dias.map((d, di) => {
                const info = teeInfo(d);
                return (
                  <div
                    key={di}
                    className="u-fl-1-1-260px u-minw-0 u-bg-bg-card u-bd-1px-solid-border-light u-br-radius u-p-8px-10px"
                  >
                    <div className="u-d-flex u-ai-center u-gap-8px u-mb-8px u-fwr-wrap">
                      <RondaPill n={d.ronda} />
                      <span className="muted u-fs-fs-11 u-fvn-tabular-nums">
                        {fmtDatePt(d.data)}
                      </span>
                      {info && (
                        <span className="muted u-fs-fs-11">{info}</span>
                      )}
                    </div>
                    {/* Grupo: o jogador primeiro (destacado), depois os companheiros */}
                    <div className="u-d-flex u-fd-column u-gap-4px">
                      <div className="u-d-flex u-ai-center u-gap-8px">
                        <span className="u-fl-1 u-minw-0 u-fw-700 u-ov-hidden u-tov-ellipsis u-ws-nowrap">
                          {nome}
                        </span>
                        <span className="u-fw-700 u-fvn-tabular-nums u-fsh-0">
                          {fmtScore(d.jogadorScore)}
                        </span>
                      </div>
                      {d.grupo.map((g, gi) => {
                        const dot = h2hDot(d.jogadorScore, g.score, primeiro);
                        return (
                          <div key={gi} className="u-d-flex u-ai-center u-gap-8px">
                            <span className="u-fl-1 u-minw-0 u-ov-hidden u-tov-ellipsis u-ws-nowrap">
                              <FichaLink nome={g.nome} fed={g.fed} />
                              {g.escalao && (
                                <span className="muted u-fs-fs-11 u-ml-6px">{g.escalao}</span>
                              )}
                              {!g.fed && g.pais && FLAG[g.pais] && (
                                <span className="u-ml-4px">{FLAG[g.pais]}</span>
                              )}
                            </span>
                            {dot && (
                              <span title={dot.title} className={`cor-dot ${dot.cls}`} />
                            )}
                            <span className="muted u-fvn-tabular-nums u-fsh-0">
                              {fmtScore(g.score)}
                            </span>
                          </div>
                        );
                      })}
                      {d.grupo.length === 0 && (
                        <span className="muted u-fs-fs-11">
                          {q.trim() ? "Sem companheiros neste dia para a pesquisa." : "Sem companheiros registados neste dia."}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function DrawsPage({ fed, nome }: { fed: string; nome: string }) {
  const primeiro = nome.split(" ")[0] || nome;
  const eManuel = fed === MANUEL_FED;
  const [playersDb, setPlayersDb] = useState<PlayersDb>({});
  const [escFilter, setEscFilter] = useState<Set<string>>(new Set());
  const [anoFilter, setAnoFilter] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("FPG");
  const [viewMode, setViewMode] = useState<ViewMode>("companheiro");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { sortKey, sortDir, toggleSort } = useSort<SortKey>("vezes", "desc", {
    nome: "asc",
    escalao: "asc",
    clube: "asc",
    vezes: "desc",
    ultima: "desc",
  });

  const temDraws = useTemDraws(fed);
  const { data, loading: aLerFicheiro, error: erro } = useJson<PairingsFile>(temDraws ? pairingsUrl(fed) : null);
  const loading = temDraws === null || aLerFicheiro;
  // Links externos (Bluegolf/GolfGenius) — opcional, só do Manuel
  const { data: intlLinksData } = useJson<IntlLinksFile, IntlLink[]>(
    eManuel ? "/data/manuel-pairings-intl-links.json" : null, (j) => j.links ?? []);
  const intlLinks = intlLinksData ?? [];
  // federados inativos juvenis — dob de quem já deixou de ser federado
  const { data: inativos } = useJson<any, PlayerLite[]>("/data/federados-inativos-jovens.json",
    (j) => (j?.players ?? []).map((p: any) => ({
      fed: String(p.federation_code || ""),
      name: p.name || "",
      dob: p.birthdate || null,
    })));
  // federados activos — dob de adultos + resolução de nomes por clube
  // (16MB; a cache do useJson é partilhada com as outras páginas)
  const { data: fedAll } = useJson<any, PlayerLite[]>("/data/federados.json", (j) => {
    const rows: any[] = Array.isArray(j) ? j : (j.players || []);
    return rows.map((p: any) => ({
      fed: String(p.federation_code || ""),
      name: p.name || "",
      dob: p.birthdate || null,
      clubNorm: norm(`${p.club_name || ""} ${p.acronym || ""}`),
    }));
  });

  // players.json (cache partilhada) — escalão dos companheiros FPG
  useEffect(() => {
    let alive = true;
    loadPlayers()
      .then((db) => { if (alive) setPlayersDb(db); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  // Índices de resolução de identidade (nome/fed/dob).
  // Estratégia para não introduzir ambiguidade:
  //  - dobByFed: TODAS as fontes (players + inativos + federados) → escalão p/ adultos
  //  - byNorm (exacto): TODOS os homónimos de players+inativos+federados; quem
  //    escolhe é o `federadoPorNome` (nome único, clube ou escalão da prova)
  //  - byISsmall (inicial+apelido): só players+inativos → resolve o pai sem ruído
  //  - byISfed (inicial+apelido): federados (com clube) → desambigua por clube
  const lookups = useMemo<Lookups>(() => {
    const lk: Lookups = {
      euFed: fed,
      dobByFed: new Map(), byNorm: new Map(), byISsmall: new Map(), byISfed: new Map(),
      homonimosCompletos: fedAll != null,
    };
    const isKey = (nm: string) => {
      const parts = nm.split(" ");
      return parts.length >= 2 ? `${parts[0][0]}|${parts[parts.length - 1]}` : null;
    };
    // Nome exacto → TODOS os homónimos, um por federado (a escolha entre eles é
    // do `federadoPorNome`). A mesma pessoa vem de várias listas: junta-se o que
    // cada uma sabe (nascimento, clube); o nome fica o da 1.ª lista (as nossas).
    const addHomonimo = (nm: string, lite: PlayerLite) => {
      const a = lk.byNorm.get(nm) || [];
      const ja = a.find(x => x.fed === lite.fed);
      if (ja) {
        ja.dob = ja.dob || lite.dob;
        ja.clubNorm = [ja.clubNorm, lite.clubNorm].filter(Boolean).join(" ") || undefined;
      }
      else a.push({ ...lite });
      lk.byNorm.set(nm, a);
    };
    // Fontes pequenas e curadas — únicas no byISsmall
    const addSmall = (fed: string, name: string, dob: string | null, clubNorm?: string) => {
      if (!fed) return;
      if (dob && !lk.dobByFed.has(fed)) lk.dobByFed.set(fed, dob);
      const nm = norm(name);
      if (!nm) return;
      const lite: PlayerLite = { fed, name: displayName(name), dob, clubNorm };
      addHomonimo(nm, lite);
      const k = isKey(nm);
      if (k) { const a = lk.byISsmall.get(k) || []; a.push(lite); lk.byISsmall.set(k, a); }
    };
    for (const [fed, p] of Object.entries(playersDb)) {
      addSmall(fed, p.name || "", p.dob || null, norm(`${clubLong(p)} ${clubShort(p)}`) || undefined);
    }
    for (const p of inativos ?? []) addSmall(p.fed, p.name, p.dob);
    // Federados activos — dob + índice por inicial/apelido (c/ clube) + homónimos
    for (const p of fedAll ?? []) {
      if (!p.fed) continue;
      if (p.dob && !lk.dobByFed.has(p.fed)) lk.dobByFed.set(p.fed, p.dob);
      const nm = norm(p.name);
      if (!nm) continue;
      const lite: PlayerLite = { fed: p.fed, name: displayName(p.name), dob: p.dob, clubNorm: p.clubNorm };
      addHomonimo(nm, lite);
      const k = isKey(nm);
      if (k) { const a = lk.byISfed.get(k) || []; a.push(lite); lk.byISfed.set(k, a); }
    }
    return lk;
  }, [fed, playersDb, inativos, fedAll]);

  // Rondas filtradas pelo tab — Intl junta USKids + Intl (todos os internacionais)
  const rondasFiltradas = useMemo(() => {
    if (!data) return [];
    if (tab === "FPG") return data.rondas.filter(r => r.circuito === "FPG");
    return data.rondas.filter(r => r.circuito === "USKids" || r.circuito === "Intl");
  }, [data, tab]);

  // Agregação por companheiro
  const linhas = useMemo(() => aggregateCompanions(rondasFiltradas, lookups), [rondasFiltradas, lookups]);

  // Anos presentes (para o filtro por ano), do mais recente ao mais antigo
  const anosPresentes = useMemo(() => {
    const s = new Set<string>();
    for (const l of linhas) for (const r of l.rondas) { const y = r.data?.slice(0, 4); if (y) s.add(y); }
    return [...s].sort((a, b) => b.localeCompare(a));
  }, [linhas]);

  // Filtro por escalão + ano + pesquisa de texto (torneio/campo/jogador/clube).
  // Quando o termo casa um TORNEIO/CAMPO (ou há filtro de ano activo), restringe
  // também as rondas mostradas dentro de cada companheiro — não mostra as 7 se só
  // 2 são do "miramar" que se procurou. Se o termo só casa a identidade do
  // jogador (nome/clube/país), mantém todas as rondas dele.
  const linhasFiltradas = useMemo(() => {
    const term = norm(q.trim());
    const anos = anoFilter;
    const out: CompanionRow[] = [];
    for (const r of linhas) {
      if (escFilter.size > 0 && !escFilter.has(r.escalao || "—")) continue;

      const idMatch = !term
        || norm(r.nome).includes(term)
        || norm(r.clube || "").includes(term)
        || norm(r.pais || "").includes(term);
      const termHitsTourn = !!term && r.rondas.some(
        rd => norm(rd.torneioNome).includes(term) || norm(rd.campo || "").includes(term),
      );
      // Inclusão do companheiro: com termo activo, tem de casar identidade OU torneio
      if (term && !idMatch && !termHitsTourn) continue;

      let rondas = r.rondas;
      if (anos.size > 0) rondas = rondas.filter(rd => { const y = rd.data?.slice(0, 4); return !!y && anos.has(y); });
      if (termHitsTourn) rondas = rondas.filter(rd => norm(rd.torneioNome).includes(term) || norm(rd.campo || "").includes(term));
      if (rondas.length === 0) continue;

      if (rondas.length === r.rondas.length) { out.push(r); continue; }
      // Recomputa agregados a partir do subconjunto visível
      const datas = rondas.map(x => x.data).filter(Boolean) as string[];
      out.push({
        ...r,
        rondas,
        vezes: rondas.filter(rd => rondaJogada(rd.ronda)).length,
        ultimaData: datas.length ? datas.reduce((a, b) => (a > b ? a : b)) : null,
        primeiraData: datas.length ? datas.reduce((a, b) => (a < b ? a : b)) : null,
      });
    }
    return out;
  }, [linhas, escFilter, anoFilter, q]);

  // ── Vista por torneio ──────────────────────────────────────────────
  // Re-pivota as mesmas rondas: 1 cartão por torneio, e dentro dele o grupo
  // do jogador em cada dia/ronda (cada Round já traz os companheiros do flight
  // + teeTime + startHole). Respeita o tab, o filtro de ano e a pesquisa.
  const torneiosView = useMemo<TournView[]>(() => {
    const term = norm(q.trim());
    const anos = anoFilter;
    const byT = new Map<string, Round[]>();
    for (const r of rondasFiltradas) {
      if (!rondaJogada(r.ronda)) continue; // "conhecido" sem ronda jogada não é um dia de draw
      if (anos.size > 0) { const y = r.data?.slice(0, 4); if (!(y && anos.has(y))) continue; }
      const a = byT.get(r.torneioId) || [];
      a.push(r);
      byT.set(r.torneioId, a);
    }
    const out: TournView[] = [];
    for (const [tid, rs] of byT) {
      const dias: TournDay[] = rs
        .slice()
        .sort((a, b) => (a.ronda - b.ronda) || (a.data || "").localeCompare(b.data || ""))
        .map(r => ({
          ronda: r.ronda,
          data: r.data,
          campo: r.campo,
          teeTime: r.teeTime,
          startHole: r.startHole,
          jogadorScore: r.jogadorScore,
          grupo: r.companheiros.map(c => {
            const id = resolveCompanion(c, lookups, { torneioNome: r.torneioNome, data: r.data });
            const esc = escalaoAtDate(id.dob, r.data) || MANUAL_ESCALAO[norm(id.nome)] || null;
            return { nome: id.nome, fed: id.fed, clube: c.clube, pais: c.pais, escalao: esc, score: c.score };
          }),
        }));
      const nome = rs[0].torneioNome;
      const datas = rs.map(x => x.data).filter(Boolean) as string[];
      const view: TournView = {
        torneioId: tid,
        nome,
        circuito: rs[0].circuito,
        campo: rs.find(x => x.campo)?.campo || null,
        dataMin: datas.length ? datas.reduce((a, b) => (a < b ? a : b)) : null,
        dataMax: datas.length ? datas.reduce((a, b) => (a > b ? a : b)) : null,
        dias,
      };
      if (term) {
        const hit = norm(nome).includes(term)
          || norm(view.campo || "").includes(term)
          || dias.some(d => d.grupo.some(g => norm(g.nome).includes(term) || norm(g.clube || "").includes(term)));
        if (!hit) continue;
      }
      out.push(view);
    }
    out.sort((a, b) => (b.dataMax || "").localeCompare(a.dataMax || ""));
    return out;
  }, [rondasFiltradas, lookups, anoFilter, q]);

  // Ordenação
  const linhasOrdenadas = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    const cmp = (a: CompanionRow, b: CompanionRow): number => {
      let v = 0;
      switch (sortKey) {
        case "nome":
          v = a.nome.localeCompare(b.nome, "pt");
          break;
        case "escalao": {
          // sem escalão sempre no fim, nas duas direcções
          const vazio = compareNullsLast(a.escalao ? 0 : null, b.escalao ? 0 : null, 1);
          if (vazio) return vazio;
          v = compareEscalao(a.escalao, b.escalao);
          if (v === 0) v = a.nome.localeCompare(b.nome, "pt");
          break;
        }
        case "clube": // sem clube nem país sempre no fim
          return compareTextNullsLast(a.clube || a.pais, b.clube || b.pais, dir);
        case "vezes":
          v = a.vezes - b.vezes;
          break;
        case "ultima":
          return compareTextNullsLast(a.ultimaData, b.ultimaData, dir);
      }
      return v * dir;
    };
    return [...linhasFiltradas].sort(cmp);
  }, [linhasFiltradas, sortKey, sortDir]);

  // Escalões presentes (para os pills de filtro), ordenados
  const escaloesPresentes = useMemo(() => {
    const s = new Set<string>();
    for (const r of linhas) s.add(r.escalao || "—");
    return [...s].sort((a, b) => compareEscalao(a === "—" ? null : a, b === "—" ? null : b));
  }, [linhas]);

  // Ranking por nº de rondas (independente da ordenação da tabela) — medalhas
  // para os 3 companheiros com mais rondas. rankByVezes: key → posição.
  const rankByVezes = useMemo(() => {
    const sorted = [...linhas].sort((a, b) => b.vezes - a.vezes);
    const rank = new Map<string, number>();
    sorted.forEach((r, i) => rank.set(r.key, i + 1));
    return rank;
  }, [linhas]);

  // Toggle expand de uma linha
  const toggleExpand = (k: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  // ── Listas de torneios FPG: COM draw (derivada das rondas), SEM draw
  // (do JSON cobertura), e silenciosamente excluídos (ccode 982 — Drive
  // Challenge Madeira, reatribuído pela FPG a Açores).
  const listasFpgTorneios = useMemo(() => {
    if (!data || !data.cobertura?.fpg) return { com: [], sem: [], skip: [], skipCcodes: [] };
    const cov = data.cobertura.fpg;
    // COM draw — derivar de data.rondas se o JSON ainda não trouxer o detalhe
    let com: TorneioEntry[];
    if (cov.torneiosComDrawDetalhe?.length) {
      com = cov.torneiosComDrawDetalhe;
    } else {
      const map = new Map<string, TorneioEntry>();
      for (const r of data.rondas) {
        if (r.circuito !== "FPG") continue;
        const e = map.get(r.torneioId);
        if (!e) {
          map.set(r.torneioId, {
            torneioId: r.torneioId,
            nome: r.torneioNome,
            data: r.data,
            rondas: 1,
          });
        } else {
          e.rondas += 1;
          if (r.data && (!e.data || r.data > e.data)) e.data = r.data;
        }
      }
      com = [...map.values()].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
    }
    const sem: TorneioEntry[] = cov.torneiosSemDrawDetalhe || [];
    const skip: TorneioEntry[] = cov.torneiosSkippedDetalhe || [];
    const skipCcodes: string[] = cov.skipCcodes || [];
    return { com, sem, skip, skipCcodes };
  }, [data]);

  // Contagens por tab (FPG + Intl, onde Intl junta USKids+Intl).
  // Registos "conhecidos" (ronda -1, sem ronda jogada) não contam como rondas.
  const contagensTab = useMemo(() => {
    if (!data) return { FPG: 0, Intl: 0 };
    let fpg = 0, intl = 0;
    for (const r of data.rondas) {
      if (!rondaJogada(r.ronda)) continue;
      if (r.circuito === "FPG") fpg++;
      else intl++;
    }
    return { FPG: fpg, Intl: intl };
  }, [data]);

  // Cobertura agregada do tab actual (rondas com draw / total jogado)
  const covTab = useMemo<CoverageBlock | null>(() => {
    if (!data || !data.cobertura) return null;
    if (tab === "FPG") return data.cobertura.fpg || null;
    const u = data.cobertura.uskids;
    const i = (data.cobertura as any).intl as CoverageBlock | undefined;
    if (u && i) {
      return {
        rondasJogadas: (u.rondasJogadas || 0) + (i.rondasJogadas || 0),
        rondasComDraw: (u.rondasComDraw || 0) + (i.rondasComDraw || 0),
        torneiosJogados: (u.torneiosJogados || 0) + (i.torneiosJogados || 0),
        torneiosComDraw: (u.torneiosComDraw || 0) + (i.torneiosComDraw || 0),
      };
    }
    return u || null;
  }, [data, tab]);

  const covPct = covTab && covTab.rondasJogadas > 0
    ? Math.round((100 * covTab.rondasComDraw) / covTab.rondasJogadas)
    : null;
  const covColor = covPct == null
    ? "var(--text)"
    : covPct >= 80 ? "var(--color-good)" : covPct >= 50 ? "var(--color-warn)" : "var(--color-danger)";

  return (
    <div className="page-full page-full--wide">
      <Toolbar>
        <ToolbarTitle>🏌️ Draws — {nome}</ToolbarTitle>
        <ToolbarMeta>Companheiros de jogo em torneios</ToolbarMeta>
        {data?.geradoEm && (
          <span className="chip ml-auto">
            actualizado {fmtDatePt(data.geradoEm.slice(0, 10))}
          </span>
        )}
      </Toolbar>

      {/* KPI cards — actualizam com o tab seleccionado */}
      {data && (
        <div className="kpi-row">
          <KpiCard label="Rondas em conjunto" value={contagensTab[tab]} sub={tab === "FPG" ? "FPG" : "internacionais"} />
          <KpiCard label="Companheiros únicos" value={linhasOrdenadas.length} sub="neste circuito" />
          {covTab && (
            <KpiCard label="Cobertura de draws" value={covPct != null ? `${covPct}%` : "—"} color={covColor}
              sub={`${covTab.rondasComDraw}/${covTab.rondasJogadas} rondas`} />
          )}
          {covTab && (
            <KpiCard label="Torneios" value={covTab.torneiosComDraw} sub={`de ${covTab.torneiosJogados} com draw`} />
          )}
        </div>
      )}

      {/* Tabs — só FPG e Internacional (Intl junta USKids + Bluegolf/GolfGenius) */}
      <TabRow className="mb-16" active={tab} onChange={setTab}
        tabs={(["FPG", "Intl"] as Tab[]).map(t => ({ key: t, label: t === "FPG" ? "🇵🇹 FPG" : "🌍 Internacional", count: contagensTab[t] }))} />

      {/* Vista — por companheiro (default) ou por torneio (draws por dia) */}
      <TabRow className="mb-16" active={viewMode} onChange={setViewMode}
        tabs={(["companheiro", "torneio"] as ViewMode[]).map(v => ({ key: v, label: v === "companheiro" ? "👥 Por companheiro" : "🏆 Por torneio" }))} />

      {/* Conteúdo */}
      <div>
        {!loading && !data && (erro
          ? <ErrorState message="Erro ao carregar os pairings" detail={erro} />
          : <EmptyState message={`Ainda não há draws de ${primeiro}.`} />)}

        {loading && (
          <LoadingState size="sm" message="A carregar pairings…" />
        )}

        {data && (viewMode === "companheiro" ? linhasOrdenadas.length === 0 : torneiosView.length === 0) && (
          <EmptyState message={q.trim()
            ? `Nenhum ${viewMode === "companheiro" ? "companheiro" : "torneio"} encontrado para "${q.trim()}".`
            : "Sem dados para este circuito."} />
        )}

        {/* Aviso de rondas sem draw scrapado (só FPG) */}
        {data && tab === "FPG" && covTab && (covTab.rondasJogadas - covTab.rondasComDraw) > 0 && (
          <div className="notice notice-warn">
            ⚠ {covTab.rondasJogadas - covTab.rondasComDraw} rondas em{" "}
            {covTab.torneiosJogados - covTab.torneiosComDraw} torneios sem draw scrapado
            (maioritariamente clubes regionais fora do scope de <code>fpg-admissions-draws</code>).
          </div>
        )}

        {/* Aviso no Internacional — SÓ quando há torneios DO JOGADOR sem draw.
            A cobertura USKids é calculada em pairings-build.js apenas sobre
            torneios que ele jogou (provas de rivais que ele não jogou ficam
            fora do denominador), por isso normalmente esta lista está vazia. */}
        {data && tab === "Intl" && (data.cobertura?.uskids?.torneiosSemDrawDetalhe?.length ?? 0) > 0 && (
          <div className="notice notice-warn">
            ⚠ Torneios USKids de {primeiro} sem draw capturado:{" "}
            {data.cobertura!.uskids.torneiosSemDrawDetalhe!
              .map(t => `${t.nome}${t.data ? ` (${fmtDatePt(t.data)})` : ""}`)
              .join(", ")}
            . Os tee times USKids são efémeros — só se capturam durante a prova.
          </div>
        )}

        {/* Pesquisa — por torneio, campo, jogador ou clube */}
        {data && linhas.length > 0 && (
          <div className="u-d-flex u-ai-center u-gap-8px u-mb-12px u-fwr-wrap">
            <SearchInput
              size="full" className="u-maxw-340px"
              value={q}
              onChange={setQ}
              placeholder="Pesquisar por torneio, campo, jogador ou clube…"
              ariaLabel="Pesquisar companheiros por torneio, campo, jogador ou clube"

            />
            {q.trim() && (
              <>
                <span className="muted fs-12 u-fvn-tabular-nums">
                  {viewMode === "companheiro"
                    ? `${linhasOrdenadas.length} ${linhasOrdenadas.length === 1 ? "companheiro" : "companheiros"}`
                    : `${torneiosView.length} ${torneiosView.length === 1 ? "torneio" : "torneios"}`}
                </span>
                <button type="button" className="btn-link muted u-fs-fs-11" onClick={() => setQ("")}>
                  limpar
                </button>
              </>
            )}
          </div>
        )}

        {/* Filtro por ano */}
        {data && linhas.length > 0 && anosPresentes.length > 1 && (
          <FilterPillRow label="Ano:" items={anosPresentes.map(y => ({ key: y, label: y }))}
            active={anoFilter} onChange={k => setAnoFilter(new Set(k))} />
        )}

        {/* Filtro por escalão — só na vista por companheiro */}
        {data && viewMode === "companheiro" && linhas.length > 0 && escaloesPresentes.length > 1 && (
          <FilterPillRow label="Escalão:" items={escaloesPresentes.map(e => ({ key: e, label: e === "—" ? "sem escalão" : e }))}
            active={escFilter} onChange={k => setEscFilter(new Set(k))} />
        )}

        {data && viewMode === "torneio" && torneiosView.length > 0 && (
          <TorneiosView torneios={torneiosView} q={q} nome={nome} primeiro={primeiro} />
        )}

        {data && viewMode === "companheiro" && linhasOrdenadas.length > 0 && (
          <div className={tab === "FPG" ? "u-d-flex u-gap-16px u-ai-flex-start u-fwr-wrap" : undefined}>
          <div
            className="card u-m-0 u-p-0 u-ox-auto u-fl-0-1-auto u-minw-0"

          >
            <table className="dtable u-minw-720px">
              <thead>
                <tr>
                  <th className="u-w-28px"></th>
                  <SortableHdr k="nome" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>
                    Companheiro
                  </SortableHdr>
                  <SortableHdr k="escalao" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className="u-w-78px">
                    Escalão
                  </SortableHdr>
                  <SortableHdr k="clube" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>
                    {tab === "FPG" ? "Clube" : "País"}
                  </SortableHdr>
                  <SortableHdr k="vezes" className="r" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>
                    Rondas
                  </SortableHdr>
                  <SortableHdr k="ultima" sortKey={sortKey} sortDir={sortDir} onSort={toggleSort}>
                    Último encontro
                  </SortableHdr>
                  <th className="u-w-140px u-minw-140px u-ta-center">Circ.</th>
                </tr>
              </thead>
              <tbody>
                {linhasOrdenadas.map((row) => {
                  // Ao pesquisar (ou filtrar por ano), auto-expande os resultados
                  // para se ver logo a(s) ronda(s) partilhada(s) sem clicar em cada um.
                  const open = q.trim() !== "" || anoFilter.size > 0 || expanded.has(row.key);
                  const rank = rankByVezes.get(row.key) || 0;
                  const medal = medalOf(rank);
                  return (
                    <Fragment key={row.key}>
                      <tr
                        className={"roundRow u-cur-pointer" + (open ? " u-bg-bg-detail" : "")}
                        onClick={() => toggleExpand(row.key)}
                      >
                        <td className="u-ta-center u-c-text-3">
                          <ExpandArrow open={open} />
                        </td>
                        <td>
                          <FichaLink nome={row.nome} fed={row.fed} className="tourn-pname tourn-pname-link" />
                        </td>
                        <td>
                          {row.escalao ? <EscPill esc={row.escalao} /> : MUTED}
                        </td>
                        <td className="u-c-text-2">
                          {tab === "FPG"
                            ? (row.clube || "—")
                            : (row.pais ? `${FLAG[row.pais] || ""} ${row.pais}` : "—")}
                        </td>
                        <td className="r u-fw-800 u-fvn-tabular-nums u-ws-nowrap">
                          {medal ? <span className="u-mr-3px">{medal}</span> : null}{row.vezes}
                        </td>
                        <td>{fmtDatePt(row.ultimaData)}</td>
                        <td className="u-ta-center u-ws-nowrap">
                          <CircuitBadge circuitos={row.circuitos} />
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={7} className="u-bg-bg-detail u-p-10px-14px-14px">
                            <div className="u-d-flex u-ai-center u-gap-10px u-fwr-wrap u-mb-8px">
                              <span className="h-xs u-m-0">
                                Frente a frente — {primeiro} vs {row.nome.split(" ")[0]} ({row.vezes} {row.vezes === 1 ? "ronda" : "rondas"})
                              </span>
                              <span className="legend-row u-m-0 u-ml-auto">
                                <span className="legend-item"><span className="legend-dot u-bg-color-good u-br-50pc" /> {primeiro} melhor</span>
                                <span className="legend-item"><span className="legend-dot u-bg-text-muted u-br-50pc" /> empate</span>
                                <span className="legend-item"><span className="legend-dot u-bg-color-danger u-br-50pc" /> companheiro melhor</span>
                              </span>
                            </div>
                            {(() => {
                              const rec = h2hRecord(row.rondas);
                              if (rec.played === 0) return null;
                              const seg = (n: number, cls: string, label: string) =>
                                n > 0 ? <Fill as="span" pct={n / rec.played * 100} title={`${n} ${label}`} className={cls} /> : null;
                              return (
                                <div className="u-d-flex u-ai-center u-gap-10px u-fwr-wrap u-mb-10px">
                                  <span className="u-d-flex u-h-8px u-w-160px u-br-radius-sm u-ov-hidden u-bg-bg-hover">
                                    {seg(rec.w, "u-bg-color-good", `vitórias de ${primeiro}`)}
                                    {seg(rec.d, "u-bg-text-muted", "empates")}
                                    {seg(rec.l, "u-bg-color-danger", "vitórias do companheiro")}
                                  </span>
                                  <span className="u-fs-fs-12 u-fw-700 u-fvn-tabular-nums">
                                    <span className="u-c-color-good">{rec.w}V</span>
                                    <span className="muted u-fw-400"> · </span>
                                    <span className="u-c-text-2">{rec.d}E</span>
                                    <span className="muted u-fw-400"> · </span>
                                    <span className="u-c-color-danger">{rec.l}D</span>
                                  </span>
                                  <span className="muted u-fs-fs-11">
                                    {rec.w > rec.l ? `${primeiro} leva vantagem` :rec.l > rec.w ? `${row.nome.split(" ")[0]} leva vantagem` : "equilibrado"}
                                    {" "}({rec.played} {rec.played === 1 ? "ronda comparável" : "rondas comparáveis"})
                                  </span>
                                </div>
                              );
                            })()}
                            <div className="u-d-flex u-fd-column u-gap-6px">
                              {row.rondas.map((r, i) => {
                                const dot = h2hDot(r.jogadorScore, r.companheiroScore, primeiro);
                                // Só o score do jogador leva cor (verde ganhou / vermelho
                                // perdeu); o do companheiro fica neutro — a cor aparece
                                // sempre na mesma posição, leitura consistente
                                const jogadorCls = dot?.res === "W" ? "u-c-color-good"
                                  : dot?.res === "L" ? "u-c-color-danger"
                                  : "u-c-text";
                                return (
                                  <div
                                    key={i}
                                    className="u-d-flex u-ai-center u-gap-10px u-fwr-wrap u-p-8px-10px u-bg-bg-card u-bd-1px-solid-border-light u-br-radius"
                                  >
                                    <span className="muted u-w-74px u-fsh-0 u-fvn-tabular-nums">
                                      {fmtDatePt(r.data)}
                                    </span>
                                    <span className="u-fsh-0">
                                      <RondaPill n={r.ronda} />
                                    </span>
                                    <span className="u-fl-1-1-160px u-minw-0 u-ov-hidden u-tov-ellipsis u-ws-nowrap">
                                      {r.circuito === "FPG" && r.torneioId.includes("-") ? (
                                        <Link to={linkTorneioFPG(r.torneioId, r.torneioNome)} className="courseLink">{r.torneioNome}</Link>
                                      ) : (
                                        r.torneioNome
                                      )}
                                      {r.campo && (
                                        <span className="muted u-fs-fs-11 u-ml-6px">· {r.campo}</span>
                                      )}
                                    </span>
                                    <span className="u-d-inline-flex u-ai-center u-gap-8px u-fsh-0 u-fvn-tabular-nums">
                                      {dot && (
                                        <span title={dot.title} className={`cor-dot ${dot.cls}`} />
                                      )}
                                      <span className={`u-fw-700 u-minw-60px u-ta-right ${jogadorCls}`}>
                                        {fmtScore(r.jogadorScore)}
                                      </span>
                                      <span className="muted u-fs-fs-11">vs</span>
                                      <span className="u-c-text u-fw-700 u-minw-60px">
                                        {fmtScore(r.companheiroScore)}
                                      </span>
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="u-bt-2px-solid-border u-fw-700 u-bg-bg-header">
                  <td></td>
                  <td>TOTAL</td>
                  <td></td>
                  <td className="muted u-fw-400">
                    {linhasOrdenadas.length} {linhasOrdenadas.length === 1 ? "jogador" : "jogadores"} únicos
                  </td>
                  <td className="r">
                    {somaDe(linhasOrdenadas, r => r.vezes)}
                  </td>
                  <td colSpan={2} className="muted u-fw-400">
                    {(() => {
                      // O mesmo número do KPI «Rondas em conjunto» (sem os «conhecidos»).
                      const nrondas = contagensTab[tab];
                      return `${nrondas} ${nrondas === 1 ? "ronda" : "rondas"} com draw`;
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Painel lateral — listas de torneios FPG (Com/Sem/Excluídos) */}
          {tab === "FPG" && (
            <aside className="u-d-flex u-fd-column u-gap-12px u-fl-1-1-280px u-minw-280px u-maxw-380px">
              <div className="muted u-lh-1_4">
                Detalhe dos torneios FPG de {primeiro} — clica num para abrir a página do torneio.
              </div>
              <TorneiosList
                titulo="Com draw scrapado"
                corCls="u-bg-color-good"
                items={listasFpgTorneios.com}
                emptyText="Nenhum torneio com draw."
                defaultOpen={false}
              />
              <TorneiosList
                titulo="Sem draw — passíveis de scrapar"
                corCls="u-bg-color-warn"
                items={listasFpgTorneios.sem}
                emptyText="Todos os torneios têm draw."
                defaultOpen={true}
              />
              {listasFpgTorneios.skip.length > 0 && (
                <TorneiosList
                  titulo={`Excluídos (ccode ${(listasFpgTorneios.skipCcodes || []).join(", ") || "?"})`}
                  corCls="u-bg-text-muted"
                  items={listasFpgTorneios.skip}
                  emptyText="Nada excluído."
                  defaultOpen={false}
                />
              )}
              {listasFpgTorneios.skip.length === 0 && listasFpgTorneios.skipCcodes.length > 0 && (
                <div className="notice notice-info u-m-0 u-border-style-dashed">
                  ⓘ {listasFpgTorneios.skipCcodes.length === 1 ? "Ccode" : "Ccodes"}{" "}
                  <code>{listasFpgTorneios.skipCcodes.join(", ")}</code>{" "}
                  são silenciosamente excluídos do scrape (Drive Challenge Madeira — a FPG reatribuiu o ccode a Açores). Re-correr <code>scripts/pairings-build.js</code> para listar.
                </div>
              )}
            </aside>
          )}
          </div>
        )}

        {/* Fontes internacionais (USKids signupanytime + Bluegolf/GolfGenius) —
            depois da tabela e colapsadas: só interessam para confirmar tee times. */}
        {data && tab === "Intl" && (() => {
          const uskTorneios = new Map<string, { nome: string; data: string | null; rondas: number; t: string }>();
          for (const r of data.rondas) {
            if (r.circuito !== "USKids") continue;
            const t = r.torneioId.replace(/^usk-/, "");
            const e = uskTorneios.get(r.torneioId);
            if (!e) uskTorneios.set(r.torneioId, { nome: r.torneioNome, data: r.data, rondas: 1, t });
            else {
              e.rondas += 1;
              if (r.data && (!e.data || r.data < e.data)) e.data = r.data;
            }
          }
          const lista = [...uskTorneios.values()].sort((a, b) => (b.data || "").localeCompare(a.data || ""));
          if (lista.length === 0 && intlLinks.length === 0) return null;
          return (
            <details className="details-block u-mt-16px">
              <summary>Fontes & tee times internacionais (USKids · Bluegolf · GolfGenius)</summary>
              <div className="u-d-flex u-fd-column u-gap-14px">
                {lista.length > 0 && (
                  <div>
                    <div className="h-xs u-mb-6px">
                      🇺🇸 Torneios USKids de {primeiro} (pairings via signupanytime)
                    </div>
                    <ul className="u-m-0 u-pl-18px">
                      {lista.map((tn, i) => (
                        <li key={i} className="u-mb-2px">
                          {/* 10/11/2026: faltava o /plugins/links no caminho e o El Prat saía com o ax internacional. */}
                          <ExtLink href={signupanytimeUrl(tn.t)} className="courseLink">
                            {tn.nome}
                          </ExtLink>
                          <span className="muted">
                            {" "}— signupanytime · {tn.rondas} {tn.rondas === 1 ? "ronda" : "rondas"}{tn.data ? ` · ${fmtDatePt(tn.data)}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {intlLinks.length > 0 && (
                  <div>
                    <div className="h-xs u-mb-6px">
                      🔗 Tee times noutros sites externos (Bluegolf / GolfGenius)
                    </div>
                    <ul className="u-m-0 u-pl-18px">
                      {intlLinks.map((lnk, i) => (
                        <li key={i} className="u-mb-2px">
                          <ExtLink href={lnk.url} className="courseLink">
                            {lnk.nome}
                          </ExtLink>
                          <span className="muted">
                            {" "}— {lnk.fonte}{lnk.ronda !== "all" ? ` R${lnk.ronda}` : ""}{lnk.notas ? ` · ${lnk.notas}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          );
        })()}
      </div>
    </div>
  );
}
