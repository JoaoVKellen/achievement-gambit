# Editar perfil: menus arrumados

Pedido do João (1 de janeiro de 2027): «na edição de perfil, creio que os menus estejam desorganizados consegues melhorar a experiência de user?». Aprovado no mesmo dia, sobre a página do antes e depois.

## O que muda

- Os seis separadores dão lugar a uma lista de menus. Cada linha mostra uma miniatura e o que está escolhido.
- Dentro de um menu, os grupos abrem um de cada vez; fechados dizem a escolha atual.
- Uma pesquisa encontra menus, grupos e opções pelo nome.
- **Anular** e **Refazer**, também com Ctrl+Z e Ctrl+Y, valem para o editor todo, com os blocos. Cada menu tem **Repor**; **Repor tudo** fica no fim da lista.
- Carregar numa parte do cabeçalho do perfil abre o menu dela.
- No menu Cartão, o cartão aparece em grande por cima do perfil.
- No Big Picture, os mesmos nomes e a mesma ordem.
- Nenhuma opção sai. A bio e o estado continuam a mudar-se no próprio cabeçalho.

## Os menus

| Parte | Menu | Grupos |
| --- | --- | --- |
| | Temas | Temas, Tens um código? |
| Tu | Foto | Imagem, Forma da foto, Moldura da foto, Emblema |
| Tu | Nome e título | Nome a mostrar, Letra do nome, Efeito do nome, Título, Sugestões de título, Efeito do título |
| Tu | Etiquetas | as sete famílias, Com o nível, Efeito de cada etiqueta |
| A tua página | Banner e cabeçalho | Imagem do banner, Forma do cabeçalho, Como o banner acaba, Autocolantes |
| A tua página | Cores e fundo | Cor do perfil, Cor da arte, Fundo da página, Painéis |
| A tua página | Moldura e efeitos | Moldura do perfil, Partículas, Abertura do perfil |
| A tua página | Disposição | Montagem (Como agora ou Por blocos), Secções do perfil ou os blocos |
| O que os amigos veem | Cartão | Versão, Frase, Efeito, Moldura, Brilho, Como aparece |
| O que os amigos veem | Lista de amigos | Na lista de amigos |
| O que os amigos veem | Pet | Pet do perfil, Casa do pet (abre o bloco dela) |

«Painéis» eram os «Cartões» da página: confundiam-se com o Cartão que os amigos veem.

## Regras do código

- `components/editor/menus.ts` é a única lista de menus, grupos, nomes, resumos, pesquisa e campos que o Repor limpa. Um grupo novo entra aí e no corpo do menu em `components/editor/EditorPanel.tsx`.
- Cada campo de `ProfileCustom` pertence a um só menu, ou a `ELSEWHERE` quando se muda fora do painel. Há um teste que o obriga.
- Um grupo desenha-se com `<Block id="…">`; o nome vem de `menus.ts`. Um ecrã dentro de um menu (um bloco do perfil) usa `<InnerScreen>`: o topo do painel mostra o nome dele, e "Voltar" e Esc saem dele primeiro.
- O Anular vive no ecrã do perfil (`components/editor/undo.ts`), para apanhar também o que se muda no cabeçalho e nas secções. Os blocos não têm outro: `useBlockEditing` só guarda. Imagens próprias e o cartão Novo não se anulam: guardá-los limpa o que havia para anular.
