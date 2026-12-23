// Menções dentro de um post: "@usuario" (perfil → avisa o jogador dono) e "@PT" (partido → avisa o cargo).
// Qualquer outro cargo, @everyone e @here nunca notificam.
import * as D from './db.js';
import { PARTIDOS, MAX_MENCOES } from './config.js';

const porSigla = Object.fromEntries(PARTIDOS.map(p => [p.sigla.toLowerCase(), p]));
export const ehSiglaDePartido = h => Object.prototype.hasOwnProperty.call(porSigla, String(h).toLowerCase());

// Devolve o texto pronto para o cartão e quem deve ser notificado
export async function resolveMencoes(db, texto, autor) {
  let t = String(texto || '').replace(/@(everyone|here)/gi, '@\u200b$1');   // nunca notifica todo mundo
  const usuarios = new Set(), cargos = new Set(), cache = new Map();
  const achados = [...t.matchAll(/(^|[^\w@.<&])@([a-z0-9_.]{2,25})/gi)];
  for (const m of achados) {
    const h = m[2].replace(/\.+$/, '').toLowerCase();
    if (h.length < 2 || cache.has(h) || cache.size >= MAX_MENCOES) continue;
    if (ehSiglaDePartido(h)) cache.set(h, { tipo: 'cargo', cargo: porSigla[h].cargo });
    else { const p = h.length >= 3 ? await D.perfilPorHandle(db, h) : null; if (p) cache.set(h, { tipo: 'perfil', handle: p.handle, dono: p.dono }); }
  }
  t = t.replace(/(^|[^\w@.<&])@([a-z0-9_.]{2,25})/gi, (tudo, ini, tok) => {
    const h = tok.replace(/\.+$/, ''), sobra = tok.slice(h.length), x = cache.get(h.toLowerCase());
    if (!x) return tudo;
    if (x.tipo === 'cargo') { cargos.add(x.cargo); return `${ini}<@&${x.cargo}>${sobra}`; }
    if (x.dono && x.dono !== autor) usuarios.add(x.dono);
    return `${ini}**@${x.handle}**${sobra}`;
  });
  return { texto: t, usuarios: [...usuarios], cargos: [...cargos] };
}

// Linha com as menções (só aqui o Discord notifica; dentro do cartão a menção só aparece colorida)
export const linhaDeAviso = m => [...m.usuarios.map(u => `<@${u}>`), ...m.cargos.map(c => `<@&${c}>`)].join(' ');
