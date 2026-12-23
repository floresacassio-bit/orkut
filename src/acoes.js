// O que o bot faz no Discord: publicar post, comentário e repost, atualizar contadores, guardar fotos.
import { erroTxt } from './discord.js';
import { Aviso } from './erros.js';
import * as D from './db.js';
import { embedPost, embedsRepost, botoes, linkMsg } from './cartao.js';
import { MAX_FOTO, COR, EMOJIS } from './config.js';
import { resolveMencoes, linhaDeAviso } from './mencoes.js';

const API = 'https://discord.com/api/v10';
const agora = () => Date.now();

// ---- emojis do aplicativo (guardados por 5 minutos) ----
let cacheEmoji = { t: 0, v: null };
export const zeraCaches = () => { cacheEmoji = { t: 0, v: null }; cacheData = { t: 0, v: null }; cacheFoto.clear(); };
export async function emojisApp(c) {
  if (cacheEmoji.v && agora() - cacheEmoji.t < 3e5) return cacheEmoji.v;
  const r = await c.api('GET', `/applications/${c.env.DISCORD_APP_ID}/emojis`);
  const v = {};
  if (r.ok && r.json && Array.isArray(r.json.items)) for (const e of r.json.items) v[e.name] = { id: e.id, name: e.name };
  else return cacheEmoji.v || {};   // não conseguiu ler: usa os emojis comuns por enquanto, sem guardar
  cacheEmoji = { t: agora(), v };
  return v;
}

// ---- data do RP (vem do Arauto, que é a fonte única) ----
let cacheData = { t: 0, v: null };
export async function dataRP(c) {
  if (cacheData.v && agora() - cacheData.t < 3e5) return cacheData.v;
  try {
    if (!c.env.ARAUTO) return null;
    const r = await c.env.ARAUTO.fetch('https://arauto/data-rp');
    if (!r.ok) return null;
    const j = await r.json(), v = j && typeof j.data === 'string' && j.data ? j.data : null;
    cacheData = { t: agora(), v };
    return v;
  } catch { return null; }
}

// ---- imagens ----
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
export function conferirImagem(att, max) {
  if (!att) return null;
  if (!EXT[att.content_type]) return 'A imagem precisa ser PNG, JPG, GIF ou WEBP.';
  if (att.size > max) return `A imagem passa de ${Math.round(max / 1048576)} MB.`;
  return null;
}
async function baixa(c, att) {
  const r = await c.f(att.url);
  if (!r.ok) throw new Aviso('Não consegui baixar a imagem (' + r.status + ').');
  return { bytes: await r.arrayBuffer(), tipo: att.content_type, nome: 'imagem.' + EXT[att.content_type] };
}

// Guarda a foto de perfil numa mensagem do canal de arquivos (assim o link não vence) e devolve onde ficou
export async function guardaFoto(c, att, handle) {
  if (!c.env.ARQUIVOS_CANAL_ID) throw new Aviso('Falta a variável ARQUIVOS_CANAL_ID (canal privado do bot para as fotos).');
  const erro = conferirImagem(att, MAX_FOTO); if (erro) throw new Aviso(erro);
  const img = await baixa(c, att), fd = new FormData();
  fd.append('payload_json', JSON.stringify({ content: 'foto de @' + handle, attachments: [{ id: 0, filename: img.nome }], allowed_mentions: { parse: [] } }));
  fd.append('files[0]', new Blob([img.bytes], { type: img.tipo }), img.nome);
  const r = await c.f(`${API}/channels/${c.env.ARQUIVOS_CANAL_ID}/messages`, { method: 'POST', headers: { Authorization: 'Bot ' + c.env.DISCORD_BOT_TOKEN, 'User-Agent': 'OrkutALRP (alrp, 1.0)' }, body: fd });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Aviso('O Discord não aceitou guardar a foto: ' + r.status + ' (o bot precisa de acesso ao canal de arquivos).');
  return { foto_canal: j.channel_id, foto_msg: j.id };
}
export const apagaFoto = (c, p) => p && p.foto_msg ? c.api('DELETE', `/channels/${p.foto_canal}/messages/${p.foto_msg}`) : null;

