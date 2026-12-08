/** Botão que copia o endereço desta vista (com os filtros e a prova aberta). */
import { useState } from "react";

export default function CopiarLink({ texto = "🔗 Copiar link", className = "tourn-tab tourn-tab-sm" }: { texto?: string; className?: string }) {
  const [feito, setFeito] = useState(false);
  const copiar = () => {
    const url = window.location.href;
    const ok = () => { setFeito(true); window.setTimeout(() => setFeito(false), 1800); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(ok, () => window.prompt("Copia o link:", url));
    else window.prompt("Copia o link:", url);
  };
  return <button type="button" className={className} onClick={copiar}>{feito ? "✓ Link copiado" : texto}</button>;
}
