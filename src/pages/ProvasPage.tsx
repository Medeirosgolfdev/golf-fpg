/**
 * /provas — as provas do ano em Portugal para jovens, com a análise de cada uma.
 *
 * Fase 1 (08/12/2026, pedido da Mariana: «uma versão de ranking-pja.vercel.app/#provas mais
 * aprimorada e mais complexa, com tudo o que já existe lá»): tudo o que tem o separador «Provas»
 * do PJA — calendário em cartões, «Comparar campos», «Frequência do campo», filtros de escalão,
 * provas, WAGR e já decorridas, e o link com o estado. Os dados são os mesmos
 * (`/data/pja-provas-2027.json`, `scripts/build-pja-provas.js`) e os resultados ao vivo os de
 * `/data/resultados-ao-vivo.json`. Contas em `data/provas/provasModel.ts`.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useJson } from "../hooks/useJson";
import TabRow from "../ui/TabRow";
import FilterPillRow from "../ui/FilterPillRow";
import { ToggleChip } from "../ui/FilterField";
import SectionTitle from "../ui/SectionTitle";
import LoadingState from "../ui/LoadingState";
import ErrorState from "../ui/ErrorState";
import { todayIso } from "../utils/format";
import {
  ANO_PROVAS, ESC, ESC_NOME, contaWAGR, escreverEndereco, filtrarProvas, jaDecorreu, lerEndereco, semData2027,
  juntarInternacionais, juntarEgr, semCircuitosDeFora, ondeSeJoga, zonaDaProva, zonaPtDaProva, escolhasDosLados, ZONAS, ZONAS_PT, type ZonaPtId, type Onde, type ZonaId, type AbaCampo, type ProvasEgr, type Sexo, type AoVivo, type EscId, type Endereco, type ProvasData, type ProvasIntl, type Vista,
} from "../data/provas/provasModel";
import { Comparar, Frequencia, Lista, Wagr } from "./provas/ProvasVistas";
import CopiarLink from "./provas/CopiarLink";

const ANO = ANO_PROVAS;
const GUARDA = "provas_v1";
interface Guardado { escs?: EscId[]; drive?: string; segunda?: string }
function lerGuardado(): Guardado {
  try { return JSON.parse(localStorage.getItem(GUARDA) || "{}") as Guardado; } catch { return {}; }
}

export default function ProvasPage() {
  const { data: P, loading, error } = useJson<ProvasData>(`/data/pja-provas-${ANO}.json`);
  // Os internacionais (fase 2): se faltarem, a página fica só com as de Portugal.
  const { data: I, loading: loadingI } = useJson<ProvasIntl>(`/data/provas-intl-${ANO}.json`);
  // As do EGR de 2026 que devem voltar em 2027 (o mesmo: sem o ficheiro, ficam as outras).
  const { data: E, loading: loadingE } = useJson<ProvasEgr>(`/data/provas-egr-${ANO}.json`);
  // Sem os circuitos em que o Manuel não pode jogar (o Drive Challenge, desde 10/12/2026).
  const D = useMemo(() => (P ? semCircuitosDeFora(juntarEgr(juntarInternacionais(P, I), E)) : null), [P, I, E]);
  const { data: av } = useJson<AoVivo>("/data/resultados-ao-vivo.json");
  const [q, setQ] = useSearchParams();
  const [guard, setGuard] = useState<Guardado>(lerGuardado);
  useEffect(() => { try { localStorage.setItem(GUARDA, JSON.stringify(guard)); } catch { /* sem armazenamento */ } }, [guard]);

  // O estado vive no endereço (para partilhar); os escalões, sem `esc` no endereço, vêm da última visita.
  const e: Endereco = useMemo(() => {
    const x = lerEndereco(q);
    if (!q.has("esc") && guard.escs?.length) x.esc = guard.escs.filter((k) => ESC.includes(k));
    return x;
  }, [q, guard.escs]);
  const mudar = useCallback((m: Partial<Endereco>) => {
    const novo = { ...e, ...m };
    if ("prova" in m && m.prova !== e.prova) { novo.aba = null; novo.marca = null; }
    setQ(escreverEndereco(novo), { replace: true });
  }, [e, setQ]);
  const setEscs = (escs: EscId[]) => { setGuard((g) => ({ ...g, escs })); mudar({ esc: escs, marca: null }); };

  const hoje = todayIso();
  const ps = useMemo(() => (D ? filtrarProvas(D.provas, { escs: e.esc, circs: e.circ.filter((k) => k in D.circuitos), wagr: e.wagr, passadas: e.passadas, aberta: e.prova, sexo: e.sexo, semData: e.semData,
    onde: e.onde, tipos: (e.tipo || []).filter((k) => k in D.circuitos), zonas: e.zona, zonasPt: e.zonaPt }, hoje) : []), [D, e, hoje]);

  if ((loading || loadingI || loadingE) && !D) return <div className="pv-pagina"><LoadingState message="A carregar as provas…" /></div>;
  if (error || !D) return <div className="pv-pagina"><ErrorState message="Não foi possível carregar as provas." detail={error} /></div>;

  // Dois lados: em Portugal escolhe-se o circuito; lá fora o tipo de prova e o país. O PJA primeiro,
  // depois os outros circuitos pela ordem do ficheiro; cada um com o número de provas desse lado.
  const doLado = { pt: D.provas.filter((p) => ondeSeJoga(p) === "pt"), fora: D.provas.filter((p) => ondeSeJoga(p) === "fora") };
  const circsDe = (xs: typeof D.provas) => Object.entries(D.circuitos).filter(([k]) => xs.some((p) => p.circ === k))
    .sort((a, b) => Number(b[0] === "pja") - Number(a[0] === "pja"))
    .map(([k, c]) => ({ key: k, label: `${c.nome} (${xs.filter((p) => p.circ === k).length})` }));
  const tem = escolhasDosLados({ circs: e.circ, onde: e.onde, tipos: e.tipo, zonas: e.zona, zonasPt: e.zonaPt });
  const zonasPt = ZONAS_PT.map(([k, nome]) => ({ key: k, label: nome, n: doLado.pt.filter((p) => (zonaPtDaProva(p) ?? "outros") === k).length }))
    .filter((z) => z.n > 0).map((z) => ({ key: z.key, label: `${z.label} (${z.n})` }));
  const zonas = ZONAS.map(([k, nome]) => ({ key: k, label: nome, n: doLado.fora.filter((p) => zonaDaProva(p) === k).length }))
    .filter((z) => z.n > 0).map((z) => ({ key: z.key, label: `${z.label} (${z.n})` }));
  const calc = {
    drive: guard.drive || "", segunda: guard.segunda || "",
    setDrive: (v: string) => setGuard((g) => ({ ...g, drive: v })), setSegunda: (v: string) => setGuard((g) => ({ ...g, segunda: v })),
  };
  const irPara = (id: string) => {
    mudar({ vista: "lista", prova: id });
    window.setTimeout(() => document.getElementById("prova-" + id)?.scrollIntoView({ block: "start" }), 50);
  };

  return (
    <div className="pv-pagina">
      <p className="pv-intro">Provas de {ANO} para jovens: em Portugal (Drive Tour, circuitos e campeonatos da Federação, os torneios do PJA,
        Global Junior Golf e Portugal Junior Tour) e os internacionais júnior (Sub-14 e Sub-16/18 na Europa, US Kids, EUA, Global Junior Golf) e as provas júnior do European Golf Rankings.
        Em cada prova: datas, formato, preço, quem pode jogar, a marca e a distância de cada escalão e a análise do campo; nos internacionais, o escalão do
        Manuel em {ANO} (nas do EGR, os quadros de 2026), as distâncias e o histórico das edições anteriores e os portugueses que lá jogaram. Onde o regulamento de {ANO} ainda não saiu,
        indica-se de que ano é a informação. O calendário só mostra provas com a data de {ANO} publicada pelo organizador (a fonte está em cada prova);
        as que ainda não a têm ficam numa lista à parte, com a data de 2026 dita como tal.</p>
      <FilterPillRow<Onde> label="Onde:" allLabel="Em todo o lado" single
        items={[{ key: "pt", label: `🇵🇹 Em Portugal (${doLado.pt.length})` }, { key: "fora", label: `🌍 Lá fora (${doLado.fora.length})` }]}
        active={e.onde ? [e.onde] : []} onChange={(o) => mudar({ onde: o[0] ?? null })} />
      <div className="pv-filtros">
        {e.onde !== "fora" && <div className={"pv-filtro-bloco" + (tem.fora && !tem.pt ? " pv-filtro-off" : "")}>
          <SectionTitle size="sm" icon="🇵🇹" sub={tem.fora && !tem.pt ? "não aparecem: escolheste provas lá fora" : undefined}>Em Portugal</SectionTitle>
          <FilterPillRow<string> label="Circuito:" items={circsDe(doLado.pt)} active={e.circ} onChange={(circ) => mudar({ circ })} />
          <FilterPillRow<ZonaPtId> label="Zona:" title="Centro = Lisboa, Tejo e o Centro; Outros = Madeira e Açores" items={zonasPt} active={e.zonaPt || []} onChange={(zonaPt) => mudar({ zonaPt })} />
        </div>}
        {e.onde !== "pt" && <div className={"pv-filtro-bloco" + (tem.pt && !tem.fora ? " pv-filtro-off" : "")}>
          <SectionTitle size="sm" icon="🌍" sub={tem.pt && !tem.fora ? "não aparecem: escolheste provas em Portugal" : undefined}>Lá fora</SectionTitle>
          <FilterPillRow<string> label="Tipo:" items={circsDe(doLado.fora)} active={e.tipo || []} onChange={(tipo) => mudar({ tipo })} />
          <FilterPillRow<ZonaId> label="País:" items={zonas} active={e.zona || []} onChange={(zona) => mudar({ zona })} />
        </div>}
      </div>
      <FilterPillRow<EscId> label="Escalão:" items={ESC.map((k) => ({ key: k, label: ESC_NOME[k] }))} active={e.esc} onChange={setEscs} />
      <FilterPillRow<Sexo> label="Sexo:" allLabel="Os dois" single items={[{ key: "M", label: "Rapazes" }, { key: "F", label: "Raparigas" }]}
        active={e.sexo ? [e.sexo] : []} onChange={(sx) => mudar({ sexo: sx[0] ?? null })} />
      <div className="filter-pill-row">
        <span className="fs-11 muted shrink-0">Mostrar:</span>
        <ToggleChip checked={e.wagr} onChange={(wagr) => mudar({ wagr })} label={`🌍 Só as que contam para o WAGR (${D.provas.filter(contaWAGR).length})`} />
        <ToggleChip checked={!!e.semData} onChange={(semData) => mudar({ semData })} label={`❔ Mostrar as sem data de ${ANO} (${D.provas.filter(semData2027).length})`} />
        <ToggleChip checked={!e.passadas} onChange={(v) => mudar({ passadas: !v })} label={`🗓️ Ocultar as já decorridas (${D.provas.filter((p) => jaDecorreu(p, hoje)).length})`} />
      </div>
      <div className="pv-barra-vista">
        <TabRow<Vista> active={e.vista} onChange={(vista) => mudar({ vista })} tabs={[
          { key: "lista", label: "📅 Calendário e análise" },
          { key: "comparar", label: "📏 Comparar campos" },
          { key: "frequencia", label: "📊 Frequência do campo" },
          { key: "wagr", label: "🌍 WAGR e campos curtos" },
        ]} />
        <CopiarLink />
      </div>
      {e.vista === "comparar" ? <Comparar D={D} ps={ps} escs={e.esc} />
        : e.vista === "frequencia" ? <Frequencia D={D} ps={ps} hoje={hoje} irPara={irPara} />
        : e.vista === "wagr" ? <Wagr D={D} ps={ps} ano={ANO} irPara={irPara} />
        : <Lista D={D} ps={ps} av={av} hoje={hoje} ano={ANO} escs={e.esc} comRN={e.circ.includes("rn")}
            aberta={e.prova} abrir={(prova) => mudar({ prova })} irPara={irPara}
            aba={e.aba || "buracos"} setAba={(aba: AbaCampo) => mudar({ aba })} marca={e.marca} setMarca={(marca) => mudar({ marca })} calc={calc} />}
    </div>
  );
}
