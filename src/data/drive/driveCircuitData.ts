/**
 * src/data/drive/driveCircuitData.ts
 *
 * Adaptador Drive → CircuitShell (a /drive) e a lista de torneios que lhe dá origem.
 *
 * Objectivo: converter os torneios do Drive/Challenge/AQUAPOR (já em formato
 * FPGTournament) para o contrato `CircuitEntry[]` + `CircuitConfig` que a
 * página-mãe `CircuitShell` consome — mesmo padrão usado em RFEGPage.
 *
 * Estratégia de leaderboard: NATIVA do CircuitShell. Cada divisão entrega o
 * seu `results: FPGTournament` e o `TournamentDetail` desenha o leaderboard
 * (incl. tabs de ronda a partir de `players[].roundScores`).
 *
 * O detalhe de cada divisão é o TournamentDetail (a DrivePage põe-no em
 * `renderFull`), que busca inscrições e draws sozinho.
 *
 * Este módulo é puro (sem React) e testável isoladamente.
 */
import type { Tournament as FPGTournament } from "../fpgTypes";
import { ESCALOES_DRIVE as DRIVE_ESCALOES } from "../../constants/escaloes";
import type { CircuitEntry, CircuitConfig, CircuitDivision } from "../../ui/circuit/types";
import { tournamentHasManuel, tournamentHasPt } from "../fpgUtils";
import { yearOfDate } from "../../utils/format";
import { withDivisionModel } from "../model/division";
import { stripAccents } from "../../utils/normName";
import { DRIVE_REGION_LABEL } from "./driveRegions";
import { isFinalEvent, isNacionalFinal, nomeDaSerieDrive, quadroDoCircuito } from "../../constants/drivePoints";

/** Ordem canónica de escalões do Drive (para ordenar tabs/divisões). */

/** A série para casar edições e épocas: o «Circuito AQUAPOR» (até 2026) é o
 *  Circuito Portugal Golf com o nome antigo — o Morgado de 2027 tem por edição
 *  anterior o AQUAPOR do Morgado de 2026. */
const serieCanonica = (s: string) => (s === nomeDaSerieDrive("aquapor", 2026) ? nomeDaSerieDrive("aquapor") : s);



const escIdx = (esc: string | null | undefined): number => {
  const i = DRIVE_ESCALOES.indexOf(esc || "");
  return i >= 0 ? i : 99;
};

/** Remove o sufixo de escalão ("-Sub 10", "– Sub 12", "Sub18") do fim do nome do
 *  torneio. Como agrupamos TODOS os escalões de um evento numa única entrada de
 *  sidebar (o escalão vive nos tabs/badge), manter o "Sub NN" no nome fica
 *  redundante e confuso — a etapa "Final Drive Challenge Madeira-Palheiro-Sub 10"
 *  aparecia como se fosse só o Sub 10. */
export function stripEscalaoFromName(name: string | undefined | null): string {
  return (name || "")
    // Quadro do Circuito Portugal Golf («… Sub14 H», «… + 18 S»): escalão e sexo.
    .replace(/[\s\-–—_]*(?:\bsub\s*\d{1,2}|\+\s*18)\s*[HS]\s*$/i, "")
    .replace(/[\s\-–—]*\bsub\s*\d{1,2}\b\s*$/i, "").trim();
}

/** Encurta o nome do campo para a sidebar/label (espelha shortCampo da DrivePage). */
export function shortCampo(c: string | undefined | null): string {
  return (c || "")
    .replace(/Vilamoura - /g, "")
    .replace(/ \(.*\)/, "")
    .replace(/ - .*/, "")
    .replace(/ Golf/g, "")
    .replace(/Santo da Serra.*/, "Stº Serra");
}

/** Grupo de torneio Drive: single, multi-ronda (R1/R2/Resumo) ou evento (vários escalões). */
export interface DriveGroup {
  key: string;
  label: string;
  campo?: string;
  tcode?: string;
  date: string;
  escalao: string | null | undefined;
  isMulti: boolean;
  isEvent: boolean;
  totalRounds: number;
  entries: FPGTournament[];
  /** Sub-grupos que viram divisões (tabs) do mesmo evento — usado no AQUAPOR,
   *  onde Masculino e Senhoras são tcodes distintos da MESMA prova. Cada
   *  sub-grupo mantém o seu próprio isMulti/totalRounds. */
  subGroups?: DriveGroup[];
  /** Label da divisão quando o grupo é sub-grupo de um evento (ex: "Senhoras"). */
  divLabel?: string;
  /** Sexo da divisão (badge no tab). */
  divSex?: "M" | "F";
}

