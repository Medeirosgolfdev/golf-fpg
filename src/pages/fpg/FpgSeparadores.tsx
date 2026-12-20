/**
 * src/pages/fpg/FpgSeparadores.tsx — os separadores do topo da /FPG: Vista
 * (Torneios · Inscrições abertas · Classificações) e, nos Torneios, Série (Todos ·
 * Jovens · Clubes · STO · PJA · Drive). A página diz o que acontece ao clicar.
 */
import TabRow from "../../ui/TabRow";
import { ToolbarSep } from "../../ui/Toolbar";
import { NAV_TO_URL, SERIES_DA_BARRA, urlDaSerie, type FpgNavMode, type SeriesKey } from "./routes";

const VISTAS: { key: FpgNavMode; label: string }[] = [
  { key: "torneios",           label: "Torneios" },
  { key: "inscricoes-abertas", label: "🟢 Inscrições abertas" },
  { key: "classificacoes",     label: "🏆 Classificações" },
];

export default function FpgSeparadores({ vista, serie, onVista, onSerie }: {
  vista: FpgNavMode;
  serie: SeriesKey;
  onVista: (v: FpgNavMode) => void;
  onSerie: (s: SeriesKey) => void;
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
