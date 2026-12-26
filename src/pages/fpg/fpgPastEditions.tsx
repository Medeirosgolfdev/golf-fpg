/**
 * src/pages/fpg/fpgPastEditions.tsx
 *
 * Tab "Edições anteriores" para a FPGPage — liga a lógica partilhada de
 * `ui/circuit/pastEditions.tsx` (a mesma que serve England/FFG/GJGL/RFEG/MAJOR)
 * aos torneios FPG que a página já tem em memória (pull-torneios + jovens).
 *
 * Identidade de uma "edição": mesmo CLUBE organizador (`ccode`) + mesma família
 * de nome (`tournamentFamilyKey`, que remove ano/ordinal). O ccode entra na
 * chave DE PROPÓSITO — sem ele, torneios homónimos de clubes diferentes
 * ("Taça de Natal" em dois clubes) casariam como falsas edições. As edições
 * cruzam anos porque a FPGPage carrega todos os `pull-torneios*.json`.
 *
 * A tab só aparece quando há ≥2 edições do mesmo torneio (o `tournamentFamilyKey`
 * garante que provas de nome único ficam singletons e a tab esconde-se).
 */
import type { Tournament } from "../../data/fpgTypes";
import type { CircuitEntry, CircuitDivision } from "../../ui/circuit/types";
import type { PlayersDB } from "../../ui/tournamentPrimitives";
import type { EdicoesDaProva } from "../../ui/circuit/repetentes";
import { tournamentFamilyKey, matchDivision } from "../../ui/circuit/pastEditions";
import { abasDeEdicoes, abaScout } from "../../ui/circuit/abasComuns";
import ScoutProva from "../../ui/circuit/ScoutProva";
import { currentField } from "./repeatersModel";
import { MANUEL_FED } from "../../constants/manuel";
import { diaIso } from "../../utils/dias";
import { lugaresDosJogadores, parsePos, posDaProvaBate, semLugarDaFonte, temCartao, voltasComCartao, classificarPorTotal } from "../../utils/classificacao";
import { sexoDaProva } from "../../utils/tournamentSex";
import { naLista } from "../../data/featuredTournaments";
import type { ScoutComManuel } from "../../ui/circuit/scoutModel";

/**
 * Aliases CURADOS de edições que mudaram de nome/rótulo entre anos. A heurística
 * automática (`tournamentFamilyKey`) não liga edições rebaptizadas — ex.: "World
 * Kids Golf 2024 Under 14" (ccode 179) e "Amendoeira World Kids Golfe 2026 Sub 14"
 * dão family keys diferentes (prefixo "Amendoeira" + "Golf"/"Golfe" + "Under"/"Sub").
 *
 * Cada regra:
 *  - `match` (testado contra o family key CRU) → colapsa para um `canon`
 *    ESCALÃO-INDEPENDENTE partilhado por todas as edições/escalões do evento;
 *  - `deriveEscFromName` → quando a fonte não traz escalão (as provas de 2024
 *    têm `escalao` vazio), deriva-o do nome no formato "Sub N" para casar com o
 *    `matchDivision` (que separa os escalões dentro da família).
 *
 * ⚠ Só afecta a tab de edições anteriores da FPGPage — NÃO mexe no
 * `tournamentFamilyKey` global (usado por England/FFG/RFEG/MAJOR). Derivar
 * escalão do nome GLOBALMENTE re-partiria o Miramar U25 (o "U25" do nome daria
 * "Sub 25" e deixava de casar com a edição anterior sem escalão).
 */
