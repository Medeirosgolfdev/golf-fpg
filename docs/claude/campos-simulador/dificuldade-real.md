# Vista «Dificuldade real» da /campos (2026-12-02)

> Parte de [campos-simulador.md](../campos-simulador.md). O método inteiro, as regras e como se refaz estão
> em [scripts/dificuldade-campos/LEIA-ME.md](../../../scripts/dificuldade-campos/LEIA-ME.md) — este ficheiro
> só diz onde está cada peça da página.

- **Separador** «Dificuldade real» no detalhe de cada campo (`?view=dificuldade`, `CamposPage.tsx`),
  componente `src/pages/campos/DificuldadeRealView.tsx`; tipos, rótulos dos estados, filtros e ordenação em
  `src/data/camposDificuldade.ts`.
- Duas partes (interruptor no título): **Portugal · FPG** (`/data/campos-dificuldade.json`, efeito no SD face
  ao handicap e ao CR/Slope) e **USKids** (`/data/campos-dificuldade-uskids.json`, pancadas face à marca média
  do escalão). Campos `away-…` abrem na USKids, os outros em Portugal.
- Cada parte tem «Este campo» e «Todos os campos». Na USKids o campo aberto encontra-se pela chave do nome
  (`src/utils/chaveCampo.ts`, a MESMA função do script — o Node carrega-a; trava
  `scripts/chave-campo-loader.test.js`).
- **Só se pinta (verde = mais fácil, vermelho = mais difícil) o que está «Confirmado».** Os outros estados
  dizem porquê não: Poucos dados · Como o rating · Um torneio pesa demais · Sem jogadores de fora · Efeito
  dos sócios · Depende da modalidade · Depende das contas. As regras de cada um vivem em
  `scripts/dificuldade-campos/modelo-lib.js` (`estadoDaMarca`) e os textos em `ESTADOS`.
- **Também no detalhe de todos os torneios** (02/12/2026, ela: «um tab com isto… em todas as provas, uskids e
  FPG e major se houver info»): aba **«📊 Dificuldade»**, juntada pelo `useCampoTabs`
  (`pages/fpg/fpgCourseTab.tsx`) — a mesma peça do «⛳ O campo», por isso aparece em todas as páginas
  (FPG, Drive, USKids, MAJOR…) sem nenhuma página lhe tocar. Não depende do «⛳ O campo»: com vários campos
  na prova («Fazio, Match, Palmer», «A & B») procura-se por cada nome. Só aparece quando há linhas para o
  campo (`useDificuldadeDoCampo` em `DificuldadeRealView.tsx`); Portugal pela chave do campo, fora pelas
  linhas USKids (filtradas pelo escalão da prova, com «Todos os escalões»). Na de Portugal fica destacada a
  linha de rapazes do tee do Manuel na prova. O Doral 2026 (campo «USA») não tem aba: não há dados.
- Não há números de lugar («1.º mais fácil»): a ordem por efeito é só a da tabela, a posição exacta não é
  fiável (2.ª verificação).
- Os ficheiros de dados não se refazem sozinhos (nenhum workflow): correr os scripts à mão quando houver
  mais voltas (ver o LEIA-ME).
- **«Por nível de handicap»** (02/12/2026, ela: «põe essa análise do Fojo na aba Dificuldade»): secção
  `PorNivelHandicap` em «Este campo» e na aba das provas, de `/data/campos-dificuldade-hcp.json`
  (`scripts/dificuldade-campos/por-hcp.js`, ver o LEIA-ME): todos os HCP, cada jogador contra ele próprio
  noutros campos. Com ela, a aba «📊 Dificuldade» também aparece em campos sem marcas de HI ≤ 10.
