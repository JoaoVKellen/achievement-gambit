# Achievement Tracker e Launcher: especificação

Dec 20, 2026 · @João Kellen

## Visão e objetivos

O Achievement Gambit é uma app local para Windows que junta todos os jogos do PC numa única biblioteca, lança-os a partir de um só sítio e transforma as conquistas de todas as plataformas num sistema de progressão próprio, com XP, níveis e distintivos.

**Porquê:** hoje os jogos estão espalhados por vários launchers, cada um com as suas conquistas e regras. O percurso do jogador fica partido e não há uma visão única do que já fez.

**Objetivos**

- Detetar automaticamente os jogos instalados em todas as plataformas suportadas.
- Lançar qualquer jogo com um clique, sem abrir manualmente o launcher original.
- Mostrar, em cada jogo, as conquistas oficiais e as nossas, lado a lado.
- Ter um sistema próprio (XP, níveis, raridades, distintivos, títulos) que atravessa todas as plataformas.
- Seguir automaticamente jogos antigos instalados nativamente, sem plataforma.

**Não-objetivos**

- Substituir os launchers originais (continuam instalados e tratam de licenças, atualizações e registo das conquistas oficiais).
- Vender ou descarregar jogos.
- Funcionalidades sociais (amigos, rankings online) na primeira versão.

**Anti-objetivos** (falha mesmo que funcione)

- Qualquer integração pensada para jogos pirateados (ler ficheiros de cracks ou emuladores da Steam).
- Marcação manual de conquistas: tudo o que aparece como desbloqueado tem de ter sido detetado.
- Guardar chaves ou credenciais fora do PC do utilizador.

## Abordagens e decisões

Decisão: app própria em Electron + SQLite, porque o sistema de conquistas próprio tem de estar no centro da experiência.

| Abordagem | A favor | Contra | Decisão |
| --- | --- | --- | --- |
| App própria (Electron + SQLite) | Controlo total do aspeto e do sistema de conquistas; tecnologia web | Todas as integrações feitas de raiz | **Escolhida** |
| Playnite + extensão nossa | Deteção, launcher e conquistas das plataformas já feitos | Aspeto do Playnite; o nosso sistema fica como acessório; extensões em C# | Rejeitada |
| GOG Galaxy 2.0 + integrações | Biblioteca unificada pronta | Sem espaço para um sistema de conquistas próprio | Rejeitada |

**Decisões tomadas na conversa**

- Os launchers originais ficam instalados e arrancam em segundo plano; o utilizador só interage com a nossa app.
- As conquistas oficiais e as nossas aparecem as duas em cada jogo.
- O sistema de pontos é próprio e uniforme entre plataformas, com distintivos.
- Jogos antigos nativos: deteção automática pelo save, comparada com a lista oficial da Steam, através de regras por jogo. Sem marcação manual.
- A Steam é a primeira integração de conquistas, por ser a única fonte oficial e estável.

## Biblioteca e deteção de jogos

A app lê, sem pedir nada ao utilizador, os ficheiros e entradas de registo que cada launcher deixa no Windows. Corre ao arrancar e quando o utilizador carrega em “Atualizar”. As localizações abaixo são as habituais e têm de ser confirmadas no PC do João antes de se programar.

| Plataforma | Onde a app procura | Jogos não instalados | Fase |
| --- | --- | --- | --- |
| Steam | Registo (pasta da Steam), `libraryfolders.vdf` e `appmanifest_*.acf` de cada biblioteca | Sim, pela API (jogos da conta) | 1 |
| Epic | Manifestos `.item` em `ProgramData\Epic\EpicGamesLauncher\Data\Manifests` | Mais tarde | 1 |
| Ubisoft Connect | Registo `Ubisoft\Launcher\Installs` | Mais tarde | 1 |
| GOG | Registo `GOG.com\Games` e ficheiros `goggame-*.info` | Mais tarde | 1 |
| EA app | Registo de desinstalação e ficheiros de instalação do jogo (a confirmar) | Mais tarde | 1 |
| Battle.net | Base de dados do agente Battle.net ou registo de desinstalação (a confirmar) | Não | 2 |
| Xbox / Game Pass | Pacotes da Microsoft Store instalados (a confirmar) | Não | 3 |
| Jogos antigos nativos | O utilizador aponta o executável uma vez | Não se aplica | 2 |

