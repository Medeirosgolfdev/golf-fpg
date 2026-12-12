/**
 * As três vistas da /provas: o calendário em cartões (com a análise da prova aberta),
 * «Comparar campos» e «Frequência do campo».
 */
import { Fragment, useEffect, useRef } from "react";
import EmptyState from "../../ui/EmptyState";
import { fmtDateSpan, fmtSD } from "../../utils/format";
import { soma } from "../../utils/mathUtils";
import {
  ESC, MES_C, MIN_VOLTAS, dia, diasDaSemana, edicao2026, escaloesDaProva, escolhidos, estadoRes, semData2027, fmtNum, fmtTP, marcaDe, marcasProvaveis,
  contaWAGR, edicaoWagr, manuelNaProva, mesTitulo, metrosDaMarca, norm, precoDe, resultadosDaProva, resumoDistancias, teeDoCampo, umaVoltaAoDomingo,
  type AbaCampo, type AoVivo, type EscId, type Marca, type Prova, type ProvasData,
} from "../../data/provas/provasModel";
import { CircChip, CircNome, EscP, MarcaP, NivelRN, NoveP, QuadroRN, TabelaOrd, VoltasPill, WagrProva } from "./pecas";
import ProvaAnalise, { type CalcDrive } from "./ProvaAnalise";
import { ForaResumo } from "./ProvaFora";
import { EgrResumo } from "./ProvaEgr";

export interface ListaProps {
  D: ProvasData; ps: Prova[]; av: AoVivo | null; hoje: string; ano: number; escs: EscId[]; comRN: boolean;
  aberta: string | null; abrir: (id: string | null) => void; irPara: (id: string) => void;
  aba: AbaCampo; setAba: (a: AbaCampo) => void; marca: string | null; setMarca: (m: string) => void; calc: CalcDrive;
}

/* ---------- calendário em lista ---------- */
export function Lista(props: ListaProps) {
  const { D, ps, comRN } = props;
  if (!ps.length) return <EmptyState size="sm" message="Sem provas neste filtro." />;
  let mesAtual = "";
  return (
    <>
      {comRN && <QuadroRN rn={D.rankingNacional} />}
      {ps.map((p) => {
        const sem = semData2027(p);
        const mes = sem ? "Sem data de " + props.ano + " publicada" : mesTitulo(p.ini!);
        const titulo = mes !== mesAtual ? <>
          <h3 className="h-xs pv-mes">{mes}</h3>
          {sem && <p className="pv-nota">O organizador ainda não publicou a data de {props.ano} destas provas. Estão pela altura do ano em que se jogaram em 2026 — a data que aparece é a de 2026.</p>}
        </> : null;
        mesAtual = mes;
        return <Fragment key={p.id}>{titulo}<CartaoProva {...props} p={p} /></Fragment>;
      })}
    </>
  );
}

