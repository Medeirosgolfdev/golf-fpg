/**
 * src/pages/fpg/fpgCourseTab.tsx — a aba «⛳ O campo» do detalhe de torneio
 * (26/10/2026, pedido da Mariana na Taça Presidente: «não dizes qual é o campo
 * nem temos um tab com os resultados do Manuel neste campo… no fundo o que já
 * temos em /campos»).
 *
 * Desde 04/11/2026 vive no `TournamentDetail` — aparece em TODAS as páginas de
 * torneio (FPG, Drive, MAJOR, França, Espanha, USKids…) sempre que o campo da
 * prova é conhecido na lista de campos («quero que o campo exista sempre que
 * for conhecido»). Campo desconhecido = sem aba.
 *
 * Mostra o MESMO «Como jogou» da /campos (`CourseComoJogou`: recordes por tee,
 * quem jogou por tee e a média por buraco do Manuel). Para decidir se a aba
 * existe carregam-se só os campos (master + away, sem o course-players); o
 * «quem jogou» (~10 MB) vem pelo `CoursesGate withPlayers` só ao abrir a aba.
 * Também para provas que ainda não se jogaram: o campo resolve-se pelo nome.
 *
 * Desde 11/11/2026 («O campo e previsão são abas que eu quero que apareçam» →
 * «Sim, constrói»): quando o campo NÃO está na lista e a prova é de fora, as duas
 * abas montam-se do CARTÃO da própria prova (`data/campoDoCartao.ts`: par, metros
 * e SI por buraco, CR e Slope quando a fonte os dá) — com as mesmas peças
 * (CourseHeroCard, PrevisaoTab). Sem «Como jogou»: ninguém nosso lá jogou.
 */
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Course, Tee } from "../../data/types";
import type { Tournament } from "../../data/fpgTypes";
import type { FpgAdmissions } from "../../data/nacional2026Loader";
import { resolveCourseTee, type ResolvedCourse, type FieldTorneio as ProvaUskids } from "../../data/uskids/campoDoHistorico";
import type { MHSlim } from "../../data/uskids/memberHistory";
import type { JogadorNoTee } from "../kids/PrevisaoTab";
import { useFedBirthdates, useFedGenders, useFedHcp } from "../../ui/InscricoesComponents";
import { formatPlayerName } from "../../utils/playerUtils";
import { normName } from "../../utils/normName";
import { CoursesGate, useCourses } from "../../context/CoursesContext";
import { canonicalCourseName, resolveCourseKeyByName } from "../../utils/courseAliases";
import { norm, escalaoAtDate, todayIso } from "../../utils/format";
import { isManuel, MANUEL_DOB } from "../../constants/manuel";
import { tournamentHasManuel } from "../../data/fpgUtils";
import { naoVaiJogar } from "../../ui/circuit/soQuemJoga";
import { teeRuleFor, teeNameFor, parseSubNumber } from "../../utils/teeRegulation";
import { teeDaSede } from "../../data/uskidsVenues";
import { useDificuldadeDoCampo, DificuldadeNaProva } from "../campos/DificuldadeRealView";
import LoadingState from "../../ui/LoadingState";
import CourseHeroCard from "../../ui/CourseHeroCard";
import TeeBars from "../../ui/TeeBars";
import ExtLink from "../../ui/ExternalLink";
import SectionTitle from "../../ui/SectionTitle";
import Select from "../../ui/Select";
import { Tint } from "../../ui/DataStyle";
import { getTeeHex, textOnColor, teeBorder } from "../../utils/teeColors";
import { campoDoCartao, teeInicial } from "../../data/campoDoCartao";
import { teeDoCampo, type CampoDaProva as CampoResolvido } from "../../ui/campoDaProva";

const CourseComoJogou = lazy(() => import("../CamposPage").then((m) => ({ default: m.CourseComoJogou })));
const PrevisaoTab = lazy(() => import("../kids/PrevisaoTab"));

const ckey = (s: string) => norm(canonicalCourseName(s) || s);

/** O campo do torneio no cabeçalho do circuito (`CircuitEntry.course`), para
 *  quando o torneio de um escalão não traz `campo` (MAJOR, fontes de fora). */
export const CampoDoCircuito = createContext<string | undefined>(undefined);

/** A prova aberta no circuito: o id da entrada (numa prova USKids é o código
 *  dela) e o escalão da divisão. Quem o diz é o CircuitShell — o torneio de um
 *  escalão nem sempre traz estas duas coisas. */
export const ProvaDoCircuito = createContext<{ id: string; escalao: string } | null>(null);

/** O histórico USKids, quando a PÁGINA o tem carregado: o Kids 2 o slim inteiro
 *  (~47 MB); a /uskids só os torneios (`uskids-campos-escalao.json`, sem jogadores). Com ele as abas do campo sabem o par e as jardas que cada escalão
 *  jogou (também em provas por disputar, pela edição anterior) e a «🔮 Previsão»
 *  mostra como o field jogou cada buraco. `prova` = a prova e o escalão como o
 *  histórico os conhece, ou null se não for uma prova dele. */