**Regras da biblioteca**

- O mesmo jogo em duas plataformas aparece como uma só entrada, com a lista das plataformas onde existe.
- Cada jogo guarda: nome, plataforma(s), ID em cada plataforma, pasta de instalação, executável, estado (instalado ou não), tempo de jogo e última sessão.
- Capas e informação: vêm da loja da Steam quando o jogo lá existe. Para os restantes, uma fonte de capas externa (por exemplo, SteamGridDB) fica para decidir.
- Filtros: plataforma, instalado ou não, percentagem de conquistas e jogado recentemente.

## Launcher: jogar e instalar

O clique em “Jogar” ou “Instalar” chama o launcher original pelo seu link próprio (protocolo de URL); o launcher arranca minimizado e trata do resto.

| Plataforma | Jogar | Instalar | Launcher obrigatório |
| --- | --- | --- | --- |
| Steam | `steam://rungameid/<id>` | `steam://install/<id>` | Sim |
| Epic | link `com.epicgames.launcher://apps/<id>?action=launch` | página do jogo no launcher | Sim (alternativa open source avaliada mais tarde) |
| Ubisoft Connect | `uplay://launch/<id>` | página do jogo na Ubisoft Connect | Sim, sempre |
| GOG | executável direto ou Galaxy | Galaxy ou instalador offline | Não (só para conquistas) |
| EA app / Battle.net | protocolo próprio (a confirmar) | página no launcher | Sim |
| Xbox / Game Pass | app Xbox (a confirmar) | app Xbox | Sim |
| Jogos antigos nativos | executável direto | não se aplica | Não |

**Comportamento**

1. O utilizador carrega em “Jogar”.
2. A app chama o link da plataforma e fica à espera do processo do jogo.
3. Enquanto o jogo corre, a app regista a sessão (início, fim, duração).
4. Quando o jogo fecha, a app recolhe as conquistas novas e atualiza XP e distintivos.

- Se o jogo tem várias plataformas, a app usa a preferida (definida por jogo) e mostra as outras num menu.
- Se o launcher não estiver instalado, o botão explica qual falta e abre a página de download oficial.

## Jogos antigos instalados nativamente

Jogos sem plataforma são seguidos automaticamente lendo o save do próprio jogo e comparando-o com a lista oficial de conquistas da Steam, através de regras escritas uma vez por jogo.

**Como entra um jogo**

1. O utilizador escolhe “Adicionar jogo” e aponta o executável.
2. A app procura o jogo na Steam pelo nome e propõe o AppID; o utilizador confirma.
3. Se existir um pacote de regras para esse jogo, a app ativa-o e indica onde espera encontrar o save.

**Como funciona a deteção**

| Conquista oficial (Steam) | Regra sobre o save | Resultado |
| --- | --- | --- |
| “Concluir o capítulo 3” | `capitulo_atual >= 4` | desbloqueada |
| “Encontrar as 50 relíquias” | `reliquias` tem 50 entradas | em progresso, 47/50 |
| “Acabar sem morrer” | o save não regista | não verificável |

- A app relê o save sempre que o jogo fecha e também quando o ficheiro muda.
- Cada jogo tem um pacote de regras (um ficheiro JSON): onde está o save, como se lê (texto, JSON, INI, binário conhecido) e uma regra por conquista.
- Conquistas sem regra possível aparecem como “não verificável”, nunca como desbloqueáveis à mão.
- A data de desbloqueio é a da primeira leitura em que a regra passou a verdadeira.
- Os pacotes de regras são partilháveis: um amigo que tenha o mesmo jogo usa o mesmo ficheiro.

