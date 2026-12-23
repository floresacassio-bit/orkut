import test from 'node:test';
import assert from 'node:assert/strict';
import { d1Falso, assinador, discordFalso } from './falsos.mjs';
import { trataInteracao } from '../src/interacoes.js';
import { COMANDOS } from '../src/comandos.js';
import { criaTabelas } from '../src/db.js';
import { zeraCaches } from '../src/acoes.js';
import { esc, embedPost, embedsRepost, botoes, handleValido, nomeValido, normalizaHandle } from '../src/cartao.js';
import worker, { instalar } from '../src/index.js';

const { pub, assinado } = await assinador();

async function ambiente({ emojis = true, data = '20/12/2006' } = {}) {
  zeraCaches();
  const db = d1Falso(); await criaTabelas(db);
  const d = discordFalso({ emojis }), pend = [];
  const env = { DISCORD_PUBLIC_KEY: pub, DISCORD_BOT_TOKEN: 'tok', DISCORD_APP_ID: 'APP', FEED_CANAL_ID: 'FEED', ARQUIVOS_CANAL_ID: 'ARQ', DB: db, ARAUTO: { fetch: async () => data ? Response.json({ data }) : new Response('x', { status: 404 }) } };
  const ctx = { waitUntil: p => pend.push(p) };
  let n = 0;
  const base = (user = 'U1', extra = {}) => ({ id: 'I' + (++n), application_id: 'APP', token: 'TK' + n, guild_id: 'G', channel_id: 'CH', member: { user: { id: user }, roles: [], permissions: '0', ...extra } });
  const envia = async obj => { const r = await trataInteracao(await assinado(obj), env, ctx, d.f); return r.status === 401 ? r : { status: r.status, corpo: await r.json() }; };
  const fim = async () => { await Promise.all(pend.splice(0)); };
  const ultima = () => d.respostas[d.respostas.length - 1].corpo.content;
  // atalhos
  const opts = (o, resolved) => Object.entries(o).map(([name, value]) => ({ name, value, type: typeof value === 'boolean' ? 5 : (resolved && resolved[value] ? 11 : 3) }));
  const slash = (user, caminho, valores = {}, attachments, extra) => {
    const sub = caminho.split(' '), folhas = opts(valores, attachments);
    let o = sub.reduceRight((acc, nome, k) => [{ name: nome, type: k === sub.length - 1 || sub.length === 1 ? 1 : 2, options: acc }], folhas);
    if (sub.length === 2) o = [{ name: sub[0], type: 2, options: [{ name: sub[1], type: 1, options: folhas }] }];
    return { ...base(user, extra), type: 2, data: { name: 'orkut', options: o, resolved: attachments ? { attachments } : undefined } };
  };
  const clique = (user, custom_id, extra = {}, mem) => ({ ...base(user, mem), type: 3, data: { custom_id, component_type: 2, ...extra } });
  const modal = (user, custom_id, texto, mem) => ({ ...base(user, mem), type: 5, data: { custom_id, components: [{ type: 1, components: [{ type: 4, custom_id: 'texto', value: texto }] }] } });
  const perfil = async (user, nome, handle, att) => { await envia(slash(user, 'perfil criar', { nome, handle, ...(att ? { foto: 'F1' } : {}) }, att ? { F1: att } : undefined)); await fim(); };
  const post = async (user, perfilId, texto) => { const r = await envia(slash(user, 'postar', { perfil: String(perfilId) })); const cid = r.corpo.data.custom_id; await envia(modal(user, cid, texto)); await fim(); return d.respostas[d.respostas.length - 1].corpo.content; };
  return { db, d, env, ctx, base, envia, fim, ultima, slash, clique, modal, perfil, post };
}
const PNG = { id: 'F1', url: 'https://cdn.discordapp.com/anexo/foto.png', content_type: 'image/png', size: 4, filename: 'foto.png' };
const msgsDoFeed = d => Object.values(d.msgs).filter(m => m.channel_id === 'FEED');