// Link atual da foto (o do Discord vence com o tempo, então pedimos a mensagem de novo)
const cacheFoto = new Map();
export async function avatarUrl(c, p) {
  if (!p.foto_msg) return c.origem + '/orkut.png';
  const k = p.foto_canal + ':' + p.foto_msg, g = cacheFoto.get(k);
  if (g && agora() - g.t < 6e5) return g.url;
  const r = await c.api('GET', `/channels/${p.foto_canal}/messages/${p.foto_msg}`);
  const url = r.ok && r.json && r.json.attachments && r.json.attachments[0] && r.json.attachments[0].url;
  if (!url) return c.origem + '/orkut.png';
  cacheFoto.set(k, { t: agora(), url });
  return url;
}

// ---- webhook do canal (um só, criado pelo bot) ----
async function webhookDo(c, canal, refazer = false) {
  if (!refazer) { const w = await D.webhookDe(c.db, canal); if (w) return w; }
  const r = await c.api('POST', `/channels/${canal}/webhooks`, { name: 'Orkut' }, 'Orkut: webhook do feed');
  if (!r.ok || !r.json || !r.json.token) throw new Aviso('Não consegui criar o webhook no canal do feed (' + erroTxt(r) + '). O bot precisa da permissão "Gerenciar webhooks" nesse canal.');
  await D.salvaWebhook(c.db, canal, r.json.id, r.json.token);
  return { canal_id: canal, id: r.json.id, token: r.json.token };
}
async function chamaWebhook(c, metodo, wh, caminho, corpo, arquivo) {
  for (let t = 0; t < 2; t++) {
    let init;
    if (arquivo) { const fd = new FormData(); fd.append('payload_json', JSON.stringify(corpo)); fd.append('files[0]', new Blob([arquivo.bytes], { type: arquivo.tipo }), arquivo.nome); init = { method: metodo, body: fd }; }
    else init = { method: metodo, headers: corpo === undefined ? {} : { 'Content-Type': 'application/json' }, body: corpo === undefined ? undefined : JSON.stringify(corpo) };
    const r = await c.f(`${API}/webhooks/${wh.id}/${wh.token}${caminho}`, init);
    const txt = await r.text(); let json = null; try { json = txt ? JSON.parse(txt) : null; } catch { /* sem JSON */ }
    if (r.status === 429 && t === 0) { await new Promise(ok => setTimeout(ok, Math.min(5000, ((json && json.retry_after) || 1) * 1000))); continue; }
    return { ok: r.ok, status: r.status, json };
  }
}
// Envia no canal; se o webhook foi apagado no Discord, cria outro e tenta de novo
async function enviaNoFeed(c, canal, corpo, arquivo) {
  let wh = await webhookDo(c, canal), r = await chamaWebhook(c, 'POST', wh, '?wait=true&with_components=true', corpo, arquivo);
  if (r.status === 404 || r.status === 401) { await D.apagaWebhook(c.db, canal); wh = await webhookDo(c, canal, true); r = await chamaWebhook(c, 'POST', wh, '?wait=true&with_components=true', corpo, arquivo); }
  return r;
}

// ---- contadores nos botões de um post ----
export async function atualizaBotoes(c, postId) {
  const p = await D.postPorId(c.db, postId);
  if (!p || !p.msg_id || p.apagado) return;
  const wh = await D.webhookDe(c.db, p.canal_id); if (!wh) return;
  const em = await emojisApp(c), n = await D.contadores(c.db, postId);
  await chamaWebhook(c, 'PATCH', wh, '/messages/' + p.msg_id, { components: botoes(postId, n, em) });
}
export async function botoesAtuais(c, postId) { return botoes(postId, await D.contadores(c.db, postId), await emojisApp(c)); }

const ZERO = { curtidas: 0, comentarios: 0, reposts: 0 };
const textoErro = (r, o) => `O Discord recusou ${o} (${erroTxt(r)}).`;

