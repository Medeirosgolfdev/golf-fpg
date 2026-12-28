/**
 * KIDS2Page.tsx — rebuild canonical-first.
 *
 * Layout:
 *   - Toolbar global (SidebarToggle + título + DataSourcesChip + filtros)
 *   - Sidebar (master-detail) com search + lista por país
 *   - Painel direito (PlayerProfile)
 */

import { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useJuniorsCanonical, normName } from "./kids2/data";
import type { CanonicalData } from "./kids2/data";
import Sidebar from "./kids2/Sidebar";
import PlayerProfile from "./kids2/PlayerProfile";
import Kids2SubNav from "./kids2/Kids2SubNav";
import EmptyState from "../ui/EmptyState";
import LoadingState from "../ui/LoadingState";
import { ToolbarSep } from "../ui/Toolbar";
import SidebarToggle from "../ui/SidebarToggle";
import { DataSourcesChip } from "../ui/DataSources";
import { useMasterDetail } from "../hooks/useMasterDetail";
import { usePasswordGate } from "../hooks/usePasswordGate";
import PasswordGate from "../ui/PasswordGate";
import MasterDetail from "../ui/MasterDetail";
import ClearButton from "../ui/ClearButton";
import { toggleSet } from "../utils/mathUtils";

export type Kids2SourceKey = "uskids" | "fpg" | "rfeg" | "fcg" | "ffgolf" | "wjgc" | "eowagr" | "doral" | "fm" | "england" | "gjgl" | "fsga" | "uajt" | "uaworlds" | "mexnacional" | "coc" | "reidtrophy" | "evianjc" | "faldomadeira" | "faldo" | "icopa" | "interzonas" | "avtrophy" | "job" | "ebtc2" | "egtc" | "elg" | "eym" | "ejo" | "ejt" | "egr" | "optimist" | "hjgt" | "dgv" | "swissgolf" | "rbgf" | "baltico" | "sgf" | "dgu" | "ngf" | "sgl" | "stars5" | "oegv" | "scottishgolf" | "irlanda" | "fig" | "ggcondados";

const SOURCE_PILLS: { key: Kids2SourceKey; label: string }[] = [
  { key: "uskids", label: "USKids" },
  { key: "fpg", label: "FPG" },
  { key: "rfeg", label: "RFEG" },
  { key: "fcg", label: "FCG" },
  { key: "ffgolf", label: "FFG" },
  { key: "wjgc", label: "WJGC" },
  { key: "eowagr", label: "EOWAGR" },
  { key: "doral", label: "Doral" },
  { key: "fm", label: "Future Masters" },
  { key: "england", label: "England" },
  { key: "gjgl", label: "GJGL" },
  { key: "fsga", label: "FSGA" },
  { key: "uajt", label: "Under Armour" },
  { key: "uaworlds", label: "UA Worlds" },
  { key: "mexnacional", label: "México" },
  { key: "coc", label: "Champion of Champions" },
  { key: "reidtrophy", label: "Reid Trophy" },
  { key: "evianjc", label: "Evian JC" },
  { key: "faldomadeira", label: "Faldo Madeira" },
  { key: "faldo", label: "Faldo Europa" },
  { key: "optimist", label: "Optimist" },
  { key: "hjgt", label: "HJGT" },
  { key: "dgv", label: "DGV" },
  { key: "swissgolf", label: "Swiss Golf" },
  { key: "rbgf", label: "RBGF Bélgica" },
  { key: "baltico", label: "Bálticos" },
  { key: "sgf", label: "SGF Suécia" },
  { key: "dgu", label: "DGU Dinamarca" },
  { key: "ngf", label: "NGF Noruega" },
  { key: "sgl", label: "Golfliitto" },
  { key: "stars5", label: "5 Stars Polónia" },
  { key: "oegv", label: "ÖGV Áustria" },
  { key: "scottishgolf", label: "Scottish Golf" },
  { key: "irlanda", label: "Golf Ireland" },
  { key: "fig", label: "FIG" },
  { key: "ggcondados", label: "Condados ENG" },
  { key: "icopa", label: "Bobby Díaz" },
  { key: "interzonas", label: "Interzonas" },
  { key: "avtrophy", label: "BEL U14" },
  { key: "job", label: "JOB" },
  { key: "ebtc2", label: "ETC Boys" },
  { key: "egtc", label: "ETC Girls" },
  { key: "elg", label: "ETC Ladies" },
  { key: "eym", label: "Young Masters" },
  { key: "ejo", label: "EST Jr Open" },
  { key: "ejt", label: "EST Jr Tour" },
  { key: "egr", label: "EGR" },
];

/**
 * Resolve qualquer chave (id canónico, memberId USKids, fed FPG ou nome) para o
 * juniorId canónico. Ordem: id directo → memberId → fed → normName+aliases.
 * É o "back-end" único das ligações /kids2 — o kidsUrl() constrói o link, isto
 * desfá-lo. Devolve null se não houver ficha correspondente.
 */
function resolveToId(data: CanonicalData, raw: string): string | null {
  const key = (raw || "").trim();
  if (!key) return null;
  if (data.juniorById.has(key)) return key;
  const byMember = data.juniorByUskidsMember.get(key);
  if (byMember) return byMember.id;
  const byFed = data.juniorByFpgFed.get(key);
  if (byFed) return byFed.id;
  const byName = data.juniorByNormName.get(normName(key));
  if (byName && byName.length > 0) return byName[0].id;
  return null;
}

export default function KIDS2Page() {
  const { unlocked, unlock } = usePasswordGate();
  if (!unlocked) return <PasswordGate onUnlock={unlock} />;
  return <KIDS2PageContent />;
}

