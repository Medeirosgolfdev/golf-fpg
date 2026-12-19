/**
 * src/data/provas/provasModel.ts — dados e contas da página /provas.
 *
 * Os dados são os do separador «Provas» do ranking PJA (`public/data/pja-provas-2027.json`,
 * gerado por `scripts/build-pja-provas.js`) — um só ficheiro para os dois sites, nada
 * duplicado. Aqui ficam os tipos e as contas puras (testadas em `__tests__/provasModel.test.ts`);
 * o desenho está em `pages/ProvasPage.tsx` e `pages/provas/`.
 */
import { soma } from "../../utils/mathUtils";
import { isPtCountry } from "../../utils/flagUtils";
import { MANUEL_BIRTH_YEAR, MANUEL_FED } from "../../constants/manuel";
import { calcSD } from "../../utils/whsCalc";
import { compareValuesNullsLast } from "../../hooks/useSort";
import { stripAccents } from "../../utils/normName";
import { escalaoAtDate, yearOfDate } from "../../utils/format";
import { parseSubNumber } from "../../utils/teeRegulation";

/** O ano das provas da página (o ficheiro de dados é o `pja-provas-` desse ano). */
export const ANO_PROVAS = 2027;

/* ---------- tipos (os do JSON) ---------- */
export type EscId = "sub12" | "sub14" | "sub16" | "sub18";
export const ESC: EscId[] = ["sub12", "sub14", "sub16", "sub18"];
export const ESC_NOME: Record<EscId, string> = { sub12: "Sub-12", sub14: "Sub-14", sub16: "Sub-16", sub18: "Sub-18" };
export type Vista = "lista" | "comparar" | "frequencia" | "wagr";
export type AbaCampo = "buracos" | "refs" | "pja";
/** Mínimo de voltas de provas oficiais numa marca para medir a dificuldade. */
export const MIN_VOLTAS = 5;

export interface Marca {
  nome: string; cor?: string | null; metros?: number | null; par?: number | null; cr?: number | null; slope?: number | null;
  semRating?: boolean; sdPar?: number | null; falta?: boolean; n?: number; buracos?: number | null; noves?: string | null;
  cartao?: boolean; termos?: boolean; metros9?: number[] | null; semCampo?: boolean; metrosCampo?: number | null;
}
export interface Link { url: string; rotulo: string }
export interface Prova {
  id: string; circ: string; nome: string;
  wagr: boolean | string | null; wagrFonte: string | null; wagr2026: string | null;
  ini: string | null; fim: string | null; dias: number | null; voltas: number | null; voltasFonte: string | null;
  buracos: number | null; campo: string | null; local: string; regiao: string | null;
  link: string | null; linkRotulo: string | null;
  regulamento: (Link & { ano?: number }) | null; refRegulamento: Link | null; links: Link[] | null;
  quem: string | null; nivel: string | null; nivelNota: string | null; classificacoes: string | null; formato: string | null;
  preco: string | null; precoCurto: string | null; inscricao: string | null; regras: string[] | null;
  condicoesFicha: string | null; aviso: string | null;
  marcas: Record<string, Marca | null> | null; marcasFonte: string | null; marcasFonteCurta: string | null;
  /** Escalões que a prova tem (o circuito diz quais); sem lista, os quatro. */
  escaloes?: EscId[] | null;
  /** Escalão que a prova não tem → aquele onde esses jogadores jogam (ex.: Sub-12 → Sub-14). */
  sobe?: Partial<Record<EscId, EscId>> | null;
  anterior: { ano: number; M?: { tee: string; n: number }; F?: { tee: string; n: number }; campo?: string } | null;
  aoVivo: string[] | null; semDatas?: boolean; data2026?: string | null; voltas2026?: number | null;
  /** Internacionais (fase 2): data provável para pôr a prova no mês (datas de 2027 por confirmar). */
  dataAprox?: string | null;
  /** Datas confirmadas mas em várias fases/etapas: só o 1.º dia; o resto no texto da ficha. */
  datasVarias?: boolean;
  /** O que a pesquisa dos internacionais diz da prova (docs/torneios-intl-2027). */
  fora?: Fora | null;
  /** Sexos em que a prova se joga (só se sabe nas do EGR); sem isto, conta para os dois. */
  sexos?: Sexo[] | null;
  /** O que o EGR registou da edição de 2026 (provas do EGR que devem voltar em 2027). */
  egr?: EgrProva | null;
  /** Inscritos que o site já tem (lidos da FPG ou das Entry Lists): um quadro por código de torneio. */
  inscritos?: Inscritos | null;
  /** Onde se leu a data de 2027 (página do organizador ou da federação) e o texto como lá está. */
  datasFonte?: { url: string; citacao: string | null; provisorio?: boolean; nota?: string | null } | null;
  /** Sem data de 2027: onde se procurou e em que dia (a data ainda não foi publicada). */
  verificado?: { url: string | null; em: string; nota?: string | null } | null;
  /** A prova na /major do site (edições anteriores, Scorecards, Scout): fonte e edição mais recente. */
  major?: { source: string; ano: number; nome: string; edicoes: number } | null;
  /** Provas de Portugal: a edição de 2026 na lista do WAGR, com a força (nome igual). */
  wagrForca?: WagrEdicao | null;
}
export interface WagrEdicao { id: string; nome: string; ano: number; data: string; power: number; jogadores: number; nota?: string }
export interface Inscritos { total: number; quadros: { nome: string; tkey: string; data: string; n: number }[] }
/** O quadro de uma inscrição pelo fim do nome: «… 2026 - U14» → «U14», «… — Raparigas» → «Raparigas»; sem nada, «Geral». */
export function quadroDeInscricao(nome: string): string {
  const m = /\s[-–—]\s*([^-–—]+)$/.exec(nome);
  return m ? m[1].trim() : "Geral";
}
export type Sexo = "M" | "F";
export interface EgrQuadro {
  id: string; nome: string; idade: string | null; sexo: Sexo | null; cr: number | null; par: number | null; voltas: number | null;
  jogadores: number | null; paises: number | null; pontos: number | null; pt: boolean; manuel: boolean; url: string | null;
}
export interface EgrProva { ano: number; ini: string; fim: string | null; campo: string | null; pais: string | null; quadros: EgrQuadro[] }
export interface ProvasEgr { circuitos: Record<string, { nome: string }>; provas: Prova[]; juntar: { id: string; egr: EgrProva; sexos?: Sexo[] | null }[] }
export interface DistanciaFora { ano: number; campo: string; escalao: string; tee: string | null; metros: number | null; jardas?: number | null; par: number | null; cr: number | null; slope: number | null; fonte: string }
export interface HistoricoFora { ano: number; campo: string; escalao: string; vencedor: string; pais: string; score: number | string | null; toPar?: number | null; voltas: string | null; corte?: string | number | null; notas?: string | null; fonte: string }
export interface PortuguesFora { ano: number; nome: string; posicao: string | number | null; score: number | string | null; escalao?: string; notas?: string }
export interface Fora {
  grupo: string; pais: string; nomeCompleto: string; datasTexto: string | null; campoTexto: string;
  esc: string; escNota: string | null;
  ref: { metros: number; ano: number; escalao: string; par: number | null; doEscalao: boolean } | null;
  distancias: DistanciaFora[]; historico: HistoricoFora[]; portugueses: (PortuguesFora | string)[]; notas: string | null;
  wagr: WagrEdicao | null;
}
export interface ProvasIntl { circuitos: Record<string, { nome: string }>; provas: Prova[]; juntar: { id: string; fora: Fora }[]; inscritosPt?: Record<string, Inscritos>; wagrPt?: Record<string, WagrEdicao> }

