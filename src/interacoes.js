// Recebe as interações do Discord: comandos /orkut, botões (curtir, comentar, repostar), menus e formulários.
import { assinaturaValida, criaApi } from './discord.js';
import * as D from './db.js';
import { Aviso, textoDoErro } from './erros.js';
import { CARGOS_ADMIN, MAX_TEXTO_POST, MAX_TEXTO_COMENTARIO, MAX_IMAGEM } from './config.js';
import { publicaPost, publicaComentario, publicaRepost, apagaPost, botoesAtuais, conferirImagem } from './acoes.js';
import { criarPerfil, editarPerfil, defineVerificado, achaPerfil, podeUsarPerfil } from './perfis.js';
import { cabecalho } from './cartao.js';

const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
const soVoce = content => json({ type: 4, data: { content, flags: 64 } });

export function ehAdmin(i, env) {
  const m = i.member || {};
  try { if (m.permissions && (BigInt(m.permissions) & 8n)) return true; } catch { /* permissão ilegível */ }
  const ids = new Set([...CARGOS_ADMIN, ...String(env.CARGOS_ADMIN_IDS || '').split(',').map(s => s.trim()).filter(Boolean)]);
  return (m.roles || []).some(r => ids.has(r));
}

// Edita a resposta "só para você" quando o trabalho termina (a resposta inicial precisa sair em menos de 3 segundos)
const responde = async (f, i, texto) => {
  const r = await f(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}/messages/@original`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: String(texto).slice(0, 1900), components: [] }) });
  if (!r.ok) console.error('orkut: o Discord recusou a resposta', r.status, (await r.text()).slice(0, 300));   // aparece nos logs da Cloudflare
  return r;
};

// Lê as opções do comando: caminho (["perfil","criar"]) e valores por nome
function rota(i) {
  let o = i.data.options || []; const caminho = [];
  while (o.length && (o[0].type === 1 || o[0].type === 2)) { caminho.push(o[0].name); o = o[0].options || []; }
  return { caminho: caminho.join(' '), op: Object.fromEntries(o.map(x => [x.name, x])) };
}
const anexoDe = (i, op) => op && op.value ? (i.data.resolved && i.data.resolved.attachments && i.data.resolved.attachments[op.value]) || null : null;
// Lê os campos de um formulário enviado: { custom_id: campo }. Vale para o formato novo (Label) e o antigo (linha de componentes).
function campos(i) {
  const m = {}, visita = cs => { for (const c of cs || []) { if (c.component) visita([c.component]); else if (c.components) visita(c.components); else if (c.custom_id) m[c.custom_id] = c; } };
  visita(i.data.components); return m;
}
const textoDe = (cp, id) => String((cp[id] && cp[id].value) || '').trim();
const anexoDoForm = (i, cp, id) => { const k = cp[id] && cp[id].values && cp[id].values[0]; return k ? (i.data.resolved && i.data.resolved.attachments && i.data.resolved.attachments[k]) || null : null; };

// Peças de formulário (Label = título + campo)
const campoTexto = (label, max, { id = 'texto', obrigatorio = true } = {}) => ({ type: 18, label, component: { type: 4, custom_id: id, style: 2, max_length: max, required: obrigatorio, ...(obrigatorio ? { min_length: 1 } : {}) } });
const campoImagem = { type: 18, label: 'Imagem (opcional)', description: 'PNG, JPG, GIF ou WEBP', component: { type: 19, custom_id: 'imagem', min_values: 0, max_values: 1, required: false, file_types: ['image'] } };
const campoPerfil = ps => ({ type: 18, label: 'Postar como', component: { type: 3, custom_id: 'perfil', required: true, options: ps.slice(0, 25).map(p => ({ label: p.nome.slice(0, 100), value: String(p.id), description: '@' + p.handle })) } });
const formulario = (custom_id, title, componentes) => json({ type: 9, data: { custom_id, title: title.slice(0, 45), components: componentes } });
const formComentario = (custom_id, nome) => formulario(custom_id, 'Comentar como ' + nome, [campoTexto('Seu comentário', MAX_TEXTO_COMENTARIO)]);

// Perfis que a pessoa pode usar para postar (os dela; e os NPCs, se for da administração)
const perfisUsaveis = (db, user, admin, q = '') => D.listaPerfis(db, { dono: user, npcs: admin, q });
const opcao = p => ({ label: p.nome.slice(0, 100), value: String(p.id), description: '@' + p.handle });

export async function trataInteracao(req, env, ctx, f = fetch) {
  const corpo = await req.text();
  if (!(await assinaturaValida(corpo, req.headers.get('x-signature-ed25519'), req.headers.get('x-signature-timestamp'), env.DISCORD_PUBLIC_KEY))) return new Response('assinatura inválida', { status: 401 });
  const i = JSON.parse(corpo);
  if (i.type === 1) return json({ type: 1 });                              // o Discord testa o endereço com um "ping"
  if (!i.guild_id || !i.member) return soVoce('O Orkut só funciona dentro do servidor.');
  if (!env.DB) return soVoce('O banco de dados ainda não foi ligado (falta o D1 no wrangler.jsonc).');
  const api = criaApi(env, f), user = i.member.user.id, admin = ehAdmin(i, env);
  const c = { env, f: (...a) => f(...a), api, db: env.DB, origem: new URL(req.url).origin, guildId: i.guild_id };
  const tarefa = fn => { ctx.waitUntil(fn().then(t => responde(f, i, t)).catch(e => { if (!(e instanceof Aviso)) console.error('orkut', e && e.stack || e); return responde(f, i, '❌ ' + textoDoErro(e)); }).catch(e => console.error('orkut: falha ao responder', e && e.stack || e))); return json({ type: 5, data: { flags: 64 } }); };

  // ---------- /postar: abre direto o formulário (texto + imagem) ----------
  const formularioPost = (p, meus) => formulario(`pm:${p ? p.id : 0}`, p ? 'Nova postagem' : 'Nova postagem', [...(p ? [] : [campoPerfil(meus)]), campoTexto('O que você quer postar?', MAX_TEXTO_POST, { obrigatorio: false }), campoImagem]);
  if (i.type === 2 && i.data.name === 'postar') {
    const meus = await D.listaPerfis(c.db, { dono: user });
    if (!meus.length) return soVoce('Você ainda não tem perfil no Orkut. Crie com `/orkut perfil criar`.');
    return formularioPost(meus.length === 1 ? meus[0] : null, meus);
  }

  // ---------- comandos ----------
  if (i.type === 2 && i.data.name === 'orkut') {
    const { caminho, op } = rota(i);
    if (caminho === 'perfil criar') return tarefa(() => criarPerfil(c, { dono: user, nome: op.nome.value, handle: op.handle.value, att: anexoDe(i, op.foto), admin }));
    if (caminho === 'perfil editar') return tarefa(() => editarPerfil(c, { userId: user, admin, perfil: op.perfil && op.perfil.value, nome: op.nome && op.nome.value, handle: op.handle && op.handle.value, att: anexoDe(i, op.foto) }));
    if (caminho === 'perfil lista') {
      const l = await D.listaPerfis(c.db, { dono: user });
      return soVoce(l.length ? 'Seus perfis:\n' + l.map(p => '• ' + cabecalho(p, null).replace('✔️', '☑️')).join('\n') : 'Você ainda não tem perfil. Crie com `/orkut perfil criar`.');
    }
    if (caminho === 'apagar') return tarefa(async () => {
      const p = await D.postPorId(c.db, op.post.value);
      if (!p || p.apagado) throw new Aviso('Não achei esse post.');
      if (p.autor !== user && !admin) throw new Aviso('Só quem postou (ou a administração) pode apagar.');
      await apagaPost(c, p); return `✅ Post ${p.id} apagado.`;
    });
    if (caminho === 'admin npc' || caminho === 'admin verificar' || caminho === 'admin postar') {
      if (!admin) return soVoce('Isso é só para a administração.');
      if (caminho === 'admin postar') {
        const p = await achaPerfil(c.db, op.perfil.value);
        if (!p) return soVoce('Não achei esse perfil. Escolha um da lista que aparece ao digitar.');
        if (!podeUsarPerfil(p, user, admin)) return soVoce('Você só pode postar por NPCs ou por perfis seus.');
        return formularioPost(p, []);
      }
      if (caminho === 'admin npc') return tarefa(() => criarPerfil(c, { dono: user, nome: op.nome.value, handle: op.handle.value, att: anexoDe(i, op.foto), npc: true, verificado: !!(op.verificado && op.verificado.value) }));
      return tarefa(() => defineVerificado(c, { perfil: op.perfil.value, verificado: !!op.verificado.value }));
    }
    return soVoce('Comando não reconhecido.');
  }

  // ---------- autocompletar o campo "perfil" ----------
  if (i.type === 4 && i.data.name === 'orkut') {
    const { caminho, op } = rota(i), foco = Object.values(op).find(o => o.focused);
    if (!foco || foco.name !== 'perfil') return json({ type: 8, data: { choices: [] } });
    const q = String(foco.value || '');
    const lista = caminho === 'admin verificar' ? (admin ? await D.listaPerfis(c.db, { todos: true, q }) : [])
      : caminho === 'perfil editar' ? (admin ? await D.listaPerfis(c.db, { todos: true, q }) : await D.listaPerfis(c.db, { dono: user, q }))
      : await perfisUsaveis(c.db, user, admin, q);
    return json({ type: 8, data: { choices: lista.slice(0, 25).map(p => ({ name: `${p.nome} (@${p.handle})`.slice(0, 100), value: String(p.id) })) } });
  }

  // ---------- botões e menus ----------
  if (i.type === 3) {
    const [acao, idTxt, extra] = String(i.data.custom_id).split(':'), postId = Number(idTxt);
    if (!['l', 'c', 'r', 'cs', 'rs'].includes(acao) || !Number.isInteger(postId)) return json({ type: 6 });
    const post = await D.postPorId(c.db, postId);
    if (!post || post.apagado) return soVoce('Esse post não existe mais.');

    if (acao === 'l') {                                                    // curtir / descurtir
      await D.alternaCurtida(c.db, postId, user);
      return json({ type: 7, data: { components: await botoesAtuais(c, postId) } });
    }
    const fazRepost = async perfilId => {
      const p = await achaPerfil(c.db, perfilId);
      if (!podeUsarPerfil(p, user, admin)) throw new Aviso('Esse perfil não é seu.');
      const r = await publicaRepost(c, { perfil: p, alvo: post, autor: user });
      return `✅ Repostado como **${p.nome}**: ${r.link}`;
    };
    if (acao === 'cs' || acao === 'rs') {                                  // escolheu o perfil no menu
      const perfilId = (i.data.values || [])[0];
      const p = await achaPerfil(c.db, perfilId);
      if (!podeUsarPerfil(p, user, admin)) return soVoce('Esse perfil não é seu.');
      if (acao === 'cs') return formComentario(`cm:${postId}:${p.id}`, p.nome);
      ctx.waitUntil(fazRepost(perfilId).then(t => responde(f, i, t)).catch(e => { if (!(e instanceof Aviso)) console.error('orkut', e && e.stack || e); return responde(f, i, '❌ ' + textoDoErro(e)); }));
      return json({ type: 7, data: { content: '⏳ Repostando…', components: [] } });
    }
    // c (comentar) ou r (repostar): qual perfil?
    const ps = await perfisUsaveis(c.db, user, admin);
    if (!ps.length) return soVoce('Você ainda não tem perfil no Orkut. Crie com `/orkut perfil criar`.');
    if (ps.length === 1) {
      if (acao === 'c') return formComentario(`cm:${postId}:${ps[0].id}`, ps[0].nome);
      return tarefa(() => fazRepost(String(ps[0].id)));
    }
    return json({ type: 4, data: { flags: 64, content: acao === 'c' ? 'Comentar como qual perfil?' : 'Repostar como qual perfil?', components: [{ type: 1, components: [{ type: 3, custom_id: `${acao}s:${postId}`, placeholder: 'Escolha o perfil', options: ps.slice(0, 25).map(opcao) }] }] } });
  }

  // ---------- formulários enviados ----------
  if (i.type === 5) {
    const [acao, a, b] = String(i.data.custom_id).split(':'), cp = campos(i), texto = textoDe(cp, 'texto');
    if (acao === 'pm') {                                                   // post novo
      const att = anexoDoForm(i, cp, 'imagem'), erroImg = conferirImagem(att, MAX_IMAGEM);
      if (!texto && !att) return soVoce('Escreva um texto ou anexe uma imagem.');
      if (erroImg) return soVoce(erroImg);
      return tarefa(async () => {
        const perfilId = a !== '0' ? a : (cp.perfil && cp.perfil.values && cp.perfil.values[0]);
        const p = await achaPerfil(c.db, perfilId);
        if (!podeUsarPerfil(p, user, admin)) throw new Aviso('Esse perfil não é seu.');
        const r = await publicaPost(c, { perfil: p, texto: texto.slice(0, MAX_TEXTO_POST), imagem: att, autor: user });
        return `✅ Publicado: ${r.link}`;
      });
    }
    if (acao === 'cm') {                                                   // comentário
      if (!texto) return soVoce('O comentário não pode ficar vazio.');
      return tarefa(async () => {
        const [alvo, p] = [await D.postPorId(c.db, Number(a)), await achaPerfil(c.db, b)];
        if (!alvo || alvo.apagado) throw new Aviso('Esse post não existe mais.');
        if (!podeUsarPerfil(p, user, admin)) throw new Aviso('Esse perfil não é seu.');
        const r = await publicaComentario(c, { perfil: p, alvo, texto: texto.slice(0, MAX_TEXTO_COMENTARIO), autor: user });
        return `✅ Comentário publicado: ${r.link}`;
      });
    }
  }
  return soVoce('Comando não reconhecido.');
}
