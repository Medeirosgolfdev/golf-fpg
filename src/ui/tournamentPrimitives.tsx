/**
 *
 * ═══════════════════════════════════════════════════════════════
 * FAMÍLIA DE TABELAS — MANTER SEMPRE EM SINCRONIA
 * ═══════════════════════════════════════════════════════════════
 * Este ficheiro faz parte de uma família de componentes de tabela
 * que partilham as mesmas regras visuais (App.css: .sc-lb):
 *
 *   • ScorecardLeaderboard.tsx   — leaderboard buraco-a-buraco
 *   • MultiRoundLeaderboard.tsx  — leaderboard multi-ronda
 *   • CrossSeasonTable.tsx       — tabela temporada cruzada
 *   • tournamentPrimitives.tsx   — primitivas partilhadas
 *
 * Ao alterar qualquer um, verifica se os outros precisam de ser
 * actualizados: fontes, padding, bordas, cores, larguras de colunas.
 * ═══════════════════════════════════════════════════════════════
 * tournamentPrimitives.tsx
 *
 * Primitivos de UI partilhados entre DrivePage, TorneiosAnalisePage, BJGTPage e similares.
 * Importar daqui em vez de redefinir em cada página.
 *
 * Exporta:
 *   MANUEL_FED        — código de federado do Manuel
 *   isManuel()        — detecta o jogador especial
 *   fmtTP()           — formata to-par: +3 / -2 / E / –
 *   tpColor()         — cor CSS para to-par (vermelho/verde/undefined)
 *   ESC_STYLE         — mapa de cores por escalão
 *   TeeDot            — quadrado colorido de tee
 *   TournPName        — nome clicável do jogador com ícone M/F e estrela Manuel
 */

import { useContext } from "react";
import SexBadge from "./SexBadge";
import { sdClassByHcp } from "../utils/scoreDisplay";
import { normLoose } from "../utils/normName";
import { fmtToPar } from "../utils/format";
import { flag as flagOf, nomePais } from "../utils/flagUtils";

/* ─── Constante do jogador especial (re-export de constants/manuel) ─── */
import { MANUEL_FED as _MANUEL_FED, isManuel } from "../constants/manuel";
import { kidsUrl, KidsArrow, KidsLinkCtx } from "./KidsLink";
import { fichaDoKids } from "../data/kidsFicha";
import PlayerLink from "./PlayerLink";
import { MUTED } from "./tableCells";
import TeeSwatch from "./TeeSwatch";
import { useMetrosDoTee } from "./campoDaProva";
export { _MANUEL_FED as MANUEL_FED, isManuel };

/* ─── Formatação to-par ─── */
/** @deprecated Usa fmtToPar de utils/format. Mantido por compatibilidade. */
export const fmtTP = (v: number | null | undefined): string => fmtToPar(v, "–");

export function tpColor(v: number | null | undefined): string | undefined {
  if (v == null) return undefined;
  if (v < 0) return "var(--color-good)";
  if (v > 0) return "var(--color-danger)";
  return undefined;
}

/* ─── Tee dot ─── */
/** O quadradinho da cor do tee e, ao lado, a distância (20/12/2026, ela: «quero que
 *  apareça aqui as distâncias… no draw e no resumo também… sempre»). Os metros: os dados
 *  em `metros`, senão os do tee no campo da prova (`ui/campoDaProva`, dado pelo
 *  TournamentDetail), pelo sexo e pelos buracos jogados. Sem cor mas com metros (o tee de
 *  um escalão USKids que não está na lista de campos), só os metros. */
export function TeeDot({ teeName, metros, sexo, buracos, inicio }: {
  teeName?: string | null; metros?: number | null; sexo?: string | null; buracos?: number | null; inicio?: number | null;
}) {
  const doCampo = useMetrosDoTee();
  const m = metros ?? doCampo(teeName, sexo, buracos, inicio);
  if (!teeName && !m) return MUTED;
  return (
    <span title={teeName ? (m ? `${teeName} — ${m} m` : teeName) : `${m} m`} className="u-d-inline-flex u-ai-center u-gap-4px u-ws-nowrap u-cur-default">
      {teeName ? <TeeSwatch tee={teeName} size="md" /> : null}
      {m ? <span className="fs-11 u-tnum">{m} m</span> : null}
    </span>
  );
}