/** O AQUAPOR publica cada prova em DOIS tcodes na mesma data/clube: o masculino
 *  ("4º Torneio do Circuito Aquapor") e o feminino, sufixado " S" de Senhoras
 *  ("4º Torneio do Circuito Aquapor S"). São a MESMA prova — na sidebar têm de
 *  aparecer como uma entrada só, com tabs Masculino/Senhoras. */
const AQUAPOR_SENHORAS_RE = /\bS\s*$/;
export function isAquaporSenhoras(t: { name?: string | null } | undefined): boolean {
  // Os quadros do Circuito Portugal Golf (2027–, «… Sub14 S») não são isto: cada
  // um tem os seus resultados (`quadroDoCircuito`).
  return !!t && !quadroDoCircuito(t.name) && AQUAPOR_SENHORAS_RE.test((t.name || "").trim());
}

/**
 * Constrói os grupos a partir da lista plana de torneios.
 * Replica a lógica de `buildGroups` da DrivePage (multi-ronda via `_multiGroup`;
 * evento Challenge multi-escalão via data+ccode/campo; resto = single).
 */
export function buildDriveGroups(tournaments: FPGTournament[]): DriveGroup[] {
  const sorted = [...tournaments].sort((a, b) => {
    const dateCmp = (a.date || "").localeCompare(b.date || "");
    if (dateCmp !== 0) return dateCmp;
    return escIdx(a.escalao) - escIdx(b.escalao);
  });

  const multiMap = new Map<string, FPGTournament[]>();
  const eventMap = new Map<string, FPGTournament[]>();
  const eventKeyOf = new Map<FPGTournament, string>();
  const evKey = (t: FPGTournament) => eventKeyOf.get(t) ?? "ev-" + t.date + "-" + (t.ccode || t.campo);

  for (const t of sorted) {
    if (t._multiGroup) {
      if (!multiMap.has(t._multiGroup)) multiMap.set(t._multiGroup, []);
      multiMap.get(t._multiGroup)!.push(t);
    } else if (t.series === "challenge" && t.escalao && !t._roundLabel) {
      const eventKey = "ev-" + t.date + "-" + (t.ccode || t.campo);
      if (!eventMap.has(eventKey)) eventMap.set(eventKey, []);
      eventMap.get(eventKey)!.push(t);
    }
  }

  // Dois torneios no mesmo dia e clube (Açores 03/09/2021: o 3º e o 4º Challenge,
  // cada um com os seus escalões) ficavam num só evento com escalões repetidos —
  // chaves de divisão iguais e o link de um escalão a abrir o outro. Com
  // escalões repetidos, separa-se pelo nome (sem o escalão); o primeiro fica
  // com a chave de sempre.
  for (const [key, bucket] of [...eventMap]) {
    const escs = bucket.map(t => t.escalao);
    if (new Set(escs).size === escs.length) continue;
    const byName = new Map<string, FPGTournament[]>();
    for (const t of bucket) {
      const n = stripEscalaoFromName(t.name);
      if (!byName.has(n)) byName.set(n, []);
      byName.get(n)!.push(t);
    }
    [...byName.values()].forEach((ts, i) => {
      const k = i === 0 ? key : `${key}-${i + 1}`;
      eventMap.set(k, ts);
      for (const t of ts) eventKeyOf.set(t, k);
    });
  }

  const groups: DriveGroup[] = [];
  const seen = new Set<string>();

  for (const t of sorted) {
    if (t._multiGroup) {
      if (seen.has(t._multiGroup)) continue;
      seen.add(t._multiGroup);
      const entries = [...multiMap.get(t._multiGroup)!].sort((a, b) => {
        if (a._roundLabel === "Resumo") return 1;
        if (b._roundLabel === "Resumo") return -1;
        return (a._roundLabel || "").localeCompare(b._roundLabel || "");
      });
      const resumo = entries.find(e => e._roundLabel === "Resumo") ?? entries[0];
      groups.push({
        key: t._multiGroup,
        label: stripEscalaoFromName(resumo?.name) || shortCampo(t.campo),
        campo: t.campo,
        tcode: resumo?.tcode,
        date: t.date,
        escalao: t.escalao ?? null,
        isMulti: true,
        isEvent: false,
        totalRounds: t._totalRounds || 2,
        entries,
      });
    } else if (t.series === "challenge" && t.escalao && !t._roundLabel) {
      const eventKey = evKey(t);
      if (seen.has(eventKey)) continue;
      seen.add(eventKey);
      const entries = [...(eventMap.get(eventKey) || [])].sort((a, b) => escIdx(a.escalao) - escIdx(b.escalao));
      groups.push({
        key: eventKey,
        label: stripEscalaoFromName(entries[0]?.name) || shortCampo(t.campo),
        campo: t.campo,
        tcode: entries.length === 1 ? entries[0].tcode : undefined,
        date: t.date,
        escalao: entries.length === 1 ? entries[0].escalao : null,
        isMulti: false,
        isEvent: entries.length > 1,
        // ⚠ Na lista CRUA (não-expandida) um torneio multi-ronda é UMA entrada
        // com `rounds: N` — sem isto a sidebar não mostrava o RoundPill "2R"
        // (bug 2026-07-10, ex: 3º Drive Tour Tejo Santo Estêvão).
        totalRounds: Math.max(1, ...entries.map(e => e.rounds || 1)),
        entries,
      });
    } else {
      groups.push({
        key: t.tcode + "_" + t.date,
        label: stripEscalaoFromName(t.name) || shortCampo(t.campo),
        campo: t.campo,
        tcode: t.tcode,
        date: t.date,
        escalao: t.escalao ?? null,
        isMulti: false,
        isEvent: false,
        totalRounds: t.rounds || 1,  // idem — rounds do próprio torneio cru
        entries: [t],
      });
    }
  }
  return mergeAquaporSexGroups(groups);
}

