/**
 * src/hooks/useRepetentes.ts — carrega as edições anteriores de uma prova (as
 * divisões de cada uma: já em memória ou `loadDivisions`) e devolve o índice dos
 * repetentes (`ui/circuit/repetentes.ts`). Null enquanto carrega, sem edições
 * anteriores ou sem `edicoes`.
 */
import { useEffect, useState } from "react";
import { entryDivisions } from "../ui/circuit/pastEditions";
import { edicoesAnteriores, repetentesDasEdicoes, type EdicoesDaProva, type Repetentes } from "../ui/circuit/repetentes";
import type { CircuitDivision } from "../ui/circuit/types";

export function useRepetentes(edicoes: EdicoesDaProva | null | undefined): Repetentes | null {
  const [st, setSt] = useState<{ src: EdicoesDaProva; fn: Repetentes } | null>(null);
  useEffect(() => {
    if (!edicoes) return;
    const anteriores = edicoesAnteriores(edicoes.editions, edicoes.currentId);
    if (!anteriores.length) return;
    let alive = true;
    // Uma edição que não carrega não tem jogadores para cruzar (como na aba
    // «Edições anteriores»); as outras contam na mesma.
    Promise.all(anteriores.map(async (entry) => {
      try { return { entry, divisions: await entryDivisions(entry) }; } catch { return { entry, divisions: [] as CircuitDivision[] }; }
    })).then((carregadas) => { if (alive) setSt({ src: edicoes, fn: repetentesDasEdicoes(carregadas) }); });
    return () => { alive = false; };
  }, [edicoes]);
  return st && st.src === edicoes ? st.fn : null;
}
