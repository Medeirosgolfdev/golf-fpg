/**
 * src/data/drive/driveSource.ts — a lista de torneios que a /drive mostra:
 * os resultados dos mensais + inscrições/draws da FPG + os torneios ainda por
 * jogar (sintéticos) + o provisório da Final fundido com o real. Sem React.
 */
import type { Tournament } from "../fpgTypes";
import type { CircuitEntry } from "../../ui/circuit/types";
import type { FpgTournamentData } from "../nacional2026Loader";
import { FEATURED_TOURNAMENTS, buildFeaturedSynthetic } from "../featuredTournaments";
import { isAquaporSenhoras, mergeDrivePlaceholders, stripEscalaoFromName } from "./driveCircuitData";
import { todayIso } from "../../utils/format";
import { isNoCardGross } from "../intlCommon";
import { classificarPorTotal, temCartao, voltasComCartao } from "../../utils/classificacao";

export type DriveSeries = "tour" | "challenge" | "aquapor";
export type DriveAdmissionsIndex = Map<string, FpgTournamentData>;

/** Pendura as inscrições e os draws da FPG em cada torneio, por `ccode-tcode`.
 *  ⚠ Mexe NOS PRÓPRIOS objectos (de propósito: as «Edições anteriores» e a
 *  lista integral leem os mesmos objectos). */
export function attachDriveAdmissions(raw: Tournament[], idx: DriveAdmissionsIndex): void {
  if (idx.size === 0) return;
  for (const t of raw) {
    const ad = idx.get(`${t.ccode}-${t.tcode}`);
    if (ad) { t._admissions = ad.admissions; t._draws = ad.draws; }
  }
}

/** Nome FPG de um Drive ou AQUAPOR por jogar — `/chall/` como PREFIXO porque os
 *  nomes longos vêm abreviados em pontos arbitrários ("Drive Chall Tejo-…"). */
const DRIVE_RE = /\bdrive\s+(tour\b|chall)/i;
const AQUA_RE = /\baquapor\b/i;

/** Zona Drive pelo nome do torneio. */
export function inferDriveRegion(name: string): string | null {
  if (/madeira/i.test(name)) return "madeira";
  if (/a[çc]ores/i.test(name)) return "acores";
  if (/\bnorte\b/i.test(name)) return "norte";
  if (/\btejo\b/i.test(name)) return "tejo";
  if (/\bsul\b/i.test(name)) return "sul";
  return null;
}

/**
 * Os torneios da /drive (lista nova; os objectos de `raw` entram como estão):
 *  - os FUTUROS entram como sintéticos (só Inscrições/Draw) enquanto não há
 *    resultados nos mensais — (a) pela config `FEATURED_TOURNAMENTS` (séries
 *    tour/challenge/aquapor) e (b) pelo nome em `fpg-admissions-draws.json`;
 *    dedup por ccode/tcode;
 *  - o provisório (lista de apurados, tcode inventado) e o real da FPG do mesmo
 *    dia ficam numa só entrada (`mergeDrivePlaceholders`);
 *  - as Senhoras do AQUAPOR recebem as voltas do torneio principal
 *    (`preencherSenhorasAquapor`).
 */
export function buildDriveSource(raw: Tournament[], idx: DriveAdmissionsIndex): Tournament[] {
  let src: Tournament[] = raw;
  if (idx.size > 0) {
    const have = new Set(src.map(t => `${t.ccode}/${t.tcode}`));
    for (const ft of FEATURED_TOURNAMENTS) {
      if (!ft.series || ft.series === "jovens" || ft.series === "clube") continue;  // jovens/clube → FPGPage
      const key = `${ft.ccode}/${ft.tcode}`;
      if (have.has(key)) continue;
      const ad = idx.get(`${ft.ccode}-${ft.tcode}`);
      if (!ad) continue;  // sem dados scraped, a entrada fica dormente
      src = [...src, buildFeaturedSynthetic(ft, ad) as unknown as Tournament];
      have.add(key);
    }
    for (const [, ad] of idx) {
      const key = `${ad.ccode}/${ad.tcode}`;
      if (have.has(key)) continue;
      const name = ad.name || "";
      if (!DRIVE_RE.test(name) && !AQUA_RE.test(name)) continue;
      const ftAuto = {
        ccode: String(ad.ccode),
        tcode: String(ad.tcode),
        series: (AQUA_RE.test(name) ? "aquapor" : /\bchall/i.test(name) ? "challenge" : "tour") as DriveSeries,
        region: inferDriveRegion(name),
      };
      src = [...src, buildFeaturedSynthetic(ftAuto, ad) as unknown as Tournament];
      have.add(key);
    }
  }
  return mergeDrivePlaceholders(herdarCampoDoDia(preencherSenhorasAquapor(src)));
}

