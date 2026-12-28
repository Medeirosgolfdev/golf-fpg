/**
 * src/data/featuredTournaments.ts
 * ═══════════════════════════════════════════════════════════════════════
 * TEMPLATE de "torneios em destaque" — torneios FUTUROS (ou em curso) que
 * queremos na sidebar da FPGPage ANTES de existirem resultados em
 * pull-torneios*.json / jovens_YYYY.json.
 *
 * A FPGPage injecta cada entrada como torneio sintético (players: []) desde
 * que exista dados scraped em public/data/fpg-admissions-draws.json — as
 * tabs "Inscrições" e "Draw R{n}" aparecem automaticamente via
 * TournamentDetail (é o mesmo mecanismo criado para o Campeonato Nacional
 * de Jovens 2026, agora generalizado).
 *
 * ── Como adicionar um torneio futuro (checklist) ──────────────────────
 *  1. Acrescentar entrada(s) aqui: `{ ccode, tcode }` chega — nome, data e
 *     campo vêm do scrape. Overrides opcionais quando o nome FPG é feio ou
 *     se quer escalão/links fixos (ver o Nacional 2026 abaixo).
 *     ⚠ Torneios do circuito Drive/Aquapor: normalmente NÃO precisam de
 *     entrada aqui — são AUTO-DESCOBERTOS (o scraper apanha-os na
 *     TournamentsLST via INCLUDE_RX drive/aquapor e a DrivePage injecta-os
 *     por nome). Só adicionar com `series: "tour"|"challenge"|"aquapor"`
 *     (+ `region`) quando é preciso override de nome/região/links.
 *  2. Acrescentar o(s) tcode(s) a scripts/fpg-admissions-scope.json com
 *     `"date": null` (⚠ null salta a validação _suspect de tcode
 *     reutilizado — obrigatório quando a data ainda não é conhecida) e
 *     `_src: "manual-jovens"`.
 *  3. Scrape inicial no PC:
 *       node scripts/scrape-fpg-admissions-draws-node.js --tcodes {ccode}:{tcode},...
 *     (o cron de fim-de-semana mantém-nos actualizados a partir daí; quando
 *     a data real for conhecida, preencher `date` no scope para o filtro
 *     --since do cron os apanhar com precisão.)
 *  4. Nada mais — a UI é 100% data-driven. Ao abrir o detalhe, a tab
 *     Inscrições faz ainda uma verificação LIVE na FPG (via /api/inscricoes)
 *     e assinala "+N novos / −N saíram" face ao último scrape (ver `live`).
 * ═══════════════════════════════════════════════════════════════════════
 */
import { NACIONAL_2026_META, type FpgTournamentData, type FpgDraw, type FpgAdmissionPlayer } from "./nacional2026Loader";
import { normName } from "../utils/normName";
import { somaDe } from "../utils/mathUtils";

export interface FeaturedTournament {
  ccode: string;
  tcode: string;
  /** Onde o torneio vive: "jovens" (default — secção Jovens da FPGPage),
   *  "clube" (prova de clube para todos — lista principal da FPGPage: «Todos»
   *  e o separador do clube, ex. Santo da Serra; 26/10/2026) ou uma série
   *  Drive ("tour" | "challenge" | "aquapor" — sidebar da DrivePage).
   *  Determina QUAL página injecta o sintético. */
  series?: "jovens" | "clube" | "tour" | "challenge" | "aquapor";
  /** Override do nome (default: nome scraped da página de admissions FPG). */
  name?: string;
  /** Override do escalão (default: inferido do nome — "Sub N"/"Escalão X"). */
  escalao?: string | null;
  /** Override da data YYYY-MM-DD (default: data scraped). */
  date?: string;
  /** Override do campo (default: campo scraped, se existir). */
  campo?: string | null;
  /** Override do nº de rondas (default: nº de draws capturados, senão 1). */
  rounds?: number;
  /** "nacional" para Campeonatos Nacionais; null para o resto. */
  region?: string | null;
  /** Links extra mostrados no cabeçalho do detalhe (página oficial, termos PDF…). */
  extraLinks?: { label: string; url: string; icon?: string }[];
  /** Verificação LIVE das inscrições ao abrir o detalhe (default true).
   *  Enquanto o torneio não tiver rondas jogadas, o TournamentDetail chama
   *  /api/inscricoes?ccode=X&tcode=Y e mostra "+N novos / −N saíram" face ao
   *  último scrape. Pôr `live: false` para desligar (ex.: evento terminado). */
  live?: boolean;
  /** tcode PROVISÓRIO (a FPG ainda não abriu o torneio no scoring): esconde o
   *  tcode e os links Inscrições/Draw da Federação, que dariam páginas vazias. */
  semLinksFpg?: boolean;
  /** tcode REAL que a FPG entretanto abriu no scoring para uma prova que ainda
   *  vive aqui com tcode provisório (os inscritos completos são os das listas
   *  em PDF; a FPG só inscreve no scoring quem tem federado português). A carta
   *  e o detalhe mostram este código e os links da Federação apontam para ele; a
   *  entrada só-inscrições que o scraper cria para o tcode real NÃO entra na
   *  lista enquanto não tiver draws (seria a mesma prova duas vezes, uma delas
   *  só com os portugueses) — ver `mergeJovensWithAdmissions`. */
  tcodeReal?: string;
  /** Etiqueta do estado «reserva» na tab Inscrições (default «pendente»). */
  reservaLabel?: string;
  /** Coluna «HCP actual» (FPG) na tab Inscrições — listas lidas de PDF. */
  hcpActual?: boolean;
  /** Nome da tab quando o evento tem várias entradas do mesmo escalão
   *  (ex.: «Rapazes»/«Raparigas»); também dá o sexo da divisão. */
  tabLabel?: string;
  /** Circuito de fora da FPG a que a prova pertence (Global Junior Golf, Portugal Junior
   *  Tour) — o filtro «Circuito» da barra da /FPG (`circuitoDaProva`, 09/12/2026). */
  circuito?: "GJG" | "PJT";
}

/** Links arquivados do antigo painel "📋 Inscrições 2026" (desactivado
 *  2026-04-27 por encerramento das inscrições). Mantidos no detalhe do
 *  torneio para consulta. */
const NACIONAL_2026_LINKS: FeaturedTournament["extraLinks"] = [
  {
    label: "página oficial FPG",
    url: "https://competicoes.fpg.pt/evento/campeonato-nacional-de-jovens-sub10-12-14-16-18-pga-aroeira/",
    icon: "🏆",
  },
  {
    label: "Termos PDF",
    url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/Campeonato_Nacional_de_Jovens_Sub18-a-Sub-10.pdf",
    icon: "📋",
  },
];

