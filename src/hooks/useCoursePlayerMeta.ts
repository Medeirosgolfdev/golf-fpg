/**
 * Nome, nascimento e sexo dos jogadores que aparecem nos campos («quem jogou neste campo»), para os
 * que não estão no `players.json`. Gerado por `scripts/build-course-player-names.js` a partir do
 * `federados.json`. Usam-no a /campos e a «Vantagem de Tee» (os Sub-14 que jogaram o campo do tee
 * das provas). Uma carga por sessão.
 */
import { useEffect, useState } from "react";
import { cachedFetchJson, memoAsync } from "../data/fetchCache";

export type CoursePlayerMeta = {
  names: Record<string, string>;
  dob: Record<string, string>;   // fed → "YYYY-MM-DD"
  sex: Record<string, "M" | "F">;
};
const EMPTY_META: CoursePlayerMeta = { names: {}, dob: {}, sex: {} };
let _coursePlayerMeta: CoursePlayerMeta | null = null;
/** Uma carga por sessão, pelo `memoAsync`: se o pedido falhar entrega-se o vazio mas NÃO fica
 *  guardado — a vez seguinte tenta outra vez (antes, um 502 passageiro ficava como «sem nomes»). */
const loadCoursePlayerMeta = memoAsync(async (): Promise<CoursePlayerMeta> => {
  const d = await cachedFetchJson<Partial<CoursePlayerMeta>>("/data/course-player-names.json");
  _coursePlayerMeta = { names: d?.names ?? {}, dob: d?.dob ?? {}, sex: (d?.sex as CoursePlayerMeta["sex"]) ?? {} };
  return _coursePlayerMeta;
}, { fallback: () => EMPTY_META });

export function useCoursePlayerMeta(): CoursePlayerMeta {
  const [meta, setMeta] = useState<CoursePlayerMeta>(_coursePlayerMeta ?? EMPTY_META);
  useEffect(() => {
    let alive = true;
    loadCoursePlayerMeta().then((m) => { if (alive) setMeta(m); });
    return () => { alive = false; };
  }, []);
  return meta;
}
