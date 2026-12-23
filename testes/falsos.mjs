// Peças falsas para os testes: um D1 de mentira (SQLite em memória) e um Discord de mentira.
import { DatabaseSync } from 'node:sqlite';
import { webcrypto } from 'node:crypto';

export function d1Falso() {
  const db = new DatabaseSync(':memory:');
  const mk = (sql, args = []) => ({
    bind: (...a) => { if (a.some(x => x === undefined)) throw new Error('D1: valor undefined no bind'); return mk(sql, a); },
    async first() { const r = db.prepare(sql).get(...args); return r == null ? null : { ...r }; },
    async all() { return { success: true, results: db.prepare(sql).all(...args).map(r => ({ ...r })) }; },
    async run() { const r = db.prepare(sql).run(...args); return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; },
  });
  return { prepare: sql => mk(sql), async batch(l) { const o = []; for (const s of l) o.push(await s.run()); return o; } };
}

const ENC = new TextEncoder();
const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('');
export async function assinador() {
  const par = await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const pub = hex(new Uint8Array(await webcrypto.subtle.exportKey('raw', par.publicKey)));
  const assinado = async (obj, url = 'https://x/interactions') => {
    const corpo = JSON.stringify(obj), carimbo = '1700000000';
    const sig = new Uint8Array(await webcrypto.subtle.sign({ name: 'Ed25519' }, par.privateKey, ENC.encode(carimbo + corpo)));
    return new Request(url, { method: 'POST', body: corpo, headers: { 'x-signature-ed25519': hex(sig), 'x-signature-timestamp': carimbo } });
  };
  return { pub, assinado };
}

const resp = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

// Um Discord de mentira que guarda o que o bot enviou
export function discordFalso({ emojis = true } = {}) {
  const e = { chamadas: [], msgs: {}, webhooks: 0, respostas: [], uploads: [], n: 0, falhas: {}, wh: { id: 'W1', token: 'T1' } };
  const corpoDe = init => {
    if (!init || init.body === undefined) return { corpo: null, arquivo: null };
    if (init.body instanceof FormData) { const j = JSON.parse(init.body.get('payload_json')); const f = init.body.get('files[0]'); return { corpo: j, arquivo: f ? { nome: f.name, tipo: f.type, tam: f.size } : null }; }
    return { corpo: JSON.parse(init.body), arquivo: null };
  };
  e.f = async function (url, init = {}) {
    if (this !== undefined) throw new TypeError('Illegal invocation: o fetch foi chamado como método (no Workers isso dá erro)');
    const u = new URL(url), p = u.pathname.replace('/api/v10', ''), m = init.method || 'GET', { corpo, arquivo } = corpoDe(init);
    e.chamadas.push({ m, p, q: u.search, corpo, arquivo });
    if (u.host === 'cdn.discordapp.com' && p.startsWith('/anexo/')) return new Response(new Uint8Array([1, 2, 3, 4]), { status: 200, headers: { 'content-type': 'image/png' } });
    let r;
    if (m === 'GET' && p === '/applications/APP/emojis') return resp({ items: emojis ? [['like_orkut', '111'], ['comments_orkut', '222'], ['repost_orkut', '333'], ['verificado_orkut', '444']].map(([name, id]) => ({ id, name, animated: false })) : [] });
    if (m === 'GET' && p === '/channels/FEED') return resp({ id: 'FEED', guild_id: 'G', name: 'feed' });
    if (m === 'GET' && p === '/channels/ARQ') return resp({ id: 'ARQ', guild_id: 'G', name: 'arquivos' });
    if (m === 'POST' && p === '/channels/FEED/webhooks') { e.webhooks++; e.wh = { id: 'W' + (e.webhooks + 1), token: 'T' + (e.webhooks + 1) }; return resp({ id: e.wh.id, token: e.wh.token }); }
    if (m === 'POST' && p === '/channels/ARQ/messages') { const id = 'A' + (++e.n); e.uploads.push({ id, arquivo, corpo }); e.msgs[id] = { id, channel_id: 'ARQ', attachments: [{ url: `https://cdn.discordapp.com/fresh/${id}.png` }] }; return resp(e.msgs[id]); }
    if (m === 'GET' && (r = p.match(/^\/channels\/(\w+)\/messages\/(\w+)$/))) return e.msgs[r[2]] ? resp(e.msgs[r[2]]) : resp({ message: 'Unknown Message' }, 404);
    if (m === 'DELETE' && (r = p.match(/^\/channels\/(\w+)\/messages\/(\w+)$/))) { delete e.msgs[r[2]]; return new Response(null, { status: 204 }); }
    if (m === 'POST' && (r = p.match(/^\/webhooks\/(\w+)\/(\w+)$/))) {
      if (e.falhas.webhook404) { e.falhas.webhook404 = false; return resp({ message: 'Unknown Webhook' }, 404); }
      if (e.falhas.webhook400) return resp({ message: 'Invalid Form Body' }, 400);
      const id = 'P' + (++e.n); e.msgs[id] = { id, channel_id: 'FEED', embeds: corpo.embeds, components: corpo.components, username: corpo.username, content: corpo.content, avatar_url: corpo.avatar_url, arquivo, mentions: corpo.allowed_mentions, wh: r[1] };
      return resp(e.msgs[id]);
    }
    if (m === 'PATCH' && (r = p.match(/^\/webhooks\/(\w+)\/(\w+)\/messages\/(@original|\w+)$/))) {
      if (r[3] === '@original') { e.respostas.push({ app: r[1], token: r[2], corpo }); return resp({ id: 'x' }); }
      if (e.msgs[r[3]]) Object.assign(e.msgs[r[3]], corpo); return resp(e.msgs[r[3]] || {});
    }
    if (m === 'DELETE' && (r = p.match(/^\/webhooks\/(\w+)\/(\w+)\/messages\/(\w+)$/))) { delete e.msgs[r[3]]; return new Response(null, { status: 204 }); }
    if (m === 'PUT' && p === '/applications/APP/guilds/G/commands') return resp(corpo);
    return resp({ message: 'não previsto no teste: ' + m + ' ' + p }, 500);
  };
  return e;
}
