/**
 * DificuldadeRealView — a vista «Dificuldade real» da /campos (02/12/2026, pedido da Mariana:
 * «faz uma tabela em /campos… TEM QUE SER UMA COISA FIDEDIGNA»).
 *
 * Duas partes, cada uma com «Este campo» e «Todos os campos»:
 * - **Portugal · FPG** — para cada marca (campo + tee + sexo), quanto o SD sai abaixo (−) ou acima (+)
 *   do que o handicap faz esperar, com o intervalo de confiança, o mesmo número sem os jogadores da
 *   casa e o estado («Confirmado», «Efeito dos sócios», …).
 * - **USKids** — sem handicap nem CR/Slope: pancadas a mais ou a menos do que a marca média do
 *   escalão, comparando cada miúdo consigo próprio (pedido dela no mesmo dia: «TEMOS MUITOS TORNEIOS
 *   USKIDS DE ANOS ANTERIORES NESTE CAMPO… PORQUE É QUE A ANALISE NAO É FEITA?»).
 * Dados e regras: src/data/camposDificuldade.ts e scripts/dificuldade-campos/ (LEIA-ME). Só se
 * pinta de verde/vermelho o que está confirmado.
 */
import { useMemo, useState } from "react";
import { useJson } from "../../hooks/useJson";
import { useSort } from "../../hooks/useSort";
import SortableHdr from "../../ui/SortableHdr";
import TabRow from "../../ui/TabRow";
import KpiCard from "../../ui/KpiCard";
import SectionTitle from "../../ui/SectionTitle";
import SexBadge from "../../ui/SexBadge";
import TeeSwatch from "../../ui/TeeSwatch";
import LoadingState from "../../ui/LoadingState";
import ErrorState from "../../ui/ErrorState";
import EmptyState from "../../ui/EmptyState";
import FilterPillRow from "../../ui/FilterPillRow";
import SearchInput from "../../ui/SearchInput";
import { ToggleChip } from "../../ui/FilterField";
import { MUTED } from "../../ui/tableCells";
import { toneClass } from "../../utils/scoreDisplay";
import { fmtSignTipo, fmtDatePt } from "../../utils/format";
import { jardasParaMetros } from "../../utils/jardas";
import { chaveCampo, chavesDoMesmoCampo } from "../../utils/chaveCampo";
import type { SexFilter } from "../../data/types";
import {
  URL_CAMPOS_DIFICULDADE_HCP, faixaHcpClara, type CamposDificuldadeHcp,
  URL_CAMPOS_DIFICULDADE, URL_CAMPOS_DIFICULDADE_USKIDS, ESTADOS, compararMarcas, filtrarMarcas, teesPresentes,
  compararMarcasUskids, filtrarMarcasUskids, escaloesPresentes,
  type CamposDificuldade, type CamposDificuldadeUskids, type MarcaDificuldade, type MarcaUskids, type ChaveOrdem, type ChaveOrdemUskids,
} from "../../data/camposDificuldade";

const ef1 = (x: number | null) => (x == null ? MUTED : fmtSignTipo(x, 1));
const intervalo = (lo: number | null, hi: number | null) => (lo != null && hi != null ? `${fmtSignTipo(lo, 1)} a ${fmtSignTipo(hi, 1)}` : "—");
const linkCampo = (key: string, onOpenCourse: (key: string) => void) => (ev: React.MouseEvent) => {
  if (!ev.ctrlKey && !ev.metaKey && !ev.shiftKey && ev.button === 0) { ev.preventDefault(); onOpenCourse(key); }
};
const Estado = ({ e }: { e: keyof typeof ESTADOS }) => <span className={`p p-sm ${ESTADOS[e].cls}`} title={ESTADOS[e].title}>{ESTADOS[e].label}</span>;

/* ── Por nível de handicap (todos os HCP) ───────────────────────────────────────────────────── */

/** «Por nível de handicap»: no campo, o SD de cada jogador face ao SD dele próprio nos outros campos,
 *  por faixa de HI (02/12/2026, ela: «põe essa análise do Fojo na aba Dificuldade»). */
