/** O endereço novo do servidor (ver wrangler.toml): o pedido segue tal e qual para o Worker que tem os dados. */
export default {
  fetch: (req: Request, env: { SERVIDOR: { fetch(req: Request): Promise<Response> } }): Promise<Response> => env.SERVIDOR.fetch(req)
}
