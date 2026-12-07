/**
 * src/data/nacional2026Loader.ts
 *
 * Loader para `public/data/fpg-admissions-draws.json` — contém admissions +
 * draws dos 107 torneios FPG scrapados via browser console (ver CLAUDE.md
 * "Fluxo: Descarregar inscrições + draws").
 *
 * Apesar do nome, o loader carrega TODOS os 107 torneios (não só Nacional 2026).
 * O nome mantém-se por historial.
 */

import { cachedFetchJson, invalidateCache, memoAsync, type MemoAsync } from "./fetchCache";
import { isPtCountry } from "../utils/flagUtils";
import { clubeEhPais, semBandeira } from "../utils/clubePais";
import type { Tournament } from "./fpgTypes";

// ── Tipos ──────────────────────────────────────────────────────────

export interface FpgAdmissionPlayer {
  pos: number | null;
  fed: string | null;
  nome: string;
  clube: string | null;
  hcp: number | null;
  vac: number | null;
  dataInscricao: string | null;  // "YYYY/MM/DD HH:MM"
  status: "confirmed" | "reserva" | "desistente";
  /** Data em que o jogador se desinscreveu (só quando status === "desistente").
   *  Guardamos o registo em vez de o apagar da lista — a inscrição fica visível
   *  marcada como "desistiu" para manter o histórico. Formato "YYYY-MM-DD". */
  desinscritoEm?: string | null;
  // Overrides opcionais por jogador — usados por fontes não-FPG (ex.: NextCaddy/
  // España) que não passam por playersDB/federados.json. Quando ausentes (FPG),
  // o AdmissionsTab cai no comportamento normal (hooks de country/dob, tee por escalão).
  dob?: string | null;
  birthYear?: number | null; // só o ano (fonte sem data completa, ex.: ranking da Federgolf)
  country?: string | null;   // código flag-icon (ex.: "ES")
  escalao?: string | null;   // escalão já resolvido (ex.: "Alevín")
  teeName?: string | null;   // tee do jogador (ex.: "5498 m") — texto, não cor
  tags?: string[];           // marcas da fonte ao lado do nome (ex.: LGPIDF "WC", "SCR")
  sex?: "M" | "F";           // sexo dado pela própria lista (sem federado nosso)
  /** Português numa lista de fora (USKids, MAJOR…) → linha destacada (.row-portuguese), como no Draw.
   *  Nas listas da FPG não se põe (são todos portugueses). */
  isPortuguese?: boolean;
  // Listas de apurados (finais Drive): pontos do ranking que o apurou, a posição
  // nesse ranking ("1º Madeira", "Net 2º") e o detalhe para o tooltip.
  regiao?: string | null;
  pts?: number | null;
  ptsRank?: string | null;
  ptsInfo?: string | null;
  /** Id do kids2 (link ↗ para a ficha) quando a fonte o sabe — ex.: listas de inscritos.
   *  Sem ele o TournPName procura pelo nome. */
  juniorId?: string | null;
}

export interface FpgDrawFlight {
  teeTime: string;
  startHole: number | null;
  tee: string | null;
  players: Array<{
    nome: string;
    /** O nome como a FPG o escreveu no draw, quando a lista da prova o escreve de outra
     *  forma e `drawsDaLista` pôs o da lista em `nome` («Arthur Rolland Rolland») — os
     *  resultados do tcode real chegam com este. */
    nomeFpg?: string;
    clube: string | null;
    fed?: string | null;
    /** Ficha do Kids 2 dada pela lista da prova (`drawsDaLista`). */
    juniorId?: string | null;
    hcp?: number | null;
    /** Tee específico do jogador (override do `tee` do grupo, p/ flights com tees mistos M/F). */
    tee?: string | null;
    /** Conterrâneo em draws internacionais (sem fed) → `.row-portuguese` no DrawTab. */
    isPortuguese?: boolean;
    /** Nacionalidade ISO-2 do jogador (draws internacionais, sem fed nosso) →
     *  bandeira ao lado do nome. */
    country?: string | null;
    /** Data de nascimento ISO dada pela fonte (draws internacionais, sem fed
     *  nosso) → coluna Nasc. com a data completa e a idade. */
    dob?: string | null;
    /** Só o ano de nascimento (fonte sem data completa) → idade aproximada. */
    birthYear?: number | null;
    /** Escalão em que jogou NESTA prova (categoria da fonte) → coluna Esc. quando
     *  não há nascimento (NextCaddy, 16/11/2026). */
    escalao?: string | null;
    /** HCP / ano de nascimento ESTIMADOS (sem fonte que os dê) → itálico vermelho. */
    hcpEstimated?: boolean;
    birthYearEst?: number | null;
    /** Fim do intervalo estimado (ano); null = sem limite ("2012 ou depois"); ausente = ano único. */
    birthYearEstMax?: number | null;
    countryEstimated?: boolean;
    estNote?: string | null;
  }>;
}