// ── Helpers partilhados pelas injecções sintéticas (FPGPage + DrivePage) ──

/** Infere o escalão do nome FPG: "(Escalão A)" → "Escalão A"; "Sub 12"/"U12" → "Sub 12". */
export const inferEscalao = (name: string): string | null => {
  const esc = name.match(/\bescal[aã]o\s+([A-Za-z0-9]+)\b/i);
  if (esc) return `Escalão ${esc[1].toUpperCase()}`;
  const sub = name.match(/\bsub[\s\-_]?(\d{1,2})\b/i) || name.match(/\bu(\d{1,2})\b/i);
  return sub ? `Sub ${sub[1]}` : null;
};

/** Remove o sufixo "(Escalão X)" do nome base — o escalão vai para `escalao`.
 *  Necessário para que torneios do mesmo evento com sufixos diferentes sejam
 *  agrupados numa única entrada de sidebar com múltiplos tabs. */
export const stripEscalaoSuffix = (name: string): string =>
  name.replace(/\s*\(\s*escal[aã]o\s+\w+\s*\)/gi, "").replace(/\s+/g, " ").trim();

/** Constrói o torneio SINTÉTICO (players: []) a partir da entrada da config +
 *  dados scraped (fpg-admissions-draws.json). Campos comuns às duas páginas;
 *  cada página acrescenta os seus (`_jovensYear` na FPGPage, etc.) e faz o
 *  cast para o seu tipo Tournament. */
/** Palavras de um nome para casar o draw com a lista (sem «jr», que a FPG às vezes acrescenta). */
const palavrasDoNome = (n: string) => new Set(normName(n.replace(/[()]/g, " ")).split(" ").filter(w => w && w !== "jr"));

/** O jogador do draw está na lista? Pelo federado quando os dois o têm; senão pelo nome:
 *  as palavras de um contidas nas do outro, pelo menos duas («Raul Pazos (jr)» = «Raul Pazos»,
 *  «Althys Ferbus-Boisdet» = «Althys Ferbus Boisdet»). */
export function naLista(p: { nome: string; fed?: string | null }, lista: FpgAdmissionPlayer[]): boolean {
  const a = palavrasDoNome(p.nome);
  return lista.some(l => eOMesmo(a, p, l));
}

/** A regra do `naLista` para um inscrito: `a` são as palavras do nome do jogador. */
function eOMesmo(a: Set<string>, p: { fed?: string | null }, l: FpgAdmissionPlayer): boolean {
  if (p.fed && l.fed) return String(p.fed) === String(l.fed);
  const b = palavrasDoNome(l.nome);
  const [menor, maior] = a.size <= b.size ? [a, b] : [b, a];
  return menor.size >= 2 && [...menor].every(w => maior.has(w));
}

/** O inscrito da lista que é este jogador (a regra do `naLista`) — só quando há UM. */
export function inscritoDaLista(p: { nome: string; fed?: string | null }, lista: FpgAdmissionPlayer[]): FpgAdmissionPlayer | null {
  const a = palavrasDoNome(p.nome);
  const c = lista.filter(l => eOMesmo(a, p, l));
  return c.length === 1 ? c[0] : null;
}

type JogadorDoDraw = NonNullable<FpgDraw["groups"]>[number]["players"][number];

/** O jogador do draw com o que a lista sabe dele (03/12/2026, Castro Marim U14). O draw da FPG
 *  só traz nome e país, e escreve alguns nomes de outra forma («Arthur Rolland Rolland», «Nuno
 *  Palmares Jr.», «Sabrina Ribeiro Crisóstomo»): sem o nome da lista o DrawTab não achava o
 *  HCP, o federado nem a ficha — a Mariana: «no mínimo deveria ter o HCP dele que faz parte da
 *  info de inscrito». Fica o nome da lista (o mesmo das Inscrições), o federado, o país
 *  (bandeira) e a marca de português (`marcarPortuguesesDeFora`); o nome da FPG fica em
 *  `nomeFpg`, para casar os resultados do tcode real. */
function comDadosDaLista(p: JogadorDoDraw, lista: FpgAdmissionPlayer[]): JogadorDoDraw {
  const l = inscritoDaLista(p, lista);
  if (!l) return p;
  return {
    ...p,
    nome: l.nome,
    ...(l.nome !== p.nome ? { nomeFpg: p.nome } : {}),
    fed: p.fed || l.fed || null,
    ...(l.country ? { country: l.country } : {}),
    ...(l.isPortuguese ? { isPortuguese: true } : {}),
    ...(l.juniorId ? { juniorId: l.juniorId } : {}),
  };
}

/** Draws do tcode REAL (`tcodeReal`) só com quem está na lista desta entrada provisória
 *  (03/12/2026, Castro Marim U14: a FPG pôs rapazes e raparigas num só draw, 000/10946, e
 *  a Mariana quer-nos separados — «consegues separar rapazes de raparigas?»). Os grupos
 *  que ficam sem ninguém saem. Cada volta nova que a FPG publicar separa-se igual. Cada
 *  jogador leva o nome, o federado e o país da lista (`comDadosDaLista`). */
export function drawsDaLista(draws: Record<string, FpgDraw>, lista: FpgAdmissionPlayer[]): Record<string, FpgDraw> {
  const out: Record<string, FpgDraw> = {};
  for (const [r, d] of Object.entries(draws)) {
    const groups = (d.groups ?? [])
      .map(g => ({ ...g, players: g.players.filter(p => naLista(p, lista)).map(p => comDadosDaLista(p, lista)) }))
      .filter(g => g.players.length > 0);
    if (!groups.length) continue;
    out[r] = { ...d, groups, totalJogadores: somaDe(groups, g => g.players.length) };
  }
  return out;
}

