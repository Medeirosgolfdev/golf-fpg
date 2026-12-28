/**
 * Resultados AO VIVO das provas em destaque que ainda não têm resultados da FPG (Mariana,
 * 04/12/2026: «podes já fazer scrape dos resultados até agora?» — o Morgado do Portugal Junior
 * Tour, no GolfBox — e «e neste também?» — o Castro Marim U14, no live scoring da FPG).
 *
 * O ficheiro é o `public/data/resultados-ao-vivo.json`, feito pelo `scripts/resultados-ao-vivo.js`
 * (uma prova por entrada do site, «ccode-tcode»). Aqui cada prova passa a jogadores do
 * TournamentDetail pelo construtor comum (`buildFPGTournament`), com a volta a decorrer como nas
 * provas de Espanha: `_emCurso`/`_holesPlayed` na volta e `_openRound` no torneio.
 *
 * Os resultados oficiais ganham SEMPRE: só se aplica a uma prova sem jogadores. Com tcode real
 * (Castro Marim, 000/10946), quando a FPG os publicar, o `separarPeloTcodeReal` da /FPG troca
 * estes pelos dela.
 */
import type { Tournament } from "./fpgTypes";
import { buildFPGTournament, type IntlCourse, type IntlPlayerIn, type IntlRoundIn } from "./intlTournament";
import { withTournamentModel } from "./model/tournament";
import { fmtDateTime } from "../utils/format";
import { soma } from "../utils/mathUtils";

/** Uma volta como o script a grava (null = buraco por jogar; par/SI/metros só com os 18). */
export interface VoltaAoVivo {
  volta: number;
  gross: number;
  scores: (number | null)[];
  par: number[] | null;
  si: number[] | null;
  metros: number[] | null;
  tee: string | null;
  cr?: number;
  slope?: number;
  buracoSaida?: number | null;
  emCurso?: boolean;
}

export interface JogadorAoVivo {
  nome: string;
  /** O nome na fonte, quando a inscrição o escreve de outra maneira. */
  nomeFonte?: string;
  fed: string | null;
  clube: string | null;
  country: string | null;
  hcp: number | null;
  escalao: string | null;
  sexo: "M" | "F" | null;
  birthYear?: number;
  pos: string | number | null;
  toPar: number | null;
  /** Buracos jogados na volta de hoje (18 = acabou). */
  buracos: number;
  /** Hora de saída de quem ainda não começou. */
  saida?: string;
  voltas: VoltaAoVivo[];
}

export interface ProvaAoVivo {
  fonte: string;
  /** As classes do GolfBox que a entrada junta (ex.: «U23 Boys» e «U14 Boys»). */
  classes?: string[];
  url: string;
  lidoEm: string;
  voltas: number;
  voltaAberta: number | null;
  jogadores: JogadorAoVivo[];
}

export interface ResultadosAoVivo {
  geradoEm?: string;
  provas?: Record<string, ProvaAoVivo>;
}

/** Uma volta do ficheiro → volta do construtor comum. Buraco por jogar = 0, como nas outras
 *  fontes: com o gross igual à soma dos jogados, o site reconhece a volta a decorrer
 *  (`isRoundInProgress`) e não estima os buracos que faltam. CR/Slope só numa volta acabada: a
 *  meio não há SD. */
export function voltaIn(v: VoltaAoVivo): IntlRoundIn {
  const jogados = v.scores.filter((x) => x != null).length;
  return {
    round: v.volta,
    gross: v.gross,
    scores: v.scores.map((x) => x ?? 0),
    card: cartaoDaVolta(v),
    ...(v.buracoSaida ? { startHole: v.buracoSaida } : {}),
    ...(v.emCurso ? { extra: { _emCurso: true, _holesPlayed: jogados } } : {}),
  };
}

/** O cartão do campo de uma volta (par vazio = SEM PAR — nunca se inventa). */
function cartaoDaVolta(v: VoltaAoVivo): Partial<IntlCourse> & { par: number[] } {
  return {
    par: v.par ?? [],
    si: v.si,
    meters: v.metros,
    ...(v.tee ? { teeName: v.tee } : {}),
    ...(!v.emCurso && v.cr != null && v.slope != null ? { courseRating: v.cr, slope: v.slope } : {}),
  };
}

/** Um jogador do ficheiro → jogador do construtor comum. O total soma as pancadas de todas as
 *  voltas, a de hoje até onde vai (como o total do GolfBox e o Resumo do site, que marca o
 *  jogador como incompleto); o ±par e o lugar são os da fonte. */