/** As provas de Portugal com os internacionais: os circuitos novos, as provas novas e, nas que já
 *  existem (GJG em Portugal), a ficha da pesquisa. Sem internacionais, fica como estava. */
export function juntarInternacionais(D: ProvasData, I: ProvasIntl | null): ProvasData {
  if (!I) return D;
  const fichas = new Map(I.juntar.map((j) => [j.id, j.fora]));
  return {
    ...D,
    circuitos: { ...D.circuitos, ...I.circuitos },
    provas: [...D.provas.map((p) => {
      const insc = I.inscritosPt?.[p.id], forca = I.wagrPt?.[p.id];
      return fichas.has(p.id) || insc || forca
        ? { ...p, ...(fichas.has(p.id) ? { fora: fichas.get(p.id) } : {}), ...(insc ? { inscritos: insc } : {}), ...(forca ? { wagrForca: forca } : {}) } : p;
    }), ...I.provas],
  };
}
/** As provas do EGR de 2026 (prováveis em 2027): as novas no circuito «egr»; nas que já existem
 *  (as mesmas, noutra fonte), a edição de 2026 do EGR. Sem o ficheiro, fica como estava. */
export function juntarEgr(D: ProvasData, E: ProvasEgr | null): ProvasData {
  if (!E) return D;
  const j = new Map(E.juntar.map((x) => [x.id, x]));
  return {
    ...D,
    circuitos: { ...D.circuitos, ...E.circuitos },
    provas: [...D.provas.map((p) => { const x = j.get(p.id); return x ? { ...p, egr: x.egr, sexos: p.sexos || x.sexos || null } : p; }), ...E.provas],
  };
}
/** Circuitos que a /provas não mostra: o Manuel não pode jogar. Drive Challenge — em 2027 ele é
 *  Sub 14, e os Termos só aceitam índice entre 10,0 e 54,0 (Mariana, 10/12/2026: «tira os drive
 *  challenge daqui que o manuel nao pode participar»). Os dados ficam no `pja-provas-2027.json`:
 *  o separador «Provas» do ranking PJA continua a mostrá-los. */
export const CIRCUITOS_FORA_DA_PAGINA: readonly string[] = ["dc"];
export function semCircuitosDeFora(D: ProvasData): ProvasData {
  const fora = new Set(CIRCUITOS_FORA_DA_PAGINA);
  return {
    ...D,
    circuitos: Object.fromEntries(Object.entries(D.circuitos).filter(([k]) => !fora.has(k))),
    provas: D.provas.filter((p) => !fora.has(p.circ)),
  };
}
export interface SexoTee { par: number[]; si: number[]; cr: number | null; slope: number | null; sdPar?: number | null }
export interface TeeCampo { nome: string; cor?: string | null; metros: number; m: number[]; sexos: { M?: SexoTee; F?: SexoTee } }
export interface Referencia { prova: string; data: string; par: number; voltas: number; jogadores: number; melhor: number; media: number }
export interface JogadorPja { fed: string; nome: string; voltas: number; melhor: number; melhorData: string | null; melhorTee: string; media: number; ultima: string | null; tee: string }
export interface Campo {
  nome: string; buracos?: number; par?: number | null; tees: TeeCampo[];
  dificuldade?: Record<string, { voltas: number; jogadores: number; media: number[] }>;
  referencias?: Record<string, Referencia[]>; pja?: JogadorPja[];
}
export interface RankingNacional {
  titulo: string; regulamento?: Link | null; publicado?: string;
  niveis: { nivel: string; pontos: string; provas: string[] }[]; internacionais?: string; mudancas?: string;
}
export interface ProvasData {
  _gerado: string; escaloes: { id: EscId; nome: string }[]; circuitos: Record<string, { nome: string }>;
  provas: Prova[]; rankingNacional: RankingNacional | null; campos: Record<string, Campo>;
}

