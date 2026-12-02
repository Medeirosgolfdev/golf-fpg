/**
 * src/data/camposDificuldade.ts — a «dificuldade real» das marcas (campo + tee + sexo), lida de
 * /data/campos-dificuldade.json (gerado por scripts/dificuldade-campos/modelo.js; ver o LEIA-ME
 * dessa pasta). Tipos, rótulos dos estados e os filtros/ordenação da tabela da /campos.
 *
 * Efeito (`ef`): quanto o SD sai, em média, acima (+) ou abaixo (−) do que o handicap de cada
 * jogador faz esperar nessa marca, depois de descontar o nível do jogador nesse ano, a época do
 * ano e o tipo de prova. Negativo = mais fácil de fazer SD baixos do que o rating diz.
 */
import { compareNullsLast, compareTextNullsLast } from "../hooks/useSort";
import { compareEscalaoRaw } from "./model/escalao";
import { chaveCampo } from "../utils/chaveCampo";

export type EstadoMarca = "confirmado" | "casa" | "sem-visitantes" | "concentrado" | "modalidade" | "modelo" | "sem-diferenca" | "insuficiente";

export interface MarcaDificuldade {
  key: string;
  campo: string;
  tee: string;
  cor: string | null;
  sx: "M" | "F";
  metros: number | null;
  par: number | null;
  /** CR/Slope que as voltas usaram (uma marca re-ratada a meio fica em duas linhas). */
  cr: number | null;
  slope: number | null;
  /** O rating é o actual do master (senão: rating antigo, de antes de um re-rating). */
  ratingActual: boolean;
  sdDoPar: number | null;
  n: number;
  maxJogador: number;
  seProva: number | null;
  seJogador: number | null;
  p: number | null;
  significativo: boolean | null;
  efSemMaiorProva: number | null;
  efStableford: number | null;
  efOutras: number | null;
  jogadores: number;
  provas: number;
  maxProva: number;
  provasAbaixo: number;
  provasAcima: number;
  ef: number | null;
  se: number | null;
  icLo: number | null;
  icHi: number | null;
  efSemCasa: number | null;
  nSemCasa: number;
  anos: string[];
  estado: EstadoMarca;
}

export interface CamposDificuldade {
  geradoEm: string;
  janela: string[];
  criterios: { maxHi: number; minVoltasJogadorAno: number; bootstrap: number; minVoltas: number; minProvas: number; minJogadores: number; fdr: number; maxPesoProva: number; maxPesoJogador: number; minVoltasSemCasa: number; minFracaoSemCasa: number };
  totais: { voltas: number; jogadores: number; jogadorAno: number; provas: number; marcas: number; voltasSemCasa: number };
  efeitosMes: Record<string, number>;
  efeitosTipo: Record<string, number>;
  voltasPorTipo: Record<string, number>;
  marcas: MarcaDificuldade[];
}

export const URL_CAMPOS_DIFICULDADE = "/data/campos-dificuldade.json";

/** Rótulo, classe da pílula e explicação de cada estado (a ordem é a da tabela). */
export const ESTADOS: Record<EstadoMarca, { label: string; cls: string; ordem: number; title: string }> = {
  confirmado: { label: "Confirmado", cls: "p-good", ordem: 0, title: "Diferença clara (fora do intervalo de 95 %, com correcção para as muitas marcas testadas), em vários torneios e com vários jogadores, aguenta-se sem o torneio com mais voltas e mantém-se sem os jogadores da casa" },
  "sem-visitantes": { label: "Sem jogadores de fora", cls: "p-warn", ordem: 1, title: "Quase todas as voltas são dos jogadores da casa (do clube; nas ilhas, de quem lá vive): sem pelo menos 20 voltas de jogadores de fora não dá para separar o campo da vantagem de o conhecer" },
  casa: { label: "Efeito dos sócios", cls: "p-warn", ordem: 2, title: "Sem os jogadores da casa a diferença desaparece, muda de sinal ou fica em menos de metade: é vantagem de quem conhece o campo, não do campo" },
  concentrado: { label: "Um torneio pesa demais", cls: "p-warn", ordem: 3, title: "Um só torneio tem 60 % ou mais das voltas, um jogador tem 40 % ou mais, ou a diferença não se aguenta sem o torneio com mais voltas" },
  modalidade: { label: "Depende da modalidade", cls: "p-warn", ordem: 4, title: "A diferença muda de sinal entre as provas Stableford e as outras" },
  modelo: { label: "Depende das contas", cls: "p-warn", ordem: 5, title: "Com outra maneira razoável de descontar o que os miúdos melhoram ao longo do ano (época de Setembro a Agosto), a diferença deixa de ser clara — típico das provas que são sempre no mesmo mês" },
  "sem-diferenca": { label: "Como o rating", cls: "p-muted", ordem: 6, title: "A diferença não se distingue do zero com segurança: o campo joga como o CR/Slope diz (na USKids: como a marca média do escalão)" },
  insuficiente: { label: "Poucos dados", cls: "p-muted", ordem: 7, title: "Menos de 20 voltas, de 5 torneios ou de 8 jogadores — não se tira conclusão" },
};

