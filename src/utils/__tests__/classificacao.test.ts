import { describe, it, expect } from "vitest";
import {
  temCartao, voltasComCartao, parsePos, posicoesComEmpates, classificarPorTotal,
  posDaFonteBate, posDaProvaBate, lugaresDaClassificacao, lugaresDosJogadores, semLugarDaFonte,
} from "../classificacao";

describe("classificacao", () => {
  it("temCartao: 0, null e ≥ 900 não são cartão", () => {
    expect(temCartao(74)).toBe(true);
    expect(temCartao(0)).toBe(false);
    expect(temCartao(null)).toBe(false);
    expect(temCartao(997)).toBe(false);
    expect(temCartao(1072)).toBe(false);
  });

  it("voltasComCartao aceita números e voltas com gross", () => {
    expect(voltasComCartao([74, 998, null, 0])).toBe(1);
    expect(voltasComCartao([{ gross: 80 }, { gross: 999 }, { gross: 79 }])).toBe(2);
    expect(voltasComCartao(undefined)).toBe(0);
  });

  it("parsePos lê T4 e recusa CUT/WD", () => {
    expect(parsePos(4)).toBe(4);
    expect(parsePos("T4")).toBe(4);
    expect(parsePos(" 12 ")).toBe(12);
    expect(parsePos("CUT")).toBeNull();
    expect(parsePos("WD")).toBeNull();
    expect(parsePos(null)).toBeNull();
    expect(parsePos(0)).toBeNull();
  });

  it("posicoesComEmpates: 1, 2, 2, 4", () => {
    const l = [{ t: 70 }, { t: 72 }, { t: 72 }, { t: 75 }];
    const pos = posicoesComEmpates(l, (x) => x.t);
    expect(l.map((x) => pos.get(x))).toEqual([1, 2, 2, 4]);
  });

  it("classificarPorTotal deixa de fora quem jogou menos voltas ou ficou sem cartão", () => {
    const a = { n: "duas voltas", r: [70, 71], t: 141 };
    const b = { n: "uma volta", r: [86], t: 86 };
    const c = { n: "sem cartão", r: [74, 998], t: 1072 };
    const d = { n: "empatado", r: [71, 70], t: 141 };
    const { ordenados, pos, voltasDaProva } = classificarPorTotal([b, a, c, d], (x) => voltasComCartao(x.r), (x) => x.t);
    expect(voltasDaProva).toBe(2);
    expect(ordenados.map((x) => x.n)).toEqual(["duas voltas", "empatado"]);
    expect(pos.get(a)).toBe(1);
    expect(pos.get(d)).toBe(1);
    expect(pos.has(b)).toBe(false);
    expect(pos.has(c)).toBe(false);
  });
});

