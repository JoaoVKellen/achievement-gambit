# Temas refeitos e fundos em alta definição (0.33)

Aprovada pelo João a 30 de dezembro ("Sim, começa").

## O que saiu

Cripta, Vitral, Metro, Azulejo, Horizonte e Canais. "De sempre" e "Ourox" passaram a ser um só, o Ourox (`sempre`); o dourado do antigo é um tom.

- Quem tinha um destes temas passa para o Ourox da primeira vez que abre a 0.33 (`upgradeSavedLook`, em `ipc.ts`). O resto da aparência fica igual.
- Num tema guardado ou no código de um amigo, um tema que saiu lê-se como Ourox; uma peça que saiu (fundo, letra, menu, borda) passa a ser a do Ourox. As listas estão em `GONE_THEMES` e `GONE_PARTS`: não se apagam, porque há códigos antigos por aí.
- As bordas `caveiras` e `eclipse` continuam.

## Opções de cada tema

`OPTIONS` em `src/shared/appStyle.ts`; a primeira escolha é a de origem. Mudar de tema repõe as do tema novo.

| Tema | Opções |
|---|---|
| Ourox | Destaque, Contorno, Cor do jogo |
| Néon | Luzes, Cenário, Brilho |
| BD | Cor, Trama, Quadrados |
| Fanzine | Cor |
| Terminal | Efeitos |
| Torres, Onda | Cor |
| Encaixe | Fundo |
| Secretária antiga | Janelas |
| Grimório | Tinta |

- As cores de cada escolha estão em `TINTS`; o CSS lê as escolhas em `data-o1`, `data-o2` e `data-o3`.
- No código do tema vão num último grupo de algarismos, só quando não são as de origem. Uma escolha nova entra no fim da lista, senão os códigos já partilhados mudam de sentido.
- O servidor confirma a forma do código (`THEME_CODE`, em `friendPage.ts`): publica-se antes da app.
- O Fanzine tem desenho próprio: recortes, tiras e estrelas. Não usa arte, letras nem nomes de jogos.

## Fundos

- Sete imagens de 2560 × 1440 em `assets/fundos`, feitas de propósito, e as miniaturas em `assets/fundos/mini`. Servem em qualquer tema.
- A fotografia do jogador encolhe para 2560 px e fica em `fotografia.*`, na pasta de dados da app (`profileMedia.ts`). **Nunca sai do PC**: não vai no perfil, no código do tema, na sincronização com a Deck nem para o telemóvel. Nesses sítios aparece o fundo do tema. Há testes para cada um.
- Escurecer e desfocar valem para as imagens; "Cores do fundo" tira as cores da imagem (`useWallInfo`).

## Caixas, discos e placas

Pedido do João a 30 de dezembro: "as capas de jogos parecem só retângulos 3D". As vistas Caixa 3D, Disco e Logótipo da Biblioteca (Definições › Aparência › Início e Biblioteca) passaram a ser objetos, em `renderer/caixas/`.

- **Caixa** (`GameCase`): plástico com dobradiça e película, faixa com a loja, lombada com o nome e a cor da capa. Com o rato parado 380 ms a tampa abre-se e vê-se o disco. Só passar por cima inclina-a, sem a abrir. O interior só existe na página enquanto a caixa está aberta.
- **Tipo de caixa** (`tipos.ts`): preta para as lojas do PC, azul, verde ou clara para as consolas de disco, e de cartão, sem abrir, para as de cartucho.
- **Disco e cartucho** (`GameDisc`): o disco roda com o rato em cima e a luz fica parada. O rótulo usa a capa ampliada, para não repetir o título, com o logótipo por cima.
- **Placa** (`LogoView` em `GameArt.tsx`): a arte ao fundo, o aro de metal e o logótipo à frente.
- **Tema Torres**: a página do jogo mostra a caixa aberta. Nas Conquistas, um jogo sem género conhecido aparece como caixa. A Biblioteca está na secção seguinte.
- A loja já vem na faixa da caixa, por isso a etiqueta da loja não se repete nessa vista. As outras (Não instalado, Família) ficam em baixo, para não taparem o título.
- As peças são desenhadas ao dobro e encolhidas (`--s`), porque o Chromium desenha as faces inclinadas ao tamanho do ecrã e o texto da lombada ficava aos quadrados.
- Com "menos movimento" no Windows, nada se inclina, abre nem roda.

## Acertos de 30 de dezembro à noite

Pedidos do João depois de experimentar a proposta.

- **Torres, Biblioteca** ("usa o modo que a PS2 tinha para se ver o que estava guardado nos cartões de memória"): `Memory` em `consolas/ConsoleLibrary.tsx`. Fundo cinzento de estúdio, nome do cartão e total à esquerda, nome do jogo escolhido à direita, caixas em grelha e só a escolhida a rodar (`GameCase turn`). O topo e os botões ficam à vista ao descer. A estante de lombadas saiu.
- **Torres, Início** ("a troca de disco tem que ser um slide"): os cubos são sempre os mesmos elementos, com a casa em `--casa` (-2 a 2), e a transição do CSS desliza-os. Do último para o primeiro continuam para o mesmo lado (`useCarousel`).
- **Onda, ícones**: em vetor, em `consolas/ondaIcons.tsx` (menu e taças). As imagens `ic-*` e `tc-*` saíram.
- **Onda, Biblioteca** ("a barra de andar para o lado tem que estar seamless"): `Strip`. O jogo escolhido fica no lugar e a fila passa por ele, com a roda, as setas, Início e Fim, a arrastar ou nas pontas. Só desenha os quadrados à volta do escolhido. Nas pontas, a roda volta a mexer a página. "Grelha" mostra os jogos em quadrados, e a escolha fica guardada no PC.
- **BD, cores** ("o vermelho não é vermelho de todo"): a parede (`wall`) tem a cor forte e a trama é do mesmo tom (`COMIC_TONE`), porque com a segunda cor por cima o amarelo e o vermelho davam os dois laranja. `bg` é a versão clara, usada onde há texto por cima. Texto solto na parede vai para uma caixa de papel ou leva contorno de tinta. `tests/appStyle.test.ts` garante a distância entre as cores.

## Movimento

Os fundos vivos são desenhados em `cenas/`, no máximo a 30 imagens por segundo, por `LiveCanvas`. Param com um jogo aberto, com a janela escondida e com movimento reduzido.

## Mapa

| Parte | Onde |
|---|---|
| Temas, opções, código, passagem dos antigos | `src/shared/appStyle.ts` |
| Aspeto de cada tema | `src/renderer/src/temas/`: `papel.ts` (Fanzine, BD), `luz.ts` (Néon, Terminal), `epoca.ts` (Novela 98, Grimório, Secretária antiga), `claro.ts` (Aero) |
| Fundos | `components/Backdrop.tsx`, `components/Wallpaper.tsx`, `photo.ts` |
| Escolhas | `screens/AppStyleSettings.tsx`, "Opções do tema" e "Fundo" |
| Telemóvel | `src/movel/fundo.ts`: imagens paradas, que só se descarregam ao usar |
