/**
 * As provas do EGR (European Golf Rankings) na /provas: o que o EGR registou da edição de 2026
 * de cada prova que deve voltar em 2027 (`public/data/provas-egr-2027.json`,
 * `scripts/build-provas-egr.js`). No cartão, os quadros (idade e sexo, jogadores); na análise, a
 * tabela dos quadros com o link para a classificação no site (/egr/evt/:id) e na fonte.
 */
import { Link } from "react-router-dom";
import SectionTitle from "../../ui/SectionTitle";
import ExtLink from "../../ui/ExternalLink";
import SexBadge from "../../ui/SexBadge";
import { fmtDateSpan } from "../../utils/format";
import { nomePais } from "../../utils/flagUtils";
import type { EgrProva, EgrQuadro } from "../../data/provas/provasModel";
import { TabelaOrd } from "./pecas";

/** «U14» + sexo: o nome curto de um quadro. */
const rotulo = (q: EgrQuadro) => q.idade || "Geral";

/** No cartão fechado: a edição de 2026 e os quadros dela. */
export function EgrResumo({ e }: { e: EgrProva }) {
  const qs = e.quadros.slice().sort((a, b) => rotulo(a).localeCompare(rotulo(b)) || String(a.sexo).localeCompare(String(b.sexo)));
  return (
    <span className="pv-fora-resumo">
      <span className="pv-rotulo">EGR {e.ano} · {fmtDateSpan(e.ini, e.fim || e.ini)}</span>
      <span className="pv-egr-quadros">
        {qs.map((q) => (
          <span key={q.id} className="pv-egr-quadro" title={q.nome}>
            {rotulo(q)}<SexBadge sex={q.sexo} />{q.jogadores ? <span className="muted"> {q.jogadores}</span> : null}{q.manuel ? " 🇵🇹M" : q.pt ? " 🇵🇹" : ""}
          </span>
        ))}
      </span>
    </span>
  );
}

export function EgrAnalise({ e }: { e: EgrProva }) {
  return (
    <>
      <SectionTitle size="sm" as="h4" icon="🇪🇺" sub={"edição de " + e.ano + ", no European Golf Rankings"}>No EGR</SectionTitle>
      <p className="pv-nota">As datas de 2027 ainda não são conhecidas: em {e.ano} jogou-se de {fmtDateSpan(e.ini, e.fim || e.ini)}
        {e.campo ? <> em {e.campo}</> : null}{e.pais ? <> ({nomePais(e.pais) || e.pais})</> : null}. A prova aparece no calendário na mesma altura do ano, com «≈».</p>
      <TabelaOrd<EgrQuadro> rows={e.quadros} def="idade" dir="asc" cols={[
        { k: "idade", h: "Quadro", cell: (q) => <>{rotulo(q)} <SexBadge sex={q.sexo} /></> },
        { k: "nome", h: "Prova no EGR", cell: (q) => <Link to={"/egr/evt/" + q.id}>{q.nome}</Link> },
        { k: "voltas", h: "Voltas", r: true, cell: (q) => q.voltas ?? "" },
        { k: "par", h: "Par", r: true, cell: (q) => q.par ?? "" },
        { k: "cr", h: "CR", r: true, cell: (q) => q.cr ?? "" },
        { k: "jogadores", h: "Jogadores", r: true, cell: (q) => q.jogadores ?? "" },
        { k: "paises", h: "Países", r: true, cell: (q) => q.paises ?? "" },
        { k: "pontos", h: "Pontos EGR", r: true, cell: (q) => (q.pontos != null ? Math.round(q.pontos) : "") },
        { k: "pt", h: "Portugueses", ordena: false, cell: (q) => (q.manuel ? "🇵🇹 com o Manuel" : q.pt ? "🇵🇹" : "") },
        { k: "url", h: "Fonte", ordena: false, cell: (q) => (q.url ? <ExtLink href={q.url}>resultados ↗</ExtLink> : "") },
      ]} />
    </>
  );
}
