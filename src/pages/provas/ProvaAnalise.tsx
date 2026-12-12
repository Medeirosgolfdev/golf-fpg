/**
 * A análise de uma prova aberta na /provas: links, resultados (ao vivo ou finais),
 * datas/formato/preço/campo, o que os Termos dizem, a distância de cada escalão e o
 * campo (buraco a buraco, resultados de referência, jogadores do PJA).
 */
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import KpiCard from "../../ui/KpiCard";
import SectionTitle from "../../ui/SectionTitle";
import TabRow from "../../ui/TabRow";
import { HoleBadge } from "../../ui/tableCells";
import { fmtDateSpan, fmtDateTime, fmtSD, linkDoTorneioFpg } from "../../utils/format";
import { soma } from "../../utils/mathUtils";
import {
  ESC, MIN_VOLTAS, atacarDefender, diasDaSemana, escaloesDaProva, escolhidos, estadoRes, faltaAoGreen, fmtNum, fmtTP, marcaDe,
  edicao2026, nosMesmosDias, marcasProvaveis, metrosDaMarca, notaWAGR, precoDe, quadroDeInscricao, resumoDistancias, teeDoCampo, textoNoves, umaVoltaAoDomingo,
  type AbaCampo, type Campo, type EscId, type JogadorPja, type LinhaRes, type Prova, type Referencia,
  type ResultadosProva, type TeeCampo,
} from "../../data/provas/provasModel";
import { EscP, Links, Lnk, MarcaP, NoveP, TabelaOrd, VoltasPill, WagrProva } from "./pecas";
import CopiarLink from "./CopiarLink";
import { ForaAnalise } from "./ProvaFora";
import { EgrAnalise } from "./ProvaEgr";
import { noCalendario } from "./noCalendario";

/** «englandgolf.org» de um endereço (para dizer onde se leu). */
const dominio = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

export interface CalcDrive { drive: string; segunda: string; setDrive: (v: string) => void; setSegunda: (v: string) => void }