export type ChaveOrdem = "campo" | "tee" | "sx" | "ef" | "ic" | "semCasa" | "n" | "jogadores" | "provas" | "estado";

/** Ordenação da tabela (vazios sempre no fim). */
export function compararMarcas(a: MarcaDificuldade, b: MarcaDificuldade, k: ChaveOrdem, dir: 1 | -1): number {
  switch (k) {
    case "campo": return compareTextNullsLast(a.campo, b.campo, dir) || compareNullsLast(b.metros, a.metros, 1);
    case "tee": return compareNullsLast(a.metros, b.metros, dir);
    case "sx": return compareTextNullsLast(a.sx, b.sx, dir);
    case "ef": return compareNullsLast(a.ef, b.ef, dir);
    case "ic": return compareNullsLast(a.se, b.se, dir);
    case "semCasa": return compareNullsLast(a.efSemCasa, b.efSemCasa, dir);
    case "n": return compareNullsLast(a.n, b.n, dir);
    case "jogadores": return compareNullsLast(a.jogadores, b.jogadores, dir);
    case "provas": return compareNullsLast(a.provas, b.provas, dir);
    case "estado": return (ESTADOS[a.estado].ordem - ESTADOS[b.estado].ordem) * dir || compareNullsLast(a.ef, b.ef, 1);
  }
}

export interface FiltroMarcas {
  courseKey?: string | null;
  sexo: "ALL" | "M" | "F";
  tee?: string | null;
  soConfirmados?: boolean;
  comPoucosDados?: boolean;
}

/** As marcas que a tabela mostra. */
export function filtrarMarcas(marcas: MarcaDificuldade[], f: FiltroMarcas): MarcaDificuldade[] {
  return marcas.filter((m) =>
    (!f.courseKey || m.key === f.courseKey)
    && (f.sexo === "ALL" || m.sx === f.sexo)
    && (!f.tee || m.tee === f.tee)
    && (!f.soConfirmados || m.estado === "confirmado")
    && (f.comPoucosDados || m.estado !== "insuficiente"));
}

/* ── USKids: dificuldade em PANCADAS (scripts/dificuldade-campos/uskids.js) ──────────────────────
 * A USKids não usa handicap nem publica CR/Slope para as distâncias dos escalões: cada miúdo
 * compara-se consigo próprio (mesmo ano e escalão). `ef` = pancadas a mais (+) ou a menos (−) nesta
 * marca (campo + jardas do escalão) do que na marca média desse escalão. */

export interface MarcaUskids {
  campoKey: string;
  campo: string;
  outrosNomes: string[];
  escalao: string;
  sx: "M" | "F";
  jardasDe: number | null;
  jardasAte: number | null;
  par: number | null;
  /** Série do torneio («Holiday Classic», «Florida - Spring State Invitational», «Provas locais»). */
  serie: string;
  /** Torneio de várias voltas (campeonato), não uma prova local de uma volta. */
  campeonato: boolean;
  n: number;
  jogadores: number;
  provas: number;
  maxProva: number;
  provasAbaixo: number;
  provasAcima: number;
  maxJogador: number;
  ef: number | null;
  se: number | null;
  seProva: number | null;
  seJogador: number | null;
  p: number | null;
  significativo: boolean | null;
  efSemMaiorProva: number | null;
  efAlternativo: number | null;
  icLo: number | null;
  icHi: number | null;
  efSemCasa: number | null;
  nSemCasa: number;
  anos: string[];
  torneios: { nome: string; n: number }[];
  estado: EstadoMarca;
}

export interface CamposDificuldadeUskids {
  geradoEm: string;
  unidade: "pancadas";
  anos: string[];
  criterios: CamposDificuldade["criterios"] & { minVoltasNaTabela: number };
  totais: { voltas: number; jogadores: number; provas: number; marcas: number; marcasNaTabela: number; voltasSemCasa: number };
  efeitosTipo: Record<string, number>;
  melhoriaPorAno: Record<string, number>;
  semTendencia: string[];
  /** Ligação dos miúdos entre torneios pelo nome + terra, medida nos que têm nº de membro. */
  identidade?: { taxaHomonimos: number | null; taxaPartidos: number | null; homonimos: number; chavesNomeTerraComMembro: number };
  residuoPorMes: Record<string, number>;
  marcas: MarcaUskids[];
}

export const URL_CAMPOS_DIFICULDADE_USKIDS = "/data/campos-dificuldade-uskids.json";