export interface HistoricoUskidsValue {
  mh: MHSlim;
  prova: (t: number, escalao: string) => { torneio: ProvaUskids; escalaoNome: string } | null;
}
export const HistoricoUskids = createContext<HistoricoUskidsValue | null>(null);

/** O valor do HistoricoUskids a partir do histórico (o slim inteiro no Kids 2, ou só os
 *  torneios — `uskids-campos-escalao.json` — na /uskids) e das provas da lista: a prova e o
 *  escalão como o histórico os conhece (o nome do escalão na lista pode não ser o dos
 *  resultados — «Boys 11-12» num JobFile → o igual, senão o `compativel`). Um só sítio
 *  (18/12/2026, ela: «dentro de cada idade há um campo, e todas as abas dessa idade devem
 *  se referir ao mesmo campo»). */
export function historicoUskidsDe(
  mh: MHSlim, torneios: readonly ProvaUskids[], compativel?: (pedido: string, nome: string) => boolean,
): HistoricoUskidsValue {
  return {
    mh,
    prova: (t, escalao) => {
      const torneio = torneios.find(x => x.t === t);
      if (!torneio) return null;
      const com = torneio.escaloes.filter(e => ((e as { jogadores?: unknown[] }).jogadores?.length ?? 0) > 0);
      const esc = com.find(e => e.nome === escalao) ?? (compativel ? com.find(e => compativel(escalao, e.nome)) : undefined);
      return { torneio, escalaoNome: esc?.nome ?? escalao };
    },
  };
}

/** O nome inteiro e cada parte dele: as provas juntam muitas vezes o clube ao
 *  campo («Oeiras Green Valley / Academia Municipal de Golfe»). E «clube - nine-nine»,
 *  a forma que os combos (Santo da Serra «… | Machico Serras») resolvem pelo nome. */
function nomesCandidatos(campo: string): string[] {
  const nome = campo.trim();
  const partes = nome.split(/\s+[/|–—-]\s+|\s*\(|\)\s*|\s*,\s*/).map((s) => s.trim()).filter(Boolean);
  const combo = partes.length === 2 ? [`${partes[0]} - ${partes[1].replace(/\s+/g, "-")}`] : [];
  return [...new Set([nome, ...combo, ...partes])];
}

/** O nome sem as palavras que variam entre fontes («Golf», «Clube», «Resort», «Course»). */
const nucleoDoNome = (s: string) => ckey(s).replace(/\b(golf|golfe|club|clube|resort|course|cc|gc)\b/g, " ").replace(/\s+/g, " ").trim();

/** O campo da lista com este nome (aliases, nome do master, ou uma das partes). Por
 *  fim, pelo núcleo do nome, só quando UM campo da lista casa (20/12/2026: as provas
 *  por disputar do Circuito Portugal Golf só dizem «Morgado» = «Morgado Golf»). */
export function findCourseByName(courses: readonly Course[], campo: string): Course | null {
  const nomes = nomesCandidatos(campo);
  for (const nome of nomes) {
    const key = resolveCourseKeyByName(nome);
    const c = (key && courses.find((x) => x.courseKey === key))
      || courses.find((x) => ckey(x.master.name) === ckey(nome));
    if (c) return c;
  }
  for (const nome of nomes) {
    const k = nucleoDoNome(nome);
    if (!k) continue;
    const hits = courses.filter((x) => nucleoDoNome(x.master.name) === k);
    if (hits.length === 1) return hits[0];
  }
  return null;
}

/** O campo da lista com este nome: `undefined` enquanto se procura, `null` se não está
 *  (ou sem nome). Carrega só os campos (o mesmo `loadCourses` das abas do campo). */
export function useCampoDaLista(campo: string | null | undefined): Course | null | undefined {
  const nome = campo?.trim() || "";
  const [found, setFound] = useState<{ q: string; c: Course | null } | null>(null);
  useEffect(() => {
    if (!nome) return;
    let alive = true;
    import("../../data/courses")
      .then((m) => m.loadCourses())
      .then(({ simCourses }) => { if (alive) setFound({ q: nome, c: findCourseByName(simCourses, nome) }); })
      .catch(() => { if (alive) setFound({ q: nome, c: null }); });
    return () => { alive = false; };
  }, [nome]);
  if (!nome) return null;
  return found?.q === nome ? found.c : undefined;
}

/** A ficha de um campo no tee da prova — a MESMA venha o campo de onde vier (da
 *  lista, da sede, do histórico USKids): o aviso de onde veio, os números e os
 *  buracos; e, quando o campo está na lista, a ligação à página dele e o mesmo
 *  «Como jogou» de lá. */
