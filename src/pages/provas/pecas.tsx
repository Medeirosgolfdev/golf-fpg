/**
 * Peças pequenas da página /provas: pílulas (circuito, nível, WAGR, voltas, marca com
 * metros), a tabela ordenável genérica e o quadro do Ranking Nacional.
 */
import type { ReactNode } from "react";
import { useSort } from "../../hooks/useSort";
import SortableHdr from "../../ui/SortableHdr";
import TeePill from "../../ui/TeePill";
import { HoleBadge } from "../../ui/tableCells";
import ExtLink from "../../ui/ExternalLink";
import { EscPill } from "../../ui/PillBadge";
import {
  ESC_NOME, ordenar, wagrPill,
  type EscId, type Marca, type Prova, type RankingNacional,
} from "../../data/provas/provasModel";

const CIRC_CONHECIDOS = new Set(["dt", "dc", "cpg", "rn", "nac", "pja", "gjg", "pjt", "intl", "f-eu14", "f-u16", "f-usk", "f-usa", "f-pt", "egr"]);
/** Nome do circuito na cor dele (.pv-circ-dt…). */
export function CircNome({ circ, nome }: { circ: string; nome: string }) {
  return <span className={"pv-circ pv-circ-" + (CIRC_CONHECIDOS.has(circ) ? circ : "x")}>{nome}</span>;
}
export function CircChip({ circ, children }: { circ: string; children: ReactNode }) {
  return <span className={"pv-chip pv-circ-" + (CIRC_CONHECIDOS.has(circ) ? circ : "x")}>{children}</span>;
}
/** Nível no Ranking Nacional BPI (A, B ou C), quando a prova conta para ele. */
export function NivelRN({ p }: { p: Prova }) {
  if (!p.nivel) return null;
  return (
    <span className="pv-nivel" title={"Nível " + p.nivel + " do Ranking Nacional BPI 2027" + (p.nivelNota ? ". " + p.nivelNota : "")}>
      {p.circ === "rn" ? "" : "Ranking Nacional · "}Nível {p.nivel}
    </span>
  );
}
/** Pílula WAGR cheia (âmbar), «WAGR», «WAGR 15–23», «WAGR 2026». */
export function WagrProva({ p }: { p: Prova }) {
  const w = wagrPill(p);
  return w ? <span className="p p-sm p-tourn pv-wagr" title={w.dica}>🌍 {w.txt}</span> : null;
}
export function VoltasPill({ n }: { n: number | null | undefined }) {
  return n != null && n >= 2 && n <= 4 ? <span className={"p p-sm p-tourn p-round p-round-" + n}>{n}R</span> : null;
}
export const EscP = ({ e }: { e: EscId }) => <EscPill esc={ESC_NOME[e]} />;
/** Pílula da marca (cor real do campo quando a fonte a dá). */
export const MarcaP = ({ nome, cor }: { nome: string; cor?: string | null }) => <TeePill name={nome} hex={cor || undefined} />;
/** «9» das marcas de 9 buracos (Drive Challenge), com os buracos no rollover. */
export function NoveP({ mk }: { mk: Marca | null | undefined }) {
  if (!mk || mk.buracos !== 9) return null;
  return <span title={mk.noves ? "9 buracos: do " + mk.noves.replace("-", " ao ") : "9 buracos (quais, por anunciar)"}> <HoleBadge hc={9} /></span>;
}
export const Lnk = ({ url, children }: { url: string | null | undefined; children: ReactNode }) =>
  url ? <ExtLink href={url}>{children} ↗</ExtLink> : null;
/** Links separados por «·». */
export function Links({ items }: { items: ReactNode[] }) {
  const xs = items.filter(Boolean);
  return <div className="pv-links">{xs.map((x, i) => <span key={i}>{i > 0 && <span className="pv-sep">· </span>}{x}</span>)}</div>;
}

/* ---------- tabela ordenável ---------- */
export interface Col<T> {
  k: string; h: ReactNode; r?: boolean; title?: string;
  /** Valor a ordenar (por omissão a propriedade `k`). Sem ordenação: `ordena: false`. */
  ordena?: false; cell: (row: T) => ReactNode; td?: (row: T) => string | undefined;
}
/** Tabela `.dtable` com cabeçalhos ordenáveis (vazios sempre no fim). */
export function TabelaOrd<T extends object>({ rows, cols, def, dir = "asc", rowClass, extra }: {
  rows: T[]; cols: Col<T>[]; def: string; dir?: "asc" | "desc"; rowClass?: (r: T) => string | undefined; /** Classes a mais na `.dtable` (dt-compact, pv-freq). */ extra?: string;
}) {
  const { sortKey, sortDir, toggleSort } = useSort<string>(def, dir);
  const ord = ordenar(rows, sortKey, sortDir);
  return (
    <div className="u-ox-auto">
      <table className={"dtable" + (extra ? " " + extra : "")}>
        <thead><tr>{cols.map((c) => c.ordena === false
          ? <th key={c.k} className={c.r ? "r" : undefined} title={c.title}>{c.h}</th>
          : <SortableHdr key={c.k} k={c.k} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} className={c.r ? "r" : undefined} title={c.title}>{c.h}</SortableHdr>)}
        </tr></thead>
        <tbody>{ord.map((r, i) => (
          <tr key={i} className={rowClass?.(r)}>{cols.map((c) => <td key={c.k} className={[c.r ? "r" : "", c.td?.(r) || ""].filter(Boolean).join(" ") || undefined}>{c.cell(r)}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** Quadro com todas as provas do Ranking Nacional, por nível, como no regulamento. */
export function QuadroRN({ rn }: { rn: RankingNacional | null }) {
  if (!rn || !rn.niveis) return null;
  return (
    <div className="pv-rn">
      <div className="pv-rn-tit"><b>{rn.titulo}</b> — todas as provas que contam, por nível{" "}
        {rn.regulamento && <>(<Lnk url={rn.regulamento.url}>regulamento publicado a {rn.publicado}</Lnk>)</>}</div>
      <table className="dtable dt-compact">
        <thead><tr><th>Nível</th><th>Pontos (1.º · 2.º · 3.º)</th><th>Provas</th></tr></thead>
        <tbody>{rn.niveis.map((n) => <tr key={n.nivel}><td>{n.nivel}</td><td>{n.pontos}</td><td className="pv-quebra">{n.provas.join(" · ")}</td></tr>)}</tbody>
      </table>
      {rn.internacionais && <p>{rn.internacionais}</p>}
      {rn.mudancas && <p>{rn.mudancas}</p>}
    </div>
  );
}
