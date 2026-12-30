# Temas de consola em toda a app

Aprovada pelo João a 30 de dezembro. Torres, Onda e Encaixe mudam todos os ecrãs, e não só o menu e o Início. Desenho e nomes são do Ourox: sem logótipos, sons, botões nem nomes de marcas de consolas, no código e nos textos. O quarto, Canais, saiu na 0.33 a pedido do João.

## Regras

- As capas e os cenários são os dos jogos do jogador.
- Torres: cada jogo é um objeto 3D do **género** dele (`GameCard.genre`, das etiquetas da Steam). Sem género conhecido, ou sem objeto para esse género, aparece a capa numa caixa.
- Onda: taças de ouro (lendária e épica), prata (rara), bronze (as outras) e platina (jogo a 100%). Os pontos e o nível não mudam.
- Encaixe tem claro e escuro (`Palette.alt`); os outros dois têm um só modo.
- O perfil de um amigo abre com o tema dele. Numa versão que não conheça o tema, abre com o aspeto de origem.
- Arranque: logótipo do Ourox, no máximo 3 s; um clique, uma tecla ou um botão do comando saltam-no. Só ao abrir a janela, nunca quando o Ourox começa sozinho com o Windows: o processo principal põe `?arranque=<tema>` no endereço da janela (`bootSkin`). Desliga-se, e pode ver-se, em Definições › Aparência › Início e Biblioteca.
- O arranque nunca usa uma imagem parada: é a cena do fundo do tema, desenhada em direto. Torres e Onda acabam no segundo e à velocidade do fundo da app (`sceneClock`), que só se começa a desenhar quando o arranque sai, e por isso a passagem não se nota. No Encaixe os dois lados batem e parte dali uma onda de luz pelos quadrados.
- Aviso de conquista "Do tema": é o que os três temas trazem; nos outros temas é igual a "Ilha".
- Torres e Onda têm a opção "Cor". Os ecrãs leem `--ag-duo`, `--ag-bright`, `--ag-acc` e `--ag-field`; o arranque, os avisos e o overlay abrem fora da janela principal e recebem a cor de `skinTint`. Nada de azul escrito à mão no CSS.
- Os fundos param com um jogo aberto ou a janela escondida. Com movimento reduzido ficam parados, com o mesmo aspeto.
- Imagens novas: menos de 3 MB no total.
- Definição: os fundos têm 2560 × 1440 e os objetos do Torres cerca de 600 px, para não esticarem num ecrã grande. Uma imagem nova tem de ter pelo menos o tamanho em que aparece a 1080p.
- Capas e banners da Steam: por cima da imagem normal, `Sharper` pede a versão grande (`_2x`, ou `capsule_616x353`) só quando a normal ficaria esticada mais de 15%. Nem todos os jogos a têm: nesse caso fica a normal.

## Mapa

| Parte | Onde |
|---|---|
| Chaves, paletas, código do tema, aviso "Do tema" | `src/shared/appStyle.ts` |
| Imagens | `src/renderer/src/assets/consolas/`, lidas em `consolas/art.tsx` |
| Versão grande das imagens da Steam | `components/Sharper.tsx`, usada também na Biblioteca em capas, na página do jogo, na Loja, no Big Picture e ao abrir um jogo |
| Menus (Anel, Cruzada, Doca) | `consolas/ConsoleMenu.tsx` |
| Início, também o do Big Picture | `consolas/ConsoleHome.tsx` |
| Biblioteca e Conquistas | `consolas/ConsoleLibrary.tsx`, `consolas/ConsoleAchievements.tsx` |
| Página do jogo | CSS em `consolas/cssEcras.ts`; a caixa aberta do Torres é `OpenCase`, em `consolas/art.tsx` |
| Descobrir, Loja, Amigos, Perfil e Definições | só CSS, em `consolas/cssEcras.ts`, por `data-skin` e `data-screen` |
| Arranque | `consolas/Boot.tsx`, com as cenas de `cenas/` (a do Encaixe só existe aqui: `cenas/encaixe.ts`) |
| A abrir um jogo | `components/LaunchStage.tsx` e `consolas/cssPartida.ts`; a Onda usa o de sempre |
| Avisos | `consolas/ConsoleToast.tsx` |
| Overlay e widgets | `consolas/cssOverlay.ts`, por `data-tema`. Com estes temas os painéis não seguem a luz do jogo |
| Big Picture | o Início é o `ConsoleHome`; os outros separadores levam só a letra |
| Fundos vivos | `cenas/torres.ts` e `cenas/onda.ts`, desenhados por `cenas/LiveCanvas.tsx` |
| Telemóvel | `src/movel/fundo.ts`, o fundo parado |
| Listas compridas | nas grelhas da Biblioteca, os temas desenham só os jogos já à vista (`components/growing.tsx`); a fila da Onda desenha só os que estão à volta do escolhido, e o Encaixe faz o mesmo nas conquistas |
| Fotos da galeria | `src/renderer/src/assets/temas/`, 720 × 450, com jogos inventados |