export function buildFeaturedSynthetic(ft: FeaturedTournament, ad: FpgTournamentData): Record<string, unknown> {
  const playerCount = ad.admissions?.totalInscritos ?? (ad.admissions?.players?.length ?? 0);
  // Data: override da config → data do torneio scraped → data do 1º draw
  // (torneios remarcados/manuais podem ter date null no nível do torneio).
  const drawDates = Object.values(ad.draws || {}).map(d => d?.date).filter(Boolean).sort() as string[];
  const date = ft.date || ad.date || drawDates[0] || "";
  const drawRounds = Object.keys(ad.draws || {}).length;
  return {
    name: ft.name || stripEscalaoSuffix(ad.name || "") || `Torneio ${ft.tcode}`,
    ccode: ft.ccode,
    tcode: ft.tcode,
    date,
    campo: ft.campo ?? ad.campo ?? null,
    clube: ft.ccode,
    circuit: "tour",
    series: ft.series ?? "jovens",
    region: ft.region ?? null,
    // Honrar `escalao: null` EXPLÍCITO (torneio multi-escalão, sem tab única) —
    // só inferir quando a config OMITE o campo. Com `??`, o null colapsava para o
    // inferido: o Miramar U25 ("...U25") saía "Sub 25" e a tab "Edições anteriores"
    // deixava de casar com a edição anterior (10564), que não tem escalão ("—").
    escalao: ft.escalao !== undefined ? ft.escalao : inferEscalao(ad.name || ""),
    num: 1,
    rounds: ft.rounds ?? (drawRounds || (ad.admissions as any)?.rounds || 1),
    playerCount,
    players: [],
    _sourceFile: "fpg-admissions-draws.json",
    _admissions: ad.admissions,
    _draws: ad.draws,
    extraLinks: ft.extraLinks,
    ...(ft.tabLabel ? { _tabLabel: ft.tabLabel } : {}),
    ...(ft.tcodeReal ? { _tcodeFpg: ft.tcodeReal } : {}),
    // tcode provisório sem real: o 🔗 da carta abre a página da prova (o 1.º link
    // extra), não a classificação da FPG de um tcode que lá não existe.
    ...(ft.semLinksFpg && !ft.tcodeReal && ft.extraLinks?.length ? { _linkProva: ft.extraLinks[0].url } : {}),
  };
}

/** Sites oficiais dos campos das provas do Portugal Junior Tour (os da página de cada
 *  prova no PJT). O do Morgado no PJT (`naumorgado.com`) não existe — o domínio não
 *  resolve (02/12/2026); fica a página do campo no site do grupo NAU. */
const CAMPO_NAU_MORGADO = { nome: "NAU Morgado", url: "https://www.nauhotels.com/golfe/morgado-golf-course" };
const CAMPO_NAU_ALAMOS = { nome: "NAU Álamos", url: "https://www.nauhotels.com/golfe/alamos-golf" };
const CAMPO_DOM_PEDRO = { nome: "Dom Pedro Golf, Vilamoura", url: "https://www.dompedrogolf.com/" };
const CAMPO_PALMARES = { nome: "Palmares Ocean Living & Golf", url: "https://www.palmaresliving.com/" };

