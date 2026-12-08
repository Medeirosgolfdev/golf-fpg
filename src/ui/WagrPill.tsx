/** Pill «WAGR»: a prova conta para o ranking mundial amador. A mesma nas cartas da /major
 *  (CircuitShell) e no calendário. `power` = força do evento no WAGR, mostrada na dica. */
export default function WagrPill({ power }: { power?: number }) {
  const dica = power != null ? `Conta para o WAGR — força ${power}` : "Conta para o WAGR";
  return <span className="p p-sm p-wagr" title={dica}>WAGR</span>;
}