interface EditionAlias { match: RegExp; canon: string; course?: RegExp; deriveEscFromName?: boolean }
const EDITION_ALIASES: EditionAlias[] = [
  // World Kids @ Amendoeira (ccode 179) — o nome variou muito entre anos:
  //   2024 "World Kids Golf 2024 Under N" · 2025 "Amendoeira World Kids Sub N"
  //   (sem "Golf") · 2026 "Amendoeira World Kids Golfe 2026 Sub N" · e há uma
  //   gralha na fonte ("World Kis Sub 14"). Casar só por "World Ki(d)s".
  { match: /\bworld ki[dt]?s\b/, canon: "world kids golf", deriveEscFromName: true },
  // Miramar Internacional Open — Sub 10 (ccode 003). O Sub-10 é uma prova
  // SEPARADA do U25 (9 buracos/dia vs 18) e o nome dela variou todos os anos:
  //   2024 "Miramar Internacional Open U25 ( Sub10)" → …open u25 sub10
  //   2025 "Miramar Internacional Open - sub 10"     → …open sub 10   ← sem "u25"
  //   2026 "X Miramar Internacional Open U25 - Sub10"→ …open u25 sub10
  // Três family keys para a mesma prova: a edição de 2025 ficava singleton e
  // não aparecia na tab. Colapsar todas as variantes que mencionem "sub 10".
  //
  // ⚠ Deliberadamente SEM deriveEscFromName: o "U25" do nome vem ANTES do
  // "Sub10", e o escFromName apanha a primeira ocorrência — daria "Sub 25"
  // ao Sub-10. Não é preciso: as três edições já trazem escalao "Sub 10".
  //
  // O U25 não precisa de regra (o family key dele já é estável nos três anos)
  // e não é afectado por esta: "…open u25" não contém "sub 10".
  { match: /^miramar internacional open\b.*\bsub\s?10\b/, canon: "miramar internacional open sub 10" },
  // PJA @ Terras da Comporta (ccode 192). A organização rebaptiza a prova
  // todos os anos — "PJA TOUR Grand Final" (2024), "PJA Race to Dunas" (2025,
  // no TORRE), "Race to Dunas G. Final" (2025, nas DUNAS) — e o resultado
  // eram quatro family keys, quatro singletons e a tab escondida em todas.
  //
  // O que é estável não é o nome: é o CAMPO. São duas provas distintas que
  // se repetem lá todos os anos — a etapa de Setembro no Torre e a Grande
  // Final de Novembro nas Dunas — e o campo separa-as sem ambiguidade. Daí o
  // `course` (⚠ testado contra `t.campo`, NUNCA contra o nome: "PJA Race to
  // Dunas" tem "Dunas" no nome mas joga-se no Torre, e é precisamente esse o
  // caso que uma regra por nome mandava para o grupo errado).
  { match: /\bdunas\b|\bgrand\w*\b/, course: /\bdunas\b/i, canon: "pja comporta grande final" },
  // ⚠ O match é largo de propósito: o nome desta etapa ainda vai mudar (o
  // torneio de 2026 entra com nome provisório e adopta o oficial da FPG quando
  // os resultados saírem). Uma regra colada ao nome fazia a tab desaparecer
  // nessa altura, em silêncio. Quem manda é o `course`.
  { match: /^pja\b|\btorre\b|\brace to dunas\b/, course: /\btorre\b/i, canon: "pja comporta torre" },
  // Castro Marim Portuguese International U14 (ccode 000). O ordinal vem em
  // inglês — "1st" (2025, 10872) e "2nd" (2026) — e o family key só tira os
  // portugueses ("3º"), por isso cada edição ficava singleton.
  { match: /\bcastro marim portuguese int\w*\b.*\bu14\b/, canon: "castro marim portuguese int u14", deriveEscFromName: true },
  // Provas de jovens da Quinta do Lago (ccode 962): o escalão vem colado ao nome
  // («… 2025 - U12», «… 2024 - Under 14») e a fonte não traz `escalao`, por isso
  // cada escalão era uma família à parte e nenhuma casava com a edição seguinte,
  // que cá entra com o escalão posto (12/11/2026: o Junior Open 2026 U12 dizia
  // «Sem edições anteriores com dados» e o U16 nem tinha a aba). Os mais velhos
  // jogam JUNTOS num só código («U21 & U16», «U21&U16», «Under 18 & 16»): essa
  // prova é a edição anterior dos dois escalões (ver `escsFromName`).
  { match: /^quinta do lago junior open\b/, canon: "quinta do lago junior open", deriveEscFromName: true },
  { match: /^paul mcginley junior cup\b/, canon: "paul mcginley junior cup", deriveEscFromName: true },
];
function editionAliasFor(rawFamKey: string | null, campo?: string | null): EditionAlias | null {
  if (!rawFamKey) return null;
  return EDITION_ALIASES.find(a =>
    a.match.test(rawFamKey) && (!a.course || a.course.test(String(campo || "")))) ?? null;
}
/** Escalão "Sub N" a partir do nome ("Under 14"/"U14"/"Sub 14" → "Sub 14";
 *  "Under 16/18" → "Sub 16"). Usado só para eventos com `deriveEscFromName`. */
