/**
 * O que a pesquisa dos internacionais (docs/torneios-intl-2027) diz de uma prova da /provas:
 * o resumo no cartão (escalão do Manuel e distância de referência) e, na análise, as datas
 * como a fonte as dá, quem pode jogar, as notas, o WAGR, as distâncias, o histórico e os
 * portugueses que lá jogaram.
 */
import SectionTitle from "../../ui/SectionTitle";
import ExtLink from "../../ui/ExternalLink";
import { fmtSD, fmtToPar } from "../../utils/format";
import { sdDoPar, textoWagrFora, type DistanciaFora, type Fora, type HistoricoFora, type PortuguesFora } from "../../data/provas/provasModel";
import { TabelaOrd } from "./pecas";

/** No cartão fechado: o escalão do Manuel em 2027 e a distância de referência. */
export function ForaResumo({ f }: { f: Fora }) {
  return (
    <span className="pv-fora-resumo">
      <span className="pv-rotulo">Manuel em 2027</span><span className="pv-fora-esc">{f.esc}</span>
      {f.ref && <span className="pv-sd" title={"Edição de " + f.ref.ano + " · " + f.ref.escalao + (f.ref.doEscalao ? "" : " (quadro geral: sem o escalão dele)")}>
        {f.ref.metros} m{f.ref.par ? " · par " + f.ref.par : ""} ({f.ref.ano}{f.ref.doEscalao ? "" : ", geral"})</span>}
    </span>
  );
}

export function ForaAnalise({ f, comDatas }: { f: Fora; comDatas: boolean }) {
  const pts = f.portugueses.filter((x): x is PortuguesFora => typeof x !== "string");
  const ptsTxt = f.portugueses.filter((x): x is string => typeof x === "string");
  const dRef = f.ref ? f.distancias.find((d) => d.ano === f.ref!.ano && d.metros === f.ref!.metros && d.escalao === f.ref!.escalao) : null;
  const sdRef = f.ref ? sdDoPar(f.ref.par, dRef?.cr, dRef?.slope) : null;
  return (
    <>
      <SectionTitle size="sm" as="h4" icon="🌍" sub={f.pais}>Da pesquisa dos internacionais</SectionTitle>
      <dl className="pv-info">
        <dt>Prova</dt><dd>{f.nomeCompleto}</dd>
        {comDatas && f.datasTexto && <><dt>Datas</dt><dd>{f.datasTexto}</dd></>}
        <dt>Campo</dt><dd>{f.campoTexto}</dd>
        <dt>Manuel em 2027</dt><dd>{f.esc}{f.escNota && <span className="muted"> — {f.escNota}</span>}</dd>
        {f.ref && <><dt>Distância de referência</dt><dd>{f.ref.metros} m{f.ref.par ? ", par " + f.ref.par : ""} — {f.ref.escalao}, {f.ref.ano}{!f.ref.doEscalao && <span className="muted"> (quadro geral: não há o escalão dele)</span>}
          {sdRef != null && <span className="muted" title="SD de quem faz o par nesse tee (rating de homens)"> · SD do par {fmtSD(sdRef)}</span>}</dd></>}
        {f.wagr && <><dt>WAGR</dt><dd><ExtLink href={"https://www.wagr.com/events/x-" + f.wagr.id}>{textoWagrFora(f.wagr)} ↗</ExtLink> <span className="muted">· {f.wagr.jogadores} jogadores do ranking</span></dd></>}
        {f.notas && <><dt>Notas</dt><dd>{f.notas}</dd></>}
      </dl>
      {f.distancias.length > 0 && <>
        <SectionTitle size="sm" as="h4" icon="📏" sub="as edições anteriores, por escalão">Distâncias</SectionTitle>
        <TabelaOrd<DistanciaFora> rows={f.distancias} def="ano" dir="desc" cols={[
          { k: "ano", h: "Ano", r: true, cell: (d) => d.ano },
          { k: "escalao", h: "Escalão", cell: (d) => d.escalao },
          { k: "tee", h: "Tee", cell: (d) => d.tee || "" },
          { k: "metros", h: "Metros", r: true, cell: (d) => (d.metros ? <b>{d.metros}</b> : "") },
          { k: "par", h: "Par", r: true, cell: (d) => d.par ?? "" },
          { k: "cr", h: "CR", r: true, cell: (d) => d.cr ?? "" },
          { k: "slope", h: "Slope", r: true, cell: (d) => d.slope ?? "" },
          { k: "sdPar", h: "SD do par", r: true, title: "SD de quem faz o par (só com CR e Slope)", ordena: false, cell: (d) => { const x = sdDoPar(d.par, d.cr, d.slope); return x == null ? "" : fmtSD(x); } },
          { k: "campo", h: "Campo", cell: (d) => d.campo },
          { k: "fonte", h: "Fonte", ordena: false, td: () => "pv-quebra muted", cell: (d) => d.fonte },
        ]} />
      </>}
      {f.historico.length > 0 && <>
        <SectionTitle size="sm" as="h4" icon="🏆" sub="quem ganhou">Histórico</SectionTitle>
        <TabelaOrd<HistoricoFora> rows={f.historico} def="ano" dir="desc" cols={[
          { k: "ano", h: "Ano", r: true, cell: (h) => h.ano },
          { k: "escalao", h: "Escalão", cell: (h) => h.escalao },
          { k: "vencedor", h: "Vencedor", cell: (h) => h.vencedor },
          { k: "pais", h: "País", cell: (h) => h.pais },
          { k: "score", h: "Score", r: true, cell: (h) => <b>{h.score ?? ""}</b> },
          { k: "toPar", h: "±Par", r: true, cell: (h) => (typeof h.toPar === "number" ? fmtToPar(h.toPar, "") : "") },
          { k: "voltas", h: "Voltas", cell: (h) => h.voltas || "" },
          { k: "corte", h: "Corte", cell: (h) => h.corte ?? "" },
          { k: "campo", h: "Campo", cell: (h) => h.campo },
          { k: "notas", h: "Notas", ordena: false, td: () => "pv-quebra muted", cell: (h) => h.notas || "" },
        ]} />
      </>}
      {(pts.length > 0 || ptsTxt.length > 0) && <>
        <SectionTitle size="sm" as="h4" icon="🇵🇹" sub="os portugueses que lá jogaram">Portugueses</SectionTitle>
        {pts.length > 0 && <TabelaOrd<PortuguesFora> rows={pts} def="ano" dir="desc" rowClass={() => "row-portuguese"} cols={[
          { k: "ano", h: "Ano", r: true, cell: (x) => x.ano },
          { k: "nome", h: "Jogador", cell: (x) => x.nome },
          { k: "escalao", h: "Escalão", cell: (x) => x.escalao || "" },
          { k: "posicao", h: "Lugar", r: true, cell: (x) => x.posicao ?? "" },
          { k: "score", h: "Score", r: true, cell: (x) => x.score ?? "" },
          { k: "notas", h: "Notas", ordena: false, td: () => "pv-quebra muted", cell: (x) => x.notas || "" },
        ]} />}
        {ptsTxt.map((t, i) => <p key={i} className="pv-nota">{t}</p>)}
      </>}
    </>
  );
}