// ---------- cartões ----------
test('nomes e usuários: regras', () => {
  assert.equal(normalizaHandle(' @Ana_Lima '), 'ana_lima');
  assert.ok(handleValido('ana.lima_1')); assert.ok(!handleValido('ab')); assert.ok(!handleValido('Ana')); assert.ok(!handleValido('a b c'));
  assert.ok(nomeValido('Ana Lima')); assert.ok(!nomeValido('A')); assert.ok(!nomeValido('Meu Discord')); assert.ok(!nomeValido('x'.repeat(61)));
  assert.equal(esc('*a*_[b](c)'), '\\*a\\*\\_\\[b\\]\\(c\\)');
});
test('cartão do post: nome, selo, @usuário, texto e rodapé com a data do RP', () => {
  const em = { verificado_orkut: { id: '444', name: 'verificado_orkut' } };
  const e = embedPost({ perfil: { nome: 'Ana', handle: 'ana', verificado: 1 }, texto: 'Oi, pessoal!', id: 7, dataRP: '20/12/2006', em });
  assert.equal(e.color, 0xEF0491);
  assert.equal(e.description, '**Ana** <:verificado_orkut:444> · @ana\n\nOi, pessoal!');
  assert.equal(e.footer.text, 'orkut · 20/12/2006 · post:7');
  assert.equal(embedPost({ perfil: { nome: 'Bia', handle: 'bia', verificado: 0 }, texto: 'x', id: 8, dataRP: null, em }).footer.text, 'orkut · post:8');
});
test('comentário: só "respondendo a" com link, sem copiar o texto do original', () => {
  const e = embedPost({ perfil: { nome: 'Bia', handle: 'bia', verificado: 0 }, texto: 'Concordo!', id: 9, em: {}, resp: { nome: 'Ana', link: 'https://discord.com/channels/G/FEED/P1' } });
  assert.equal(e.description, '**Bia** · @bia\n↪ respondendo a [Ana](https://discord.com/channels/G/FEED/P1)\n\nConcordo!');
});
test('botões: contadores, emoji do aplicativo e estado de curtido', () => {
  const em = { like_orkut: { id: '111', name: 'like_orkut' } };
  const [linha] = botoes(5, { curtidas: 2, comentarios: 0, reposts: 1 }, em);
  assert.deepEqual(linha.components.map(b => [b.custom_id, b.label, b.style]), [['l:5', '2', 1], ['c:5', '0', 2], ['r:5', '1', 2]]);
  assert.deepEqual(linha.components[0].emoji, { id: '111', name: 'like_orkut' });
  assert.deepEqual(linha.components[1].emoji, { name: '💬' });   // sem o emoji enviado, usa o comum
});
test('repost: cartão curto + cartão do original', () => {
  const es = embedsRepost({ perfil: { nome: 'Bia', handle: 'bia', verificado: 0 }, id: 3, dataRP: '20/12/2006', em: {}, original: { description: 'orig' } });
  assert.equal(es.length, 2); assert.match(es[0].description, /\*\*Bia\*\* · @bia repostou/); assert.equal(es[1].description, 'orig');
});
test('definição dos comandos: obrigatórios antes dos opcionais e nomes válidos', () => {
  const confere = o => { let viuOpc = false; for (const x of o || []) { assert.match(x.name, /^[a-z0-9_-]{1,32}$/); assert.ok(x.description.length <= 100, x.name); if (x.type >= 3) { if (!x.required) viuOpc = true; else assert.ok(!viuOpc, 'obrigatório depois de opcional: ' + x.name); } else confere(x.options); } };
  confere(COMANDOS[0].options);
  assert.equal(COMANDOS[0].options.length <= 25, true);
});

