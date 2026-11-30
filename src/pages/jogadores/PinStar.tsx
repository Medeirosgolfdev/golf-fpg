/**
 * PinStar — a ★ junto do nome na /jogadores. A cor diz porque o jogador está
 * fixado no topo (ver constants/pinnedPlayers.ts): dourada = top 5 do Nacional
 * de Jovens 2026, azul = um dos 5 HCP mais baixos do escalão, verde = as duas,
 * roxa = escolhido à mão (ESCOLHIDOS em pinnedPlayers.ts).
 * Quem não é fixado e tem análise local mantém a ★ cinzenta de sempre.
 * Pedido da Mariana, 30/11/2026: «podes mudar a cor da estrela, conforme se vem
 * do top5 do campeonato nacional ou do top 5 de hcp».
 */
import { PIN_ORIGEM_LABEL, type PinInfo, type PinOrigem } from "../../constants/pinnedPlayers";

const ANALISE = "Análise local disponível";
const CORES: readonly Exclude<PinOrigem, "fixo">[] = ["nacional", "hcp", "ambos", "escolha"];
const LEGENDA: Readonly<Record<Exclude<PinOrigem, "fixo">, string>> = {
  nacional: "Top 5 Nacional 2026",
  hcp: "5 HCP mais baixos",
  ambos: "os dois",
  escolha: "escolhidos",
};

export default function PinStar({ pin, hasAnalysis }: { pin?: PinInfo; hasAnalysis: boolean }) {
  const cor = pin && pin.origem !== "fixo" ? pin.origem : null;
  if (!cor && !hasAnalysis) return null;
  const titulo = [cor ? PIN_ORIGEM_LABEL[cor] : null, hasAnalysis ? ANALISE : null].filter(Boolean).join(" · ");
  return <span title={titulo} className={cor ? `u-ml-4px pin-star-${cor}` : "u-ml-4px u-op-0_6"}>★</span>;
}

/** Legenda das cores, ao lado do botão ⭐. */
export function PinStarLegenda() {
  return (
    <span className="u-d-inline-flex u-ai-center u-gap-8px c-muted u-ws-nowrap">
      {CORES.map(c => (
        <span key={c} title={PIN_ORIGEM_LABEL[c]}>
          <span className={`pin-star-${c}`}>★</span> {LEGENDA[c]}
        </span>
      ))}
    </span>
  );
}