function CartaoProva({ D, p, av, hoje, escs, aberta, abrir, irPara, aba, setAba, marca, setMarca, calc, ano }: ListaProps & { p: Prova }) {
  const ref = useRef<HTMLDivElement>(null);
  const eAberta = aberta === p.id;
  // Aberta por um link: traz o cartão à vista.
  useEffect(() => { if (eAberta && ref.current && ref.current.getBoundingClientRect().top < 0) ref.current.scrollIntoView({ block: "start" }); }, [eAberta]);
  const semData = semData2027(p), e26 = semData ? edicao2026(p) : null;
  const d = semData ? null : dia(p.ini!), f = semData ? null : dia(p.fim || p.ini!);
  const passada = !semData && (p.fim || p.ini)! < hoje, domingo = !semData && umaVoltaAoDomingo(p);
  const campo = p.campo ? D.campos[p.campo] ?? null : null;
  const res = av && p.aoVivo ? resultadosDaProva(av, p.aoVivo) : null;
  return (
    <div ref={ref} id={"prova-" + p.id} className={"pv-prova" + (eAberta ? " aberta" : "") + (passada ? " passada" : "")}>
      <button type="button" className="pv-linha" onClick={() => abrir(eAberta ? null : p.id)}>
        {semData && e26
          ? <span className="pv-data pv-data-sem" title={"Data de " + ano + " por publicar. Em 2026: " + fmtDateSpan(e26.ini, e26.fim)}><b>{ano}</b><span>por publicar</span>
              <span className="pv-dia">2026: {dia(e26.ini).getDate()}{e26.fim !== e26.ini ? "–" + dia(e26.fim).getDate() : ""} {MES_C[dia(e26.ini).getMonth()]}</span></span>
          : semData || !d || !f
          ? <span className="pv-data pv-data-sem" title={p.fora?.datasTexto || undefined}><b>{ano}</b><span>por publicar</span></span>
          : p.datasVarias
          ? <span className="pv-data" title={p.fora?.datasTexto || undefined}><b>{d.getDate()}</b><span>{MES_C[d.getMonth()]}</span><span className="pv-dia">várias datas</span></span>
          : <span className="pv-data"><b>{d.getDate()}{p.fim !== p.ini ? "–" + f.getDate() : ""}</b>
              <span>{MES_C[d.getMonth()]}{f.getMonth() !== d.getMonth() ? "–" + MES_C[f.getMonth()] : ""}</span>
              <span className={"pv-dia" + (domingo ? " pv-dom" : "")} title={domingo ? "Prova de uma volta ao domingo" : undefined}>{diasDaSemana(p.ini!, p.fim)}</span></span>}
        <span className="pv-meio">
          <span className="pv-nome">{p.nome}</span>
          <span className="pv-tags">
            <CircNome circ={p.circ} nome={D.circuitos[p.circ]?.nome ?? p.circ} /><NivelRN p={p} /><WagrProva p={p} />
            <VoltasPill n={p.semDatas ? p.voltas2026 ?? p.voltas : p.voltas} />
            <span className="pv-local">{p.local}{p.regiao ? " · " + p.regiao : ""}</span>
          </span>
          {(precoDe(p) || p.inscritos) && <span className="pv-resumo">{[precoDe(p), p.inscritos && "📝 " + p.inscritos.total + " inscritos"].filter(Boolean).join(" · ")}</span>}
          {res && <ResumoRes p={p} r={res} hoje={hoje} />}
        </span>
        <span className="pv-escs">{p.fora && !p.campo && ESC.every((e) => !marcaDe(p, e)) ? <ForaResumo f={p.fora} />
          : p.egr && !p.campo && ESC.every((e) => !marcaDe(p, e)) ? <EgrResumo e={p.egr} />
          : <EscalaoMarcas D={D} p={p} escs={escs} />}</span>
        <span className="pv-seta">{eAberta ? "▾" : "▸"}</span>
      </button>
      {eAberta && <ProvaAnalise p={p} campo={campo} ano={ano} escs={escs} res={res} hoje={hoje} aba={aba} setAba={setAba} marca={marca} setMarca={setMarca} calc={calc} todas={D.provas} circuitos={D.circuitos} irPara={irPara} />}
    </div>
  );
}

/** No cartão fechado: o estado e quem vai à frente (ou ganhou) em cada classificação. */
function ResumoRes({ p, r, hoje }: { p: Prova; r: NonNullable<ReturnType<typeof resultadosDaProva>>; hoje: string }) {
  const e = estadoRes(p, r, hoje);
  return (
    <span className="pv-res">
      <span className={"pv-res-estado" + (e.final ? "" : " pv-res-vivo")}>{e.final ? "🏆 " : "🔴 "}{e.txt}</span>
      {r.grupos.map((g) => {
        const lid = g.linhas.filter((l) => l.lugar === 1);
        return lid.length ? <span key={g.chave + g.titulo}><span className="muted">{g.titulo}:</span> {lid.map((l) => l.nome).join(", ")} {fmtTP(lid[0].toPar, 0)}</span> : null;
      })}
    </span>
  );
}

const SdCurto = ({ x, nove }: { x: number | null | undefined; nove?: boolean }) => x == null ? <span className="pv-sd" />
  : <span className="pv-sd" title={nove ? "SD de 9 buracos de quem faz o par desta marca (rating de homens dessa metade do campo)" : "SD de quem faz o par desta marca (rating de homens)"}>SD do par{nove ? " (9b)" : ""} {fmtSD(x)}</span>;