**Fora de âmbito:** ler ficheiros escritos por cracks ou emuladores da Steam. A deteção usa apenas o save do próprio jogo.

## Sistema de conquistas

Cada jogo mostra dois blocos lado a lado: as conquistas oficiais da plataforma, tal como ela as define, e as conquistas da nossa app. Cada conquista tem um distintivo de origem que diz de onde vem.

**Distintivo de origem** (ícone pequeno ao lado de cada conquista)

| Origem | Distintivo | Significado |
| --- | --- | --- |
| Plataforma | logótipo da Steam, Xbox, GOG, etc. | Registada pela plataforma oficial |
| Save | ícone de disco | Detetada pela app no save de um jogo nativo |
| App | logótipo da nossa app | Conquista nossa, calculada pela app |

**Fontes e recolha**

| Fonte | Como a app recolhe | Fiabilidade | Fase |
| --- | --- | --- | --- |
| Steam | API oficial (definições, desbloqueios, raridade global) | Alta | 1 |
| Própria app | Sessões e tempo de jogo medidos pela app | Alta | 1 |
| Save de jogos nativos | Pacotes de regras por jogo | Depende do jogo | 2 |
| Xbox, GOG, PlayStation | Serviços não oficiais | Média, podem deixar de funcionar | 3 |
| Epic, Ubisoft, EA | Sem API pública | Baixa, pode ficar incompleto | 4 |

- A recolha corre quando um jogo fecha, ao arrancar a app e a cada 6 horas em segundo plano.
- A app só pede às plataformas o que mudou desde a última recolha e guarda tudo localmente.
- Os dados oficiais nunca são alterados: Gamerscore, troféus e percentagens da Steam aparecem como a plataforma os dá.

## Sistema próprio: XP, níveis e distintivos

Todas as conquistas, de qualquer origem, dão XP segundo a mesma tabela de raridade, e o XP faz subir o nível do jogador. Os valores abaixo são uma proposta inicial para afinar depois de testar com dados reais.

**Raridade e XP**

| Raridade | Jogadores com a conquista | XP |
| --- | --- | --- |
| Lendária | menos de 1% | 200 |
| Épica | 1% a 5% | 100 |
| Rara | 5% a 20% | 50 |
| Incomum | 20% a 50% | 25 |
| Comum | mais de 50% | 10 |
| Sem dados de raridade | não se aplica | 25 |

- Tempo de jogo: 5 XP por hora jogada, contado pela app.
- Nível: subir do nível n para n+1 custa 100 × n XP (nível 10 ≈ 4.500 XP acumulados).

**Conquistas da app**

- Por jogo, geradas automaticamente: “Primeira sessão”, “10 / 50 / 100 horas”, “50% / 75% / 100% das conquistas oficiais”, “Regresso” (voltar a um jogo parado há mais de 6 meses).
- Globais, atravessam jogos: “10 jogos acabados”, “conquistas em 4 plataformas”, “7 dias seguidos a jogar”, “um jogo de cada década”.

**Distintivos** (emblemas colecionáveis no perfil)

- Cada distintivo tem 4 graus: bronze, prata, ouro e platina (por exemplo, Completista: 1, 5, 10 e 25 jogos a 100%).
- Os distintivos aparecem numa grelha no perfil; os bloqueados mostram o que falta.
- O utilizador escolhe até 3 distintivos para destacar no topo do perfil.

**Títulos**

- Distintivos de grau ouro ou platina desbloqueiam títulos (“Completista”, “Caçador de lendárias”, “Explorador de clássicos”).
- O título escolhido aparece por baixo do nome no perfil.

**Percurso**

- Linha do tempo única com conquistas, distintivos, subidas de nível e jogos acabados, de todas as plataformas, da mais recente para a mais antiga.

## UX e ecrãs principais

O visual é limpo e inspirado no iOS, com tema claro e escuro, uma barra lateral fixa para navegar e o perfil do jogador como peça central.

**Direção visual**