// ---------- fluxo completo ----------
test('assinatura errada é recusada e o ping responde', async () => {
  const a = await ambiente();
  const req = await assinado({ type: 1 }); const ruim = new Request(req.url, { method: 'POST', body: '{"type":1} ', headers: req.headers });
  assert.equal((await trataInteracao(ruim, a.env, a.ctx, a.d.f)).status, 401);
  assert.deepEqual((await a.envia({ type: 1 })).corpo, { type: 1 });
});
test('perfil criar: resposta rápida + perfil no banco; usuário repetido e inválido são recusados', async () => {
  const a = await ambiente();
  const r = await a.envia(a.slash('U1', 'perfil criar', { nome: 'Ana Lima', handle: '@Ana_Lima' }));
  assert.deepEqual(r.corpo, { type: 5, data: { flags: 64 } });
  await a.fim();
  assert.match(a.ultima(), /✅ Perfil criado: \*\*Ana Lima\*\* \(@ana_lima\)/);
  assert.equal((await a.db.prepare('SELECT * FROM perfis').all()).results.length, 1);
  await a.envia(a.slash('U2', 'perfil criar', { nome: 'Outra', handle: 'ANA_LIMA' })); await a.fim();
  assert.match(a.ultima(), /já existe/);
  await a.envia(a.slash('U2', 'perfil criar', { nome: 'Outra', handle: 'x y' })); await a.fim();
  assert.match(a.ultima(), /Usuário inválido/);
  await a.envia(a.slash('U2', 'perfil criar', { nome: 'Discord Fake', handle: 'fake' })); await a.fim();
  assert.match(a.ultima(), /Nome inválido/);
});
test('limite de perfis por jogador', async () => {
  const a = await ambiente();
  for (let k = 1; k <= 5; k++) await a.perfil('U1', 'Pessoa ' + k, 'pessoa' + k);
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Sexta', handle: 'sexta' })); await a.fim();
  assert.match(a.ultima(), /máximo/);
});
test('perfil com foto: a foto vai para o canal de arquivos e o post usa o link novo', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana', PNG);
  assert.equal(a.d.uploads.length, 1);
  assert.equal(a.d.uploads[0].arquivo.nome, 'imagem.png');
  const p = await a.db.prepare('SELECT * FROM perfis').first();
  assert.equal(p.foto_canal, 'ARQ'); assert.ok(p.foto_msg);
  await a.post('U1', p.id, 'Primeiro post');
  assert.equal(msgsDoFeed(a.d)[0].avatar_url, `https://cdn.discordapp.com/fresh/${p.foto_msg}.png`);
});
test('foto que não é imagem ou é grande demais é recusada', async () => {
  const a = await ambiente();
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Ana', handle: 'ana', foto: 'F1' }, { F1: { ...PNG, content_type: 'application/pdf' } })); await a.fim();
  assert.match(a.ultima(), /PNG, JPG, GIF ou WEBP/);
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Ana', handle: 'ana', foto: 'F1' }, { F1: { ...PNG, size: 20e6 } })); await a.fim();
  assert.match(a.ultima(), /passa de 8 MB/);
  assert.equal((await a.db.prepare('SELECT * FROM perfis').all()).results.length, 0);
});
test('postar: abre o formulário e publica pelo webhook com nome, foto padrão, cartão rosa, data e botões', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana Lima', 'ana_lima');
  const r = await a.envia(a.slash('U1', 'postar', { perfil: '1' }));
  assert.equal(r.corpo.type, 9); assert.equal(r.corpo.data.custom_id, 'pm:1:0'); assert.equal(r.corpo.data.components[0].components[0].max_length, 1800);
  await a.envia(a.modal('U1', 'pm:1:0', 'Que festa foi aquela ontem!')); await a.fim();
  assert.match(a.ultima(), /✅ Publicado: https:\/\/discord\.com\/channels\/G\/FEED\/P\d+/);
  const [m] = msgsDoFeed(a.d);
  assert.equal(m.username, 'Ana Lima'); assert.equal(m.avatar_url, 'https://x/orkut.png');
  assert.deepEqual(m.mentions, { parse: [] });
  assert.equal(m.embeds[0].description, '**Ana Lima** · @ana_lima\n\nQue festa foi aquela ontem!');
  assert.equal(m.embeds[0].footer.text, 'orkut · 20/12/2006 · post:1');
  assert.deepEqual(m.components[0].components.map(b => b.label), ['0', '0', '0']);
  assert.deepEqual(m.components[0].components[0].emoji, { id: '111', name: 'like_orkut' });
  const chamada = a.d.chamadas.find(c => c.p === '/webhooks/W2/T2');
  assert.match(chamada.q, /wait=true/);
  const row = await a.db.prepare('SELECT * FROM posts').first(); assert.equal(row.msg_id, a.d.chamadas.length && m.id); assert.equal(row.data_rp, '20/12/2006'); assert.equal(row.autor, 'U1');
});
test('o webhook é criado uma vez só e reaproveitado; se o Discord o apagar, o bot cria outro', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'um'); await a.post('U1', 1, 'dois');
  assert.equal(a.d.webhooks, 1);
  a.d.falhas.webhook404 = true;
  assert.match(await a.post('U1', 1, 'três'), /✅ Publicado/);
  assert.equal(a.d.webhooks, 2);
  assert.equal(msgsDoFeed(a.d).length, 3);
});
test('post com imagem: a imagem é baixada e enviada de novo (o link não vence)', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  const r = await a.envia(a.slash('U1', 'postar', { perfil: '1', imagem: 'F1' }, { F1: PNG }));
  assert.match(r.corpo.data.custom_id, /^pm:1:I\d+$/);
  await a.envia(a.modal('U1', r.corpo.data.custom_id, 'olha isso')); await a.fim();
  const [m] = msgsDoFeed(a.d);
  assert.equal(m.arquivo.nome, 'imagem.png'); assert.equal(m.embeds[0].image.url, 'attachment://imagem.png');
  assert.equal((await a.db.prepare('SELECT * FROM pendentes').all()).results.length, 0);
});
test('postar com perfil de outra pessoa é recusado; texto vazio também', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  assert.match((await a.envia(a.slash('U2', 'postar', { perfil: '1' }))).corpo.data.content, /não é seu/);
  assert.match((await a.envia(a.slash('U2', 'postar', { perfil: 'zzz' }))).corpo.data.content, /Não achei/);
  await a.envia(a.modal('U2', 'pm:1:0', 'invasão')); await a.fim();
  assert.match(a.ultima(), /não é seu/); assert.equal(msgsDoFeed(a.d).length, 0);
  assert.match((await a.envia(a.modal('U1', 'pm:1:0', ''))).corpo.data.content, /vazio/);
});
test('se o Discord recusar a publicação, o post some do banco e a pessoa recebe o aviso', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); a.d.falhas.webhook400 = true;
  assert.match(await a.post('U1', 1, 'oi'), /recusou/);
  assert.equal((await a.db.prepare('SELECT * FROM posts').all()).results.length, 0);
});
test('curtir: soma, fica azul, e descurtir desfaz; uma curtida por pessoa', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'oi');
  let r = await a.envia(a.clique('U2', 'l:1'));
  assert.equal(r.corpo.type, 7);
  assert.deepEqual(r.corpo.data.components[0].components.map(b => [b.label, b.style]), [['1', 1], ['0', 2], ['0', 2]]);
  r = await a.envia(a.clique('U3', 'l:1')); assert.equal(r.corpo.data.components[0].components[0].label, '2');
  r = await a.envia(a.clique('U2', 'l:1')); assert.deepEqual([r.corpo.data.components[0].components[0].label, r.corpo.data.components[0].components[0].style], ['1', 1]);
  r = await a.envia(a.clique('U3', 'l:1')); assert.deepEqual([r.corpo.data.components[0].components[0].label, r.corpo.data.components[0].components[0].style], ['0', 2]);
});
test('comentar: sem perfil avisa; com um perfil abre o formulário; com vários mostra o menu', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'oi');
  assert.match((await a.envia(a.clique('U2', 'c:1'))).corpo.data.content, /ainda não tem perfil/);
  await a.perfil('U2', 'Bia', 'bia');
  let r = await a.envia(a.clique('U2', 'c:1')); assert.equal(r.corpo.type, 9); assert.equal(r.corpo.data.custom_id, 'cm:1:2');
  await a.perfil('U2', 'Bia 2', 'bia2');
  r = await a.envia(a.clique('U2', 'c:1'));
  assert.equal(r.corpo.type, 4); const menu = r.corpo.data.components[0].components[0];
  assert.equal(menu.custom_id, 'cs:1'); assert.deepEqual(menu.options.map(o => o.description), ['@bia', '@bia2']);
  r = await a.envia(a.clique('U2', 'cs:1', { component_type: 3, values: ['3'] })); assert.equal(r.corpo.data.custom_id, 'cm:1:3');
  assert.match((await a.envia(a.clique('U2', 'cs:1', { component_type: 3, values: ['1'] }))).corpo.data.content, /não é seu/);
});
test('comentário publicado: "respondendo a" com link, sem o texto original, e o contador do post sobe', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'texto secreto do original');
  await a.perfil('U2', 'Bia', 'bia');
  await a.envia(a.modal('U2', 'cm:1:2', 'Concordo!')); await a.fim();
  assert.match(a.ultima(), /✅ Comentário publicado/);
  const [orig, com] = msgsDoFeed(a.d);
  assert.equal(com.username, 'Bia');
  assert.match(com.embeds[0].description, new RegExp('^\\*\\*Bia\\*\\* · @bia\\n↪ respondendo a \\[Ana\\]\\(https://discord.com/channels/G/FEED/' + orig.id + '\\)\\n\\nConcordo!$'));
  assert.ok(!com.embeds[0].description.includes('texto secreto'));
  assert.equal(com.embeds[0].footer.text, 'orkut · 20/12/2006 · post:2');
  assert.equal(orig.components[0].components[1].label, '1');            // o post original ganhou 1 comentário
  const row = await a.db.prepare('SELECT * FROM posts WHERE id = 2').first(); assert.equal(row.tipo, 'comentario'); assert.equal(row.alvo_id, 1);
});
test('repostar: cartão "X repostou" + cartão do original (com a imagem); conta no original; não repete', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  const r0 = await a.envia(a.slash('U1', 'postar', { perfil: '1', imagem: 'F1' }, { F1: PNG }));
  await a.envia(a.modal('U1', r0.corpo.data.custom_id, 'meu post')); await a.fim();
  const original = msgsDoFeed(a.d)[0];
  a.d.msgs[original.id].embeds[0].image = { url: 'https://cdn.discordapp.com/fresh/post.png' };   // o Discord devolve a imagem já hospedada
  await a.perfil('U2', 'Bia', 'bia');
  const r = await a.envia(a.clique('U2', 'r:1')); assert.deepEqual(r.corpo, { type: 5, data: { flags: 64 } });
  await a.fim(); assert.match(a.ultima(), /✅ Repostado como \*\*Bia\*\*/);
  const rep = msgsDoFeed(a.d)[1];
  assert.equal(rep.username, 'Bia'); assert.equal(rep.embeds.length, 2);
  assert.match(rep.embeds[0].description, /\*\*Bia\*\* · @bia repostou/);
  assert.equal(rep.embeds[1].description, '**Ana** · @ana\n\nmeu post'); assert.equal(rep.embeds[1].image.url, 'https://cdn.discordapp.com/fresh/post.png');
  assert.equal(a.d.msgs[original.id].components[0].components[2].label, '1');
  await a.envia(a.clique('U2', 'r:1')); await a.fim(); assert.match(a.ultima(), /já repostou/);
  assert.equal((await a.db.prepare("SELECT COUNT(*) AS n FROM posts WHERE tipo='repost'").first()).n, 1);
  // repostar o repost conta no original
  await a.perfil('U3', 'Caio', 'caio'); const repId = (await a.db.prepare("SELECT id FROM posts WHERE tipo='repost'").first()).id;
  await a.envia(a.clique('U3', 'r:' + repId)); await a.fim();
  assert.equal(a.d.msgs[original.id].components[0].components[2].label, '2');
});
test('apagar: dono do post ou administração; os outros não', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'oi');
  await a.envia(a.slash('U2', 'apagar', { post: 1 })); await a.fim(); assert.match(a.ultima(), /Só quem postou/);
  await a.envia(a.slash('U1', 'apagar', { post: 1 })); await a.fim(); assert.match(a.ultima(), /apagado/);
  assert.equal(msgsDoFeed(a.d).length, 0);
  assert.match((await a.envia(a.clique('U2', 'l:1'))).corpo.data.content, /não existe mais/);
});
test('administração: NPC, verificado e postar como NPC; jogador comum não pode', async () => {
  const a = await ambiente(), adm = { roles: ['1357867220675334227'] };
  const n = (user, c, v, m) => a.envia(a.slash(user, c, v, undefined, m));
  assert.match((await n('U9', 'admin npc', { nome: 'Prefeito', handle: 'prefeito' })).corpo.data.content, /só para a administração/);
  await n('U8', 'admin npc', { nome: 'Prefeito', handle: 'prefeito', verificado: true }, adm); await a.fim();
  assert.match(a.ultima(), /NPC criado.*com selo de verificado/);
  const npc = await a.db.prepare('SELECT * FROM perfis').first(); assert.equal(npc.npc, 1); assert.equal(npc.dono, null); assert.equal(npc.verificado, 1);
  assert.match((await a.envia(a.slash('U9', 'postar', { perfil: String(npc.id) }))).corpo.data.content, /não é seu/);
  const r = await a.envia(a.slash('U8', 'postar', { perfil: String(npc.id) }, undefined, adm)); assert.equal(r.corpo.type, 9);
  await a.envia(a.modal('U8', r.corpo.data.custom_id, 'Inauguração da obra', adm)); await a.fim();
  assert.match(msgsDoFeed(a.d)[0].embeds[0].description, /^\*\*Prefeito\*\* <:verificado_orkut:444> · @prefeito/);
  await n('U8', 'admin verificar', { perfil: String(npc.id), verificado: false }, adm); await a.fim();
  assert.equal((await a.db.prepare('SELECT * FROM perfis').first()).verificado, 0);
  await a.envia(a.slash('U9', 'admin verificar', { perfil: '1', verificado: true })); // sem permissão: nada muda
  assert.equal((await a.db.prepare('SELECT * FROM perfis').first()).verificado, 0);
  // administrador do Discord (bit 8) também vale
  assert.equal((await a.envia(a.slash('U7', 'admin npc', { nome: 'Juiz', handle: 'juiz' }, undefined, { permissions: '8' }))).corpo.type, 5);
});
test('editar perfil: dono muda nome; outro não; usuário repetido não', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.perfil('U2', 'Bia', 'bia');
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', nome: 'Ana Maria' })); await a.fim(); assert.match(a.ultima(), /atualizado: \*\*Ana Maria\*\*/);
  await a.envia(a.slash('U2', 'perfil editar', { perfil: '1', nome: 'Hack' })); await a.fim(); assert.match(a.ultima(), /não é seu/);
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', handle: 'bia' })); await a.fim(); assert.match(a.ultima(), /já existe/);
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1' })); await a.fim(); assert.match(a.ultima(), /não mudou nada/);
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', foto: 'F1' }, { F1: PNG })); await a.fim();
  const antes = (await a.db.prepare('SELECT * FROM perfis WHERE id = 1').first()).foto_msg;
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', foto: 'F1' }, { F1: PNG })); await a.fim();
  assert.notEqual((await a.db.prepare('SELECT * FROM perfis WHERE id = 1').first()).foto_msg, antes);
  assert.ok(!a.d.msgs[antes]);       // a foto antiga foi apagada do canal de arquivos
});
test('lista de perfis e autocompletar', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana Lima', 'ana'); await a.perfil('U1', 'Bruno', 'bru'); await a.perfil('U2', 'Carla', 'carla');
  assert.match((await a.envia(a.slash('U1', 'perfil lista'))).corpo.data.content, /Ana Lima.*@ana[\s\S]*Bruno.*@bru/);
  assert.match((await a.envia(a.slash('U5', 'perfil lista'))).corpo.data.content, /ainda não tem perfil/);
  const auto = (user, caminho, q, mem) => { const s = a.slash(user, caminho, {}, undefined, mem); const folha = caminho.split(' ').length === 2 ? s.data.options[0].options[0] : s.data.options[0]; folha.options = [{ name: 'perfil', type: 3, value: q, focused: true }]; s.type = 4; return a.envia(s); };
  let r = await auto('U1', 'postar', 'an'); assert.deepEqual(r.corpo.data.choices, [{ name: 'Ana Lima (@ana)', value: '1' }]);
  r = await auto('U1', 'postar', ''); assert.equal(r.corpo.data.choices.length, 2);
  r = await auto('U1', 'admin verificar', ''); assert.deepEqual(r.corpo.data.choices, []);   // não é admin
  r = await auto('U1', 'admin verificar', '', { permissions: '8' }); assert.equal(r.corpo.data.choices.length, 3);
});
test('caracteres especiais no nome não viram formatação', async () => {
  const a = await ambiente();
  await a.perfil('U1', '*Ana* [x](http://m)', 'ana'); await a.post('U1', 1, 'oi');
  assert.match(msgsDoFeed(a.d)[0].embeds[0].description, /^\*\*\\\*Ana\\\* \\\[x\\\]\\\(http:\/\/m\\\)\*\* · @ana/);
});
test('sem a data do Arauto, o post sai sem data; sem emojis do aplicativo usa os comuns', async () => {
  const a = await ambiente({ data: null, emojis: false });
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'oi');
  const m = msgsDoFeed(a.d)[0];
  assert.equal(m.embeds[0].footer.text, 'orkut · post:1'); assert.deepEqual(m.components[0].components[0].emoji, { name: '👍' });
});
test('sem canal do feed configurado, avisa em português', async () => {
  const a = await ambiente(); a.env.FEED_CANAL_ID = 'COLE_AQUI_O_ID_DO_CANAL_DO_FEED';
  await a.perfil('U1', 'Ana', 'ana'); assert.match(await a.post('U1', 1, 'oi'), /FEED_CANAL_ID/);
});
test('/instalar: cria tabelas, registra comandos e confere tudo', async () => {
  const a = await ambiente({ emojis: false });
  const t = await instalar(a.env, 'https://orkut.exemplo.workers.dev', a.d.f);
  assert.match(t, /✅ Banco de dados/); assert.match(t, /✅ Comandos registrados: \/orkut/); assert.match(t, /✅ Webhook do feed/);
  assert.match(t, /❌ Faltam emojis.*like_orkut/); assert.match(t, /✅ Data do RP.*20\/12\/2006/);
  assert.match(t, /https:\/\/orkut\.exemplo\.workers\.dev\/interactions/);
  assert.equal(await instalar({ ...a.env, DISCORD_BOT_TOKEN: undefined }, 'x', a.d.f), 'ERRO: falta o segredo DISCORD_BOT_TOKEN no painel da Cloudflare.');
  assert.match(await instalar({ ...a.env, FEED_CANAL_ID: 'COLE_AQUI' }, 'x', a.d.f), /FEED_CANAL_ID/);
});
test('rotas do Worker', async () => {
  const a = await ambiente();
  assert.match(await (await worker.fetch(new Request('https://x/'), a.env, a.ctx)).text(), /Orkut/);
  const r = await worker.fetch(await assinado({ type: 1 }, 'https://x/interactions'), a.env, a.ctx); assert.deepEqual(await r.json(), { type: 1 });
});