/* ─── SD pill inline (sem <td>) ─── */
export function SDPill({ sd, hcp, est, size = "sm", prefix, colorSd, title, className }: {
  sd: number | null; hcp?: number | null; est?: string | null;
  /** sm = pílula pequena das tabelas · md = letra 11 · lg = destaque (simulador). */
  size?: "sm" | "md" | "lg";
  /** Texto antes do número («SD18»). */
  prefix?: string;
  /** Cor pelo HCP a partir de outro SD (ex.: o SD9 pinta-se pelo SD18 equivalente). */
  colorSd?: number | null;
  title?: string;
  /** Classe extra de arrumação (ex.: `aq-sd` na grelha da época do Drive). */
  className?: string;
}) {
  // O SD oficial da FPG ou, sem ele, o calculado com o HCP da inscrição (computeSD).
  if (sd == null) return MUTED;
  const cls = sdClassByHcp(colorSd ?? sd, hcp ?? null);
  const base = (size === "sm" ? "p p-sm p-" : size === "md" ? "p fs-11 p-" : "p fs-13 fw-800 p-") + cls + (className ? " " + className : "");
  const txt = (prefix ? prefix + " " : "") + sd.toFixed(1);
  // Com CR/Slope estimados: a MESMA pílula colorida pelo HCP (regra de sempre),
  // só com o número em itálico e o contorno tracejado — 22/10/2026.
  if (est) return <span className={`${base} u-fst-italic u-border-style-dashed`} title={`SD estimado — ${est}`}>{txt}</span>;
  return <span className={base} title={title ?? "Score Differential"}>{txt}</span>;
}

/* ─── Nome do jogador ───────────────────────────────────────── */
export interface PlayersDBEntry {
  escalao?: string;
  name?: string;
  club?: { short?: string };
  sex?: string;
  hcp?: number;
  hcpExact?: number;
  region?: string;
  kidsHash?: string;
  /** Id do junior no kids2 (entradas virtuais `kids:` do juniors-links.json):
   *  a seta ↗ vai directa a /kids2/{id}. */
  kidsId?: string;
  /** Federado FPG desse junior — um homónimo com outro federado (o pai do
   *  Manuel) não liga à ficha. */
  kidsFed?: string;
  /** Código ISO-2 da nacionalidade (vem de players-nationality.json para
   *  federados FPG, ou do juniors-links.json para internacionais). Se preenchido
   *  e ≠ "PT", o TournPName prepende a bandeira ao nome. */
  country?: string;
  /** Data de nascimento (YYYY-MM-DD). Vem de players.json, players-nationality
   *  info ou juniors-links. Usado para calcular idade exacta na data do torneio. */
  dob?: string;
}
export type PlayersDB = Record<string, PlayersDBEntry>;

export const EMPTY_ESC_LOOKUP = new Map<string, string>();
export const EMPTY_PLAYERS_DB: PlayersDB = {} as PlayersDB;

/** Strip diacríticos + lowercase + espaços únicos. Usado para lookup rápido. */
const normNameLocal = (s: string | undefined) => normLoose(s || "");

/** Cache de índices por nome para cada `playersDB` distinto. WeakMap permite
 *  GC quando o playersDB é substituído (não causa memory leak entre renders). */
const _nameIndexCache = new WeakMap<PlayersDB, Map<string, PlayersDBEntry[]>>();

/** Constrói (ou devolve cached) índice {normName → [entries com esse nome]}.
 *  Por que array: múltiplos entries podem partilhar o mesmo normName (ex:
 *  Joe Short tem o entry "51804" do players.json E o entry "intl:joe_short"
 *  do juniors-links). Devolvemos todos para o caller escolher por campo. */