function escFromName(name?: string | null): string | null {
  const m = String(name || "").match(/\b(?:sub|under|u)[\s\-_]?(\d{1,2})\b/i);
  return m ? `Sub ${m[1]}` : null;
}
/** Todos os escalões de um nome: «U21 & U16», «U21&U16» e «Under 18 & 16» são
 *  UMA prova para dois escalões → ["Sub 21", "Sub 16"]. Sem «&», o de `escFromName`. */
function escsFromName(name?: string | null): string[] {
  const m = String(name || "").match(/\b(?:sub|under|u)[\s\-_]?(\d{1,2})\s*&\s*(?:sub|under|u)?[\s\-_]?(\d{1,2})\b/i);
  if (m) return [`Sub ${m[1]}`, `Sub ${m[2]}`];
  const um = escFromName(name);
  return um ? [um] : [];
}

/**
 * ccodes ALTERNATIVOS do mesmo organizador. O Porto Santo Golfe publica ora sob
 * 183 ora sob 920 (medido: José Rosado 2024 = 920/10077, 2025 = 183/10142,
 * 2026 = 920/10088 — o mesmo torneio, mesmo campo). Sem esta fusão cada ccode
 * ficava singleton e a tab de edições nunca aparecia nesses torneios.
 */
const CCODE_ALIASES: Record<string, string> = { "920": "183" };

/** Chave de agrupamento de edições: clube + família do nome (com aliases curados). */
function editionKey(t: Tournament): string | null {
  const raw = tournamentFamilyKey(t.name);
  if (!raw) return null;
  const fam = editionAliasFor(raw, t.campo)?.canon ?? raw;
  const cc = CCODE_ALIASES[String(t.ccode)] ?? t.ccode;
  return `${cc || "?"}|${fam}`;
}

/**
 * Os jogadores de UM escalão numa prova conjunta («U21 & U16»: uma só
 * classificação para os dois). Separa-se pela idade que a FPG dá a cada jogador
 * no dia da prova (`age`, da própria classificação): até ao número do escalão
 * mais novo é desse; acima, do mais velho. O lugar é recalculado dentro do
 * escalão (o da prova conjunta é o geral).
 * Sem idades gravadas não há como separar — fica a prova inteira (era o que
 * acontecia a 12/11/2026: «as edições anteriores de sub16 e sub21 estão iguais»).
 * Quem não tem idade fica nos dois, para não desaparecer de nenhum.
 */
function porEscalao(t: Tournament, escs: string[], esc: string): Tournament {
  const players = t.players || [];
  if (!players.some((p) => typeof p.age === "number")) return t;
  const nums = escs.map((e) => parseInt(e.replace(/\D/g, ""), 10)).sort((a, b) => a - b);
  const n = parseInt(esc.replace(/\D/g, ""), 10);
  const maisNovo = nums[0];
  const doEscalao = players.filter((p) => typeof p.age !== "number" || (n === maisNovo ? p.age <= maisNovo : p.age > maisNovo));
  return soComEstes({ ...t, escalao: esc } as Tournament, doEscalao, doEscalao);
}

/**
 * A prova só com uma parte dos jogadores (um escalão, um sexo), com o lugar
 * contado DENTRO dessa parte (30/11/2026). Os lugares de `t` já são os finais
 * (`comLugarFinal`): quando os há, conta-se pela ordem deles — ficam os empates
 * e os desempates da FPG (138 e 138 → 1.º e 2.º); sem eles, pelo total
 * (`classificarPorTotal`). Só os `classificados` levam lugar; os outros ficam na
 * lista sem lugar (com o estado da FPG — NS/WD/«-» — quando o têm), nunca com o
 * lugar da geral.
 */