/** Uma linha por escalão escolhido: escalão, marca, metros e SD do par. Sem marcas, as prováveis do campo. */
function EscalaoMarcas({ D, p, escs }: { D: ProvasData; p: Prova; escs: EscId[] }) {
  const es = escaloesDaProva(p, escs);
  const fonte = p.marcasFonteCurta ? <span className="pv-fonte">{p.marcasFonteCurta}</span> : null;
  if (es.every((e) => !marcaDe(p, e))) {
    const campo = p.campo ? D.campos[p.campo] : null;
    const tees = campo ? marcasProvaveis(campo.tees) : [];
    if (!tees.length) return <><span className="muted pv-todas">Campo por confirmar</span>{fonte}</>;
    return <>{tees.map((t, i) => (
      <span key={t.nome} className="pv-esc"><span className="pv-rotulo">{i === 0 ? "Marcas do campo" : ""}</span>
        <MarcaP nome={t.nome} cor={t.cor} /><b>{t.metros} m</b><SdCurto x={t.sexos.M?.sdPar} /></span>
    ))}{fonte}</>;
  }
  return <>{es.map((e) => {
    const mk = marcaDe(p, e);
    return (
      <span key={e} className="pv-esc"><EscP e={e} />
        {!mk ? <span className="muted pv-span3">a confirmar</span>
          : mk.falta ? <><MarcaP nome={mk.nome} /><span className="pv-aviso pv-span2">o campo não tem</span></>
          : mk.semCampo ? <><MarcaP nome={mk.nome} /><span className="muted pv-span2">campo por anunciar</span></>
          : <><MarcaP nome={mk.nome} cor={mk.cor} /><b>{metrosDaMarca(mk)} m<NoveP mk={mk} /></b><SdCurto x={mk.sdPar} nove={mk.buracos === 9} /></>}
      </span>
    );
  })}{fonte}</>;
}

/* ---------- comparar campos ---------- */
interface LinhaComp {
  campo: string; provas: Set<string>; escs: Set<EscId>; marca: string | null; cor?: string | null; falta: boolean;
  metros: number | null; par: number | null; cr: number | null; slope: number | null; sdPar: number | null; mk: Marca | null;
  par3?: number | null; par4?: number | null; par5?: number | null; longo?: number | null; longoTxt?: string; media?: number; voltas?: number;
  nProvas?: number; escTxt?: string;
}
export function Comparar({ D, ps, escs }: { D: ProvasData; ps: Prova[]; escs: EscId[] }) {
  const porLinha = new Map<string, LinhaComp>();
  for (const p of ps) {
    const campo = p.campo ? D.campos[p.campo] : null;
    for (const e of escolhidos(escs)) {
      const mk = marcaDe(p, e);
      // As marcas de 9 buracos (Drive Challenge) ficam numa linha à parte: os metros são de meio campo.
      const k = (p.campo || p.local) + "|" + (mk ? norm(mk.nome) : "?") + (mk && mk.buracos === 9 ? "|9|" + (mk.noves || "") : "");
      let r = porLinha.get(k);
      if (!r) {
        r = { campo: campo ? campo.nome : p.local, provas: new Set(), escs: new Set(), marca: mk ? mk.nome : null, cor: mk?.cor, falta: !!mk?.falta,
          metros: mk && !mk.falta ? mk.metros ?? null : null, par: mk?.par ?? null, cr: mk?.cr ?? null, slope: mk?.slope ?? null,
          sdPar: mk && !mk.falta ? mk.sdPar ?? null : null, mk };
        // O resumo dos buracos e a média real são do campo inteiro: não nas linhas de 9.
        const tee = campo && mk && !mk.falta && mk.buracos !== 9 ? teeDoCampo(campo, mk.nome) : null;
        if (tee && campo) {
          const s = (tee.sexos.M || tee.sexos.F)!;
          const res = resumoDistancias(tee.m, s.par);
          Object.assign(r, { par3: res.par3, par4: res.par4, par5: res.par5, longo: res.maisComprido?.metros ?? null,
            longoTxt: res.maisComprido ? "buraco " + res.maisComprido.buraco + " (par " + res.maisComprido.par + ")" : "" });
          const dif = campo.dificuldade?.[tee.nome];
          if (dif && dif.voltas >= MIN_VOLTAS) { r.media = Math.round(soma(dif.media) * 10) / 10; r.voltas = dif.voltas; }
        }
        porLinha.set(k, r);
      }
      r.provas.add(p.nome); r.escs.add(e);
    }
  }
  const rows = [...porLinha.values()].map((r) => ({ ...r, nProvas: r.provas.size, escTxt: ESC.filter((e) => r.escs.has(e)).join(" ") }));
  if (!rows.length) return <EmptyState size="sm" message="Sem provas neste filtro." />;
  return (
    <>
      <p className="pv-nota">Os campos das provas escolhidas, na marca de cada escalão. «Média real» = quanto acima do par se jogou em média nessa marca, nas provas oficiais (mínimo {MIN_VOLTAS} voltas).</p>
      <TabelaOrd<LinhaComp> rows={rows} def="metros" dir="desc" cols={[
        { k: "campo", h: "Campo", cell: (r) => <b>{r.campo}</b> },
        { k: "escTxt", h: "Escalões", cell: (r) => <span className="pv-pills">{ESC.filter((e) => r.escs.has(e)).map((e) => <EscP key={e} e={e} />)}</span> },
        { k: "marca", h: "Marca", cell: (r) => r.marca ? <><MarcaP nome={r.marca} cor={r.cor} />{r.falta && <span className="pv-aviso"> o campo não tem</span>}</> : <span className="muted">a confirmar</span> },
        { k: "metros", h: "Metros", r: true, cell: (r) => <b>{r.mk && !r.falta ? metrosDaMarca(r.mk).replace("—", "") : ""}<NoveP mk={r.mk} /></b> },
        { k: "par", h: "Par", r: true, cell: (r) => r.par || "" },
        { k: "cr", h: "CR", r: true, cell: (r) => (r.cr != null ? fmtNum(r.cr) : "") },
        { k: "slope", h: "Slope", r: true, cell: (r) => r.slope || "" },
        { k: "sdPar", h: "SD do par", r: true, cell: (r) => (r.sdPar != null ? fmtSD(r.sdPar) : "") },
        { k: "par3", h: "Par 3 (média)", r: true, cell: (r) => r.par3 || "" },
        { k: "par4", h: "Par 4", r: true, cell: (r) => r.par4 || "" },
        { k: "par5", h: "Par 5", r: true, cell: (r) => r.par5 || "" },
        { k: "longo", h: "Mais comprido", r: true, cell: (r) => <span title={r.longoTxt}>{r.longo || ""}</span> },
        { k: "media", h: "Média real", r: true, cell: (r) => (r.media != null ? <>{fmtTP(r.media)} <span className="muted">({r.voltas})</span></> : "") },
        { k: "nProvas", h: "Provas", r: true, cell: (r) => <span title={[...r.provas].join(" · ")}>{r.nProvas}</span> },
      ]} />
    </>
  );
}

