/**
 * usePasswordGate — Hook partilhado para o padrão de password gate
 *
 * Usado em BJGTPage, DORALPage, KIDSPage, CalendarioPage, BJGTAnalysisPage (a DrivePage, que
 * também o usava, passou a série da /FPG a 20/12/2026, sem senha)
 */
import { useState } from "react";
import { isCalUnlocked } from "../utils/authConstants";

export function usePasswordGate() {
  const [unlocked, setUnlocked] = useState(() => {
    try { return isCalUnlocked(); } catch { return false; }
  });
  return { unlocked, unlock: () => setUnlocked(true) };
}