function soComEstes(t: Tournament, jogadores: Tournament["players"], classificados: Tournament["players"]): Tournament {
  type P = Tournament["players"][number];
  const fonte = (p: P) => parsePos(p.pos);
  const entram = new Set(classificados);
  const comFonte = classificados.filter((p) => fonte(p) != null);
  let lugar: (p: P) => number | null;
  if (comFonte.length) {
    lugar = (p) => {
      const f = fonte(p);
      return f == null || !entram.has(p) ? null : 1 + comFonte.filter((q) => (fonte(q) as number) < f).length;
    };
  } else {
    const { pos } = classificarPorTotal(classificados,
      (p) => voltasComCartao(p.roundScores) || 1,
      (p) => (typeof p.grossTotal === "number" ? p.grossTotal : null));
    lugar = (p) => pos.get(p) ?? null;
  }
  const naLista = (p: P) => {
    const l = lugar(p);
    return l != null ? { ...p, pos: l, _lugarNoGrupo: true } : { ...p, pos: parsePos(p.pos) == null ? p.pos : null };
  };
  return { ...t, playerCount: jogadores.length, players: jogadores.map(naLista) } as Tournament;
}

/**
 * Os jogadores de UM sexo numa edição mista (30/11/2026). O Castro Marim U14 de
 * 2026 tem a prova dos rapazes e a das raparigas à parte; a de 2025 (000/10872)
 * foi uma só, com os dois — e a coluna de 2025 nas «Edições anteriores» da prova
 * dos rapazes trazia as raparigas, com os lugares da geral (a Ludivine Passe era
 * a 3.ª). Separa-se pelo sexo que a FPG dá a cada jogador na própria
 * classificação (`sex`); o lugar conta-se só entre os desse sexo
 * (`soComEstes`). Uma edição que já é de um sexo (pelo rótulo) fica como está;
 * sem sexo gravado não há como separar; quem não tem sexo fica na lista, sem
 * lugar, para não desaparecer.
 */
export function porSexo(t: Tournament, sexo: "M" | "F"): Tournament {
  const players = t.players || [];
  if (!players.some((p) => p.sex) || sexoDaProva(t._tabLabel, t.escalao, t.name)) return t;
  const doSexo = players.filter((p) => !p.sex || p.sex === sexo);
  if (doSexo.length === players.length) return t;
  return soComEstes(t, doSexo, doSexo.filter((p) => p.sex === sexo));
}

/**
 * Provas com tcode PROVISÓRIO por sexo e um tcode REAL da FPG com os dois juntos
 * (`tcodeReal` em FEATURED_TOURNAMENTS → `_tcodeFpg`; Castro Marim U14 2026: Rapazes
 * 90872 e Raparigas 90873, a FPG joga tudo no 000/10946). Mariana, 03/12/2026:
 * «consegues separar rapazes de raparigas?» → «liga». Quando o real tem resultados,
 * cada provisória fica com os resultados dele, só do seu sexo — o que a FPG dá a cada
 * jogador (`sex`), senão quem está na lista da provisória (`naLista`) —, com o lugar
 * contado dentro do sexo (`soComEstes`), e as inscrições e o draw que já eram dela.
 * O real deixa de aparecer sozinho (seria a mesma prova uma terceira vez).
 * Provisórias por ESCALÃO (Quinta do Lago Junior Open 2026: U16 e U21 no 962/10086;
 * U14 e U12 com um real só delas, 26/12/2026): a que tem o real só para si fica com
 * todos os jogadores dele; as que o partilham, com quem está na lista de cada uma.
 */
