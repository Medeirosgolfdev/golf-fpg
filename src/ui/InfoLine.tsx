/**
 * src/ui/InfoLine.tsx — linha de informação por cima das tabelas de torneio
 * (Resumo — AccumulatedLB — e volta — ScorecardLB). 22/10/2026, pedido da
 * Mariana: «para o texto não ficar todo corrido e se perceber logo que são
 * várias informações».
 *
 *   <InfoGroup> agrupa o que é do mesmo assunto (campo, formato, média, rating),
 *     com «·» leve entre itens e um traço vertical entre grupos;
 *   <InfoItem v l> o NÚMERO a carregado e o rótulo em tom suave
 *     («123 classif.», «Par 144», «Média 184,0 (+40,0)»);
 *   <TeeDistances> a distância por tee, com o quadradinho da cor do tee.
 */
import React, { useContext } from "react";
import TeeSwatch from "./TeeSwatch";
import { CampoDaProvaCtx, ratingsDaProva } from "./campoDaProva";

export function InfoItem({ v, l, pre, title, muted }: {
  /** Valor (a carregado). */
  v?: React.ReactNode;
  /** Rótulo depois do valor («classif.», «m»). */
  l?: React.ReactNode;
  /** Rótulo antes do valor («Par», «Média», «CR»). */
  pre?: React.ReactNode;
  title?: string;
  muted?: boolean;
}) {
  return (
    <span className={`info-it${muted ? " info-it-muted" : ""}`} title={title}>
      {pre != null && <span className="info-l">{pre}</span>}
      {v != null && <b className="info-v">{v}</b>}
      {l != null && <span className="info-l">{l}</span>}
    </span>
  );
}

/** Grupo de itens com «·» entre eles; grupos vazios não aparecem. */
export function InfoGroup({ children }: { children: React.ReactNode }) {
  const items = React.Children.toArray(children).filter(Boolean);
  if (!items.length) return null;
  return (
    <span className="info-grp">
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <span className="info-sep">·</span>}
          {it}
        </React.Fragment>
      ))}
    </span>
  );
}


/** Distância jogada: um tee → «5.257 m»; vários → por tee, com a cor. */
export function TeeDistances({ list }: { list: { tee: string; meters: number }[] }) {
  if (!list.length) return null;
  if (list.length === 1) return <InfoItem v={list[0].meters.toLocaleString("pt")} l="m" title={list[0].tee} />;
  return (
    <span className="info-it u-gap-8px">
      {list.map(({ tee, meters }) => (
        <span key={tee} title={tee} className="info-it u-gap-3px">
          <TeeSwatch tee={tee} /><b className="info-v">{meters.toLocaleString("pt")}</b><span className="info-l">m</span>
        </span>
      ))}
    </span>
  );
}

/** CR/Slope por fonte (FFG: o do organizador no RMS9 e o deduzido do handicap
 *  de jogo dos jogadores), para se ver de onde vem o rating usado no SD. */
export function RatingFontes({ list }: { list?: { fonte: string; cr: string; slope: string; title?: string }[] }) {
  if (!list?.length) return null;
  return (
    <InfoGroup>
      {list.map((f) => <InfoItem key={f.fonte} pre={f.fonte} v={f.slope ? `${f.cr} / ${f.slope}` : f.cr} title={f.title} />)}
    </InfoGroup>
  );
}

/** Par, CR e Slope do campo da prova aberta (CampoDaProvaCtx), na linha de resumo das
 *  Inscrições e do Draw — as voltas já os têm no cabeçalho (20/12/2026, Mariana: «onde
 *  estão o CR e o Slope do campo?»). Um tee → «Par 72 · CR 67.5 · Slope 118»; vários →
 *  por tee, com a cor. Não publicados → «(estimados)», com a origem no title. */
export function RatingDoCampo({ tees, sep }: { tees: { teeName?: string | null; sexo?: string | null }[]; sep?: boolean }) {
  const lista = ratingsDaProva(useContext(CampoDaProvaCtx), tees);
  if (!lista.length) return null;
  const est = lista.find((r) => r.estimado)?.estimado;
  const estL = est ? "(estimados)" : undefined;
  const estT = est ? `Estimados — ${est}` : undefined;
  return (
    <>
      {sep && <span className="info-sep">·</span>}
      {lista.length === 1 ? (
        <InfoGroup>
          {lista[0].par != null && <InfoItem pre="Par" v={lista[0].par} />}
          <InfoItem pre="CR" v={lista[0].cr.toFixed(1)} />
          <InfoItem pre="Slope" v={lista[0].slope} l={estL} title={estT} />
        </InfoGroup>
      ) : (
        <InfoGroup>
          {lista.map((r) => (
            <span key={`${r.tee}|${r.cr}|${r.slope}`} className="info-it u-gap-3px" title={r.tee ?? undefined}>
              {r.tee && <TeeSwatch tee={r.tee} />}<span className="info-l">CR</span><b className="info-v">{r.cr.toFixed(1)}</b>
              <span className="info-l">Slope</span><b className="info-v">{r.slope}</b>
            </span>
          ))}
          {estL && <InfoItem l={estL} title={estT} />}
        </InfoGroup>
      )}
    </>
  );
}
