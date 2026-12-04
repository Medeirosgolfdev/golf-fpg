// Resultados ao vivo (Mariana, 04/12/2026: «podes já fazer scrape dos resultados até agora?» — o
// Morgado, no GolfBox — e «e neste também?» — o Castro Marim, no live scoring da FPG): a prova do
// site recebe os jogadores ao vivo, os oficiais ganham sempre, nada muda antes do 1.º buraco, e as
// três tabelas (a volta, o Resumo e os Scorecards) dão o lugar pelo ±par dos buracos jogados, como
// o leaderboard da fonte — pelo total de pancadas, quem só levava 4 buracos ficava em 1.º.
import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Tournament } from "../fpgTypes";
import {
  voltaIn, jogadorIn, notaAoVivo, comResultadosAoVivo, aplicarResultadosAoVivo,
  type ProvaAoVivo, type JogadorAoVivo, type VoltaAoVivo,
} from "../resultadosAoVivo";
import { soma } from "../../utils/mathUtils";
import { ScorecardLB } from "../../ui/ScorecardLB";
import { AccumulatedLB } from "../../ui/AccumulatedLB";
import { AllRoundsScorecardLB } from "../../ui/AllRoundsScorecardLB";
import { DificuldadePorBuraco } from "../../ui/AnaliseDaVolta";
import type { PlayersDB } from "../../ui/tournamentPrimitives";

const PAR = [4, 4, 5, 4, 3, 4, 5, 3, 4, 5, 3, 4, 5, 4, 4, 5, 3, 4]; // 73
const SI = Array.from({ length: 18 }, (_, i) => i + 1);
const METROS = Array(18).fill(350) as number[];

/** Uma volta com as pancadas dos primeiros buracos (o resto por jogar). */
function volta(pancadas: number[], extra: Partial<VoltaAoVivo> = {}): VoltaAoVivo {
  return {
    volta: 1,
    gross: soma(pancadas),
    scores: Array.from({ length: 18 }, (_, i) => pancadas[i] ?? null),
    par: PAR, si: SI, metros: METROS, tee: "Brancas", cr: 72.8, slope: 134, buracoSaida: 1,
    ...(pancadas.length < 18 ? { emCurso: true } : {}),
    ...extra,
  };
}

function jogador(nome: string, voltas: VoltaAoVivo[], toPar: number | null, extra: Partial<JogadorAoVivo> = {}): JogadorAoVivo {
  return {
    nome, fed: null, clube: null, country: "PT", hcp: 1.2, escalao: "Sub 16", sexo: "M", pos: null, toPar,
    buracos: voltas.length ? voltas[voltas.length - 1].scores.filter((x) => x != null).length : 0,
    voltas, ...extra,
  };
}

// −2 a 14 buracos · +1 a 4 buracos (18 pancadas) · +3 com a volta acabada · ainda não saiu.
const ANA = jogador("Ana Lider", [volta([3, ...PAR.slice(1, 13), 3])], -2, { fed: "40112", birthYear: 2010 });
const BRUNO = jogador("Bruno Curto", [volta([4, 4, 6, 4])], 1);
const CARLA = jogador("Carla Acabou", [volta([5, 5, 6, ...PAR.slice(3)])], 3);
const DUARTE = jogador("Duarte Espera", [], null, { saida: "10:30" });

const URL_GB = "https://www.golfbox.dk/livescoring/tour/#/competition/5897611/leaderboard/5322451";
const prova = (jogadores: JogadorAoVivo[], extra: Partial<ProvaAoVivo> = {}): ProvaAoVivo => ({
  fonte: "GolfBox, competição 5897611 (U23 Boys + U14 Boys)",
  classes: ["U23 Boys", "U14 Boys"],
  url: URL_GB,
  lidoEm: "2026-12-04T12:39:39.336Z",
  voltas: 1,
  voltaAberta: 1,
  jogadores,
  ...extra,
});

const base = (extra: Partial<Tournament> = {}): Tournament => ({
  name: "Morgado International Junior Classic 2026", date: "2026-12-04", campo: "Morgado Golf",
  tcode: "96601", ccode: "966", players: [], playerCount: 34, rounds: 3,
  extraLinks: [{ label: "resultados ao vivo (GolfBox)", url: "https://www.golfbox.dk/livescoring/tour/#/competition/5897611/leaderboard", icon: "📊" }],
  ...extra,
}) as Tournament;