export function separarPeloTcodeReal(list: Tournament[]): Tournament[] {
  const chave = (ccode: string | undefined, tcode: unknown) => `${ccode ?? ""}/${String(tcode ?? "")}`;
  const provisorias = list.filter((t) => t._tcodeFpg && String(t._tcodeFpg) !== String(t.tcode) && t._sourceFile === "fpg-admissions-draws.json");
  if (!provisorias.length) return list;
  const reaisKeys = new Set(provisorias.map((t) => chave(t.ccode, t._tcodeFpg)));
  const reais = new Map<string, Tournament>();
  for (const t of list) {
    const k = chave(t.ccode, t.tcode);
    if (!reaisKeys.has(k)) continue;
    const ex = reais.get(k);
    if (!ex || (t.players?.length ?? 0) > (ex.players?.length ?? 0)) reais.set(k, t);
  }
  return list
    .filter((t) => !reaisKeys.has(chave(t.ccode, t.tcode)))
    .map((t) => {
      if (!provisorias.includes(t)) return t;
      const real = reais.get(chave(t.ccode, t._tcodeFpg));
      const sexo = sexoDaProva(t._tabLabel, t.escalao, t.name);
      if (!real?.players?.length) return t;
      const lista = t._admissions?.players ?? [];
      const realSoDesta = provisorias.filter((x) => chave(x.ccode, x._tcodeFpg) === chave(t.ccode, t._tcodeFpg)).length === 1;
      const doGrupo = !sexo && realSoDesta ? real.players : real.players.filter((p) =>
        sexo && p.sex ? p.sex === sexo : naLista({ nome: p.name, fed: p.fed ?? p.fedCode ?? null }, lista));
      const parte = soComEstes(real, doGrupo, doGrupo);
      return {
        ...parte,
        name: t.name, tcode: t.tcode, escalao: t.escalao, _tabLabel: t._tabLabel, _tcodeFpg: t._tcodeFpg,
        extraLinks: t.extraLinks, _admissions: t._admissions, _draws: t._draws,
        _jovensYear: t._jovensYear ?? real._jovensYear,
      } as Tournament;
    });
}

/** Sexo da prova aberta, só quando é mesmo de um sexo: o rótulo diz um (um
 *  «Boys / Girls» não diz — `sexoDaProva`) e o field não traz os dois. */
function sexoDeUmaSoProva(t: Tournament): "M" | "F" | undefined {
  const s = sexoDaProva(t._tabLabel, t.escalao, t.name);
  if (!s) return undefined;
  return new Set((t.players || []).map((p) => p.sex).filter(Boolean)).size > 1 ? undefined : s;
}

/** Sexo de uma edição pelo rótulo (o nome; a divisão pode trazer o `_tabLabel`). */
function sexoDaEntrada(e: CircuitEntry): "M" | "F" | undefined {
  return sexoDaProva(e.name, ...(e.divisions ?? []).map((d) => (d.results as Tournament | undefined)?._tabLabel));
}

/**
 * A prova com o `pos` de cada jogador só quando é o lugar FINAL (30/11/2026).
 * Provas FPG de várias voltas ficaram gravadas com o lugar da 1.ª volta (pedia-se
 * a classificação «D» da R1 em vez da agregada «A») e há provas em que a própria
 * FPG só classificou a R1, apesar dos cartões das duas voltas (007/11067, 03/10/2026).
 * Quando o `pos` não é o final (`posDaProvaBate`), os lugares numéricos saem e as
 * abas contam-nos pelo total (`editionPlaces`, `soComEstes`); os estados da FPG
 * (NS/WD/«-») ficam. É só para os dados da FPG: nas outras fontes o lugar oficial
 * manda (ver `editionPlaces`).
 * Quem a FPG deixou sem lugar («-» fora de concurso, «DQ»… — `semLugarDaFonte`)
 * fica marcado (`_semLugar`): as abas não lhe dão lugar pelo total nem o contam para
 * os outros (`editionPlaces`), como `lugaresDosJogadores`.
 */