export interface FpgDraw {
  name?: string;
  date?: string;
  totalJogadores?: number;
  groups?: FpgDrawFlight[];
  note?: string;
  error?: string;
}

export interface FpgAdmissions {
  name?: string;
  date?: string;
  status?: string;
  totalInscritos?: number;
  reservas?: number;
  players?: FpgAdmissionPlayer[];
  error?: string;
  /** Lista de CONVOCADOS (apurados de uma final Drive) cruzada com os inscritos:
   *  `players` = convocados («confirmed» = já inscrito, «reserva» = por inscrever)
   *  + inscritos de fora; `_apuradosBase` = a lista de convocados original, para
   *  refazer o cruzamento com a lista live (ver `crossApuradosInscritos`). */
  _apurados?: boolean;
  _apuradosBase?: FpgAdmissionPlayer[];
  /** Lugares que a organização guardou para grupos e que ainda não têm nome, por
   *  grupo — nas Entry Lists do Portugal Junior Tour: «PJT», «Team Finland»…
   *  (02/12/2026). A aba Inscrições aparece também quando a lista só tem estes. */
  reservados?: { grupo: string; lugares: number }[];
}

export interface FpgTournamentData {
  ccode: string;
  tcode: string;
  name: string | null;
  date: string | null;
  campo?: string | null;
  admissions?: FpgAdmissions;
  draws?: Record<string, FpgDraw>;
}

export interface FpgAdmissionsDrawsFile {
  scrapedAt: string | null;
  total: number;
  source?: string;
  tournaments: FpgTournamentData[];
}

// ── Meta dos 10 torneios Nacional 2026 ───────────────────────────────

export const NACIONAL_2026_META: Record<string, {
  escalao: "Sub 10" | "Sub 12" | "Sub 14" | "Sub 16" | "Sub 18";
  sex: "M" | "F";
  name: string;
}> = {
  "10935": { escalao: "Sub 18", sex: "M", name: "Campeonato Nacional de Jovens Sub 18 M" },
  "10936": { escalao: "Sub 18", sex: "F", name: "Campeonato Nacional de Jovens Sub 18 F" },
  "10937": { escalao: "Sub 16", sex: "M", name: "Campeonato Nacional de Jovens Sub 16 M" },
  "10938": { escalao: "Sub 16", sex: "F", name: "Campeonato Nacional de Jovens Sub 16 F" },
  "10939": { escalao: "Sub 14", sex: "M", name: "Campeonato Nacional de Jovens Sub 14 M" },
  "10940": { escalao: "Sub 14", sex: "F", name: "Campeonato Nacional de Jovens Sub 14 F" },
  "10941": { escalao: "Sub 12", sex: "M", name: "Campeonato Nacional de Jovens Sub 12 M" },
  "10942": { escalao: "Sub 12", sex: "F", name: "Campeonato Nacional de Jovens Sub 12 F" },
  "10943": { escalao: "Sub 10", sex: "M", name: "Campeonato Nacional de Jovens Sub 10 M" },
  // 10944 (Sub 10 F) — REMOVIDO 2026-05-05: o torneio não teve participantes,
  // ficaria sozinho na sidebar e a tab Admissões mostraria 0 jogadores. Excluído
  // aqui para evitar injecção sintética; também filtrado no loader.
};

