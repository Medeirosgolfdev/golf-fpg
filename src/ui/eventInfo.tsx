/**
 * src/ui/eventInfo.tsx
 *
 * Pills e links de prova partilhados pelas vistas de rondas da JogadoresPage
 * (ByDateView, ByCourseView, FederadoRoundsTable): pill efectiva INTL/REGIONAL/
 * NACIONAL, pill de origem (EDS/Treino/…), links externos e a heurística
 * campo → ccode para abrir o torneio na federação.
 */
import { fpgScoringUrl } from "../utils/format";
import { isTcodeIntlFpg, useProvaFora } from "../data/provasFora";
import { PillBadge, isIntlPill } from "./PillBadge";
import ExtLink from "./ExternalLink";

/** Retorna a pill efectiva: usa _pill dos dados ou auto-detecta INTL/REGIONAL/NACIONAL */
export function effectivePill(round: { _pill?: string; course?: string; scoreOrigin?: string; eventName?: string }, courseName?: string): string {
  if (round._pill) return round._pill;
  const o = (round.scoreOrigin || "").trim().toUpperCase();
  if (o === "INTERN") return "INTL";
  const c = (courseName || round.course || "").trim().toUpperCase();
  if (c === "INTERNACIONAL" || c === "INTERNATIONAL") return "INTL";
  // Detecção pelo nome da prova: "Campeonato Regional...", "Campeonato Nacional..."
  const ev = (round.eventName || "").trim();
  if (/regional/i.test(ev)) return "REGIONAL";
  if (/nacional/i.test(ev)) return "NACIONAL";
  return "";
}

/* ─── Explicação da pílula «🌍 INTL» das voltas (21/12/2026) ───
 * Origem «Intern» da FPG: 1043 cartões em 207 jogadores, todos com o campo e o
 * buraco a buraco; ~4 % são provas internacionais em Portugal (Faldo Madeira,
 * Justin Rose Telegraph, Super Bock Ladies Open). A pílula também aparece nas
 * voltas que acrescentamos antes de chegarem à FPG — aí não se diz «na FPG». */
const INTL_TITLE = "Prova internacional. Quase sempre no estrangeiro; algumas são em Portugal (ex.: Faldo Madeira).";
export function intlPillTitle(origin?: string): string {
  return (origin || "").trim().toUpperCase() === "INTERN"
    ? `${INTL_TITLE} Registada na FPG com o campo e o cartão buraco a buraco.`
    : INTL_TITLE;
}

/* ─── Origin Pill (EDS / Treino / Extra / Import / Indiv) ─── */
const ORIGIN_MAP: Record<string, { label: string; cls: string; title?: string }> = {
  EDS:     { label: "EDS",     cls: "p p-sm p-origin p-eds" },
  // Origem «Import» da FPG: 734 cartões, todos com o total e o CR/Slope, nenhum
  // com o buraco a buraco nem o campo («NONE»). Os nomes genéricos («Registo de
  // hcp EUA», «Resultado no estrangeiro») podem ser voltas fora de torneio.
  IMPORT:  { label: "IMPORT",  cls: "p p-sm p-origin p-import",
             title: "Volta trazida do registo de handicap de outra federação: a FPG tem o total e o SD, mas não o cartão buraco a buraco nem o campo. Pode não ter sido num torneio." },
  INDIV:   { label: "INDIV",   cls: "p p-sm p-origin p-indiv" },
  TREINO:  { label: "TREINO",  cls: "p p-sm p-origin p-treino" },
  EXTRA:   { label: "EXTRA",   cls: "p p-sm p-origin p-extra" },
};
export function OriginPill({ origin }: { origin?: string }) {
  if (!origin) return null;
  const key = origin.trim().toUpperCase();
  // "Torn" = torneio normal, "Intern" = tratado pelo effectivePill/PillBadge
  if (!key || key === "TORN" || key === "INTERN") return null;
  const entry = ORIGIN_MAP[key];
  if (!entry) return null;
  return <span className={entry.cls} title={entry.title}>{entry.label}</span>;
}

