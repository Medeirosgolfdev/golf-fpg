/**
 * src/data/drive/useDriveData.ts — os dados do Drive (Drive Tour, Drive Challenge e
 * Circuito Portugal Golf, o antigo AQUAPOR) para a /FPG.
 *
 * Desde 20/12/2026 o Drive é uma série da PRÓPRIA FPGPage (Mariana: «não gosto de como
 * ele está a navegar diferente, tem de ser incluído totalmente no FPG») — até aí era a
 * DrivePage, página à parte. A FPGPage carrega isto sempre: as provas do Drive entram
 * no «Todos» e abrem lá, com o mesmo detalhe da série Drive.
 *
 * Arranque em dois tempos (`loadDriveDataProgressive`): primeiro o ano mais recente,
 * depois os outros (~0,8 MB comprimidos); as inscrições e os draws da FPG
 * (`fpg-admissions-draws-drive.json`) chegam antes do 2.º tempo — são elas que trazem as
 * provas por jogar (as anunciadas de 2027).
 */
import { useEffect, useMemo, useState } from "react";
import type { Tournament } from "../fpgTypes";
import type { DriveData } from "../../ui/driveTypes";
import type { PlayersDB } from "../../ui/tournamentPrimitives";
import type { DataSource } from "../../ui/DataSources";
import type { CircuitEntry } from "../../ui/circuit/types";
import { resolveFedsInTournaments, buildEscLookup } from "../../utils/playerUtils";
import { buildTemporalEscLookup } from "../fpgUtils";
import { useFedBirthdates, useFedGenders } from "../../ui/InscricoesComponents";
import { somaDe } from "../../utils/mathUtils";
import { loadDriveAdmissions, loadDriveDataProgressive, loadDriveEquipas, type DriveEquipasData } from "./driveLoader";
import { attachDriveAdmissions, buildDriveSource, type DriveAdmissionsIndex } from "./driveSource";
import { buildDriveEntries } from "./driveCircuitData";

export interface DriveDados {
  /** Lista crua dos mensais (uma entrada por torneio da FPG). */
  raw: Tournament[];
  /** A mesma com as voltas expandidas (R1/R2/Resumo) — Época, escalões, anos. */
  data: DriveData | null;
  pdb: PlayersDB;
  /** Ainda sem o 1.º tempo dos mensais. */
  loading: boolean;
  /** Já com todos os anos. */
  allLoaded: boolean;
  error: string | null;
  /** As inscrições/draws da FPG já chegaram (com elas, as provas por jogar). */
  admissionsReady: boolean;
  /** Todos os torneios (resultados + por jogar, com inscrições), sem filtros. */
  allSrc: Tournament[];
  /** Pool integral das «Edições anteriores» e da «Época» (todos os anos, séries, zonas). */
  editionsPool: CircuitEntry[];
  escLookup: ReturnType<typeof buildEscLookup>;
  temporalEscLookup: ReturnType<typeof buildTemporalEscLookup>;
  fedBirthdates: Map<string, string>;
  fedGenders: Map<string, "M" | "F">;
  /** Classificação por equipas (zonas) das Finais, por «ccode-tcode». */
  equipasIdx: Record<string, DriveEquipasData | null>;
  /** Ficheiros lidos (painel de fontes). */
  sources: DataSource[];
}

export function useDriveData(): DriveDados {
  const [data, setData] = useState<DriveData | null>(null);
  const [pdb, setPdb] = useState<PlayersDB>({});
  const [loading, setLoading] = useState(true);
  const [allLoaded, setAllLoaded] = useState(false);
  const [admDrawsIdx, setAdmDrawsIdx] = useState<DriveAdmissionsIndex>(new Map());
  const [raw, setRaw] = useState<Tournament[]>([]);
  const [admissionsMeta, setAdmissionsMeta] = useState<DataSource[]>([]);
  const [monthlyMeta, setMonthlyMeta] = useState<DataSource[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [equipasIdx, setEquipasIdx] = useState<Record<string, DriveEquipasData | null>>({});
  // Nascimento/sexo dos federados fora do players.json curado.
  const fedBirthdates = useFedBirthdates();
  const fedGenders = useFedGenders();

  useEffect(() => {
    let alive = true;
    // Inscrições e draws da FPG (uma vez), por ccode-tcode. Os restantes meses só se
    // pedem depois delas: são elas que abrem o torneio certo (decisão B).
    const adm = loadDriveAdmissions().then(({ idx, meta }) => {
      if (!alive) return;
      if (meta.status === "loaded") setAdmDrawsIdx(idx);
      setAdmissionsMeta([meta]);
    });
    loadDriveDataProgressive(({ raw: rawTournaments, tournaments: allTourns, meta, players: pp }, complete) => {
      if (!alive) return;
      setMonthlyMeta(meta);
      setRaw(rawTournaments);
      const driveData: DriveData = {
        lastUpdated: "",
        source: "scoring.datagolf.pt",
        totalTournaments: allTourns.length,
        totalPlayers: somaDe(allTourns, t => t.playerCount),
        totalScorecards: 0,
        tournaments: allTourns,
      };
      setData(driveData); setPdb(pp); setLoading(false); setAllLoaded(complete);
      // Fed por nome (mexe nos jogadores) só depois do 1.º desenho.
      setTimeout(() => {
        if (!alive) return;
        resolveFedsInTournaments(driveData.tournaments, pp);
        setData({ ...driveData });
      }, 0);
    }, adm).catch(e => { if (alive) { setError(e.message); setLoading(false); } });
    // Equipas das Finais: opcional (sem o ficheiro não há o separador «Equipas»).
    loadDriveEquipas().then((d) => { if (alive && d) setEquipasIdx(d); });
    return () => { alive = false; };
  }, []);

  // Inscrições/draws pendurados nos torneios + as provas por jogar (sintéticas).
  const allSrc = useMemo(() => {
    if (raw.length === 0) return [];
    attachDriveAdmissions(raw, admDrawsIdx);
    return buildDriveSource(raw, admDrawsIdx);
  }, [raw, admDrawsIdx]);
  const editionsPool = useMemo(() => (raw.length === 0 ? [] : buildDriveEntries(raw)), [raw]);
  const escLookup = useMemo(() => buildEscLookup(pdb, data?.tournaments ?? []), [pdb, data]);
  // fedCode → Map<ano, escalão>, dos torneios Challenge de cada ano.
  const temporalEscLookup = useMemo(() => buildTemporalEscLookup(data?.tournaments ?? []), [data]);
  const sources = useMemo(() => [...monthlyMeta, ...admissionsMeta], [monthlyMeta, admissionsMeta]);

  return {
    raw, data, pdb, loading, allLoaded, error,
    admissionsReady: admissionsMeta.length > 0,
    allSrc, editionsPool, escLookup, temporalEscLookup, fedBirthdates, fedGenders, equipasIdx, sources,
  };
}
