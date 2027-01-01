# Pets no ecrã

Aprovada pelo João a 31 de dezembro de 2026, com o protótipo dos sete pets. Sem batalhas, trocas, níveis nem fome.

- **Um pet de cada vez**, escolhido em Definições › No jogo. Desligado de origem. Só no Windows, no ecrã principal.
- **Onde aparece**: sempre no ecrã, só nos jogos ou só com o overlay aberto. Fechar a janela para segundo plano não o tira; sair do Ourox tira.
- **Calmos**: Kitsu (trepa pelas bordas), Ouro e Fénix (canta). **Traquinas**: Gelatina (aspira e minimiza), Sombra (empurra), Geada (congela) e Grifo (leva a voar).
- **Permissões**: uma por traquinice, desligadas de origem, pedidas ao escolher o pet. No máximo uma traquinice a cada 15 minutos, ou a cada 3 se a pessoa quiser.
- **Nunca** fecha, clica, escreve ou lê o conteúdo de uma janela. Nunca mexe na que foi usada há menos de 30 segundos, nas que correm como administrador, nas que estão sempre à frente ou em ecrã inteiro, nas da lista da pessoa, no próprio Ourox, nem em nada com um jogo aberto.
- **Repor janelas**, no menu do pet, devolve as que mudaram de sítio (se a pessoa não as mexeu depois) e derrete o gelo.
- **Num jogo**, os cliques passam sempre para o jogo e o pet esbate-se quando o rato se aproxima. Só se agarra com o overlay aberto.
- **Agarrar**: com o rato em cima, o pet para de andar e espera. O corpo todo conta, com alguma folga, e não só os pontos pintados. Se a app não reconhecer a janela do jogo, só trata o pet como estando num jogo quando há um ecrã inteiro à frente.
- **Peso**: a janela do pet tem o tamanho dele e anda com ele, no máximo a 30 imagens por segundo e a 6 enquanto dorme. Nenhuma janela sempre à frente cobre o ecrã todo.
- A imagem da janela aspirada é tirada nesse momento, fica só na memória e nunca é enviada.
- **Roupas** (pedidas pelo João a 1 de janeiro de 2027): em Definições › No jogo › Vestir o pet. Cada pet lembra-se da sua. Uma roupa é uma folha inteira com as mesmas poses nos mesmos sítios (`assets/pets/roupas/<pet>-<roupa>.webp`), nunca uma troca de cores. Coroa e óculos são pintados na cabeça em todos os quadros, e saem no banho; só nos pets com a cabeça livre. Para juntar uma roupa: a folha, uma linha em `outfits.ts` e outra em `art.ts`.

Código: `src/shared/pet/brain.ts` (comportamento), `src/main/pet/rules.ts` (em que janelas se pode mexer), `src/main/pet/win32.ts` (Windows), `src/main/pet/pet.ts` (as duas janelas) e `src/renderer/src/pet/`. As roupas estão em `src/shared/pet/outfits.ts` (catálogo) e `src/renderer/src/pet/heads.ts` (posição da cabeça em cada quadro).