/* ─── External Links (classificação, etc.) ─── */
export function LinkBtns({ links }: { links?: Record<string, string> }) {
  if (!links || Object.keys(links).length === 0) return null;
  return (
    <>
      {Object.entries(links).map(([label, url]) => (
        <ExtLink
          key={label}
          href={url}
          title={label.replace(/_/g, " ")}
          className="u-d-inline-flex u-ai-center u-gap-3px u-fs-fs-10 u-ml-4px u-c-chart-2 u-td-none u-va-middle"
          onClick={(e) => e.stopPropagation()}
        >
          🔗
        </ExtLink>
      ))}
    </>
  );
}

/* ─── Course → ccode heuristic (organizador típico = clube anfitrião) ─── */
const COURSE_TO_CCODE: { match: RegExp; ccode: string }[] = [
  { match: /santo\s*da\s*serra/i,            ccode: "007" }, // CGSS
  { match: /aroeira/i,                         ccode: "009" }, // Aroeira (cobre PGA Aroeira No.X)
  { match: /miramar/i,                         ccode: "003" },
  { match: /estoril/i,                         ccode: "004" },
  { match: /oporto/i,                          ccode: "005" },
  { match: /vidago/i,                          ccode: "006" },
  { match: /montebelo/i,                       ccode: "008" },
  { match: /troia/i,                           ccode: "010" },
  { match: /quinta\s*do\s*peru/i,             ccode: "011" },
  { match: /belas\s*club/i,                   ccode: "068" },
  { match: /belas/i,                           ccode: "012" },
  { match: /qta\s*marinha|quinta\s*da\s*marinha/i, ccode: "013" },
  { match: /\bLSC\b|lisbon\s*sports/i,       ccode: "014" },
  { match: /penha\s*longa/i,                  ccode: "015" },
  { match: /oitavos/i,                         ccode: "016" },
  { match: /ribagolfe/i,                       ccode: "017" },
  { match: /montado/i,                         ccode: "018" },
  { match: /morgado/i,                         ccode: "019" },
  { match: /palmares/i,                        ccode: "020" },
  { match: /castro\s*marim/i,                 ccode: "021" },
  { match: /vale\s*do\s*lobo/i,               ccode: "022" },
  { match: /vilamoura/i,                       ccode: "023" },
  { match: /quinta\s*do\s*lago/i,             ccode: "024" },
  { match: /boavista/i,                        ccode: "025" },
  { match: /silves/i,                          ccode: "026" },
  { match: /alamos/i,                          ccode: "040" },
  { match: /pinheiros\s*altos/i,              ccode: "041" },
  { match: /penina/i,                          ccode: "042" },
  { match: /vila\s*sol/i,                     ccode: "046" },
  { match: /salgados/i,                        ccode: "047" },
  { match: /jamor/i,                           ccode: "055" },
  { match: /beloura/i,                         ccode: "060" },
  { match: /palheiro/i,                        ccode: "086" },
  { match: /porto\s*santo/i,                  ccode: "087" },
];

export function ccodeFromCourse(course?: string): string | null {
  if (!course) return null;
  for (const { match, ccode } of COURSE_TO_CCODE) {
    if (match.test(course)) return ccode;
  }
  return null;
}

