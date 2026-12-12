/**
 * fpgEventos.ts — a página de cada prova no calendário da FPG (competicoes.fpg.pt) e os
 * Termos da Competição, pelo `{ccode}-{tcode}` do torneio (12/12/2026).
 *
 * O índice `public/data/fpg-eventos.json` é gerado por `scripts/build-fpg-eventos.js`
 * (workflow `update-fpg-eventos.yml`): cada página de evento lista, na secção
 * «Inscrições», um link do scoring por quadro (`club`, `tourn`, `ack`). O
 * TournamentDetail junta daqui «🏆 página no calendário da FPG» e «📋 Termos da
 * Competição» aos links da prova, e o ack das inscrições.
 *
 * A FPG reutiliza tcodes entre anos: além do clube e do tcode, a data do torneio tem de
 * cair dentro do evento (com uma folga de 7 dias); sem data, só vale se for o único.
 */
import { diaIso, diasEntre } from "../utils/dias";

export interface FpgEventoTorneio {
  ccode: string;
  tcode: string;
  /** Texto do link na página do evento — o quadro («Sub 14 H»). */
  rotulo: string | null;
  ackInscricoes: string | null;
}

export interface FpgEvento {
  url: string;
  titulo: string;
  inicio: string | null;
  fim: string | null;
  termos: string | null;
  torneios: FpgEventoTorneio[];
}

export interface FpgEventosFile {
  generatedAt: string;
  eventos: FpgEvento[];
}

export const FPG_EVENTOS_URL = "/data/fpg-eventos.json";

const FOLGA_DIAS = 7;

export interface EventoDoTorneio {
  evento: FpgEvento;
  torneio: FpgEventoTorneio;
}

/** O evento da FPG de um torneio, ou null. */
export function eventoDoTorneio(
  file: FpgEventosFile | null | undefined,
  ccode: string | null | undefined,
  tcode: string | null | undefined,
  data?: string | null,
): EventoDoTorneio | null {
  if (!file?.eventos?.length || !ccode || !tcode) return null;
  const cc = String(ccode).padStart(3, "0");
  const tc = String(tcode).replace(/_R\d+$|_Total$/, "");
  const candidatos: EventoDoTorneio[] = [];
  for (const evento of file.eventos) {
    const torneio = evento.torneios.find((t) => t.ccode === cc && t.tcode === tc);
    if (torneio) candidatos.push({ evento, torneio });
  }
  const dia = diaIso(data);
  if (!dia) return candidatos.length === 1 ? candidatos[0] : null;
  return candidatos.find(({ evento }) => {
    const desdeInicio = diasEntre(evento.inicio, dia);
    const ateFim = diasEntre(dia, evento.fim ?? evento.inicio);
    return desdeInicio != null && ateFim != null && desdeInicio >= -FOLGA_DIAS && ateFim >= -FOLGA_DIAS;
  }) ?? null;
}

/** Os links do evento para a barra da prova (página e Termos). */
export function linksDoEvento(e: EventoDoTorneio | null): Array<{ label: string; url: string; icon: string }> {
  if (!e) return [];
  const out = [{ label: "página no calendário da FPG", url: e.evento.url, icon: "🏆" }];
  if (e.evento.termos) out.push({ label: "Termos da Competição", url: e.evento.termos, icon: "📋" });
  return out;
}
