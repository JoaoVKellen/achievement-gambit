# Guia: ligar as contas das lojas

As contas ligam-se em **Definições › Contas das lojas**. Cada loja tem um botão **Guia** com estes mesmos passos.

Regras para todas as lojas:

- O login é feito numa janela com a página oficial da loja. A app nunca vê nem guarda a tua palavra-passe.
- A app guarda só a autorização que a loja devolve, cifrada com a proteção do Windows. Nunca aparece em texto, nem nos registos.
- Se uma loja falhar, as outras continuam a funcionar e os jogos já conhecidos não desaparecem.
- Ao carregar em **Desligar**, a autorização é apagada deste PC. Os jogos que não estão instalados ficam na biblioteca, marcados "Conta desligada".

## GOG

**O que traz:** a biblioteca completa da conta GOG (jogos instalados e não instalados), com as capas.

**O que ainda não traz:** as conquistas e as horas da GOG. As horas destes jogos são as medidas pela app.

1. Carrega em **Ligar conta**. Abre-se uma janela com a página oficial de login da GOG (auth.gog.com).
2. Entra com o teu e-mail e palavra-passe da GOG, como no site.
3. Se tiveres a verificação em dois passos, escreve o código que a GOG te enviar por e-mail.
4. A janela fecha-se sozinha e a linha passa a **Ligado como &lt;nome&gt;**. Os jogos aparecem na Biblioteca em poucos segundos.

Para terminar também a sessão do lado da GOG, muda a palavra-passe em gog.com › Definições › Segurança.

## Steam: horas oficiais

Com a chave da Steam registada (ver [guia-chave-steam.md](guia-chave-steam.md)), a app passa a usar as horas oficiais da Steam. Em cada jogo mostra o maior valor entre as horas da loja e as horas medidas pela app, e diz de onde vem: "46 h (Steam)" ou "12 h (medido pela app)".

## Problemas comuns

- A janela fica em branco: verifica a ligação à internet e tenta outra vez.
- Aparece um CAPTCHA: resolve-o na própria janela, como no site.
- "Ligação expirada": a loja deixou de aceitar a autorização. Carrega em **Ligar outra vez**.
- "Erro na última recolha": a loja pode ter mudado o serviço. Os jogos já conhecidos continuam na biblioteca.

As próximas lojas (Epic, Xbox, Ubisoft, EA, Battle.net e Rockstar) entram neste guia à medida que forem lançadas.