export const FEATURED_TOURNAMENTS: FeaturedTournament[] = [
  // ── Campeonato Nacional de Jovens 2026 — PGA Aroeira II (Maio 2026) ──
  // Meta partilhada com o loader (NACIONAL_2026_META) para não duplicar.
  ...Object.entries(NACIONAL_2026_META).map(([tcode, m]): FeaturedTournament => ({
    ccode: "000",
    tcode,
    name: m.name,
    escalao: m.escalao,
    date: "2026-05-01",
    campo: "PGA Aroeira II",
    rounds: 3,
    region: "nacional",
    extraLinks: NACIONAL_2026_LINKS,
    live: false,  // evento já disputado (Maio 2026) — inscrições encerradas
  })),

  // ── Amendoeira Clube de Golfe — World Kids Golfe, 5 escalões (2026) ──
  // Nome/data/campo vêm do scrape (fpg-admissions-draws.json).
  // tournAdmissions: ccode=179, tcodes 10603-10607.
  { ccode: "179", tcode: "10603" },
  { ccode: "179", tcode: "10604" },
  { ccode: "179", tcode: "10605" },
  { ccode: "179", tcode: "10606" },
  { ccode: "179", tcode: "10607" },

  // ── VIII Miramar Internacional Open U25 — 19-21 Ago 2026 (CGM, ccode 003) ──
  // Inscritos scraped MANUALMENTE das páginas do clube (cgm.pt), NÃO da FPG.
  // São DUAS competições distintas com páginas de inscrição separadas:
  //   • U25 (Sub12→Sub25) — 54 buracos (18/dia) — tcode REAL 10652
  //   • Sub-10           — 27 buracos ( 9/dia) — tcode REAL 10653
  // O Sub-10 é separado de propósito (jogam só 9 buracos/dia), por isso NÃO
  // entra na lista do U25.
  //
  // 2026-08-19: os tcodes reais apareceram nas Classifications da FPG —
  //   scoring.datagolf.pt/pt/Classifications.aspx?ccode=003&tcode=10652 (U25)
  //   scoring.datagolf.pt/pt/Classifications.aspx?ccode=003&tcode=10653 (Sub-10)
  // Substituídos aqui, no teeRegulation.ts e no fpg-admissions-draws.json.
  // Resultados nos pull-torneios (pull-torneios006.json). Edições anteriores
  // foram 10564 (U25) + 10565 (Sub10).
  {
    ccode: "003",
    tcode: "10652",
    name: "VIII Miramar Internacional Open U25",
    escalao: null,          // multi-escalão (Sub12→Sub25) — sem tab única
    date: "2026-08-19",     // 19-21 Ago 2026, 54 buracos (18/dia)
    campo: "Miramar",
    rounds: 3,
    extraLinks: [
      { label: "página do torneio (CGM)", url: "https://www.cgm.pt/pt/miramar-internacional-junior-open-u25/", icon: "🏌️" },
      { label: "Termos de Competição PDF", url: "https://www.cgm.pt/client/files/0000000001/regulamento-mjo-2026_1461.pdf", icon: "📋" },
    ],
    live: false,            // sem tcode FPG real — /api/inscricoes daria lixo
  },
  {
    ccode: "003",
    tcode: "10653",
    name: "VIII Miramar Internacional Open U25 — Sub 10",
    escalao: "Sub 10",
    date: "2026-08-19",     // 19-21 Ago 2026, 27 buracos (9/dia)
    campo: "Miramar",
    rounds: 3,
    extraLinks: [
      { label: "página do torneio (CGM)", url: "https://www.cgm.pt/pt/miramar-internacional-open-u25-sub-10/", icon: "🏌️" },
      { label: "Termos de Competição PDF", url: "https://www.cgm.pt/client/files/0000000001/regulamento-mjo-2026_1461.pdf", icon: "📋" },
    ],
    live: false,            // /api/inscricoes: a prova já decorre, resultados vêm do scrape
  },

  // ── Taça Presidente CGSS 2026 — 31/10/2026 (CGSS, ccode 007) ──
  // OM NOS Nível A, Desertas–Serras, Stableford Net 100 %. Inscrições até
  // 29/10 12:00. ⚠ O tcode 11084 também existe no clube 107 (Par 3 de Julho).
  // Resultados: scoring.datagolf.pt/pt/Classifications.aspx?ccode=007&tcode=11084
  {
    ccode: "007",
    tcode: "11084",
    series: "clube",
    name: "Taça Presidente CGSS 2026",
    escalao: null,
    date: "2026-10-31",
    campo: "Santo da Serra - Desertas-Serras",
  },

  // ── 2nd Castro Marim Portuguese International U14 — 4-6/12/2026 (Quinta do Vale) ──
  // Treino a 3/12; as 3 voltas são a 4, 5 e 6/12 (Termos da Competição).
  // As inscrições são pelo formulário do fpg.pt e os inscritos completos são os
  // das Entry Lists em PDF de 26/11/2026 (rapazes) e 24/11/2026 (raparigas) («Final Entry List – Pending Handicap
  // Verification»), curados à mão (`_manual` em fpg-admissions-draws.json) nos
  // tcodes PROVISÓRIOS 90872 (rapazes) e 90873 (raparigas).
  // A FPG abriu entretanto o torneio no scoring com o tcode REAL 000/10946
  // (rapazes e raparigas juntos, como a 1.ª edição, 000/10872), mas só lá
  // inscreve quem tem federado português (13 a 12/11/2026) — por isso é o
  // `tcodeReal` das duas entradas e não uma entrada à parte.
  // Draws (03/12/2026): a FPG pôs-os no 10946, rapazes e raparigas juntos; a Mariana
  // quer-nos separados, por isso as duas entradas ficam e cada uma recebe do 10946 só
  // quem está na sua lista (`drawsDaLista`, no fpgPageLoader) — o 10946 não entra
  // como carta. Os RESULTADOS do 10946 separam-se da mesma maneira, pelo sexo de cada
  // jogador (`separarPeloTcodeReal` em pages/fpg/fpgPastEditions.tsx, 03/12/2026)
  // (a regra de tees é `CASTRO_MARIM_U14_TEE_RULE` em utils/teeRegulation.ts).
  {
    ccode: "000",
    tcode: "90872",
    // Nomes diferentes de propósito: nome + data + campo iguais fundem-se
    // (dedupDisplayTournaments); o «- Rapazes» sai do nome da carta.
    name: "2nd Castro Marim Portuguese Int. U14 Championship - Rapazes",
    tabLabel: "Rapazes",
    escalao: "Sub 14",
    date: "2026-12-04",
    campo: "Quinta do Vale",
    rounds: 3,
    tcodeReal: "10946",
    // Os links da página da prova na FPG e as Entry Lists mais recentes (26/11 e 24/11,
    // as dos inscritos do site desde 02/12/2026).
    extraLinks: [
      { label: "página oficial FPG", url: "https://competicoes.fpg.pt/evento/2nd-portuguese-international-u14-championship/", icon: "🏆" },
      { label: "Termos PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/2nd-Castro-Marim-Term-Of-Competition.pdf", icon: "📋" },
      { label: "Entry List Boys 26/11 PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/Entry-List_Boys-26_11.pdf", icon: "📝" },
      { label: "Entry List Girls 24/11 PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/Entry-List_Girls-24_11.pdf", icon: "📝" },
      { label: "inscrições (formulário)", url: "https://forms.gle/ewfwb2gxWb26HdjQ8", icon: "🛒" },
    ],
    live: false,
    semLinksFpg: true,
    reservaLabel: "lista de espera",
    hcpActual: true,
  },
  {
    ccode: "000",
    tcode: "90873",
    name: "2nd Castro Marim Portuguese Int. U14 Championship - Raparigas",
    tabLabel: "Raparigas",
    escalao: "Sub 14",
    date: "2026-12-04",
    campo: "Quinta do Vale",
    rounds: 3,
    tcodeReal: "10946",
    extraLinks: [
      { label: "página oficial FPG", url: "https://competicoes.fpg.pt/evento/2nd-portuguese-international-u14-championship/", icon: "🏆" },
      { label: "Termos PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/2nd-Castro-Marim-Term-Of-Competition.pdf", icon: "📋" },
      { label: "Entry List Girls 24/11 PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/Entry-List_Girls-24_11.pdf", icon: "📝" },
      { label: "Entry List Boys 26/11 PDF", url: "https://competicoes.fpg.pt/wp-content/uploads/2025/09/Entry-List_Boys-26_11.pdf", icon: "📝" },
      { label: "inscrições (formulário)", url: "https://forms.gle/ewfwb2gxWb26HdjQ8", icon: "🛒" },
    ],
    live: false,
    semLinksFpg: true,
    reservaLabel: "lista de espera",
    hcpActual: true,
  },

  // ── Quinta do Lago Junior Open 2026 (9.ª edição) — 27-29/12/2026, Laranjal ──
  // Prova do clube (ccode 962), 54 buracos (18 por dia), quatro categorias:
  // U21 (2005-09), U16 (2010-11), U14 (2012-13) e U12 (2014-15). Inscrições na
  // loja do clube até 18/12 ou 85 jogadores.
  // Os inscritos são os da Entry List em PDF do clube (12/11/2026: 47; relida a 16/11: 47, às 15:38: 55; a 18/11: 60; a 23/11: 60; a 25/11: 65; a 27/11: 79; a 07/12: 86), curados à
  // mão (`_manual` em fpg-admissions-draws.json) em tcodes PROVISÓRIOS — «909» +
  // escalão: 90912, 90914, 90916, 90921. A FPG abriu-a no scoring a 24-26/12/2026
  // (`tcodeReal`): 10086 = U21 e U16 juntos, 10087 = U14, 10088 = U12. O draw e os
  // resultados vêm desses códigos e o 10086 separa-se pela lista de cada escalão
  // (`drawsDaLista`, `separarPeloTcodeReal`) — por isso os provisórios ficam.
  ...(["U12", "U14", "U16", "U21"] as const).map((cat): FeaturedTournament => ({
    ccode: "962",
    tcode: `909${cat.slice(1)}`,
    name: `Quinta do Lago Junior Open 2026 - ${cat}`,
    escalao: `Sub ${cat.slice(1)}`,
    date: "2026-12-27",
    campo: "Quinta do Lago Laranjal",
    rounds: 3,
    tcodeReal: { U12: "10088", U14: "10087", U16: "10086", U21: "10086" }[cat],
    extraLinks: [
      { label: "página do torneio (Quinta do Lago)", url: "https://www.quintadolago.com/en/events/quinta-do-lago-junior-open/", icon: "🏌️" },
      { label: "Termos PDF", url: "https://cdn.shopify.com/s/files/1/0562/8926/3793/files/The_Junior_Open_2026_-_Terms_of_Competition_EN.pdf?v=1790331679", icon: "📋" },
      { label: "Entry List PDF", url: "https://drive.google.com/file/d/13xvrfV4W4sFx9hVoAFXCKtxDByvVIcbf/view", icon: "📝" },
      { label: "inscrições (loja do clube)", url: "https://shop.quintadolago.com/products/quinta-do-lago-junior-open-2026", icon: "🛒" },
      { label: "site do campo (Laranjal)", url: "https://www.quintadolago.com/en/golf/golf-courses-laranjal/", icon: "⛳" },
      { label: "página do torneio em português", url: "https://www.quintadolago.com/pt/events/quinta-do-lago-junior-open/", icon: "🏌️" },
    ],
    live: false,
    semLinksFpg: true,
    hcpActual: true,
  })),

  // ── Morgado International Junior Classic 2026 — 4-6/12/2026, NAU Morgado ──
  // Prova do Portugal Junior Tour (Series 1 — December; WAGR; 3 voltas), não da FPG.
  // Os inscritos são os da Entry List em PDF do PJT de 02/12/2026 (36 + 10 lugares
  // reservados sem nome), curados à mão (`_manual` em fpg-admissions-draws.json) nos
  // tcodes PROVISÓRIOS 96601 (rapazes) e 96602 (raparigas) do clube 966 (NAU Morgado).
  // Sem categorias por idade nem regra de tees (os Termos não foram lidos).
  // Se a FPG a abrir no scoring: trocar os tcodes aqui e no JSON (ou `tcodeReal`).
  // Horários de saída e resultados ao vivo no GolfBox (competição 5897611 do cliente
  // 2766 «Portugal Junior Tour»: U23 Boys/Girls e U14 Boys/Girls, 3 voltas) — os links
  // «Tee Times» e «Livescoring» da página do PJT; o 🔗 da carta abre os resultados.
  ...([["96601", "Rapazes"], ["96602", "Raparigas"]] as const).map(([tcode, sexo]): FeaturedTournament => ({
    ccode: "966",
    tcode,
    // Nomes diferentes de propósito (nome + data + campo iguais fundem-se); o
    // «- Rapazes» sai do nome da carta.
    name: `Morgado International Junior Classic 2026 - ${sexo}`,
    tabLabel: sexo,
    // As duas categorias do GolfBox (U14 e U23), como os combinados da FPG («Sub 14-24»): o
    // tecto de idade da prova é 23 — ninguém mais velho entra pelo nome (03/12/2026: o «Miguel
    // Ferreira» do U14 herdava o 25496, de 1999; ela: «para uma prova que é sub 23 ou sub 14
    // teres deixado passar um absoluto é ridículo»).
    escalao: "Sub 14-23",
    date: "2026-12-04",
    campo: "Morgado Golf",
    rounds: 3,
    extraLinks: [
      { label: "resultados ao vivo (GolfBox)", url: "https://www.golfbox.dk/livescoring/tour/#/competition/5897611/leaderboard", icon: "📊" },
      { label: "horários de saída (GolfBox)", url: "https://www.golfbox.dk/livescoring/tour/#/competition/5897611", icon: "⏱️" },
      // A página do PJT do Morgado não liga aos pacotes (os do site começam na Series 2).
      ...linksPjt("international-morgado-junior-classic", "morgado-international-junior-classic", CAMPO_NAU_MORGADO, false),
    ],
    circuito: "PJT",
    live: false,
    semLinksFpg: true,
    hcpActual: true,
  })),

  // ── Portugal Junior Tour 2026/27 — Series 2 a 5 (Janeiro e Fevereiro de 2027) ──
  // O mesmo modelo do Morgado: provas do PJT (WAGR; 3 voltas sem cut), não da FPG, com
  // os inscritos das Entry Lists do PJT (PDF de 02/12/2026; desde 09/12/2026 lidas na
  // página de cada prova, os mesmos dados) curados à mão (`_manual`
  // em fpg-admissions-draws.json) em tcodes PROVISÓRIOS do clube 966 — o código que a
  // FPG dá às provas PTTOUR (Morgado, Palmares, Vilamoura Pinhal, Millennium). Ímpar =
  // rapazes, par = raparigas; só há separador para o sexo que tem inscritos (96612,
  // 96616, 96618 e 96620 ficam para as raparigas; o Palmares e o Morgado II ainda não
  // têm ninguém com nome, só lugares reservados — uma carta sem sexo; a 19/12/2026 o Palmares passou a «Rapazes» + «Raparigas», 96610 com a Ance Ermansone, e o Morgado II a «Rapazes»). O 96608
  // (Vilamoura, raparigas) entrou a 11/12/2026 com a Elena Leblond; o Palmares III
  // passou a «Rapazes» no mesmo dia (Jonas Müller).
  // Série 4/5 (Fev.) entrou a 09/12/2026; o Óbidos (Mar.) ainda não tem Entry List.
  // Palmares: o PJT não diz que percurso (Alvor/Lagos/Praia) — o campo fica com o nome
  // do PJT e não liga a nenhum da lista. Sem regra de tees (os Termos não dizem as marcas).
  // `slug` = endereço da prova no site do PJT; `fpg` = o da página no calendário da FPG.
  ...([
    ["96603", "Rapazes", "Millennium International Junior Classic 2027", "2027-01-04", "Vilamoura - Millennium", "international-millennium-junior-classic", "millennium-international-junior-classic", CAMPO_DOM_PEDRO],
    ["96604", "Raparigas", "Millennium International Junior Classic 2027", "2027-01-04", "Vilamoura - Millennium", "international-millennium-junior-classic", "millennium-international-junior-classic", CAMPO_DOM_PEDRO],
    ["96605", "Rapazes", "Laguna International Junior Classic 2027", "2027-01-09", "Vilamoura - Laguna", "international-laguna-junior-classic", "laguna-international-junior-classic", CAMPO_DOM_PEDRO],
    ["96606", "Raparigas", "Laguna International Junior Classic 2027", "2027-01-09", "Vilamoura - Laguna", "international-laguna-junior-classic", "laguna-international-junior-classic", CAMPO_DOM_PEDRO],
    ["96607", "Rapazes", "Vilamoura International Junior Championship 2027", "2027-01-14", "Vilamoura - Pinhal", "portuguese-international-u16-championship", "vilamoura-international-junior-championship", CAMPO_DOM_PEDRO],
    ["96608", "Raparigas", "Vilamoura International Junior Championship 2027", "2027-01-14", "Vilamoura - Pinhal", "portuguese-international-u16-championship", "vilamoura-international-junior-championship", CAMPO_DOM_PEDRO],
    ["96609", "Rapazes", "Palmares International Junior Classic 2027", "2027-01-22", "Palmares Ocean Living & Golf", "international-palmares-junior-classic", "palmares-international-junior-classic", CAMPO_PALMARES],
    ["96610", "Raparigas", "Palmares International Junior Classic 2027", "2027-01-22", "Palmares Ocean Living & Golf", "international-palmares-junior-classic", "palmares-international-junior-classic", CAMPO_PALMARES],
    ["96611", "Rapazes", "Lagos International Junior Championship 2027", "2027-01-27", "Palmares Ocean Living & Golf", "international-palmares-junior-classic-ii", "palmares-international-junior-classic-ii", CAMPO_PALMARES],
    ["96613", "Rapazes", "Morgado International Junior Classic II 2027", "2027-02-05", "Morgado Golf", "international-morgado-junior-classic-ii", "morgado-international-junior-classic-ii", CAMPO_NAU_MORGADO],
    ["96615", "Rapazes", "Palmares International Junior Classic II 2027", "2027-02-10", "Palmares Ocean Living & Golf", "international-palmares-junior-classic-iii", "palmares-international-junior-classic-iii", CAMPO_PALMARES],
    // A página da FPG do Morgado III é a «…-classic-ii-2» (a FPG chama-lhe «II»; as datas são as do III).
    ["96617", "Rapazes", "Morgado International Junior Classic III 2027", "2027-02-17", "Morgado Golf", "international-morgado-junior-classic-iii", "morgado-international-junior-classic-ii-2", CAMPO_NAU_MORGADO],
    ["96619", "Rapazes", "Álamos International Junior Classic 2027", "2027-02-22", "Álamos Golf", "international-alamos-junior-classic-ii", "alamos-international-junior-classic", CAMPO_NAU_ALAMOS],
  ] as const).map(([tcode, sexo, nome, date, campo, slug, fpg, site]): FeaturedTournament => ({
    ccode: "966",
    tcode,
    name: sexo ? `${nome} - ${sexo}` : nome,
    ...(sexo ? { tabLabel: sexo } : {}),
    date,
    campo,
    rounds: 3,
    extraLinks: linksPjt(slug, fpg, site, true),
    circuito: "PJT",
    live: false,
    semLinksFpg: true,
    hcpActual: true,
  })),

  // ── Global Junior Golf (GJG Tour) — as provas em Portugal de 2026/27 ──
  // Pedido da Mariana a 09/12/2026 (a partir do Palmares II: «quero que cries entradas
  // iguais a esta para cada torneio em portugal»). O mesmo modelo do PJT: provas da GJG, não
  // da FPG, com os inscritos das Entry Lists da GJG (gjgdb/2021entryList.php?tournamentid=N,
  // uma página HTML por sexo) curados à mão (`_manual` em fpg-admissions-draws.json) em
  // tcodes PROVISÓRIOS «9» + tournamentid da GJG + sexo (1 = rapazes, 2 = raparigas, 0 = carta
  // sem sexo, para a prova que ainda não tem ninguém): 94261 = Algarve Juniors International,
  // rapazes. Só o Algarve Juniors International tem a Entry List ligada na página da prova; as
  // outras existem no mesmo endereço e encontram-se pelo número (426–479, sondado a 09/12).
  // ccode = o que a FPG deu às edições GJG anteriores nesses campos (177 Praia d'El Rey e West
  // Cliffs, 152 Royal Óbidos, 029 Aroeira, 190 Quinta do Vale) ou o clube do campo (189 Montado,
  // 059 Palheiro); a Quinta de Cima não tem clube na FPG (as provas da FPG lá estão no 000).
  // Quando a FPG abrir a prova no scoring (em 2026 abriu as do Praia d'El Rey, Óbidos e
  // Aroeira, só com os federados): `tcodeReal`, como no Castro Marim. Escalão «Sub 14-23», como
  // no Morgado (o tecto de idade é 23). `date` = 1.ª volta (o 1.º dia é o treino). Tees:
  // `GJG_PT_TEE_RULE` em utils/teeRegulation.ts (em todas, rapazes Brancas e raparigas Azuis; prova
  // nova aqui → acrescentá-la também a `GJG_PT_PROVAS`, lá).
  ...gjgEmPortugal([
    {
      tid: 426, sexos: ["Rapazes", "Raparigas"], ccode: "190", date: "2026-12-28", campo: "Quinta do Vale",
      nome: "GJG Algarve Juniors International 2026", slug: "gjg-algarve-juniors-international-2026-portugal",
      site: { nome: "Quinta do Vale", url: "https://www.quintadovalegolf.com/" },
      docs: [
        { label: "horários da 1.ª volta (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/startlist_RD1_GJGAlgarveJuniorsInternational2026.pdf", icon: "🕘" },
        { label: "programa da prova (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/SOE-Algarve-Juniors-International-2026.pdf", icon: "🗓️" },
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Info-Sheet-GJG-Algarve-Juniors-International-2026.pdf", icon: "📋" },
        { label: "tees e informação da prova (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Tournament_Info_GJG_Algarve-Juniors-International_2026.pdf", icon: "📐" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/QDV-GJG-Algarve-Juniors-International-2026.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/scorecard_Quinta-do-Vale.pdf", icon: "⛳" },
        { label: "course rating homens (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Qunita-do-vale-slope-rating-men.pdf", icon: "📏" },
        { label: "course rating senhoras (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Qunita-do-vale-slope-rating-women.pdf", icon: "📏" },
      ],
    },
    {
      tid: 427, sexos: ["Rapazes", "Raparigas"], ccode: "000", date: "2027-01-03", campo: "Quinta de Cima",
      nome: "GJG Algarve Season Opener 2027", slug: "gjg-algarve-season-opener-2027-portugal",
      site: { nome: "Quinta da Ria e Quinta de Cima", url: "https://www.quintadaria.com/" },
      docs: [
        { label: "programa da prova (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/SOE-algarve-seaosn-opener-2027.pdf", icon: "🗓️" },
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Info-sheet-Algarve_Season_Opener_2027.pdf", icon: "📋" },
        { label: "tees e informação da prova (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Tournament_Info_GJG_Algarve_Season_Opener_2027.pdf", icon: "📐" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/QDC-GJG-Algarve-Season-Opener-2027.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Cima-Scorecard.pdf", icon: "⛳" },
        { label: "course rating (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Slope-Rating-QDC.pdf", icon: "📏" },
      ],
    },
    {
      tid: 478, sexos: ["Rapazes"], ccode: "189", date: "2027-02-01", campo: "Montado",
      nome: "GJG Lisboa Junior Games 2027", slug: "gjg-lisboa-junior-games-2027-portugal",
      site: { nome: "Montado", url: "https://www.montadoresort.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Info-Sheet-GJG-Lisboa-Junior-Games-2027.pdf", icon: "📋" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Montado-GJG-Lisboa-Junior-Games-2027.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR_ScoreCard-2026-1.pdf", icon: "⛳" },
        { label: "course rating homens (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR-Slope-Mens-1.pdf", icon: "📏" },
        { label: "course rating senhoras (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR-Slope-Ladies-1.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2025 (Dolce CampoReal)", url: "https://globaljuniorgolflive.com/tournament/gjg-lisboa-junior-games-2025-portugal/", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=304", icon: "🗂️" },
      ],
    },
    {
      tid: 479, sexos: ["Rapazes"], ccode: "189", date: "2027-02-05", campo: "Montado",
      nome: "GJG Blue Carpet Junior Classics 2027", slug: "gjg-blue-carpet-junior-classics-2027-portugal",
      site: { nome: "Montado", url: "https://www.montadoresort.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Info-Sheet-GJG-Blue-Carpet-Junior-Classics-2027.pdf", icon: "📋" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Montado-GJG-Lisboa-Junior-Games-2027.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR_ScoreCard-2026.pdf", icon: "⛳" },
        { label: "course rating homens (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR-Slope-Mens.pdf", icon: "📏" },
        { label: "course rating senhoras (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/MHGR-Slope-Ladies.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2026 (Quinta do Peru)", url: "https://globaljuniorgolflive.com/tournament/gjg-blue-carpet-junior-classics-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=368", icon: "🗂️" },
        { label: "edição de 2025 (Quinta do Peru)", url: "https://globaljuniorgolflive.com/tournament/gjg-blue-carpet-junior-classics-2025-portugal/", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=305", icon: "🗂️" },
      ],
    },
    {
      tid: 436, sexos: ["Rapazes", "Raparigas"], ccode: "177", date: "2027-02-09", campo: "Praia d'El-Rey Golf",
      nome: "GJG Portuguese Juniors International 2027", slug: "gjg-portuguese-juniors-international-2027-portugal",
      site: { nome: "Praia d'El Rey", url: "https://www.praia-del-rey.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/tournament-Info-Sheet-GJG-Portuguese-Junior-Internationals-2027.pdf", icon: "📋" },
        { label: "tees (PDF da comissão)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Committee-GJG-Praia-2024-1.pdf", icon: "📐" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Packages-Golf_GJG-PDR-FEV27-1.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/scorecard-pdr.pdf", icon: "⛳" },
        { label: "course rating rapazes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Course-Rating-Praia-Boys.pdf", icon: "📏" },
        { label: "course rating raparigas (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Course-Rating-Praia-Girls.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2026 (GJG)", url: "https://globaljuniorgolflive.com/tournament/gjg-portuguese-juniors-international-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=356", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=296", icon: "🗂️" },
      ],
    },
    {
      tid: 437, sexos: ["Rapazes", "Raparigas"], ccode: "177", date: "2027-02-13", campo: "West Cliffs",
      nome: "#WeAreGlobalJuniorGolf Open 2027", slug: "weareglobaljuniorgolf-open-2027",
      site: { nome: "West Cliffs", url: "https://www.westcliffs.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/tournament-Info-Sheet-WeAreGlobalJuniorGolf-Open-2027.pdf", icon: "📋" },
        { label: "hotel e pacotes (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Packages-Golf_GJG-PDR-FEV27-1.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Scorecard-West-Cliffs-2024.pdf", icon: "⛳" },
        { label: "course rating (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Course-Rating-Westcliffs.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2026 (GJG)", url: "https://globaljuniorgolflive.com/tournament/weareglobaljuniorgolf-open-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=355", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=295", icon: "🗂️" },
      ],
    },
    {
      tid: 438, sexos: ["Rapazes", "Raparigas"], ccode: "152", date: "2027-02-17", campo: "Royal Óbidos",
      nome: "GJG OoM Junior Open 2027", slug: "gjg-oom-junior-open-2027-portugal",
      site: { nome: "Royal Óbidos", url: "https://www.royalobidos.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/tournament-info-sheet-2027-Oom-Junior.pdf", icon: "📋" },
        { label: "hotel e alojamento (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Accomodations-RO-2027.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Royal-Obidos-Scorecard-1.pdf", icon: "⛳" },
      ],
      anteriores: [
        { label: "edição de 2026 (GJG)", url: "https://globaljuniorgolflive.com/tournament/gjg-oom-junior-open-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=361", icon: "🗂️" },
      ],
    },
    {
      tid: 457, sexos: ["Rapazes", "Raparigas"], ccode: "059", date: "2027-02-26", campo: "Palheiro Golf",
      nome: "GJG Madeira Juniors International 2027", slug: "gjg-madeira-juniors-international-2027-portugal",
      site: { nome: "Palheiro Golf", url: "https://palheironatureestate.com/palheiro-golf" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/tournament-Info-Sheet-Madeira-Junior-Internationals-2027-.pdf", icon: "📋" },
        { label: "hotel (folheto PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/GJG-Palheiro-hotel-flyer.pdf", icon: "🏨" },
        { label: "scorecard do campo (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Scorecard_Palheiro.pdf", icon: "⛳" },
      ],
    },
    {
      tid: 459, sexos: [], ccode: "029", date: "2027-03-26", campo: "PGA  Aroeira No.2",
      nome: "GJG Spring Junior Games 2027", slug: "gjg-spring-junior-games-2027-portugal",
      site: { nome: "PGA Aroeira", url: "https://pgaaroeira.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Info-sheet_GJG-Sping-Junior-Games-2027.pdf", icon: "📋" },
        { label: "course rating homens (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/004-2-Aroeira-II_18-BURACOS_BAAV_MMMM_20221205.pdf", icon: "📏" },
        { label: "course rating senhoras (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/004-2-Aroeira-II_18-BURACOS_AV_FF_20221205.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2026 (GJG)", url: "https://globaljuniorgolflive.com/tournament/gjg-spring-junior-games-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=366", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=302", icon: "🗂️" },
      ],
    },
    {
      tid: 460, sexos: ["Rapazes"], ccode: "029", date: "2027-03-30", campo: "PGA  Aroeira No.1",
      nome: "GJG Juniors International 2027", slug: "gjg-juniors-international-2027-portugal",
      site: { nome: "PGA Aroeira", url: "https://pgaaroeira.com/" },
      docs: [
        { label: "info sheet / Termos (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/Tournament-GJG-Juniors-International-Info-sheet-2027.pdf", icon: "📋" },
        { label: "course rating homens (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/004-1-Aroeira-I_18-BURACOS_BAAV_MMMM_20200805.pdf", icon: "📏" },
        { label: "course rating senhoras (PDF)", url: "https://globaljuniorgolflive.com/wp-content/uploads/004-1-Aroeira-I_18-BURACOS_AV_FF_20200805.pdf", icon: "📏" },
      ],
      anteriores: [
        { label: "edição de 2026 (GJG)", url: "https://globaljuniorgolflive.com/tournament/gjg-juniors-international-2026-portugal/", icon: "🗂️" },
        { label: "resultados de 2026 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=367", icon: "🗂️" },
        { label: "resultados de 2025 (GJG)", url: "https://globaljuniorgolflive.com/gjgdb/2021liveScoringresponsive.php?tournamentid=303", icon: "🗂️" },
      ],
    },
  ]),
];

/** Uma prova da Global Junior Golf em Portugal: o que muda de prova para prova. */
interface ProvaGjg {
  /** `tournamentid` da GJG (Entry List, live scoring e resultados usam o mesmo). */
  tid: number;
  /** Separadores com inscritos; vazio = uma carta sem sexo até haver nomes. */
  sexos: ("Rapazes" | "Raparigas")[];
  ccode: string;
  /** 1.ª volta (YYYY-MM-DD). */
  date: string;
  campo: string;
  nome: string;
  /** Endereço da prova em globaljuniorgolflive.com/tournament/{slug}/. */
  slug: string;
  site: { nome: string; url: string };
  /** PDFs da página da prova (info sheet, tees, hotel, scorecard, course rating). */
  docs: NonNullable<FeaturedTournament["extraLinks"]>;
  /** Edições anteriores (página e resultados na GJG). */
  anteriores?: NonNullable<FeaturedTournament["extraLinks"]>;
}

/** As entradas das provas GJG em Portugal: uma por sexo com inscritos (tcode 9 + tid + 1/2),
 *  ou uma sem sexo (… + 0) enquanto a Entry List está vazia. */
function gjgEmPortugal(provas: ProvaGjg[]): FeaturedTournament[] {
  return provas.flatMap((p) => (p.sexos.length ? p.sexos : [null]).map((sexo): FeaturedTournament => ({
    ccode: p.ccode,
    tcode: `9${p.tid}${sexo === "Rapazes" ? 1 : sexo === "Raparigas" ? 2 : 0}`,
    // Nomes diferentes de propósito (nome + data + campo iguais fundem-se); o «- Rapazes» sai
    // do nome da carta.
    name: sexo ? `${p.nome} - ${sexo}` : p.nome,
    ...(sexo ? { tabLabel: sexo } : {}),
    escalao: "Sub 14-23",
    date: p.date,
    campo: p.campo,
    rounds: 3,
    extraLinks: linksGjg(p),
    circuito: "GJG",
    live: false,
    semLinksFpg: true,
    hcpActual: true,
  })));
}

/** Todos os links de uma prova da Global Junior Golf (Mariana, 02/12/2026: «todas as páginas
 *  devem ter o máximo de links possíveis para toda a info que existe»). O 1.º é o que o 🔗 da
 *  carta abre. As Entry Lists e os resultados ao vivo usam o `tournamentid` da edição (a página
 *  da prova ainda aponta o «Live Scoring» para o da edição anterior). Todos conferidos a
 *  09/12/2026 (respondem; os PDFs são PDFs). As provas GJG não estão no calendário da FPG. */
function linksGjg(p: ProvaGjg): NonNullable<FeaturedTournament["extraLinks"]> {
  const GJG = "https://globaljuniorgolflive.com";
  return [
    { label: "página do torneio (Global Junior Golf)", url: `${GJG}/tournament/${p.slug}/`, icon: "🏌️" },
    // Sem `gender` a GJG mostra só os rapazes: uma lista por sexo (conferido a 09/12/2026).
    { label: "Entry List rapazes (GJG)", url: `${GJG}/gjgdb/2021entryList.php?tournamentid=${p.tid}&gender=1`, icon: "📝" },
    { label: "Entry List raparigas (GJG)", url: `${GJG}/gjgdb/2021entryList.php?tournamentid=${p.tid}&gender=2`, icon: "📝" },
    { label: "resultados ao vivo (GJG)", url: `${GJG}/gjgdb/2021liveScoringresponsive.php?tournamentid=${p.tid}`, icon: "📊" },
    ...p.docs,
    { label: "inscrição (conta de jogador GJG)", url: "https://ssl.globaljuniorgolf.com/frames/player_add.php?header=1&lang=en", icon: "🛒" },
    { label: "regras do circuito (GJG Tour Rules)", url: `${GJG}/tournaments/tour-rules/`, icon: "📜" },
    { label: "condições de cancelamento (GJG)", url: "https://payment.globaljuniorgolf.com/general-terms-and-conditions/", icon: "↩️" },
    { label: `site do campo (${p.site.nome})`, url: p.site.url, icon: "⛳" },
    ...(p.anteriores ?? []),
    { label: "Order of Merit (GJG)", url: `${GJG}/tournaments/order-of-merit/`, icon: "📈" },
    { label: "calendário do circuito (GJG)", url: `${GJG}/tournaments/`, icon: "🗓️" },
  ];
}

/** Todos os links de uma prova do Portugal Junior Tour — o que o site do PJT e o
 *  calendário da FPG têm (Mariana, 02/12/2026: «todas as páginas devem ter o máximo de
 *  links possíveis para toda a info que existe»). O 1.º é o que o 🔗 da carta abre. A
 *  Entry List não tem endereço próprio: é um botão da página da prova que gera o PDF na
 *  hora. Os horários e resultados no GolfBox juntam-se à parte, quando a prova lá está. */
function linksPjt(slug: string, fpgSlug: string, campo: { nome: string; url: string }, pacotes: boolean): NonNullable<FeaturedTournament["extraLinks"]> {
  const PJT = "https://portugaljuniortour.pt";
  return [
    { label: "página do torneio e Entry List (Portugal Junior Tour)", url: `${PJT}/events/${slug}`, icon: "🏌️" },
    { label: "Termos", url: `${PJT}/events/${slug}/terms`, icon: "📋" },
    { label: "regulamento do PJT", url: `${PJT}/tour-info/rules`, icon: "📜" },
    { label: "inscrição (PJT)", url: `${PJT}/register/${slug}?series=true`, icon: "🛒" },
    ...(pacotes ? [{ label: "pacotes de alojamento (PJT)", url: `${PJT}/tour-info/packages`, icon: "🏨" }] : []),
    { label: `site do campo (${campo.nome})`, url: campo.url, icon: "⛳" },
    { label: "página no calendário da FPG", url: `https://competicoes.fpg.pt/evento/${fpgSlug}/`, icon: "🏆" },
    { label: "ranking do PJT", url: `${PJT}/rankings`, icon: "📈" },
    { label: "prémios e convites (PJT)", url: `${PJT}/tour-info/player-opportunities`, icon: "🎟️" },
    { label: "calendário do PJT", url: `${PJT}/schedule`, icon: "🗓️" },
  ];
}
