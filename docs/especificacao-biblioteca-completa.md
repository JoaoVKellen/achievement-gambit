# Achievement Gambit: biblioteca completa (especificação)

Dec 20, 2026 · @João Kellen

## Visão e objetivos

A biblioteca do Achievement Gambit passa a mostrar todos os jogos que o João tem em cada loja, instalados ou não, ligando a conta de cada loja à app uma única vez.

**Porquê:** na fase 1, os jogos não instalados só aparecem para a Steam, porque é a única loja com uma API oficial que dá a lista da conta. As outras lojas só mostram essa lista a quem inicia sessão.

**Objetivos**

- Ligar as contas GOG, Epic Games, Ubisoft Connect, EA, Xbox e Rockstar à app, com o login oficial de cada loja (a Steam continua com a chave pessoal).
- Mostrar na biblioteca todos os jogos de cada conta, com o estado instalado ou não instalado.
- Juntar cada jogo com o que a app já deteta no PC, sem criar entradas repetidas.
- Ir buscar as conquistas de cada loja, onde a loja as disponibiliza, e usar um plano de recurso (Steam, depois Xbox) quando a loja do jogo não as tem.
- Ter, para cada plataforma, um guia de ligação dentro da app, à semelhança do guia da chave Steam.

**Não-objetivos**

- Comprar, descarregar ou instalar jogos diretamente; “Instalar” continua a abrir o launcher da loja.
- PlayStation (não está nas plataformas da app).
- Marcar conquistas à mão (continua fora, como na fase 1).

**Anti-objetivos** (falha mesmo que funcione)

- A app ver, guardar ou pedir a palavra-passe de qualquer loja.
- Autorizações guardadas em texto simples ou enviadas para outro sítio que não a própria loja.
- Uma loja que deixe de responder partir a biblioteca das outras.

## Como funciona para o utilizador

Cada loja liga-se uma vez, em Definições, através da página de login oficial dessa loja; a partir daí a biblioteca atualiza-se sozinha.

1. Em **Definições › Contas**, o João carrega em **Ligar conta** ao lado da loja (por exemplo, GOG).
2. Abre-se uma janela da app com a página de login oficial da loja (o mesmo endereço que o launcher usa). O João entra como sempre, incluindo a verificação em dois passos, se a tiver.
3. A loja termina o login e devolve uma autorização à app. A janela fecha-se sozinha.
4. A app guarda essa autorização cifrada no PC e mostra **“Ligado como \<nome na loja>”**.
5. A app vai buscar a lista de jogos da conta e junta-a à biblioteca. Os jogos que não estão no PC aparecem com o botão **Instalar**.
6. Nas recolhas seguintes (ao arrancar, a cada 6 horas e no botão **Atualizar**), a app renova a autorização quando expira e atualiza a lista.
7. Se a loja deixar de aceitar a autorização, a conta passa a **“Ligação expirada”** e o João volta ao passo 1. Os jogos já conhecidos continuam na biblioteca.

**Desligar conta** apaga a autorização guardada. Os jogos dessa loja que não estejam instalados desaparecem da biblioteca; os instalados continuam, porque a deteção local não depende da conta.

## Método por loja

Nenhuma destas lojas tem uma API pública para isto: a app usa o mesmo login e os mesmos serviços que o launcher oficial e que apps como o Playnite, o Heroic e o Legendary usam há anos.