function comLugarFinal(t: Tournament): Tournament {
  const players = t.players || [];
  const bate = posDaProvaBate(players);
  if (bate && !players.some((p) => semLugarDaFonte(p.pos))) return t;
  return {
    ...t,
    players: players.map((p) => (semLugarDaFonte(p.pos) ? { ...p, _semLugar: true }
      : !bate && parsePos(p.pos) != null ? { ...p, pos: null } : p)),
  } as Tournament;
}

/** A edição com só os jogadores do sexo da prova aberta (`porSexo`), em todas as divisões. */
function entradaDoSexo(e: CircuitEntry, sexo: "M" | "F"): CircuitEntry {
  if (!e.divisions?.some((d) => d.results)) return e;
  return { ...e, divisions: e.divisions.map((d) => (d.results ? { ...d, results: porSexo(d.results as Tournament, sexo) } : d)) };
}

/** As edições da família vistas pela prova aberta: se ela é de um só sexo (o Castro
 *  Marim U14 2026 «Rapazes»/«Raparigas»), as edições do outro sexo saem e as mistas
 *  ficam só com esse sexo (`entradaDoSexo`). Usam-no as abas e a coluna dos repetentes. */
function edicoesDoSexo(entries: CircuitEntry[], current: Tournament, curId: string): CircuitEntry[] {
  const sexo = sexoDeUmaSoProva(current);
  if (!sexo) return entries;
  return entries
    .filter((e) => e.id === curId || sexoDaEntrada(e) !== (sexo === "M" ? "F" : "M"))
    .map((e) => (e.id !== curId ? entradaDoSexo(e, sexo) : e));
}

/** Converte um torneio FPG numa `CircuitEntry` (uma coluna = uma edição). */
function toEntry(t: Tournament): CircuitEntry {
  const alias = editionAliasFor(tournamentFamilyKey(t.name), t.campo);
  // Uma divisão por escalão do nome (quase sempre uma só). A prova conjunta de
  // dois escalões é a edição anterior de cada um deles — só com os jogadores
  // desse escalão (`porEscalao`).
  const escs = t.escalao ? [t.escalao] : alias?.deriveEscFromName ? escsFromName(t.name) : [];
  const final = comLugarFinal(t);
  const divisions: CircuitDivision[] = (escs.length ? escs : ["—"])
    .map((esc, i) => ({ key: i ? `d${i}` : "d", escalao: esc, tabLabel: esc, results: escs.length > 1 ? porEscalao(final, escs, esc) : final }));
  return {
    id: `${t.ccode}-${t.tcode}`,
    year: parseInt(String(t.date || "").slice(0, 4), 10) || null,
    name: t.name,
    tcode: String(t.tcode || ""),
    course: t.campo || undefined,
    dateStart: t.date || undefined,
    divisions,
  };
}

/**
 * Provas FPG em comum com o Manuel, por federado (20/10/2026 — o Scout só via
 * as do Kids 2, que não tem os torneios de clube nem o Drive: o Mateus Penucho
 * aparecia com 3 confrontos). Pelo FEDERADO, nunca pelo nome (o pai, 54907,
 * também é «Manuel Medeiros»). Conta quando os dois têm gross válido com o mesmo
 * número de voltas: [data, torneio, lugar dele, lugar do Manuel, pancadas dele − Manuel].
 */
