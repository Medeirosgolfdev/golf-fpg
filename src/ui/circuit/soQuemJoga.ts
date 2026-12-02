/**
 * «✓ Só quem joga» — o filtro do CircuitShell que esconde quem NÃO vai jogar a
 * prova: a lista de espera (`status: "reserva"`; nas listas de convocados, os
 * «por inscrever») e quem se desinscreveu (`status: "desistente"`, que FICA nas
 * listas marcado — regra de 30/11/2026, `data/desistentes.ts`). Pedido da
 * Mariana a 02/12/2026: «coloca filtro no circuit shell para poder ocultar os que
 * não vão participar (lista de espera e desinscritos)».
 *
 * Uma só regra (`naoVaiJogar`) para a tabela das Inscrições (`AdmissionsTab`, que
 * lê o interruptor pelo contexto — chega-lhe pelos dois caminhos: a aba do shell
 * e a do TournamentDetail) e para o field do Scout (`currentField`, que já os
 * deixava de fora). O Manuel fica sempre: é por ele que se olha para a lista.
 */
import { createContext } from "react";
import { isManuel } from "../../constants/manuel";

/** Ligado no CircuitShell → as Inscrições escondem lista de espera e desistentes. */
export const SoQuemJogaCtx = createContext(false);

/** Inscrito que não vai jogar: em lista de espera ou desinscrito (nunca o Manuel). */
export function naoVaiJogar(p: { status?: string | null; nome?: string | null; fed?: string | null }): boolean {
  return (p.status === "reserva" || p.status === "desistente")
    && !isManuel({ name: p.nome ?? "", fed: p.fed ?? undefined });
}