/* ── Por nível de handicap (02/12/2026) ─────────────────────────────────────────────────────────
 * `scripts/dificuldade-campos/por-hcp.js`: cada volta de 18 buracos no campo comparada com o
 * próprio jogador noutros campos (±6 meses), por faixa de HI — TODOS os handicaps (o modelo
 * principal só usa HI ≤ 10). Pedido dela: a Quinta do Fojo, onde os HCP altos fazem SD óptimos. */
export interface FaixaHcp { voltas: number; jogadores: number; dif: number; ep: number | null; melhorPct: number }
export interface CamposDificuldadeHcp {
  geradoEm: string;
  desde: string;
  janelaDias: number;
  minOutras: number;
  faixas: { key: string; label: string }[];
  totais: { voltas: number; campos: number };
  campos: Record<string, { nome: string; faixas: Record<string, FaixaHcp> }>;
}
export const URL_CAMPOS_DIFICULDADE_HCP = "/data/campos-dificuldade-hcp.json";

/** A diferença conta (cor) só com 5+ jogadores e mais de 2 erros-padrão de distância do zero. */
export function faixaHcpClara(f: FaixaHcp): boolean {
  return f.ep != null && f.jogadores >= 5 && Math.abs(f.dif) > 2 * f.ep;
}

export type ChaveOrdemUskids = "campo" | "escalao" | "serie" | "jardas" | "ef" | "ic" | "semCasa" | "n" | "jogadores" | "provas" | "estado";

export function compararMarcasUskids(a: MarcaUskids, b: MarcaUskids, k: ChaveOrdemUskids, dir: 1 | -1): number {
  switch (k) {
    case "campo": return compareTextNullsLast(a.campo, b.campo, dir) || compareEscalaoTexto(a.escalao, b.escalao);
    case "escalao": return compareEscalaoTexto(a.escalao, b.escalao) * dir || compareNullsLast(a.ef, b.ef, 1);
    case "serie": return compareTextNullsLast(a.serie, b.serie, dir) || compareNullsLast(a.ef, b.ef, 1);
    case "jardas": return compareNullsLast(a.jardasDe, b.jardasDe, dir);
    case "ef": return compareNullsLast(a.ef, b.ef, dir);
    case "ic": return compareNullsLast(a.se, b.se, dir);
    case "semCasa": return compareNullsLast(a.efSemCasa, b.efSemCasa, dir);
    case "n": return compareNullsLast(a.n, b.n, dir);
    case "jogadores": return compareNullsLast(a.jogadores, b.jogadores, dir);
    case "provas": return compareNullsLast(a.provas, b.provas, dir);
    case "estado": return (ESTADOS[a.estado].ordem - ESTADOS[b.estado].ordem) * dir || compareNullsLast(a.ef, b.ef, 1);
  }
}

/** Escalões USKids pela ordem de sempre (rapazes primeiro, depois pela idade). */
const compareEscalaoTexto = (a: string, b: string) => compareEscalaoRaw(a, b, { source: "uskids", sexFirst: true });

export interface FiltroUskids {
  chaveDoCampo?: string | null;
  sexo: "ALL" | "M" | "F";
  escalao?: string | null;
  texto?: string;
  soConfirmados?: boolean;
  comPoucosDados?: boolean;
}

/** As marcas USKids que a tabela mostra. `chaveDoCampo` = chaveCampo(nome do campo aberto na /campos). */
export function filtrarMarcasUskids(marcas: MarcaUskids[], f: FiltroUskids, mesmoCampo: (a: string, b: string) => boolean): MarcaUskids[] {
  const t = (f.texto ?? "").trim().toLowerCase();
  // O campo aberto na /campos: pela chave da linha ou por qualquer dos nomes que a fonte usou nela.
  const doCampo = (m: MarcaUskids) => !f.chaveDoCampo || mesmoCampo(m.campoKey.split("#")[0], f.chaveDoCampo)
    || [m.campo, ...m.outrosNomes].some((n) => mesmoCampo(chaveCampo(n), f.chaveDoCampo as string));
  return marcas.filter((m) =>
    doCampo(m)
    && (f.sexo === "ALL" || m.sx === f.sexo)
    && (!f.escalao || m.escalao === f.escalao)
    && (!t || m.campo.toLowerCase().includes(t) || m.serie.toLowerCase().includes(t) || m.outrosNomes.some((x) => x.toLowerCase().includes(t)))
    && (!f.soConfirmados || m.estado === "confirmado")
    && (f.comPoucosDados || m.estado !== "insuficiente"));
}

/** Escalões presentes, por idade. */
export function escaloesPresentes(marcas: MarcaUskids[]): string[] {
  return [...new Set(marcas.map((m) => m.escalao))].sort(compareEscalaoTexto);
}

/** Nomes de tee presentes (para o filtro), dos mais comuns para os menos. */
export function teesPresentes(marcas: MarcaDificuldade[]): string[] {
  const c = new Map<string, number>();
  for (const m of marcas) c.set(m.tee, (c.get(m.tee) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt")).map(([t]) => t);
}
