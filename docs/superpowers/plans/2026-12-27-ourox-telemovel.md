# Ourox no telemóvel, versão 1: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Objetivo:** uma app web instalável (iPhone e Android) que mostra a biblioteca, as conquistas e o perfil do Ourox do PC, ligada por código QR.

**Arquitetura:** o PC junta um resumo, comprime-o (gzip), cifra-o com AES-GCM e envia-o ao Worker que já existe (`perfis-gambit`). Cada envio usa uma chave nova, embrulhada com a chave de cada telemóvel; um telemóvel desligado deixa de receber a chave nova e o acesso. O servidor guarda em Durable Objects (SQLite, plano grátis), porque a ligação por código precisa de leituras sempre atuais e o KV pode demorar 60 s. A app do telemóvel é uma segunda página Vite, servida pelo mesmo Worker como ficheiros estáticos.

**Especificação:** https://claude.ai/artifact/JiNZXAAwMd7tRnX2FxTaQN · **Ecrãs:** https://claude.ai/artifact/BphFjuD6HEDSLQs8gPwkh4

## Regras
- Só leitura: não há botão Jogar.
- Nunca saem do PC: chave da Steam, acessos das lojas, caminhos de pastas, mensagens do Discord.
- Código de 24 caracteres (120 bits), válido 5 minutos, para um só telemóvel. O servidor só vê um identificador derivado dele por HKDF.
- Envio no máximo de 30 em 30 minutos e só se algo mudou; ligar um telemóvel envia logo.
- Até 5 telemóveis. Contas sem uso durante 90 dias são apagadas do servidor.
- Textos em português de Portugal. Sem mexer na versão nem no changelog.

## A rever com atenção
1. Relógio do telemóvel errado: o prazo do código conta no servidor.
2. Biblioteca enorme: o resumo tem de caber em 1,8 MB (corta primeiro as conquistas dos jogos parados há mais tempo).
3. Código escrito com minúsculas, espaços, O em vez de 0 ou I em vez de 1.
4. Telemóvel desligado no PC: apaga os dados guardados e volta ao ecrã de ligar.
5. Sem rede ou servidor em erro: continua a mostrar os últimos dados, com a hora.

## Tarefas
- [ ] **1. Cifra e códigos** — `src/shared/mobile/crypto.ts` (`newCode`, `normalizeCode`, `formatCode`, `pairingFrom(code)`, `sealBytes`, `openBytes`, `b64`/`unb64`, `sha256Hex`). Teste: `tests/shared/mobileCrypto.test.ts`.
- [ ] **2. Resumo** — `src/shared/mobile/snapshot.ts` (tipo `MobileSnapshot`, `parseSnapshot`) e `src/main/mobile/snapshot.ts` (`buildSnapshot`, `packSnapshot(s, max)`). Teste: `tests/mobile/snapshot.test.ts`, sem caminhos nem capas locais, limite de tamanho.
- [ ] **3. Servidor** — `server/mobile.ts` (`mobileObject(storage, …)` e `routeMobile`), ligado em `server/worker.ts` antes de `whoIs`; `wrangler.toml` com Durable Object, ficheiros estáticos e limite de pedidos. Teste: `tests/server/mobile.test.ts`.
- [ ] **4. Serviço no PC** — `src/main/mobile/service.ts` (`MobileService`: `view`, `startPairing`, `cancelPairing`, `unlink`, `changed`, `tick`) e `client.ts`. Teste: `tests/mobile/service.test.ts` contra o servidor verdadeiro em memória.
- [ ] **5. Definições › Telemóvel** — API, IPC e `screens/settings/MobilePanel.tsx`. Teste: `tests/renderer/mobilePanel.test.tsx`.
- [ ] **6. App do telemóvel** — `src/movel/` (ligação, dados guardados, quatro separadores, página do jogo, service worker) e `vite.movel.config.ts`. Testes: `tests/movel/*.test.ts(x)`.
- [ ] **7. Publicação** — workflow com instalação e build; build e verificação em tamanho de telemóvel com Playwright.
