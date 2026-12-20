# Ligar o Gambit ao Discord: configuração (uma vez, só o João)

Isto faz-se uma vez e demora uns 15 minutos. Quem só usa a app (como o teu amigo) não faz nada disto: carrega em "Entrar com o Discord" em Contas.

**Já feito (20 dez):** a aplicação no Discord (passos 1 a 5) e o ID da conta da Cloudflare (passo 13, já está no código). Falta o SDK (passos 6 a 11) e o token da Cloudflare (passos 12, 12a, 14 e 15).

Os tokens e as chaves vão só para os segredos do GitHub e nunca para uma mensagem.

## 1. Aplicação no Discord (5 min)

1. Abre <https://discord.com/developers/applications> e entra com a tua conta do Discord.
2. Carrega em **New Application**, escreve `Achievement Gambit`, aceita os termos e carrega em **Create**.
3. Na barra da esquerda, na secção **Discord Social SDK**, abre **Getting Started**. Preenche o formulário (nome: Achievement Gambit; plataforma: Windows; motor: outro/próprio) e carrega em **Submit**.
4. Abre **OAuth2**:
   - ativa **Public Client**;
   - em **Redirects**, carrega em **Add Redirect** e escreve `http://127.0.0.1/callback`;
   - carrega em **Save Changes**.
5. Abre **General Information** e copia o **Application ID** (é um número comprido). Manda-mo no chat: não é segredo, aparece em qualquer Rich Presence.
6. Em **Discord Social SDK › Downloads**, escolhe a versão mais recente e descarrega o **C++ SDK** (um ficheiro .zip).

## 2. Repositório privado para o SDK (3 min)

O Discord não deixa pôr o SDK num repositório público, por isso ele fica num repositório privado teu e o GitHub vai buscá-lo quando gera o instalador.

7. Abre <https://github.com/new>, escreve o nome `gambit-discord-sdk`, escolhe **Private** e carrega em **Create repository**.
8. Abre o .zip do passo 6 no teu PC e entra em `discord_social_sdk › bin › release`. Lá está o ficheiro `discord_partner_sdk.dll`.
9. No repositório novo, carrega em **uploading an existing file**, arrasta só o `discord_partner_sdk.dll` e carrega em **Commit changes**.

## 3. Token para o GitHub ir buscar o SDK (3 min)

10. Abre <https://github.com/settings/personal-access-tokens/new>:
    - **Token name:** `gambit sdk`; **Expiration:** 1 ano;
    - **Repository access:** *Only select repositories* › `gambit-discord-sdk`;
    - **Permissions › Repository permissions › Contents:** *Read-only*;
    - carrega em **Generate token** e copia o token.
11. Abre <https://github.com/JoaoVKellen/achievement-gambit/settings/secrets/actions>, carrega em **New repository secret**, nome `DISCORD_SDK_TOKEN`, cola o token e carrega em **Add secret**.

## 4. Cloudflare, para o servidor de perfis (5 min)

12. Cria a conta grátis em <https://dash.cloudflare.com/sign-up>.
12a. Abre **Workers & Pages** uma vez e, se pedir, escolhe o nome do subdomínio `workers.dev` (por exemplo o teu nome de utilizador). É lá que o servidor de perfis vai ficar.
13. (Já feito) Copia o **Account ID**: na página inicial da conta, no menu **⋯** ao lado do nome da conta, **Copy account ID**.
14. Abre <https://dash.cloudflare.com/profile/api-tokens>, carrega em **Create Token**, escolhe o modelo **Edit Cloudflare Workers**, **Continue to summary** e **Create Token**. Copia o token.
15. Em <https://github.com/JoaoVKellen/achievement-gambit/settings/secrets/actions> junta o segredo `CLOUDFLARE_API_TOKEN` com o token do passo 14.

## Depois

Diz-me "feito". Eu publico o servidor de perfis e lanço a 0.11.0. A partir daí, cada pessoa só tem de ir a **Contas › Discord** e carregar em **Entrar com o Discord**.

Para subir o limite de mensagens (100 a cada 2 horas no total da app), há um formulário **Comms Access** no portal do Discord. Só vale a pena se mais pessoas usarem o chat.