function FichaDoCampo({ course, tee, nota }: { course: Course; tee: Tee | null; nota?: string }) {
  const { simCourses } = useCourses();
  const navigate = useNavigate();
  const naLista = useMemo(() => simCourses.find((c) => c.courseKey === course.courseKey) ?? null, [simCourses, course.courseKey]);
  // CR/Slope do tee da prova ESTIMADOS → os tees do clube com rating OFICIAL, de onde saem
  // (20/12/2026, Mariana: «mas e os do campo? onde foste buscar para estimar?»).
  const oficiais = useMemo(() => (tee?.ratings?.holes18?.estimado && naLista
    ? naLista.master.tees.filter((t) => { const r = t.ratings?.holes18; return r?.courseRating != null && r.slopeRating != null && !r.estimado; })
    : []), [tee, naLista]);
  return (
    <div className="mt-8">
      {nota && <div className="muted fs-11 mb-8 u-p-6px-10px u-bg-bg-muted u-bd-qpvg4 u-br-radius">⚠ {nota}</div>}
      {tee && <div className="mb-8"><CourseHeroCard course={course} tee={tee} /></div>}
      {oficiais.length > 0 && (
        <div className="mb-8">
          <SectionTitle size="sm" sub={`Os do tee da prova não estão publicados: ${tee?.ratings?.holes18?.estimado}.`}>
            Ratings oficiais dos tees do campo
          </SectionTitle>
          <TeeBars tees={oficiais} />
          {naLista?.master.links.extra?.filter((l) => l.url.includes("ncrdb.usga.org")).map((l) => (
            <div key={l.url} className="fs-11 mt-8"><ExtLink href={l.url}>{l.label} ↗</ExtLink></div>
          ))}
        </div>
      )}
      {naLista && (
        <>
          <div className="muted fs-11 mb-8">
            <a href={`/campos/${naLista.courseKey}?view=manuel`} className="tourn-ext-link" title="Abrir a página do campo"
              onClick={(e) => { e.preventDefault(); navigate(`/campos/${naLista.courseKey}?view=manuel`); }}>
              ⛳ {naLista.master.name} ↗
            </a>{" "}
            — o mesmo «Como jogou» da página do campo.
          </div>
          <Suspense fallback={<LoadingState size="sm" message="A carregar o campo…" />}>
            <CourseComoJogou course={naLista} onSelectPlayer={(fed) => navigate(`/jogadores/${fed}`)} />
          </Suspense>
        </>
      )}
    </div>
  );
}

/** O campo da lista (pela chave), no tee da prova (o mesmo da Previsão) —
 *  sempre, mesmo quando nenhum dos nossos jogou lá e o «Como jogou» fica vazio
 *  (04/11/2026, Spanish Open no San Roque: «este fica vazio»). */
function CampoDaProva({ courseKey, teeId, nota }: { courseKey: string; teeId?: string | null; nota?: string }) {
  const { simCourses } = useCourses();
  const course = useMemo(() => simCourses.find((c) => c.courseKey === courseKey) ?? null, [simCourses, courseKey]);
  const tee = useMemo(() => course?.master.tees.find((t) => t.teeId === teeId)
    ?? course?.master.tees.find((t) => t.sex !== "F") ?? course?.master.tees[0] ?? null, [course, teeId]);
  if (!course) return null;
  return <FichaDoCampo course={course} tee={tee} nota={nota} />;
}

/** Um tee na caixa de escolha: nome, sexo e distância. */
const rotuloTee = (t: Tee) => `${t.teeName}${t.sex === "F" && !/senhoras/i.test(t.teeName) ? " (senhoras)" : ""}${t.distances.total && !t.teeName.includes(" m") ? ` · ${t.distances.total} m` : ""}`;

/** «⛳ O campo» de uma prova cujo campo NÃO está na lista: a ficha montada do
 *  cartão da prova, no tee à escolha. Sem «Como jogou» (ninguém nosso lá jogou). */
function CampoDoCartao({ course, teeId }: { course: Course; teeId: string }) {
  const [sel, setSel] = useState(teeId);
  const tees = course.master.tees;
  const tee = tees.find((t) => t.teeId === sel) ?? tees.find((t) => t.teeId === teeId) ?? tees[0];
  const r = tee.ratings.holes18 ?? tee.ratings.holes9Front;
  const temRatings = r?.courseRating != null && r.slopeRating != null;
  return (
    <div className="mt-8">
      <div className="muted fs-11 mb-8">
        ⓘ Este campo não está na nossa lista de campos — a ficha foi montada a partir do cartão desta prova
        (par e metros por buraco{temRatings ? ", CR e Slope" : "; a fonte não publica CR nem Slope"}).
      </div>
      {tees.length > 1 && (
        <div className="mb-8">
          <Select variant="filter" value={tee.teeId} onChange={setSel} title="Tee">
            {tees.map((t) => <option key={t.teeId} value={t.teeId}>{rotuloTee(t)}</option>)}
          </Select>
        </div>
      )}
      <CourseHeroCard course={course} tee={tee} />
    </div>
  );
}