/* ---------- frequência do campo ---------- */
interface LinhaFreq { campo: string; total: number; provas: Prova[]; porCirc: Record<string, number>; proxima: string | null }
export function Frequencia({ D, ps, hoje, irPara }: { D: ProvasData; ps: Prova[]; hoje: string; irPara: (id: string) => void }) {
  if (!ps.length) return <EmptyState size="sm" message="Sem provas neste filtro." />;
  const circs = Object.keys(D.circuitos).filter((k) => ps.some((p) => p.circ === k));
  const porCampo = new Map<string, LinhaFreq>();
  for (const p of ps) {
    const key = p.campo || "local:" + norm(p.local);
    let r = porCampo.get(key);
    if (!r) { r = { campo: p.campo && D.campos[p.campo] ? D.campos[p.campo].nome : p.local + (p.campo ? "" : " (campo por confirmar)"), total: 0, provas: [], porCirc: {}, proxima: null }; porCampo.set(key, r); }
    r.total++; r.porCirc[p.circ] = (r.porCirc[p.circ] || 0) + 1; r.provas.push(p);
  }
  const rows = [...porCampo.values()].map((r) => ({ ...r, proxima: r.provas.filter((p) => p.ini && (p.fim || p.ini) >= hoje).map((p) => p.ini!).sort()[0] || null }));
  return (
    <>
      <p className="pv-nota">Em quantas das provas da lista (com o filtro de provas escolhido) se joga cada campo. Toca numa prova para a abrir.</p>
      <TabelaOrd<LinhaFreq> rows={rows} def="total" dir="desc" extra="pv-freq" cols={[
        { k: "campo", h: "Campo", cell: (r) => <b>{r.campo}</b> },
        { k: "total", h: "Provas", r: true, cell: (r) => <b>{r.total}</b> },
        { k: "circ", h: "Circuitos", ordena: false, cell: (r) => <>{circs.filter((k) => r.porCirc[k]).map((k) => <CircChip key={k} circ={k}>{D.circuitos[k].nome} · {r.porCirc[k]}</CircChip>)}</> },
        { k: "proxima", h: "Próxima", cell: (r) => (r.proxima ? fmtDateSpan(r.proxima, r.proxima) : <span className="muted">—</span>) },
        { k: "lista", h: "As provas", ordena: false, td: () => "pv-c-provas", cell: (r) => <>{r.provas.slice().sort((a, b) => (a.ini || "9999").localeCompare(b.ini || "9999")).map((p) => (
          <button key={p.id} type="button" className="pv-ir" onClick={() => irPara(p.id)}>
            <span className="muted">{p.ini ? fmtDateSpan(p.ini, p.ini).replace(/ \d{4}$/, "") : "s/ data"}</span> {p.nome}</button>
        ))}</> },
      ]} />
    </>
  );
}

