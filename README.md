# Ourox

> Chamava-se Achievement Gambit até à versão 0.20.0.

App local para Windows e Steam Deck que deteta os teus jogos (Steam, Epic, EA app, Ubisoft Connect e GOG), lança-os pelo launcher original, recolhe as conquistas da Steam e converte tudo em XP, níveis e distintivos.

## Desenvolvimento

```
npm ci
npm run dev        # abre a app em modo de desenvolvimento
npm test           # testes
npm run typecheck
```

## Gerar o instalador (no Windows)

```
npm ci
npm run dist
```

O instalador fica em `dist/Ourox Setup <versão>.exe`.

## Instalar (amigos)

1. Descarrega `Ourox Setup <versão>.exe` da página [Releases](https://github.com/JoaoVKellen/achievement-gambit/releases/latest) e segue o assistente (podes escolher a pasta). Também há uma versão portátil, `Ourox Portatil <versão>.exe`, que abre sem instalar.
2. Abre a app. Os jogos são detetados automaticamente.
3. Para ver as conquistas da Steam, regista a tua chave em Definições › Steam. O guia está no ecrã e em [docs/guia-chave-steam.md](docs/guia-chave-steam.md).
4. Para juntar as bibliotecas das outras lojas (GOG, Epic Games, Xbox, Ubisoft Connect e EA app), liga as contas em Definições › Contas das lojas. Os jogos da Battle.net e da Rockstar instalados aparecem sozinhos. O guia está no ecrã e em [docs/guia-contas-lojas.md](docs/guia-contas-lojas.md).

A versão instalada avisa ao abrir quando há uma nova versão em Releases, descarrega-a e instala-a com um clique (ou ao fechar). A versão portátil não se atualiza: descarrega a nova à mão. Em Definições › Atualizações, o botão "Procurar atualizações" procura na hora e, se houver versão nova, descarrega-a e instala-a logo.

## Instalar na Steam Deck

1. No Ambiente de Trabalho, descarrega `Ourox-SteamDeck.AppImage` da página [Releases](https://github.com/JoaoVKellen/achievement-gambit/releases/latest). Em Propriedades › Permissões, deixa-o ser executado.
2. Abre-o uma vez, para criar o atalho. Na Steam, vai a Jogos › "Adicionar um jogo não Steam à minha biblioteca" e escolhe o Ourox.
3. Volta ao Modo de Jogo e abre o Ourox. Para os jogos da Epic e da GOG, instala o Heroic na loja Discover e entra lá nas tuas contas.

## Publicar uma versão nova

1. Muda `version` em `package.json` (por exemplo para `0.5.0`), acrescenta as novidades dessa versão em `src/shared/changelog.ts` (há um teste que o exige) e faz commit.
2. Envia esse commit para o ramo `release` (`git push origin main:release`), ou no GitHub abre Actions › "Publicar versão" › "Run workflow".
3. O GitHub gera o instalador e a versão portátil num Windows e o AppImage da Steam Deck num Linux, e publica-os juntos em Releases (separador Actions para acompanhar). As apps instaladas encontram-na ao abrir ou na procura de hora a hora.
