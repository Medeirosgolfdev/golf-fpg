/**
 * src/ui/circuit/repetentes.ts — quem do field de hoje já jogou uma edição
 * ANTERIOR da prova, em qualquer escalão (Mariana, 30/11/2026: «se o jogador já
 * participou numa edição anterior, mesmo que noutro escalão»). Cálculo puro; a
 * coluna é da AdmissionsTab (prop `edicoes`, hook `useRepetentes`), igual em
 * todas as páginas.
 *
 * As edições são as mesmas das abas «Edições anteriores»: o CircuitShell agrupa-as
 * pela `editionKey` da página; a /FPG pelo clube + família do nome
 * (`pages/fpg/fpgPastEditions.tsx`). Aqui contam TODAS as divisões de cada edição —
 * quem jogou Sub 12 o ano passado e hoje se inscreve em Sub 14 é repetente.
 *
 * Quem é quem: federado-senão-nome com as guardas de homónimos (`indexPlayers`),
 * UM índice por edição com as divisões todas juntas (um homónimo com outro
 * federado noutro escalão da mesma edição também trava o nome).
 *
 * Nome escrito de outra maneira (10/12/2026, Mariana: «o manuel participou em 2026
 * e 2025» — a BlueGolf escreveu «Manuel Medeiros» em 2025 e «Manuel Francisco
 * Medeiros» em 2026; «Miroslavs Bogdanovs» nos resultados e «Miroslav» na lista de
 * 2027): quando o nome do inscrito NÃO está na edição, vale a ficha do Kids 2 — a
 * mesma da seta ↗ (`fichaDoKids`, que conhece os nomes de cada jogador e o
 * `juniorId` que a lista de inscritos traga). Nunca contra o federado, e nunca
 * quando o nome está lá mas é de várias pessoas (aí a guarda dos homónimos manda).
 */
import type { CircuitEntry, CircuitDivision } from "./types";
import type { PastEditionPlayer } from "./PastEditionsTable";
import { buildPastEditionFromTournament, buildPastEditionFromTotals } from "./pastEditions";
import { editionPlaces } from "./repeaters";
import { indexPlayers, isFedFpg, playerKey } from "../../utils/playerKey";
import { vetKey } from "../../utils/normName";
import { diaIso } from "../../utils/dias";
import type { QuemEKids } from "../../data/kidsFicha";

/** As edições de uma prova, para a coluna dos repetentes das Inscrições. */
export interface EdicoesDaProva {
  /** As edições da prova (as mesmas da aba «Edições anteriores»; a de hoje pode vir). */
  editions: CircuitEntry[];
  /** Id da edição de hoje. */
  currentId: string;
}

/** Uma participação numa edição anterior. */
export interface Participacao {
  /** Id da edição. */
  id: string;
  year: number;
  /** Dia de início (ISO), quando a edição o tem. */
  date: string | null;
  /** Nome da edição (distingue as etapas do mesmo ano). */
  label: string | null;
  /** Escalão em que jogou (null quando a edição não tem escalões: «—»). */
  division: string | null;
  /** Pancadas (sem cartão → null). */
  total: number | null;
  /** Pancadas face ao par do campo (soma das voltas jogadas; sem par → null). */
  toPar: number | null;
  /** Voltas com pancadas, e as da edição. */
  voltas: number;
  voltasProva: number;
  /** Lugar no escalão, pela regra única dos lugares (`editionPlaces`). */
  pos: number | null;
}

/** Uma edição já carregada: a entrada e as suas divisões. */
export interface EdicaoCarregada { entry: CircuitEntry; divisions: CircuitDivision[] }

/** Procura as participações de um inscrito (mais recente primeiro; vazio = não repete).
 *  `juniorId`: a ficha do Kids 2 que a lista de inscritos dá (ganha ao nome). */
export type Repetentes = (fed: unknown, nome: string | null | undefined, juniorId?: string | null) => Participacao[];

/** A ficha do Kids 2 de um jogador — o id, pelo mesmo caminho da seta ↗
 *  (`fichaDoKids`); nada quando não há ficha ou o nome é só de um homónimo. */
export type FichaDoJogador = (q: QuemEKids) => string | null | undefined;

const generico = (s: string | null | undefined) => !s || /^[—–-]+$/.test(s.trim());

/** `e` jogou-se antes de `cur`? Pelo dia de início quando os dois o têm, senão pelo ano. */
function antes(e: CircuitEntry, cur: CircuitEntry): boolean {
  const de = diaIso(e.dateStart), dc = diaIso(cur.dateStart);
  if (de && dc) return de < dc;
  return e.year != null && cur.year != null && e.year < cur.year;
}