describe("lugar da fonte só quando é o final (30/11/2026)", () => {
  type J = { n: string; pos: number | null; t: number | null; v: number };
  const j = (n: string, pos: number | null, t: number | null, v = 3): J => ({ n, pos, t, v });
  const lugares = (xs: J[]) => lugaresDaClassificacao(xs, (x) => x.v, (x) => x.t, (x) => x.pos);

  it("Castro Marim U14 2025: o lugar da R1 não ganha — o Mawene (227) não é 1.º", () => {
    // pos gravado = lugar na 1.ª volta (pedido «D»); a FPG agregada dá Beaudet 1.º.
    const xs = [j("Mawene", 1, 227), j("Piermont", 2, 211), j("Passe", 3, 213), j("Beaudet", 6, 210), j("Rode", 9, 215), j("Mateu", 12, 215)];
    const { pos, daFonte } = lugares(xs);
    expect(daFonte).toBe(false);
    expect(xs.map((x) => pos.get(x))).toEqual([6, 2, 3, 1, 4, 4]);
  });

  it("a classificação agregada da FPG (empates partilhados) é aceite tal como vem", () => {
    const xs = [j("Beaudet", 1, 210), j("Piermont", 2, 211), j("Passe", 3, 213), j("Rode", 4, 215), j("Mateu", 4, 215), j("Mawene", 26, 227)];
    const { pos, daFonte } = lugares(xs);
    expect(daFonte).toBe(true);
    expect(xs.map((x) => pos.get(x))).toEqual([1, 2, 3, 4, 4, 26]);
  });

  it("empate desfeito pela fonte (countback/play-off) é aceite; quem falhou o cut fica com o lugar da fonte", () => {
    const xs = [j("Martim", 1, 138), j("Bernardo", 2, 138), j("Pedro", 3, 141), j("Miguel", 3, 141), j("Cut", 40, 80, 1)];
    const { pos, daFonte } = lugares(xs);
    expect(daFonte).toBe(true);
    expect(xs.map((x) => pos.get(x))).toEqual([1, 2, 3, 3, 40]);
  });

  it("mesmo lugar com totais diferentes não bate; sem fonte, conta o total e quem não acabou fica sem lugar", () => {
    const mesmoLugar = [j("a", 1, 140), j("b", 1, 141)];
    expect(posDaFonteBate(mesmoLugar, mesmoLugar, (x) => x.t, (x) => x.pos)).toBe(false);
    const xs = [j("a", null, 140), j("b", null, 141), j("Cut", null, 80, 1)];
    const { pos, daFonte } = lugares(xs);
    expect(daFonte).toBe(false);
    expect(xs.map((x) => pos.get(x) ?? null)).toEqual([1, 2, null]);
  });

  it("2.º Vilamoura Series 2025: a ordem de quem acabou coincide com a R1, mas quem não acabou estava à frente — não bate", () => {
    // pos gravado = lugar da R1; a FPG agregada dá Rodrigo 1.º (232) e «-» a quem não acabou.
    const xs = [
      j("Dinis", 1, 77, 1), j("Rodrigo", 2, 232), j("Grace", 3, 78, 1), j("João", 4, 167, 2),
      j("Tiago", 6, 247), j("Seb", 9, 257), j("Sabrina", 10, 264), j("Catarina", 12, 320),
    ];
    const { pos, daFonte } = lugares(xs);
    expect(daFonte).toBe(false);
    expect(xs.map((x) => pos.get(x) ?? null)).toEqual([null, 1, null, null, 2, 3, 4, 5]);
  });

  it("lugaresDosJogadores lê o formato FPG («T4», voltas com cartão, sem cartão ≥ 900)", () => {
    const p = (pos: unknown, grossTotal: number, roundScores: { gross: number }[]) => ({ pos, grossTotal, roundScores });
    const a = p("T1", 140, [{ gross: 70 }, { gross: 70 }]);
    const b = p(2, 141, [{ gross: 71 }, { gross: 70 }]);
    const c = p(3, 1072, [{ gross: 74 }, { gross: 998 }]);
    const lug = lugaresDosJogadores([a, b, c]);
    expect([a, b, c].map((x) => lug.get(x) ?? null)).toEqual([1, 2, 3]);
    // R1 à frente do total → pelo total
    const d = p(1, 150, [{ gross: 69 }, { gross: 81 }]);
    const e = p(2, 140, [{ gross: 70 }, { gross: 70 }]);
    const lug2 = lugaresDosJogadores([d, e]);
    expect([d, e].map((x) => lug2.get(x))).toEqual([2, 1]);
    expect(posDaProvaBate([d, e])).toBe(false);
    expect(posDaProvaBate([a, b, c])).toBe(true);
  });

  it("quem a FPG deixa fora de concurso («-») fica sem lugar e não empurra os outros", () => {
    // Nacional de Jovens Sub 12 H 2026: o Guo Ziyang (242) tem «-»; o 3.º oficial é o José Maria Pereira (253).
    const v = (a: number, b: number, c: number) => [{ gross: a }, { gross: b }, { gross: c }];
    const ricardo = { pos: 1, grossTotal: 220, roundScores: v(72, 74, 74) };
    const manuel = { pos: 2, grossTotal: 238, roundScores: v(80, 78, 80) };
    const guo = { pos: "-", grossTotal: 242, roundScores: v(80, 81, 81) };
    const jose = { pos: 3, grossTotal: 253, roundScores: v(85, 84, 84) };
    const lug = lugaresDosJogadores([ricardo, manuel, guo, jose]);
    expect([ricardo, manuel, guo, jose].map((x) => lug.get(x) ?? null)).toEqual([1, 2, null, 3]);
    expect(semLugarDaFonte("-")).toBe(true);
    expect(semLugarDaFonte("T4")).toBe(false);
    expect(semLugarDaFonte("")).toBe(false);
    expect(semLugarDaFonte(null)).toBe(false);
  });
});