/** O separador de um quadro do Circuito Portugal Golf: «Sub 14 Masculino». */
export function rotuloDoQuadro(q: { escalao: string; sexo: "M" | "F" }): string {
  return `${q.escalao} ${q.sexo === "F" ? "Feminino" : "Masculino"}`;
}

/** O quadro de um separador («Sub 14 Masculino» → Sub 14, M); null nos outros. */
export function quadroDoRotulo(label: string | null | undefined): { escalao: string; sexo: "M" | "F" } | null {
  const m = /^(Sub \d+|\+18) (Masculino|Feminino)$/.exec(String(label || "").trim());
  return m ? { escalao: m[1], sexo: m[2] === "Feminino" ? "F" : "M" } : null;
}

/** Funde os grupos AQUAPOR Masculino + Senhoras da mesma data/clube num só
 *  evento com dois sub-grupos (→ duas divisões/tabs). Grupos sem par ficam
 *  intactos (as épocas até 2025 só tinham a prova masculina). */
function mergeAquaporSexGroups(groups: DriveGroup[]): DriveGroup[] {
  const byEvent = new Map<string, DriveGroup[]>();
  for (const g of groups) {
    const t = g.entries[0];
    if (t?.series !== "aquapor") continue;
    const key = `aq-${g.date}-${t.ccode ?? g.campo ?? ""}`;
    if (!byEvent.has(key)) byEvent.set(key, []);
    byEvent.get(key)!.push(g);
  }
  const merged = new Map<string, DriveGroup>();
  for (const [key, gs] of byEvent) {
    if (gs.length < 2) continue;
    // Circuito Portugal Golf (2027–): um quadro por escalão e sexo → uma divisão
    // cada, «Sub 14 Masculino», «Sub 14 Feminino»…, pela ordem dos escalões.
    const quadros = gs.map(g => quadroDoCircuito(g.entries[0]?.name));
    if (quadros.every(Boolean)) {
      const ordem = (q: { escalao: string; sexo: string }) => (q.escalao === "+18" ? 99 : escIdx(q.escalao)) * 2 + (q.sexo === "F" ? 1 : 0);
      const subGroups = gs.map((g, i) => ({ g, q: quadros[i]! })).sort((a, b) => ordem(a.q) - ordem(b.q)).map(({ g, q }) => {
        g.divLabel = rotuloDoQuadro(q);
        g.divSex = q.sexo;
        return g;
      });
      const main = subGroups[0];
      merged.set(key, {
        ...main,
        escalao: null, isMulti: false, isEvent: true,
        totalRounds: Math.max(...subGroups.map(s => s.totalRounds)),
        entries: subGroups.flatMap(s => s.entries),
        subGroups,
      });
      continue;
    }
    // Masculino primeiro (é o que dá nome/id ao evento — mantém as URLs já
    // partilhadas), Senhoras depois.
    const subGroups = [...gs].sort((a, b) =>
      Number(isAquaporSenhoras(a.entries[0])) - Number(isAquaporSenhoras(b.entries[0])));
    for (const sg of subGroups) {
      const fem = isAquaporSenhoras(sg.entries[0]);
      sg.divLabel = fem ? "Senhoras" : "Masculino";
      sg.divSex = fem ? "F" : "M";
    }
    const main = subGroups[0];
    merged.set(key, {
      ...main,
      escalao: null,
      isMulti: false,
      isEvent: true,
      totalRounds: Math.max(...subGroups.map(s => s.totalRounds)),
      entries: subGroups.flatMap(s => s.entries),
      subGroups,
    });
  }
  if (merged.size === 0) return groups;
  // Preservar a ordem original, substituindo o grupo masculino pelo fundido e
  // deixando cair o feminino (agora é uma divisão dentro dele).
  const emitted = new Set<string>();
  const out: DriveGroup[] = [];
  for (const g of groups) {
    const t = g.entries[0];
    const key = t?.series === "aquapor" ? `aq-${g.date}-${t.ccode ?? g.campo ?? ""}` : null;
    const m = key ? merged.get(key) : undefined;
    if (!m) { out.push(g); continue; }
    if (emitted.has(key!)) continue;
    emitted.add(key!);
    out.push(m);
  }
  return out;
}

