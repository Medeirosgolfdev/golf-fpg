# kids2 — KIDSdataLoader e agregador de juniores — parte 1 de 4

> Parte de [kids2-agregador.md](../kids2-agregador.md), dividido a 02/12/2026 (`9bf1e5d6`) para caber numa leitura do Claude (nenhum ficheiro passa de 30 KB). O índice das partes está nesse ficheiro.

## KIDSdataLoader — Arquitectura do loader de rivais

O `KIDSdataLoader.ts` era o loader central da KIDSPage (removida 2026-08-06); hoje o consumidor principal é o `kids2/NextTournaments.tsx` (`buildAutoRivals` → `useFieldRivaisData` + CircuitShell, `kids2/nextCircuit.tsx`). Exporta `buildAutoRivals()`, `normName()`, `getScorecards()`, `uskTournNames` (Map) e `uskFieldSizes` (Map).

### Só lê o canónico do agregador (verificado 2026-09-15)

O `KIDSdataLoader.ts` (~580 linhas) já **não** lê os ficheiros de cada circuito.
Carrega só os 3 ficheiros do agregador — `juniors.json`,
`juniors-tournaments.json` (em shards) e `tournament-catalog.json`; a
identidade e o merge das fontes (USKids, WJGC/EOWAGR, Doral, pull-torneios, …)
resolvem-se em build-time por `scripts/aggregator/` (ver "Agregador de
juniores"). `uskTournNames` e `uskFieldSizes` saem do canónico. As antigas
`processWjgc` / `processUskidsCompleto` / `processMemberHistory` /
`processManuelOverrides` saíram de vez a 21/10/2026 (eram stubs vazios, com 7
grupos de testes em `describe.skip`); o mapeamento
ficheiro→tid legado é o `FILE_TO_LEGACY_TID`. `buildAutoRivals()` cacheia em
`_autoRivalsCache`; `opts.force: true` força o reload.

### Marco Simone 2026 Boys 11 — score oficial com penalidade

O Manuel foi excluído pelo scraper nesse torneio (no loader antigo o score era injectado pelo array `MANUEL_OVERRIDES`; hoje vem do slim/canónico e do `applyResultOverrides()` da USKIDSPage). Manuel marcado IE (Ineligible) pela USKids porque não confirmou o scorecard da R1 (alertou a organização posteriormente e foi-lhe aplicada uma penalidade).

**Política do site (2026-05-17):** mostrar SEMPRE o score **oficial com penalidade** (R1=91 com hole 5=10, R2=79) e não o score real jogado (R1=86 com hole 5=5, R2=79). O `uskids-member-history-slim.json` já regista o oficial e isso alimenta o canónico que o `KIDS2Page` consome. O override do `applyResultOverrides()` na USKIDSPage replica os mesmos valores oficiais para preencher o leaderboard de `uskids-results.json` (que continua a excluir o Manuel por IE). Para reverter para o score jogado, ver comentário no override em `USKIDSPage.tsx`.

### uskids_torneios_completos(N).json — formato

Em `public/data/` os 41 ficheiros são todos v2 (com `signupanytime_t`): os 1–22 trazem também `meta`, e o 41 é um array de 24 torneios v2. O v1 (array com `rounds_data`) já não aparece em nenhum ficheiro — o suporte fica só no `converterTorneioCompleto.ts`.
**v2:** objecto `{signupanytime_t, name, start_date, age_groups, flights:{fid:{category, course_info, flight_players}}}` — detectado por presença de `signupanytime_t`. Par extraído de `course_info.R{n}.holes[].par` (preferido) ou `flight_courses` (fallback).

---

