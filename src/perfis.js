// Criar e editar perfis (personagens).
import * as D from './db.js';
import { Aviso } from './erros.js';
import { guardaFoto, apagaFoto, conferirImagem } from './acoes.js';
import { MAX_PERFIS_JOGADOR, MAX_PERFIS_ADMIN, MAX_FOTO } from './config.js';
import { ehSiglaDePartido } from './mencoes.js';
import { limpaNome, normalizaHandle, nomeValido, handleValido } from './cartao.js';

const MSG_NOME = 'Nome inválido: use de 2 a 60 caracteres e sem as palavras "discord" ou "clyde" (o Discord não deixa).';
const MSG_HANDLE = 'Usuário inválido: use de 3 a 24 caracteres, só letras minúsculas sem acento, números, "_" e ".".';
const unico = e => /UNIQUE/i.test(String(e && e.message));

export const podeUsarPerfil = (p, userId, admin) => !!p && (p.dono === userId || (p.npc === 1 && admin));
export const podeEditarPerfil = (p, userId, admin) => !!p && (p.dono === userId || admin);

// Acha pelo número (vindo do autocompletar) ou pelo @usuário digitado
export async function achaPerfil(db, valor) {
  const v = String(valor ?? '').trim();
  if (/^\d+$/.test(v)) { const p = await D.perfilPorId(db, Number(v)); if (p) return p; }
  const h = normalizaHandle(v);
  return h ? D.perfilPorHandle(db, h) : null;
}

export async function criarPerfil(c, { dono, nome, handle, att, npc = false, verificado = false, admin = false }) {
  nome = limpaNome(nome); handle = normalizaHandle(handle);
  if (!nomeValido(nome)) throw new Aviso(MSG_NOME);
  if (!handleValido(handle)) throw new Aviso(MSG_HANDLE);
  if (ehSiglaDePartido(handle)) throw new Aviso(`@${handle} é o nome de um partido e não pode ser usado como usuário. Escolha outro.`);
  if (await D.perfilPorHandle(c.db, handle)) throw new Aviso(`O usuário @${handle} já existe. Escolha outro.`);
  const maximo = admin ? MAX_PERFIS_ADMIN : MAX_PERFIS_JOGADOR;
  if (!npc && (await D.contaPerfis(c.db, dono)) >= maximo) throw new Aviso(maximo === 1 ? 'Você já tem um perfil. Cada jogador tem um só; para mudar nome, usuário ou foto, use `/orkut perfil editar`.' : `Você já tem ${maximo} perfis, que é o máximo.`);
  const erroImg = conferirImagem(att, MAX_FOTO); if (erroImg) throw new Aviso(erroImg);
  const foto = att ? await guardaFoto(c, att, handle) : {};
  try { await D.criaPerfil(c.db, { dono: npc ? null : dono, nome, handle, ...foto, verificado, npc }); }
  catch (e) { if (unico(e)) throw new Aviso(`O usuário @${handle} já existe. Escolha outro.`); throw e; }
  return `✅ Perfil ${npc ? 'de NPC ' : ''}criado: **${nome}** (@${handle})${verificado ? ' com selo de verificado' : ''}.${npc ? '' : '\nAgora use `/orkut postar` para publicar.'}`;
}

export async function editarPerfil(c, { userId, admin, perfil, nome, handle, att }) {
  let p;
  if (perfil === undefined || perfil === '') {                    // sem escolher: vale o perfil da própria pessoa, se for um só
    const meus = await D.listaPerfis(c.db, { dono: userId });
    if (meus.length > 1) throw new Aviso('Você tem mais de um perfil: escolha qual no campo "perfil".');
    p = meus[0];
    if (!p) throw new Aviso('Você ainda não tem perfil. Crie com `/orkut perfil criar`.');
  } else p = await achaPerfil(c.db, perfil);
  if (!p) throw new Aviso('Não achei esse perfil. Escolha um da lista que aparece ao digitar.');
  if (!podeEditarPerfil(p, userId, admin)) throw new Aviso('Esse perfil não é seu.');
  const mud = {};
  if (nome !== undefined) { nome = limpaNome(nome); if (!nomeValido(nome)) throw new Aviso(MSG_NOME); mud.nome = nome; }
  if (handle !== undefined) {
    handle = normalizaHandle(handle); if (!handleValido(handle)) throw new Aviso(MSG_HANDLE);
    if (ehSiglaDePartido(handle)) throw new Aviso(`@${handle} é o nome de um partido e não pode ser usado como usuário. Escolha outro.`);
    const outro = await D.perfilPorHandle(c.db, handle); if (outro && outro.id !== p.id) throw new Aviso(`O usuário @${handle} já existe. Escolha outro.`);
    mud.handle = handle;
  }
  const erroImg = conferirImagem(att, MAX_FOTO); if (erroImg) throw new Aviso(erroImg);
  if (att) Object.assign(mud, await guardaFoto(c, att, mud.handle || p.handle));
  if (!Object.keys(mud).length) throw new Aviso('Você não mudou nada. Preencha nome, usuário ou foto.');
  try { await D.atualizaPerfil(c.db, p.id, mud); } catch (e) { if (unico(e)) throw new Aviso(`O usuário @${mud.handle} já existe. Escolha outro.`); throw e; }
  if (att) await apagaFoto(c, p);
  return `✅ Perfil atualizado: **${mud.nome || p.nome}** (@${mud.handle || p.handle}). Vale para os próximos posts; os que já saíram ficam como estão.`;
}

export async function defineVerificado(c, { perfil, verificado }) {
  const p = await achaPerfil(c.db, perfil);
  if (!p) throw new Aviso('Não achei esse perfil.');
  await D.atualizaPerfil(c.db, p.id, { verificado: verificado ? 1 : 0 });
  return `✅ **${p.nome}** (@${p.handle}) ${verificado ? 'agora tem' : 'não tem mais'} o selo de verificado. Vale para os próximos posts.`;
}
