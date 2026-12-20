# Achievement Gambit

App local para Windows que deteta os teus jogos (Steam, Epic, EA app, Ubisoft Connect e GOG), lança-os pelo launcher original, recolhe as conquistas da Steam e converte tudo em XP, níveis e distintivos.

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

O instalador fica em `dist/Achievement Gambit Setup <versão>.exe`.

## Instalar (amigos)

1. Corre `Achievement Gambit Setup <versão>.exe` e segue o assistente (podes escolher a pasta).
2. Abre a app. Os jogos são detetados automaticamente.
3. Para ver as conquistas da Steam, regista a tua chave em Definições › Steam. O guia está no ecrã e em [docs/guia-chave-steam.md](docs/guia-chave-steam.md).

Depois de configurares o repositório de publicação, a app é atualizada sozinha quando houver uma nova versão publicada.
