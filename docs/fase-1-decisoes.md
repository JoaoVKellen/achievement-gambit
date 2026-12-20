# Achievement Gambit, fase 1: decisões, pendentes e testes no Windows

Este documento regista as decisões tomadas durante a implementação da fase 1 em nome do João, o que ficou para depois e o que só pode ser verificado num Windows real.

## Decisões tomadas (e o custo se estiverem erradas)

| # | Decisão | Porquê | Custo se estiver errada |
|---|---|---|---|
| 1 | `PlatformLink = { platform, platformGameId, installDir }` definido em `db/repo.ts` | O plano usava o tipo sem definir campos | Renomear campos, trivial |
| 2 | A Tarefa 0 entrega só o script de diagnóstico; os detetores usam os caminhos provisórios do plano | Não há Windows no ambiente de desenvolvimento | Os detetores podem precisar de corrigir caminhos depois do diagnóstico |
| 3 | O projeto fica na raiz do repositório | Caminhos mais simples | Trivial de mudar |
| 4 | Projeto base montado à mão e sem descarregar o binário do Electron nos testes | Ambiente Linux sem ecrã | Nenhum |
| 5 | As verificações manuais e a geração do instalador ficam para o João no Windows | Não há Windows nem ecrã aqui | Problemas visuais ou de empacotamento só aparecem nesse teste |
| 6 | O registo do Windows é lido com `reg export` (ficheiro UTF-16) em vez de `reg query` | O `reg query` estraga acentos no Windows em português | Um processo a mais por chave lida |
| 7 | Os processos são listados com PowerShell (`Get-CimInstance`) em vez do pacote `ps-list` | O `ps-list` não dá o caminho do executável no Windows | Cerca de 0,5 s de CPU a cada 5 s, só enquanto um jogo está a ser vigiado |
| 8 | "Biblioteca vazia mas pública" e "falta de timeout nos pedidos à Steam" tratados como importantes | O primeiro dava um falso aviso de perfil privado; o segundo podia bloquear a sincronização | Duas alterações pequenas a mais |
| 9 | Todas as datas na base de dados em segundos (o plano dizia milissegundos para as conquistas) | Coerência com as sessões | A interface converte ao mostrar |
| 10 | A Steam só é consultada para jogos cujo tempo de jogo mudou, e as listas de conquistas só são renovadas a cada 7 dias | "Só pede o que mudou" | Uma conquista num jogo sem tempo de jogo novo só aparece quando voltares a jogar |
| 11 | O perfil guarda o XP total; sessões deixadas abertas por um encerramento inesperado fecham com duração zero; carregar duas vezes em "Jogar" não duplica a sessão | Necessário para o motor de XP e para evitar sessões perdidas | Pequeno |
| 12 | "Jogar" e "Instalar" devolvem um resultado com erro em vez de falharem em silêncio | O lançamento pode falhar e a interface tem de o dizer | Trivial |
| 13 | A Tarefa 12 incluiu: ecrã de erro ao arrancar, uma só instância da app e o estado "sem-conta" | Mesmo ficheiro e a interface precisava do estado certo | Âmbito ligeiramente maior |
| 14 | Atualizações automáticas preparadas mas desligadas até existir um repositório no GitHub | Ainda não há repositório | Sem atualizações até configurar |
| 15 | Pendente: se o PowerShell falhar sempre, um jogo vigiado nunca expira e a app pode ficar ativa sem janela | Não havia uma segunda ronda de correções | A app fica a correr em segundo plano até reiniciar o PC (abrir a app de novo mostra a janela) |
| 16 | Pendente: o executor de ciclos pode bloquear se o registo de erros falhar | Hoje não acontece (o registo é só `console.warn`) | Endurecer na fase 2 |

## Pontos menores das revisões

**Já resolvidos:** aviso do Vitest, tipos do React 18, caminho do preload e isolamento, leitura de valores do registo, sessão duplicada ao carregar duas vezes em "Jogar", sessões abertas no arranque, nomes repetidos entre plataformas ("ELDEN RING™" e "Elden Ring"), apps sem nome, caminhos da EA com aspas, ciclos acumulados ao carregar várias vezes em "Atualizar", proteção dos links externos, erros ao guardar o título e os distintivos, imagens nos cartões, texto do README sobre atualizações, indicador "Chave guardada", estado "sem-conta", erro ao arrancar e instância única.

**Pendentes para a fase 2:**

