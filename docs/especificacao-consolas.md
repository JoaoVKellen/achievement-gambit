# Achievement Gambit: PlayStation e Nintendo (especificação)

Dec 20, 2026 · @João Kellen · aprovado a 20 dez 2026

Documento original: https://claude.ai/artifact/QyNnFuGxQth8oWszKgxxH9

## Resumo

A PlayStation entra na **0.9.0** e a Nintendo na **0.10.0**, depois do comparador de preços (0.8.0). Nenhuma das duas tem API pública oficial; ambas usam a mesma via que já usam o Home Assistant, o PSNProfiles e outras ferramentas: o utilizador inicia sessão na conta dele e a app guarda um token só no PC.

- **PlayStation:** troféus com raridade, lista de jogos e tempo de jogo (este só para PS4 e PS5). Encaixa direto no sistema de pontos.
- **Nintendo:** jogos e tempo de jogo, mas **não há conquistas** (a Switch e a Switch 2 não têm sistema de troféus). Os jogos Nintendo ganham apenas as conquistas da app (horas, sessões, dias seguidos).
- Os jogos de consola não se lançam a partir do PC. Aparecem com a etiqueta da consola e "Ver na loja" abre a PlayStation Store ou a Nintendo eShop.

## PlayStation (PSN)

API interna da app PlayStation, acedida com um token NPSSO da conta do utilizador, através da biblioteca [psn-api](https://github.com/achievements-app/psn-api).

| Dado | Disponível | Notas |
| --- | --- | --- |
| Troféus (lista, obtidos, data) | Sim | PS3, PS4, PS5 e Vita. Inclui grupos (DLC). |
| Raridade de cada troféu | Sim | Alimenta o peso por raridade. |
| Nível de troféus e contagem por tipo | Sim | Platina, ouro, prata, bronze. |
| Jogos jogados e tempo de jogo | Só PS4 e PS5 | PS3 e Vita só via troféus, sem horas. |
| Jogos comprados | Só PS4 e PS5 | Inclui PS Plus. |
| A jogar agora | Sim | |
| Lançar ou instalar | Não | Só abrir a página da PlayStation Store. |

- **Ligação:** o utilizador entra em playstation.com numa janela da app; a app lê o NPSSO e troca-o por tokens. O NPSSO dura cerca de dois meses; depois a conta fica "conta desligada" e pede nova entrada.
- **Limites:** cerca de 300 pedidos por 15 minutos; sincronizar por partes e com cache.

## Nintendo

| Via | O que dá | Decisão |
| --- | --- | --- |
| Histórico de jogo da Conta Nintendo | Por jogo: tempo total, primeira e última vez, capa. Token de sessão até 2 anos. | **Usar (base)** |
| Controlo Parental Nintendo | Tempo por dia, por jogo e por jogador. Exige controlo parental ligado na consola. | Opcional, mais tarde |
| App Nintendo Switch Online (nxapi) | A jogar agora, amigos. Exige servidor de terceiros para o token "f". | **Não usar** |

- **Ligação:** entrada na Conta Nintendo numa janela da app; a app apanha a ligação de "Selecionar esta conta" e troca-a pelo token.
- **Limites:** sem conquistas, sem raridade, sem dias seguidos exatos (só primeira e última vez). Os dados só chegam à Nintendo quando a consola está online.

## Como entra na app

- **Contas:** cartões PlayStation e Nintendo no ecrã Contas, com guia (no ecrã e em `docs/guia-contas-lojas.md`). Tokens encriptados no PC (safeStorage do Electron), nunca no código, no repositório nem em registos de erro.
- **Biblioteca:** etiquetas PS4, PS5, PS3, Vita, Switch, Switch 2 e filtro "Consolas". "Na consola" em vez de "Jogar"; "Ver na loja" em vez de "Instalar". Um jogo no PC e na consola fica como um só jogo com as duas plataformas.
- **Conquistas:** troféus PSN como conquistas oficiais confirmadas, com tipo. Na Nintendo só conquistas da app.
- **Pontos:** peso por raridade com a percentagem da PSN; a platina conta como meta-conquista. Horas da PSN e da Nintendo entram nas conquistas da app.
- **Notificações:** troféu ganho na consola aparece como aviso do Windows quando a sincronização o encontra.
- **Comparador de preços:** só PC nesta fase.

## Versões

1. **0.9.0 PlayStation:** ligação da conta, biblioteca com etiquetas de consola, troféus com raridade nos pontos, tempo de jogo PS4/PS5, aviso de troféu novo.
2. **0.10.0 Nintendo:** ligação da Conta Nintendo, biblioteca e tempo pelo histórico, conquistas da app para jogos Switch.
3. **Mais tarde, opcional:** controlo parental Nintendo para sessões e dias seguidos exatos.

## Riscos

- APIs internas: se mudarem, a sincronização para e a conta aparece "conta desligada"; os dados guardados ficam.
- Os termos da Sony e da Nintendo não preveem este acesso. Risco de suspensão baixo (uso pessoal, só leitura), mas existe; o guia de cada conta diz isso.
- **Decisão (20 dez 2026):** o João autorizou o uso das APIs não oficiais da PSN e da Conta Nintendo.
