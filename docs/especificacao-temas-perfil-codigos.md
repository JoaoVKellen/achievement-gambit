# Temas radicais, perfil, cartão, aberturas, reações e códigos

Aprovada pelo João a 28 dez 2026. Quem não mexer em nada continua a ver tudo como estava.

## Onde está cada coisa

| Parte | Ficheiros |
|---|---|
| Listas (banners, conjuntos, molduras, efeitos, aberturas) | `src/shared/cosmetics.ts` |
| Escolhas do perfil e o que se confirma ao guardar | `src/shared/profileCustom.ts` |
| Imagens (só a chave segue para os amigos) | `src/renderer/src/assets/cosmetica`, `cosmeticArt.ts` |
| Cartão de mouseover | `components/ProfileCard.tsx`, `FriendCard.tsx` |
| Aberturas (canvas, 1,3 a 2,6 s) | `openings.ts` |
| Temas que mudam a disposição e bordas (os oito com cenário: `especificacao-aparencia-temas-novos.md`) | `src/shared/appStyle.ts`, `skins.ts`, `components/SkinMenu.tsx` |
| Reações e códigos | `server/extras.ts`, `src/main/discord/extrasServer.ts`, `components/ReactionBurst.tsx`, `components/OwnerPanel.tsx` |

## Regras

- O repositório e o instalador são públicos: nem os códigos nem as imagens dos conjuntos fechados podem cá estar. O ficheiro de um conjunto (JSON com `set`, `art`, `blur`, `max` e, se se quiser, `codigo`) carrega-se no painel e fica só no servidor.
- O véu deixou de ser um conjunto fechado (decisão de 28 dez): é de todos, como os outros de `SCENES`, com a moldura `gotica` e as rosas negras. Por agora não há nenhum conjunto com código.
- `max` no ficheiro é o número de pessoas que podem ter o conjunto ao todo, seja qual for o código. Cada código tem ainda o seu número.
- Dos códigos guarda-se o sha256. O texto aparece uma vez, ao criar. Cinco errados: uma hora de espera. Um código escolhido (5 letras ou mais) vai no `codigo` do ficheiro: cria-se ao carregar, e carregar outra vez não o repete.
- Cancelar um código tira o conjunto a quem o abriu com ele, para se poder corrigir um engano.
- O conjunto fica ligado ao ID do Discord. Os amigos veem-no no perfil de quem o tem.
- Reações: só de amigos, 10 por hora para cada um, apagadas ao fim de 7 dias ou quando se veem.
- As animações param com a janela escondida ou com um jogo aberto.

## Ligar o painel dos códigos

O painel (Definições › Música e Discord › Códigos) só aparece a quem tem o ID do Discord no segredo `OUROX_DONO` do repositório. Depois de criar ou mudar o segredo, é preciso correr o workflow "Servidor de perfis".

## O perfil de um amigo com o tema dele

- A janela e o menu ficam com o tema de quem vê; só o perfil do amigo abre com o tema do amigo (`FriendLook`, em `src/renderer/src/themeArea.tsx`).
- O tema viaja em `FriendPage.theme`, como código de tema (`themeCode`). O servidor só confirma o formato; as opções que existem são confirmadas na app de quem vê. Sem código, ou com um que a app não conhece, usa-se o aspeto de origem.
- Há duas raízes `.ag-root`, uma dentro da outra. O CSS que depende dos atributos da raiz (`data-skin`, `data-theme`, `data-border`…) tem de estar num `@scope` com `:scope`, senão o tema de fora passa para dentro.
