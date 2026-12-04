/**
 * NomeNaTabela.tsx — o nome de um jogador nas tabelas de cartões: a volta (`ScorecardLB`) e os
 * Scorecards (`AllRoundsScorecardLB`). UMA peça para as duas (04/12/2026, ela: «aqui nos
 * scorecards não está a mostrar a bandeira junto ao nome porque? nem os portugueses destacados»):
 * os Scorecards escreviam o nome à mão, sem a bandeira, o sexo e a seta do Kids 2 do `TournPName`,
 * e não diziam à tabela quem é português. O código é o que estava na volta, mudado para aqui.
 */
import React from "react";
import type { Player, ScorecardOptions } from "../data/fpgTypes";
import { flag as flagOf, nomePais } from "../utils/flagUtils";
import { semBandeira } from "../utils/clubePais";
import SexBadge from "./SexBadge";
import { isManuel, TournPName, type PlayersDB } from "./tournamentPrimitives";

/** O destaque da linha: o Manuel (verde) ganha ao português (`_isPortuguese`, que o construtor
 *  da prova marca nas provas de fora — `isPtCountry`). */
export function destaqueDaLinha(p: Player): { isManuel: boolean; isPortuguese: boolean } {
  const manuel = isManuel(p);
  return { isManuel: manuel, isPortuguese: !manuel && !!p._isPortuguese };
}

export interface OpcoesDoNome {
  playersDB: PlayersDB;
  /** Os «clubes» da prova são todos países (`clubesSaoPaises`): a bandeira vem do «clube». */
  clubesSaoPaises: boolean;
  /** `noPlayerLink` e `nameDecorator` das opções da tabela. */
  noPlayerLink?: ScorecardOptions["noPlayerLink"];
  nameDecorator?: ScorecardOptions["nameDecorator"];
}

/** O conteúdo da célula do nome: bandeira, nome (ficha, seta ↗ do Kids 2), sexo e, a quem veio de
 *  um torneio simultâneo, a marca «⚠ Abs». */
export function nomeNaTabela(p: Player, o: OpcoesDoNome): React.ReactNode {
  const sex = (p as any)._sex as ("M" | "F" | null | undefined);
  const noLink = o.noPlayerLink === true;
  // Em RFEG (noPlayerLink), licenças espanholas não correspondem a fed codes
  // FPG — render plain text para não criar link /jogadores/{fed} inútil.
  const baseInner = noLink ? (
    // Mesma classe que TournPName usa noutras páginas (.tourn-pname =
    // font-weight 700) — sem isto os nomes RFEG ficavam normais enquanto
    // os das vistas Resumo/Inscritos e das outras páginas são bold.
    <span className="tourn-pname">{p.name}</span>
  ) : (
    <TournPName
      name={p.name}
      fedCode={p.fedCode}
      playersDB={o.playersDB}
      highlight={isManuel(p)}
      // O país do «clube» vai para DENTRO do nome: o TournPName desenha UMA
      // bandeira (a da ficha do Kids 2 ou esta). Pô-la também aqui fora dava
      // duas bandeiras a quem tem ficha (USKids, 20/11/2026).
      country={o.clubesSaoPaises ? semBandeira(p.club) || undefined : undefined}
      // O sexo também vai para DENTRO: o TournPName já desenha o seu badge
      // (o da ficha ou este). Pô-lo também aqui fora dava dois «F» (04/12/2026).
      sex={sex === "M" || sex === "F" ? sex : undefined}
    />
  );
  // Bandeira ANTES do nome só no ramo `noLink` (RFEG/LGS: um <span> nu; a
  // fonte marca o país em `_country` ou no «clube»). No ramo com TournPName
  // a bandeira vem SEMPRE de lá (o país do «clube» vai-lhe por prop).
  // ⚠ Aqui os PORTUGUESES levam bandeira também. Na maior parte da app PT
  // é o default e a bandeira seria ruído; num torneio estrangeiro é o
  // contrário — é a razão de se olhar para a lista. A linha continua
  // destacada (`_isPortuguese`); as duas coisas somam-se.
  const ccFonte = (p as { _country?: string | null })._country;
  const cc = noLink ? (ccFonte || (o.clubesSaoPaises ? semBandeira(p.club) || null : null)) : null;
  const withFlag = cc ? (
    <span className="u-d-inline-flex u-ai-center u-gap-4px">
      <span aria-label={nomePais(cc) || cc} title={nomePais(cc) || cc}>{flagOf(cc)}</span>
      {baseInner}
    </span>
  ) : baseInner;
  // Pill de sexo após o nome (só renderiza se _sex foi injectado pelo
  // adapter da página — RFEG/intl). Usa SexBadge (NUNCA texto/símbolo Unicode).
  const decorated = noLink && (sex === "M" || sex === "F") ? (
    <span className="u-d-inline-flex u-ai-center u-gap-4px">
      {withFlag}
      <SexBadge sex={sex} />
    </span>
  ) : withFlag;
  // ⚠ O `nameDecorator` das paginas de circuito (TournamentDetail, MajorPage)
  // serve so para acrescentar a seta ↗ do kids2 -- e o <TournPName> acima
  // JA a desenha. Aplica-lo aos dois punha DUAS setas em cada linha (o
  // mesmo bug que o comentario em tournamentPrimitives.tsx ja descreve). So no
  // ramo `noLink` (RFEG), onde o nome e um <span> simples sem TournPName, e que
  // a seta tem de vir daqui.
  //
  // Nunca se perde uma seta com isto: o TournPName resolve por juniorId,
  // kidsHash E KidsLinkCtx, enquanto o <KidsLink> do decorator so le o
  // KidsLinkCtx -- e portanto um SUBCONJUNTO do que o TournPName ja cobre.
  const base: React.ReactNode = o.nameDecorator && noLink
    ? o.nameDecorator(p.name, decorated)
    : decorated;
  // Marker para jogadores acrescentados de torneio simultâneo (ex: Sub 12
  // que jogou no Absoluto). _absolutoNote dá o tooltip completo.
  if (!(p as any)._fromAbsoluto) return base;
  return (
    <span className="u-d-inline-flex u-ai-center u-gap-4px u-fwr-wrap">
      {base}
      <span title={(p as any)._absolutoNote || "Jogou em torneio simultâneo"}
        className="u-fs-fs-9 u-lh-1_4 u-p-1px-6px u-br-radius-lg u-bg-var-bg-warn-subtle-fef3c7 u-c-color-warn-dark u-bd-1px-solid-color-warn u-cur-help u-fw-700 u-ws-nowrap">⚠ Abs</span>
    </span>
  );
}
