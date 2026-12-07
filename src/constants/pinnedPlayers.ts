/**
 * pinnedPlayers.ts — Jogadores fixados no topo das listas de /jogadores
 * (JogadoresListPage e a barra lateral da ficha), quando o pin ⭐ está activo
 * e a ordenação é por Nome.
 *
 * Ordem:
 *   1) Manuel (52884)
 *   2) Gastão (59252)
 *   3) Em cada escalão Sub-10 → Sub-18, o top 5 do Campeonato Nacional de Jovens
 *      2026 (Aroeira) MAIS os 5 HCP mais baixos de hoje (empate no 5.º → entram
 *      todos; HCP 54 e «Sem HCP» não contam; quem está nas duas listas conta uma
 *      vez). Primeiro os RAPAZES de
 *      todos os escalões, depois as RAPARIGAS; dentro de cada escalão pelo HCP
 *      (o mais baixo primeiro; sem HCP no fim; empate → lugar no Nacional).
 *      Mais os escolhidos à mão (`ESCOLHIDOS`), no escalão deles, pela mesma ordem.
 *
 * Pedidos da Mariana, 30/11/2026: «esse top5 de cada escalão devia estar
 * ordenado por hcp»; «as meninas podem ser todas depois dos meninos»; «em vez dos
 * 5 melhor do camp nacional, temos de incluir os 5 hcp mais baixos dos
 * escalões... se coincidirem bom, senão ficam todos»; e a cor da estrela diz de
 * onde veio cada um (`origem`).
 *
 * O top 5 de HCP calcula-se do universo que a lista recebe (`buildPins`): na
 * /jogadores, todos os federados activos; na barra lateral, os jogadores
 * seguidos. O do Nacional são fed codes resolvidos a partir de
 * `nacionais-jovens.json` (top10 do CNJ 2026) cruzado com
 * `players.json`/`federados.json` — actualizar quando houver um novo Nacional.
 */
import { compareNullsLast } from "../hooks/useSort";

/** Sempre no topo, por esta ordem. */
const FIXOS = ["52884", "59252"]; // Manuel Goulartt Medeiros, Gastão Thomaz Medeiros

/** Campeonato Nacional de Jovens 2026 — top 5 por escalão|sexo, pelo lugar. */
const NACIONAL_2026: Readonly<Record<string, readonly string[]>> = {
  "Sub-10|M": ["54264", "52815", "54330", "52713", "56641"],
  "Sub-12|M": ["49085", "52884", "53645", "51180", "48946"], // 2.º = Manuel
  "Sub-14|M": ["49124", "42908", "43968", "51524", "46299"],
  "Sub-16|M": ["40534", "43732", "40115", "51074", "46591"],
  "Sub-18|M": ["42845", "37010", "42205", "39552", "38334"],
  "Sub-12|F": ["48971", "49328", "46314", "48113", "51803"],
  "Sub-14|F": ["45393", "49076", "46310", "48794", "53847"],
  "Sub-16|F": ["46437", "40981", "51523", "55270", "46489"],
  "Sub-18|F": ["43832", "41131", "47078", "46589", "40990"],
};

/** Escolhidos à mão pela Mariana, além das duas regras (escalão|sexo → feds). */
const ESCOLHIDOS: Readonly<Record<string, readonly string[]>> = {
  // Gabriel Costa (Amendoeira, HCP 12.0 — 9.º Sub-12 M por HCP a 30/11/2026):
  // «põe o gabriel também nos fixados» (30/11/2026).
  "Sub-12|M": ["53838"],
  // Francisco Vilardell Carvalho (Vale Pisão, nascido em 2013, HCP 4.9 a 07/12/2026):
  // «quero que o FRANCISCO #52856 seja um dos jogadores em destaque desta lista» (07/12/2026).
  "Sub-14|M": ["52856"],
};
const ESCOLHIDO = new Set(Object.values(ESCOLHIDOS).flat());

const ESCALOES = ["Sub-10", "Sub-12", "Sub-14", "Sub-16", "Sub-18"];
/** Rapazes de todos os escalões primeiro, depois as raparigas. */
const GRUPOS = [...ESCALOES.map(e => `${e}|M`), ...ESCALOES.map(e => `${e}|F`)];
const GRUPO_IDX = new Map(GRUPOS.map((g, i) => [g, i]));

/** Quantos HCP mais baixos entram por escalão|sexo. */
const TOP_HCP = 5;
/** Daqui para cima não conta para os «HCP mais baixos»: 54 é o máximo, com que
 *  se começa (nas Sub-10 F o 5.º era 54 e o empate puxava ~30 meninas), e 99 é
 *  «Sem HCP» na FPG. */
const HCP_LIMITE = 54;

const NO_NACIONAL: ReadonlyMap<string, { grupo: string; lugar: number }> = new Map(
  Object.entries(NACIONAL_2026).flatMap(([grupo, feds]) => feds.map((fed, lugar) => [fed, { grupo, lugar }] as const)),
);