/* ---------- datas ---------- */
const MES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const MES_C = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIA_C = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** Meio-dia do dia civil (sem saltos de fuso). */
export const dia = (iso: string) => new Date(iso + "T12:00:00");
/** «sáb–dom», «dom». */
export function diasDaSemana(ini: string, fim?: string | null): string {
  const a = dia(ini), b = dia(fim || ini);
  return ini === (fim || ini) ? DIA_C[a.getDay()] : DIA_C[a.getDay()] + "–" + DIA_C[b.getDay()];
}
/** Título do mês na lista: «março 2027». */
export const mesTitulo = (iso: string) => { const d = dia(iso); return MES[d.getMonth()] + " " + d.getFullYear(); };
/** Prova de uma só volta jogada a um domingo. */
export const umaVoltaAoDomingo = (p: Prova) => !!p.ini && p.dias === 1 && dia(p.ini).getDay() === 0;
/** Sem data de 2027 publicada (não entra no calendário; vai para a lista à parte). */
export const semData2027 = (p: Prova) => !!p.semDatas || !p.ini;
/** A edição de 2026 de uma prova sem data de 2027: a do EGR, ou o dia de 2026 das de Portugal. */
export const edicao2026 = (p: Prova): { ini: string; fim: string } | null =>
  p.egr ? { ini: p.egr.ini, fim: p.egr.fim || p.egr.ini } : p.data2026 ? { ini: p.data2026, fim: p.data2026 } : null;
/** Já acabou (o último dia é antes de hoje). Sem datas, não. */
export const jaDecorreu = (p: Prova, hoje: string) => !p.semDatas && !!p.ini && (p.fim || p.ini) < hoje;

/* ---------- textos curtos ---------- */
/** O primeiro valor em euros de um texto («Taxa 375 € …» → «375 €»), ou «Gratuito». */
export function precoCurto(txt: string | null | undefined): string | null {
  if (!txt) return null;
  if (/^\s*gratuit/i.test(txt)) return "Gratuito"; // «Gratuito …; quem cancela paga 10 €» não é 10 €
  const m = String(txt).match(/(\d+(?:[.,]\d+)?)\s?€/);
  if (m) return m[1] + " €";
  return /gratuit/i.test(txt) ? "Gratuito" : null;
}
export const precoDe = (p: Prova) => p.precoCurto || precoCurto(p.preco);
/** Conta para o WAGR: o regulamento de 2027 diz que sim, ou contou em 2026 (lista do WAGR). */
export const contaWAGR = (p: Prova) => Boolean(p.wagr || p.wagr2026 || p.fora?.wagr);
/** «BJGT European Open, 2026-07-28, força 22.4 — nota». */
export const textoWagrFora = (w: NonNullable<Fora["wagr"]>) => w.nome + ", " + w.data + ", força " + w.power.toFixed(1) + (w.nota ? " — " + w.nota : "");
/** A última edição da prova na lista do WAGR (a da pesquisa dos internacionais, senão a de Portugal). */
export const edicaoWagr = (p: Prova): WagrEdicao | null => p.fora?.wagr || p.wagrForca || null;
/** Texto e dica da pílula WAGR: «WAGR», «WAGR 15–23», «WAGR 2026»; com a força da última edição, «WAGR · 26.5». */
export function wagrPill(p: Prova): { txt: string; dica: string } | null {
  const w = edicaoWagr(p);
  const forca = w ? " · " + w.power.toFixed(1) : "";
  const dicaForca = w ? ". Força em " + w.ano + ": " + w.power.toFixed(1) + " (" + w.nome + ", " + w.jogadores + " jogadores do ranking) — quanto mais alta, mais pontos dá" : "";
  if (p.wagr) return { txt: "WAGR" + (typeof p.wagr === "string" ? " " + p.wagr : "") + forca, dica: (p.wagrFonte || "Conta para o WAGR") + dicaForca };
  if (p.wagr2026) return { txt: "WAGR 2026" + forca, dica: "Contou para o WAGR em 2026 (" + p.wagr2026 + ", na lista de torneios do WAGR); o regulamento de 2027 ainda não o diz" + dicaForca };
  if (p.fora?.wagr) return { txt: "WAGR " + p.fora.wagr.ano + forca, dica: "Contou para o WAGR em " + p.fora.wagr.ano + ": " + textoWagrFora(p.fora.wagr) };
  return null;
}
export function notaWAGR(p: Prova): string {
  if (p.wagr) return (p.wagrFonte || "Conta para o WAGR") + ".";
  if (p.wagr2026) return "Contou para o WAGR em 2026 (" + p.wagr2026 + ", na lista de torneios do WAGR); o regulamento de 2027 ainda não o diz.";
  if (p.fora?.wagr) return "Contou para o WAGR em " + p.fora.wagr.ano + " (" + textoWagrFora(p.fora.wagr) + "; " + p.fora.wagr.jogadores + " jogadores do ranking).";
  return "";
}
/** «1–9» / «10–18» de uma marca de 9 buracos. */
export function textoNoves(mk: Marca | null | undefined): string {
  if (!mk || mk.buracos !== 9) return "";
  if (mk.noves) return "buracos " + mk.noves.replace("-", "–");
  return mk.cartao ? "metros do cartão da prova" : "buracos por anunciar";
}
/** Os metros de uma marca; sem saber que 9 buracos se jogam, as duas metades («1877 / 1944»). */
export function metrosDaMarca(mk: Marca | null | undefined): string {
  if (!mk) return "—";
  if (mk.metros) return String(mk.metros);
  if (Array.isArray(mk.metros9)) return mk.metros9.join(" / ");
  return "—";
}
/** Número com no máximo `casas` casas e ponto decimal («65.9», «72»). */
export function fmtNum(n: number | null | undefined, casas = 1): string {
  return n == null || Number.isNaN(n) ? "" : Number(n).toFixed(casas).replace(/\.0+$/, "");
}
/** ±par com décimas («+0.6», «−1.2», «E»). */
export function fmtTP(x: number | null | undefined, casas = 1, fixo = false): string {
  if (x == null || Number.isNaN(x)) return "";
  const v = Math.round(x * 10 ** casas) / 10 ** casas;
  if (v === 0) return "E";
  return (v > 0 ? "+" : "−") + (fixo ? Math.abs(v).toFixed(casas) : fmtNum(Math.abs(v), casas));
}
export const norm = (s: string | null | undefined) => stripAccents(String(s || "")).trim().toUpperCase();

