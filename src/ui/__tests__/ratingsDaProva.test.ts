import { describe, expect, it } from "vitest";
import { ratingsDaProva, type CampoDaProva } from "../campoDaProva";
import type { Course, Tee } from "../../data/types";

const tee = (teeId: string, teeName: string, sex: "M" | "F", cr: number | null, slope: number | null, estimado?: string): Tee => ({
  teeId, teeName, sex,
  ratings: { holes18: { par: 72, courseRating: cr, slopeRating: slope, ...(estimado ? { estimado } : {}) } },
  holes: [],
  distances: { total: 5000, front9: 2500, back9: 2500, holesCount: 18, complete18: true },
});
const course = (tees: Tee[]): Course => ({
  courseKey: "c", master: { courseId: "c", name: "Campo", links: { fpg: null, scorecards: null }, tees },
});

describe("ratingsDaProva", () => {
  const belas = course([
    tee("b-m", "Brancas", "M", 72.9, 137),
    tee("a-m", "Azuis", "M", 68.5, 128),
    tee("a-f", "Azuis", "F", 73.4, 136),
  ]);

  it("o tee da divisão manda e leva a marca de estimado", () => {
    const t = tee("synth-x", "Fazio", "M", 67.5, 118, "a USKids não publicou");
    const c: CampoDaProva = { course: course([t]), tee: t, buracos: 18 };
    expect(ratingsDaProva(c, [])).toEqual([{ tee: null, cr: 67.5, slope: 118, par: 72, estimado: "a USKids não publicou" }]);
  });

  it("por tee e sexo de cada linha, sem repetir", () => {
    const c: CampoDaProva = { course: belas, tee: null, buracos: 18 };
    const r = ratingsDaProva(c, [
      { teeName: "Brancas", sexo: "M" }, { teeName: "Brancas", sexo: "M" }, { teeName: "Azuis", sexo: "F" },
    ]);
    expect(r.map((x) => [x.tee, x.cr, x.slope])).toEqual([["Brancas", 72.9, 137], ["Azuis", 73.4, 136]]);
  });

  it("sem o sexo, um tee com ratings diferentes para M e F fica de fora", () => {
    const c: CampoDaProva = { course: belas, tee: null, buracos: 18 };
    expect(ratingsDaProva(c, [{ teeName: "Azuis" }, { teeName: "Brancas" }]).map((x) => x.tee)).toEqual(["Brancas"]);
  });

  it("voltas de 9 sem tee da divisão e tees sem rating não dão nada", () => {
    expect(ratingsDaProva({ course: belas, tee: null, buracos: 9 }, [{ teeName: "Brancas", sexo: "M" }])).toEqual([]);
    const semRating = course([tee("x", "Amarelas", "M", null, null)]);
    expect(ratingsDaProva({ course: semRating, tee: null, buracos: 18 }, [{ teeName: "Amarelas", sexo: "M" }])).toEqual([]);
    expect(ratingsDaProva(null, [{ teeName: "Brancas", sexo: "M" }])).toEqual([]);
  });
});
