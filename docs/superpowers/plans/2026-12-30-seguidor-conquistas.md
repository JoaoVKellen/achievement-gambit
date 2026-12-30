# Seguidor de conquistas: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Objetivo:** o widget "Próxima conquista" do overlay passa a sugerir a mais perto e a mais fácil, deixa seguir até 5 por jogo e pode ficar fixo por cima do jogo com o progresso.

**Arquitetura:** a definição das barras vem do ficheiro local da Steam (`appcache/stats/UserGameStatsSchema_<app>.bin`) e os valores da API oficial (`GetUserStatsForGame`), com o ficheiro local de reserva. O progresso e as seguidas ficam em duas tabelas novas; `overlay/tracker.ts` faz a vista e as janelas do overlay só a desenham.

**Especificação:** https://claude.ai/artifact/RKedZv37MEzhiTtxJN3rmC (aprovada a 30 dez) · **Protótipo:** https://claude.ai/artifact/4LhweXruNaYiKyDg16ZstX

## Regras
- Até 5 seguidas por jogo; só conquistas oficiais por fazer. As feitas saem sozinhas e nada entra no lugar.
- Escondidas nunca são sugeridas; na lista vêm tapadas.
- Sem dados não se inventa progresso: só a percentagem de jogadores.
- Ficheiros da Steam só em leitura. Textos em português de Portugal. Sem mexer na versão nem no changelog.

## A rever com atenção
1. Ficheiro da Steam cortado ou estranho: sem progresso, sem erro à vista.
2. A API falha a meio: ficam os valores do PC e o widget diz a hora da leitura.
3. Conquista feita entre abrir a lista e carregar na estrela: recusa sem estragar nada.
4. Jogos repetidos que a app junta: as seguidas não se perdem.
5. Mudar de jogo com o overlay aberto: a lista é sempre a do jogo atual.

## Tarefas
- [ ] 1. `src/main/steam/progress.ts`: `parseKeyValues(buf)`, `readBars(buf, appId)`, `readLocalStats(buf, stats)`, `syncSteamProgress(...)`; `SteamApi.userStats`; tabelas `achievement_progress` e `followed_achievements`, coluna `achievements.hidden`. Testes em `tests/steam/progress.test.ts`.
- [ ] 2. `src/main/overlay/tracker.ts`: `trackerView`, `trackerList`, `setFollowed`; `OverlayView.tracker` no lugar de `next`; métodos `getTrackerList` e `setFollowed`. Testes em `tests/overlay/tracker.test.ts`.
- [ ] 3. Recolha: depois de fechar, de 2 em 2 minutos a jogar e uma vez para os jogos recentes; evento `progress` para a ilha.
- [ ] 4. `components/TrackerWidget.tsx` no overlay; linhas, bolha e cartão nos fixos; opção `trackerLines`.
- [ ] 5. Estrela em `AchievementRow`.
- [ ] 6. Testes de interface, capturas, verificação de tipos e pedido de alteração.

Fica para depois (fase 3 da especificação): progresso da Xbox.