/** «🔮 Previsão» sobre o campo montado do cartão: o plano por buraco do Manuel
 *  faz-se com o par e os metros; a régua WHS precisa do CR e do Slope (os do
 *  cartão, ou escritos nas caixas quando a fonte não os publica). */
function PrevisaoDoCartao({ course, teeId }: { course: Course; teeId: string }) {
  const resolved = useMemo<ResolvedCourse | null>(() => {
    const tee = course.master.tees.find((t) => t.teeId === teeId);
    if (!tee) return null;
    const r = tee.ratings.holes18;
    const semRatings = !(r?.courseRating != null && r.slopeRating != null);
    return {
      course, tee,
      note: "Campo montado a partir do cartão desta prova (não está na nossa lista de campos)."
        + (semRatings ? " A fonte não publica CR nem Slope — para a régua WHS escrevem-se nas caixas." : ""),
    };
  }, [course, teeId]);
  return (
    <Suspense fallback={<LoadingState size="sm" message="A preparar a previsão…" />}>
      <div className="mt-8"><PrevisaoTab resolved={resolved} /></div>
    </Suspense>
  );
}

/** O tee do campo com este nome — o de homens primeiro (o Manuel). */
function findTee(course: Course, teeName: string): Tee | null {
  const k = norm(teeName);
  const tees = course.master.tees.filter((t) => norm(t.teeName) === k);
  return tees.find((t) => t.sex === "M") ?? tees.find((t) => t.sex !== "F") ?? tees[0] ?? null;
}

/** Um tee da prova com os números do campo da lista (o pill do cabeçalho). */
export interface TeeDaProva { tee: string; sexo: "M" | "F"; metros: number | null; cr: number | null; slope: number | null }

/** Os tees de que se joga a prova, pela regra DELA (`teeRuleFor`), com os metros, o CR e o
 *  Slope do campo da lista (o rating do sexo do separador). Só com regra própria: a tabela
 *  genérica da FPG pelo escalão da prova enganava («Sub 14-23» → Amarelas, e as provas da
 *  Global Junior Golf jogam-se das Brancas — 09/12/2026). `sexo` = o do separador; sem
 *  sexo, os dois. Os escalões são os dos jogadores da prova; sem nenhum, a regra sem
 *  escalão. Vazio enquanto se procura o campo. */
export function useTeesDaProva(t: Tournament, sexo: "M" | "F" | undefined): TeeDaProva[] {
  const regra = teeRuleFor(t.ccode, String(t.tcode ?? ""), t.name, t.date);
  const campo = t.campo?.trim() || "";
  const pedidos = useMemo(() => {
    if (!regra) return [];
    const escs = new Set<number | null>();
    for (const p of [...(t.players ?? []), ...(t._admissions?.players ?? [])]) {
      const n = parseSubNumber((p as { escalao?: string | null }).escalao);
      if (n != null) escs.add(n);
    }
    if (!escs.size) escs.add(null);
    const out = new Map<string, { tee: string; sexo: "M" | "F" }>();
    for (const sx of sexo ? [sexo] : (["M", "F"] as const)) {
      for (const n of escs) {
        const tee = regra(n, sx);
        if (tee) out.set(`${sx}|${norm(tee)}`, { tee, sexo: sx });
      }
    }
    return [...out.values()];
  }, [regra, t, sexo]);
  const course = useCampoDaLista(campo);
  return useMemo(() => {
    if (!pedidos.length || course === undefined) return [];
    return pedidos.map(({ tee, sexo: sx }): TeeDaProva => {
      const x = teeDoCampo(course, tee, sx);
      const r = x?.ratings.holes18;
      return { tee, sexo: sx, metros: x?.distances.total || null, cr: r?.courseRating ?? null, slope: r?.slopeRating ?? null };
    }).sort((a, b) => (b.metros ?? 0) - (a.metros ?? 0));
  }, [pedidos, course]);
}

/** Pill do cabeçalho da prova: o tee (cor) e a distância de cada tee de que se joga
 *  (Mariana, 09/12/2026: «quero que tenha um destaque (pill) com as distâncias»). */
export function TeesDaProvaPills({ tournament, sexo }: { tournament: Tournament; sexo: "M" | "F" | undefined }) {
  const tees = useTeesDaProva(tournament, sexo);
  const doisSexos = new Set(tees.map((x) => x.sexo)).size > 1;
  return (
    <>
      {tees.map((x) => {
        const quem = x.sexo === "F" ? "raparigas" : "rapazes";
        const rating = x.cr != null ? ` · CR ${x.cr.toFixed(1)}${x.slope != null ? ` · Slope ${x.slope}` : ""}` : "";
        return (
          <Tint key={`${x.sexo}${x.tee}`} className={`p p-sm fw-700${teeBorder(getTeeHex(x.tee)) ? " tee-bd-claro" : ""}`}
            bg={getTeeHex(x.tee)} fg={textOnColor(getTeeHex(x.tee))}
            title={`Tee da prova (${quem}): ${x.tee}${x.metros ? ` — ${x.metros} m` : ""}${rating}`}>
            ⛳ {doisSexos ? `${quem === "rapazes" ? "Rapazes" : "Raparigas"}: ` : ""}{x.tee}{x.metros ? ` · ${x.metros} m` : ""}
          </Tint>
        );
      })}
    </>
  );
}

