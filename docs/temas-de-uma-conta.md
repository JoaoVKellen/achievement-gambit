# Temas de uma conta só

Um tema que só existe na conta do Discord do dono do Ourox (`DONO`, no servidor). O primeiro é o `urso`.

- **Arte.** Vem do servidor, cifrada em `server/cenas` (`tema-<chave>-<parte>`), e fica guardada no PC. Nunca vai à vista no repositório, no instalador, nos testes ou nas novidades. Cifra-se com `scripts/cifrar-cenas.mjs`, que volta a cifrar todos os ficheiros: a pasta de origem tem de trazer também os das cenas do cartão.
- **Quem o vê.** `cenas.json` marca-o com `tema: true`. Abre-se com um código próprio em Definições, Geral, e só na conta do dono: noutra conta o código dá inválido (`server/extras.ts`). Antes disso não aparece nem ao dono, e um amigo não sabe que existe. O sha256 do código está em `cenas.json`, cifrado.
- **Sem a arte**, a app fica com o tema Ourox e a escolha mantém-se guardada. O código do tema que os amigos recebem é sempre o do Ourox.
- **Código.** `OWN_THEMES` em `src/shared/appStyle.ts` (fora de `PALETTE_NAMES`); `ownThemes` e `ownTheme` em `src/main/discord/service.ts`; ecrãs em `src/renderer/src/urso/`. Quando a arte muda, sobe-se `version` em `OWN_THEMES` para os PCs a irem buscar outra vez.
- **Luz do rio.** O claro e o escuro seguem-na (`litAppearance`); a lua/sol da barra de cima muda a luz (`flipLight`).
- **Publicar.** O servidor primeiro, a app depois.

Fora da primeira versão: Big Picture, overlay, telemóvel e sons.