function PorNivelHandicap({ courseKey, dados }: { courseKey: string | null; dados: CamposDificuldadeHcp | null }) {
  const campo = courseKey && dados ? dados.campos[courseKey] : null;
  if (!dados || !campo) return null;
  const faixas = dados.faixas.filter((f) => campo.faixas[f.key]);
  return (
    <div className="mt-12">
      <SectionTitle size="sm" icon="🎚️" sub="cálculo nosso">Por nível de handicap</SectionTitle>
      <p className="muted mb-8">
        Cada volta de 18 buracos neste campo comparada com o <b>próprio jogador</b> nos outros campos (voltas de 18 buracos a ±{Math.round(dados.janelaDias / 30)} meses,
        pelo menos {dados.minOutras}): <b>negativo = aqui faz SD melhores do que costuma</b>. Todos os handicaps (a tabela de cima só usa HI ≤ 10), desde {fmtDatePt(dados.desde)},
        voltas dos jogadores que o site segue (registos de handicap da FPG). Só tem cor a diferença com 5 ou mais jogadores e mais de 2 erros-padrão longe do zero.
        Não separa os sócios do clube, que conhecem o campo.
      </p>
      <div className="u-ox-auto">
        <table className="dtable dt-compact">
          <thead><tr><th>Faixa</th><th className="r">Voltas</th><th className="r">Jogadores</th><th className="r" title="SD face ao costume do jogador (pancadas de SD)">Diferença</th><th className="r" title="Erro-padrão, pelos jogadores">± erro</th><th className="r" title="Voltas com SD melhor do que o costume do jogador">Melhor do que costuma</th></tr></thead>
          <tbody>
            {faixas.map((f) => {
              const x = campo.faixas[f.key];
              return (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  <td className="r">{x.voltas}</td>
                  <td className="r">{x.jogadores}</td>
                  <td className={"r fw-700 " + (faixaHcpClara(x) ? toneClass(x.dif) : "")}>{fmtSignTipo(x.dif, 1)}</td>
                  <td className="r">{x.ep == null ? MUTED : x.ep.toFixed(1)}</td>
                  <td className="r">{x.melhorPct}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Portugal · FPG ─────────────────────────────────────────────────────────────────────────── */

function TabelaMarcas({ marcas, courseKey, mostrarCampo, onOpenCourse, minSemCasa, teeDestacado }: {
  marcas: MarcaDificuldade[]; courseKey: string | null; mostrarCampo: boolean; onOpenCourse: (key: string) => void;
  /** Abaixo deste nº de voltas de jogadores de fora o efeito «sem os da casa» não se mostra. */
  minSemCasa: number;
  /** O tee do Manuel na prova (no detalhe de um torneio): a linha de rapazes dele fica destacada. */
  teeDestacado?: string | null;
}) {
  const { sortKey, sortDir, toggleSort } = useSort<ChaveOrdem>("ef", "asc", { campo: "asc", n: "desc", jogadores: "desc", provas: "desc" });
  const linhas = useMemo(() => [...marcas].sort((a, b) => compararMarcas(a, b, sortKey, sortDir === "asc" ? 1 : -1)), [marcas, sortKey, sortDir]);
  const H = (k: ChaveOrdem, label: string, title?: string) => <SortableHdr k={k} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} title={title}>{label}</SortableHdr>;
  if (!linhas.length) return <EmptyState size="sm" message="Nenhuma marca com estes filtros" />;
  return (
    <div className="u-ox-auto">
      <table className="dtable dt-compact">
        <thead>
          <tr>
            {mostrarCampo && H("campo", "Campo")}
            {H("tee", "Marca", "Tee e distância")}
            {H("sx", "Sexo")}
            <th title="Course Rating / Slope da marca">CR / Slope</th>
            {H("ef", "Efeito no SD", "Quanto o SD sai abaixo (−) ou acima (+) do handicap de cada jogador nesta marca")}
            {H("ic", "Intervalo 95 %", "Entre que valores está o efeito, com 95 % de confiança (bootstrap por prova)")}
            {H("semCasa", "Sem os da casa", "O mesmo efeito sem os jogadores que fazem lá ≥ 40 % das suas voltas")}
            {H("n", "Voltas")}
            {H("jogadores", "Jogadores")}
            {H("provas", "Torneios", "Torneios · em quantos o campo jogou abaixo (↓) e acima (↑) do handicap")}
            {H("estado", "Estado")}
          </tr>
        </thead>
        <tbody>
          {linhas.map((m) => (
            <tr key={m.key + "|" + m.tee + "|" + m.sx + "|" + m.cr + "/" + m.slope} className={(mostrarCampo && m.key === courseKey) || (teeDestacado && m.sx === "M" && m.tee.toLowerCase() === teeDestacado.toLowerCase()) ? "row-selected" : undefined}>
              {mostrarCampo && <td><a href={`/campos/${m.key}?view=dificuldade`} onClick={linkCampo(m.key, onOpenCourse)}>{m.campo}</a></td>}
              <td className="nowrap"><TeeSwatch tee={m.tee} size="md" /> {m.tee} <span className="muted">{m.metros ? `${m.metros} m` : ""}</span></td>
              <td><SexBadge sex={m.sx} /></td>
              <td className="nowrap" title={m.ratingActual ? "Rating actual da marca" : "Rating de antes de um re-rating: estas voltas medem-se face a ele"}>
                {m.cr != null ? m.cr.toFixed(1) : "—"} / {m.slope ?? "—"}{!m.ratingActual && <span className="muted"> antigo</span>}
              </td>
              <td className={"nowrap fw-700 " + (m.estado === "confirmado" ? toneClass(m.ef) : "")}>{ef1(m.ef)}</td>
              <td className="nowrap muted">{intervalo(m.icLo, m.icHi)}</td>
              <td className="nowrap">{m.nSemCasa >= minSemCasa ? ef1(m.efSemCasa) : MUTED} <span className="muted">{m.nSemCasa ? `(${m.nSemCasa})` : ""}</span></td>
              <td>{m.n}</td>
              <td>{m.jogadores}</td>
              <td className="nowrap">{m.provas} <span className="muted">{m.provasAbaixo}↓ {m.provasAcima}↑</span></td>
              <td><Estado e={m.estado} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PortugalView({ courseKey, courseName, sexFilter, onOpenCourse }: {
  courseKey: string | null; courseName: string | null; sexFilter: SexFilter; onOpenCourse: (key: string) => void;
}) {
  const { data, loading, error } = useJson<CamposDificuldade>(URL_CAMPOS_DIFICULDADE);
  const hcp = useJson<CamposDificuldadeHcp>(URL_CAMPOS_DIFICULDADE_HCP);
  const [vista, setVista] = useState<"campo" | "todos">("campo");
  const [tee, setTee] = useState<string[]>([]);
  const [soConfirmados, setSoConfirmados] = useState(false);
  const [comPoucos, setComPoucos] = useState(false);
  const doCampo = useMemo(() => (data ? filtrarMarcas(data.marcas, { courseKey, sexo: sexFilter, comPoucosDados: true }) : []), [data, courseKey, sexFilter]);
  const todas = useMemo(() => (data ? filtrarMarcas(data.marcas, { sexo: sexFilter, tee: tee[0] ?? null, soConfirmados, comPoucosDados: comPoucos }) : []), [data, sexFilter, tee, soConfirmados, comPoucos]);
  const tees = useMemo(() => (data ? teesPresentes(data.marcas.filter((m) => sexFilter === "ALL" || m.sx === sexFilter)) : []), [data, sexFilter]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!data) return <EmptyState message="Ainda não há dados da dificuldade real" />;
  const c = data.criterios;
  const janela = `${data.janela[0]}–${data.janela[data.janela.length - 1]}`;
  return (
    <>
      <p className="muted mb-8">
        Quanto o SD sai, em média, <b>abaixo (−)</b> ou <b>acima (+)</b> do que o handicap de cada jogador faz esperar nesta marca.
        Cada volta compara-se com o nível do <b>próprio jogador nesse ano</b> (nas outras voltas dele), e desconta-se a época do ano e o tipo de prova
        (Stableford de clube, Medal, Gross, provas de jovens). Negativo = é mais fácil fazer SD baixos do que o rating diz; positivo = mais difícil.
        Voltas de jogadores com HI ≤ {c.maxHi}, {janela}, actualizado a {fmtDatePt(data.geradoEm)}.
        Só fica verde ou vermelho o que está <b>confirmado</b>: pelo menos {c.minVoltas} voltas, {c.minProvas} torneios e {c.minJogadores} jogadores; o intervalo de 95 %
        não apanha o zero (o erro-padrão é o maior de duas reamostragens, por torneio e por jogador, e com poucos torneios o intervalo alarga — t de Student)
        e passa a correcção para as muitas marcas testadas ao mesmo tempo; nenhum torneio com {Math.round(c.maxPesoProva * 100)} % das voltas nem jogador com {Math.round(c.maxPesoJogador * 100)} %,
        e a diferença aguenta-se sem o torneio com mais voltas; e mantém-se sem os jogadores da casa (do clube; nas ilhas, quem lá vive), com pelo menos {c.minVoltasSemCasa} voltas deles.
        Nas ilhas quase todos os jogadores são de lá: várias marcas da Madeira ficam «sem jogadores de fora» — não há voltas de visitantes que chegue para separar o campo de quem o conhece.
        Uma marca re-ratada a meio aparece em duas linhas, cada uma com o seu rating. Rapazes e raparigas medem-se cada um na sua escala: não se comparam entre si.
      </p>
      <div className="kpi-row">
        <KpiCard size="xs" label="Voltas" value={data.totais.voltas.toLocaleString("pt-PT")} />
        <KpiCard size="xs" label="Jogadores" value={data.totais.jogadores} />
        <KpiCard size="xs" label="Torneios" value={data.totais.provas.toLocaleString("pt-PT")} />
        <KpiCard size="xs" label="Marcas" value={data.totais.marcas} />
        <KpiCard size="xs" label="Confirmadas" value={data.marcas.filter((m) => m.estado === "confirmado").length} />
      </div>
      <TabRow variant="under" active={vista} onChange={setVista} tabs={[
        { key: "campo", label: `${courseName ? `Este campo · ${courseName}` : "Este campo"} (${doCampo.length})` },
        { key: "todos", label: `Todos os campos (${todas.length})` },
      ]} />
      {vista === "campo" ? (
        <>
          {doCampo.length
            ? <TabelaMarcas minSemCasa={c.minVoltasSemCasa} marcas={doCampo} courseKey={courseKey} mostrarCampo={false} onOpenCourse={onOpenCourse} />
            : <EmptyState size="sm" message={data.marcas.some((m) => m.key === courseKey)
                ? `Este campo não tem voltas suficientes na análise (HI ≤ ${c.maxHi}, ${janela})`
                : "Este campo não está na análise de Portugal (só campos de Portugal, com as voltas da FPG) — ver o separador USKids"} />}
          <PorNivelHandicap courseKey={courseKey} dados={hcp.data} />
        </>
      ) : (
        <>
          <div className="filter-pill-row">
            <FilterPillRow inline single label="Tee:" items={tees.map((t) => ({ key: t, label: <><TeeSwatch tee={t} /> {t}</> }))} active={tee} onChange={setTee} />
            <ToggleChip checked={soConfirmados} onChange={setSoConfirmados} label="Só confirmados" />
            <ToggleChip checked={comPoucos} onChange={setComPoucos} label="Com poucos dados" title="Mostrar também as marcas com menos de 20 voltas, 3 provas ou 8 jogadores" />
          </div>
          <TabelaMarcas minSemCasa={c.minVoltasSemCasa} marcas={todas} courseKey={courseKey} mostrarCampo onOpenCourse={onOpenCourse} />
        </>
      )}
    </>
  );
}

/* ── USKids (pancadas) ──────────────────────────────────────────────────────────────────────── */

function TabelaUskids({ marcas, mostrarCampo, chaveDoCampo, minSemCasa }: { marcas: MarcaUskids[]; mostrarCampo: boolean; chaveDoCampo: string | null; minSemCasa: number }) {
  const { sortKey, sortDir, toggleSort } = useSort<ChaveOrdemUskids>("ef", "asc", { campo: "asc", escalao: "asc", n: "desc", jogadores: "desc", provas: "desc" });
  const linhas = useMemo(() => [...marcas].sort((a, b) => compararMarcasUskids(a, b, sortKey, sortDir === "asc" ? 1 : -1)), [marcas, sortKey, sortDir]);
  const H = (k: ChaveOrdemUskids, label: string, title?: string) => <SortableHdr k={k} sortKey={sortKey} sortDir={sortDir} onSort={toggleSort} title={title}>{label}</SortableHdr>;
  if (!linhas.length) return <EmptyState size="sm" message="Nenhuma marca com estes filtros" />;
  return (
    <div className="u-ox-auto">
      <table className="dtable dt-compact">
        <thead>
          <tr>
            {mostrarCampo && H("campo", "Campo")}
            {H("escalao", "Escalão")}
            {H("serie", "Torneio", "A série do torneio e os anos: o mesmo campo num «major» (Holiday Classic…) e numa prova local são linhas diferentes")}
            {H("jardas", "Distância", "Jardas do escalão nesse campo (as edições variam um pouco)")}
            {H("ef", "Pancadas", "Pancadas a mais (+) ou a menos (−) do que a marca média do escalão, para o mesmo miúdo")}
            {H("ic", "Intervalo 95 %", "Entre que valores está o efeito, com 95 % de confiança (bootstrap por torneio)")}
            {H("semCasa", "Sem os da casa", "O mesmo efeito sem os miúdos que fazem lá ≥ 40 % das suas voltas")}
            {H("n", "Voltas")}
            {H("jogadores", "Jogadores")}
            {H("provas", "Torneios", "Torneios · em quantos o campo jogou abaixo (↓) e acima (↑) do esperado")}
            {H("estado", "Estado")}
          </tr>
        </thead>
        <tbody>
          {linhas.map((m) => {
            const dist = m.jardasDe == null ? "—" : m.jardasDe === m.jardasAte ? `${m.jardasDe} jd` : `${m.jardasDe}–${m.jardasAte} jd`;
            const metros = m.jardasDe == null ? "" : m.jardasDe === m.jardasAte ? `${jardasParaMetros(m.jardasDe)} m` : `${jardasParaMetros(m.jardasDe)}–${jardasParaMetros(m.jardasAte ?? m.jardasDe)} m`;
            const tit = [m.outrosNomes.length ? `Também: ${m.outrosNomes.join(" · ")}` : "", `Anos: ${m.anos.join(", ")}`, ...m.torneios.map((t) => `${t.nome} (${t.n})`)].filter(Boolean).join("\n");
            return (
              <tr key={m.campoKey + "|" + m.escalao + "|" + m.jardasDe + "|" + m.serie} className={mostrarCampo && chaveDoCampo && chavesDoMesmoCampo(m.campoKey, chaveDoCampo) ? "row-selected" : undefined}>
                {mostrarCampo && <td className="nowrap" title={tit}>{m.campo}</td>}
                <td className="nowrap" title={mostrarCampo ? undefined : tit}><SexBadge sex={m.sx} /> {m.escalao}</td>
                <td className="nowrap" title={tit}>{m.serie} <span className="muted">{m.anos.length > 1 ? `${m.anos[0]}–${m.anos[m.anos.length - 1]}` : m.anos[0]}</span></td>
                <td className="nowrap">{dist} <span className="muted">{metros}</span></td>
                <td className={"nowrap fw-700 " + (m.estado === "confirmado" ? toneClass(m.ef) : "")}>{ef1(m.ef)}</td>
                <td className="nowrap muted">{intervalo(m.icLo, m.icHi)}</td>
                <td className="nowrap">{m.nSemCasa >= minSemCasa ? ef1(m.efSemCasa) : MUTED} <span className="muted">{m.nSemCasa ? `(${m.nSemCasa})` : ""}</span></td>
                <td>{m.n}</td>
                <td>{m.jogadores}</td>
                <td className="nowrap">{m.provas} <span className="muted">{m.provasAbaixo}↓ {m.provasAcima}↑</span></td>
                <td><Estado e={m.estado} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function UskidsView({ courseName, sexFilter }: { courseName: string | null; sexFilter: SexFilter }) {
  const { data, loading, error } = useJson<CamposDificuldadeUskids>(URL_CAMPOS_DIFICULDADE_USKIDS);
  const [vista, setVista] = useState<"campo" | "todos">("campo");
  const [esc, setEsc] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [soConfirmados, setSoConfirmados] = useState(false);
  const [comPoucos, setComPoucos] = useState(false);
  const chave = courseName ? chaveCampo(courseName) : null;
  const doCampo = useMemo(() => (data && chave ? filtrarMarcasUskids(data.marcas, { chaveDoCampo: chave, sexo: sexFilter, comPoucosDados: true }, chavesDoMesmoCampo) : []), [data, chave, sexFilter]);
  const todas = useMemo(() => (data ? filtrarMarcasUskids(data.marcas, { sexo: sexFilter, escalao: esc[0] ?? null, texto, soConfirmados, comPoucosDados: comPoucos }, chavesDoMesmoCampo) : []), [data, sexFilter, esc, texto, soConfirmados, comPoucos]);
  const escaloes = useMemo(() => (data ? escaloesPresentes(data.marcas.filter((m) => sexFilter === "ALL" || m.sx === sexFilter)) : []), [data, sexFilter]);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;
  if (!data) return <EmptyState message="Ainda não há dados da USKids" />;
  const c = data.criterios;
  return (
    <>
      <p className="muted mb-8">
        A USKids não usa handicap nem publica CR/Slope para as distâncias dos escalões, por isso aqui a medida é em <b>pancadas</b>:
        quantas pancadas o mesmo miúdo faz a mais <b>(+)</b> ou a menos <b>(−)</b> nesta marca do que na marca média
        do seu escalão, comparando-o com as outras voltas dele <b>no mesmo ano e escalão</b>. Desconta-se o que os miúdos melhoram ao longo do ano
        (uma taxa por escalão). Uma marca é campo + distância do escalão + <b>torneio</b>: o mesmo campo num «major» (Holiday Classic, Mundial…)
        e numa prova local são linhas diferentes, porque o torneio conta — o número de um major inclui a época, a preparação do campo e a pressão.
        O nível dos jogadores do field <b>não</b> entra no número: cada miúdo só é comparado consigo próprio, por isso um major cheio de miúdos melhores
        não sai mais fácil nem mais difícil por isso. Só se comparam marcas do mesmo escalão. Voltas de 18 buracos, {data.anos[0]}–{data.anos[data.anos.length - 1]},
        actualizado a {fmtDatePt(data.geradoEm)}. Mesmos critérios de «confirmado» que em Portugal ({c.minVoltas} voltas, {c.minProvas} torneios, {c.minJogadores} jogadores,
        intervalo de 95 % sem o zero com correcção para as muitas marcas, aguenta-se sem o torneio com mais voltas). Desconta-se o mês (a estação do ano) e o que os miúdos
        melhoram ao longo do ano; as provas que são sempre no mesmo mês (Holiday Classic em Dezembro, Mundiais em Agosto) só ficam confirmadas se derem o mesmo com uma segunda
        maneira de fazer essa conta (a época de Setembro a Agosto) — senão ficam «depende das contas».
        Os dados são os fields completos guardados no disco (sem pedidos à USKids); como a fonte não dá o nº de membro de cada inscrito, os miúdos ligam-se entre torneios
        pelo nome e pela terra — nos miúdos com nº de membro conhecido isso junta dois miúdos diferentes em {data.identidade ? `${data.identidade.taxaHomonimos} %` : "—"} dos casos.
      </p>
      <div className="kpi-row">
        <KpiCard size="xs" label="Voltas" value={data.totais.voltas.toLocaleString("pt-PT")} />
        <KpiCard size="xs" label="Jogadores" value={data.totais.jogadores.toLocaleString("pt-PT")} />
        <KpiCard size="xs" label="Torneios" value={data.totais.provas.toLocaleString("pt-PT")} />
        <KpiCard size="xs" label="Marcas" value={data.totais.marcasNaTabela.toLocaleString("pt-PT")} sub={`com ≥ ${c.minVoltasNaTabela} voltas`} />
        <KpiCard size="xs" label="Confirmadas" value={data.marcas.filter((m) => m.estado === "confirmado").length} />
      </div>
      <TabRow variant="under" active={vista} onChange={setVista} tabs={[
        { key: "campo", label: `${courseName ? `Este campo · ${courseName}` : "Este campo"} (${doCampo.length})` },
        { key: "todos", label: `Todos os campos (${todas.length})` },
      ]} />
      {vista === "campo" ? (
        doCampo.length
          ? <TabelaUskids minSemCasa={c.minVoltasSemCasa} marcas={doCampo} mostrarCampo={false} chaveDoCampo={chave} />
          : <EmptyState size="sm" message="Este campo não aparece nos torneios USKids com voltas suficientes (≥ 10 voltas de 18 buracos numa distância)" />
      ) : (
        <>
          <div className="filter-pill-row">
            <SearchInput value={texto} onChange={setTexto} placeholder="Campo ou torneio…" />
            <FilterPillRow inline single label="Escalão:" items={escaloes.map((e) => ({ key: e, label: e }))} active={esc} onChange={setEsc} />
            <ToggleChip checked={soConfirmados} onChange={setSoConfirmados} label="Só confirmados" />
            <ToggleChip checked={comPoucos} onChange={setComPoucos} label="Com poucos dados" title="Mostrar também as marcas com menos de 20 voltas, 3 torneios ou 8 jogadores" />
          </div>
          <TabelaUskids minSemCasa={c.minVoltasSemCasa} marcas={todas} mostrarCampo chaveDoCampo={chave} />
        </>
      )}
    </>
  );
}

/* ── No detalhe de um torneio (aba «📊 Dificuldade», via useCampoTabs) ─────────────────────────── */

/**
 * As marcas do campo de uma prova: em Portugal pela chave do campo; fora (campos «away-…» ou sem chave)
 * as linhas USKids pelo nome. `tem` = há alguma linha — a aba só aparece nesse caso (pedido dela,
 * 02/12/2026: «em todas as provas, uskids e FPG e major se houver info»). Os ficheiros só se pedem
 * quando o campo da prova já é conhecido, e cada um uma vez por sessão (cache do useJson).
 */
export function useDificuldadeDoCampo(courseKey: string | null, courseNames: string[]) {
  const nomes = courseNames.filter(Boolean);
  const fora = courseKey ? courseKey.startsWith("away-") : nomes.length > 0;
  const pt = useJson<CamposDificuldade>(courseKey && !fora ? URL_CAMPOS_DIFICULDADE : null);
  const hcp = useJson<CamposDificuldadeHcp>(courseKey && !fora ? URL_CAMPOS_DIFICULDADE_HCP : null);
  const us = useJson<CamposDificuldadeUskids>(fora && nomes.length ? URL_CAMPOS_DIFICULDADE_USKIDS : null);
  const chaveNomes = nomes.join("|");
  return useMemo(() => {
    if (!fora) {
      const marcas = pt.data && courseKey ? filtrarMarcas(pt.data.marcas, { courseKey, sexo: "ALL", comPoucosDados: true }) : [];
      const temHcp = !!(courseKey && hcp.data?.campos[courseKey]);
      return { fonte: "pt" as const, pt: pt.data, hcp: hcp.data, marcasPt: marcas, us: null, marcasUs: [] as MarcaUskids[], tem: marcas.length > 0 || temHcp };
    }
    // Uma prova pode ter vários campos («PGA National – Fazio, … – Match, … – Palmer»): junta-se as linhas de todos.
    const vistos = new Set<MarcaUskids>();
    const marcas: MarcaUskids[] = [];
    if (us.data) for (const n of chaveNomes.split("|").filter(Boolean)) {
      for (const m of filtrarMarcasUskids(us.data.marcas, { chaveDoCampo: chaveCampo(n), sexo: "ALL", comPoucosDados: true }, chavesDoMesmoCampo)) {
        if (!vistos.has(m)) { vistos.add(m); marcas.push(m); }
      }
    }
    return { fonte: "uskids" as const, pt: null, hcp: null, marcasPt: [] as MarcaDificuldade[], us: us.data, marcasUs: marcas, tem: marcas.length > 0 };
  }, [fora, pt.data, hcp.data, us.data, courseKey, chaveNomes]);
}

/** A aba «📊 Dificuldade» de uma prova: só o campo dela, com o escalão/tee da prova em destaque. */
export function DificuldadeNaProva({ courseKey, courseNames, escalao, tee }: {
  courseKey: string | null;
  /** Nome(s) do campo da prova (uma prova USKids pode ter vários). */
  courseNames: string[];
  /** Escalão da prova (USKids: «Boys 12») — filtra as linhas, com a opção de ver todos. */
  escalao?: string | null;
  /** Tee da prova (Portugal) — a linha dele fica destacada. */
  tee?: string | null;
}) {
  const d = useDificuldadeDoCampo(courseKey, courseNames);
  const [todos, setTodos] = useState(false);
  const linhasUs = useMemo(() => (escalao && !todos ? d.marcasUs.filter((m) => m.escalao === escalao) : d.marcasUs), [d.marcasUs, escalao, todos]);
  const href = courseKey ? `/campos/${courseKey}?view=dificuldade` : null;
  if (!d.tem) return <EmptyState size="sm" message="Não há dados de dificuldade para este campo" />;
  const ver = href && <> <a href={href}>Ver a análise completa e os outros campos ↗</a></>;
  if (d.fonte === "pt" && d.pt) {
    return (
      <div className="mt-8">
        <p className="muted mb-8">
          Quanto o SD sai, em média, abaixo (−) ou acima (+) do handicap de cada jogador em cada marca deste campo, comparando cada volta com o nível
          do próprio jogador nesse ano (voltas de HI ≤ {d.pt.criterios.maxHi}, {d.pt.janela[0]}–{d.pt.janela[d.pt.janela.length - 1]}). Só tem cor o que está confirmado.
          {tee ? <> A marca do Manuel na prova ({tee}) está destacada.</> : null}{ver}
        </p>
        {d.marcasPt.length
          ? <TabelaMarcas marcas={d.marcasPt} courseKey={courseKey} mostrarCampo={false} onOpenCourse={() => undefined} minSemCasa={d.pt.criterios.minVoltasSemCasa} teeDestacado={tee} />
          : <EmptyState size="sm" message={`Sem voltas suficientes de HI ≤ ${d.pt.criterios.maxHi} neste campo`} />}
        <PorNivelHandicap courseKey={courseKey} dados={d.hcp} />
      </div>
    );
  }
  if (!d.us) return null;
  return (
    <div className="mt-8">
      <p className="muted mb-8">
        Pancadas a mais (+) ou a menos (−) do que na marca média do escalão, para o mesmo miúdo (comparado com as outras voltas dele no mesmo ano),
        em cada distância e torneio jogados neste campo (USKids, voltas de 18 buracos). Só tem cor o que está confirmado.{ver}
      </p>
      {escalao && d.marcasUs.some((m) => m.escalao !== escalao) && (
        <div className="filter-pill-row">
          <ToggleChip checked={todos} onChange={setTodos} label="Todos os escalões" title={`Por omissão só o escalão da prova (${escalao})`} />
        </div>
      )}
      {linhasUs.length
        ? <TabelaUskids marcas={linhasUs} mostrarCampo={new Set(linhasUs.map((m) => m.campoKey)).size > 1} chaveDoCampo={null} minSemCasa={d.us.criterios.minVoltasSemCasa} />
        : <EmptyState size="sm" message={`Sem dados do escalão ${escalao} neste campo — ver «Todos os escalões»`} />}
    </div>
  );
}

/* ── A vista ────────────────────────────────────────────────────────────────────────────────── */

export default function DificuldadeRealView({ courseKey, courseName, sexFilter, onOpenCourse }: {
  courseKey: string | null; courseName: string | null; sexFilter: SexFilter; onOpenCourse: (key: string) => void;
}) {
  // Campos de fora (away-…) abrem na USKids; os de Portugal na análise da FPG.
  const [fonte, setFonte] = useState<"pt" | "uskids">(courseKey?.startsWith("away-") ? "uskids" : "pt");
  return (
    <div className="mt-8">
      <SectionTitle icon="📊" right={
        <TabRow active={fonte} onChange={setFonte} tabs={[
          { key: "pt", label: "Portugal · FPG", title: "Face ao handicap e ao CR/Slope oficiais (voltas da FPG)" },
          { key: "uskids", label: "USKids", title: "Em pancadas, comparando cada miúdo consigo próprio" },
        ]} />
      }>
        Dificuldade real das marcas
      </SectionTitle>
      {fonte === "pt"
        ? <PortugalView courseKey={courseKey} courseName={courseName} sexFilter={sexFilter} onOpenCourse={onOpenCourse} />
        : <UskidsView courseName={courseName} sexFilter={sexFilter} />}
    </div>
  );
}