type DrawLite = Record<string, { groups?: { tee?: string | null; players?: { nome?: string; fed?: string | null; tee?: string | null }[] }[] }>;

/** De que tee joga o Manuel nesta prova: o do draw → o das voltas jogadas → o
 *  regulamento da prova / a tabela FPG pelo escalão dele à data. null = não está
 *  na prova (ou não se sabe). */
export function manuelTeeNaProva(t: Tournament | null | undefined): string | null {
  if (!t) return null;
  for (const d of Object.values((t as { _draws?: DrawLite })._draws ?? {})) {
    for (const g of d?.groups ?? []) {
      const p = (g.players ?? []).find((x) => isManuel({ name: x.nome, fed: x.fed ?? undefined }));
      const tee = p && (p.tee || g.tee);
      if (tee) return tee;
    }
  }
  const jogou = (t.players ?? []).find((p) => isManuel(p as never));
  const teeJogado = jogou && ((jogou.roundScores ?? []).map((r) => r.teeName).find(Boolean) || jogou.teeName);
  if (teeJogado) return teeJogado;
  if (!tournamentHasManuel(t)) return null;
  return teePeloEscalao(t);
}

/** A prova com as inscrições que a página mostra à parte — as da divisão do
 *  CircuitShell (MAJOR, USKids, França…), que não vêm dentro do torneio. Sem elas
 *  as abas do campo não sabiam quem está na prova: o Manuel só inscrito no WJGC
 *  2027 aparecia como «não está nesta prova» (17/12/2026). As do próprio torneio
 *  (/FPG) ganham sempre. */
export function provaComInscritos(t: Tournament, inscritos?: FpgAdmissions | null): Tournament {
  if (!inscritos?.players?.length || t._admissions?.players?.length) return t;
  return { ...t, _admissions: inscritos };
}

/** O tee que caberia ao Manuel pelo escalão dele à data da prova (regulamento
 *  da prova / tabela FPG) — também quando ele NÃO está na prova: a Previsão
 *  aparece sempre que o campo é conhecido, com o tee à escolha (04/11/2026). */
export function teePeloEscalao(t: Tournament): string | null {
  const dob = `${MANUEL_DOB.year}-${String(MANUEL_DOB.month + 1).padStart(2, "0")}-${String(MANUEL_DOB.day).padStart(2, "0")}`;
  const esc = escalaoAtDate(dob, t.date || todayIso());
  const regra = teeRuleFor(t.ccode, String(t.tcode ?? ""), t.name, t.date);
  return (regra ? regra(parseSubNumber(esc), "M") : teeNameFor(esc ?? undefined, "M")) ?? null;
}

/** O tee de que saiu a maior parte dos jogadores desta prova (o das voltas
 *  jogadas). null = sem resultados com tee. */
export function teeMaisJogado(t: Tournament): string | null {
  const conta = new Map<string, number>();
  for (const p of t.players ?? []) {
    const tee = (p.roundScores ?? []).map((r) => r.teeName).find(Boolean) || p.teeName;
    if (tee) conta.set(tee, (conta.get(tee) ?? 0) + 1);
  }
  let melhor: string | null = null;
  for (const [tee, n] of conta) if (!melhor || n > (conta.get(melhor) ?? 0)) melhor = tee;
  return melhor;
}

type DrawPlayers = Record<string, { groups?: { tee?: string | null; players?: { nome?: string; fed?: string | null; tee?: string | null }[] }[] }>;

/** Os jogadores da prova que saem do MESMO tee que o Manuel, com o índice de
 *  cada um (para a «🔮 Previsão» os pôr em gross «ao handicap» neste tee).
 *  Tee de cada um: o das voltas jogadas → o do draw → o do regulamento da
 *  prova / tabela FPG pelo escalão (nascimento à data) e sexo. Índice: o de
 *  hoje (federados) → o da inscrição / da prova. Antes dos resultados, só os
 *  inscritos confirmados (nem reservas nem desistentes). */