/** Constrói as divisões (tabs de escalão/ronda) de um grupo. */
export function buildDriveDivisions(group: DriveGroup): CircuitDivision[] {
  // Modelo comum (src/data/model): formato, estado, buracos, cut, par.
  return driveDivisions(group).map(withDivisionModel);
}

function driveDivisions(group: DriveGroup): CircuitDivision[] {
  if (group.subGroups) {
    // Evento com sub-grupos (AQUAPOR M/S): cada sub-grupo constrói a sua
    // divisão pela via normal (preservando multi-ronda) e só troca de rótulo.
    return group.subGroups.map((sg, i): CircuitDivision => {
      const [div] = driveDivisions({ ...sg, subGroups: undefined });
      return {
        ...div,
        key: sg.divLabel || `d${i}`,
        escalao: sg.divLabel || div.escalao,
        tabLabel: sg.divLabel,
        ...(sg.divSex ? { sex: sg.divSex } : {}),
      };
    });
  }
  if (group.isEvent) {
    // Challenge multi-escalão: uma divisão por escalão.
    return group.entries.map((t, i): CircuitDivision => ({
      key: t.escalao || `e${i}`,
      escalao: t.escalao || "—",
      hasManuel: tournamentHasManuel(t),
      results: t,
    }));
  }
  if (group.isMulti) {
    // Multi-ronda: usar a entrada "Resumo" (jogadores com roundScores de todas as
    // rondas) para o TournamentDetail desenhar as tabs de ronda; fallback à 1ª entrada.
    const resumo = group.entries.find(t => t._roundLabel === "Resumo") ?? group.entries[0];
    const roundLabels = Array.from({ length: group.totalRounds }, (_, i) => `R${i + 1}`);
    return [{
      key: "main",
      escalao: group.escalao || "—",
      hasManuel: tournamentHasManuel(resumo),
      results: resumo,
      roundLabels,
    }];
  }
  // Single round.
  const t = group.entries[0];
  return [{
    key: "main",
    escalao: group.escalao || "—",
    hasManuel: tournamentHasManuel(t),
    results: t,
  }];
}