/* ---------- campo ---------- */
/** O que falta ao green em cada pancada, com a distância do drive e da 2.ª pancada. */
export function faltaAoGreen(metros: number, par: number, drive: number, segunda: number):
  { saida?: number; aposDrive?: number; aposSegunda?: number; longo?: boolean } | null {
  if (!(metros > 0) || !(par > 0)) return null;
  if (par === 3) return { saida: metros, longo: drive > 0 ? metros > drive : false };
  if (!(drive > 0)) return null;
  const aposDrive = Math.max(0, metros - drive);
  if (par === 4) return { aposDrive, longo: segunda > 0 ? aposDrive > segunda : false };
  if (!(segunda > 0)) return { aposDrive };
  const aposSegunda = Math.max(0, metros - drive - segunda);
  return { aposDrive, aposSegunda, longo: aposSegunda > segunda };
}
/** Buracos para atacar (mais fáceis) e defender (mais difíceis), pela média real. */
export function atacarDefender(media: (number | null)[], n = 3): { atacar: number[]; defender: number[] } {
  const hs = media.map((v, i) => ({ h: i + 1, v })).filter((x): x is { h: number; v: number } => x.v != null && !Number.isNaN(x.v));
  const ord = hs.slice().sort((a, b) => a.v - b.v || a.h - b.h);
  return { atacar: ord.slice(0, n).map((x) => x.h), defender: ord.slice(-n).reverse().map((x) => x.h) };
}
/** Médias dos comprimentos por tipo de buraco e o buraco mais comprido. */
export function resumoDistancias(m: number[], par: number[]) {
  const out: { par3: number | null; par4: number | null; par5: number | null; maisComprido: { buraco: number; metros: number; par: number } | null } =
    { par3: null, par4: null, par5: null, maisComprido: null };
  for (const p of [3, 4, 5] as const) {
    const xs = m.filter((x, i) => par[i] === p && x > 0);
    out[`par${p}`] = xs.length ? Math.round(soma(xs) / xs.length) : null;
  }
  let mx = -1;
  m.forEach((x, i) => { if (x > mx) { mx = x; out.maisComprido = { buraco: i + 1, metros: x, par: par[i] }; } });
  return out;
}
/** As marcas prováveis para jovens, da mais curta para a mais comprida (Vermelhas, Amarelas, Brancas). */
const PROVAVEIS = ["VERMELHAS", "AMARELAS", "BRANCAS"];
export function marcasProvaveis(tees: TeeCampo[] | null | undefined): TeeCampo[] {
  return PROVAVEIS.map((n) => (tees || []).find((t) => norm(t.nome) === n)).filter((t): t is TeeCampo => !!t);
}
export const teeDoCampo = (campo: Campo, nome: string) => campo.tees.find((t) => norm(t.nome) === norm(nome)) || null;
export const marcaDe = (p: Prova, e: EscId): Marca | null => (p.marcas || {})[e + "m"] || null;

/* ---------- o Manuel na prova (fase 3) ---------- */
/** O escalão do Manuel nas provas de Portugal: pela idade que faz no ano (13 em 2027 → Sub-14). */
export function escDoManuel(ano: number): EscId {
  const idade = ano - MANUEL_BIRTH_YEAR;
  return idade <= 12 ? "sub12" : idade <= 14 ? "sub14" : idade <= 16 ? "sub16" : "sub18";
}
/** SD de quem faz o par (rating de homens); sem CR e Slope não há SD. */
export const sdDoPar = (par: number | null | undefined, cr: number | null | undefined, slope: number | null | undefined): number | null =>
  par && cr && slope ? Math.round(calcSD(par, cr, slope) * 10) / 10 : null;
export interface ManuelNaProva {
  esc: string; marca: string | null; cor?: string | null; metros: number | null; par: number | null; cr: number | null; slope: number | null;
  sdPar: number | null; /** De que edição é a distância (internacionais); nas de Portugal, a marca do regulamento. */ ano: number | null; nota: string | null;
}
/** Escalão, marca, metros e SD do par do Manuel: nas de Portugal a marca do escalão dele; nos
 *  internacionais a distância de referência da ficha (o quadro dele, ou o geral quando não o há). */
export function manuelNaProva(p: Prova, ano: number): ManuelNaProva | null {
  const e = escDoManuel(ano), mk = marcaDe(p, e);
  if (mk && !mk.falta && !mk.semCampo) {
    return { esc: ESC_NOME[e], marca: mk.nome, cor: mk.cor, metros: mk.buracos === 9 ? null : mk.metros ?? null, par: mk.par ?? null, cr: mk.cr ?? null, slope: mk.slope ?? null,
      sdPar: mk.buracos === 9 ? null : mk.sdPar ?? null, ano: null, nota: mk.buracos === 9 ? "9 buracos" : null };
  }
  const f = p.fora;
  // De Portugal sem marca conhecida: o escalão sabe-se, o resto fica por confirmar. Do EGR sem ficha: nada.
  if (!f) return p.egr && !p.marcas ? null : { esc: ESC_NOME[e], marca: null, metros: null, par: null, cr: null, slope: null, sdPar: null, ano: null, nota: null };
  if (!f.ref) return { esc: f.esc, marca: null, metros: null, par: null, cr: null, slope: null, sdPar: null, ano: null, nota: f.escNota };
  const d = f.distancias.find((x) => x.ano === f.ref!.ano && x.metros === f.ref!.metros && x.escalao === f.ref!.escalao);
  return { esc: f.esc, marca: d?.tee ?? null, metros: f.ref.metros, par: f.ref.par, cr: d?.cr ?? null, slope: d?.slope ?? null,
    sdPar: sdDoPar(f.ref.par, d?.cr, d?.slope), ano: f.ref.ano, nota: f.ref.doEscalao ? null : "quadro geral: sem o escalão dele" };
}