- Estilo iOS: muito espaço em branco, cantos arredondados, cartões sem sombras pesadas, tipografia do sistema (Segoe UI Variable no Windows, ao estilo SF Pro).
- Tema claro e escuro, que segue o Windows por defeito e pode ser fixado nas definições.
- Uma cor de destaque para ações e progresso; as raridades têm cores próprias e discretas.
- Animações curtas e suaves (desbloqueio de conquista, subida de nível), nada intrusivo.

**Estrutura**

```
┌─────────────┬──────────────────────────────┐
│ (foto) João  │                                │
│ Nível 12     │      conteúdo da secção        │
│              │                                │
│ Início       │                                │
│ Biblioteca   │                                │
│ Conquistas   │                                │
│ Distintivos  │                                │
│ Percurso     │                                │
│              │                                │
│ Definições   │                                │
└─────────────┴──────────────────────────────┘
```

| Ecrã | O que mostra |
| --- | --- |
| Início | Continuar a jogar (últimos jogos), conquistas recentes, barra de XP até ao próximo nível |
| Biblioteca | Grelha de capas com filtros (plataforma, instalado, % conquistas); clique abre a página do jogo |
| Página do jogo | Capa grande, botão Jogar ou Instalar, tempo de jogo, conquistas oficiais e nossas lado a lado com distintivo de origem |
| Conquistas | Todas as conquistas de todos os jogos, com filtros por raridade, origem e estado |
| Distintivos | Grelha de distintivos com grau atual e o que falta para o próximo |
| Percurso | Linha do tempo de tudo o que desbloqueaste |
| Perfil | Foto da Steam, nome, título, nível e XP, 3 distintivos em destaque, estatísticas (jogos, horas, % média, lendárias) |
| Definições | Tema, contas e chaves das plataformas (com guia passo a passo para a chave da Steam), pastas de jogos, pacotes de regras |

- O topo da barra lateral mostra sempre a foto, o nome e o nível; um clique abre o perfil.
- Os mockups visuais (claro e escuro) são o próximo passo, depois de aprovada esta especificação.

## Arquitetura, dados e distribuição

A app corre inteira no PC de cada jogador, sem servidor próprio: só fala com os launchers instalados e com as APIs das plataformas.

*Diagram: Tudo corre no PC do jogador, sem servidor (arquitetura · interface, núcleo, 4 módulos, base de dados local)*

A interface nunca acede diretamente ao disco ou às APIs; pede tudo ao núcleo, que guarda os resultados na base de dados local.

**Tecnologia**

- Electron (núcleo) + React (interface) + SQLite (base de dados local), em TypeScript.
- Chaves e tokens guardados cifrados com o cofre do Windows, nunca em texto simples nem no código.

**Modelo de dados**

| Tabela | Guarda |
| --- | --- |
| jogos | nome, capa, plataforma preferida, executável, estado |
| jogo\_plataformas | jogo, plataforma, ID na plataforma, pasta de instalação |
| sessoes | jogo, início, fim, duração |
| conquistas | jogo, origem (plataforma, save ou app), nome, descrição, ícone, raridade, XP |
| desbloqueios | conquista, data, progresso atual e total |
| distintivos | distintivo, grau atual, progresso para o seguinte |
| perfil | nome, foto, título escolhido, distintivos em destaque, XP total |
| regras | pacote de regras por jogo (JSON), versão |

**Distribuição para amigos**

- A app é entregue como instalador normal para Windows (.exe). Quem a usa não precisa do Claude nem de nenhuma conta nossa.
- Cada pessoa liga as suas próprias contas e regista a sua própria chave da Steam (grátis), porque a chave é pessoal e não pode ir dentro do instalador.
- Os pacotes de regras dos jogos nativos podem ser partilhados entre amigos como ficheiros.
- Atualizações: novas versões publicadas num repositório (por exemplo, GitHub Releases) e instaladas pela própria app.

## Fases de entrega

A primeira versão usável é a fase 1: biblioteca de quatro lojas, launcher e conquistas da Steam com o nosso sistema por cima.