// Cria a linha no banco, publica e guarda o ID da mensagem; se falhar, desfaz a linha
async function publica(c, { perfil, tipo, alvo_id, texto, autor, montaEmbeds, arquivo, mencoes }) {
  const canal = c.env.FEED_CANAL_ID;
  if (!canal || /^COLE/.test(canal)) throw new Aviso('Falta configurar FEED_CANAL_ID (o canal do feed) no wrangler.jsonc.');
  const [em, data] = await Promise.all([emojisApp(c), dataRP(c)]);
  const id = await D.criaPost(c.db, { perfil_id: perfil.id, tipo, alvo_id, texto, canal_id: canal, data_rp: data, autor });
  try {
    const embeds = await montaEmbeds({ id, em, data });
    const corpo = { username: perfil.nome.slice(0, 80), avatar_url: await avatarUrl(c, perfil), embeds, components: botoes(id, ZERO, em), allowed_mentions: { parse: [], users: mencoes ? mencoes.usuarios : [], roles: mencoes ? mencoes.cargos : [] } };
    if (mencoes && (mencoes.usuarios.length || mencoes.cargos.length)) corpo.content = linhaDeAviso(mencoes);
    if (arquivo) corpo.attachments = [{ id: 0, filename: arquivo.nome }];
    const r = await enviaNoFeed(c, canal, corpo, arquivo);
    if (!r.ok || !r.json) throw new Aviso(textoErro(r, 'a publicação'));
    await D.defineMsg(c.db, id, r.json.channel_id, r.json.id);
    return { id, canal: r.json.channel_id, msg: r.json.id };
  } catch (e) { await D.removePost(c.db, id); throw e; }
}

export async function publicaPost(c, { perfil, texto, imagem, autor }) {
  const arquivo = imagem ? await baixa(c, imagem) : null, m = await resolveMencoes(c.db, texto, autor);
  const r = await publica(c, { perfil, tipo: 'post', texto, autor, arquivo, mencoes: m,
    montaEmbeds: ({ id, em, data }) => [embedPost({ perfil, texto: m.texto, id, dataRP: data, em, imagem: arquivo && 'attachment://' + arquivo.nome })] });
  return { ...r, link: linkMsg(c.guildId, r.canal, r.msg) };
}

export async function publicaComentario(c, { perfil, alvo, texto, autor }) {
  const link = linkMsg(c.guildId, alvo.canal_id, alvo.msg_id);
  const m = await resolveMencoes(c.db, texto, autor);
  const r = await publica(c, { perfil, tipo: 'comentario', alvo_id: alvo.id, texto, autor, mencoes: m,
    montaEmbeds: ({ id, em, data }) => [embedPost({ perfil, texto: m.texto, id, dataRP: data, em, resp: { nome: alvo.p_nome, link } })] });
  await atualizaBotoes(c, alvo.id).catch(e => console.error('orkut', e && e.message));
  return { ...r, link: linkMsg(c.guildId, r.canal, r.msg) };
}

export async function publicaRepost(c, { perfil, alvo, autor }) {
  const raiz = alvo.tipo === 'repost' ? await D.postPorId(c.db, alvo.alvo_id) : alvo;
  if (!raiz || raiz.apagado || !raiz.msg_id) throw new Aviso('O post original não existe mais.');
  if (await D.jaRepostou(c.db, perfil.id, raiz.id)) throw new Aviso(`**${perfil.nome}** já repostou esse post.`);
  // o cartão do original, como está agora (com a imagem)
  let original = null;
  const m = await c.api('GET', `/channels/${raiz.canal_id}/messages/${raiz.msg_id}`);
  const e0 = m.ok && m.json && m.json.embeds && m.json.embeds[0];
  if (e0) { original = { color: e0.color, description: e0.description, footer: e0.footer && { text: e0.footer.text } }; if (e0.image && e0.image.url) original.image = { url: e0.image.url }; }
  else original = { color: COR, description: `**${raiz.p_nome}** · @${raiz.p_handle}\n\n${raiz.texto || ''}`.slice(0, 4000), footer: { text: 'post:' + raiz.id } };
  const r = await publica(c, { perfil, tipo: 'repost', alvo_id: raiz.id, texto: null, autor,
    montaEmbeds: ({ id, em, data }) => embedsRepost({ perfil, id, dataRP: data, em, original }) });
  await atualizaBotoes(c, raiz.id).catch(e => console.error('orkut', e && e.message));
  return { ...r, link: linkMsg(c.guildId, r.canal, r.msg) };
}

// Apaga a mensagem do feed e marca o post como apagado
export async function apagaPost(c, p) {
  const wh = p.canal_id && await D.webhookDe(c.db, p.canal_id);
  if (wh && p.msg_id) await chamaWebhook(c, 'DELETE', wh, '/messages/' + p.msg_id);
  await D.marcaApagado(c.db, p.id);
  if (p.alvo_id) await atualizaBotoes(c, p.alvo_id).catch(e => console.error('orkut', e && e.message));
}

export { webhookDo, EMOJIS };
