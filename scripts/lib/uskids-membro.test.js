/**
 * voltaCorrigida — gross das voltas USKids de 9 buracos (19/12/2026). A API marca os buracos
 * não jogados com −1 e o `num_strokes` soma-os: 38 pancadas em 9 buracos davam 29.
 */
import { describe, it, expect } from "vitest";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { voltaCorrigida, torneiosDoHistorico } = require("./uskids-membro.js");

const NOVE = [5, 3, 3, 4, 5, 5, 5, 3, 5]; // Chandler Weininger, Fairways of Canton 2026 — 38
const COM_MENOS_UM = [...NOVE, ...Array(9).fill(-1)];

describe("voltaCorrigida", () => {
  it("9 buracos com −1 nos outros: gross 29 (a soma com os −1) → 38, e os −1 passam a 0", () => {
    expect(voltaCorrigida(29, COM_MENOS_UM)).toEqual({ gross: 38, strokes: [...NOVE, ...Array(9).fill(0)] });
  });
  it("gross que não é a soma com os −1 fica como vem (só os buracos passam a 0)", () => {
    expect(voltaCorrigida(40, COM_MENOS_UM).gross).toBe(40);
  });
  it("volta sem nenhum buraco jogado (−18, falhou o cut) fica como vem", () => {
    const s = Array(18).fill(-1);
    expect(voltaCorrigida(-18, s)).toEqual({ gross: -18, strokes: s });
  });
  it("cartão normal (zeros nos não jogados) não muda", () => {
    const s = [...NOVE, ...Array(9).fill(0)];
    expect(voltaCorrigida(38, s)).toEqual({ gross: 38, strokes: s });
  });
  it("sem buraco a buraco não muda", () => {
    expect(voltaCorrigida(78, undefined)).toEqual({ gross: 78, strokes: undefined });
  });
  it("torneiosDoHistorico já grava a volta corrigida", () => {
    const out = torneiosDoHistorico({ 22974: { p_place: 2, p_strokes: 38, p_rounds: { 1: { num_strokes: 29, strokes: COM_MENOS_UM, num_holes: 18 } } } });
    expect(out[22974].rounds[1].gross).toBe(38);
    expect(out[22974].totalStrokes).toBe(38);
  });
});