| Fase | Inclui | Está pronta quando |
| --- | --- | --- |
| 0. Mockups | Ecrãs principais em claro e escuro | O João aprova o aspeto |
| 1. Base | Deteção Steam, Epic, EA app, Ubisoft Connect e GOG; Jogar e Instalar; sessões; conquistas Steam; XP, níveis, distintivos, perfil com foto da Steam; tema claro e escuro; instalador; guia da chave Steam | Os jogos do PC do João aparecem, abrem com um clique e as conquistas Steam dão XP |
| 2. Jogos nativos | Adicionar executável; pacotes de regras de save; deteção Battle.net | Um jogo nativo de teste desbloqueia conquistas sozinho |
| 3. Mais conquistas | Xbox, GOG e PlayStation por serviços não oficiais | As conquistas dessas plataformas aparecem com distintivo de origem |
| 4. Restantes | Epic, Ubisoft e EA, na medida do possível; capas para jogos fora da Steam | Cobertura documentada por plataforma |
| 5. Amigos | Ver e comparar perfis, níveis, distintivos e percurso; exige partilhar dados entre PCs (servidor pequeno ou ficheiro partilhado, a decidir) | Dois amigos veem o perfil um do outro |

## Riscos, limites e questões em aberto

O maior risco são as conquistas fora da Steam: dependem de serviços não oficiais ou não têm API pública, por isso a sua cobertura pode ficar incompleta ou deixar de funcionar.

**Riscos e limites**

| Risco | Impacto | Resposta |
| --- | --- | --- |
| Epic sem API pública de conquistas | Conquistas Epic podem não aparecer | Fase 4, cobertura documentada |
| Serviços não oficiais (Xbox, GOG, PSN) mudam | Recolha deixa de funcionar | Cada integração isolada; falha mostrada no jogo, sem partir o resto |
| Perfil Steam privado | Sem desbloqueios | Aviso claro nas definições com o passo para tornar os detalhes de jogo públicos |
| Saves cifrados ou binários fechados | Jogo nativo sem conquistas oficiais | Fica só com as conquistas da app |
| Limite da API Steam (100.000 chamadas/dia por chave) | Nenhum para uso pessoal | Cache local e recolha só do que mudou |
| Locais de instalação diferentes do esperado | Jogos não detetados | Validar no PC do João antes de programar; pastas extra nas definições |

**Decisões deixadas a quem constrói**

- Juntar o mesmo jogo de duas plataformas: por AppID da Steam quando existe, senão por nome normalizado.
- Obter o SteamID automaticamente a partir da Steam instalada, com opção de o escrever.
- Windows 10 e 11 como alvo.

**Respostas do João**

- Plataformas da fase 1: Steam, Epic Games, EA app (Origin), Ubisoft Connect e GOG, todas detetadas automaticamente.
- Nome da app: Achievement Gambit.
- Foto do perfil: a da Steam.
- Funcionalidades entre amigos: sim, na fase 5.
- Guia de configuração da chave Steam: entregue com a fase 1.
- Jogo nativo de teste: o João não tem nenhum. Proposta: um jogo GOG instalado com o instalador offline, sem Galaxy, que é um jogo nativo legítimo e costuma ter conquistas equivalentes na Steam. O Dark Souls não serve de caso de teste, porque no PC só é vendido através da Steam e aí já é seguido pelo caminho da Steam.

## Fontes

- [Steam Web API Terms of Use](https://steamcommunity.com/dev/apiterms) (limite diário e responsabilidade pela chave)
- [Steamworks: ISteamUserStats](https://partner.steamgames.com/doc/webapi/ISteamUserStats) (GetSchemaForGame, GetPlayerAchievements)
- [Fórum Epic: Web API e conquistas](https://forums.unrealengine.com/t/epic-games-web-api-get-players-total-xp/1138284) (sem acesso público a conquistas)
- [Playnite SuccessStory](https://www.Github.com/Lacro59/playnite-successstory-plugin) (alternativa considerada)