export function buildFpgManuelH2H(pool: Tournament[]): Map<string, ScoutComManuel[]> {
  const porId = new Map<string, Tournament>();
  for (const t of pool) {
    const id = `${t.ccode}-${t.tcode}`;
    const prev = porId.get(id);
    if (!prev || (t.players?.length ?? 0) > (prev.players?.length ?? 0)) porId.set(id, t);
  }
  type P = NonNullable<Tournament["players"]>[number];
  const fedDe = (p: P) => String(p.fed || p.fedCode || "");
  // As regras únicas de `utils/classificacao.ts`: cartão (< 900), voltas com cartão, lugar
  // (o da fonte só quando bate com o total — `lugaresDosJogadores`, 30/11/2026).
  const gross = (p: P) => (typeof p.grossTotal === "number" && temCartao(p.grossTotal) ? p.grossTotal : null);
  const voltas = (p: P) => voltasComCartao(p.roundScores) || 1;
  const out = new Map<string, ScoutComManuel[]>();
  for (const t of porId.values()) {
    const ps = t.players || [];
    const m = ps.find((p) => fedDe(p) === MANUEL_FED);
    const gM = m ? gross(m) : null;
    if (!m || gM == null) continue;
    const vM = voltas(m);
    const dia = diaIso(t.date) ?? String(t.date || "");
    const lugares = lugaresDosJogadores(ps);
    const lugar = (p: P) => lugares.get(p) ?? null;
    for (const p of ps) {
      const f = fedDe(p);
      const g = gross(p);
      if (!f || f === MANUEL_FED || g == null || voltas(p) !== vM) continue;
      if (p.nholes && m.nholes && p.nholes !== m.nholes) continue;
      // Volta a volta (o mesmo número de volta dos dois): quem fez menos pancadas.
      const gV = (x: P, r: number) => x.roundScores?.find((rs) => rs.round === r)?.gross;
      let wP = 0, wM = 0, nComp = 0;
      const pares: Array<[number, number, number]> = [];
      for (const rs of m.roundScores ?? []) {
        const a = gV(p, rs.round), b = rs.gross;
        if (typeof a !== "number" || typeof b !== "number" || !temCartao(a) || !temCartao(b) || a <= 0 || b <= 0) continue;
        nComp++;
        if (a < b) wP++; else if (a > b) wM++;
        pares.push([rs.round, a, b]);
      }
      // Sem as voltas dos dois: numa prova de uma volta, o total diz quem ganhou a volta;
      // com mais voltas fica sem contagem (nunca um «0–0» inventado).
      if (!nComp && vM === 1) { if (g < gM) wP = 1; else if (g > gM) wM = 1; nComp = 1; pares.push([1, g, gM]); }
      const arr = out.get(f) ?? [];
      arr.push(nComp ? [dia, t.name, lugar(p), lugar(m), g - gM, vM, m.nholes || 18, wP, wM, pares] : [dia, t.name, lugar(p), lugar(m), g - gM, vM, m.nholes || 18]);
      out.set(f, arr);
    }
  }
  return out;
}

/** O h2h com o Manuel de cada índice (calculado junto, sobre o mesmo pool). */
const H2H_DO_INDICE = new WeakMap<Map<string, CircuitEntry[]>, Map<string, ScoutComManuel[]>>();

/**
 * Índice `editionKey → CircuitEntry[]` construído UMA vez sobre o pool de
 * torneios (memoizar no componente). Dedup por `ccode-tcode`, preferindo a
 * versão com mais jogadores (a scrapeada > a sintética/reconstruída).
 */
export function buildFpgEditionsIndex(pool: Tournament[]): Map<string, CircuitEntry[]> {
  const byKey = new Map<string, Map<string, Tournament>>();
  for (const t of pool) {
    const k = editionKey(t);
    if (!k) continue;
    let m = byKey.get(k);
    if (!m) { m = new Map(); byKey.set(k, m); }
    const id = `${t.ccode}-${t.tcode}`;
    const prev = m.get(id);
    if (!prev || (t.players?.length ?? 0) > (prev.players?.length ?? 0)) m.set(id, t);
  }
  const out = new Map<string, CircuitEntry[]>();
  for (const [k, m] of byKey) out.set(k, [...m.values()].map(toEntry));
  H2H_DO_INDICE.set(out, buildFpgManuelH2H(pool));
  return out;
}

/**
 * Devolve os extraTabs da prova aberta: «Edições anteriores» (com ≥2 edições) e
 * «Scout» (sempre que houver field — 20/10/2026, era o painel «Quem repete» no
 * topo das Edições). Passar directamente ao `extraTabs` do TournamentDetail
 * (aparecem no fim da barra, nunca são o tab auto-seleccionado).
 */
