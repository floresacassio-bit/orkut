// Leitura e escrita no banco (D1). Nada de Discord aqui.
import { TABELAS } from './schema.js';

export const criaTabelas = db => db.batch(TABELAS.map(s => db.prepare(s)));

const um = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const varios = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results || [];
const exec = (db, sql, ...args) => db.prepare(sql).bind(...args).run();

// ---- perfis ----
export const perfilPorId = (db, id) => um(db, 'SELECT * FROM perfis WHERE id = ?', id);
export const perfilPorHandle = (db, h) => um(db, 'SELECT * FROM perfis WHERE handle = ?', h);
export const contaPerfis = async (db, dono) => (await um(db, 'SELECT COUNT(*) AS n FROM perfis WHERE dono = ? AND npc = 0', dono)).n;

// Perfis que uma pessoa pode usar: os dela e, se for da administração, os NPCs. `todos` = qualquer perfil (admin).
export async function listaPerfis(db, { dono, npcs = false, todos = false, q = '', limite = 25 }) {
  const like = '%' + String(q).replace(/[%_\\]/g, '\\$&').toLowerCase() + '%';
  const filtro = todos ? '1 = 1' : npcs ? '(dono = ? OR npc = 1)' : 'dono = ?';
  const args = todos ? [] : [dono];
  return varios(db, `SELECT * FROM perfis WHERE ${filtro} AND (lower(nome) LIKE ? ESCAPE '\\' OR handle LIKE ? ESCAPE '\\') ORDER BY nome COLLATE NOCASE LIMIT ?`, ...args, like, like, limite);
}

export async function criaPerfil(db, p) {
  const r = await exec(db, 'INSERT INTO perfis (dono, nome, handle, foto_canal, foto_msg, verificado, npc, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    p.dono ?? null, p.nome, p.handle, p.foto_canal ?? null, p.foto_msg ?? null, p.verificado ? 1 : 0, p.npc ? 1 : 0, Date.now());
  return r.meta.last_row_id;
}
export async function atualizaPerfil(db, id, campos) {
  const chaves = Object.keys(campos); if (!chaves.length) return;
  await exec(db, `UPDATE perfis SET ${chaves.map(c => c + ' = ?').join(', ')} WHERE id = ?`, ...chaves.map(c => campos[c] ?? null), id);
}

// ---- posts ----
export async function criaPost(db, p) {
  const r = await exec(db, 'INSERT INTO posts (perfil_id, tipo, alvo_id, texto, canal_id, data_rp, autor, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    p.perfil_id, p.tipo, p.alvo_id ?? null, p.texto ?? null, p.canal_id ?? null, p.data_rp ?? null, p.autor ?? null, Date.now());
  return r.meta.last_row_id;
}
export const defineMsg = (db, id, canal, msg) => exec(db, 'UPDATE posts SET canal_id = ?, msg_id = ? WHERE id = ?', canal, msg, id);
export const removePost = (db, id) => exec(db, 'DELETE FROM posts WHERE id = ?', id);
export const marcaApagado = (db, id) => exec(db, 'UPDATE posts SET apagado = 1 WHERE id = ?', id);
// Post com os dados do autor (p_nome, p_handle, ...)
export const postPorId = (db, id) => um(db, `SELECT posts.*, perfis.nome AS p_nome, perfis.handle AS p_handle, perfis.verificado AS p_verificado FROM posts JOIN perfis ON perfis.id = posts.perfil_id WHERE posts.id = ?`, id);
export const jaRepostou = async (db, perfilId, alvoId) => !!(await um(db, "SELECT 1 AS x FROM posts WHERE perfil_id = ? AND alvo_id = ? AND tipo = 'repost' AND apagado = 0", perfilId, alvoId));

export async function contadores(db, id) {
  const r = await um(db, `SELECT
    (SELECT COUNT(*) FROM curtidas WHERE post_id = ?1) AS curtidas,
    (SELECT COUNT(*) FROM posts WHERE alvo_id = ?1 AND tipo = 'comentario' AND apagado = 0) AS comentarios,
    (SELECT COUNT(*) FROM posts WHERE alvo_id = ?1 AND tipo = 'repost' AND apagado = 0) AS reposts`, id);
  return { curtidas: r.curtidas, comentarios: r.comentarios, reposts: r.reposts };
}

// Curtir / descurtir (uma curtida por pessoa). Devolve se agora está curtido.
export async function alternaCurtida(db, postId, usuario) {
  const tem = await um(db, 'SELECT 1 AS x FROM curtidas WHERE post_id = ? AND usuario = ?', postId, usuario);
  if (tem) { await exec(db, 'DELETE FROM curtidas WHERE post_id = ? AND usuario = ?', postId, usuario); return false; }
  await exec(db, 'INSERT OR IGNORE INTO curtidas (post_id, usuario) VALUES (?, ?)', postId, usuario); return true;
}

// ---- webhooks (um por canal) ----
export const webhookDe = (db, canal) => um(db, 'SELECT * FROM webhooks WHERE canal_id = ?', canal);
export const salvaWebhook = (db, canal, id, token) => exec(db, 'INSERT OR REPLACE INTO webhooks (canal_id, id, token) VALUES (?, ?, ?)', canal, id, token);
export const apagaWebhook = (db, canal) => exec(db, 'DELETE FROM webhooks WHERE canal_id = ?', canal);

// ---- imagens esperando o texto do post (entre o comando e o formulário) ----
export async function guardaPendente(db, id, dados) {
  await exec(db, 'DELETE FROM pendentes WHERE criado_em < ?', Date.now() - 864e5);
  await exec(db, 'INSERT OR REPLACE INTO pendentes (id, dados, criado_em) VALUES (?, ?, ?)', id, JSON.stringify(dados), Date.now());
}
export async function pegaPendente(db, id) {
  const r = await um(db, 'SELECT dados FROM pendentes WHERE id = ?', id);
  if (!r) return null;
  await exec(db, 'DELETE FROM pendentes WHERE id = ?', id);
  return JSON.parse(r.dados);
}
