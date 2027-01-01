# Temas Cristal, Cinema e Convés (0.34)

Três temas com Início, Biblioteca e página do jogo próprios, na janela normal e no Big Picture. O desenho foi aprovado num protótipo; aqui fica o mapa e as regras do código.

## Nomes

| Chave | Nome na app | Ideia |
| --- | --- | --- |
| `prisma` | Cristal | Cartões altos de vidro, com luz por trás |
| `cinema` | Cinema | A arte do jogo enche o ecrã, com as capas em fila por baixo |
| `conves` | Convés | O jogo escolhido maior, e quatro números por baixo |

A chave do Cristal é `prisma` porque os códigos de tema guardam as três primeiras letras, e `cri` já foi do tema Cripta.

## Onde está

- `src/shared/appStyle.ts`: cores, opção "Cor", letra, fundos (`prisma`, `cena`) e menus (`coluna`, `titulo`, `botoes`). `isPalco()` diz se é um destes três.
- `src/renderer/src/palcos/palco.ts`: contas sem ecrã (posições da fila, teclado, conquista mais rara).
- `parts.tsx`: fundo, fila, os quatro números, logótipo e ícones grandes. Serve a janela e o Big Picture.
- `PalcoHome.tsx`, `PalcoLibrary.tsx`, `PalcoMenu.tsx`: janela normal.
- `PalcoBp.tsx`: Big Picture. Desenhado a 800 de altura e ampliado. O foco é o atributo `data-foco`.
- `css.ts`: todas as regras.

## Regras

- O Cristal saiu da escolha do Big Picture na 0.41.1, a pedido. Continua feito e na janela normal. Para voltar, basta pôr `prisma` em `BP_THEMES` (`src/shared/api.ts`); quem o tinha escolhido volta a tê-lo.
- No Big Picture há vários palcos do tamanho do ecrã, uns por cima dos outros (barra, conteúdo, legenda). O palco não recebe o rato, só o que tem dentro (`.pc-bp` em `css.ts`): foi por isso que até à 0.41.0 os cartões não respondiam a cliques nem ao dedo. `fireEvent` não apanha isto, porque vai direto ao botão.
- Passar o rato por cima só escolhe um cartão que fique debaixo dele (`staysPut`); um cortado pela borda escolhe-se com um clique.
- Sem comando, as setas, Enter e Backspace fazem o mesmo que ele, também no tema Ourox.
- Big Picture: Conquistas, Perfil e Definições têm a disposição do tema Ourox, com a letra, as cores e a barra do tema. L1 e R1 filtram dentro da Biblioteca e mudam de separador fora dela. X abre a pesquisa no Início e na Biblioteca.
- A cor do Big Picture guarda-se por tema (`bp_color_<tema>`) e é independente da cor da janela.
- Ao escolher um destes temas na Aparência, a app pergunta uma vez por tema se se quer o mesmo no Big Picture.
- O texto por cima da arte tem de se ler com uma arte toda branca: os véus foram medidos assim (4,5:1, ou perto disso no parágrafo da página do jogo do Cristal).
- Os números usam só dados que a app já tem. "A mais rara que tens" é a mais rara das desbloqueadas.
- Sem logótipos, sons, símbolos nem nomes de consolas no código ou nos textos.