const AO_VIVO = comResultadosAoVivo(base(), prova([BRUNO, CARLA, DUARTE, ANA]));
/** O HTML desenhado sem as marcas `<!-- -->` que o React põe entre pedaços de texto seguidos. */
const desenhar = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el).replace(/<!-- -->/g, "");
/** A ordem dos nomes na tabela desenhada. */
const ordem = (html: string, nomes: string[]) => nomes
  .map((n) => ({ n, i: html.indexOf(n) }))
  .filter((x) => x.i >= 0)
  .sort((a, b) => a.i - b.i)
  .map((x) => x.n);

describe("voltaIn / jogadorIn — o ficheiro → o construtor comum", () => {
  it("buraco por jogar = 0, volta a meio marcada, sem CR/Slope (a meio não há SD)", () => {
    const v = voltaIn(volta([4, 4, 6, 4]));
    expect(v.gross).toBe(18);
    expect(v.scores).toEqual([4, 4, 6, 4, ...Array(14).fill(0)]);
    expect(v.extra).toEqual({ _emCurso: true, _holesPlayed: 4 });
    expect(v.card).not.toHaveProperty("courseRating");
    expect(v.card).toMatchObject({ par: PAR, si: SI, teeName: "Brancas" });
  });

  it("volta acabada: CR/Slope do tee; a saída pelo 10 passa", () => {
    const v = voltaIn(volta(PAR, { buracoSaida: 10 }));
    expect(v.extra).toBeUndefined();
    expect(v.card).toMatchObject({ courseRating: 72.8, slope: 134 });
    expect(v.startHole).toBe(10);
  });

  it("par desconhecido fica SEM PAR (nunca se inventa)", () => {
    expect(voltaIn(volta([4, 4], { par: null })).card?.par).toEqual([]);
  });

  it("o total soma as pancadas até onde vai; identidade e marca ao vivo no extra", () => {
    const p = jogadorIn(ANA, 0, "966-96601");
    expect(p.total).toBe(55);
    expect(p.toPar).toBe(-2);
    expect(p.id).toBe("aovivo-966-96601-0");
    expect(p.extra).toMatchObject({ fed: "40112", escalao: "Sub 16", sex: "M", birthYear: 2010, _aoVivo: true });
    expect(jogadorIn(DUARTE, 3, "966-96601").total).toBeNull();
  });
});

describe("comResultadosAoVivo — quando entra e o que muda", () => {
  it("os oficiais ganham: prova com jogadores fica como está", () => {
    const oficial = base({ players: [{ name: "X" }] as Tournament["players"] });
    expect(comResultadosAoVivo(oficial, prova([ANA]))).toBe(oficial);
  });

  it("ninguém com um buraco jogado (Castro Marim às 12:30): fica como estava, com o draw", () => {
    const t = base();
    expect(comResultadosAoVivo(t, prova([DUARTE], { voltaAberta: null }))).toBe(t);
    expect(comResultadosAoVivo(t, null)).toBe(t);
  });

  it("com resultados: jogadores, volta aberta, nota e o link da fonte sem repetir", () => {
    expect(AO_VIVO.players).toHaveLength(4);
    expect(AO_VIVO.playerCount).toBe(4);
    expect(AO_VIVO._openRound).toBe(1);
    expect((AO_VIVO as Tournament & { _note?: string })._note).toContain("R1 a decorrer");
    // O link do destaque já leva lá (é o início do endereço): não se acrescenta outro.
    expect(AO_VIVO.extraLinks).toHaveLength(1);
    const semLinks = comResultadosAoVivo(base({ extraLinks: undefined }), prova([ANA]));
    expect(semLinks.extraLinks?.[0]).toEqual({ label: "resultados ao vivo", url: URL_GB, icon: "📊" });
  });

  it("aplicarResultadosAoVivo: pela chave «ccode-tcode»; sem ficheiro, a lista fica", () => {
    const outra = base({ tcode: "96602" });
    const lista = [base(), outra];
    const r = aplicarResultadosAoVivo(lista, { provas: { "966-96601": prova([ANA]) } });
    expect(r[0].players).toHaveLength(1);
    expect(r[1]).toBe(outra);
    expect(aplicarResultadosAoVivo(lista, null)).toBe(lista);
  });
});

