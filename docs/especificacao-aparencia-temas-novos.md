# Ecrã Aparência e temas com cenário

Aprovada pelo João a 28 dez 2026 ("Tudo"). Quem não mexer em nada continua a ver a app como estava. Na 0.33 saíram a Cripta, o Vitral e o Horizonte, e entraram as opções por tema e os fundos em alta definição: ver [especificacao-temas-fundos-033.md](especificacao-temas-fundos-033.md).

## Definições › Aparência

Uma página comprida de grupos passou a quatro partes. Nenhuma opção saiu.

| Parte | O que tem |
|---|---|
| Temas | O tema em grande (parar o rato ou o foco num tema espreita-o, carregar usa-o), os meus temas, a galeria com filtros e o código para amigos |
| À tua medida | As opções do tema, cor, bordas, fundo, letra, menu e forma, escolhidos pela imagem, com o Início do jogador ao lado a mudar em direto |
| Início e Biblioteca | As peças do Início, a vista da Biblioteca, os jogos a 100% e as lojas |
| Avisos e ícone | O aviso de conquista e o ícone da app |

Os tons (Grafite, Ardósia…; Névoa, Pedra…) são a cor de base do tema Ourox e estão em À tua medida, no grupo Tom, com o botão Escuro/Claro. Só aparecem quando são eles que mandam na cor: no tema Ourox, ou noutro tema posto no modo que ele não tem. Com um tom que não o de origem, o véu por cima da cor do jogo é mais forte (`TONE_PULL` em `themeArea.tsx`). `tests/tones.test.ts` garante que se distinguem entre si e que o texto se lê.

- `components/MiniApp.tsx` é o Início a sério, encolhido, com outra aparência (`useLook` e `LookProvider`, como no perfil de um amigo). Não recebe foco nem cliques.
- O tema em grande mostra a fotografia; se o jogador mudou peças, ou se é um tema guardado, mostra o `MiniApp`.

## Os meus temas

- Uma mistura guarda-se com nome (24 letras, 24 temas) como código de tema, em `sync_state.my_themes`. Guardar com um nome que já existe substitui.
- A chave não começa por `appearance_`: guardar um tema não muda o que os amigos veem.
- Segue entre o PC e a Deck com o resto da aparência (`devices/prefs.ts`, campo `temas`).

## Temas com cenário

Eclipse, Espectro, Tarot, Novela 98 e Aero (`SceneKey` em `shared/appStyle.ts`). Cada um tem menu, disposição do Início, letra e imagem de fundo próprios. Os outros ecrãs ficam com a disposição de sempre.

| Parte | Ficheiros |
|---|---|
| Cores, peças e códigos | `src/shared/appStyle.ts` |
| Disposição, bordas e menus | `src/renderer/src/skinsScene.ts` (entra no `@scope` de `skins.ts`) |
| Fundos e véus | `components/Backdrop.tsx`, `assets/cosmetica/fundo` |
| Bordas | `assets/cosmetica/borda`, medidas do corte em `skins.ts` |

- Letra trabalhada só nos títulos e no menu. O véu de cada fundo existe para o texto que assenta nele se ler: ao trocar uma imagem, ver Amigos e Loja, onde não há painel por trás.
- Os títulos com cor própria não valem no perfil: os cartões podem ser de papel ou de metal.
- As bordas `Correntes e morcegos` e `Caveiras` não têm tema com o mesmo nome.
- Um amigo com uma versão anterior não conhece estes códigos e vê o perfil no aspeto de origem.
- A arte foi feita de propósito com o Gemini. As letras são todas de licença aberta (OFL), pelo `@fontsource`.

## As fotografias da galeria

`src/renderer/src/assets/temas/<tema>.webp`: o Início a 1440 × 900 com jogos inventados, reduzido a 720 × 450. Refazem-se quando um tema mudar de aspeto, sempre sem nomes nem jogos de ninguém.
