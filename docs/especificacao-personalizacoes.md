# Personalização da app e do perfil

Pedido do João a 22 de dezembro de 2026, aprovado a partir dos conceitos desenhados nesse dia.
Regra geral: quem não mexer em nada continua a ver a app e o perfil como estavam.

## App (Definições › Aparência)

- **Temas completos**: De sempre, Ourox, Néon, Terminal, BD, Cartucho e Abismo. Um toque muda cores, fundo, letra, cantos e menu; cada parte afina-se depois. O botão lua/sol troca o tema pelos tons normais e, ao voltar, o tema também volta.
- **Cor da app**: a de sempre ou sete cores, com versões escuras para os temas claros. O texto dos botões é preto ou branco conforme a cor, com contraste de pelo menos 4,5:1. Com "Cores: Do jogo", a arte do jogo continua a mandar no acento.
- **Fundo**: nenhum, dunas, grelha, ondas, estrelas, pontos ou ecrã antigo. Parado com "reduzir movimento".
- **Letra, cantos e menu**: seis letras, incluídas no instalador; cantos retos, suaves ou redondos; menu ao lado, só ícones ou em baixo.
- **Código do tema**: texto `OUROX-…` para copiar e colar. Só leva a aparência, nunca dados da conta. Um código estragado é recusado inteiro.
- **Início por peças**: ligar, desligar e ordenar. Peças novas: Quase a cair, Amigos a jogar, A sair em breve e Neste dia. Uma peça sem nada para mostrar não aparece.
- **Aviso de conquista**: Ilha (o de hoje), Épico, Cartucho ou Mínimo. Os últimos três aparecem sempre numa janela própria, que não rouba cliques nem foco.
- **Ícone**: Ouro, Bronze (nível 10), Prata (30), Safira (80), Obsidiana (100) ou Do teu tema. Muda na janela, na barra de tarefas com a app aberta e junto ao relógio. O atalho do ambiente de trabalho fica com o de ouro, porque é o instalador que o cria.
- **Jogos a 100%** na Biblioteca: nada, selo, moldura ou folha de ouro.

Guarda-se tudo em `sync_state`, na chave `appearance_custom` (JSON validado em `src/shared/appStyle.ts`).

## Perfil

- **Cabeçalho**: Clássico, Cartaz ou Dividido. **Letra do nome**: Atual, Brasão, Marcador, Píxel ou Técnica. **Cartões**: Atual, Metal, Papel ou Holograma.
- **Autocolantes** no banner, até 8, arrastados com o rato ou com as setas do teclado. São os emblemas já ganhos.
- **Entrada** quando alguém abre o perfil: nenhuma, Cortina, Clarão ou Portal. Dura menos de 1,5 s e não aparece com "reduzir movimento".
- **Secções novas**, desligadas de origem: Banda sonora, ADN de jogador, Estante de troféus, Os meus cinco e Linha da vida. A música só toca se quem visita carregar.
- **Cartão de jogador**: bronze, prata (30), ouro (50) ou holograma (100), que se guarda como imagem.
- **Cartão ao passar o rato** (27 dez): parar o rato num amigo, em Amigos ou em Início › Amigos a jogar, abre um cartão com banner, foto e moldura, nome, título, nível, etiquetas, estado ou jogo aberto e números (se não estiverem escondidos). Carregar abre o perfil. Quem não tem o Ourox aparece só com nome, foto e estado. Só pede o perfil quando o rato para.
- Os amigos veem o mesmo, desde que tenham uma versão com estas opções. Numa versão antiga veem o perfil como dantes.