/** Converte os torneios do Drive em entries do CircuitShell. */
export function buildDriveEntries(tournaments: FPGTournament[]): CircuitEntry[] {
  const groups = buildDriveGroups(tournaments);
  return groups.map((g): CircuitEntry => {
    const divisions = buildDriveDivisions(g);
    const seriesKey = g.entries[0]?.series || "tour";
    return {
      id: g.key,
      year: yearOfDate(g.date),
      // «1º Torneio Circuito Portugal Golf_Morgado»: o «_» da FPG separa o campo.
      name: (g.label || g.campo || "Torneio").replace(/\s*_\s*/g, " – "),
      tcode: g.tcode,
      series: nomeDaSerieDrive(seriesKey, yearOfDate(g.date)),
      liga: g.entries[0]?.region || undefined,
      // Prova por disputar: a FPG ainda não deu o campo, mas o nome diz-o
      // («…Portugal Golf_Morgado» → «Morgado») — o mesmo das «Edições anteriores»;
      // com ele há «⛳ O campo» e os metros dos tees nas Inscrições (20/12/2026).
      course: g.campo || campoDoNome(g.label || g.entries[0]?.name) || undefined,
      dateStart: g.date,
      escalao: g.escalao || undefined,
      // Jogadores ÚNICOS: as Senhoras do AQUAPOR também estão no torneio principal.
      playerCount: new Set(divisions.flatMap(d => (d.results?.players ?? []).map(p => p.fedCode || p.fed || p.name))).size,
      roundsCount: g.totalRounds,
      divisionCount: divisions.length,
      hasManuel: divisions.some(d => d.hasManuel),
      hasPt: divisions.some(d => tournamentHasPt(d.results)),
      divisions,
    };
  });
}

export const DRIVE_CONFIG: CircuitConfig = {
  routeBase: "/FPG/drive",
  title: "🏁 Drive",
  grouping: "series-year",
  seriesOrder: ["Drive Tour", "Drive Challenge", "Circuito Portugal Golf", "Circuito AQUAPOR"],
  ligaLabels: DRIVE_REGION_LABEL,
  filters: {
    search: true,
    year: true,
    escalao: true,
    liga: true,
    toggles: ["manuel", "pt", "top10"],
  },
  // "Edições anteriores" = a MESMA prova NO MESMO CAMPO ao longo do tempo. Uma
  // etapa Drive é identificada pelo CAMPO (o Aquapor de Vidago Palace é a mesma
  // prova que se repete lá; as etapas noutros campos são provas diferentes) →
  // chave = SÉRIE + campo canónico (`shortCampo`: "Palheiro Golf"→"Palheiro",
  // "Santo da Serra - Desertas"→"Stº Serra"). Assim o 1º e o 3º Drive Tour
  // Madeira (ambos em Palheiro) ficam juntos, mas o 2º (Santo da Serra) não.
  // Série na chave para não misturar Tour/Challenge/Aquapor no mesmo campo
  // (leaderboards de escalões diferentes). Escalão FORA da chave — o
  // `matchDivision` casa-o por label (escalões Drive distam 2, sem contaminação ±1).
  // As FINAIS mudam de campo todos os anos: casam com as Finais anteriores da
  // mesma série e zona (a Nacional à parte) — 02/11/2026.
  editionKey: (e) => {
    if (!e.series) return null;
    const serie = serieCanonica(e.series);
    if (isFinalEvent(e.name)) return `${serie}|final|${isNacionalFinal(e.name) ? "nacional" : e.liga ?? ""}`;
    const campo = campoKey(e.course || campoDoNome(e.name));
    if (!campo) return null;
    return `${serie}|${campo}`;
  },
  // "Época" = toda a série/região do ANO em curso (as etapas da temporada,
  // cada uma noutro campo). Complemento das "Edições anteriores" (mesma prova/
  // campo entre anos). O shell filtra por este key + o ano do torneio aberto.
  seasonKey: (e) => {
    if (!e.series) return null;
    return `${e.series}|${e.liga ?? ""}`;
  },
  seasonTabLabel: "Época",
  loadingMessage: "A carregar torneios do Drive…",
};

/** Chave do campo para casar edições: `shortCampo`, sem acentos, «Qtª» =
 *  «Quinta» e sem as palavras que variam entre fontes (do/da/de, Golf, Clube…). */
export function campoKey(c: string | null | undefined): string {
  return stripAccents(shortCampo(c || "").toLowerCase())
    .replace(/\bqt\S*/g, "quinta")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(do|da|de|dos|das|golf|golfe|club|clube|cc|gc)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}

/** O campo pelo nome, quando a FPG ainda não o deu (provas por disputar):
 *  «1º Torneio Drive Challenge Tejo -Qtª Peru - Sub 18» → «Qtª Peru». */
export function campoDoNome(name: string | null | undefined): string {
  // «_»: «1º Torneio Circuito Portugal Golf_Morgado Sub14 H» (sem o quadro) → «Morgado».
  const partes = stripEscalaoFromName(name).split(/\s*[-–_]\s*/).map(x => x.trim()).filter(Boolean);
  return partes.find(x => !/torneio|drive|aquapor|circuito|final|^sub\s*\d+$/i.test(x)) ?? "";
}

