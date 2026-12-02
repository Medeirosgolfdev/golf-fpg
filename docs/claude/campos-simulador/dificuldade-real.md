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
- Não há números de lugar («1.º mais fácil»): a ordem por efeito é só a da tabela, a posição exacta não é
  fiável (2.ª verificação).
- Os ficheiros de dados não se refazem sozinhos (nenhum workflow): correr os scripts à mão quando houver
  mais voltas (ver o LEIA-ME).
