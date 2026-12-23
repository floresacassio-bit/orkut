// Monta o que aparece no Discord: o cartão do post, o repost e os botões. Funções puras (fáceis de testar).
import { COR, EMOJIS, EMOJI_RESERVA } from './config.js';

// Texto de um emoji do aplicativo ("<:nome:id>"), ou o emoji comum de reserva
export const emojiTxt = (em, chave) => { const e = em && em[EMOJIS[chave]]; return e ? `<:${e.name}:${e.id}>` : EMOJI_RESERVA[chave]; };
// Emoji de botão
export const emojiBotao = (em, chave) => { const e = em && em[EMOJIS[chave]]; return e ? { id: e.id, name: e.name } : { name: EMOJI_RESERVA[chave] }; };

// Nome de pessoa dentro de markdown: não deixa o nome virar negrito, link etc.
export const esc = s => String(s).replace(/([\\*_~`|>\[\]()])/g, '\\$1');

export const linkMsg = (guild, canal, msg) => `https://discord.com/channels/${guild}/${canal}/${msg}`;

// Primeira linha do cartão: Nome ✔ · @handle
export const cabecalho = (p, em) => `**${esc(p.nome)}**${p.verificado ? ' ' + emojiTxt(em, 'verificado') : ''} · @${p.handle}`;

const rodape = (id, dataRP) => ({ text: ['orkut', dataRP, 'post:' + id].filter(Boolean).join(' · ') });

// Cartão de post ou comentário. `resp` = { nome, link } quando for resposta.
export function embedPost({ perfil, texto, id, dataRP, em, resp, imagem }) {
  const linhas = [cabecalho(perfil, em)];
  if (resp) linhas.push(`↪ respondendo a [${esc(resp.nome)}](${resp.link})`);
  const d = linhas.join('\n') + (texto ? '\n\n' + texto : '');
  const e = { color: COR, description: d.slice(0, 4000), footer: rodape(id, dataRP) };
  if (imagem) e.image = { url: imagem };
  return e;
}

// Repost: um cartão curto "X repostou" e, logo abaixo, o cartão do post original
export function embedsRepost({ perfil, id, dataRP, em, original }) {
  const topo = { color: COR, description: `${emojiTxt(em, 'repost')} ${cabecalho(perfil, em)} repostou`, footer: rodape(id, dataRP) };
  return original ? [topo, original] : [topo];
}

// Os três botões (curtir, comentar, repostar) com os contadores. Fica "ativo" (azul) quando já tem curtida.
export function botoes(id, { curtidas = 0, comentarios = 0, reposts = 0 }, em) {
  const b = (acao, chave, n, ativo) => ({ type: 2, style: ativo ? 1 : 2, custom_id: `${acao}:${id}`, label: String(n), emoji: emojiBotao(em, chave) });
  return [{ type: 1, components: [b('l', 'like', curtidas, curtidas > 0), b('c', 'comentario', comentarios, false), b('r', 'repost', reposts, false)] }];
}

// Regras dos nomes
export const normalizaHandle = s => String(s || '').trim().replace(/^@+/, '').toLowerCase();
export const handleValido = h => /^[a-z0-9_.]{3,24}$/.test(h);
export const nomeValido = n => { const t = String(n || '').replace(/\s+/g, ' ').trim(); return t.length >= 2 && t.length <= 60 && !/discord|clyde/i.test(t); };
export const limpaNome = n => String(n || '').replace(/\s+/g, ' ').trim();
