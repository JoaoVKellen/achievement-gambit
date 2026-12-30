# Cópias dos saves (etapa 1) — plano

**Objetivo:** guardar uma cópia do save ao fechar cada jogo e repor qualquer uma sem nunca perder a que lá está.

**Especificação:** https://claude.ai/artifact/9ahGvvtyFBU37g4CLABsyZ (aprovada a 30 dez). Só a etapa 1.

**Arquitetura:** `src/main/copies/` tem cinco peças: `places` (onde estão os saves, da lista do Ludusavi), `scan`
(que ficheiros existem), `vault` (as cópias, por conteúdo), `swap` (a troca com diário) e `service` (junta tudo).
A app só fala com `SaveCopies`.

## Regras
- Nenhum ficheiro do jogo muda sem uma cópia lida de volta e igual.
- Jogo aberto: nem cópia nem reposição. Troca a meio: `recover()` antes de deixar lançar o jogo.
- 10 cópias por jogo; as de antes de uma reposição ficam 90 dias, fora dessa conta; 5 GB de origem.
- Com o espaço cheio nunca saem a última de cada jogo nem as de antes de uma reposição.
- Caminhos de cracks e emuladores da Steam (`isForbidden`) nunca se leem.

## O que é mais fácil correr mal (com teste)
1. A app morre a meio da troca, em qualquer passo.
2. O jogo grava depois de a app morrer: a recuperação não pode pôr o antigo por cima.
3. Dois jogos com o mesmo nome não podem partilhar cópias.
4. O save de outra conta Steam no mesmo PC não entra nem sai.
5. Repor não apaga ficheiros de sítios que a cópia não conhecia.

## Tarefas
- [x] 1. `scripts/lugares-dos-saves.mjs` → `build/saves/lugares.json.gz`; vai em extraResources com a licença
- [x] 2. `places.ts` e `scan.ts` + `tests/copies/places.test.ts`
- [x] 3. `vault.ts` + `tests/copies/vault.test.ts`
- [x] 4. `swap.ts` + `tests/copies/swap.test.ts` (corta em cada passo)
- [x] 5. `service.ts` + `tests/copies/service.test.ts`; ligar em `index.ts` e `ipc.ts`
- [x] 6. Separador Saves na página do jogo, secção nas Definições, pesquisa + testes de ecrã
- [ ] 7. Testes todos, tipos, compilar, capturas, pedido de junção