/** Nome-base de um torneio Drive para casar duplicados: sem acentos, minúsculas,
 *  cortado no primeiro " – "/" - " (o sufixo é o campo: "Final Drive Tour – Oeiras…"). */
function driveBaseName(name: string | undefined | null): string {
  return stripAccents(String(name || "")).toLowerCase()
    .split(/\s+[–-]\s+/)[0].replace(/\s+/g, " ").trim();
}

/**
 * Cruza a lista de APURADOS (provisório) com os INSCRITOS da FPG (real) —
 * 22/10/2026: a Mariana quer ver, entre os apurados, quem já confirmou a
 * presença. Os apurados são CONVOCADOS — não «saem» por não estarem inscritos.
 * Por federado: convocado inscrito → `confirmed` (ordem, HCP e registo da FPG;
 * escalão/região/pontos da lista de apurados); convocado ainda sem inscrição →
 * `reserva` (a tabela mostra «por inscrever»); inscrito que não está na lista →
 * `confirmed` com a marca «fora dos apurados». O cabeçalho (nome, data, estado
 * das inscrições) é o da FPG. Guarda os convocados em `_apuradosBase` para o
 * TournamentDetail refazer o cruzamento com a lista live.
 */
export function crossApuradosInscritos<A extends Record<string, any>>(apur: A, insc: A): A {
  const inscPlayers: any[] = insc.players || [];
  const byFed = new Map(inscPlayers.filter(p => p.fed).map(p => [String(p.fed), p]));
  const apFeds = new Set((apur.players || []).map((p: any) => String(p.fed)));
  let nPend = 0;
  const players = (apur.players || []).map((a: any) => {
    const i = a.fed ? byFed.get(String(a.fed)) : undefined;
    if (!i) return { ...a, status: "reserva", pos: ++nPend, dataInscricao: null };
    // Inscreveu-se e saiu: fica «desistente», não «por inscrever» (src/data/desistentes.ts).
    if (i.status === "desistente") return { ...a, status: "desistente", pos: null, hcp: i.hcp ?? a.hcp, vac: i.vac ?? a.vac,
      dataInscricao: i.dataInscricao ?? null, desinscritoEm: i.desinscritoEm ?? null, clube: i.clube || a.clube };
    return { ...a, status: "confirmed", pos: i.pos ?? a.pos, hcp: i.hcp ?? a.hcp, vac: i.vac ?? a.vac,
      dataInscricao: i.dataInscricao ?? null, clube: i.clube || a.clube };
  });
  for (const i of inscPlayers) {
    if (!i.fed || !apFeds.has(String(i.fed))) players.push({ ...i, status: i.status === "desistente" ? "desistente" : "confirmed", tags: [...(i.tags || []), "fora dos apurados"] });
  }
  const nConf = players.filter((p: any) => p.status === "confirmed").length;
  return { ...apur, ...insc, players, totalInscritos: nConf, reservas: nPend,
    _apurados: true, _apuradosBase: apur._apuradosBase ?? apur.players ?? [] } as A;
}

/**
 * Junta o torneio PROVISÓRIO (entrada manual com tcode inventado, ex. 988/90800,
 * criada a partir da lista de apurados antes de a FPG abrir o torneio) com o
 * torneio REAL da FPG do mesmo dia (ex. 985/10246) — 13/10/2026: apareciam duas
 * entradas «Final Drive Tour» e a Mariana quer UMA com a informação das duas,
 * não esconder uma.
 *
 * Regra (nunca só pelo tcode — a FPG reutiliza-os): um dos lados tem de ser
 * provisório (`_admissions._placeholder` ou `_manual`), mesma data e série,
 * nome-base igual e campo compatível; com mais de um candidato não se junta.
 * Fica a identidade/draws/resultados do real; a lista de apurados (e o campo) do
 * provisório entram quando o real ainda não tem inscritos; quando já tem, as duas
 * cruzam-se (`crossApuradosInscritos`); rondas e nº de jogadores = o máximo dos dois.
 */
