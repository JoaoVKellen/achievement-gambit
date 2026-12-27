/**
 * Configuração da ligação ao Discord (0.11.0). O Application ID é público (aparece em qualquer Rich Presence);
 * o endereço do servidor de perfis vem da publicação na Cloudflare. Os dois ficam aqui quando o João
 * acabar o guia docs/guia-discord.md; vazios, o Discord fica "indisponível" na app.
 */
export const DISCORD_APP_ID = '1584351382054506692'
export const PROFILE_SERVER_URL = 'https://perfis-gambit.jgvkrs.workers.dev'
/** nome da biblioteca do Social SDK neste sistema, posta pelo workflow em resources/discord/ */
export const sdkFile = (platform: NodeJS.Platform = process.platform): string =>
  platform === 'win32' ? 'discord_partner_sdk.dll' : 'libdiscord_partner_sdk.so'