function KIDS2PageContent() {
  const status = useJuniorsCanonical();
  const params = useParams<{ juniorId?: string }>();
  const navigate = useNavigate();
  const md = useMasterDetail(true);

  const [countryFilter, setCountryFilter] = useState<string>("");
  const [activeSources, setActiveSources] = useState<Set<Kids2SourceKey>>(new Set());
  const [onlyVsManuel, setOnlyVsManuel] = useState(false);
  const [onlyWins, setOnlyWins] = useState(false);

  const toggleSource = (k: Kids2SourceKey) => {
    setActiveSources((prev) => toggleSet(prev, k));
  };

  const clearFilters = () => {
    setActiveSources(new Set());
    setOnlyVsManuel(false);
    setOnlyWins(false);
  };

  const location = useLocation();

  // Resolver único e robusto de qualquer forma de apontar para uma ficha kids2:
  //   - hash /kids2#{memberId|fed|nome}   (linkers do site — via kidsUrl())
  //   - path /kids2/{id canónico}          (forma preferida)
  //   - path /kids2/{memberId|fed|nome}    (stale/alias ou link directo por chave forte)
  // O HASH TEM PRECEDÊNCIA: garante que uma navegação same-tab de uma ficha para
  // outra (#hash) troca mesmo quando params.juniorId antigo continua no path.
  // Sem isto (o bug antigo era `if (params.juniorId) return`), o hash era ignorado.
  useEffect(() => {
    if (status.kind !== "ready") return;
    const data = status.data;
    const raw = typeof window !== "undefined" ? window.location.hash.replace(/^#/, "") : "";
    if (raw) {
      const rid = resolveToId(data, decodeURIComponent(raw)) ?? resolveToId(data, raw);
      if (rid) { navigate(`/kids2/${rid}`, { replace: true }); return; }
    }
    // Sem hash: validar/reparar o path param (id stale, ou chave forte crua).
    if (params.juniorId && !data.juniorById.has(params.juniorId)) {
      const rid = resolveToId(data, params.juniorId);
      if (rid && rid !== params.juniorId) navigate(`/kids2/${rid}`, { replace: true });
    }
  }, [status, params.juniorId, navigate, location.hash, location.key]);

  if (status.kind === "loading") return <LoadingState />;
  if (status.kind === "error") return <EmptyState size="md" message={`Falhou carregar canónicos: ${status.error}`} />;

  const data = status.data;
  const manuel = data.manuel;
  const selectedId = params.juniorId || manuel?.id;
  const selected = selectedId ? data.juniorById.get(selectedId) : null;

  const handleSelect = (id: string) => {
    navigate(`/kids2/${id}`, { replace: true });
    md.onSelect();
  };

  const hasActiveFilter = activeSources.size > 0 || onlyVsManuel || onlyWins;

  return (
    <div className="tourn-layout">
      {/* ── Barra de navegação única do KIDS2 (mesma em todas as sub-páginas) ──
          Os filtros/contagem vão como children e só aparecem aqui (página
          principal); nas sub-páginas a barra mostra só a navegação. */}
      <Kids2SubNav leading={<SidebarToggle open={md.open} onToggle={md.toggle} backLabel="Lista" />}>
        <DataSourcesChip sources={data.sources} />
        <ToolbarSep />
        <span className="toolbar-meta shrink-0 u-fs-fs-10 u-c-color-good-dark u-fw-700">
          {data.juniors.length} juniors · {data.tournaments.length} torneios · ✓
        </span>
        <ToolbarSep />
        {/* Pills de fonte */}
        <span className="u-fs-fs-10 u-fw-700 u-c-text-3 u-ls-0_4px u-tt-uppercase u-fsh-0">
          Fonte
        </span>
        {SOURCE_PILLS.map((p) => {
          const active = activeSources.has(p.key);
          return (
            <button
              key={p.key}
              className={`${"tourn-tab tourn-tab-sm" + (active ? " active" : " tourn-tab-muted")} u-fsh-0`}

              onClick={() => toggleSource(p.key)}
              title={`Filtrar: ${p.label}`}
            >
              {p.label}
            </button>
          );
        })}
        <ToolbarSep />
        <button
          className={`${"tourn-tab tourn-tab-sm" + (onlyVsManuel ? " active" : " tourn-tab-muted")} u-fsh-0`}

          onClick={() => setOnlyVsManuel((v) => !v)}
          title="Só rivais que cruzaram com Manuel"
          disabled={!manuel}
        >
          ⚔️ vs Manuel
        </button>
        <button
          className={`${"tourn-tab tourn-tab-sm" + (onlyWins ? " active" : " tourn-tab-muted")} u-fsh-0`}

          onClick={() => setOnlyWins((v) => !v)}
          title="Só rivais com pelo menos 1 vitória"
        >
          🏆 c/ vitórias
        </button>
        {hasActiveFilter && (
          <ClearButton onClick={clearFilters} />
        )}
      </Kids2SubNav>

      {/* ── Layout master-detail ── */}
      <MasterDetail md={md} sidebar={<>
          <Sidebar
            data={data}
            selectedId={selectedId || null}
            onSelect={handleSelect}
            countryFilter={countryFilter}
            onCountryFilterChange={setCountryFilter}
            activeSources={activeSources}
            onlyVsManuel={onlyVsManuel}
            onlyWins={onlyWins}
          />
      </>}>
          {selected ? (
            <PlayerProfile key={selected.id} data={data} junior={selected} />
          ) : (
            <EmptyState size="md" message="Selecciona um rival na barra lateral." />
          )}
      </MasterDetail>
    </div>
  );
}
