/**
 * src/pages/fpg/FpgSeparadores.tsx — os separadores do topo da /FPG: Vista
 * (Torneios · Inscrições abertas · Classificações) e, nos Torneios, Série (Todos ·
 * Jovens · Clubes · STO · PJA · Drive). Uma só peça para a FPGPage e para a série
 * Drive (DrivePage, /FPG/drive), que é página à parte para só carregar os dados do
 * Drive quando se abre — as duas mostram a mesma barra (10/12/2026). Cada página
 * diz o que acontece ao clicar.
 */
import TabRow from "../../ui/TabRow";
import { ToolbarSep } from "../../ui/Toolbar";
import { NAV_TO_URL, SERIES_DA_BARRA, urlDaSerie, type FpgNavMode, type SerieDaBarra } from "./routes";

const VISTAS: { key: FpgNavMode; label: string }[] = [
  { key: "torneios",           label: "Torneios" },
  { key: "inscricoes-abertas", label: "🟢 Inscrições abertas" },
  { key: "classificacoes",     label: "🏆 Classificações" },
];

export default function FpgSeparadores({ vista, serie, onVista, onSerie }: {
  vista: FpgNavMode;
  serie: SerieDaBarra;
  onVista: (v: FpgNavMode) => void;
  onSerie: (s: SerieDaBarra) => void;
}) {
  return (<>
    <ToolbarSep />
    {/* Vistas: interruptor segmentado (o mesmo de Campos/Jogadores). */}
    <TabRow ariaLabel="Vista" active={vista}
      tabs={VISTAS.map(v => ({ ...v, href: NAV_TO_URL[v.key] ? `/FPG/${NAV_TO_URL[v.key]}` : "/FPG" }))}
      onChange={onVista} />
    {/* Séries: na mesma barra, a seguir às vistas — só nos Torneios. */}
    {vista === "torneios" && (<>
      <ToolbarSep />
      <TabRow ariaLabel="Série" active={serie}
        tabs={SERIES_DA_BARRA.map(s => ({ ...s, href: urlDaSerie(s.key) }))}
        onChange={onSerie} />
    </>)}
  </>);
}
