import test from 'node:test';
import assert from 'node:assert/strict';
import { d1Falso, assinador, discordFalso } from './falsos.mjs';
import { trataInteracao } from '../src/interacoes.js';
import { COMANDOS } from '../src/comandos.js';
import { criaTabelas } from '../src/db.js';
import { zeraCaches } from '../src/acoes.js';
import { resolveMencoes } from '../src/mencoes.js';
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
  // formulário enviado (formato novo: Label). `campos` = texto, ou { texto, imagem: anexo, perfil: id }
  const modal = (user, custom_id, campos, mem) => {
    const c = typeof campos === 'string' ? { texto: campos } : campos, comp = [], resolved = {};
    if (c.perfil !== undefined) comp.push({ type: 18, id: 1, component: { type: 3, custom_id: 'perfil', values: [String(c.perfil)] } });
    if (c.texto !== undefined) comp.push({ type: 18, id: 2, component: { type: 4, custom_id: 'texto', value: c.texto } });
    comp.push({ type: 18, id: 3, component: { type: 19, custom_id: 'imagem', values: c.imagem ? [c.imagem.id] : [] } });
    if (c.imagem) resolved.attachments = { [c.imagem.id]: c.imagem };
    return { ...base(user, mem), type: 5, data: { custom_id, components: comp, resolved } };
  };
  const postarCmd = (user, mem) => ({ ...base(user, mem), type: 2, data: { name: 'postar' } });
  const perfil = async (user, nome, handle, att, mem) => { await envia(slash(user, 'perfil criar', { nome, handle, ...(att ? { foto: 'F1' } : {}) }, att ? { F1: att } : undefined, mem)); await fim(); };
  const post = async (user, perfilId, campos, mem) => { await envia(modal(user, 'pm:' + perfilId, campos, mem)); await fim(); return d.respostas[d.respostas.length - 1].corpo.content; };
  return { db, d, env, ctx, base, envia, fim, ultima, slash, clique, modal, perfil, post, postarCmd };
}
const PNG = { id: 'F1', url: 'https://cdn.discordapp.com/anexo/foto.png', content_type: 'image/png', size: 4, filename: 'foto.png' };
const ADM = { permissions: '8' };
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
  for (const cmd of COMANDOS) { confere(cmd.options); assert.ok(cmd.options === undefined || cmd.options.length <= 25); }
  const postar = COMANDOS.find(c => c.name === 'postar'); assert.ok(postar && !postar.options, '/postar não tem opções: abre direto o formulário');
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
test('limite de perfis: jogador comum tem um só; administração, até 5 (NPC não conta)', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Outra', handle: 'outra' })); await a.fim();
  assert.match(a.ultima(), /Você já tem um perfil/);
  for (let k = 1; k <= 5; k++) await a.perfil('U2', 'Pessoa ' + k, 'pessoa' + k, undefined, ADM);
  await a.envia(a.slash('U2', 'perfil criar', { nome: 'Sexta', handle: 'sexta' }, undefined, ADM)); await a.fim();
  assert.match(a.ultima(), /máximo/);
  await a.envia(a.slash('U2', 'admin npc', { nome: 'NPC', handle: 'npc1' }, undefined, ADM)); await a.fim();
  assert.match(a.ultima(), /NPC criado/);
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
test('/postar: abre direto o formulário (texto + imagem), sem escolher perfil', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana Lima', 'ana_lima');
  const r = await a.envia(a.postarCmd('U1'));
  assert.equal(r.corpo.type, 9); assert.equal(r.corpo.data.custom_id, 'pm:1');
  const [t, img] = r.corpo.data.components;
  assert.equal(r.corpo.data.components.length, 2);                                   // sem campo de perfil
  assert.deepEqual([t.type, t.component.type, t.component.style, t.component.max_length, t.component.required], [18, 4, 2, 1800, false]);
  assert.deepEqual([img.component.type, img.component.required, img.component.max_values, img.component.file_types], [19, false, 1, ['image']]);
  assert.match((await a.envia(a.postarCmd('U5'))).corpo.data.content, /ainda não tem perfil/);
});
test('quem tem vários perfis (administração) escolhe o perfil dentro do formulário', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana', undefined, ADM); await a.perfil('U1', 'Bruno', 'bru', undefined, ADM);
  const r = await a.envia(a.postarCmd('U1', ADM));
  assert.equal(r.corpo.data.custom_id, 'pm:0');
  const sel = r.corpo.data.components[0].component; assert.equal(sel.type, 3); assert.deepEqual(sel.options.map(o => o.value), ['1', '2']);
  await a.envia(a.modal('U1', 'pm:0', { perfil: 2, texto: 'oi do Bruno' }, ADM)); await a.fim();
  assert.equal(msgsDoFeed(a.d)[0].username, 'Bruno');
});
test('publica pelo webhook com nome, foto padrão, cartão rosa, data e botões', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana Lima', 'ana_lima');
  assert.match(await a.post('U1', 1, 'Que festa foi aquela ontem!'), /✅ Publicado: https:\/\/discord\.com\/channels\/G\/FEED\/P\d+/);
  const [m] = msgsDoFeed(a.d);
  assert.equal(m.username, 'Ana Lima'); assert.equal(m.avatar_url, 'https://x/orkut.png');
  assert.deepEqual(m.mentions, { parse: [], users: [], roles: [] }); assert.equal(m.content, undefined);
  assert.equal(m.embeds[0].description, '**Ana Lima** · @ana_lima\n\nQue festa foi aquela ontem!');
  assert.equal(m.embeds[0].footer.text, 'orkut · 20/12/2006 · post:1');
  assert.deepEqual(m.components[0].components.map(b => b.label), ['0', '0', '0']);
  assert.deepEqual(m.components[0].components[0].emoji, { id: '111', name: 'like_orkut' });
  assert.match(a.d.chamadas.find(c => c.p === '/webhooks/W2/T2').q, /wait=true/);
  const row = await a.db.prepare('SELECT * FROM posts').first(); assert.equal(row.msg_id, m.id); assert.equal(row.data_rp, '20/12/2006'); assert.equal(row.autor, 'U1');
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
test('post com imagem anexada no formulário: é baixada e enviada de novo (o link não vence)', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  await a.post('U1', 1, { texto: 'olha isso', imagem: PNG });
  const [m] = msgsDoFeed(a.d);
  assert.equal(m.arquivo.nome, 'imagem.png'); assert.equal(m.embeds[0].image.url, 'attachment://imagem.png');
});
test('post só com imagem vale; sem texto e sem imagem não; arquivo que não é imagem é recusado', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  await a.post('U1', 1, { texto: '', imagem: PNG });
  assert.equal(msgsDoFeed(a.d)[0].embeds[0].description, '**Ana** · @ana');
  assert.match((await a.envia(a.modal('U1', 'pm:1', { texto: '' }))).corpo.data.content, /texto ou anexe uma imagem/);
  assert.match((await a.envia(a.modal('U1', 'pm:1', { texto: 'x', imagem: { ...PNG, content_type: 'application/pdf' } }))).corpo.data.content, /PNG, JPG, GIF ou WEBP/);
  assert.equal(msgsDoFeed(a.d).length, 1);
});
test('não dá para postar com perfil de outra pessoa (nem forjando o formulário)', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  await a.envia(a.modal('U2', 'pm:1', 'invasão')); await a.fim();
  assert.match(a.ultima(), /não é seu/); assert.equal(msgsDoFeed(a.d).length, 0);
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
  assert.equal(r.corpo.data.components[0].component.type, 4);
  await a.perfil('U2', 'Bia 2', 'bia2', undefined, ADM);
  r = await a.envia(a.clique('U2', 'c:1', {}, ADM));
  assert.equal(r.corpo.type, 4); const menu = r.corpo.data.components[0].components[0];
  assert.equal(menu.custom_id, 'cs:1'); assert.deepEqual(menu.options.map(o => o.description), ['@bia', '@bia2']);
  r = await a.envia(a.clique('U2', 'cs:1', { component_type: 3, values: ['3'] }, ADM)); assert.equal(r.corpo.data.custom_id, 'cm:1:3');
  assert.match((await a.envia(a.clique('U2', 'cs:1', { component_type: 3, values: ['1'] }, ADM))).corpo.data.content, /não é seu/);
});
test('comentário publicado: "respondendo a" com link, sem o texto original, e o contador do post sobe', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 1, 'texto secreto do original');
  await a.perfil('U2', 'Bia', 'bia');
  await a.envia(a.modal('U2', 'cm:1:2', { texto: 'Concordo!' })); await a.fim();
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
  await a.post('U1', 1, { texto: 'meu post', imagem: PNG });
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
  assert.match((await a.envia(a.slash('U9', 'admin postar', { perfil: String(npc.id) }))).corpo.data.content, /só para a administração/);
  await a.envia(a.modal('U9', 'pm:' + npc.id, 'forjado')); await a.fim(); assert.match(a.ultima(), /não é seu/);   // nem forjando o formulário
  const r = await a.envia(a.slash('U8', 'admin postar', { perfil: String(npc.id) }, undefined, adm)); assert.equal(r.corpo.type, 9); assert.equal(r.corpo.data.custom_id, 'pm:' + npc.id);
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
  await a.envia(a.slash('U1', 'perfil editar', { nome: 'Ana Sem Escolher' })); await a.fim(); assert.match(a.ultima(), /atualizado: \*\*Ana Sem Escolher\*\*/);   // sem o campo perfil: vale o perfil da pessoa
  await a.envia(a.slash('U7', 'perfil editar', { nome: 'X' })); await a.fim(); assert.match(a.ultima(), /ainda não tem perfil/);
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', foto: 'F1' }, { F1: PNG })); await a.fim();
  const antes = (await a.db.prepare('SELECT * FROM perfis WHERE id = 1').first()).foto_msg;
  await a.envia(a.slash('U1', 'perfil editar', { perfil: '1', foto: 'F1' }, { F1: PNG })); await a.fim();
  assert.notEqual((await a.db.prepare('SELECT * FROM perfis WHERE id = 1').first()).foto_msg, antes);
  assert.ok(!a.d.msgs[antes]);       // a foto antiga foi apagada do canal de arquivos
});
test('lista de perfis e autocompletar', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana Lima', 'ana', undefined, ADM); await a.perfil('U1', 'Bruno', 'bru', undefined, ADM); await a.perfil('U2', 'Carla', 'carla');
  assert.match((await a.envia(a.slash('U1', 'perfil lista'))).corpo.data.content, /Ana Lima.*@ana[\s\S]*Bruno.*@bru/);
  assert.match((await a.envia(a.slash('U5', 'perfil lista'))).corpo.data.content, /ainda não tem perfil/);
  const auto = (user, caminho, q, mem) => { const s = a.slash(user, caminho, {}, undefined, mem); const folha = caminho.split(' ').length === 2 ? s.data.options[0].options[0] : s.data.options[0]; folha.options = [{ name: 'perfil', type: 3, value: q, focused: true }]; s.type = 4; return a.envia(s); };
  let r = await auto('U1', 'admin postar', 'an', ADM); assert.deepEqual(r.corpo.data.choices, [{ name: 'Ana Lima (@ana)', value: '1' }]);
  r = await auto('U1', 'admin postar', '', ADM); assert.equal(r.corpo.data.choices.length, 2);
  r = await auto('U2', 'admin verificar', ''); assert.deepEqual(r.corpo.data.choices, []);   // não é admin
  r = await auto('U1', 'admin verificar', '', ADM); assert.equal(r.corpo.data.choices.length, 3);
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
  assert.match(t, /✅ Banco de dados/); assert.match(t, /✅ Comandos registrados: \/postar, \/orkut/); assert.match(t, /✅ Webhook do feed/);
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

// ---------- menções ----------
test('menção a perfil (@usuario): destaca no cartão e avisa o jogador dono, menos quem escreveu', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana_lima'); await a.perfil('U2', 'Bia', 'bia');
  await a.post('U2', 2, 'Oi @ana_lima, tudo bem? E você, @Bia?');   // marca a Ana e a si mesma
  const m = msgsDoFeed(a.d)[0];
  assert.equal(m.embeds[0].description, '**Bia** · @bia\n\nOi **@ana_lima**, tudo bem? E você, **@bia**?');
  assert.equal(m.content, '<@U1>'); assert.deepEqual(m.mentions, { parse: [], users: ['U1'], roles: [] });
});
test('menção a partido: avisa o cargo; outros cargos, @everyone e @here nunca avisam', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  await a.post('U1', 1, 'Reunião do @PT e do @pdt. Atenção @everyone e @here! <@&999> @Moderador');
  const m = msgsDoFeed(a.d)[0];
  assert.deepEqual(m.mentions.roles.sort(), ['1357867219920359601', '1357867219933200615']); assert.deepEqual(m.mentions.users, []);
  assert.match(m.content, /<@&1357867219920359601>/); assert.match(m.content, /<@&1357867219933200615>/);
  assert.match(m.embeds[0].description, /Reunião do <@&1357867219920359601> e do <@&1357867219933200615>\./);
  assert.ok(m.embeds[0].description.includes('@\u200beveryone') && m.embeds[0].description.includes('@\u200bhere'));
  assert.ok(!m.mentions.roles.includes('999')); assert.ok(m.embeds[0].description.includes('@Moderador'));   // texto comum, sem aviso
});
test('menção em comentário também vale; NPC (sem jogador) não notifica ninguém', async () => {
  const a = await ambiente(), adm = ADM;
  await a.envia(a.slash('U8', 'admin npc', { nome: 'Prefeito', handle: 'prefeito' }, undefined, adm)); await a.fim();
  await a.perfil('U1', 'Ana', 'ana'); await a.post('U1', 2, 'oi');
  await a.perfil('U2', 'Bia', 'bia');
  await a.envia(a.modal('U2', 'cm:1:3', { texto: 'Concordo, @prefeito e @ana! Fala, @PFL' })); await a.fim();
  const com = msgsDoFeed(a.d)[1];
  assert.deepEqual(com.mentions.users, ['U1']); assert.deepEqual(com.mentions.roles, ['1550214095226015795']);
  assert.match(com.embeds[0].description, /Concordo, \*\*@prefeito\*\* e \*\*@ana\*\*! Fala, <@&1550214095226015795>/);
});
test('sigla de partido não pode ser usuário de perfil', async () => {
  const a = await ambiente();
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Fulano', handle: 'pdt' })); await a.fim();
  assert.match(a.ultima(), /nome de um partido/);
  await a.envia(a.slash('U1', 'perfil criar', { nome: 'Fulano', handle: 'pmdb' })); await a.fim();
  assert.match(a.ultima(), /nome de um partido/);
});
test('resolveMencoes: ponto final, e-mail e usuário inexistente não viram menção', async () => {
  const a = await ambiente();
  await a.perfil('U1', 'Ana', 'ana');
  let r = await resolveMencoes(a.db, 'veja @ana. Contato: joao@ana.com e @ninguem', 'U9');
  assert.equal(r.texto, 'veja **@ana**. Contato: joao@ana.com e @ninguem'); assert.deepEqual(r.usuarios, ['U1']);
  r = await resolveMencoes(a.db, 'x '.repeat(5), 'U9'); assert.deepEqual(r, { texto: 'x x x x x ', usuarios: [], cargos: [] });
});
