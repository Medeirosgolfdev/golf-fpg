/**
 * src/utils/dias.ts — contas com dias do calendário em «AAAA-MM-DD» (10/11/2026).
 * Sem horas nem fusos: cada data é lida como dia civil (meio-dia UTC), por isso
 * não escorrega um dia com o relógio de outro país. «Hoje» vem do `todayIso()`.
 */

/** Dia civil de uma data ISO («2026-09-12» ou «2026-09-12T…») em ms UTC; null se não é data. */
function diaUtc(iso: string | null | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ""));
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3], 12);
  return Number.isNaN(t) ? null : t;
}

/** «AAAA-MM-DD» a partir de ISO (com ou sem horas) ou DD/MM/AAAA — as datas dos
 *  torneios da FPG. Outra coisa → null. */
export function diaIso(s: string | null | undefined): string | null {
  const v = String(s ?? "").trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(v);
  return dmy ? `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}` : null;
}

/** «AAAA-MM-DD» de um objecto `Date`, no dia CIVIL local (o do relógio de quem vê) —
 *  nunca `toISOString()`, que é o dia em UTC. Era escrito à mão em quatro sítios
 *  (calendário escolar, épocas do Drive, idades na classificação, datas do Kids 2). */
export function isoDeData(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** A data de uma fonte em «AAAA-MM-DD», para as idades à data da prova (Draw, Resumo):
 *  ISO fica; «D/M/AAAA» (ou com «-»/«.») é dia e mês à portuguesa, a não ser que o 2.º
 *  número passe de 12 — aí é à americana (a USKids dá «12/21/2026»); outro texto que o
 *  `Date` leia passa a ISO; ilegível ou vazia → null. */
export function isoDaFonte(s: string | null | undefined): string | null {
  if (!s) return null;
  const t = s.trim();
  const dois = (n: number) => String(n).padStart(2, "0");
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
  if (iso) return `${iso[1]}-${dois(+iso[2])}-${dois(+iso[3])}`;
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/.exec(t);
  if (dmy) {
    const [dia, mes] = +dmy[2] > 12 ? [+dmy[2], +dmy[1]] : [+dmy[1], +dmy[2]];
    return mes >= 1 && mes <= 12 && dia >= 1 && dia <= 31 ? `${dmy[3]}-${dois(mes)}-${dois(dia)}` : null;
  }
  const d = new Date(t);
  return isNaN(+d) ? null : isoDeData(d);
}

/** `iso` + n dias(«2026-12-30» + 3 → «2027-01-02»). Data ilegível → devolve-a como veio. */
export function addDaysIso(iso: string, n: number): string {
  const t = diaUtc(iso);
  return t == null ? iso : new Date(t + n * 86_400_000).toISOString().slice(0, 10);
}

/** `iso` + n meses («2026-11-12» − 18 → «2025-05-12»), em dias do calendário — sem o
 *  desvio de um dia que `setMonth` + `toISOString` dava na hora de Verão. Dia que não
 *  existe no mês de chegada (31 → Fevereiro) fica no último dia desse mês. */
export function addMonthsIso(iso: string, n: number): string {
  const t = diaUtc(iso);
  if (t == null) return iso;
  const d = new Date(t);
  const dia = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const ultimo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dia, ultimo));
  return d.toISOString().slice(0, 10);
}

/** Último dia do mês SEGUINTE ao de `iso` («2026-12-20» → «2027-01-31»; «2027-01-31» →
 *  «2027-02-28»). Data ilegível → devolve-a como veio. */
export function fimDoMesSeguinte(iso: string): string {
  const t = diaUtc(iso);
  if (t == null) return iso;
  const d = new Date(t);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 2, 0)).toISOString().slice(0, 10);
}

/** Dias do calendário de `de` até `ate` (negativo se `ate` é antes); null se
 *  alguma das duas não é uma data ISO. */
export function diasEntre(de: string | null | undefined, ate: string | null | undefined): number | null {
  const a = diaUtc(de), b = diaUtc(ate);
  return a == null || b == null ? null : Math.round((b - a) / 86_400_000);
}