describe("notaAoVivo — de onde vêm, a que horas, e como se conta o lugar", () => {
  it("GolfBox com duas classes na mesma lista", () => {
    const n = notaAoVivo(prova([ANA]));
    expect(n).toContain("do GolfBox");
    expect(n).toContain("R1 a decorrer");
    expect(n).toContain("U23 Boys e U14 Boys juntas");
    expect(n).toContain("Provisórios");
  });

  it("live da FPG: rapazes e raparigas juntos na fonte, lugar dentro da lista", () => {
    const n = notaAoVivo(prova([ANA], { fonte: "Live scoring da FPG, 000/10946", classes: undefined, voltaAberta: null }));
    expect(n).toContain("do live scoring da FPG");
    expect(n).toContain("rapazes e raparigas juntos");
    expect(n).not.toContain("a decorrer");
  });
});

describe("as tabelas com uma volta A DECORRER: lugar pelo ±par dos buracos jogados", () => {
  const NOMES = ["Ana Lider", "Bruno Curto", "Carla Acabou", "Duarte Espera"];

  it("a volta (ScorecardLB): −2, +1, +3 — e a média só de quem acabou", () => {
    const html = desenhar(<ScorecardLB tournament={AO_VIVO} escLookup={new Map()} playersDB={{}} />);
    expect(ordem(html, NOMES)).toEqual(["Ana Lider", "Bruno Curto", "Carla Acabou"]);
    expect(html).toContain("76.0"); // a da Carla; com os incompletos dava 49.7
    expect(html).not.toContain("49.7");
  });

  it("o Resumo (AccumulatedLB): a mesma ordem, buracos jogados à vista, sem «999» de quem não saiu", () => {
    const html = desenhar(<AccumulatedLB tournament={AO_VIVO} nRounds={3} escLookup={new Map()} playersDB={{}} />);
    expect(ordem(html, NOMES)).toEqual(["Ana Lider", "Bruno Curto", "Carla Acabou"]);
    expect(html).toContain("·14b");
    expect(html).toContain("·4b");
    expect(html).not.toContain("999");
  });

  it("os Scorecards (AllRoundsScorecardLB): a mesma ordem e ninguém dado como «WD» por ir a meio", () => {
    const html = desenhar(<AllRoundsScorecardLB tournament={AO_VIVO} escLookup={new Map()} playersDB={{}} />);
    expect(ordem(html, NOMES)).toEqual(["Ana Lider", "Bruno Curto", "Carla Acabou"]);
    expect(html).not.toMatch(/>WD</);
  });

  // Ela, 04/12/2026 (Castro Marim): «aqui nos scorecards não está a mostrar a bandeira junto ao
  // nome porque? nem os portugueses destacados». Os Scorecards escreviam o nome à mão e não diziam
  // à tabela quem é português; agora o nome é a mesma peça da volta (`NomeNaTabela`).
  it("os Scorecards e a volta: a mesma bandeira junto ao nome e os portugueses destacados", () => {
    const ZOE = jogador("Zoe Estrangeira", [volta([4, 4, 5, 4])], 0, { country: "FR" });
    const t = comResultadosAoVivo(base(), prova([ANA, ZOE]));
    // A ficha de fora (como as do juniors-links.json), achada pelo nome: é ela que dá a bandeira.
    const db: PlayersDB = { "intl:zoe_estrangeira": { name: "Zoe Estrangeira", country: "FR" } };
    const linha = (html: string, nome: string) => html.split("<tr").find((r) => r.includes(nome)) ?? "";
    for (const html of [
      desenhar(<AllRoundsScorecardLB tournament={t} escLookup={new Map()} playersDB={db} />),
      desenhar(<ScorecardLB tournament={t} escLookup={new Map()} playersDB={db} />),
    ]) {
      expect(linha(html, "Ana Lider")).toContain("row-portuguese");
      expect(linha(html, "Zoe Estrangeira")).not.toContain("row-portuguese");
      expect(linha(html, "Zoe Estrangeira")).toMatch(/class="tourn-pname"[^>]*>.*🇫🇷.*Zoe Estrangeira/);
      expect(linha(html, "Ana Lider")).toContain("tourn-pname");
    }
  });

  it("a dificuldade por buraco: quem vai a meio à parte, a média só de quem acabou", () => {
    const html = desenhar(<DificuldadePorBuraco voltas={[AO_VIVO]} />);
    expect(html).toContain("3 jogadores, 2 a meio da volta");
    expect(html).toContain("Média: 76.0 (+3), só de quem acabou");
  });

  it("sem volta aberta, a regra de sempre: quem acabou primeiro", () => {
    const fechada = { ...AO_VIVO, _openRound: undefined } as Tournament;
    const html = desenhar(<ScorecardLB tournament={fechada} escLookup={new Map()} playersDB={{}} />);
    expect(ordem(html, NOMES)[0]).toBe("Carla Acabou");
  });
});
