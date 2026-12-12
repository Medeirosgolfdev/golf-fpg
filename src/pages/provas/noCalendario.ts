/**
 * A prova da /provas está no /calendario do site? Só quando lá há um evento que começa no mesmo
 * dia e com o mesmo nome (um contém o outro, sem acentos nem ano) — nunca por parecença.
 */
import { EVENTS } from "../../data/calendarEvents";
import { isoDeData } from "../../utils/dias";
import { norm, semData2027, type Prova } from "../../data/provas/provasModel";

const chave = (s: string) => norm(s).replace(/\b20\d\d\b/g, "").replace(/[^A-Z0-9]+/g, " ").trim();
let porDia: Map<string, string[]> | null = null;
function indice(): Map<string, string[]> {
  if (!porDia) {
    porDia = new Map();
    for (const e of EVENTS) { const d = isoDeData(e.date); porDia.set(d, [...(porDia.get(d) || []), chave(e.title)]); }
  }
  return porDia;
}
export function noCalendario(p: Prova): boolean {
  if (semData2027(p)) return false;
  const k = chave(p.nome);
  return k.length >= 8 && (indice().get(p.ini!) || []).some((t) => t.length >= 8 && (t.includes(k) || k.includes(t)));
}
