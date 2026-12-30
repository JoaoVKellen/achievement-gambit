# Quatro temas de consola em toda a app

Aprovada pelo João a 30 de dezembro. Torres, Onda, Canais e Encaixe mudam todos os ecrãs, e não só o menu e o Início. Desenho e nomes são do Ourox: sem logótipos, sons, botões nem nomes de marcas de consolas, no código e nos textos.

## Regras

- As capas e os cenários são os dos jogos do jogador.
- Torres: cada jogo é um objeto 3D do **género** dele (`GameCard.genre`, das etiquetas da Steam). Sem género conhecido, ou sem objeto para esse género, aparece a capa numa caixa.
- Onda: taças de ouro (lendária e épica), prata (rara), bronze (as outras) e platina (jogo a 100%). Os pontos e o nível não mudam.
- Encaixe tem claro e escuro (`Palette.alt`); os outros três têm um só modo.
- O perfil de um amigo abre com o tema dele. Numa versão que não conheça o tema, abre com o aspeto de origem.
- Arranque: logótipo do Ourox, no máximo 3 s; um clique, uma tecla ou um botão do comando saltam-no. Só ao abrir a janela, nunca quando o Ourox começa sozinho com o Windows: o processo principal põe `?arranque=<tema>` no endereço da janela (`bootSkin`). Desliga-se, e pode ver-se, em Definições › Aparência › Início e Biblioteca.
- Aviso de conquista "Do tema": é o que os quatro temas trazem; nos outros temas é igual a "Ilha".
- Os fundos param com um jogo aberto ou a janela escondida. Com movimento reduzido ficam parados, com o mesmo aspeto.
- Imagens novas: menos de 3 MB no total.

## Mapa

| Parte | Onde |
|---|---|
| Chaves, paletas, código do tema, aviso "Do tema" | `src/shared/appStyle.ts` |
| Imagens | `src/renderer/src/assets/consolas/`, lidas em `consolas/art.tsx` |
| Menus (Anel, Cruzada, Canais, Doca) | `consolas/ConsoleMenu.tsx` |
| Início, também o do Big Picture | `consolas/ConsoleHome.tsx` |
| Biblioteca e Conquistas | `consolas/ConsoleLibrary.tsx`, `consolas/ConsoleAchievements.tsx` |
| Página do jogo | CSS em `consolas/cssEcras.ts`; a caixa aberta do Torres é `OpenCase`, em `consolas/art.tsx` |
| Descobrir, Loja, Amigos, Perfil e Definições | só CSS, em `consolas/cssEcras.ts`, por `data-skin` e `data-screen` |
| Arranque | `consolas/Boot.tsx` |
| A abrir um jogo | `components/LaunchStage.tsx` e `consolas/cssPartida.ts`; a Onda usa o de sempre |
| Avisos | `consolas/ConsoleToast.tsx` |
| Overlay e widgets | `consolas/cssOverlay.ts`, por `data-tema`. Com estes temas os painéis não seguem a luz do jogo |
| Big Picture | o Início é o `ConsoleHome`; os outros separadores levam só a letra |
| Telemóvel | `src/movel/fundo.ts`, o fundo parado |
| Listas compridas | a Biblioteca passa aos temas só os jogos já à vista (`components/growing.tsx`), e o Encaixe faz o mesmo nas conquistas |
| Fotos da galeria | `src/renderer/src/assets/temas/`, 720 × 450, com jogos inventados |