/* ---------- WAGR e campos curtos (fase 3) ---------- */
interface LinhaWagr {
  id: string; ini: string | null; nome: string; circ: string; local: string; forca: number | null; jogadores: number | null; anoForca: number | null;
  esc: string | null; marca: string | null; cor?: string | null; metros: number | null; par: number | null; sdPar: number | null; nota: string | null; anoDist: number | null; p: Prova;
}
/** As provas que contam para o WAGR, com a força da última edição e o que o Manuel lá joga
 *  (escalão, marca, metros, SD do par). Por omissão, das mais curtas para as mais compridas. */
export function Wagr({ D, ps, ano, irPara }: { D: ProvasData; ps: Prova[]; ano: number; irPara: (id: string) => void }) {
  const rows: LinhaWagr[] = ps.filter(contaWAGR).map((p) => {
    const w = edicaoWagr(p), m = manuelNaProva(p, ano);
    return { id: p.id, ini: semData2027(p) ? null : p.ini, nome: p.nome, circ: D.circuitos[p.circ]?.nome ?? p.circ, local: p.local + (p.regiao ? " · " + p.regiao : ""),
      forca: w ? w.power : null, jogadores: w ? w.jogadores : null, anoForca: w ? w.ano : null,
      esc: m?.esc ?? null, marca: m?.marca ?? null, cor: m?.cor, metros: m?.metros ?? null, par: m?.par ?? null, sdPar: m?.sdPar ?? null, nota: m?.nota ?? null, anoDist: m?.ano ?? null, p };
  });
  if (!rows.length) return <EmptyState size="sm" message="Sem provas do WAGR neste filtro." />;
  return (
    <>
      <p className="pv-nota">As provas da lista que contam para o WAGR, da mais curta para a mais comprida no escalão do Manuel em {ano}. «Força» = a força do campo de jogadores
        na última edição que está na lista do WAGR (quanto mais alta, mais pontos dá); «Jog.» = quantos jogadores do ranking lá estiveram. Nos internacionais os metros são os
        da edição indicada; sem distância conhecida a prova fica no fim. Toca numa prova para a abrir.</p>
      <TabelaOrd<LinhaWagr> rows={rows} def="metros" cols={[
        { k: "ini", h: "Data", cell: (r) => (r.ini ? fmtDateSpan(r.ini, r.p.fim || r.ini) : <span className="muted">por publicar</span>) },
        { k: "nome", h: "Prova", cell: (r) => <button type="button" className="pv-ir" onClick={() => irPara(r.id)}>{r.nome}</button> },
        { k: "circ", h: "Circuito", cell: (r) => <CircNome circ={r.p.circ} nome={r.circ} /> },
        { k: "local", h: "Local", td: () => "pv-quebra muted", cell: (r) => r.local },
        { k: "forca", h: "Força", r: true, title: "Força do campo de jogadores na última edição na lista do WAGR", cell: (r) => (r.forca != null ? <><b>{fmtNum(r.forca)}</b> <span className="muted">({r.anoForca})</span></> : "") },
        { k: "jogadores", h: "Jog.", r: true, title: "Jogadores do ranking WAGR nessa edição", cell: (r) => r.jogadores ?? "" },
        { k: "esc", h: "Escalão do Manuel", cell: (r) => r.esc || <span className="muted">a confirmar</span> },
        { k: "marca", h: "Marca", cell: (r) => (r.marca ? (r.p.marcas ? <MarcaP nome={r.marca} cor={r.cor} /> : r.marca) : "") },
        { k: "metros", h: "Metros", r: true, cell: (r) => (r.metros ? <><b>{r.metros}</b>{r.anoDist && <span className="muted"> ({r.anoDist})</span>}</> : r.nota === "9 buracos" ? <span className="muted">9 buracos</span> : "") },
        { k: "par", h: "Par", r: true, cell: (r) => r.par ?? "" },
        { k: "sdPar", h: "SD do par", r: true, title: "SD de quem faz o par nessa marca (rating de homens)", cell: (r) => (r.sdPar != null ? fmtSD(r.sdPar) : "") },
      ]} />
    </>
  );
}
