import type { MasterData, PlayersDb, AwayCoursesData, Course } from "./types";
import type { MelhoriasJson } from "./melhoriasTypes";
import { cachedFetchJson } from "./fetchCache";
import { deepFixMojibake } from "../utils/fixEncoding";
import { escalaoDeHoje } from "../utils/format";

/**
 * Carrega master-courses.json.
 * A cache é gerida pelo fetchCache — um único fetch por sessão,
 * mesmo que seja chamado de App.tsx e de outra página em simultâneo.
 * force:true invalida a Promise em cache e refaz o fetch.
 */
export async function loadMasterData(opts?: { force?: boolean }): Promise<MasterData> {
  const url = "/data/master-courses.json";
  if (opts?.force) {
    const { invalidateCache } = await import("./fetchCache");
    invalidateCache(url);
  }
  const data = await cachedFetchJson<MasterData>(url);
  if (!data) throw new Error("Falha a carregar master-courses.json (404)");
  return data;
}

/**
 * Carrega players.json.
 * Usado em App.tsx, FPGPage e DrivePage — fetchCache garante 1 único fetch.
 */
export async function loadPlayers(opts?: { force?: boolean }): Promise<PlayersDb> {
  const url = "/data/players.json";
  if (opts?.force) {
    const { invalidateCache } = await import("./fetchCache");
    invalidateCache(url);
  }
  const data = await cachedFetchJson<PlayersDb>(url);
  if (!data) throw new Error("Falha a carregar players.json (404)");
  // Reparar mojibake à entrada (ex: "AÃ§ores", "JosÃ© GonÃ§alves") — o
  // pipeline ocasionalmente grava strings double-encoded vindas da FPG.
  // Idempotente; mesmo padrão dos loaders de federados/usePlayerData.
  const players = deepFixMojibake(data);
  // Escalão pela data de nascimento e o dia de hoje, não o gravado: a 1 de Janeiro já é o novo.
  for (const p of Object.values(players)) p.escalao = escalaoDeHoje(p.dob) ?? p.escalao;
  return players;
}

/**
 * Carrega away-courses.json.
 * Gerado pelo extract-courses.js no pipeline.
 * Retorna [] se o ficheiro não existir (graceful fallback).
 */
export async function loadAwayCourses(opts?: { force?: boolean }): Promise<Course[]> {
  const url = "/data/away-courses.json";
  if (opts?.force) {
    const { invalidateCache } = await import("./fetchCache");
    invalidateCache(url);
  }
  try {
    const data = await cachedFetchJson<AwayCoursesData>(url);
    return data?.courses ?? [];
  } catch {
    // Ficheiro ainda não gerado pelo pipeline — não bloquear a app
    return [];
  }
}

/**
 * Carrega o melhorias.json da raiz (voltas internacionais) — chunk à parte.
 * Usado pelo App (contexto) e pela fusão dos campos (src/data/courses.ts).
 */
export function loadMelhorias(): Promise<MelhoriasJson> {
  return import("../../melhorias.json")
    .then((m) => m.default as unknown as MelhoriasJson)
    .catch(() => ({} as MelhoriasJson));
}
