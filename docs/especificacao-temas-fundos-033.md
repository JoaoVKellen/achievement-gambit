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