/* ---------- provas nos mesmos dias (fase 3) ---------- */
/** As outras provas com data que calham em algum dia desta (não se pode estar nas duas), por data. */
export function nosMesmosDias(p: Prova, todas: Prova[]): Prova[] {
  if (semData2027(p)) return [];
  const a = p.ini!, b = p.fim || p.ini!;
  return todas.filter((o) => o.id !== p.id && !semData2027(o) && o.ini! <= b && (o.fim || o.ini!) >= a)
    .sort((x, y) => x.ini!.localeCompare(y.ini!) || x.nome.localeCompare(y.nome, "pt"));
}

/** Ordenar linhas por uma chave: vazios sempre no fim, nas duas direcções. */
export function ordenar<T>(rows: T[], key: keyof T | string, dir: "asc" | "desc"): T[] {
  const d = dir === "asc" ? 1 : -1;
  const val = (r: T) => {
    const v = (r as Record<string, unknown>)[key as string];
    return typeof v === "number" || typeof v === "string" ? v : null;
  };
  return rows.slice().sort((a, b) => compareValuesNullsLast(val(a), val(b), d));
}

/* ---------- onde se joga: Portugal ou lá fora (19/12/2026) ---------- */
// Mariana, 19/12/2026: «esses filtros não estão muito óbvios… faz uma parte p/ Portugal e fora; e depois
// em cada um deles filtros lógicos». Em Portugal filtra-se pelo circuito; lá fora pelo tipo de prova e
// pelo país. O país vem da ficha da pesquisa (`fora.pais`, em português) ou do EGR (`egr.pais`, em inglês).
export type Onde = "pt" | "fora";
export const paisDaProva = (p: Prova): string | null => p.fora?.pais || p.egr?.pais || null;
export const ondeSeJoga = (p: Prova): Onde => { const pais = paisDaProva(p); return !pais || /^portugal/i.test(pais) ? "pt" : "fora"; };
export type ZonaId = "es" | "fr" | "uk" | "de" | "it" | "eur" | "usa" | "mundo";
export const ZONAS: readonly (readonly [ZonaId, string])[] = [
  ["es", "Espanha"], ["fr", "França"], ["uk", "Reino Unido e Irlanda"], ["de", "Alemanha"], ["it", "Itália"],
  ["eur", "Resto da Europa"], ["usa", "EUA"], ["mundo", "Fora da Europa"],
];
/** A zona de uma prova lá fora (as de Portugal → null). Várias países na ficha («Polónia / Chéquia») → resto da Europa. */
export function zonaDaProva(p: Prova): ZonaId | null {
  const pais = paisDaProva(p);
  if (!pais || ondeSeJoga(p) === "pt") return null;
  if (pais.includes("/")) return "eur";
  if (/espanha|spain|canárias/i.test(pais)) return "es";
  if (/frança|france/i.test(pais)) return "fr";
  if (/inglaterra|england|engalnd|escócia|scotland|gales|wales|irlanda|ireland|reino unido/i.test(pais)) return "uk";
  if (/alemanha|germany/i.test(pais)) return "de";
  if (/itália|italy/i.test(pais)) return "it";
  if (/^eua$|usa|estados unidos/i.test(pais)) return "usa";
  if (/emirados|áfrica do sul|south africa/i.test(pais)) return "mundo";
  return "eur";
}
/** A zona de uma prova em Portugal (Mariana, 19/12/2026: «da mesma forma que no "lá fora" em países, em
 *  Portugal podia ter zonas (sul, norte, centro e "outros")»). O Drive Tour traz a região da FPG (Norte,
 *  Tejo, Sul — Tejo conta como Centro); nas outras lê-se o campo. «Outros» = Madeira e Açores. Campo que
 *  não se reconhece → null (a página conta-o em «Outros»; o teste obriga a acrescentá-lo aqui). */
export type ZonaPtId = "norte" | "centro" | "sul" | "outros";
export const ZONAS_PT: readonly (readonly [ZonaPtId, string])[] = [["norte", "Norte"], ["centro", "Centro"], ["sul", "Sul"], ["outros", "Outros"]];
const ZONA_PT_CAMPO: readonly (readonly [ZonaPtId, RegExp])[] = [
  ["outros", /madeira|santo da serra|palheiro|porto santo|a[çc]ores|azores|terceira|s[ãa]o miguel|furnas|batalha golf/i],
  ["sul", /algarve|vilamoura|laguna|millennium|pinhal|quinta do lago|vale do lobo|penina|morgado|[áa]lamos|palmares|boavista|quinta da ria|quinta de cima|castro marim|quinta do vale|amendoeira|faldo|salgados|pine cliffs|monte rei|benamor|dom pedro|gramacho|vale da pinta|espiche|vila sol|balaia/i],
  ["norte", /oporto|\bporto\b|vidago|amarante|miramar|vale pis[ãa]o|estela|ponte de lima|braga|viana|axis/i],
  ["centro", /lisbo|estoril|belas|oeiras|aroeira|quinta do peru|santo est[êe]v[ãa]o|campo real|el rey|[óo]bidos|west cliffs|bom sucesso|tr[óo]ia|comporta|montado|penha longa|quinta da marinha|beloura|ribagolfe|viseu|caramulo|montebelo|coimbra|leiria|santar[ée]m/i],
];
export function zonaPtDaProva(p: Prova): ZonaPtId | null {
  if (ondeSeJoga(p) !== "pt") return null;
  const r = (p.regiao || "").trim().toLowerCase();
  if (r === "norte") return "norte";
  if (r === "tejo" || r === "centro") return "centro";
  if (r === "sul") return "sul";
  if (r === "madeira" || r === "açores" || r === "acores") return "outros";
  const txt = [p.local, p.campo, p.fora?.campoTexto].filter(Boolean).join(" ");
  return (ZONA_PT_CAMPO.find(([, re]) => re.test(txt)) || [null])[0];
}