export function jogadorIn(j: JogadorAoVivo, i: number, chave: string): IntlPlayerIn {
  const ultima = j.voltas[j.voltas.length - 1];
  return {
    id: `aovivo-${chave}-${i}`,
    name: j.nome,
    pos: j.pos ?? null,
    club: j.clube ?? "",
    country: j.country,
    total: j.voltas.length ? soma(j.voltas.map((v) => v.gross)) : null,
    toPar: j.toPar,
    rounds: j.voltas.map(voltaIn),
    wd: null,
    hcp: j.hcp,
    // Tee de cada jogador (no Morgado os rapazes Sub 23 jogam das brancas e os Sub 14 das azuis).
    ...(ultima ? { course: cartaoDaVolta(ultima) } : {}),
    extra: {
      fed: j.fed ?? undefined,
      fedCode: j.fed ?? undefined,
      escalao: j.escalao ?? undefined,
      sex: j.sexo ?? undefined,
      _sex: j.sexo ?? undefined,
      _country: j.country ?? undefined,
      ...(j.birthYear ? { birthYear: j.birthYear } : {}),
      _aoVivo: true,
    },
  };
}

/** A nota por cima do detalhe: de onde vêm, a que horas se leram e que são provisórios. */
export function notaAoVivo(p: ProvaAoVivo): string {
  const golfbox = /golfbox/i.test(p.fonte);
  const gjg = /global junior golf/i.test(p.fonte);
  const fonte = golfbox ? "do GolfBox" : gjg ? "da Global Junior Golf" : "do live scoring da FPG";
  const volta = p.voltaAberta != null ? `, R${p.voltaAberta} a decorrer` : "";
  const classes = p.classes ?? [];
  const lugar = gjg ? "" : !golfbox
    ? " O lugar conta-se só entre os desta lista (a FPG joga rapazes e raparigas juntos)."
    : classes.length > 1
      ? ` O lugar conta-se entre todos desta lista, pelo ±par (${classes.join(" e ")} juntas; no GolfBox cada classe tem o seu).`
      : "";
  return `Resultados ao vivo ${fonte}, lidos a ${fmtDateTime(p.lidoEm)}${volta}.${lugar} Provisórios — os oficiais, quando saírem, substituem-nos.`;
}

/** Os links da prova com o da fonte ao vivo, se ainda lá não estiver (nem um que já o contenha). */
function comLinkAoVivo(links: Tournament["extraLinks"], url: string): Tournament["extraLinks"] {
  const lista = links ?? [];
  if (!url || lista.some((l) => url.startsWith(l.url))) return lista;
  return [{ label: "resultados ao vivo", url, icon: "📊" }, ...lista];
}

/** Já jogou pelo menos um buraco (quem ainda não saiu só tem a hora de saída). */
function jaJogou(j: JogadorAoVivo): boolean {
  return j.voltas.some((v) => v.scores.some((x) => x != null));
}

/** A prova com os resultados ao vivo — só se ainda não tiver jogadores (os oficiais ganham) e se
 *  alguém já tiver um buraco jogado: antes disso a prova fica como estava, com o draw (às 12:30 do
 *  dia 04/12 nenhum rapaz do Castro Marim tinha cartão e a R1 mostrava «999» a todos). */
export function comResultadosAoVivo(t: Tournament, prova: ProvaAoVivo | null | undefined): Tournament {
  if (!prova || !(prova.jogadores ?? []).some(jaJogou) || (t.players?.length ?? 0) > 0) return t;
  const chave = `${t.ccode}-${t.tcode}`;
  const built = buildFPGTournament(
    { name: t.name, tcode: String(t.tcode), date: t.date, campo: t.campo ?? undefined, rounds: t.rounds },
    { par: [] },
    prova.jogadores.map((j, i) => jogadorIn(j, i, chave)),
    { keepNoRounds: true, raw: true },
  );
  return withTournamentModel({
    ...t,
    players: built.players,
    playerCount: built.players.length,
    ...(prova.voltaAberta != null ? { _openRound: prova.voltaAberta } : {}),
    extraLinks: comLinkAoVivo(t.extraLinks, prova.url),
    _note: notaAoVivo(prova),
    _aoVivo: { fonte: prova.fonte, url: prova.url, lidoEm: prova.lidoEm },
  } as Tournament);
}

/** Cada prova da lista com os seus resultados ao vivo (pela chave «ccode-tcode»), se os houver. */
export function aplicarResultadosAoVivo(lista: Tournament[], f: ResultadosAoVivo | null | undefined): Tournament[] {
  const provas = f?.provas;
  if (!provas || !Object.keys(provas).length) return lista;
  return lista.map((t) => comResultadosAoVivo(t, provas[`${t.ccode}-${t.tcode}`]));
}
