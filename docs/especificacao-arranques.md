# Arranques do Ourox

Pedidos do João, 30 de dezembro: "estão com imagens paradas do gemini, quero que tenham as imagens dinamicas que temos dos temas" e "Consegue disto para os outros temas?".

## Regras

- Cada tema tem o seu arranque, sempre com o logótipo do Ourox. Um tema novo tem de trazer o dele: `BOOTS` é um `Record<PaletteKey, …>` e sem ele o código não compila.
- Nunca há uma imagem parada (`.webp`, `.png`, `.jpg`): a cena é desenhada em direto num canvas. Há um teste para isto em todos os temas.
- Dura no máximo 3 s, com 350 ms de saída (o tema de origem 2,5 s). Um clique, uma tecla ou um botão do comando saltam-no.
- Só ao abrir a janela, nunca quando o Ourox começa sozinho com o Windows. Desliga-se, e pode ver-se, em Definições › Aparência › Início e Biblioteca.
- O processo principal põe o tema, as opções, a cor de destaque e o modo no endereço da janela (`bootQuery`), porque o arranque aparece antes de os dados chegarem. `readBoot` só aceita chaves conhecidas.
- Com movimento reduzido vê-se um só fotograma, já com a cena assente (o segundo 2,4), durante 1,1 s. Por isso, no CSS, o estado sem animação é sempre o final: usa-se `both` e só `from`.
- Néon, Terminal, BD, Fanzine, Grimório, Aero, Torres e Onda acabam no segundo e à velocidade do fundo da app (`sceneClock`). O fundo só se começa a desenhar quando o arranque sai. O livro do Grimório acaba nas medidas do livro do fundo (`Backdrop.tsx`): se um mudar, muda o outro.
- Peso: cada fotograma tem de se desenhar em poucos milésimos de segundo. Muitos pontos pintam-se juntos por cor (`cenas/mar.ts`) e o que não muda guarda-se numa imagem feita na hora (a lua de `cenas/telhado.ts`).

## Mapa

| Parte | Onde |
|---|---|
| O que vai no endereço | `bootLook`, `bootQuery` e `readBoot` em `src/shared/appStyle.ts` |
| Tempo, saltar, movimento reduzido | `src/renderer/src/arranque/Boot.tsx` |
| O arranque de cada tema | `src/renderer/src/arranque/temas.tsx` |
| Estilo | `src/renderer/src/arranque/css.ts` |
| Cenas | `src/renderer/src/cenas/`; o logótipo para desenhar está em `cenas/marca.ts` |
| Testes | `tests/renderer/arranque.test.tsx` |
