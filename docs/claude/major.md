# MAJOR — BJGT/Doral e campeonatos juvenis internacionais (GolfGenius, GolfBox)

> Detalhe tirado do CLAUDE.md a 2026-09-15 (o CLAUDE.md fica só com o essencial e
> aponta para aqui). Datas entre parênteses = quando a regra ou a medição foi feita.

## Partes deste documento
> **Dividido a 02/12/2026** (`9bf1e5d6`): tinha 52 KB e o Claude só lê ~48 KB de cada vez (25 000 tokens) — o resto ficava por ler sem ninguém dar por isso. **Este ficheiro lê-se sempre inteiro**; as partes abrem-se conforme o tema. **Nenhum ficheiro passa de 30 KB:** tema novo entra na parte do tema (ou numa parte nova, com linha aqui); parte perto dos 30 KB → abre-se a seguinte e acrescenta-se aqui.

| Parte | O que tem |
|---|---|
| [scripts-bjgt-wjgc-eowagr-doral.md](major/scripts-bjgt-wjgc-eowagr-doral.md) | **Scripts — BJGT / WJGC / EOWAGR / Doral**; **Scripts — MAJOR: campeonatos juvenis internacionais (2026-0…**; GolfBox (scores.golfbox.dk) — EGA European T… |
| [scripts-major-campeonatos-1.md](major/scripts-major-campeonatos-1.md) | Scripts — MAJOR: campeonatos juvenis internaciona… (cont.); scrape-fsga.js — GolfGenius Node-puro (v2tid…; scrape-golfgenius-node.js — GolfGenius genér…; scrape-junior-orange-bowl.js — GolfGenius ge…; Ficheiros FCG / JWGC (históricos, sem scrape…; Tab "Edições anteriores" na /major (2026-07-…; Deep-link de abas (?tab=…) unificado — 2026-…; … |
| [scripts-major-campeonatos-2.md](major/scripts-major-campeonatos-2.md) | Scripts — MAJOR: campeonatos juvenis internaciona… (cont.); The Amundi Evian Juniors Cup (evianjc) — 202…; Enriquecimento por DOB (ficha GG /profiles)…; MAJOR → kids2 (agregador) — 2026-07-03; **Sem par por buraco (22/10/2026)**; **Jardas e metros no GolfGenius (04/11/2026)** |

> **GolfBox atrás da Cloudflare desde 03/12/2026** (`scores.golfbox.dk`): o `scrape-golfbox.js` e a tarefa do draw param; o draw e os resultados ao vivo das provas do Portugal Junior Tour lêem-se no Chrome dela, pela própria página — ver [scripts-fpg-pipeline-2.md](fpg-pipeline/scripts-fpg-pipeline-2.md#resultados-ao-vivo-das-provas-em-destaque) (`scripts/golfbox-leitura-chrome.js`, 04/12/2026). **A action `update-golfbox.yml` não fica vermelha por isso** (06/12/2026): quando TODAS as competições dão 403, o script deixa um `::warning::` e sai com 2 (nada lido, nada gravado); 403 só nalgumas, ou outro erro, continua a ser erro.