/** Campo herdado (04/11/2026, Mariana: «Sim, herda o campo»): a FPG publica
 *  algumas provas partidas por escalão (985-10248/49/50 «… Sub 14/12/10») e só
 *  a entrada principal (985-10247) traz o campo. Quem não tem campo herda-o
 *  das entradas da MESMA prova — mesmo clube (ccode), dia, série e nome sem o
 *  escalão — quando essas têm um só campo. Nunca só pelo tcode (a FPG
 *  reutiliza-os); sem campo em nenhuma, fica sem. */
export function herdarCampoDoDia(src: Tournament[]): Tournament[] {
  const base = (t: Tournament) => `${t.ccode}|${t.date}|${t.series || "tour"}|${stripEscalaoFromName(t.name).toLowerCase()}`;
  const campos = new Map<string, Set<string>>();
  for (const t of src) {
    const c = t.campo?.trim();
    if (!c) continue;
    const k = base(t);
    if (!campos.has(k)) campos.set(k, new Set());
    campos.get(k)!.add(c);
  }
  return src.map(t => {
    if (t.campo?.trim()) return t;
    const cs = campos.get(base(t));
    return cs && cs.size === 1 ? { ...t, campo: [...cs][0] } : t;
  });
}

/** AQUAPOR — Senhoras (02/11/2026): a FPG põe a classificação feminina num 2.º
 *  tcode («… S») que só tem as inscritas; as pancadas delas estão no torneio
 *  principal (mesmo clube e dia). O «S» sem resultados recebe as voltas das
 *  inscritas, com o lugar contado entre elas (empates partilham); quem ficou
 *  sem cartão vai para o fim como «WD». */
export function preencherSenhorasAquapor(src: Tournament[]): Tournament[] {
  return src.map(t => {
    if (t.series !== "aquapor" || !isAquaporSenhoras(t) || t.players?.length) return t;
    const inscritas = new Set((t._admissions?.players ?? []).map(p => String(p.fed ?? "")).filter(Boolean));
    if (!inscritas.size) return t;
    const main = src.find(m => m !== t && m.series === "aquapor" && !isAquaporSenhoras(m)
      && m.ccode === t.ccode && m.date === t.date && m.players?.length);
    if (!main) return t;
    const elas = main.players.filter(p => inscritas.has(String(p.fedCode || p.fed || "")));
    if (!elas.length) return t;
    // Lugar pela regra única (`classificarPorTotal`): só entre quem tem total com
    // cartão e TODAS as voltas da prova — 10/11/2026 (J10): pelo total cru, quem
    // tivesse só uma volta ficava à frente (o defeito do J1). Volta sem cartão
    // (≥ 900) = «WD»; menos voltas, sem desistir = «INC».
    type P = Tournament["players"][number];
    const semCartao = (p: P) => !!p._wd || !!p.roundScores?.some(r => isNoCardGross(r.gross));
    const { ordenados, pos } = classificarPorTotal(
      elas,
      (p: P) => (p.roundScores?.length ? voltasComCartao(p.roundScores) : 1),
      (p: P) => (typeof p.grossTotal === "number" && !semCartao(p) ? p.grossTotal : null),
    );
    const players: Tournament["players"] = ordenados.map(p => ({ ...p, pos: pos.get(p)! }));
    const resto = elas.filter(p => !pos.has(p));
    const wd = (p: P) => semCartao(p) || !temCartao(typeof p.grossTotal === "number" ? p.grossTotal : null);
    for (const p of resto.filter(p => !wd(p))) players.push({ ...p, pos: "INC" });
    for (const p of resto.filter(wd)) players.push({ ...p, pos: "WD" });
    return { ...t, players, playerCount: players.length, rounds: main.rounds, campo: t.campo ?? main.campo, num: main.num };
  });
}

