/**
 * src/hooks/useRepetentes.ts — carrega as edições anteriores de uma prova (as
 * divisões de cada uma: já em memória ou `loadDivisions`) e devolve o índice dos
 * repetentes (`ui/circuit/repetentes.ts`). Null enquanto carrega, sem edições
 * anteriores ou sem `edicoes`.
 *
 * `fichaDe`: a ficha do Kids 2 de um jogador (a da seta ↗) — junta o mesmo
 * jogador com o nome escrito de outra maneira noutra edição. Tem de ser estável
 * (`useCallback`): o índice refaz-se quando muda, sem voltar a carregar as edições.
 */
import { useEffect, useMemo, useState } from "react";
import { entryDivisions } from "../ui/circuit/pastEditions";
import {
  edicoesAnteriores, repetentesDasEdicoes,
  type EdicaoCarregada, type EdicoesDaProva, type FichaDoJogador, type Repetentes,
} from "../ui/circuit/repetentes";
import type { CircuitDivision } from "../ui/circuit/types";

export function useRepetentes(edicoes: EdicoesDaProva | null | undefined, fichaDe?: FichaDoJogador): Repetentes | null {
  const [st, setSt] = useState<{ src: EdicoesDaProva; carregadas: EdicaoCarregada[] } | null>(null);
  useEffect(() => {
    if (!edicoes) return;
    const anteriores = edicoesAnteriores(edicoes.editions, edicoes.currentId);
    if (!anteriores.length) return;
    let alive = true;
    // Uma edição que não carrega não tem jogadores para cruzar (como na aba
    // «Edições anteriores»); as outras contam na mesma.
    Promise.all(anteriores.map(async (entry) => {
      try { return { entry, divisions: await entryDivisions(entry) }; } catch { return { entry, divisions: [] as CircuitDivision[] }; }
    })).then((carregadas) => { if (alive) setSt({ src: edicoes, carregadas }); });
    return () => { alive = false; };
  }, [edicoes]);
  const carregadas = st && st.src === edicoes ? st.carregadas : null;
  return useMemo(() => (carregadas ? repetentesDasEdicoes(carregadas, fichaDe) : null), [carregadas, fichaDe]);
}