/** Circuitos que só têm provas lá fora: um `circ=` antigo com eles passa para o bloco «Lá fora». */
const CIRC_SO_FORA = ["f-eu14", "f-u16", "f-usk", "f-usa", "egr"];

/* ---------- filtro e ordem ---------- */
/** `circs` filtra as de Portugal; `tipos` (circuito) e `zonas` (país) as de lá fora; `onde` mostra só um dos lados. */
export interface Filtro { escs: EscId[]; circs: string[]; wagr: boolean; passadas: boolean; aberta: string | null; sexo?: Sexo | null; semData?: boolean; onde?: Onde | null; tipos?: string[]; zonas?: ZonaId[]; zonasPt?: ZonaPtId[] }
/** O que se escolhe num lado SÓ mostra esse lado: escolher «Drive Tour» esconde as de fora, a não ser que
 *  também se escolha algo lá fora (Mariana, 19/12/2026: «seleciono o drive tour e aparecem outras… wtf?»).
 *  Sem nada escolhido em lado nenhum, aparecem todas. O lado escondido por `onde` não conta. */
export function escolhasDosLados(f: Pick<Filtro, "circs" | "onde" | "tipos" | "zonas" | "zonasPt">): { pt: boolean; fora: boolean } {
  return { pt: f.onde !== "fora" && (f.circs.length + (f.zonasPt?.length ?? 0)) > 0, fora: f.onde !== "pt" && ((f.tipos?.length ?? 0) + (f.zonas?.length ?? 0)) > 0 };
}
const passaOnde = (p: Prova, f: Filtro): boolean => {
  const o = ondeSeJoga(p);
  if (f.onde && o !== f.onde) return false;
  const tem = escolhasDosLados(f);
  if (o === "pt") {
    if (!tem.pt) return !tem.fora;
    return (!f.circs.length || f.circs.includes(p.circ)) && (!f.zonasPt?.length || f.zonasPt.includes(zonaPtDaProva(p) ?? "outros"));
  }
  if (!tem.fora) return !tem.pt;
  const z = zonaDaProva(p);
  return (!f.tipos?.length || f.tipos.includes(p.circ)) && (!f.zonas?.length || (z != null && f.zonas.includes(z)));
};
/** A prova joga-se neste sexo (sem sexos conhecidos, joga-se nos dois). */
export const jogaSexo = (p: Prova, sx: Sexo | null | undefined) => !sx || !p.sexos?.length || p.sexos.includes(sx);
/** As provas do filtro, por data. As sem data de 2027 só entram com `semData` (no fim, pela data de 2026). A aberta por link fica sempre. */
export function filtrarProvas(provas: Prova[], f: Filtro, hoje: string): Prova[] {
  return provas
    .filter((p) => passaOnde(p, f) && (!f.wagr || contaWAGR(p)) && jogaSexo(p, f.sexo) && (escaloesDaProva(p, f.escs).length > 0 || p.id === f.aberta) && (f.semData || !semData2027(p) || p.id === f.aberta) && (f.passadas || !jaDecorreu(p, hoje) || p.id === f.aberta))
    .slice()
    .sort((a, b) => chaveData(a).localeCompare(chaveData(b)) || a.nome.localeCompare(b.nome, "pt"));
}
/** Data para ordenar: o início; sem data de 2027, no fim, pela altura do ano da edição anterior. */
export const chaveData = (p: Prova) => (!semData2027(p) ? p.ini! : "9999-" + (edicao2026(p)?.ini.slice(5) || p.dataAprox?.slice(5) || ""));
export const escolhidos = (escs: EscId[]): EscId[] => (escs.length ? ESC.filter((e) => escs.includes(e)) : ESC);
/** Os escalões escolhidos que a prova tem (ex.: o Circuito Portugal Golf não tem Sub-12). Um escolhido
 *  que a prova não tem conta como aquele onde esses jogadores jogam (`sobe`: Sub-12 → Sub-14), sem repetir. */
export const escaloesDaProva = (p: Prova, escs: EscId[]): EscId[] => {
  if (!p.escaloes) return escolhidos(escs);
  const tem = p.escaloes;
  const es = escolhidos(escs).map((e) => (tem.includes(e) ? e : p.sobe?.[e] ?? null)).filter((e): e is EscId => e != null && tem.includes(e));
  return ESC.filter((e) => es.includes(e));
};

/* ---------- a marca de um jogador nas provas ---------- */
/** O escalão da página de quem nasceu em `anoNasc`, no ano de `data` — o da FPG, pelo ano civil
 *  (`escalaoAtDate`). Sub-10 e acima de Sub-18 não são escalões desta página → null. */
export function escalaoNaData(anoNasc: number, data: string): EscId | null {
  const n = parseSubNumber(escalaoAtDate(String(anoNasc), data));
  const e = n != null ? (`sub${n}` as EscId) : null;
  return e && ESC.includes(e) ? e : null;
}
export interface MarcaNaProva { prova: Prova; esc: EscId; marca: Marca }
/** As provas por jogar num campo (`campo` = chave do campo, a mesma do master) com a marca de um RAPAZ
 *  nascido em `anoNasc`: o escalão dele na data de cada prova (o que a prova não tem sobe — `sobe`) e a
 *  marca dos rapazes desse escalão. Por data. Sem data de 2027, sem o escalão ou sem marca, a prova fica de fora. */
