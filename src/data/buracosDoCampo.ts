/**
 * O que os jogadores que seguimos fizeram em cada buraco de um campo e tee — o
 * `public/data/course-hole-field.json` (scripts/build-course-hole-field.js), lido pela Previsão (Kids 2)
 * e pela «Vantagem de Tee».
 *
 * Por idade (10/12/2026, Mariana: «quero saber onde é que os sub-14 de primeiro ano costumam perder
 * pancadas naquele campo… isso é que é interessante saber»): `i["M13"]` são os rapazes no ano em que
 * fizeram 13 anos (o 1.º ano de Sub-14) — pancadas acima do par por buraco, cada jogador a contar uma
 * vez, e quantas voltas foram duplo bogey ou pior.
 */
import type { Course, Tee } from "./types";
import { stripAccents } from "../utils/normName";
import { soma } from "../utils/mathUtils";

/** Um jogador que joga muito aqui (≥4 cartões no ano): voltas, pancadas acima do par por buraco,
 *  voltas com duplo bogey ou pior e com par ou melhor por buraco, gross mínimo e máximo. */
export interface JogadorNoTee { f: string; r: number; m: number[]; d: number[]; z: number[]; g: [number, number] }

/** Um grupo de idade num tee: voltas, jogadores, pancadas acima do par por buraco (média dos
 *  jogadores), voltas com duplo bogey ou pior por buraco e quem mais joga aqui. */
export interface IdadeNoTee { r: number; j: number; m: number[]; d: number[]; p?: JogadorNoTee[] }

/** Um tee no ficheiro: voltas, jogadores, [n, birdies, pares, bogeys] por buraco e os grupos por idade. */
export interface TeeNoCampo { r: number; j: number; h: number[][]; i?: Record<string, IdadeNoTee> }

export interface CourseHoleField { c: Record<string, Record<string, TeeNoCampo>> }

/** O tee de um campo no ficheiro (chave = courseKey, ou o nome do campo sem acentos). */
export function teeNoCampo(field: CourseHoleField | null | undefined, course: Course, teeName: string): TeeNoCampo | null {
  if (!field) return null;
  const c = field.c[course.courseKey] ?? field.c[stripAccents(course.master.name).toLowerCase().trim()];
  return c?.[teeName.trim().toUpperCase()] ?? null;
}

export interface BuracoQueCusta { hole: number; par: number; m: number | null; vsPar: number; duplos: number }

/** Um dos que mais jogam aqui: os buracos do que lhe custa mais ao que custa menos. */
export interface QuemJogaMuito {
  fed: string;
  voltas: number;
  grossMin: number;
  grossMax: number;
  buracos: (BuracoQueCusta & { parOuMelhor: number })[];
}

export interface OndePerdem {
  voltas: number;
  jogadores: number;
  /** Gross médio (par + pancadas acima do par). */
  gross: number;
  /** Pancadas acima do par por volta. */
  total: number;
  porPar: Partial<Record<3 | 4 | 5, number>>;
  /** Os buracos do que custa mais ao que custa menos. */
  buracos: BuracoQueCusta[];
  /** Quem mais joga aqui nesse ano (≥4 cartões), cada um com os seus buracos. */
  quem: QuemJogaMuito[];
}

/** Onde um grupo de idade perde pancadas neste tee; null sem o grupo ou sem os 18 buracos no tee. */
export function ondePerdem(teeAqui: TeeNoCampo | null, grupo: string, tee: Tee): OndePerdem | null {
  const g = teeAqui?.i?.[grupo];
  if (!g || g.m.length !== 18 || tee.holes.length !== 18 || tee.holes.some(h => h.par == null)) return null;
  const buracos: BuracoQueCusta[] = tee.holes.map((h, i) => ({ hole: h.hole, par: h.par!, m: h.distance ?? null, vsPar: g.m[i], duplos: g.d[i] }));
  const porPar: Partial<Record<3 | 4 | 5, number>> = {};
  for (const p of [3, 4, 5] as const) {
    const xs = buracos.filter(b => b.par === p).map(b => b.vsPar);
    if (xs.length) porPar[p] = soma(xs);
  }
  const total = soma(g.m);
  const quem = (g.p ?? []).filter(j => j.m.length === 18).map(j => ({
    fed: j.f, voltas: j.r, grossMin: j.g[0], grossMax: j.g[1],
    buracos: buracos.map((b, i) => ({ ...b, vsPar: j.m[i], duplos: j.d[i], parOuMelhor: j.z[i] }))
      .sort((a, b) => b.vsPar - a.vsPar),
  }));
  return {
    voltas: g.r, jogadores: g.j, total, gross: soma(buracos.map(b => b.par)) + total, porPar,
    buracos: [...buracos].sort((a, b) => b.vsPar - a.vsPar),
    quem,
  };
}