/* ─── Combined event info: name + EDS badge + pill + links ─── */
export function EventInfo({ name, origin, pill, links, fed, tcode, ccode, course, scoreId }: {
  name?: string; origin?: string; pill?: string; links?: Record<string, string>;
  /** Id da volta — com ele as voltas internacionais (tcode 999999) abrem a prova
   *  verdadeira, pelo índice do Kids 2 (data/provasFora.ts). */
  scoreId?: string;
  /** Fed code do jogador — fallback final para link à página WHS. */
  fed?: string;
  /** Tournament code FPG. */
  tcode?: string;
  /** Club code do organizador (do scorecard, post-pipeline). Quando disponível
   *  é a fonte mais precisa. Para rondas pré-pipeline, cai para ccodeFromCourse. */
  ccode?: string;
  /** Nome do campo — usado para inferir ccode do clube anfitrião quando não
   *  temos o ccode exacto do scorecard. Funciona para torneios típicos cujo
   *  organizador é o clube onde se joga (regionais, championships de clube). */
  course?: string;
}) {
  // Prioridade do link "Abrir torneio na federação":
  //   1. _links.classif* — URL curado pelo pipeline (sempre correcto).
  //   2. tcode + ccode (do scorecard, exacto) — URL canónica FPG.
  //   3. tcode + ccodeFromCourse (heurística) — URL com ccode do clube
  //      anfitrião. Funciona para a maioria dos torneios organizados pelo
  //      próprio clube (regionais, club championships). Para torneios
  //      organizados pela FPG num clube anfitrião (ex: Nacional Sub-12 em
  //      Aroeira), o ccode estaria errado mas isso normalmente já tem _links.
  //   4. PlayerWHS — fallback final (página do jogador, não do torneio).
  // Volta internacional (tcode 999999, 23/11/2026): o código é fictício e a FPG
  // dá erro — nunca link para a FPG; abre a prova no organizador (Signupanytime,
  // GolfGenius…) quando o Kids 2 a liga a esta volta, senão fica sem link.
  const intl = isTcodeIntlFpg(tcode);
  const provaFora = useProvaFora(fed, scoreId, tcode);
  const classifUrl = links
    ? Object.entries(links).find(([k, u]) => /^classif/i.test(k) && !/(tourn|tcode)=0*999999/i.test(u))?.[1] ?? null
    : null;
  const effectiveCcode = ccode || ccodeFromCourse(course);
  const tcodeUrl = !classifUrl && !intl && tcode && effectiveCcode
    ? fpgScoringUrl(effectiveCcode, tcode)
    : null;
  const isFpgTorn = (origin || "").trim().toUpperCase() === "TORN";
  const fallbackFpgUrl = !classifUrl && !tcodeUrl && isFpgTorn && fed
    ? `https://scoring.fpg.pt/lists/PlayerWHS.aspx?no=${fed}`
    : null;
  const foraUrl = !classifUrl && provaFora ? provaFora.links[0].url : null;
  const fedUrl = classifUrl || tcodeUrl || foraUrl || fallbackFpgUrl;
  const fedTitle = classifUrl
    ? "Abrir classificação do torneio na federação"
    : tcodeUrl
    ? "Abrir torneio na federação"
    : foraUrl
    ? `Abrir «${provaFora!.nome}» em ${provaFora!.links[0].label}`
    : "Abrir histórico WHS do jogador na federação (link directo ao torneio não disponível)";
  const nameNode = fedUrl ? (
    <ExtLink
      href={fedUrl}
      title={fedTitle}
      className="muted u-td-none"

      onClick={e => e.stopPropagation()}
    >{name || ""}</ExtLink>
  ) : (
    <span className="muted">{name || ""}</span>
  );
  // Ícone 🔗 quando NÃO há _links curado mas temos algum fallback (tcode, prova de fora ou fed).
  const showFallbackIcon = !classifUrl && fedUrl;
  return (
    <span className="u-d-inline-flex u-fwr-wrap u-ai-center u-gap-6px">
      {nameNode}
      <OriginPill origin={origin} />
      <PillBadge pill={pill} title={isIntlPill(pill) ? intlPillTitle(origin) : undefined} />
      <LinkBtns links={links} />
      {showFallbackIcon && (
        <ExtLink
          href={fedUrl!}
          title={fedTitle}
          className="u-d-inline-flex u-ai-center u-gap-3px u-fs-fs-10 u-c-text-muted u-td-none u-va-middle u-op-0_6"
          onClick={e => e.stopPropagation()}
        >🔗</ExtLink>
      )}
    </span>
  );
}