export function marcasDoRapazNoCampo(provas: Prova[], campo: string, anoNasc: number, hoje: string): MarcaNaProva[] {
  const out: MarcaNaProva[] = [];
  for (const p of provas) {
    if (p.campo !== campo || semData2027(p) || jaDecorreu(p, hoje) || !jogaSexo(p, "M")) continue;
    const e0 = escalaoNaData(anoNasc, p.ini!);
    const esc = e0 ? escaloesDaProva(p, [e0])[0] : undefined;
    const marca = esc ? marcaDe(p, esc) : null;
    if (esc && marca?.nome) out.push({ prova: p, esc, marca });
  }
  return out.sort((a, b) => a.prova.ini!.localeCompare(b.prova.ini!));
}
/** Os anos de nascimento dos RAPAZES que jogam no escalão `esc` em `ano`: os do próprio escalão (`anos`)
 *  e os que lá caem numa das `provas` por ela não ter o deles (`sobem`: no Circuito Portugal Golf os Sub-12
 *  jogam no Sub-14), com essas provas. São os adversários de quem é desse escalão (Mariana, 10/12/2026:
 *  «estes miúdos que mencionas vão subir de escalão?» — comparava-o com os Sub-14 de 2026, de 2012). */
export interface AnosDoEscalao { anos: number[]; sobem: number[]; provasQueSobem: Prova[] }
export function anosDoEscalao(provas: Prova[], esc: EscId, ano: number): AnosDoEscalao {
  const candidatos = Array.from({ length: 16 }, (_, i) => ano - 20 + i);
  const anos = candidatos.filter((y) => escalaoNaData(y, `${ano}-01-01`) === esc);
  const sobem: number[] = [];
  const provasQueSobem: Prova[] = [];
  for (const p of provas) {
    if (!p.ini) continue;
    const ys = candidatos.filter((y) => {
      const e0 = escalaoNaData(y, p.ini!);
      return !anos.includes(y) && e0 != null && e0 !== esc && escaloesDaProva(p, [e0]).includes(esc);
    });
    if (ys.length) { provasQueSobem.push(p); for (const y of ys) if (!sobem.includes(y)) sobem.push(y); }
  }
  return { anos, sobem: sobem.sort(), provasQueSobem };
}
/** O ano das próximas provas: o da primeira por jogar; sem nenhuma, o de hoje. Em Dezembro de 2026 já é
 *  2027 — o escalão que conta para preparar as provas é o desse ano, não o que acaba. */
export function anoDasProximasProvas(provas: Prova[], hoje: string): number {
  const prox = provas.filter((p) => !semData2027(p) && !jaDecorreu(p, hoje)).map((p) => p.ini!).sort()[0];
  return yearOfDate(prox ?? hoje) ?? Number(hoje.slice(0, 4));
}

/* ---------- o endereço ---------- */
export interface Endereco { vista: Vista; esc: EscId[]; circ: string[]; wagr: boolean; passadas: boolean; prova: string | null; aba: AbaCampo | null; marca: string | null; sexo?: Sexo | null; semData?: boolean; onde?: Onde | null; tipo?: string[]; zona?: ZonaId[]; zonaPt?: ZonaPtId[] }
/** `?vista=&esc=&circ=&zonapt=&onde=pt|fora&tipo=&zona=&sexo=M|F&wagr=1&passadas=1&semdata=1&prova=&aba=&marca=` → estado
 *  (`circ` = circuitos de Portugal, os mesmos nomes do PJA; `tipo`/`zona` = lá fora). Um `circ=` antigo com
 *  circuitos só de fora (ex.: `circ=f-usa`) passa para `tipo`, com `onde=fora` se não trouxer nenhum de Portugal. */
export function lerEndereco(q: URLSearchParams): Endereco {
  const v = q.get("vista");
  const aba = q.get("aba");
  const circ0 = (q.get("circ") || "").split(",").filter(Boolean);
  const circ = circ0.filter((c) => !CIRC_SO_FORA.includes(c)), antigos = circ0.filter((c) => CIRC_SO_FORA.includes(c));
  const tipo = [...new Set([...(q.get("tipo") || "").split(",").filter(Boolean), ...antigos])];
  const zonas = ZONAS.map(([k]) => k);
  const ondeQ = q.get("onde");
  return {
    vista: v === "comparar" || v === "frequencia" || v === "wagr" ? v : "lista",
    esc: (q.get("esc") || "").split(",").filter((x): x is EscId => (ESC as string[]).includes(x)),
    circ,
    onde: ondeQ === "pt" || ondeQ === "fora" ? ondeQ : antigos.length && !circ.length ? "fora" : null,
    tipo,
    zona: (q.get("zona") || "").split(",").filter((x): x is ZonaId => (zonas as string[]).includes(x)),
    zonaPt: (q.get("zonapt") || "").split(",").filter((x): x is ZonaPtId => ZONAS_PT.some(([k]) => k === x)),
    sexo: q.get("sexo") === "M" || q.get("sexo") === "F" ? (q.get("sexo") as Sexo) : null,
    wagr: q.get("wagr") === "1",
    passadas: q.get("passadas") === "1",
    semData: q.get("semdata") === "1",
    prova: q.get("prova") || null,
    aba: aba === "refs" || aba === "pja" || aba === "buracos" ? aba : null,
    marca: q.get("marca") || null,
  };
}
/** Estado → parâmetros (só o que não é o de omissão). */
export function escreverEndereco(e: Endereco): URLSearchParams {
  const q = new URLSearchParams();
  if (e.vista !== "lista") q.set("vista", e.vista);
  if (e.esc.length) q.set("esc", ESC.filter((x) => e.esc.includes(x)).join(","));
  if (e.onde) q.set("onde", e.onde);
  if (e.circ.length && e.onde !== "fora") q.set("circ", e.circ.join(","));
  if (e.zonaPt?.length && e.onde !== "fora") q.set("zonapt", e.zonaPt.join(","));
  if (e.tipo?.length && e.onde !== "pt") q.set("tipo", e.tipo.join(","));
  if (e.zona?.length && e.onde !== "pt") q.set("zona", e.zona.join(","));
  if (e.sexo) q.set("sexo", e.sexo);
  if (e.wagr) q.set("wagr", "1");
  if (e.passadas) q.set("passadas", "1");
  if (e.semData) q.set("semdata", "1");
  if (e.prova && e.vista === "lista") {
    q.set("prova", e.prova);
    if (e.aba && e.aba !== "buracos") q.set("aba", e.aba);
    if (e.marca) q.set("marca", e.marca);
  }
  return q;
}