export default function ProvaAnalise({ p, campo, ano, escs, res, hoje, aba, setAba, marca, setMarca, calc, todas, circuitos, irPara }: {
  p: Prova; campo: Campo | null; ano: number; escs: EscId[]; res: ResultadosProva | null; hoje: string;
  /** Todas as provas (para as que calham nos mesmos dias), os nomes dos circuitos e como abrir outra. */
  todas: Prova[]; circuitos: Record<string, { nome: string }>; irPara: (id: string) => void;
  aba: AbaCampo; setAba: (a: AbaCampo) => void; marca: string | null; setMarca: (m: string) => void; calc: CalcDrive;
}) {
  const links = [<Lnk key="p" url={p.link}>{p.linkRotulo || "Página da prova"}</Lnk>];
  if (p.regulamento) links.push(<Lnk key="r" url={p.regulamento.url}>{p.regulamento.rotulo || "Regulamento"}</Lnk>);
  else links.push(<span key="r"><span className="muted">Regulamento de {ano} por publicar</span>{p.refRegulamento && <> <Lnk url={p.refRegulamento.url}>{p.refRegulamento.rotulo}</Lnk></>}</span>);
  for (const q of p.inscritos?.quadros || []) links.push(<Link key={q.tkey} to={linkDoTorneioFpg(q.tkey, q.nome)}>📝 {p.inscritos!.quadros.length > 1 ? quadroDeInscricao(q.nome) + ": " : ""}{q.n} inscritos</Link>);
  for (const l of p.links || []) links.push(<Lnk key={l.url} url={l.url}>{l.rotulo}</Lnk>);
  // No site: a prova na /major (edições anteriores, Scorecards e o Scout com os rivais do Kids 2) e no calendário.
  if (p.major) links.push(<Link key="mj" to={"/major/" + p.major.source + "/" + p.major.ano} title={p.major.nome + (p.major.edicoes > 1 ? " — " + p.major.edicoes + " edições no site" : "")}>
    🏆 Na /major: edição de {p.major.ano}{p.major.edicoes > 1 ? ", edições e Scorecards anteriores" : ""}, Scout dos rivais</Link>);
  if (noCalendario(p)) links.push(<Link key="cal" to={"/calendario?mes=" + p.ini!.slice(0, 7)}>📆 No calendário do site</Link>);
  const mesmos = nosMesmosDias(p, todas);
  links.push(<CopiarLink key="c" texto="🔗 Copiar o link desta prova" className="pv-copiar-prova" />);

  const e26 = edicao2026(p);
  const nv = p.semDatas ? p.voltas2026 ?? p.voltas : p.voltas;
  const fonteV = p.semDatas ? "como em 2026" : p.voltasFonte;
  const formato = nv
    ? <KpiCard size="sm" label="Formato" value={<span className="pv-kpi-val"><VoltasPill n={nv} /> {nv === 1 ? "1 volta" : nv + " voltas"}</span>} sub={(fonteV ? fonteV + " · " : "") + "18 buracos por volta"} />
    : p.circ === "dc" && p.buracos === 9 ? <KpiCard size="sm" label="Formato" value={<span className="pv-kpi-val"><HoleBadge hc={9} /> 9 buracos</span>} sub="como no torneio anterior neste campo · ver abaixo" />
    : p.circ === "dc" && p.buracos === 18 ? <KpiCard size="sm" label="Formato" value={<span className="pv-kpi-val"><HoleBadge hc={18} /> 18 buracos</span>} sub="Termos 2027 (Sub 10: 9)" />
    : p.circ === "dc" ? <KpiCard size="sm" label="Formato" value="9 ou 18 buracos" sub="Termos 2027 · ver abaixo" />
    : p.fora || p.egr ? <KpiCard size="sm" label="Formato" value={p.dias ? p.dias + (p.dias === 1 ? " dia" : " dias") : "Por publicar"} sub="ver a ficha abaixo" />
    : <KpiCard size="sm" label="Formato" value={p.dias + (p.dias === 1 ? " dia" : " dias")} sub="calendário geral da FPG · formato por publicar" />;
  // Internacional sem campo nem marcas: as distâncias e o resto vêm da ficha da pesquisa.
  const soFicha = !!(p.fora || p.egr) && !campo && ESC.every((e) => !marcaDe(p, e));
  const info = ([["Formato", p.formato], ["Preço", p.preco], ["Quem pode jogar", p.quem], ["Classificações", p.classificacoes], ["Inscrição", p.inscricao]] as const).filter(([, v]) => v);

  return (
    <div className="pv-analise">
      <Links items={links} />
      {p.aviso && <div className="notice notice-warn">⚠️ {p.aviso}</div>}
      {res && <Resultados p={p} r={res} hoje={hoje} />}
      {notaWAGR(p) && <p className="pv-nota"><WagrProva p={p} /> {notaWAGR(p)}</p>}
      {p.fora && <ForaAnalise f={p.fora} comDatas={!!(p.semDatas || p.datasVarias || p.fora.datasTexto)} />}
      {p.egr && <EgrAnalise e={p.egr} comData={!p.semDatas && !!p.ini} />}
      {((p.regulamento?.ano && p.regulamento.ano < 2027) || p.refRegulamento) && <p className="pv-nota">Os textos abaixo vêm dos Termos de Competição de 2026; os de 2027 ainda não foram publicados.</p>}
      <div className="kpi-row pv-kpis">
        {p.semDatas || !p.ini
          ? <KpiCard size="sm" label="Datas" value="Por publicar" sub={e26 ? "em 2026: " + fmtDateSpan(e26.ini, e26.fim) : undefined} />
          : p.datasVarias ? <KpiCard size="sm" label="Datas" value={"Desde " + fmtDateSpan(p.ini, p.ini)} sub="várias fases ou etapas · ver abaixo" />
          : <KpiCard size="sm" label="Datas" value={fmtDateSpan(p.ini, p.fim)} sub={<>{diasDaSemana(p.ini, p.fim)}{umaVoltaAoDomingo(p) && <> · <span className="pv-dom">uma volta ao domingo</span></>}</>} />}
        {formato}
        <KpiCard size="sm" label="Preço" value={precoDe(p) || "Por publicar"} sub={p.preco && precoDe(p) !== p.preco ? "ver abaixo" : undefined} />
        <KpiCard size="sm" label="Campo" value={campo ? campo.nome : p.local} sub={campo?.par ? "par " + campo.par : undefined} />
      </div>
      {p.datasFonte && <p className="pv-nota">📅 Data de {ano} lida em <Lnk url={p.datasFonte.url}>{dominio(p.datasFonte.url)}</Lnk>{p.datasFonte.citacao ? <>: «{p.datasFonte.citacao}»</> : null}.{p.datasFonte.provisorio ? " O calendário é provisório — pode mudar." : ""}{p.datasFonte.nota ? " " + p.datasFonte.nota : ""}</p>}
      {p.verificado && (p.semDatas || !p.ini) && <p className="pv-nota">📅 Data de {ano} por publicar{p.verificado.url ? <> — procurada em <Lnk url={p.verificado.url}>{dominio(p.verificado.url)}</Lnk></> : null} a {fmtDateSpan(p.verificado.em, p.verificado.em)}{p.verificado.nota ? ". " + p.verificado.nota : ""}.</p>}
      {info.length > 0 && <dl className="pv-info">{info.map(([k, v]) => <div key={k} className="u-d-contents"><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {!!p.regras?.length && <ul className="pv-regras">{p.regras.map((r, i) => <li key={i}>{r}</li>)}</ul>}
      {p.condicoesFicha && <details className="pv-det"><summary>Condições da ficha da prova</summary><p>{p.condicoesFicha}</p></details>}
      {mesmos.length > 0 && <>
        <SectionTitle size="sm" as="h4" icon="⚠️" sub={mesmos.length + (mesmos.length === 1 ? " prova" : " provas") + " — não dá para jogar as duas"}>Nos mesmos dias</SectionTitle>
        <TabelaOrd<Prova> rows={mesmos} def="ini" extra="dt-compact" cols={[
          { k: "ini", h: "Datas", cell: (o) => fmtDateSpan(o.ini!, o.fim || o.ini!) },
          { k: "nome", h: "Prova", cell: (o) => <button type="button" className="pv-ir" onClick={() => irPara(o.id)}>{o.nome}</button> },
          { k: "circ", h: "Circuito", cell: (o) => <span className="muted">{circuitos[o.circ]?.nome ?? o.circ}</span> },
          { k: "local", h: "Local", td: () => "pv-quebra", cell: (o) => <span className="muted">{o.local}{o.regiao ? " · " + o.regiao : ""}</span> },
        ]} />
      </>}
      {!soFicha && <Distancias p={p} campo={campo} escs={escs} />}
      {soFicha ? null : campo
        ? <SecaoCampo p={p} campo={campo} escs={escs} aba={aba} setAba={setAba} marca={marca} setMarca={setMarca} calc={calc} />
        : <p className="muted pv-pad">Campo por confirmar — sem análise buraco a buraco.</p>}
    </div>
  );
}

/* ---------- resultados ---------- */
function Resultados({ p, r, hoje }: { p: Prova; r: ResultadosProva; hoje: string }) {
  const e = estadoRes(p, r, hoje);
  return (
    <>
      <SectionTitle size="sm" as="h4" icon={e.final ? "🏆" : "🔴"} sub={r.lidoEm ? "lido a " + fmtDateTime(r.lidoEm) : undefined}>{e.txt}</SectionTitle>
      {r.grupos.map((g) => (
        <div key={g.chave + g.titulo}>
          <div className="pv-res-grupo"><span className="pv-res-tit">{g.titulo}</span>
            <Links items={[<Lnk key="f" url={g.url}>Classificação na fonte</Lnk>, <Link key="c" to={linkDoTorneioFpg(g.chave, p.nome)}>Cartões buraco a buraco</Link>]} />
          </div>
          <TabelaOrd<LinhaRes> rows={g.linhas} def="lugar" extra="dt-compact"
            rowClass={(l) => (l.manuel ? "row-manuel" : l.pt ? "row-portuguese" : undefined)}
            cols={[
              { k: "lugar", h: "Lugar", r: true, cell: (l) => (l.lugar == null ? "—" : (l.empate ? "T" : "") + l.lugar) },
              { k: "nome", h: "Jogador", cell: (l) => l.nome },
              { k: "clube", h: "Clube / país", cell: (l) => <span className="muted">{l.clube || l.pais}</span> },
              ...Array.from({ length: r.voltas }, (_, i) => ({
                k: "v" + (i + 1), h: "V" + (i + 1), r: true, ordena: false as const,
                cell: (l: LinhaRes) => <>{l.v[i] ?? ""}{l.buracos != null && i + 1 === r.aberta && <span className="muted"> ({l.buracos})</span>}</>,
              })),
              { k: "total", h: "Total", r: true, cell: (l) => <b>{l.total ?? ""}</b> },
              { k: "toPar", h: "±Par", r: true, cell: (l) => fmtTP(l.toPar, 0) },
            ]} />
        </div>
      ))}
      {!e.final && r.aberta && <p className="pv-nota">Na volta a decorrer, entre parênteses, os buracos já jogados.</p>}
    </>
  );
}

/* ---------- distâncias ---------- */
const SDp = ({ x }: { x: number | null | undefined }) => <>{x == null ? "" : fmtSD(x)}</>;
function Distancias({ p, campo, escs }: { p: Prova; campo: Campo | null; escs: EscId[] }) {
  if (ESC.every((e) => !marcaDe(p, e))) {
    const prov = campo ? marcasProvaveis(campo.tees) : [];
    return (
      <>
        <SectionTitle size="sm" as="h4" icon="📏" sub="marcas por escalão a confirmar">Distâncias</SectionTitle>
        {p.marcasFonte && <p className="pv-nota">{p.marcasFonte}.</p>}
        {p.anterior?.M && <p className="pv-nota">Na edição de {p.anterior.ano} os homens jogaram das {p.anterior.M.tee} ({p.anterior.M.n} voltas){p.anterior.F && <> e as senhoras das {p.anterior.F.tee} ({p.anterior.F.n})</>}.</p>}
        {campo && (
          <div className="u-ox-auto"><table className="dtable"><thead><tr><th>Marca do campo</th><th className="r">Metros</th><th className="r">Par</th><th className="r">CR</th><th className="r">Slope</th><th className="r" title="SD de quem faz o par (rating de homens)">SD do par</th></tr></thead>
            <tbody>{(prov.length ? prov : campo.tees).map((t) => {
              const s = t.sexos.M || t.sexos.F;
              return <tr key={t.nome}><td><MarcaP nome={t.nome} cor={t.cor} /></td><td className="r">{t.metros} m</td><td className="r">{s?.par ? soma(s.par) : ""}</td>
                <td className="r">{s?.cr != null ? fmtNum(s.cr) : ""}</td><td className="r">{s?.slope || ""}</td><td className="r"><SDp x={t.sexos.M?.sdPar} /></td></tr>;
            })}</tbody></table></div>
        )}
      </>
    );
  }
  const notas: string[] = [];
  if (p.marcasFonte) notas.push("Marcas: " + p.marcasFonte + ".");
  if (p.anterior?.M) notas.push("Na edição de " + p.anterior.ano + " os homens jogaram das " + p.anterior.M.tee + " (" + p.anterior.M.n + " voltas).");
  if (ESC.some((e) => marcaDe(p, e)?.metrosCampo)) notas.push("* A ficha da prova dá outros metros do que o cartão do campo; os buracos abaixo são os do cartão do campo.");
  return (
    <>
      <SectionTitle size="sm" as="h4" icon="📏">Distância por escalão</SectionTitle>
      <div className="u-ox-auto"><table className="dtable"><thead><tr><th>Escalão</th><th>Marca</th><th className="r">Metros</th><th className="r">Par</th><th className="r">CR</th><th className="r">Slope</th><th className="r" title="SD de quem faz o par (rating de homens)">SD do par</th></tr></thead>
        <tbody>{escaloesDaProva(p, []).map((e) => {
          const mk = marcaDe(p, e);
          const on = escs.includes(e) ? "pv-on" : undefined;
          if (!mk) return <tr key={e} className={on}><td><EscP e={e} /></td><td colSpan={6} className="muted">a confirmar</td></tr>;
          if (mk.falta) return <tr key={e} className={on}><td><EscP e={e} /></td><td><MarcaP nome={mk.nome} /></td><td colSpan={5} className="pv-aviso">o campo não tem esta marca</td></tr>;
          if (mk.semCampo) return <tr key={e} className={on}><td><EscP e={e} /></td><td><MarcaP nome={mk.nome} /></td><td colSpan={5} className="muted">sem metros: campo por anunciar</td></tr>;
          return (
            <tr key={e} className={on}><td><EscP e={e} /></td><td><MarcaP nome={mk.nome} cor={mk.cor} /></td>
              <td className="r">{metrosDaMarca(mk)} m{mk.metrosCampo ? <span className="muted" title={"O cartão do campo dá " + mk.metrosCampo + " m"}> *</span> : null}
                {textoNoves(mk) && <><NoveP mk={mk} /> <span className="muted">{textoNoves(mk)}</span></>}</td>
              <td className="r">{mk.par || ""}</td><td className="r">{mk.cr != null ? fmtNum(mk.cr) : ""}</td><td className="r">{mk.slope || ""}</td>
              <td className="r"><SDp x={mk.sdPar} />{mk.buracos === 9 && mk.sdPar != null && <span className="muted"> (9b)</span>}</td></tr>
          );
        })}</tbody></table></div>
      {notas.length > 0 && <p className="pv-nota">{notas.join(" ")}</p>}
    </>
  );
}

/* ---------- o campo ---------- */
function SecaoCampo({ p, campo, escs, aba, setAba, marca, setMarca, calc }: {
  p: Prova; campo: Campo; escs: EscId[]; aba: AbaCampo; setAba: (a: AbaCampo) => void; marca: string | null; setMarca: (m: string) => void; calc: CalcDrive;
}) {
  const prim = escolhidos(escs).map((e) => marcaDe(p, e)).find((mk) => mk && !mk.falta && teeDoCampo(campo, mk.nome));
  const nomeMarca = marca || (prim ? teeDoCampo(campo, prim.nome)!.nome : campo.tees[0]?.nome);
  const tee = nomeMarca ? teeDoCampo(campo, nomeMarca) : null;
  const noves = [...new Set(ESC.map((e) => marcaDe(p, e)).filter((mk) => mk && mk.buracos === 9).map((mk) => mk!.noves || "?"))];
  return (
    <>
      <SectionTitle size="sm" as="h4" icon="⛳" sub={campo.nome + (campo.par ? " · par " + campo.par : "")}>O campo</SectionTitle>
      <div className="filter-pill-row"><span className="fs-11 muted shrink-0">Marca:</span>
        {campo.tees.map((t) => (
          <button key={t.nome} type="button" className={"tourn-tab tourn-tab-sm" + (tee && t.nome === tee.nome ? " active" : "")} onClick={() => setMarca(t.nome)}>
            <MarcaP nome={t.nome} cor={t.cor} /> {t.metros} m
          </button>
        ))}
      </div>
      {noves.length > 0 && (
        <p className="pv-nota"><HoleBadge hc={9} /> Este torneio joga 9 buracos — {noves.map((n) => (n === "?" ? "quais, por anunciar" : "do " + n.replace("-", " ao "))).join(" ou ")}
          {noves.length > 1 && " (consoante o escalão: ver «Distância por escalão»)"}. O quadro abaixo mostra o campo inteiro.</p>
      )}
      <TabRow<AbaCampo> active={aba} onChange={setAba} variant="under" tabs={[
        { key: "buracos", label: "⛳ Buraco a buraco" },
        { key: "refs", label: "📋 Resultados de referência" },
        { key: "pja", label: "👥 Jogadores do PJA (" + (campo.pja || []).length + ")" },
      ]} />
      {!tee ? <p className="muted">Sem cartão do campo.</p>
        : aba === "buracos" ? <Buracos campo={campo} tee={tee} calc={calc} />
        : aba === "refs" ? <Referencias campo={campo} tee={tee} />
        : <JogadoresPJA campo={campo} />}
    </>
  );
}

function Buracos({ campo, tee, calc }: { campo: Campo; tee: TeeCampo; calc: CalcDrive }) {
  const s = (tee.sexos.M || tee.sexos.F)!;
  const par = s.par, si = s.si, m = tee.m;
  const dif = campo.dificuldade?.[tee.nome];
  const temDif = !!dif && dif.voltas >= MIN_VOLTAS;
  const drive = parseFloat(calc.drive) || 0, segunda = parseFloat(calc.segunda) || 0;
  const res = resumoDistancias(m, par);
  const n = m.length, ida: [number, number] = n === 18 ? [0, 9] : [0, n], volta: [number, number] | null = n === 18 ? [9, 18] : null;
  const somaEm = (xs: (number | null)[]) => ([a, b]: [number, number]) => soma(xs.slice(a, b));
  const media = temDif ? soma(dif!.media) / dif!.media.length : 0;
  /** Uma linha do cartão: buracos da ida, «Ida», buracos da volta, «Volta», «Total». */
  const linha = (cel: (i: number) => ReactNode, tot?: (r: [number, number]) => ReactNode, cls?: (i: number) => string | undefined) => {
    const td = (i: number) => <td key={i} className={cls?.(i)}>{cel(i)}</td>;
    const out: ReactNode[] = [];
    for (let i = ida[0]; i < ida[1]; i++) out.push(td(i));
    if (volta) {
      out.push(<td key="o" className="col-out">{tot ? tot(ida) : ""}</td>);
      for (let i = volta[0]; i < volta[1]; i++) out.push(td(i));
      out.push(<td key="i" className="col-in">{tot ? tot(volta) : ""}</td>);
    }
    out.push(<td key="t" className="col-total">{tot ? tot([0, n]) : ""}</td>);
    return out;
  };
  const ad = temDif ? atacarDefender(dif!.media) : null;
  return (
    <>
      <p className="pv-nota">{[
        res.par3 ? "Par 3: média de " + res.par3 + " m" : "", res.par4 ? "par 4: " + res.par4 + " m" : "", res.par5 ? "par 5: " + res.par5 + " m" : "",
        res.maisComprido ? "mais comprido: buraco " + res.maisComprido.buraco + " (par " + res.maisComprido.par + ", " + res.maisComprido.metros + " m)" : "",
        s.cr != null ? "CR/Slope " + fmtNum(s.cr) + " / " + s.slope : "",
        tee.sexos.M?.sdPar != null ? "SD do par (homens) " + fmtSD(tee.sexos.M.sdPar) : "",
      ].filter(Boolean).join(" · ")}</p>
      {temDif && ad ? (
        <div className="notice notice-info">Média real nesta marca: <b>{fmtTP(soma(dif!.media))}</b> por volta ({dif!.voltas} voltas de {dif!.jogadores} jogadores em provas oficiais).{" "}
          <b className="pv-bom">Onde atacar: {ad.atacar.join(", ")}</b> · <b className="pv-mau">onde defender: {ad.defender.join(", ")}</b> — os buracos com a média mais baixa e mais alta.</div>
      ) : <p className="pv-nota">Ainda não há voltas suficientes de provas oficiais nesta marca para medir a dificuldade.</p>}
      <div className="pv-calc">
        <label>O meu drive <input className="pv-calc-in" type="number" inputMode="numeric" min={0} max={350} step={5} value={calc.drive} onChange={(e) => calc.setDrive(e.target.value)} /> m</label>
        <label>2.ª pancada <input className="pv-calc-in" type="number" inputMode="numeric" min={0} max={300} step={5} value={calc.segunda} onChange={(e) => calc.setSegunda(e.target.value)} /> m</label>
        <span className="muted">O que falta ao green depois de cada pancada; a laranja, mais do que a tua 2.ª pancada.</span>
      </div>
      <div className="u-ox-auto">
        <table className="sc-table-modern sc-grid pv-cartao">
          <thead><tr><th className="hole-header ta-left row-label">Buraco</th>
            {Array.from({ length: ida[1] - ida[0] }, (_, k) => <th key={k} className="hole-header">{ida[0] + k + 1}</th>)}
            {volta && <><th className="hole-header col-out">Ida</th>{Array.from({ length: 9 }, (_, k) => <th key={k} className="hole-header">{volta[0] + k + 1}</th>)}<th className="hole-header col-in">Volta</th></>}
            <th className="hole-header col-total">Total</th></tr></thead>
          <tbody>
            <tr><td className="row-label">Metros</td>{linha((i) => m[i] || "", somaEm(m))}</tr>
            <tr><td className="row-label par-label">Par</td>{linha((i) => par[i] || "", somaEm(par), () => "par-label")}</tr>
            <tr className="meta-row sep-row"><td className="row-label">SI</td>{linha((i) => si[i] || "")}</tr>
            {temDif && <tr><td className="row-label">Média</td>{linha((i) => fmtTP(dif!.media[i], 1, true), (r) => fmtTP(soma(dif!.media.slice(r[0], r[1]))),
              (i) => { const rel = dif!.media[i] - media; return rel < -0.15 ? "pv-bom" : rel > 0.15 ? "pv-mau" : undefined; })}</tr>}
            {drive > 0 && <tr><td className="row-label">Depois do drive</td>{linha((i) => {
              const f = faltaAoGreen(m[i], par[i], drive, segunda);
              return !f ? "" : par[i] === 3 ? <span title="Buraco de par 3: pancada de saída">{f.saida}</span> : f.aposDrive;
            }, undefined, (i) => {
              const f = faltaAoGreen(m[i], par[i], drive, segunda);
              if (!f) return undefined;
              if (par[i] === 3) return "muted" + (f.longo ? " pv-longo" : "");
              return par[i] === 4 && f.longo ? "pv-longo" : undefined;
            })}</tr>}
            {drive > 0 && segunda > 0 && <tr><td className="row-label">Depois da 2.ª</td>{linha((i) => faltaAoGreen(m[i], par[i], drive, segunda)?.aposSegunda ?? "", undefined,
              (i) => { const f = faltaAoGreen(m[i], par[i], drive, segunda); return f && par[i] >= 5 && f.longo ? "pv-longo" : undefined; })}</tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Referencias({ campo, tee }: { campo: Campo; tee: TeeCampo }) {
  const rs = (campo.referencias?.[tee.nome] || []).map((r) => ({ ...r, tpMelhor: r.melhor - r.par, tpMedia: r.media - r.par }));
  if (!rs.length) return <p className="muted pv-pad">Sem provas oficiais com cartão nesta marca.</p>;
  type R = Referencia & { tpMelhor: number; tpMedia: number };
  return (
    <>
      <p className="pv-nota">Provas oficiais jogadas neste campo e nesta marca (cartões completos).</p>
      <TabelaOrd<R> rows={rs} def="data" dir="desc" cols={[
        { k: "prova", h: "Prova", cell: (r) => r.prova },
        { k: "data", h: "Data", cell: (r) => fmtDateSpan(r.data, r.data) },
        { k: "jogadores", h: "Jogadores", r: true, cell: (r) => <>{r.jogadores}{r.voltas !== r.jogadores && <span className="muted"> ({r.voltas} voltas)</span>}</> },
        { k: "melhor", h: "Melhor volta", r: true, cell: (r) => <><b>{r.melhor}</b> <span className="muted">{fmtTP(r.tpMelhor, 0)}</span></> },
        { k: "media", h: "Média", r: true, cell: (r) => <>{fmtNum(r.media)} <span className="muted">{fmtTP(r.tpMedia)}</span></> },
      ]} />
    </>
  );
}

function JogadoresPJA({ campo }: { campo: Campo }) {
  const rs = campo.pja || [];
  if (!rs.length) return <p className="muted pv-pad">Nenhum jogador do PJA tem voltas registadas neste campo.</p>;
  return (
    <>
      <p className="pv-nota">Voltas de 18 buracos de cada jogador do PJA neste campo (todas as marcas, em provas e fora delas).</p>
      <TabelaOrd<JogadorPja> rows={rs} def="melhor" cols={[
        { k: "nome", h: "Jogador", cell: (r) => <Link to={"/jogadores/" + r.fed}>{r.nome}</Link> },
        { k: "voltas", h: "Voltas", r: true, cell: (r) => r.voltas },
        { k: "melhor", h: "Melhor", r: true, cell: (r) => <><b>{r.melhor}</b> <span className="muted">{r.melhorTee}{r.melhorData ? ", " + fmtDateSpan(r.melhorData, r.melhorData) : ""}</span></> },
        { k: "media", h: "Média", r: true, cell: (r) => fmtNum(r.media) },
        { k: "tee", h: "Marca mais jogada", cell: (r) => <MarcaP nome={r.tee} /> },
        { k: "ultima", h: "Última", cell: (r) => (r.ultima ? fmtDateSpan(r.ultima, r.ultima) : "") },
      ]} />
    </>
  );
}