- Script de diagnóstico: biblioteca principal da Steam listada duas vezes; secções vazias e com erro não se distinguem; falta de tratamento de erro por item; pasta da Epic em falta parece "sem jogos".
- Base de dados: falta a regra que impede sessões com fim antes do início.
- Registo do Windows: todos os erros tratados como "chave em falta"; cada leitura exporta a chave duas vezes; a EA lê cada entrada de desinstalação em separado (primeira leitura lenta).
- Steam: caminhos de rede (UNC) e o formato antigo do `libraryfolders.vdf`; ferramentas como o Proton podem aparecer como jogos; falta um teste com nomes acentuados; pesquisa de `MostRecent` sensível a maiúsculas.
- Epic e Ubisoft: manifestos de DLC não filtrados; `InstallDir` só com espaços.
- EA: etiqueta `contentID` com atributos não reconhecida.
- Lançador: erro tardio de um processo já lançado não é tratado; falta teste ao lançamento real; comentário a explicar que "Instalar" e "Jogar" são iguais no GOG e na EA.
- Biblioteca: dois jogos diferentes com o mesmo nome na mesma plataforma juntam-se; uma falha de um detetor marca os jogos dessa plataforma como não instalados até à leitura seguinte; executável desatualizado nunca é limpo; falta teste de fusão em cadeia; a pesquisa por nome fica lenta na primeira sincronização de bibliotecas muito grandes.
- Chave Steam: ficheiro da chave escrito de forma não atómica; uma chave mal escrita apaga a anterior que funcionava.
- API da Steam: identificadores inválidos não filtrados; outros erros 4xx tratados como "sem ligação".
- Motor de XP: proteção contra valores infinitos ou inválidos; o XP total pode descer quando a raridade de uma conquista muda.
- Sincronização: sincronização ao fechar um jogo fora do bloqueio do ciclo; sessões de duração zero contam para sequências; temporizadores não são limpos ao sair; mensagens de erro desconhecido não são filtradas; erros por jogo deixam o estado em "ok".
- Interface: proteção de navegação aceita qualquer `file://`; pequenas melhorias de acessibilidade; erro ao mudar o tema não tratado; consultas repetidas nas listas (aceitável até cerca de 500 jogos); listas antigas visíveis enquanto se filtra.
- Instalador: dono e nome do repositório repetidos em dois ficheiros; sem ícone próprio.
- Fase 2 (sugestões da revisão final): guardar o executável por plataforma; detetar jogos que correm como administrador pelo nome do processo; reconhecer conquistas em mais plataformas.

## Testes no Windows (para o João)

1. Correr `tools\diagnostico.ps1` e partilhar o `diagnostico.json` que fica no Ambiente de trabalho.
2. `npm ci` e depois `npm run dev`: a janela abre sem erros na consola (Ctrl+Shift+I). Confirmar o tema claro, o escuro e o "Sistema" a seguir o Windows.
3. Primeiro arranque: jogos das cinco plataformas aparecem, nomes com acentos e ™ corretos, um jogo em duas plataformas aparece uma só vez, e uma biblioteca num disco desligado não impede as outras.
4. Definições › Steam: chave com tamanho errado, chave errada e a tua chave verdadeira (deve aparecer "Ligado como <nome>" e o avatar). O ficheiro `%APPDATA%\Achievement Gambit\steam-key.bin` não deve ser legível.
5. Pôr os "Detalhes de jogo" da Steam em Privado: o aviso aparece em Definições. Voltar a pôr em Público.
6. "Jogar" em cada plataforma: a sessão começa uns 5 s depois de o jogo abrir; ao fechar, aparece em "Continuar a jogar" com horas e conquistas novas. Na EA, confirmar que a EA app abre o jogo. Testar também um jogo com anti-batota ou que corre como administrador.
7. Abrir um jogo e fechar a janela da app: a app deve continuar ativa e registar a sessão quando o jogo fechar.
8. "Instalar" num jogo Steam não instalado abre a instalação da Steam.
9. Sem internet: a app abre com os dados guardados e diz "Sem ligação". Depois de voltar a ligação, "Atualizar" funciona.
10. Os links do guia e o "Ver no SteamDB" abrem no browser, nunca dentro da app.
11. No Gestor de Tarefas: o `powershell.exe` aparece a cada 5 s só enquanto um jogo está a ser vigiado.
12. `npm run dist` gera `dist\Achievement Gambit Setup 0.1.0.exe`. Se falhar a recompilar o `better-sqlite3`, mudar `npmRebuild` para `false` no `electron-builder.yml`. Instalar (o Windows avisa porque o instalador não está assinado) e abrir a app duas vezes (deve focar a janela já aberta).