export function fpgPastEditionsTabs(
  index: Map<string, CircuitEntry[]>,
  current: Tournament | null | undefined,
  playersDB?: PlayersDB,
): { key: string; label: string; content: React.ReactNode }[] | undefined {
  if (!current) return undefined;
  const k = editionKey(current);
  // Prova aberta de um só sexo (o Castro Marim U14 2026 «Rapazes»/«Raparigas»):
  // as edições do outro sexo saem e as mistas mostram só esse sexo (`porSexo`).
  const curId = `${current.ccode}-${current.tcode}`;
  const entries = edicoesDoSexo((k && index.get(k)) || [], current, curId);
  // O escalão aberto: o da prova; sem ele, o do nome nas famílias em que o
  // escalão se lê do nome (as edições antigas da Quinta do Lago, do World Kids…).
  const alias = editionAliasFor(tournamentFamilyKey(current.name), current.campo);
  const division = current.escalao || (alias?.deriveEscFromName ? escFromName(current.name) : null) || "—";
  // Edições ANTERIORES (as outras, mais recente primeiro) com resultados — é
  // sobre elas que o Scout cruza o field de hoje.
  // Só edições com jogadores: uma irmã ainda sem resultados (o Castro Marim
  // provisório) deixava o Scout sem par e com «Melhor ±» de uma edição só.
  const previous = entries
    // TODAS as divisões de cada edição (30/11/2026): a prova conjunta «U21 & U16»
    // parte-se em duas (`porEscalao`) e o Scout só via a 1.ª — os de Sub 16 ficavam
    // de fora. Cada divisão é uma edição à parte, com o escalão no rótulo (como no
    // `ScoutDoCircuito` com `scoutMatch`).
    .filter((e) => e.id !== curId)
    .flatMap((e) => (e.divisions ?? []).filter((d) => (d.results as Tournament | undefined)?.players?.length).map((d, _i, ds) => (ds.length > 1
      ? { id: `${e.id}:${d.key}`, year: e.year ?? 0, t: d.results as Tournament, label: d.tabLabel || d.escalao || null }
      : { id: e.id, year: e.year ?? 0, t: d.results as Tournament })))
    .sort((a, b) => b.year - a.year);
  // A definição das abas (chave, nome, ≥2 edições, protecção contra erros) é a
  // de `ui/circuit/abasComuns` — a mesma do CircuitShell. Daqui só saem as
  // edições (a regra de identidade da FPG, acima) e o que o Scout sabe a mais.
  // Nas famílias com vários escalões, só contam as edições em que ESTE escalão
  // existiu (senão a aba aparecia vazia: «as abas só aparecem quando há essa
  // informação»).
  const doEscalao = entries.filter((e) => e.id === curId || matchDivision(e.divisions ?? [], division));
  const tabs = abasDeEdicoes({ editions: doEscalao, division, currentId: curId });
  if (currentField(current).length) tabs.push(abaScout(
    <ScoutProva current={current} previous={previous} h2hManuel={H2H_DO_INDICE.get(index)} escalaoProva={current.escalao ?? null} playersDB={playersDB} />,
  ));
  return tabs.length ? tabs : undefined;
}

/**
 * As edições da prova aberta para a coluna dos repetentes nas Inscrições
 * (30/11/2026) — a MESMA identidade da aba «Edições anteriores» (clube + família
 * do nome, com os aliases curados), com todas as edições da família e todos os
 * escalões: quais são anteriores decide-o `edicoesAnteriores`, pela data. A de
 * hoje entra sempre (é ela que diz «antes de quando»). Sem outra edição, nada.
 */
export function fpgEdicoesDaProva(
  index: Map<string, CircuitEntry[]>,
  current: Tournament | null | undefined,
): EdicoesDaProva | undefined {
  if (!current) return undefined;
  const k = editionKey(current);
  const currentId = `${current.ccode}-${current.tcode}`;
  // O mesmo filtro de sexo das abas: o lugar no tooltip é o do sexo da prova aberta.
  const entries = edicoesDoSexo((k && index.get(k)) || [], current, currentId);
  if (!entries.some((e) => e.id !== currentId)) return undefined;
  return { editions: entries.some((e) => e.id === currentId) ? entries : [toEntry(current), ...entries], currentId };
}