export function jogadoresNoTee(
  t: Tournament, tee: string,
  m: { dob: Map<string, string>; sex: Map<string, "M" | "F">; hcp: Map<string, number> },
): JogadorNoTee[] {
  const alvo = norm(tee);
  const regra = teeRuleFor(t.ccode, String(t.tcode ?? ""), t.name, t.date);
  const doDraw = new Map<string, string>();
  for (const d of Object.values((t as { _draws?: DrawPlayers })._draws ?? {})) {
    for (const g of d?.groups ?? []) {
      for (const p of g.players ?? []) {
        const tt = p.tee || g.tee;
        if (tt) doDraw.set(p.fed || normName(p.nome || ""), tt);
      }
    }
  }
  const teeDe = (fed: string | null, nome: string, escalao?: string | null): string | null => {
    const d = doDraw.get(fed || normName(nome));
    if (d) return d;
    const esc = escalao || (fed ? escalaoAtDate(m.dob.get(fed), t.date || todayIso()) : null);
    const sex = fed ? m.sex.get(fed) : undefined;
    if (!esc) return null;
    return (regra ? regra(parseSubNumber(esc), sex) : teeNameFor(esc, sex)) ?? null;
  };
  const out: JogadorNoTee[] = [];
  const vistos = new Set<string>();
  const junta = (nome: string, fed: string | null, club: string | null, hi: number | null, teeJogador: string | null) => {
    const manuel = isManuel({ name: nome, fed: fed ?? undefined });
    const key = fed || normName(nome);
    if (vistos.has(key)) return;
    if (!manuel && norm(teeJogador || "") !== alvo) return;
    vistos.add(key);
    out.push({ key, name: formatPlayerName(nome), fed, club, hi, isManuel: manuel, sex: manuel ? "M" : (fed ? m.sex.get(fed) ?? null : null) });
  };
  if ((t.players ?? []).length > 0) {
    for (const p of t.players) {
      const fed = p.fed || p.fedCode || null;
      const jogado = (p.roundScores ?? []).map((r) => r.teeName).find(Boolean) || p.teeName || null;
      junta(p.name, fed, p.club || null, (fed ? m.hcp.get(fed) : undefined) ?? p.hcpExact ?? null, jogado || teeDe(fed, p.name, p.escalao));
    }
  } else {
    for (const p of t._admissions?.players ?? []) {
      // Só quem joga: fora os desistentes e as «reservas» (lista de espera, ou
      // apurados da Final ainda por inscrever — crossApuradosInscritos). O
      // Manuel fica sempre (a previsão é dele). A regra única é `naoVaiJogar`, a do
      // filtro «✓ Só quem joga» do CircuitShell.
      if (naoVaiJogar(p)) continue;
      const teeTexto = p.teeName && !/\d\s*m$/i.test(p.teeName) ? p.teeName : null;
      junta(p.nome, p.fed, p.clube, (p.fed ? m.hcp.get(p.fed) : undefined) ?? p.hcp ?? null, teeTexto || teeDe(p.fed, p.nome, p.escalao));
    }
  }
  return out;
}

/** De onde veio o tee inicial da Previsão. */
type TeeFonte = "prova" | "escalao" | "nenhum";

function PrevisaoDaProva({ courseKey, teeId, tournament, fonte, teeSugerido, notaSede }: {
  courseKey: string; teeId: string; tournament: Tournament; fonte: TeeFonte; teeSugerido: string;
  /** Prova com sede (USKIDS_SEDES): a nota do campo/tee estimado. */
  notaSede?: string;
}) {
  const { simCourses } = useCourses();
  const dob = useFedBirthdates();
  const sex = useFedGenders();
  const hcp = useFedHcp();
  // O tee inicial (o do Manuel / o do escalão dele) e a nota de onde veio; a
  // caixa para mudar de tee é da própria PrevisaoTab (a mesma no Kids 2 —
  // 04/11/2026, «porque é que não são o mesmo módulo»).
  const resolved = useMemo<ResolvedCourse | null>(() => {
    const course = simCourses.find((c) => c.courseKey === courseKey);
    const tee = course?.master.tees.find((t) => t.teeId === teeId);
    if (!course || !tee) return null;
    const note = notaSede ? notaSede
      : fonte === "escalao" ? `O Manuel não está nesta prova — o tee que lhe caberia pelo escalão (${teeSugerido}). Muda-se na caixa «Tee».`
      : fonte === "nenhum" ? "Não se sabe o tee do Manuel aqui — escolhe-se na caixa «Tee»."
      : undefined;
    return { course, tee, note };
  }, [simCourses, courseKey, teeId, fonte, teeSugerido, notaSede]);
  // O field é o do tee à vista (o escolhido na caixa).
  const [teeNome, setTeeNome] = useState("");
  const onTee = useCallback((t: { teeName: string }) => setTeeNome(t.teeName), []);
  const field = useMemo(() => jogadoresNoTee(tournament, teeNome || resolved?.tee.teeName || "", { dob, sex, hcp }), [tournament, teeNome, resolved, dob, sex, hcp]);
  return (
    <Suspense fallback={<LoadingState size="sm" message="A preparar a previsão…" />}>
      <div className="mt-8"><PrevisaoTab resolved={resolved} field={field.length > 1 ? field : undefined} onTee={onTee} /></div>
    </Suspense>
  );
}