export function mergeDrivePlaceholders<T extends Record<string, any>>(srcIn: T[]): T[] {
  const isPlaceholder = (t: T) => !!(t._admissions?._placeholder || t._admissions?._manual || t._manual);
  const src = mergeDriveSplitCodes(srcIn, isPlaceholder);
  const out = [...src];
  const removed = new Set<T>();
  for (const ph of src.filter(isPlaceholder)) {
    const base = driveBaseName(ph.name);
    const campo = driveBaseName(ph.campo || ph._admissions?.campo || "");
    const cands = src.filter(t => t !== ph && !isPlaceholder(t) && !removed.has(t)
      && t.date === ph.date && (t.series || "tour") === (ph.series || "tour")
      && driveBaseName(t.name) === base
      && (() => {
        const suffix = driveBaseName(String(t.name || "").split(/\s+[–-]\s+/).slice(1).join(" "));
        return !suffix || !campo || campo.includes(suffix) || suffix.includes(campo);
      })());
    if (cands.length !== 1) continue;
    const real = cands[0];
    const realPlayers = (real._admissions?.players?.length ?? 0) + (real.players?.length ?? 0);
    const merged = {
      ...real,
      name: String(real.name || "").length >= String(ph.name || "").length ? real.name : ph.name,
      campo: real.campo || ph.campo || ph._admissions?.campo || null,
      _admissions: realPlayers === 0 && ph._admissions ? ph._admissions
        : ph._admissions?.players?.length && real._admissions?.players?.length
          ? crossApuradosInscritos(ph._admissions, real._admissions)
          : real._admissions,
      _draws: real._draws && Object.keys(real._draws).length ? real._draws : ph._draws,
      rounds: Math.max(Number(real.rounds) || 0, Number(ph.rounds) || 0) || real.rounds,
      playerCount: Math.max(Number(real.playerCount) || 0, Number(ph.playerCount) || 0),
      extraLinks: [...(real.extraLinks || []), ...(ph.extraLinks || [])],
      _mergedFrom: `${ph.ccode}-${ph.tcode}`,
      _mergedKeys: [...(real._mergedKeys ?? []), `${ph.ccode}-${ph.tcode}`],
    } as T;
    out[out.indexOf(real)] = merged;
    out.splice(out.indexOf(ph), 1);
    removed.add(ph);
  }
  return out;
}

/**
 * A mesma prova publicada pela FPG com DOIS códigos reais — 07/11/2026, Final
 * Drive Tour: as inscrições e o 1.º draw saíram no 985/10246 (clube Tejo) e os
 * resultados, o live e o draw da 2.ª volta no 000/10947 (a federação). Ficam numa
 * só entrada: a que tem resultados, com as inscrições e as voltas de draw que só
 * a outra tem. Regra (nunca só pelo tcode): nenhum dos dois provisório, mesma
 * data e série, nome-base igual, campo compatível, exactamente UM com resultados
 * e o outro sem nenhum; com mais candidatos não se junta.
 */
function mergeDriveSplitCodes<T extends Record<string, any>>(src: T[], isPlaceholder: (t: T) => boolean): T[] {
  const temResultados = (t: T) => (t.players?.length ?? 0) > 0;
  const campoOk = (a: T, b: T) => {
    const ca = campoKey(a.campo || campoDoNome(a.name)), cb = campoKey(b.campo || campoDoNome(b.name));
    return !ca || !cb || ca.includes(cb) || cb.includes(ca);
  };
  const out = [...src];
  for (const comRes of src.filter(t => !isPlaceholder(t) && temResultados(t))) {
    const irmas = src.filter(t => t !== comRes && !isPlaceholder(t) && t.date === comRes.date
      && (t.series || "tour") === (comRes.series || "tour")
      && driveBaseName(t.name) === driveBaseName(comRes.name) && campoOk(t, comRes));
    if (irmas.length !== 1 || temResultados(irmas[0])) continue;
    const sem = irmas[0];
    if (!out.includes(sem) || !out.includes(comRes)) continue;
    const draws = { ...(sem._draws || {}), ...(comRes._draws || {}) };
    const merged = {
      ...comRes,
      campo: comRes.campo || sem.campo || null,
      _admissions: comRes._admissions?.players?.length ? comRes._admissions : (sem._admissions ?? comRes._admissions),
      _draws: Object.keys(draws).length ? draws : comRes._draws,
      rounds: Math.max(Number(comRes.rounds) || 0, Number(sem.rounds) || 0) || comRes.rounds,
      extraLinks: [...(comRes.extraLinks || []), ...(sem.extraLinks || [])],
      _mergedFrom: `${sem.ccode}-${sem.tcode}`,
      _mergedKeys: [`${sem.ccode}-${sem.tcode}`],
    } as T;
    out[out.indexOf(comRes)] = merged;
    out.splice(out.indexOf(sem), 1);
  }
  return out;
}