export const NACIONAL_2026_TCODES = Object.keys(NACIONAL_2026_META);

/** Tcodes a SUPRIMIR das admissions/draws — torneios sem participantes ou
 *  cancelados que não devem aparecer em sidebars nem tabs de Admissões. */
const ADMISSIONS_SKIP_TCODES = new Set<string>([
  "10944",  // Sub 10 F 2026 — sem inscrições
]);

// ── Loader ─────────────────────────────────────────────────────────

/** Por ficheiro: o completo e o só-do-Drive (`fpg-admissions-draws-drive.json`). */
const _cache = new Map<string, MemoAsync<FpgAdmissionsDrawsFile>>();
export const FPG_ADMISSIONS_URL = "/data/fpg-admissions-draws.json";
/** Só os torneios do Drive/AQUAPOR (gerado no build, scripts/build-drive-admissions.js). */
export const FPG_ADMISSIONS_DRIVE_URL = "/data/fpg-admissions-draws-drive.json";

/**
 * Normaliza um player das admissions: o scraper produz dois formatos
 * dependendo da versão do script:
 *   - antigo: { vac, dataInscricao }                  (~3000 entries)
 *   - novo:   { vacf, registo }                       (~900 entries, Nacional 2026)
 * Aqui mapeamos sempre para o formato canónico {vac, dataInscricao} que o resto
 * do código usa. Sem isto, as colunas "VAC" e "Registo" na AdmissionsTab ficam
 * vazias para o Nacional 2026.
 */
function normalizePlayer(p: any): FpgAdmissionPlayer {
  return {
    pos: p.pos ?? null,
    fed: p.fed ?? null,
    nome: p.nome ?? "",
    clube: p.clube ?? null,
    hcp: p.hcp ?? null,
    vac: p.vac ?? p.vacf ?? null,
    dataInscricao: p.dataInscricao ?? p.registo ?? null,
    status: p.status === "reserva" ? "reserva" : p.status === "desistente" ? "desistente" : "confirmed",
    // Overrides opcionais por jogador — preservar quando existem (senão a coluna
    // TEE e os enriquecimentos de fontes não-FPG desapareciam aqui). `tee` é
    // aceite como alias antigo de `teeName`.
    ...(p.teeName ?? p.tee ? { teeName: p.teeName ?? p.tee } : {}),
    ...(p.dob ? { dob: p.dob } : {}),
    ...(p.country ? { country: p.country } : {}),
    ...(p.escalao ? { escalao: p.escalao } : {}),
    ...(p.desinscritoEm ? { desinscritoEm: p.desinscritoEm } : {}),
    ...(p.regiao ? { regiao: p.regiao } : {}),
    ...(p.pts != null ? { pts: p.pts } : {}),
    ...(p.ptsRank ? { ptsRank: p.ptsRank } : {}),
    ...(p.ptsInfo ? { ptsInfo: p.ptsInfo } : {}),
    ...(Array.isArray(p.tags) && p.tags.length ? { tags: p.tags } : {}),
    // Sexo da própria lista (ex.: Entry List «Girls» de Castro Marim) — sem ele as
    // estrangeiras sem federado caíam no tee dos rapazes.
    ...(p.sex === "M" || p.sex === "F" ? { sex: p.sex } : {}),
    // Ficha do Kids 2 dada pela própria lista: nome do PDF diferente do da ficha
    // («Aodhán Christopher Fitzgerald», «Nathan Bonefant») — pelo nome não ligava.
    ...(p.juniorId ? { juniorId: p.juniorId } : {}),
    ...(p.isPortuguese ? { isPortuguese: true } : {}),
  };
}

