# Nota "Onde fiquei"

**Especificação aprovada:** https://claude.ai/artifact/XdfC2ykTgFMZpAMJQfDWb4 (30 dez)

**Regras:** uma nota por jogo, até 140 letras; privada; passa entre os aparelhos ligados e vale a mais recente; apagar também passa; opção ligada de origem.

**Decisão de base:** a nota não entra em `GameCard`. Esse tipo segue para o perfil dos amigos e para o telemóvel; assim a nota não pode sair por engano. Lê-se à parte, com `getGameNotes()`.

1. **Guardar** (`src/main/notes.ts`, tabela `game_notes`): `readNotes(db)`, `setNote(db, gameId, text, nowSec)`, `mergeNote`, `undoNotes`, `moveNote`. Texto vazio fica como marca de apagada, para passar ao outro aparelho. Uma escolha feita aqui é sempre mais recente do que a que cá estava, mesmo com o relógio trocado.
2. **Aparelhos** (`devices/merge.ts`): campo opcional `note` em cada jogo. Versões antigas ignoram-no. Desfazer a ligação repõe a nota deste aparelho. Jogos repetidos que se juntam ficam com a mais recente.
3. **Núcleo** (`api.ts`, `ipc.ts`): `getGameNotes`, `setGameNote`, `setAskNote`, `SettingsView.askNote`, `SessionRecap.askNote`, assunto `notas`.
4. **Escrever** (`components/GameNote.tsx`, `SessionRecap.tsx`, `Game.tsx`): o campo do resumo não rouba o teclado; no Big Picture há um botão, e o tempo para enquanto se escreve.
5. **Ler**: destaque do Início, temas com Início próprio, Big Picture (também o Bolso) e ecrã de partida.
6. **Definições**: "Perguntar onde fiquei ao fechar um jogo", com entrada na pesquisa.

**A provar com testes, além do caminho normal:** texto só com espaços ou com quebras de linha; nota de outro aparelho mal formada; mudar nos dois lados; a nota não aparecer no perfil partilhado; fechar o resumo com a frase por guardar.
