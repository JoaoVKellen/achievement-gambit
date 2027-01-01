# Pets no ecrã

Aprovada pelo João a 31 de dezembro de 2026, com o protótipo dos sete pets. Sem batalhas, trocas, níveis nem fome.

- **Um pet de cada vez**, escolhido em Definições › No jogo. Desligado de origem. Só no Windows, no ecrã principal.
- **Onde aparece**: sempre no ecrã, só nos jogos ou só com o overlay aberto. Fechar a janela para segundo plano não o tira; sair do Ourox tira.
- **Calmos**: Kitsu (trepa pelas bordas), Ouro e Fénix (canta). **Traquinas**: Gelatina (aspira e minimiza), Sombra (empurra), Geada (congela) e Grifo (leva a voar).
- **Permissões**: uma por traquinice, desligadas de origem, pedidas ao escolher o pet. No máximo uma traquinice a cada 15 minutos, ou a cada 3 se a pessoa quiser.
- **Nunca** fecha, clica, escreve ou lê o conteúdo de uma janela. Nunca mexe na que foi usada há menos de 30 segundos, nas que correm como administrador, nas que estão sempre à frente ou em ecrã inteiro, nas da lista da pessoa, no próprio Ourox, nem em nada com um jogo aberto.
- **Repor janelas**, no menu do pet, devolve as que mudaram de sítio (se a pessoa não as mexeu depois) e derrete o gelo.
- **Agarrar** (`src/main/pet/grip.ts`): o botão do rato lê-se no processo principal a cada quadro. O aviso da janela do pet só vale quando o Windows não diz como está o botão (janela de administrador à frente), porque com o PC ocupado chega tarde.
- **Num jogo**, os cliques passam sempre para o jogo e o pet esbate-se quando o rato se aproxima. Só se agarra com o overlay aberto.
- **Agarrar**: com o rato em cima, o pet para de andar e espera. O corpo todo conta, com alguma folga, e não só os pontos pintados. Se a app não reconhecer a janela do jogo, só trata o pet como estando num jogo quando há um ecrã inteiro à frente.
- **Peso**: a janela do pet tem o tamanho dele e anda com ele, no máximo a 30 imagens por segundo e a 6 enquanto dorme. Nenhuma janela sempre à frente cobre o ecrã todo.
- A imagem da janela aspirada é tirada nesse momento, fica só na memória e nunca é enviada.
- **Roupas** (pedidas pelo João a 1 de janeiro de 2027): em Definições › No jogo › Vestir o pet. Cada pet lembra-se da sua. Uma roupa é uma folha inteira com as mesmas poses nos mesmos sítios (`assets/pets/roupas/<pet>-<roupa>.webp`), nunca uma troca de cores. Coroa e óculos são pintados na cabeça em todos os quadros, e saem no banho; só nos pets com a cabeça livre. Para juntar uma roupa: a folha, uma linha em `outfits.ts` e outra em `art.ts`.

## Desbloqueios e perfil

Aprovado pelo João a 1 de janeiro de 2027.

- **Livre**: Kitsu. **Por conquista**: Ouro (10 jogos a 100%), Gelatina (10 conquistas num dia), Geada (10 que 10% dos jogadores ou menos têm), Fénix (voltar a um jogo mais de um ano depois) e Sombra (10 entre a meia-noite e as 5h, uma delas das 00:00 às 00:59). **Por código**: Grifo.
- Quem já usava um pet fica com ele. O que se abre não volta a fechar.
- O dono pode dar qualquer pet com um código, no painel dos códigos. O código fixo só existe no repositório como sha256 (`server/itens.ts`), e só pode ser um texto comprido tirado ao acaso.
- **No perfil**: desligado de origem. Na página, no cartão ou nos dois. Pode não ser o pet do ecrã. Os amigos podem agarrá-lo; nunca faz traquinices e arrastar leva o pet, e um clique simples vai para o botão que estiver por baixo. Com o movimento reduzido fica sentado.
- **Roupas**: uma conquista por roupa, escolha do João. Samurai (Kitsu) com 7 dias seguidos a jogar, Cavaleiro negro (Sombra) com 25 conquistas entre a meia-noite e as 5h, Feiticeiro (Ouro) com 25 jogos a 100%, Pirata (Gelatina) com conquistas em 4 lojas, Viking (Geada) com 1 conquista que menos de 1% têm, Astronauta (Fénix) com 100 horas num jogo, Detetive (Grifo) com os 3 desafios da mesma semana, coroa com 1 jogo a 100%; óculos livres. No perfil, o pet tem a sua roupa, escolhida no editor.
- A lista do que se abre é `src/shared/pet/unlocks.ts`; o registo de cada pessoa é `src/main/pet/unlocks.ts`. Outras coisas entram com outro tipo de chave na mesma lista.

Código: `src/shared/pet/brain.ts` (comportamento), `src/main/pet/rules.ts` (em que janelas se pode mexer), `src/main/pet/win32.ts` (Windows), `src/main/pet/pet.ts` (as duas janelas) e `src/renderer/src/pet/`. As roupas estão em `src/shared/pet/outfits.ts` (catálogo) e `src/renderer/src/pet/heads.ts` (posição da cabeça em cada quadro).