/** Lista de fora (03/12/2026, Mariana, no draw do Castro Marim U14: «porque é que não tens os
 *  portugueses destacados com a regra internacional?»): numa lista de inscritos ou num draw com
 *  estrangeiros — algum `country` que não é Portugal — os portugueses levam `isPortuguese`
 *  (linha destacada nas Inscrições e no Draw, como nas provas de fora), pela regra comum
 *  `isPtCountry`. Nas listas da FPG (sem país) e nas só de portugueses ninguém se marca:
 *  destacar todos não distinguia nada. */
export function marcarPortuguesesDeFora(jogadores: Array<{ country?: string | null; isPortuguese?: boolean }>): void {
  if (!jogadores.some(p => p.country && !isPtCountry(p.country))) return;
  for (const p of jogadores) if (isPtCountry(p.country)) p.isPortuguese = true;
}

/** A mesma regra nos RESULTADOS da FPG (07/12/2026, Mariana, no Castro Marim U14 depois de a FPG
 *  publicar a classificação: «porque é que esta sem os portugueses destacados outra vez?!»). Os
 *  «ao vivo» marcavam-nos pelo país; os oficiais chegam com o país no «clube» («POR», «FRA») e sem
 *  marca. Numa prova com estrangeiros — algum «clube» que é um país e não Portugal — quem tem
 *  «clube» português leva `_isPortuguese` (o destaque da volta, dos Scorecards e da classificação
 *  acumulada, `destaqueDaLinha`). Provas só com clubes a sério ou só com portugueses ficam iguais.
 *  Devolve o mesmo objecto se nada muda. */
export function comPortuguesesDeFora(t: Tournament): Tournament {
  const ps = t.players;
  if (!ps?.length) return t;
  const paisDe = (c?: string | null) => (clubeEhPais(c) ? semBandeira(c) : null);
  if (!ps.some(p => { const c = paisDe(p.club); return !!c && !isPtCountry(c); })) return t;
  if (!ps.some(p => !p._isPortuguese && isPtCountry(paisDe(p.club)))) return t;
  return { ...t, players: ps.map(p => (!p._isPortuguese && isPtCountry(paisDe(p.club)) ? { ...p, _isPortuguese: true } : p)) };
}

const semAdmissoes = (): FpgAdmissionsDrawsFile => ({ scrapedAt: null, total: 0, tournaments: [] });

/**
 * 10/11/2026 (I12 + I10): uma só carga por ficheiro (`memoAsync` guarda a
 * PROMISE). Antes guardava-se o resultado só no fim: duas chamadas ao mesmo
 * tempo (a /FPG e a /drive pedem-no em paralelo) tratavam o MESMO objecto duas
 * vezes e os torneios só-draw do CGSS entravam em duplicado; e uma falha de
 * rede ficava em cache como «sem inscrições» até recarregar a página.
 */
export function loadFpgAdmissionsDraws(opts: { force?: boolean; url?: string } = {}): Promise<FpgAdmissionsDrawsFile> {
  const url = opts.url ?? FPG_ADMISSIONS_URL;
  let carga = _cache.get(url);
  if (!carga) {
    // `completo`: os draws manuais chegaram todos. Se um falhar (502), entrega-se
    // o que há mas não fica guardado — a chamada seguinte tenta outra vez.
    let completo = true;
    carga = memoAsync(async () => {
      completo = true;
      const raw = await cachedFetchJson<FpgAdmissionsDrawsFile>(url);
      if (!raw) return semAdmissoes();   // 404: o ficheiro não existe
      // Filtra torneios suprimidos (ver ADMISSIONS_SKIP_TCODES). Aplicado aqui
      // ao carregar para garantir que NENHUM consumidor (sidebar, Admissões,
      // Draw, índices) os vê. O ficheiro JSON em disco mantém-se intacto.
      if (Array.isArray(raw.tournaments)) {
        raw.tournaments = raw.tournaments.filter(t => !ADMISSIONS_SKIP_TCODES.has(String(t.tcode)));
      }
      for (const t of (raw.tournaments || [])) {
        if (t.admissions && Array.isArray(t.admissions.players)) {
          t.admissions.players = t.admissions.players.map(normalizePlayer);
        }
      }
      // Merge dos draws curados do CGSS (Santo da Serra) — extraídos de PDFs
      // oficiais por scripts/extract-cgss-draws.js. Os torneios sociais do CGSS
      // não têm draw publicado na FPG (o scraper deixa `draws` vazio); estes
      // PDFs preenchem essa lacuna. Aplicado aqui (no carregamento) para que
      // TODOS os consumidores (FPGPage, DrawsPage, índices) os vejam, sem tocar
      // no fpg-admissions-draws.json (que o scraper regenera).
      completo = await mergeCgssManualDraws(raw);
      // Portugueses destacados nas listas e draws com estrangeiros (provas de fora).
      for (const t of (raw.tournaments || [])) {
        if (t.admissions && Array.isArray(t.admissions.players)) marcarPortuguesesDeFora(t.admissions.players);
        for (const d of Object.values(t.draws || {})) marcarPortuguesesDeFora((d?.groups || []).flatMap(g => g.players || []));
      }
      return raw;
    }, { fallback: semAdmissoes, keep: () => completo });
    _cache.set(url, carga);
  }
  if (opts.force) { carga.reset(); invalidateCache(url); }
  return carga();
}

