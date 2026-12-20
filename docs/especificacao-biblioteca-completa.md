# Achievement Gambit: biblioteca completa (especificação)

Dec 20, 2026 · @João Kellen

## Visão e objetivos

A biblioteca do Achievement Gambit passa a mostrar todos os jogos que o João tem em cada loja, instalados ou não, ligando a conta de cada loja à app uma única vez.

**Porquê:** na fase 1, os jogos não instalados só aparecem para a Steam, porque é a única loja com uma API oficial que dá a lista da conta. As outras lojas só mostram essa lista a quem inicia sessão.

**Objetivos**

- Ligar as contas GOG, Epic Games, Ubisoft Connect e EA à app, com o login oficial de cada loja.
- Mostrar na biblioteca todos os jogos de cada conta, com o estado instalado ou não instalado.
- Juntar cada jogo com o que a app já deteta no PC, sem criar entradas repetidas.
- Deixar a ligação pronta para, numa fase seguinte, ir buscar as conquistas dessas lojas.

**Não-objetivos**

- Conquistas das outras lojas (ficam para a fase seguinte, com base nesta ligação).
- Comprar, descarregar ou instalar jogos diretamente; “Instalar” continua a abrir o launcher da loja.
- Xbox e PlayStation (não estão nas plataformas da fase 1).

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
| Ubisoft Connect | Página oficial `connect.ubisoft.com/login`; o login termina quando a loja devolve um bilhete de sessão ([integração GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect)) | Serviços da Ubisoft com essa sessão | Média a baixa | Com Ubisoft+ a lista mistura jogos comprados e de subscrição ([relato](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/ubisoft_connect_connection_lost/post172)); pode pedir de novo a verificação em dois passos |
| EA app | Página oficial `accounts.ea.com` ([integração GOG Galaxy](https://www.gog.com/forum/general_beta_gog_galaxy_2.0/origin_ea_play_plugin_doesnt_work/page1)) | Serviços da EA com essa sessão | Baixa | Integrações de terceiros partem com frequência; jogos antigos do EA Play podem aparecer como comprados ([fórum EA](https://forums.ea.com/discussions/ea-originals-discussion-en/my-profile-api-still-has-past-ea-play-origin-access-games-in-it/7593038)) |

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

## Ecrãs

Duas mudanças na interface: uma secção **Contas** em Definições e filtros novos na Biblioteca, no mesmo estilo dos mockups aprovados.

**Definições › Contas** (uma linha por loja, por baixo da Steam)

```
GOG            Ligado como joao_gamer      [Desligar]
Epic Games     Não ligado                  [Ligar conta]
Ubisoft        Ligação expirada            [Ligar outra vez]
EA app         Não ligado                  [Ligar conta]
```

- Cada linha mostra o estado (Não ligado, Ligado como \<nome>, Ligação expirada, Erro na última recolha) e o número de jogos encontrados.
- Ao carregar em **Ligar conta**, aparece primeiro a frase de aviso e depois a janela de login.

**Biblioteca**

- Filtro **Estado:** Todos, Instalados, Não instalados.
- Filtro **Loja:** Steam, GOG, Epic, Ubisoft, EA, Nativos.
- Interruptor **Mostrar jogos de subscrição** (desligado por defeito).
- Os cartões de jogos não instalados aparecem esbatidos, com o botão **Instalar** em vez de **Jogar**.

**Início:** sem mudanças; só mostra jogos com sessões.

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

1. **Base comum:** janela de login isolada, guardar autorizações cifradas, secção Contas em Definições, filtros Estado e Loja na Biblioteca, e horas oficiais da Steam no tempo de jogo e no XP.
2. **GOG:** ligar, renovar, listar jogos, juntar com os instalados.
3. **Epic Games:** o mesmo.
4. **Ubisoft Connect:** o mesmo, mais a marcação de jogos de subscrição.
5. **EA app:** o mesmo, mais a marcação de jogos de subscrição. Se o login da EA estiver partido nessa altura, fica para depois e as outras três avançam.

Cada passo está pronto quando, no PC do João, essa loja mostra “Ligado como \<nome>” e a biblioteca passa a ter os jogos não instalados dessa conta, sem duplicados.

## Questões em aberto

- [ ] O João tem Ubisoft+ ou EA Play? Decide se a marcação de subscrições é testada logo.
- [ ] Mostrar jogos de subscrição fica desligado por defeito: concorda?
- [ ] Ao desligar uma conta, os jogos não instalados dessa loja saem da biblioteca: concorda, ou prefere que fiquem marcados como “conta desligada”?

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
