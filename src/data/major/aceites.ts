/**
 * aceites.ts — Lista de aceites/inscritos de uma prova de FORA, publicada antes
 * de haver draw ou resultados, no formato das inscrições da FPG: a aba
 * «Inscrições» do TournamentDetail (AdmissionsTab) e o field do Scout.
 *
 * Uma só peça para todas as fontes (Doral/GolfGenius, BlueGolf…).
 */
import type { FpgAdmissions, FpgAdmissionPlayer } from "../nacional2026Loader";
import { isPtCountry } from "../../utils/flagUtils";
import { sexoDaProva } from "../../utils/tournamentSex";

/** Jogador de uma lista de aceites: nome («Nome Apelido») e país ISO-2 (vazio
 *  quando a fonte não diz ou traz um país que não se reconhece). `juniorId`: a
 *  ficha do Kids 2, quando a lista a liga à mão (nome escrito de outra maneira
 *  do que nos resultados — ex. «Miroslav» × «Miroslavs Bogdanovs», 10/12/2026). */
export interface Aceite { name: string; country: string; juniorId?: string | null }

/** Aceites de um escalão → inscrições. Lista vazia → undefined (a aba não aparece).
 *  `titulo` é o rótulo da lista («Aceites», «Inscritos»). */
export function aceitesParaInscricoes(
  categoria: string,
  aceites: Aceite[] | undefined,
  publicada?: string | null,
  titulo = "Aceites",
): FpgAdmissions | undefined {
  if (!aceites?.length) return undefined;
  const sex = sexoDaProva(categoria);
  const players = aceites.map((a, i): FpgAdmissionPlayer => ({
    pos: i + 1, fed: null, nome: a.name, clube: null, hcp: null, vac: null, dataInscricao: null,
    status: "confirmed", country: a.country || null, escalao: categoria,
    ...(sex ? { sex } : {}),
    ...(isPtCountry(a.country) ? { isPortuguese: true } : {}),
    ...(a.juniorId ? { juniorId: a.juniorId } : {}),
  }));
  return {
    name: `${titulo} — ${categoria}`,
    ...(publicada ? { date: publicada } : {}),
    totalInscritos: players.length,
    reservas: 0,
    players,
  };
}