/* ---------- resultados (o ficheiro que a app publica ao vivo) ---------- */
export interface AoVivoJogador {
  nome: string; fed?: string | number | null; clube?: string; country?: string; escalao?: string; sexo?: string;
  pos?: number | null; toPar?: number | null; buracos?: number | null; voltas?: { volta: number; gross?: number | null }[];
}
export interface AoVivoProva { url?: string; lidoEm?: string; voltas?: number; voltaAberta?: number | null; jogadores: AoVivoJogador[] }
export interface AoVivo { geradoEm?: string; provas: Record<string, AoVivoProva> }
export interface LinhaRes {
  nome: string; clube: string; pais: string; pt: boolean; manuel: boolean; toPar: number | null; buracos: number | null;
  nVoltas: number; v: (number | null)[]; total: number | null; lugar: number | null; empate: boolean;
}
export interface GrupoRes { chave: string; titulo: string; url: string | null; linhas: LinhaRes[] }
export interface ResultadosProva { grupos: GrupoRes[]; voltas: number; aberta: number | null; lidoEm: string | null }
const numEsc = (e: string) => { const m = String(e || "").match(/\d+/); return m ? Number(m[0]) : 0; };

/** As classificações de uma prova: um grupo por lista e escalão (Rapazes Sub-23, Raparigas Sub-14…),
 *  o lugar contado dentro do grupo (empates «T»), as pancadas de cada volta e o total. */
export function resultadosDaProva(av: AoVivo | null, chaves: string[] | null | undefined): ResultadosProva | null {
  const provas = (av && av.provas) || {};
  const ps = (chaves || []).map((k) => [k, provas[k]] as const).filter(([, p]) => p && Array.isArray(p.jogadores) && p.jogadores.length);
  if (!ps.length) return null;
  const grupos: GrupoRes[] = [];
  let voltas = 0, aberta: number | null = null, lidoEm: string | null = null;
  for (const [k, p] of ps) {
    voltas = Math.max(voltas, p.voltas || 0);
    // Volta «aberta» atrás da última jogada (ficou da leitura anterior) não conta.
    const jogadas = Math.max(0, ...p.jogadores.map((j) => (j.voltas || []).length));
    if (p.voltaAberta && p.voltaAberta >= jogadas) aberta = Math.max(aberta || 0, p.voltaAberta);
    if (p.lidoEm && (!lidoEm || p.lidoEm > lidoEm)) lidoEm = p.lidoEm;
    const porEsc = new Map<string, AoVivoJogador[]>();
    for (const j of p.jogadores) { const e = j.escalao || ""; if (!porEsc.has(e)) porEsc.set(e, []); porEsc.get(e)!.push(j); }
    for (const e of [...porEsc.keys()].sort((a, b) => numEsc(b) - numEsc(a))) {
      const js = porEsc.get(e)!;
      const sexo = js.some((j) => j.sexo === "F") && !js.some((j) => j.sexo === "M") ? "F" : "M";
      const linhas = js.map((j) => {
        const vs: Record<number, number> = {};
        for (const v of j.voltas || []) if (v && v.gross) vs[v.volta] = v.gross;
        const ultima = Math.max(0, ...(j.voltas || []).map((v) => v.volta || 0));
        const emJogo = !!aberta && ultima === aberta && j.buracos != null && j.buracos < 18;
        const tot = Object.values(vs);
        return {
          nome: j.nome, clube: j.clube || "", pais: j.country || "", pt: isPtCountry(j.country), manuel: String(j.fed ?? "") === MANUEL_FED,
          posFonte: typeof j.pos === "number" ? j.pos : null as number | null, toPar: typeof j.toPar === "number" ? j.toPar : null,
          buracos: emJogo ? j.buracos ?? null : null, nVoltas: tot.length, vs, total: tot.length ? soma(tot) : null,
        };
      });
      // Quem tem menos voltas do que os outros (desistiu, ficou de fora) fica sem lugar, no fim.
      const maxV = Math.max(0, ...linhas.map((l) => l.nVoltas));
      for (const l of linhas) if (l.nVoltas < maxV - (aberta ? 1 : 0)) l.posFonte = null;
      const out: LinhaRes[] = linhas.map((l) => {
        const lugar = l.posFonte == null ? null : 1 + linhas.filter((o) => o.posFonte != null && o.posFonte < l.posFonte!).length;
        const empate = l.posFonte != null && linhas.some((o) => o !== l && o.posFonte === l.posFonte);
        const v: (number | null)[] = [];
        for (let n = 1; n <= voltas; n++) v.push(l.vs[n] ?? null);
        return { nome: l.nome, clube: l.clube, pais: l.pais, pt: l.pt, manuel: l.manuel, toPar: l.toPar, buracos: l.buracos, nVoltas: l.nVoltas, v, total: l.total, lugar, empate };
      });
      grupos.push({ chave: k, titulo: (sexo === "F" ? "Raparigas" : "Rapazes") + (e ? " " + e.replace(/^Sub\s*/i, "Sub-") : ""), url: p.url || null, linhas: out });
    }
  }
  return { grupos, voltas, aberta, lidoEm };
}
/** Estado dos resultados: finais, ao vivo (volta N) ou depois da volta N. */
export function estadoRes(p: Prova, r: ResultadosProva, hoje: string): { final: boolean; txt: string } {
  const acabou = (!!p.ini && hoje > (p.fim || p.ini)) || (!r.aberta && r.grupos.every((g) => g.linhas.every((l) => l.nVoltas >= r.voltas || l.lugar == null)));
  const maxV = Math.max(0, ...r.grupos.flatMap((g) => g.linhas.map((l) => l.nVoltas)));
  return acabou ? { final: true, txt: "Resultados finais" } : r.aberta ? { final: false, txt: "Ao vivo · " + r.aberta + ".ª volta" } : { final: false, txt: "Depois da " + maxV + ".ª volta" };
}
