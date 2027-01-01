# Tema Bolso do Big Picture

Menu em cruz, como nas consolas portáteis de 2005. Escolhe-se em Definições › Big Picture › Tema do Big Picture, ou no próprio Big Picture em Definições › Tema. O tema da app (Torres, Onda e os outros) não o muda.

## Onde está

- `src/renderer/src/bigpicture/Bolso.tsx`: listas, comando, teclado e desenho.
- `src/renderer/src/bigpicture/bolso/`: folha de estilos, ícones, onda, cores e sons.
- `src/renderer/src/bigpicture/pieces.tsx`: o que partilha com o tema do Ourox.
- Guardado em `bp_theme`, `bp_tint` (vazio = muda todos os meses) e `bp_sounds`.

## Regras

- Tudo é desenhado numa folha de 480×272. Na Steam Deck, ou com a letra Grande, cresce até encher o ecrã. Num monitor cresce 55% disso (`FAR`), porque cheia punha ícones enormes; o menu fica no mesmo lugar do ecrã e a folha ganha espaço à volta, sem barras pretas.
- O cursor fica parado: a categoria escolhida em x 110, y 70, e a entrada escolhida em y 136. As entradas andam de 65 em 65; os jogos, de 44 em 44.
- Os ícones, os sons e as cores são nossos. Nenhum logótipo, som, imagem ou nome de uma consola entra no código nem nos textos.
- Só se desenham as entradas à volta da escolhida, para uma biblioteca com milhares de jogos.
- O estado vive numa referência: dois botões no mesmo fotograma partem sempre do último.

## Comando

| Botão | O que faz |
| --- | --- |
| Cruz ou analógico | Categorias na horizontal, lista na vertical |
| Confirmar | Abre a pasta, joga ou instala |
| Voltar | Sai da pasta |
| Opções (Y) | Jogar, conquistas, escolher a loja, informações, filtro e procurar |
| Procurar (X) | Teclado no ecrã, com resultados à medida que se escreve |
| L1 e R1 | Numa lista de jogos: Todos, Instalados, Por instalar. Fora dela: categorias |
| L2 e R2 | Dez entradas de cada vez |
| Menu | Pergunta se queres sair; na Steam Deck, com um jogo aberto, também volta a ele |

Teclado: setas, Enter, Esc, T (opções), P (procurar), F (filtro).

## Por fazer

- Amigos e Loja, quando o Big Picture tiver esses ecrãs.
- A janela que escolhe o emulador ainda não responde ao comando, tal como no tema do Ourox.
