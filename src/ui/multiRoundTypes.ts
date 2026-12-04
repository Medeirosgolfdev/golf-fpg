/**
 * multiRoundTypes.ts — tipos e constantes do MultiRoundLeaderboard
 * Separados do componente para evitar conflitos de Fast Refresh.
 */
import type React from "react";
import type { PlayerFilter } from "../data/fpgTypes";
export type { PlayerFilter };

export interface MRRound {
  roundKey?: string;
  label?: string;
  gross: number | null;
  toPar?: number | null;
  pts?: number | null;
  scorecardId?: string | null;
  /** Par da ronda (usado para calcular ±par por ronda) */
  parPerRound?: number;
  /** Buracos jogados numa volta A DECORRER («·14b» ao lado do gross); sem ele, a volta acabou. */
  buracos?: number | null;
  /** Scoring Differential */
  sd?: number | null;
  /** Contadores de score */
  eagles?: number;
  birdies?: number;
  pars?: number;
  bogeys?: number;
}

export interface MultiRoundRow {
  /** Chave única para React key */
  key?: string;
  name: string;
  fed?: string;
  fedCode?: string;
  toPar: number | null;
  gross: number | null;
  pos: number;
  rounds: MRRound[];
  esc?: string;
  tee?: string;
  teeName?: string;
  sex?: string;
  /** Data de nascimento (ISO "YYYY-MM-DD" ou "DD/MM/YYYY"). Alimenta as colunas Nasc./Idade. */
  dob?: string | null;
  /** Só o ano (fonte sem data completa). */
  birthYear?: number | null;
  /** Ano ESTIMADO (mais antigo / mais recente; null = em aberto) e a nota — a vermelho (BirthCells). */
  birthYearEst?: number | null;
  birthYearEstMax?: number | null;
  /** Idade lida na fonte numa data (GolfGenius) — ver BirthCells. */
  idadeLida?: { idade: number; data: string } | null;
  estNote?: string | null;
  /** Idade pré-calculada pelo adapter (à data do torneio). Preferida sobre recalcular
   *  por dob, para a coluna Idade ser CONSISTENTE com as tabs R1/R2/R3. */
  age?: number | null;
  club?: string;
  hcp?: number | null;
  /** Soma de todos os pars das rondas (para calcular ±par total) */
  parTotal?: number;
  /** Linha de destaque (Manuel) */
  isHighlighted?: boolean;
  /** Linha de destaque PT (verde néon) — usado em páginas internacionais. */
  isPortuguese?: boolean;
  /** Jogador incompleto (não jogou todas as rondas) */
  isIncomplete?: boolean;
  /** Jogador desistiu */
  isWD?: boolean;
  /** Eliminado no cut (rondas completas mas <maxR) -- distinto de desistente */
  isCut?: boolean;
  /** Emoji de bandeira pré-renderizado (para páginas sem playersDB) */
  countryFlag?: string;
}

export interface ExtraColumn<R = MultiRoundRow & { _pos?: number | null }> {
  /** Conteúdo do header */
  header: React.ReactNode;
  /** Classe CSS do th/td */
  className?: string;
  /** Classe extra só do th (largura, alinhamento, padding do cabeçalho). */
  headerClassName?: string;
  /** Renderizar célula para cada linha */
  cell: (row: R, idx: number) => React.ReactNode;
  /** Valor para ordenar pela coluna (clique no cabeçalho). Sem ele a coluna não ordena. */
  sortValue?: (row: R) => number | string | null | undefined;
}

/** Filtro vazio (estado inicial / botão "limpar"). */
export const EMPTY_FILTER: PlayerFilter = { name: "", escs: [], tees: [], club: "", sex: "", birthYears: [] };