/**
 * As edições ANTERIORES à de hoje (`currentId`): as que começaram antes dela. As
 * outras divisões da MESMA prova (a dos rapazes e a das raparigas no mesmo dia, o
 * código real ao lado do provisório) não são edições anteriores. Sem a de hoje na
 * lista, contam todas as outras.
 */
export function edicoesAnteriores(editions: readonly CircuitEntry[], currentId: string): CircuitEntry[] {
  const cur = editions.find((e) => e.id === currentId);
  return editions.filter((e) => e.id !== currentId && (!cur || antes(e, cur)));
}

/**
 * O índice dos repetentes sobre edições anteriores já carregadas (as de
 * `edicoesAnteriores`, com as divisões). Uma participação por edição: um jogador
 * que a fonte põe em duas divisões da mesma edição (a prova conjunta «U21 & U16»
 * sem idade gravada) conta uma vez.
 *
 * `fichaDe` (opcional): a ficha do Kids 2 de cada jogador, para o mesmo jogador
 * com o nome escrito de outra maneira noutra edição (ver o topo do ficheiro).
 */
export function repetentesDasEdicoes(carregadas: readonly EdicaoCarregada[], fichaDe?: FichaDoJogador): Repetentes {
  type Linha = { p: PastEditionPlayer; division: string | null; pos: number | null; voltasProva: number };
  const idx = carregadas.map(({ entry: e, divisions }) => {
    const linhas: Linha[] = [];
    for (const d of divisions) {
      const label = d.tabLabel || d.escalao || "";
      const meta = { id: e.id, year: e.year ?? 0, label: e.name || null, division: label, course: e.course || null };
      // Como na aba «Edições anteriores»: os resultados; sem eles, só os totais.
      const ed = d.results ? buildPastEditionFromTournament(d.results, meta)
        : d.totals ? buildPastEditionFromTotals(d.totals, meta) : null;
      if (!ed) continue;
      const lugares = editionPlaces(ed);
      for (const p of ed.players) {
        linhas.push({ p, division: generico(label) ? null : label, pos: lugares.get(p) ?? null, voltasProva: ed.nRounds });
      }
    }
    // Os nomes da edição (para saber se o do inscrito lá está) e a ficha do Kids 2
    // de cada linha. Duas pessoas diferentes (federado ou nome) com a mesma ficha
    // → essa ficha não serve nesta edição.
    const nomes = new Set(linhas.map((l) => vetKey(l.p.name || "")).filter(Boolean));
    const porFicha = new Map<string, Linha | null>();
    if (fichaDe) {
      for (const l of linhas) {
        const id = fichaDe({ nome: l.p.name, fed: l.p.fed ?? null });
        if (!id) continue;
        const ja = porFicha.get(id);
        if (ja === undefined) porFicha.set(id, l);
        else if (ja && playerKey(ja.p.fed, ja.p.name) !== playerKey(l.p.fed, l.p.name)) porFicha.set(id, null);
      }
    }
    return { e, quem: indexPlayers(linhas, (l) => l.p.fed, (l) => l.p.name), nomes, porFicha };
  });
  return (fed, nome, juniorId) => {
    const f = String(fed ?? "").trim();
    const ficha = fichaDe ? fichaDe({ nome, fed: f || null, juniorId }) : null;
    const nk = vetKey(nome || "");
    const out: Participacao[] = [];
    for (const { e, quem, nomes, porFicha } of idx) {
      let l = quem.get(fed, nome);
      if (!l && ficha && !nomes.has(nk)) {
        const c = porFicha.get(ficha);
        // Nunca contra o federado: dois federados FPG diferentes são duas pessoas.
        if (c && !(isFedFpg(f) && isFedFpg(c.p.fed) && String(c.p.fed).trim() !== f)) l = c;
      }
      if (!l) continue;
      out.push({
        id: e.id, year: e.year ?? 0, date: diaIso(e.dateStart), label: e.name || null,
        division: l.division, total: l.p.total, toPar: l.p.toPar ?? null,
        voltas: l.p.rounds.filter((g) => g != null).length, voltasProva: l.voltasProva,
        pos: l.pos,
      });
    }
    // Mais recente primeiro (pelo dia; sem ele, pelo ano).
    return out.sort((a, b) => (b.date && a.date ? b.date.localeCompare(a.date) : 0) || b.year - a.year);
  };
}