/** Porque está fixado: Manuel/Gastão sem outro motivo, o Nacional, o HCP, os
 *  dois, ou escolhido à mão (sem entrar por nenhuma das regras). */
export type PinOrigem = "fixo" | "nacional" | "hcp" | "ambos" | "escolha";

/** Legenda de cada origem (título da estrela e legenda da lista). */
export const PIN_ORIGEM_LABEL: Readonly<Record<PinOrigem, string>> = {
  fixo: "Fixado no topo",
  nacional: "Top 5 do Campeonato Nacional de Jovens 2026",
  hcp: "Um dos 5 HCP mais baixos do escalão",
  ambos: "Top 5 do Nacional 2026 e um dos 5 HCP mais baixos do escalão",
  escolha: "Escolhido à mão",
};

export interface PinInfo {
  /** 0 = Manuel, 1 = Gastão, 2… = escalões pela ordem de GRUPOS. */
  group: number;
  /** Desempate dentro do grupo: lugar no Nacional (quem só entra pelo HCP vem depois). */
  rank: number;
  origem: PinOrigem;
}
export type PinMap = ReadonlyMap<string, PinInfo>;

/** O que é preciso saber de cada jogador para escolher e ordenar os fixados. */
export interface PinCandidate {
  fed: string;
  hcp?: number | null;
  escalao?: string;
  sex?: string;
  inactive?: boolean;
}

const temHcpDeJogo = (p: PinCandidate): p is PinCandidate & { hcp: number } =>
  p.hcp != null && Number.isFinite(p.hcp) && p.hcp < HCP_LIMITE;

/** Escolhe os fixados de um universo de jogadores (ver o cabeçalho). */
export function buildPins(universo: readonly PinCandidate[]): PinMap {
  // 5 HCP mais baixos de cada escalão|sexo; empate no 5.º lugar → entram todos.
  const porGrupo = new Map<string, (PinCandidate & { hcp: number })[]>();
  for (const p of universo) {
    if (p.inactive || !temHcpDeJogo(p)) continue;
    const g = `${p.escalao}|${p.sex}`;
    if (!GRUPO_IDX.has(g)) continue;
    const lista = porGrupo.get(g);
    if (lista) lista.push(p); else porGrupo.set(g, [p]);
  }
  const peloHcp = new Map<string, string>(); // fed → grupo
  for (const [g, lista] of porGrupo) {
    lista.sort((a, b) => a.hcp - b.hcp);
    const corte = lista[Math.min(TOP_HCP, lista.length) - 1].hcp;
    for (const p of lista) {
      if (p.hcp > corte) break;
      peloHcp.set(p.fed, g);
    }
  }

  const origem = (fed: string): PinOrigem => {
    const n = NO_NACIONAL.has(fed), h = peloHcp.has(fed);
    return n && h ? "ambos" : n ? "nacional" : h ? "hcp" : ESCOLHIDO.has(fed) ? "escolha" : "fixo";
  };
  const pins = new Map<string, PinInfo>();
  FIXOS.forEach((fed, i) => pins.set(fed, { group: i, rank: 0, origem: origem(fed) }));
  const juntar = (fed: string, grupo: string) => {
    if (pins.has(fed)) return; // Manuel/Gastão já estão; quem está nas duas listas conta uma vez
    pins.set(fed, {
      group: FIXOS.length + (GRUPO_IDX.get(grupo) ?? 0),
      rank: NO_NACIONAL.get(fed)?.lugar ?? TOP_HCP + 100,
      origem: origem(fed),
    });
  };
  for (const [fed, { grupo }] of NO_NACIONAL) juntar(fed, grupo);
  for (const [fed, grupo] of peloHcp) juntar(fed, grupo);
  for (const [grupo, feds] of Object.entries(ESCOLHIDOS)) for (const fed of feds) juntar(fed, grupo);
  return pins;
}

/** O que a comparação precisa de cada jogador. */
export interface PinnedItem {
  fed: string;
  hcp?: number | null;
}

/** Ordem dos fixados entre dois jogadores: quem está fixado primeiro; entre
 *  fixados, pelo grupo e, dentro do grupo, pelo HCP (vazios no fim, empate →
 *  lugar no Nacional). 0 quando nenhum é fixado — aí vale a ordenação normal.
 *  Um só sítio (10/11/2026 — estava copiada na lista e no filtro). */
export function comparePinned(a: PinnedItem, b: PinnedItem, pins: PinMap): number {
  const pa = pins.get(a.fed), pb = pins.get(b.fed);
  if (pa == null && pb == null) return 0;
  if (pa == null) return 1;
  if (pb == null) return -1;
  if (pa.group !== pb.group) return pa.group - pb.group;
  return compareNullsLast(a.hcp, b.hcp, 1) || pa.rank - pb.rank;
}
