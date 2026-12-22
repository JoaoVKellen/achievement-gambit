# Regras de save

Os jogos sem conquistas na sua loja (Ubisoft, Rockstar, Battle.net, jogos antigos sem loja) recebem a lista
de conquistas da Steam do mesmo jogo, marcada **Por confirmar**. As regras de save confirmam essas conquistas
lendo o save do próprio jogo: quando a regra passa, a conquista fica desbloqueada e dá XP.

- A app relê os saves em cada recolha e sempre que o jogo fecha.
- A data de desbloqueio é a da primeira leitura em que a regra passou.
- As conquistas da lista sem regra ficam **Não verificável**: o save não guarda o que elas pedem
  (por exemplo, "acabar sem morrer"). Nunca se desbloqueiam à mão.
- **Nunca** se lêem ficheiros de cracks ou emuladores da Steam (CODEX, RUNE, Goldberg, `steam_settings`,
  `steam_emu.ini`, etc.). O motor ignora esses caminhos mesmo que um pacote aponte para eles.

## Jogos incluídos

| Jogo | AppID | O que confirma | De onde vem a certeza |
| --- | --- | --- | --- |
| VVVVVV | 70300 | 19 conquistas (final, modos especiais, mortes, contra-relógio, Super Gravitron) | As regras são as do código público do jogo, que ao arrancar dá as conquistas a partir do mesmo save. Os saves de teste foram gravados por esse código. |
| FTL: Faster Than Light | 212680 | As 51 conquistas | O perfil guarda a lista das conquistas ganhas, com os mesmos nomes da Steam. Formato lido do código do ftl-profile-editor, que também gravou os saves de teste. |
| Plants vs. Zombies GOTY | 3590 | 20 de 21 ("Disco is Undead" não fica no ficheiro) | Formato da tabela da wiki do jogo, igual ao do código do PvZ-Portable. Os saves de teste são montados a partir dessa tabela. |

Nenhum destes saves de teste vem de uma partida jogada: falta confirmar cada pacote num PC com o jogo.

## Pacotes

Cada jogo tem um pacote (um objeto JSON), escrito uma vez. Os pacotes da app estão em
`src/main/saves/packs/`. Cada pacote tem de vir com um teste feito com um save de exemplo real.

Para experimentar ou partilhar um pacote sem esperar por uma versão nova, põe o ficheiro `.json` em
`%APPDATA%\achievement-gambit\regras-de-save\`. Um pacote nesta pasta substitui o da app com o mesmo `id`.
Ficheiros com a forma errada são ignorados.

```json
{
  "id": "jogo-exemplo",
  "names": ["Jogo Exemplo", "Jogo Exemplo: Edição Completa"],
  "steamAppId": 123456,
  "saves": ["%APPDATA%\\Estúdio\\Jogo Exemplo\\*\\progress.json"],
  "format": "json",
  "rules": {
    "ACH_CHAPTER_4": { "key": "story.chapter", "op": ">=", "value": 4 },
    "ACH_ALL_RELICS": { "key": "relics", "op": "count>=", "value": 50 },
    "ACH_HARD_END": [
      { "key": "difficulty", "op": "==", "value": "hard" },
      { "key": "ending", "op": "exists" }
    ]
  },
  "unverifiable": ["ACH_NO_DEATHS"]
}
```

| Campo | O que é |
| --- | --- |
| `id` | identificador único do pacote |
| `names` | nomes do jogo (comparados sem maiúsculas, ™, ® nem dois pontos) |
| `steamAppId` | AppID da Steam da lista de conquistas; tem prioridade sobre o nome |
| `saves` | caminhos do save; `*` num segmento escolhe todas as pastas ou ficheiros que encaixam |
| `format` | `json`, `ini`, `text` ou `binary` |
| `rules` | `apiName` da conquista (o da Steam) → uma condição ou uma lista (todas no mesmo save) |
| `unverifiable` | só documentação: qualquer conquista sem regra já fica "Não verificável" |

Variáveis nos caminhos: `%USERPROFILE%`, `%APPDATA%`, `%LOCALAPPDATA%`, `%PROGRAMDATA%`, `%DOCUMENTS%`
(segue a pasta Documentos, também no OneDrive), `%SAVEDGAMES%` e `{installDir}` (pasta de instalação do jogo).

### Condições

- JSON e INI: `{ "key": "a.b.0.c", "op": ">=", "value": 4 }`. No JSON a chave é um caminho com pontos
  (números para posições em listas). No INI é `Secção.Chave`.
- Texto e binário: `{ "regex": "gold=(\\d+)", "op": ">=", "value": 1000 }` compara o grupo capturado
  (o 1, ou `group`). Sem `op`, basta a expressão encontrar alguma coisa. O binário é lido byte a byte.
- Operadores: `exists`, `==`, `!=`, `>=`, `<=`, `>`, `<`, `contains` (texto ou lista) e `count>=` (tamanho de
  uma lista ou objeto).