/** Funde os draws curados do CGSS (cgss-draws-manual.json) no ficheiro de
 *  admissions/draws: preenche o `draws` vazio das entradas existentes por
 *  `${ccode}-${tcode}` e injecta torneios draw-only que ainda não existam.
 *  Devolve false se algum dos ficheiros manuais falhou a carregar. */
async function mergeCgssManualDraws(raw: FpgAdmissionsDrawsFile): Promise<boolean> {
  let completo = true;
  if (!Array.isArray(raw.tournaments)) return completo;
  const hasDraws = (t: FpgTournamentData | undefined): boolean =>
    !!t && !!t.draws && Object.keys(t.draws).length > 0;
  const byKey = new Map<string, FpgTournamentData>();
  for (const t of raw.tournaments) byKey.set(`${t.ccode}-${t.tcode}`, t);
  // Ficheiros curados de draws manuais. `fixMeta !== false` => nome/data do PDF
  // sao autoritativos (sociais CGSS, que o scraper deixava com placeholder);
  // `fixMeta: false` => preserva nome/data do scrape (PJA Tour, metadados reais)
  // e apenas preenche os draws.
  for (const url of ["/data/cgss-draws-manual.json", "/data/pja-draws-manual.json"]) {
    let file: { tournaments?: FpgTournamentData[] } | null = null;
    try {
      file = await cachedFetchJson<{ tournaments?: FpgTournamentData[] }>(url);
    } catch {
      completo = false;
      continue;
    }
    if (!file || !Array.isArray(file.tournaments)) continue;
    for (const c of file.tournaments) {
      const fixMeta = (c as { fixMeta?: boolean }).fixMeta !== false;
      const ex = byKey.get(`${c.ccode}-${c.tcode}`);
      if (ex) {
        if (!hasDraws(ex)) ex.draws = c.draws;
        if (fixMeta) {
          if (c.name) ex.name = c.name;
          if (c.date) ex.date = c.date;
          if (c.campo) ex.campo = c.campo;
        }
      } else {
        const pushed = {
          ccode: c.ccode, tcode: c.tcode, name: c.name, date: c.date, draws: c.draws,
          ...(c.campo ? { campo: c.campo } : {}),
        } as FpgTournamentData;
        raw.tournaments.push(pushed);
        byKey.set(`${c.ccode}-${c.tcode}`, pushed);
      }
    }
  }
  return completo;
}

/** Indexa os torneios por `${ccode}-${tcode}`. */
export function indexFpgAdmissionsDraws(file: FpgAdmissionsDrawsFile): Map<string, FpgTournamentData> {
  const m = new Map<string, FpgTournamentData>();
  for (const t of (file.tournaments || [])) {
    m.set(`${t.ccode}-${t.tcode}`, t);
  }
  return m;
}