/** Um torneio «tem gente» quando já tem resultados ou inscritos. Os que a FPG
 *  só anunciou (a época seguinte, ainda sem inscrições) não têm. */
export function driveTemGente(t: Tournament | undefined): boolean {
  return (t?.players?.length ?? 0) > 0
    || (t?._admissions?.players?.length ?? 0) > 0
    || (t?._admissions?.totalInscritos ?? 0) > 0;
}

/** O que a /drive abre por omissão (decisão B: o mais recente/próximo) — o
 *  torneio MAIS RECENTE QUE JÁ TEM GENTE (resultados ou inscritos): o próximo
 *  logo que abrem as inscrições, até lá o último jogado. Os anunciados sem
 *  ninguém nunca passam à frente: a 30/10/2026 os Challenge de Jan/Fev 2027
 *  chegaram sem inscritos e a página abria o de 27/02/2027 com 0 jogadores; a
 *  regra de então («o ano do próximo torneio») voltou a fazê-lo a 02/12/2026,
 *  mal passou o último Challenge de 2026. Sem nenhum com gente (um ano só
 *  anunciado, escolhido à mão): o próximo por jogar; sem nenhum, o mais recente.
 *  Empates na data: o primeiro, na ordem da lista. */
function escolherPorOmissao<T>(xs: T[], dataDe: (x: T) => string, temGente: (x: T) => boolean, today: string): T | undefined {
  const comData = xs.filter(x => dataDe(x));
  const ultimo = (ys: T[]) => ys.reduce<T | undefined>((m, y) => (m === undefined || dataDe(y) > dataDe(m) ? y : m), undefined);
  const comGente = comData.filter(temGente);
  if (comGente.length) return ultimo(comGente);
  const porJogar = comData.filter(x => dataDe(x) >= today);
  if (porJogar.length) return porJogar.reduce((m, y) => (dataDe(y) < dataDe(m) ? y : m));
  return ultimo(comData);
}

/** Ano por omissão: o do torneio que a /drive abre (`escolherPorOmissao`). */
export function driveDefaultYear(src: Tournament[], today = todayIso()): string | null {
  return escolherPorOmissao(src, t => t.date || "", driveTemGente, today)?.date?.slice(0, 4) ?? null;
}

/** O torneio (entrada do CircuitShell) que a /drive abre por omissão — a mesma
 *  regra do ano: o mais recente com gente em alguma divisão. */
export function driveEntradaPorOmissao(entries: CircuitEntry[], today = todayIso()): CircuitEntry | undefined {
  return escolherPorOmissao(entries, e => e.dateStart || "", e => (e.divisions ?? []).some(d => driveTemGente(d.results)), today);
}

/** Filtros ao nível do torneio (partilhados por todos os escalões do mesmo dia,
 *  por isso não partem o agrupamento por evento): série, ano e zona. Sem ano,
 *  fica o `driveDefaultYear` depois do filtro da série. */
export function filterDriveSource(
  src: Tournament[],
  f: { series: DriveSeries | "all"; year: string | null; region: string | null },
): Tournament[] {
  let out = src;
  if (f.series !== "all") out = out.filter(t => (t.series || "tour") === f.series);
  const effYear = f.year ?? driveDefaultYear(out);
  if (effYear) out = out.filter(t => (t.date || "").slice(0, 4) === effYear);
  if (f.region) out = out.filter(t => t.region === f.region);
  return out;
}