| Loja | Login | Lista de jogos | Fiabilidade | Notas |
| --- | --- | --- | --- | --- |
| GOG | Página oficial `auth.gog.com`, com o identificador público do GOG Galaxy; a loja devolve um código que a app troca por uma autorização renovável ([documentação não oficial](https://gogapidocs.readthedocs.io/en/latest/auth.html)) | Lista de produtos da conta em `embed.gog.com` ([exemplo](https://deepwiki.com/utkarshdalal/GameNative/5.2-gog-and-epic-integration)) | Alta | A autorização dá acesso amplo à conta, por isso é guardada como uma palavra-passe |
| Epic Games | OAuth2 com o identificador público do launcher; depois do login a Epic mostra um `authorizationCode` que a app apanha ([egs-api](https://docs.rs/crate/egs-api/0.11.0/source/README.md)) | Serviço de biblioteca da conta, paginado ([Legendary](https://github.com/legendary-gl/legendary)) | Alta a média | É o método do Legendary e do Heroic |
| Xbox | Conta Microsoft (OAuth), trocada por um token Xbox e depois por um token XSTS ([fluxo documentado pela Microsoft](https://learn.microsoft.com/en-us/gaming/gdk/_content/gc/commerce/service-to-service/xstore-requesting-a-userstoreid-from-services)) | Histórico de títulos da conta e serviço de conquistas da Xbox ([xbox-webapi](https://pypi.org/project/xbox-webapi/2.0.11)) | Média | Serviços sem documentação pública; também cobre jogos do Game Pass e da Microsoft Store |
| Ubisoft Connect | Página oficial `connect.ubisoft.com/login`; o login termina quando a loja devolve um bilhete de sessão ([integração GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect)) | Serviços da Ubisoft com essa sessão | Média a baixa | Com Ubisoft+ a lista mistura jogos comprados e de subscrição ([relato](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect_connection_lost/post172)); pode pedir de novo a verificação em dois passos |
| EA app | Página oficial `accounts.ea.com` ([integração GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/origin_ea_play_plugin_doesnt_work/page1)) | Serviços da EA com essa sessão | Baixa | Integrações de terceiros partem com frequência; jogos antigos do EA Play podem aparecer como comprados ([fórum EA](https://forums.ea.com/discussions/ea-originals-discussion-en/my-profile-api-still-has-past-ea-play-origin-access-games-in-it/7593038)) |
| Rockstar | Jogos instalados: lidos do PC, como nas outras lojas. Conta: login do Social Club, como faz a [integração Rockstar do GOG Galaxy](https://github.com/tylerbrawl/Galaxy-Plugin-Rockstar) | Biblioteca do Social Club com essa sessão | Baixa | Catálogo pequeno (cerca de uma dezena de jogos); o launcher junta jogos comprados noutras lojas ([Rockstar](https://support.rockstargames.com/en-US/articles/3Q7s5Wsyo4ZAkzv7z5p9s9/adding-steam-and-non-steam-installations-to-the-rockstar-games-launcher)) |

**Battle.net (acrescentado a 20/12):** os jogos instalados lêem-se do ficheiro `product.db` do agente Battle.net em ProgramData ([referência](https://list.winehq.org/mailman3/hyperkitty/list/wine-bugs@winehq.org/message/PUG4VP5GWS2LUEWTUECPRFIRTGXOBD2A)). A biblioteca completa precisa de login na página oficial da Blizzard, como no Playnite, que só guarda o cookie da sessão ([Playnite](https://github.com/ofear/playnite)). A Battle.net não regista horas de jogo ([fórum GOG](https://gog.com/forum/general_beta_gog_galaxy_2.0/any_way_to_track_blizzard_games_1)), por isso as horas são só as medidas pela app. Não há serviço geral de conquistas: usa o plano de recurso. Fiabilidade: média para os instalados, baixa para a biblioteca.

**Regra comum:** cada loja é um módulo isolado com a mesma interface (ligar, renovar, listar jogos, desligar). Os pormenores de cada serviço ficam escondidos dentro do módulo, para que uma mudança numa loja só obrigue a mexer nesse módulo.

## Segurança e privacidade

A app nunca toca na palavra-passe: o João escreve-a apenas na página oficial da loja, e a app guarda só a autorização que a loja devolve, cifrada como a chave da Steam.

- **Janela de login isolada:** abre só o domínio oficial de cada loja (`auth.gog.com`, `epicgames.com`, `connect.ubisoft.com`, `accounts.ea.com`), numa sessão separada da app, sem acesso ao `window.gambit`. Qualquer navegação para fora desses domínios é bloqueada.
- **Apanhar a autorização:** a app lê apenas o código ou bilhete no endereço final do login; não lê o conteúdo das páginas nem os campos do formulário.
- **Guardar:** cada autorização fica cifrada com o `safeStorage` do Windows, num ficheiro por loja. Nunca em texto simples, nunca nos registos, nunca enviada à interface.
- **Sessão da janela apagada:** depois de apanhar a autorização, os cookies da janela de login são limpos.
- **Pedidos:** a app só fala com os servidores da própria loja; nenhum dado sai para outro sítio.
- **Desligar:** apaga a autorização local. A Definições mostra também onde, no site de cada loja, se podem revogar as sessões ativas.
- **Aviso ao ligar:** antes do login, a app explica numa frase que a autorização dá acesso à conta da loja e que fica guardada só neste PC.

## Biblioteca: junção e estados

Os jogos vindos das contas juntam-se aos que a app já deteta no PC pela mesma regra da fase 1: ligação por identificador da loja, depois por nome normalizado.

- **Mesmo jogo, mesma loja:** o identificador que a conta devolve é o mesmo que a deteção local usa (número do produto GOG, identificador da Epic, número da Ubisoft, oferta da EA). Se coincidir, é o mesmo jogo.
- **Mesmo jogo, lojas diferentes:** junta-se pelo nome normalizado (sem ™, ®, maiúsculas nem espaços repetidos), como “ELDEN RING™” na Steam e “Elden Ring” na Epic.
- **Estados de cada jogo:** Instalado (detetado no PC), Não instalado (só na conta) ou Instalado mas fora da conta (detetado no PC sem aparecer na conta, por exemplo de outra conta).
- **Subscrições:** jogos de Ubisoft+ ou EA Play ficam marcados como “Subscrição” e escondidos por defeito, para não encherem a biblioteca com jogos que não são do João.
- **DLC e pacotes:** só entram jogos base; DLC, pacotes e ferramentas são filtrados.
- **Jogo removido da conta:** se deixar de aparecer na lista e não estiver instalado, sai da biblioteca; o histórico de sessões e conquistas fica guardado.
- **Capas:** jogos que também existam na Steam usam a imagem da Steam; os outros usam a imagem que a loja devolve com a lista, quando existe.

## Tempo de jogo

O tempo de jogo mostrado e o XP de tempo de jogo passam a usar as horas oficiais de cada loja, incluindo as horas jogadas antes de o João usar a app (decisão do João, 20 dez 2026).

| Loja | Origem das horas | Quando |
| --- | --- | --- |
| Steam | Tempo total que a Steam devolve com a lista de jogos da conta (já recebido pela app) | Logo na primeira entrega |
| GOG, Epic | Serviços da conta ligados nesta fase, quando devolvem o tempo de jogo | Com a ligação de cada loja |
| Ubisoft, EA | A confirmar se os serviços devolvem o tempo de jogo | Com a ligação de cada loja |
| Jogos nativos e lojas sem horas | Sessões medidas pela app | Como hoje |

**Regras**

- **Horas de um jogo** = o maior valor entre as horas oficiais da loja e as horas medidas pela app. Assim nada conta a dobrar e nada se perde se a loja estiver desatualizada.
- **Jogo em várias lojas:** somam-se as horas oficiais de cada loja.
- **XP de tempo de jogo:** 5 XP por hora completa, sobre as horas acima. O perfil arranca com o XP do histórico na primeira recolha.
- **Conquistas da app de horas** (10, 50 e 100 horas) usam as mesmas horas, por isso jogos antigos desbloqueiam-nas logo.
- **Sequências de dias e “Regresso”** continuam a usar só as sessões medidas pela app, porque as lojas não dizem em que dias se jogou.
- **Cada jogo mostra a origem:** “46 h (Steam)” ou “12 h (medido pela app)”.

## Conquistas por loja e plano de recurso

Cada jogo usa primeiro as conquistas da loja onde está; quando essa loja não as tem, a app vai buscar a lista à Steam e, em último caso, à Xbox.

| Loja | Conquistas da conta | Estado |
| --- | --- | --- |
| Steam | API oficial (já na fase 1) | Confirmado |
| Xbox | Serviço de conquistas da conta Xbox, com a mesma autorização da biblioteca | A implementar |
| GOG | Serviços do GOG Galaxy com a autorização da conta | A confirmar no desenvolvimento |
| Epic Games | Serviços do launcher com a autorização da conta; pode não existir acesso | A confirmar no desenvolvimento |
| Ubisoft Connect | Serviços da Ubisoft com a sessão da conta | A confirmar no desenvolvimento |
| EA app | Serviços da EA com a sessão da conta | A confirmar no desenvolvimento |
| Rockstar | Sem serviço conhecido | Usa o plano de recurso |

**Plano de recurso** (para um jogo cuja loja não dá conquistas, por exemplo um jogo da Ubisoft):

1. Conquistas da loja do jogo, se existirem.
2. Se não, a lista de conquistas do mesmo jogo na Steam (encontrado pelo nome normalizado).
3. Se não, a lista do mesmo jogo na Xbox.
4. Se nenhuma existir, o jogo fica só com as conquistas da app.

**XP (decidido pelo João):** as conquistas vindas do plano de recurso dão XP como as outras, com a raridade da loja de onde vêm (percentagem global da Steam ou da Xbox).

**Limite importante:** a lista vinda de outra loja diz *que* conquistas existem, mas não diz *quais* o João desbloqueou, porque ele jogou noutra loja. Como não há marcação manual, o XP entra quando uma fonte confirma o desbloqueio:

- Se o João também jogou esse jogo na Xbox (por exemplo pelo Game Pass), as conquistas da Xbox contam e dão XP.
- Nos jogos com regras de save (fase dos jogos nativos), a app confirma algumas pelo save do jogo e dá o XP.
- As restantes aparecem com o distintivo da loja de origem e o estado **“por confirmar”**, e passam a dar XP assim que alguma fonte as confirme.

## Ecrãs

Duas mudanças na interface: uma secção **Contas** em Definições e filtros novos na Biblioteca, no mesmo estilo dos mockups aprovados.

**Definições › Contas** (uma linha por loja, por baixo da Steam)

```
Steam          Ligado como joao_gamer      [Guia] [Trocar chave]
GOG            Ligado como joao_gamer      [Guia] [Desligar]
Epic Games     Não ligado                  [Guia] [Ligar conta]
Xbox           Não ligado                  [Guia] [Ligar conta]
Ubisoft        Ligação expirada            [Guia] [Ligar outra vez]
EA app         Não ligado                  [Guia] [Ligar conta]
Rockstar       Não ligado                  [Guia] [Ligar conta]
```

- Cada linha mostra o estado (Não ligado, Ligado como \<nome>, Ligação expirada, Erro na última recolha) e o número de jogos encontrados.
- Ao carregar em **Ligar conta**, aparece primeiro a frase de aviso e depois a janela de login.
- **Guia de cada plataforma**, no mesmo formato do guia da chave Steam (passos numerados, ligações para o site da loja e o que fazer se correr mal), também guardado em `docs/` no repositório:
  - Steam: obter a chave pessoal e tornar os detalhes de jogo públicos (já existe).
  - GOG, Epic, Ubisoft, EA, Rockstar: carregar em Ligar conta, entrar na página oficial, verificação em dois passos, e como revogar o acesso no site da loja.
  - Xbox: entrar com a conta Microsoft, aceitar o pedido de acesso, tornar o histórico de jogos visível nas definições de privacidade da Xbox, e como revogar o acesso.
  - Para cada loja, o que a ligação dá (biblioteca, conquistas, horas) e o que não dá.

**Biblioteca**

- Filtro **Estado:** Todos, Instalados, Não instalados.
- Filtro **Loja:** Steam, GOG, Epic, Ubisoft, EA, Nativos.
- Interruptor **Mostrar jogos de subscrição** (desligado por defeito).
- Os cartões de jogos não instalados aparecem esbatidos, com o botão **Instalar** em vez de **Jogar**.

**Início:** sem mudanças; só mostra jogos com sessões.

## Direção visual e personalização do perfil

**Estilo inspirado no macOS Tahoe.** A referência é o Liquid Glass, o material translúcido que a Apple usa no macOS Tahoe 26 ([Apple](https://www.apple.com/bg/newsroom/2025/06/apple-introduces-a-delightful-and-elegant-new-software-design/)):

- Barra lateral e barras de topo em vidro translúcido, a flutuar por cima do conteúdo, com cantos arredondados concêntricos.
- Cartões de jogo que ao passar o cursor sobem ligeiramente, aumentam um pouco, ganham sombra e um brilho de vidro que segue o rato.
- Conquistas e distintivos com um “pop” (animação com mola) ao passar o cursor e ao desbloquear, e uma dica em vidro com raridade, XP e data.
- Botões e filtros em cápsula de vidro que mudam de forma suavemente ao trocar de estado.
- Modo claro e escuro mantêm-se; com “reduzir movimento” ligado no Windows, as animações ficam mínimas.

**Personalização do perfil.**

- Galeria de ícones de conquistas e de etiquetas (tags) originais, criados com o Nano Banana (Gemini), no mesmo estilo de vidro.
- Cada utilizador escolhe um ícone de perfil e até três etiquetas para mostrar no perfil; algumas desbloqueiam-se com níveis, distintivos ou títulos.
- As imagens vão dentro da app; não são descarregadas da internet.

## Riscos e limites

O risco principal é uma loja mudar o login ou o serviço sem aviso; a resposta é isolar cada loja e nunca deixar uma falha apagar jogos já conhecidos.

| Risco | Impacto | Resposta |
| --- | --- | --- |
| Uma loja muda o login ou o serviço | Essa loja deixa de atualizar | Módulo isolado; estado “Erro na última recolha”; as outras lojas e os jogos já conhecidos continuam |
| Termos de uso das lojas | Uso não oficial dos serviços da conta | Só leitura da lista de jogos, nada de compras ou downloads; o mesmo uso que o Playnite e o Heroic |
| Autorização roubada do PC | Acesso à conta da loja | Cifrada com `safeStorage` (só o utilizador do Windows a consegue ler); botão Desligar; ligação ao sítio de revogação |
| Verificação em dois passos repetida (Ubisoft) | Login pedido mais vezes | Mostrar “Ligação expirada” em vez de falhar em silêncio |
| Subscrições misturadas (Ubisoft+, EA Play) | Biblioteca cheia de jogos não comprados | Marcados como Subscrição e escondidos por defeito |
| Página de login com CAPTCHA | Login mais lento | O João resolve-o na própria janela, como no site |

## Ordem de entrega

A entrega vai da loja mais fiável para a menos fiável, e cada passo sai numa versão portátil nova que o João pode testar.

1. **Base comum:** janela de login isolada, guardar autorizações cifradas, secção Contas em Definições com o guia de cada loja, filtros Estado e Loja na Biblioteca, e horas oficiais da Steam no tempo de jogo e no XP.
2. **GOG:** ligar, renovar, listar jogos, horas e conquistas, juntar com os instalados.
3. **Epic Games:** o mesmo.
4. **Xbox:** o mesmo, e a Xbox passa a servir de último recurso para listas de conquistas.
5. **Plano de recurso de conquistas** (Steam, depois Xbox) para jogos sem conquistas na sua loja.
6. **Ubisoft Connect:** o mesmo que a GOG, mais a marcação de jogos de subscrição.
7. **EA app:** o mesmo, mais a marcação de jogos de subscrição.
8. **Rockstar:** deteção dos jogos instalados, ligação da conta Social Club e lista de jogos; conquistas pelo plano de recurso.

Se o login de uma loja estiver partido quando chegarmos a ela, essa loja fica para depois e as seguintes avançam.

Cada passo está pronto quando, no PC do João, essa loja mostra “Ligado como \<nome>” e a biblioteca passa a ter os jogos não instalados dessa conta, sem duplicados.

## Questões em aberto

- [x] Ubisoft+ e EA Play: o João não sabe se tem; a marcação de subscrições é feita e testada para as duas.
- [x] Jogos de subscrição: aparecem por defeito, com a etiqueta “Subscrição”.
- [x] Ao desligar uma conta, os jogos não instalados ficam na biblioteca marcados como “conta desligada”.
- [x] Conquistas vindas do plano de recurso dão XP: sim.

## Fontes

- [GOG API, autenticação (documentação não oficial)](https://gogapidocs.readthedocs.io/en/latest/auth.html)
- [GameNative, integração GOG e Epic](https://deepwiki.com/utkarshdalal/GameNative/5.2-gog-and-epic-integration)
- [egs-api, cliente da API da Epic](https://docs.rs/crate/egs-api/0.11.0/source/README.md)
- [Legendary](https://github.com/legendary-gl/legendary)
- [Integração Ubisoft Connect no GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect)
- [Ubisoft+ e biblioteca incompleta](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect_connection_lost/post172)
- [Integração EA no GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/origin_ea_play_plugin_doesnt_work/page1)
- [Fórum EA: jogos EA Play antigos na lista](https://forums.ea.com/discussions/ea-originals-discussion-en/my-profile-api-still-has-past-ea-play-origin-access-games-in-it/7593038)
- [Playnite: como as contas são ligadas](https://github.com/sysfce2/Playnite)
- [Microsoft: troca da conta Microsoft por tokens Xbox e XSTS](https://learn.microsoft.com/en-us/gaming/gdk/_content/gc/commerce/service-to-service/xstore-requesting-a-userstoreid-from-services)
- [xbox-webapi (biblioteca não oficial)](https://pypi.org/project/xbox-webapi/2.0.11)
- [Integração Rockstar do GOG Galaxy](https://github.com/tylerbrawl/Galaxy-Plugin-Rockstar)
- [Rockstar: jogos de outras lojas no launcher](https://support.rockstargames.com/en-US/articles/3Q7s5Wsyo4ZAkzv7z5p9s9/adding-steam-and-non-steam-installations-to-the-rockstar-games-launcher)
