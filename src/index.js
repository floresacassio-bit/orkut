// Orkut ALᴿᴾ: a rede social do RP, dentro do Discord. Roda como Worker da Cloudflare.
// Segredo (nunca no código): DISCORD_BOT_TOKEN. O resto está em wrangler.jsonc.
import { trataInteracao } from './interacoes.js';
import { criaApi, erroTxt } from './discord.js';
import { COMANDOS } from './comandos.js';
import { criaTabelas } from './db.js';
import { emojisApp, zeraCaches, webhookDo } from './acoes.js';
import { EMOJIS } from './config.js';

const txt = t => new Response(t + '\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
const falta = v => !v || /^COLE/.test(String(v));
let ultimaForca = 0;

// /instalar: cria as tabelas, registra os comandos no servidor e confere se tudo está certo (abra no navegador)
export async function instalar(env, origem, f = fetch) {
  const api = criaApi(env, f), l = [], ok = (b, t) => l.push((b ? '✅ ' : '❌ ') + t);
  if (falta(env.DISCORD_BOT_TOKEN)) return 'ERRO: falta o segredo DISCORD_BOT_TOKEN no painel da Cloudflare.';
  if (falta(env.DISCORD_APP_ID)) return 'ERRO: falta DISCORD_APP_ID.';
  if (falta(env.FEED_CANAL_ID)) return 'ERRO: falta colocar o ID do canal do feed em FEED_CANAL_ID (wrangler.jsonc).';
  try {
    if (!env.DB) throw new Error('banco não ligado: confira "d1_databases" no wrangler.jsonc');
    await criaTabelas(env.DB); ok(true, 'Banco de dados: tabelas prontas.');
  } catch (e) { ok(false, 'Banco de dados: ' + e.message); }
  const canal = await api('GET', '/channels/' + env.FEED_CANAL_ID);
  if (!canal.ok || !canal.json.guild_id) return l.concat('❌ Não achei o servidor pelo canal do feed: ' + erroTxt(canal) + ' (confira FEED_CANAL_ID e se o bot está no servidor).').join('\n');
  ok(true, 'Canal do feed: #' + canal.json.name);
  const r = await api('PUT', `/applications/${env.DISCORD_APP_ID}/guilds/${canal.json.guild_id}/commands`, COMANDOS);
  ok(r.ok, r.ok ? 'Comandos registrados: ' + COMANDOS.map(c => '/' + c.name).join(', ') : 'O Discord recusou os comandos: ' + erroTxt(r) + (r.status === 403 || r.status === 404 ? ' (convide o bot de novo com o escopo "applications.commands")' : ''));
  try { await webhookDo({ env, api, db: env.DB }, env.FEED_CANAL_ID); ok(true, 'Webhook do feed: pronto.'); }
  catch (e) { ok(false, 'Webhook do feed: ' + e.message); }
  if (falta(env.ARQUIVOS_CANAL_ID)) ok(false, 'ARQUIVOS_CANAL_ID não configurado (as fotos de perfil precisam dele).');
  else { const a = await api('GET', '/channels/' + env.ARQUIVOS_CANAL_ID); ok(a.ok, a.ok ? 'Canal de arquivos: #' + a.json.name : 'Canal de arquivos: ' + erroTxt(a) + ' (o bot precisa ver esse canal)'); }
  zeraCaches();
  const em = await emojisApp({ env, api });
  const sem = Object.values(EMOJIS).filter(n => !em[n]);
  ok(!sem.length, sem.length ? 'Faltam emojis do aplicativo (portal do Discord → Emojis): ' + sem.join(', ') + '. Enquanto isso o bot usa emojis comuns.' : 'Emojis do aplicativo: todos enviados.');
  try { const d = env.ARAUTO && await env.ARAUTO.fetch('https://arauto/data-rp'); const j = d && d.ok ? await d.json() : null; ok(!!(j && j.data), j && j.data ? 'Data do RP (vinda do Arauto): ' + j.data : 'Data do RP: o Arauto ainda não respondeu /data-rp (os posts saem sem data até ele ser atualizado).'); }
  catch { ok(false, 'Data do RP: não consegui falar com o Arauto.'); }
  l.push('', 'Endereço para colar em "Interactions Endpoint URL" no portal do Discord: ' + origem + '/interactions');
  return l.join('\n');
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if ((url.pathname === '/interactions' || url.pathname === '/interacoes') && req.method === 'POST') return trataInteracao(req, env, ctx);
    if (url.pathname === '/instalar') {
      if (Date.now() - ultimaForca < 20e3) return txt('Aguarde alguns segundos e tente de novo.');
      ultimaForca = Date.now();
      try { return txt(await instalar(env, url.origin)); } catch (e) { return txt('ERRO: ' + e.message); }
    }
    return txt('Orkut ALᴿᴾ no ar.');
  },
};