type Aba = { key: string; label: string; content: React.ReactNode };

/** As abas «⛳ O campo» e «🔮 Previsão» da prova (a do Kids 2: o Manuel no tee
 *  dele neste campo — régua WHS, plano por buraco, alcance). As duas sempre que
 *  o campo é conhecido (04/11/2026); a Previsão começa no tee do Manuel na prova
 *  → o do escalão dele (quando não está na prova) → o 1.º tee de homens, e
 *  muda-se de tee numa caixa. Vazio enquanto se procura. `campo` vazio/null →
 *  não procura nada.
 *  `doCartao` (provas de FORA): campo que não está na lista → montado do cartão
 *  da prova. Nas provas da FPG nunca — aí os cartões podem ser os dos clubes. */
const SEM_NOMES: string[] = [];

/** As abas do campo e o campo que se encontrou — este vai, pelo TournamentDetail, para as
 *  tabelas da prova (os metros do tee de cada jogador: `ui/campoDaProva.ts`). `buracos`
 *  fica por conta de quem dá o contexto. */
export function useCampoTabs(campo: string | null | undefined, manuelTee: string | null | undefined, tournament: Tournament, doCartao = false): { abas: Aba[]; campo: Omit<CampoResolvido, "buracos"> | null } {
  const nome = campo?.trim() || "";
  // Sem o tee do Manuel na prova: o que o escalão em análise jogou (02/12/2026, ela:
  // «deveria mostrar do escalão em análise» — o Drive de 9 buracos mostrava as Vermelhas
  // de 18); só sem resultados, o que caberia ao Manuel pelo escalão dele.
  const teeProva = manuelTee?.trim() || "";
  const teeEsc = teeProva ? "" : (teeMaisJogado(tournament) ?? teePeloEscalao(tournament) ?? "");
  const tee = teeProva || teeEsc;
  const fonte: TeeFonte = teeProva ? "prova" : teeEsc ? "escalao" : "nenhum";
  const [found, setFound] = useState<{ q: string; key: string | null; teeId: string | null; exacto?: boolean; notaSede?: string; hist?: ResolvedCourse;
    /** O campo da lista (ou da sede) e, numa sede, o tee do escalão. */
    course?: Course | null; teeDivisao?: Tee | null } | null>(null);
  // Prova USKids numa página com o histórico carregado: o campo e o tee do
  // escalão saem dele (par e jardas que o escalão jogou → sede → edição anterior).
  const prova = useContext(ProvaDoCircuito);
  const hist = useContext(HistoricoUskids);
  const alvo = useMemo(() => (hist && prova ? hist.prova(parseInt(prova.id, 10), prova.escalao) : null), [hist, prova]);
  // Prova USKids com sede conhecida (USKIDS_SEDES — Spanish Open 2026 no San
  // Roque): o campo e o tee do escalão saem dela, não do nome (04/11/2026).
  const tcodeN = Number(tournament.tcode) || 0;
  const escalaoProva = (tournament as { escalao?: string | null }).escalao ?? "";
  const q = `${nome}|${tee}|${tcodeN}|${escalaoProva}|${alvo ? `${alvo.torneio.t}:${alvo.escalaoNome}` : ""}`;
  useEffect(() => {
    if (!nome && !alvo) return;
    let alive = true;
    import("../../data/courses")
      .then((m) => m.loadCourses())
      .then(({ simCourses }) => {
        if (!alive) return;
        if (alvo && hist) {
          const r = resolveCourseTee(alvo.torneio, alvo.escalaoNome, hist.mh, simCourses);
          if (r) { setFound({ q, key: null, teeId: null, hist: r }); return; }
        }
        if (!nome) { setFound({ q, key: null, teeId: null, exacto: false }); return; }
        const sede = tcodeN && escalaoProva ? teeDaSede(tcodeN, escalaoProva, simCourses) : null;
        if (sede) {
          setFound({ q, key: sede.course.courseKey, teeId: (sede.tee as Tee).teeId, exacto: true, notaSede: sede.nota, course: sede.course, teeDivisao: sede.tee as Tee });
          return;
        }
        const c = findCourseByName(simCourses, nome);
        // O tee pedido; sem ele no campo, o 1.º tee de homens (escolhe-se na caixa).
        const t0 = (c && tee && findTee(c, tee)) || c?.master.tees.find((x) => x.sex !== "F") || c?.master.tees[0] || null;
        setFound({ q, key: c?.courseKey ?? null, teeId: t0?.teeId ?? null, exacto: !!(c && tee && findTee(c, tee)), course: c });
      })
      .catch(() => { if (alive) setFound({ q, key: null, teeId: null, exacto: false }); });
    return () => { alive = false; };
  }, [nome, tee, q, tcodeN, escalaoProva, alvo, hist]);
  const cur = found && found.q === q ? found : null;
  const key = cur?.key ?? null;
  const teeId = cur?.teeId ?? null;
  const fonteFinal: TeeFonte = cur?.exacto ? fonte : "nenhum";
  const notaSede = cur?.notaSede;
  // Fora da lista (já se procurou, ou a prova nem traz o nome do campo) → o
  // campo do cartão da prova, se o cartão chegar (par e metros em todos os buracos).
  const procurou = !nome || cur != null;
  const doCartaoCourse = useMemo(
    () => (doCartao && procurou && !key && !cur?.hist ? campoDoCartao(tournament, nome || null) : null),
    [doCartao, procurou, key, tournament, nome, cur]);
  const doHistorico = cur?.hist ?? null;
  // «📊 Dificuldade» (02/12/2026, ela: «um tab com isto… em todas as provas, uskids e FPG e major se houver
  // info»): o campo da prova na análise da dificuldade real; só aparece quando há linhas para ele.
  // Não depende do «⛳ O campo»: sem campo encontrado na lista (ou com vários — «Fazio, Match, Palmer»)
  // procura-se pelos nomes da prova.
  const difKey = doHistorico ? doHistorico.course.courseKey : key;
  const difNomes = useMemo(() => (doHistorico ? [doHistorico.course.master.name] : nome ? nome.split(/\s*[,&]\s*|\s+\/\s+/) : []), [doHistorico, nome]);
  // Só depois de a procura do campo acabar: antes disso uma prova de Portugal passava por «de fora».
  const procurado = cur != null || !!doHistorico;
  const dif = useDificuldadeDoCampo(procurado ? difKey : null, procurado ? difNomes : SEM_NOMES);
  const difEscalao = alvo?.escalaoNome || escalaoProva || null;
  const abaDificuldade: Aba | null = dif.tem
    ? { key: "dificuldade", label: "📊 Dificuldade", content: <DificuldadeNaProva courseKey={difKey} courseNames={difNomes} escalao={dif.fonte === "uskids" ? difEscalao : null} tee={dif.fonte === "pt" ? tee || null : null} /> }
    : null;
  const abas = useMemo(() => {
    if (doHistorico && alvo && hist) {
      return [
        { key: "campo", label: "⛳ O campo", content: <CoursesGate withPlayers><FichaDoCampo course={doHistorico.course} tee={doHistorico.tee} nota={doHistorico.note} /></CoursesGate> },
        {
          key: "previsao", label: "🔮 Previsão",
          content: (
            <CoursesGate>
              <Suspense fallback={<LoadingState size="sm" message="A preparar a previsão…" />}>
                <div className="mt-8"><PrevisaoTab torneio={alvo.torneio} escalaoNome={alvo.escalaoNome} mh={hist.mh} /></div>
              </Suspense>
            </CoursesGate>
          ),
        },
      ];
    }
    if (!key && doCartaoCourse) {
      const t0 = teeInicial(doCartaoCourse, teeProva);
      if (!t0) return [];
      return [
        { key: "campo", label: "⛳ O campo", content: <CampoDoCartao key={t0.teeId} course={doCartaoCourse} teeId={t0.teeId} /> },
        { key: "previsao", label: "🔮 Previsão", content: <CoursesGate><PrevisaoDoCartao course={doCartaoCourse} teeId={t0.teeId} /></CoursesGate> },
      ];
    }
    if (!key) return [];
    const abas: Aba[] = [{
      key: "campo",
      label: "⛳ O campo",
      content: <CoursesGate withPlayers><CampoDaProva courseKey={key} teeId={teeId} nota={notaSede} /></CoursesGate>,
    }];
    if (teeId) abas.push({
      key: "previsao",
      label: "🔮 Previsão",
      content: <CoursesGate><PrevisaoDaProva courseKey={key} teeId={teeId} tournament={tournament} fonte={fonteFinal} teeSugerido={tee} notaSede={notaSede} /></CoursesGate>,
    });
    return abas;
  }, [key, teeId, tournament, tee, fonteFinal, notaSede, doCartaoCourse, teeProva, doHistorico, alvo, hist]);
  const todas = useMemo(() => (abaDificuldade ? [...abas, abaDificuldade] : abas), [abas, abaDificuldade]);
  // O campo para as tabelas: o do histórico USKids (tee do escalão), o da lista ou da sede,
  // ou o montado do cartão da prova.
  const campoAchado = useMemo((): Omit<CampoResolvido, "buracos"> | null => {
    if (doHistorico) return { course: doHistorico.course, tee: doHistorico.tee };
    if (cur?.course) return { course: cur.course, tee: cur.teeDivisao ?? null };
    if (doCartaoCourse) return { course: doCartaoCourse, tee: null };
    return null;
  }, [doHistorico, cur, doCartaoCourse]);
  return useMemo(() => ({ abas: todas, campo: campoAchado }), [todas, campoAchado]);
}
