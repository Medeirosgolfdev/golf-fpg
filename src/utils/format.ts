import { ehProvaDoDrive } from "../constants/drivePoints";

const ptFmt = new Intl.NumberFormat("pt-PT");

/** Formata número ou "—" */
export function fmt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return ptFmt.format(n);
}

/** Contador de uma lista filtrada: «1 234 de 18 297» (10/11/2026 — estava escrito à mão em três listas). */
export function fmtDeTotal(n: number, total: number): string {
  return `${ptFmt.format(n)} de ${ptFmt.format(total)}`;
}

/** Course Rating com 1 decimal (ponto, como os outros números do site). */
export function fmtCR(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toFixed(1);
}

/** Normaliza texto para comparação.
 *  ⚠ Tem de ESPELHAR o norm() de lib/helpers.js (pipeline) — as chaves de
 *  EC/ECDET/HOLE_STATS em data.json são geradas lá. Em particular, ambos
 *  removem apóstrofos ('/'): sem isso, campos como "Golf Paris Val d'Europe"
 *  falham o lookup e o bloco Eclético desaparece. */
export function norm(s: string): string {
  return (s ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/['’]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Maiúsculas Iniciais — a ÚNICA do site (03/11/2026: havia 3, cada uma à sua
 *  maneira). Também depois de hífen e apóstrofo, com acentos: «JEAN-PIERRE O'NEIL»
 *  → «Jean-Pierre O'Neil», «DE LOS RÍOS» → «De Los Ríos». */
export function titleCase(s: string): string {
  const x = (s ?? "").trim();
  if (!x) return x;
  return x.toLowerCase().replace(/(^|[\s\-'’])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
}

/** Soma um range de valores com getter */
export function sumRange(from: number, to: number, getVal: (i: number) => number | null): number | null {
  let sum = 0;
  let any = false;
  for (let i = from; i <= to; i++) {
    const v = getVal(i);
    if (v != null) {
      sum += v;
      any = true;
    }
  }
  return any ? sum : null;
}

/** Data abreviada: "25-03-2024" → "25-03" */
export function shortDate(d: string): string {
  // «DD/MM», com barra como no resto da app (era «DD-MM» — 14/10/2026).
  return (d || "").replace(/^(\d{2})-(\d{2})-\d{4}$/, "$1/$2");
}

/**
 * Data abreviada com barra — aceita ISO "YYYY-MM-DD" ou "DD-MM-YYYY" → "DD/MM".
 * Se `smartYear` = true, mostra ano quando ≠ ano corrente (ex: "25/03/2023").
 */
export function shortDateSlash(d?: string, smartYear = false): string {
  if (!d) return "";
  const parts = d.split("-");
  if (parts.length < 3) return d;
  const [day, mo, yr] = parts[0].length === 4
    ? [parts[2], parts[1], parts[0]]
    : [parts[0], parts[1], parts[2]];
  if (smartYear && yr !== String(new Date().getFullYear())) return `${day}/${mo}/${yr}`;
  return `${day}/${mo}`;
}

/* ── Delta formatters (signed, fixed decimals) ── */

/** +1.5 / -2.3 / E (1 decimal) */
export function fD(v: number): string {
  return (v >= 0 ? "+" : "") + v.toFixed(1);
}

/** +1.50 / -2.30 (2 decimals) */
export function fD2(v: number): string {
  return (v >= 0 ? "+" : "") + v.toFixed(2);
}

/* ── Name helpers ── */

/** "Manuel Medeiros" → "Manuel" */
export function firstName(name: string): string {
  return (name || "").split(" ")[0];
}

/** "Manuel Henrique Medeiros" → "Manuel Henrique" */
export function shortName(name: string): string {
  return (name || "").split(" ").slice(0, 2).join(" ");
}

/** Nome curto de um torneio — a ÚNICA lista de abreviaturas do site (03/11/2026:
 *  havia duas no Kids 2). «Campeonato Nacional de Jovens Sub 12» → «CNJ Sub 12»,
 *  «USKids European Championship 2026» → «USKids Euro 2026», «Real Club de Golf El
 *  Prat» → «El Prat». `year: "short"` troca «2026» por «'26»; `max` corta no fim. */
const TOURN_ABBR: [RegExp, string][] = [
  // Também os nomes antigos abreviados («CAMP.NACIONAL DE JOVENS SUB-12», «Camp. Nac. de Clubes»).
  [/Camp(?:eonato\s+|\.\s*)Nac(?:ional\s+|\.\s*)de\s+Jovens\s+/i, "CNJ "],
  [/Camp(?:eonato\s+|\.\s*)Nac(?:ional\s+|\.\s*)(?:de\s+)?/i, "Nacional "],
  [/Greatgolf\s+Junior\s+Open(?:\s+with\s+[^·-]+)?/i, "Greatgolf JO"],
  [/Quinta\s+do\s+Lago\s+Junior\s+Open/i, "QdL JO"],
  [/USKids?\s+European\s+Championship/i, "USKids Euro"],
  [/USKids?\s+World\s+Championship/i, "USKids World"],
  [/European\s+Championship/i, "EC"],
  [/World\s+Championship/i, "WC"],
  [/Marco\s+Simone\s+Invitational/i, "Marco Simone"],
  [/Venice\s+Open/i, "Venice"],
  [/Rome\s+Classic/i, "Rome"],
  [/Red\s+White\s+&\s+Blue\s+Invitational/i, "RWB"],
  [/Sandestin\s+Championship/i, "Sandestin"],
  [/Desert\s+Shootout/i, "Desert"],
  [/Mississippi\s+State\s+Invitational/i, "MS State"],
  [/South\s+Carolina\s+State\s+Invitational/i, "SC State"],
  [/Real\s+Club\s+de\s+Golf\s+/i, ""],
  [/European\s+Open\s+WAGR/i, "EOWAGR"],
  [/Daily\s+Mail\s+WJGC/i, "DM WJGC"],
  [/First\s+Tee\s+Miami\s+Doral\s+Jr\.?\s+Classic/i, "Doral Jr Classic"],
];
/** Lista em português: «a» · «a e b» · «a, b e c». */
export function listaComE(xs: readonly (string | number)[]): string {
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`;
}

/** Os nomes antigos da FPG vêm abreviados e em maiúsculas — «CAMP. NACIONAL DE JOVENS SUB-12»
 *  (2004), «Camp. Nac. de Clubes Sub-18 - 2010» —: por extenso («Campeonato Nacional …») antes
 *  de uma regra que procure o nome completo (11/12/2026). */
export function provaPorExtenso(name: string | null | undefined): string {
  return String(name ?? "").replace(/\bCamp\.\s*/gi, "Campeonato ").replace(/\bNac\.\s*/gi, "Nacional ");
}

/** O nome da prova sem o dia da volta: «PJA Masters 2026  D2» / «Taça X Dia 2» → «PJA Masters 2026» /
 *  «Taça X» (os espaços seguidos ficam um só). */
export function nomeSemDia(name: string | null | undefined): string {
  return String(name ?? "").replace(/\s+/g, " ").replace(/\s+(?:D|R|Dia\s*|Day\s*)\d+$/i, "").trim();
}
export function shortTournamentName(name: string | null | undefined, opts: { year?: "keep" | "short"; max?: number } = {}): string {
  let s = String(name ?? "").replace(/\s+/g, " ").trim();
  for (const [re, to] of TOURN_ABBR) s = s.replace(re, to);
  if (opts.year === "short") s = s.replace(/\b20(\d{2})\b/, "'$1");
  s = s.replace(/\s+/g, " ").trim();
  return opts.max ? s.slice(0, opts.max) : s;
}

/** "Manuel Henrique Goulartt Medeiros" → "Manuel H. G. Medeiros" (se > maxLen) */
export function abreviarNome(nome: string, maxLen = 25): string {
  if (!nome || nome.length <= maxLen) return nome;
  const parts = nome.trim().split(/\s+/);
  if (parts.length <= 2) return nome;
  const primeiro = parts[0];
  const ultimo = parts[parts.length - 1];
  const meios = parts.slice(1, -1).map(p => p[0] + ".").join(" ");
  const abrev = primeiro + " " + meios + " " + ultimo;
  return abrev.length < nome.length ? abrev : nome;
}

/** Meses abreviados em português */
export const MONTHS_PT = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"] as const;

/** Normaliza uma string de data para ISO (YYYY-MM-DD).
 *  Aceita "YYYY-MM-DD" (passa), "MM/DD/YYYY" (US) e "DD-MM-YYYY" (com hífens,
 *  dia primeiro — o formato dos `data.json` da FPG). 10/11/2026: o comentário
 *  prometia o "DD-MM-YYYY" mas a conta não o convertia. */
export function isoDate(s: string): string {
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const dmy = /^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(s.trim());
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  const parts = s.split("/");
  if (parts.length === 3 && parts[2].length === 4)
    return `${parts[2]}-${parts[0].padStart(2,"0")}-${parts[1].padStart(2,"0")}`;
  return s;
}

/** Formata data curta: "17/03" (dd/mm sem ano). Útil para colunas compactas. */
export function fmtDateShort(s: string): string {
  if (!s) return "";
  const [, m, day] = s.split("-");
  if (!m || !day) return s;
  return `${day}/${m}`;
}

/** DOB "2016-09-28" (ISO) → "28/09/2016". Datas noutro formato passam como vieram. */
export function fmtDobPt(dob?: string | null): string | null {
  return dob ? fmtDatePt(dob.trim()) : null;
}

/** Data ISO → "27/02/2026"; `placeholder` quando vazia; uma data que não seja ISO volta como veio. */
export function fmtDatePt(iso: string | null | undefined, placeholder = "—"): string {
  if (!iso) return placeholder;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** ISO "2026-02-27" (ou com hora) → "27-02-2026" — o formato `date` do ScorecardTable. */
export function isoToDmy(iso: string | null | undefined): string {
  return (iso || "").slice(0, 10).split("-").reverse().join("-");
}

/** Intervalo de datas ISO → "15/05/2026 → 17/05/2026" (uma só data se iguais). */
export function fmtDateRangePt(d1?: string | null, d2?: string | null): string {
  const a = fmtDobPt(d1) ?? "", b = fmtDobPt(d2) ?? "";
  if (a && b && a !== b) return `${a} → ${b}`;
  return a || b || "";
}

/** Data "17 Mar 2026" (dia sem zero à esquerda, mês abreviado PT, ano) — aceita
 *  ISO e «DD-MM-YYYY»/«DD/MM/YYYY» (fontes ES/FR); outra coisa volta como veio. */
export function fmtDayMonthYear(iso: string): string {
  if (!iso) return "";
  const p = dateParts(iso);
  return p ? `${p.d} ${MONTHS_PT[p.m - 1] || p.m} ${p.y}` : iso;
}

/** Intervalo de datas legível (ISO ou «DD-MM-YYYY»): «13–14 Ago 2026» no mesmo mês,
 *  «30 Ago – 2 Set 2026» entre meses, «30 Dez 2025 – 2 Jan 2026» entre anos, e
 *  «13 Ago 2026» num só dia. Uma data que não se perceba volta como veio. */
export function fmtDateSpan(start?: string | null, end?: string | null): string {
  const a = dateParts(start ?? ""), b = dateParts(end ?? "");
  if (!a && !b) return end || start || "";
  const mo = (m: number) => MONTHS_PT[m - 1] || String(m);
  if (!a || !b || (a.y === b.y && a.m === b.m && a.d === b.d)) { const x = (b || a)!; return `${x.d} ${mo(x.m)} ${x.y}`; }
  if (a.y !== b.y) return `${a.d} ${mo(a.m)} ${a.y} – ${b.d} ${mo(b.m)} ${b.y}`;
  if (a.m !== b.m) return `${a.d} ${mo(a.m)} – ${b.d} ${mo(b.m)} ${b.y}`;
  return `${a.d}–${b.d} ${mo(b.m)} ${b.y}`;
}

/** Data e hora «11/09/2026, 13:19» (hora de Portugal) — avisos de «dados de quando». */
export function fmtDateTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? ""
    : d.toLocaleString("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Mês curto «Mar/26» (eixos de gráficos) a partir de ms ou de uma data. */
export function fmtMonthShort(v: number | string): string {
  const d = typeof v === "number" ? new Date(v) : null;
  const p = d ? { y: d.getFullYear(), m: d.getMonth() + 1 } : dateParts(String(v));
  return p ? `${MONTHS_PT[p.m - 1]}/${String(p.y).slice(2)}` : "";
}

/** Ordinal «3.º» (com ponto, como manda o acordo — nunca «3º»); vazio → `placeholder`. */
export function fmtOrd(n: number | string | null | undefined, placeholder = "—"): string {
  return n == null || n === "" ? placeholder : `${n}.º`;
}

/** Mês e ano de uma data «Nov 2026» (ISO completa ou «YYYY-MM»); vazia → `placeholder`. */
export function fmtMonthYear(iso: string | null | undefined, placeholder = "—"): string {
  return iso ? monthLabel(iso.slice(0, 7)) : placeholder;
}

/** Dia e mês «03 Nov» (o ano está à vista noutro lado); vazia → `placeholder`. */
export function fmtDayMonth(iso: string | null | undefined, placeholder = "—"): string {
  if (!iso) return placeholder;
  const p = dateParts(iso);
  return p ? `${String(p.d).padStart(2, "0")} ${MONTHS_PT[p.m - 1]}` : iso;
}

/** Formata chave "YYYY-MM" → "Jan 2025". Aceita "?" e anos de 4 dígitos. */
export function monthLabel(key: string): string {
  if (!key || key === "?") return "Data desconhecida";
  if (key.length === 4) return key;
  const [yr, mo] = key.split("-");
  return `${MONTHS_PT[parseInt(mo) - 1] || mo} ${yr}`;
}

/** Formata chip de torneio: "21 field · 3R · Boys 10-11" */
export function fmtFieldInfo(fieldSize: number, nRounds: number, category: string): string {
  return `${fieldSize} field · ${nRounds}R · ${category}`;
}

/** Formata data para exibição: "17 mar. 2026"
 *  Aceita ISO, MM/DD/YYYY ou DD-MM-YYYY */
export function fmtDate(s: string): string {
  if (!s) return "";
  const p = dateParts(isoDate(s));
  if (!p) return s;
  // O dia é o do calendário, em qualquer fuso: `new Date("AAAA-MM-DD")` é
  // meia-noite UTC e, mostrado na hora local a oeste (Miami), dava a véspera.
  return new Date(Date.UTC(p.y, p.m - 1, p.d)).toLocaleDateString("pt-PT", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

/** Formata to-par: +5, -2, E */
export function fmtToPar(tp: number | null | undefined, placeholder = "—"): string {
  if (tp == null || !Number.isFinite(tp)) return placeholder;
  if (tp === 0) return "E";
  return tp > 0 ? `+${tp}` : `${tp}`;
}

/** Data/hora «2026/04/03 09:14» (como a FPG publica as inscrições) nas últimas N horas? */
export function isRecentHours(s: string | null | undefined, hours: number): boolean {
  if (!s) return false;
  const d = new Date(s.replace(/\//g, "-"));
  return !isNaN(d.getTime()) && (Date.now() - d.getTime()) < hours * 3600_000;
}

/** Formata handicap: +2.3, -1.0, 0.0 */
export function fmtHcp(hcp: number | null | undefined, placeholder = "—"): string {
  if (hcp == null || !Number.isFinite(hcp)) return placeholder;
  const s = Math.abs(hcp).toFixed(1);
  return hcp < 0 ? `+${s}` : hcp > 0 ? s : `0.0`;
}

/** Formata Score Differential: +1.2, -3.5 */
export function fmtSD(sd: number | null | undefined, placeholder = "—"): string {
  if (sd == null || !Number.isFinite(sd)) return placeholder;
  return sd >= 0 ? `+${sd.toFixed(1)}` : sd.toFixed(1);
}

/** Número com sinal explícito: "+5", "0", "-3". Com decimais: fmtSign(1.5, 1) → "+1.5" */
export function fmtSign(n: number, decimals?: number): string {
  const s = decimals != null ? n.toFixed(decimals) : String(n);
  return n > 0 ? `+${s}` : s;
}

/** Como o `fmtSign`, mas com o sinal de menos tipográfico («−1.2»): Scout, Forma,
 *  PCC e Campos já o usavam, cada um escrito à mão (11/11/2026). Zero sem sinal. */
export function fmtSignTipo(n: number, decimals?: number): string {
  const s = decimals != null ? Math.abs(n).toFixed(decimals) : String(Math.abs(n));
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}

/** Número com sinal e parênteses: "(E)" / "(+3)" / "(-2)". Usado para subtotais F9/B9. */
export function fmtSignParen(n: number): string {
  if (n === 0) return "(E)";
  return n > 0 ? `(+${n})` : `(${n})`;
}

/** Seta de ordenação: " ▲" / " ▼" / "" — as mesmas do SortableHdr. */
export function sortArrow(col: string, activeCol: string, dir: "asc" | "desc"): string {
  return col === activeCol ? (dir === "asc" ? " ▲" : " ▼") : "";
}

/** Meses PT por extenso (lowercase): "janeiro", "fevereiro", ... */
export const MONTHS_PT_FULL = [
  "janeiro","fevereiro","março","abril","maio","junho",
  "julho","agosto","setembro","outubro","novembro","dezembro",
] as const;

/** Meses PT por extenso (Title Case): "Janeiro", "Fevereiro", ... */
export const MONTHS_PT_LONG = [
  "Janeiro","Fevereiro","Março","Abril","Maio","Junho",
  "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro",
] as const;

/** Map abreviatura → índice 0-based (pt+en): jan→0, fev→1, feb→1, etc. */
export const MONTH_MAP: Record<string, number> = {
  jan:0,fev:1,feb:1,mar:2,abr:3,apr:3,mai:4,may:4,jun:5,
  jul:6,ago:7,aug:7,set:8,sep:8,out:9,oct:9,nov:10,dez:11,dec:11,
};

/** "Sub-14" → "S14" */
export function escShort(esc: string): string { return esc.replace("Sub-", "S"); }

/** ISO timestamp → "HH:MM" (PT locale) */
export function fmtTime(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
}

/** Calcula se jogador está no 1º ou 2º ano do escalão, relativo ao ano do torneio
 *  (ou ao ano actual, se não for fornecida data). Regra FPG: idade no ano = year - yearOfBirth.
 *  Sub-N tem dois anos: 1A = (N-1) anos no ano; 2A = N anos no ano (último ano). */
export function anoEscalao(dob: string, escalao: string, dateOrYear?: string | number | null): "1A" | "2A" | null {
  if (!dob) return null;
  const anoNasc = parseInt(String(dob).slice(0, 4));
  const idadeMax = parseInt(String(escalao).replace(/[^0-9]/g, ""));
  if (isNaN(anoNasc) || isNaN(idadeMax)) return null;
  const yearRef = dateOrYear == null
    ? new Date().getFullYear()
    : typeof dateOrYear === "number"
      ? dateOrYear
      : parseInt(String(dateOrYear).slice(0, 4));
  if (isNaN(yearRef)) return null;
  return anoNasc === (yearRef - idadeMax) ? "2A" : "1A";
}

/** Idade completa (em anos) do jogador à data fornecida. Retorna null se inválido.
 *  NOTA: Esta é a idade REAL/exacta, baseada em dias. Para o escalão FPG usa `escalaoAtDate`,
 *  que segue a regra year-based (year − yearOfBirth). */
/** Ano de uma data, aceitando ISO ("2008-07-19", "2008") E o formato das fontes
 *  espanholas/francesas ("19/07/2008"). ⚠ `slice(0,4)` sozinho lia "19/0" como
 *  ano 19 num dob "DD/MM/YYYY" — um miúdo de 18 anos aparecia como "Super
 *  Sénior" na /rfeg (idade 2026−19). Devolve null se não encontrar 4 dígitos. */
export function yearOfDate(s: string | number | null | undefined): number | null {
  if (s == null) return null;
  if (typeof s === "number") return Number.isFinite(s) ? s : null;
  const dmy = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/.exec(s.trim());
  if (dmy) return parseInt(dmy[3], 10);
  const m = /(\d{4})/.exec(s);
  return m ? parseInt(m[1], 10) : null;
}

/** Ano/mês/dia de "YYYY-MM-DD" (ISO, com ou sem hora) ou "DD/MM/YYYY"
 *  (também "DD.MM.YYYY"/"DD-MM-YYYY" — fontes ES/FR). null se não for data. */
export function dateParts(s: string | null | undefined): { y: number; m: number; d: number } | null {
  if (!s) return null;
  const t = s.trim();
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (iso) return { y: +iso[1], m: +iso[2], d: +iso[3] };
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(t);
  return dmy ? { y: +dmy[3], m: +dmy[2], d: +dmy[1] } : null;
}

const _diaLisboa = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" });

/** Data de hoje ("YYYY-MM-DD") em Portugal (Europe/Lisbon — a Madeira tem a mesma hora).
 *  Usar SEMPRE isto para «hoje»: `new Date().toISOString().slice(0, 10)` é o dia em
 *  UTC e entre a meia-noite e a 1 h de Lisboa (hora de verão) ainda dá ontem. */
export function todayIso(now: Date = new Date()): string {
  return _diaLisboa.format(now);
}

/** Idade (anos completos) de quem nasceu em `dob` à data `date` — os dois em
 *  qualquer formato do `dateParts`. Para a idade de hoje: `ageAtDate(dob, todayIso())`. */
export function ageAtDate(dob: string | null | undefined, date: string | null | undefined): number | null {
  const b = dateParts(dob), t = dateParts(date);
  if (!b || !t) return null;
  let age = t.y - b.y;
  if (t.m < b.m || (t.m === b.m && t.d < b.d)) age--;
  return age >= 0 ? age : null;
}

/** Ano de nascimento de uma data em qualquer formato do `dateParts` (null se não for data). */
export function birthYearOf(dob: string | null | undefined): number | null {
  return dateParts(dob)?.y ?? null;
}

/** Escalão FPG no ano do torneio, calculado a partir da data de nascimento.
 *
 *  Regra FPG (confirmada): o escalão é atribuído no início do ano civil e mantém-se
 *  durante esse ano. É baseado na **idade que o jogador faz no ano do torneio**, ou seja
 *  `idadeNoAno = anoTorneio − anoNascimento` (NÃO a idade exacta à data do torneio).
 *
 *  Exemplo: jogador nascido em Dezembro de 2015, torneio em Fevereiro de 2026.
 *    idade exacta (errado): 10 anos → "Sub 10" ❌
 *    idadeNoAno FPG:         2026−2015 = 11 → "Sub 12" ✅
 *
 *  Fronteiras (confirmadas empiricamente sobre `federados.json` — 15.050 records
 *  adultos, 100% encaixam sem outliers):
 *    Sub 10 ............ idade ≤ 10
 *    Sub 12 ............ 11–12
 *    Sub 14 ............ 13–14
 *    Sub 16 ............ 15–16
 *    Sub 18 ............ 17–18
 *    Sub 21 ............ 19–21
 *    Sub 24 ............ 22–24
 *    Absoluto .......... 25–49   (FPG: "MidAmateur")
 *    Sénior ............ 50–69   (FPG: "Senior")
 *    Super Sénior ...... 70+     (FPG: "SuperSenior")
 *
 *  `date` pode ser "YYYY-MM-DD", "YYYY", ou um number (ano). Só o ano é usado.
 *  Retorna o escalão como string ou null se inputs inválidos.
 *
 *  ⚠ Esta é a fonte de verdade para a atribuição de escalão. Todos os locais que
 *  mostrem ou filtrem por escalão devem usar esta função com o ano do torneio. */
export function escalaoAtDate(
  dob: string | null | undefined,
  date: string | number | null | undefined
): string | null {
  if (!dob || date == null) return null;
  const anoNasc = yearOfDate(dob);
  const anoTorn = typeof date === "number" ? date : yearOfDate(date);
  if (anoNasc == null || anoTorn == null) return null;
  if (isNaN(anoNasc) || isNaN(anoTorn)) return null;
  const idade = anoTorn - anoNasc;
  if (idade < 0) return null;
  if (idade <= 10) return "Sub 10";
  if (idade <= 12) return "Sub 12";
  if (idade <= 14) return "Sub 14";
  if (idade <= 16) return "Sub 16";
  if (idade <= 18) return "Sub 18";
  if (idade <= 21) return "Sub 21";
  if (idade <= 24) return "Sub 24";
  if (idade <= 49) return "Absoluto";
  if (idade <= 69) return "Sénior";
  return "Super Sénior";
}

/** O ano em curso (Lisboa), visto UMA vez ao abrir o site. */
const ANO_EM_CURSO = Number(todayIso().slice(0, 4));

/** O escalão fica definido a 1 de Janeiro e não muda durante o ano (Mariana, 01/01/2027):
 *  calcula-se uma vez por ano de nascimento e reutiliza-se, em vez de jogador a jogador. */
const _escaloesDoAno = new Map<string, string | null>();
function escalaoDoAno(dob: string | null | undefined, ano: string | number): string | null {
  const nasc = yearOfDate(dob), a = yearOfDate(ano);
  if (nasc == null || a == null) return null;
  const k = `${nasc}|${a}`;
  let e = _escaloesDoAno.get(k);
  if (e === undefined) _escaloesDoAno.set(k, e = escalaoAtDate(String(nasc), a));
  return e;
}

/** Escalão deste ano no vocabulário do players.json (Sub-10 … Sub-18, Absoluto dos 19 aos
 *  49, Sénior). Muda a 1 de Janeiro, sem esperar que o ficheiro seja regravado (29/12/2026).
 *  Sem data de nascimento → null. */
export function escalaoDeHoje(dob: string | null | undefined, hoje: string | number = ANO_EM_CURSO): string | null {
  const e = escalaoDoAno(dob, hoje);
  if (!e) return null;
  if (e === "Sub 21" || e === "Sub 24") return "Absoluto";
  return e === "Super Sénior" ? "Sénior" : e.replace("Sub ", "Sub-");
}

/** O mesmo nos códigos do cadastro da FPG (`age_level`: "SUB14", "MidAmateur", "Senior"…). */
export function ageLevelDeHoje(dob: string | null | undefined, hoje: string | number = ANO_EM_CURSO): string | null {
  const e = escalaoDoAno(dob, hoje);
  if (!e) return null;
  if (e === "Absoluto") return "MidAmateur";
  if (e === "Sénior") return "Senior";
  return e === "Super Sénior" ? "SuperSenior" : e.replace("Sub ", "SUB");
}

/** Contagem «voltas este ano» que vem JÁ FEITA num ficheiro gerado: só vale se o ficheiro
 *  (ou a última volta do jogador) for do ano de hoje. A 1 de Janeiro fica a zeros, sem
 *  esperar que o ficheiro seja regravado (01/01/2027). */
export function rondasDesteAno(n: number | null | undefined, ate: string | null | undefined, hoje: string | number = ANO_EM_CURSO): number {
  return yearOfDate(ate) === yearOfDate(hoje) ? n ?? 0 : 0;
}

/* ═══════ Name Display ═══════ */

/** Partículas que ficam em minúsculas no meio de nomes (de, da, van, etc.) */
const PARTICLES = new Set(['de','da','do','dos','das','di','del','van','von','den','der','ter','le','la','el','al','y','e']);

/**
 * Normaliza nomes para display: detecta ALL CAPS (>45% maiúsculas) e converte
 * para Title Case respeitando partículas. Nomes normais ficam intocados.
 */
export function displayName(s: string): string {
  const clean = s.replace(/\s+/g, ' ').trim();
  if (!clean) return clean;
  const letters = clean.replace(/[^a-zA-ZÀ-ÿ]/g, '');
  const upper = letters.replace(/[^A-ZÀ-Ý]/g, '');
  const isAllCaps = letters.length > 2 && upper.length / letters.length > 0.45;
  if (!isAllCaps) {
    return clean.split(' ').map((w, i) =>
      i > 0 && PARTICLES.has(w.toLowerCase()) ? w.toLowerCase() : w
    ).join(' ');
  }
  return clean.toLowerCase().split(' ').map((w, i) => {
    if (i > 0 && PARTICLES.has(w)) return w;
    // Também depois de hífen e apóstrofo: «garcia-poggio» → «Garcia-Poggio».
    return w.replace(/(^|[-'’])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());
  }).join(' ');
}

/* ═══════ Medals ═══════ */

/** Emojis de medalha por posição (0-indexed: [0]=🥇, [1]=🥈, [2]=🥉) */
const MEDALS = ["🥇", "🥈", "🥉"] as const;

/** Retorna emoji de medalha para posição 1-3, ou null */
export function medal(pos: number): string | null {
  return pos >= 1 && pos <= 3 ? MEDALS[pos - 1] : null;
}

/* ═══════ Deep-link canónico de torneios ═══════
 * URL schema: `/<base>/torneio/<ccode>-<tcode>`
 *   - FPGPage:   /FPG/torneio/007-99012
 *   - Drive:     /FPG/drive/torneio/988-10301 (série Drive da /FPG)
 *
 * `tkey` é a combinação `{ccode}-{tcode}` que serve de identificador único
 * canónico para qualquer torneio da app. Multi-dia (tcode com "+") aceite
 * mas tratado como string opaca — usa o primeiro tcode para lookup.
 */

/** Gera o `tkey` canónico de um torneio: "{ccode}-{tcode}". */
function tournamentKey(ccode: string | null | undefined, tcode: string | null | undefined): string {
  const cc = String(ccode || "").trim();
  const tc = String(tcode || "").trim();
  if (!cc || !tc) return "";
  return `${cc}-${tc}`;
}

/** Parse de um `tkey` URL-safe em ccode/tcode. O primeiro "-" separa
 *  ccode de tcode (ccode é sempre numérico/3 chars, não contém "-"). */
export function parseTournKey(tkey: string | null | undefined): { ccode: string; tcode: string } | null {
  if (!tkey) return null;
  const s = String(tkey);
  const i = s.indexOf("-");
  if (i <= 0 || i === s.length - 1) return null;
  return { ccode: s.slice(0, i), tcode: s.slice(i + 1) };
}

/** O Drive (Tour, Challenge e Circuito Portugal Golf) é a série «Drive» da /FPG
 *  desde 10/12/2026 — era a página /drive, que agora redirecciona para aqui. */
export const DRIVE_ROUTE = "/FPG/drive";

/** URL canónica para deep-link de torneio: da /FPG (`"FPG"`) ou da série Drive
 *  dela (`"drive"` → /FPG/drive/torneio/…). Retorna string vazia se faltar ccode ou tcode. */
export function tournamentUrl(base: "FPG" | "drive", ccode: string | null | undefined, tcode: string | null | undefined): string {
  const key = tournamentKey(ccode, tcode);
  if (!key) return "";
  return `${base === "drive" ? DRIVE_ROUTE : "/FPG"}/torneio/${key}`;
}

/** Link de um torneio da FPG pelo `{ccode}-{tcode}` e pelo NOME: as provas do Drive
 *  e do Circuito Portugal Golf (ex-AQUAPOR) abrem na série Drive, as outras na /FPG
 *  (`ehProvaDoDrive`, a regra única dos nomes). */
export function linkDoTorneioFpg(tkey: string, nome?: string | null): string {
  return `${ehProvaDoDrive(nome) ? DRIVE_ROUTE : "/FPG"}/torneio/${tkey}`;
}

/* ═══════ FPG Tournament URLs ═══════ */

const FPG_ACK = "XH256YF45T";

/** Limpa ccode/tcode para URLs FPG */
function fpgClean(ccode: string, tcode: string): [string, string] {
  return [
    String(ccode || "").padStart(3, "0"),
    String(tcode || "").replace(/_R\d+$|_Total$/, ""),
  ];
}

/** URL do draw (emparelhamentos) no scoring.fpg.pt */
export function fpgDrawUrl(ccode: string, tcode: string, round = 1): string {
  const [cc, tc] = fpgClean(ccode, tcode);
  return `https://scoring.fpg.pt/lists/linkpage.aspx?page=draw&club=${cc}&tourn=${tc}&round=${round}&ack=${FPG_ACK}`;
}

/** URL da classificação no scoring.fpg.pt */
export function fpgScoringUrl(ccode: string, tcode: string): string {
  const [cc, tc] = fpgClean(ccode, tcode);
  return `https://scoring.fpg.pt/lists/linkpage.aspx?page=classif&club=${cc}&tourn=${tc}&ack=${FPG_ACK}`;
}

/** Ack das inscrições — o dos links que a FPG publica nas páginas de evento. */
const FPG_ACK_INSCRICOES = "XH256YF450";
/** Clubes que recusam o ack universal: o ack do link da FPG (Final Drive Tour, 985). */
const ACK_INSCRICOES_DO_CLUBE: Record<string, string> = { "985": "K4KLCDCAAB" };

/** Link das inscrições que abre SEMPRE, sem sessão (12/12/2026 — o `tournAdmissions.aspx`
 *  directo só abre a quem já tem sessão no scoring, e falhava a quem chegava do site):
 *  - torneios da FPG (clube 000), clubes com ack próprio, ou quando se sabe o ack (o da
 *    página de evento, `fpgEventos`): `linkpage.aspx?page=admissions…&ack=`, o link da FPG;
 *  - torneios de clube: `admissions.asp…&ack=XH256YF450` — o `linkpage` dá «Link address
 *    inválido» para eles (conferido a 12/12 em 004/10588 e 982/10173). */
export function fpgAdmissionsUrl(ccode: string, tcode: string, ack?: string | null): string {
  const [cc, tc] = fpgClean(ccode, tcode);
  const ackLinkpage = ack || ACK_INSCRICOES_DO_CLUBE[cc] || (cc === "000" ? FPG_ACK_INSCRICOES : null);
  return ackLinkpage
    ? `https://scoring.fpg.pt/lists/linkpage.aspx?page=admissions&club=${cc}&tourn=${tc}&ack=${ackLinkpage}`
    : `https://scoring-pt.datagolf.pt/scripts/admissions.asp?club=${cc}&tourn=${tc}&LANG_TXT=PT&ack=${FPG_ACK_INSCRICOES}`;
}