function getNameIndex(playersDB: PlayersDB): Map<string, PlayersDBEntry[]> {
  let idx = _nameIndexCache.get(playersDB);
  if (idx) return idx;
  idx = new Map<string, PlayersDBEntry[]>();
  for (const k in playersDB) {
    const e = playersDB[k];
    const nn = normNameLocal(e.name);
    if (!nn) continue;
    const arr = idx.get(nn);
    if (arr) arr.push(e); else idx.set(nn, [e]);
  }
  _nameIndexCache.set(playersDB, idx);
  return idx;
}

export function TournPName({
  name,
  fed,
  fedCode,
  playersDB,
  highlight,
  maxLen = 26,
  sex: sexProp,
  country: countryProp,
  juniorId,
}: {
  name: string;
  fed?: string;
  fedCode?: string;
  /** Id do agregador de juniores ("r" + licença). Quando existe, o link ↗
   *  usa-o em vez do kidsHash resolvido por nome — ver kidsHref(). */
  juniorId?: string;
  playersDB?: PlayersDB;
  highlight?: boolean;
  maxLen?: number;
  /** Sexo vindo da própria fonte (ex: linha do torneio), usado quando o
   *  jogador não está no playersDB. Evita que quem chama acrescente um
   *  segundo SexBadge por fora — o badge é sempre renderizado aqui. */
  sex?: string;
  /** Nacionalidade (ISO-2) vinda da própria fonte, para quem não está no
   *  playersDB — caso dos draws internacionais, onde a esmagadora maioria não
   *  tem federado nenhum do nosso lado. Só usada se o playersDB nada souber. */
  country?: string;
}) {
  const fedKey = fed || fedCode;
  const hasLink = !!fedKey;
  const hasProfile = !!(fedKey && playersDB && playersDB[fedKey]);
  const star = highlight ?? isManuel({ name, fed, fedCode });
  const truncName = name.length > maxLen ? name.substring(0, maxLen - 2) + "…" : name;

  // Lookup duplo independente: por fedKey directo (federados FPG → sex+country
  // de players.json + players-nationality.json) e por nome normalizado
  // (entries virtuais "kids:..." do juniors-links.json → kidsHash). Para um
  // federado FPG estrangeiro como Joe Short (51804), ambos resolvem:
  // directo → country=GB; nome → kidsHash="Joe%20Short".
  //
  // CADA CAMPO faz a sua própria pesquisa por nome exigindo o campo
  // específico — caso contrário o `Object.values().find()` apanha o entry
  // FPG (que não tem kidsHash) ANTES do entry intl:* (que tem), dado que
  // ambos têm name="Joe Short" e a iteração segue insertion order.
  // Lookup O(1) via índice cached: getNameIndex(playersDB) devolve um Map
  // construído UMA vez por playersDB. Antes era Object.values().find() = O(N)
  // por jogador × 3 campos × 100+ jogadores por tabela = 18M operações. Lento.
  const normN = normNameLocal(name);
  const directEntry = fedKey && playersDB ? playersDB[fedKey] : undefined;
  const candidates: PlayersDBEntry[] = playersDB ? (getNameIndex(playersDB).get(normN) ?? []) : [];
  // Para cada campo (sex/kidsHash/country): preferir directEntry; fallback aos
  // candidates por nome (filtrar pelo campo desejado para evitar apanhar entry
  // FPG sem kidsHash quando há um intl: com kidsHash).
  // A ficha do Kids 2 — a mesma da seta ↗ (data/kidsFicha.ts): dá a bandeira e o
  // sexo a quem nem o playersDB nem a própria fonte os trazem, em TODAS as
  // tabelas que usam este nome (12/11/2026).
  const kidsCtx = useContext(KidsLinkCtx);
  const ficha = fichaDoKids(kidsCtx, { nome: name, fed: fedKey, juniorId });
  const sex = directEntry?.sex ?? candidates.find(e => e.sex)?.sex ?? sexProp ?? ficha?.sexo;
  const kidsHash = directEntry?.kidsHash ?? candidates.find(e => e.kidsHash)?.kidsHash;
  // A ficha do kids2 por nome só vale se o federado bater (como no KidsLink).
  const kidsEntry = candidates.find(e => e.kidsId && !(fedKey && e.kidsFed && e.kidsFed !== fedKey));
  // A ficha achada pelo federado ganha aos homónimos por nome (o «Santiago Dias»
  // 42908 saía com a bandeira de um Santiago Dias brasileiro).
  const fichaPeloFed = fedKey && ficha?.fed === String(fedKey) ? ficha : undefined;
  const country = directEntry?.country ?? fichaPeloFed?.pais ?? candidates.find(e => e.country)?.country ?? countryProp ?? ficha?.pais;
  // PT não leva bandeira por defeito — num site português seria ruído em todas
  // as linhas. A excepção é o país vir por PROP: só as páginas de circuitos
  // estrangeiros a passam, e aí ver a bandeira portuguesa é justamente o ponto.
  const flagEmoji = country && (!!countryProp || country.toUpperCase() !== "PT")
    ? flagOf(country) : null;

  // ── Seta ↗ para /kids2: UMA so, resolvida aqui ──────────────────────────
  // Tres origens, por ordem de fiabilidade:
  //   1. juniorId  — id do agregador ("r"+licenca federativa). Deterministico.
  //   2. KidsLinkCtx — mapa por nome das paginas de circuito (id canonico).
  //   3. kidsHash  — do playersDB (entradas virtuais kids:/intl: por NOME).
  // A do mapa estava a ser desenhada por um <KidsLink> IRMAO nos chamadores, o que
  // punha DUAS setas na mesma linha quando (2) e (3) resolviam ambas. Passa a
  // ser resolvida aqui, para haver sempre exactamente uma.
  // A MESMA ficha que dá a bandeira e o nascimento (`fichaDoKids`): o federado
  // da linha decide antes do nome, e um homónimo com outro federado não conta.
  const ctxEntry = ficha;
  // O mapa (3) dá o id canónico; vem antes do kidsHash (2), que é só o nome —
  // a /drive tem os dois desde que usa o playersDB da /FPG (decisão F,
  // 22/10/2026); a /FPG não fornece o mapa, por isso não muda.
  const kidsLink =
    juniorId ? kidsUrl({ id: juniorId })
    : ctxEntry ? kidsUrl({ id: ctxEntry.id, memberId: ctxEntry.memberId, name: ctxEntry.n })
    : directEntry?.kidsHash ? `/kids2#${directEntry.kidsHash}`
    : kidsEntry ? kidsUrl({ id: kidsEntry.kidsId })
    : candidates.some(e => e.kidsId) ? null   // só homónimos com outro federado (o pai do Manuel)
    : kidsHash ? `/kids2#${kidsHash}`   // ja vem codificado pelo FPGPage
    : null;

  const titleMsg = hasLink && !hasProfile ? "Federado (perfil limitado — dados do federados.json)" : undefined;
  const inner = (
    <>
      {flagEmoji && (
        <span aria-label={nomePais(country) || country} title={nomePais(country) || country} className="u-mr-4px u-fs-1em u-lh-1">{flagEmoji}</span>
      )}
      {truncName}
      {star && <span className="fs-10 print-hide-star u-ml-3px">⭐</span>}
      {sex &&
 <SexBadge sex={sex} size="sm" className="ml-4" />}
    </>
  );
  const nameEl = hasLink ? (
    <PlayerLink fed={fedKey} name={inner} className="tourn-pname" title={titleMsg} />
  ) : (
    <span className="tourn-pname" title={titleMsg}>{inner}</span>
  );
  return (
    <>
      {nameEl}
      {kidsLink && <KidsArrow to={kidsLink} />}
    </>
  );
}
