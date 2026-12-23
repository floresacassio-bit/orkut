// Configuração do Orkut. Os IDs não são segredos.
export const COR = 0xEF0491;              // rosa do Orkut
export const MAX_PERFIS = 5;               // perfis (personagens) por jogador
export const MAX_TEXTO_POST = 1800;
export const MAX_TEXTO_COMENTARIO = 1500;
export const MAX_IMAGEM = 8 * 1024 * 1024; // bytes
export const MAX_FOTO = 8 * 1024 * 1024;

// Quem é "administração" (os mesmos cargos do Arauto). Também vale quem tem a permissão Administrador do Discord.
export const CARGOS_ADMIN = [
  '1357867220675334231',   // Dono
  '1357867220675334230',   // Gerente Geral
  '1357867220675334229',   // Conselheiro
  '1357867220675334227',   // Moderador
];

// Nomes dos emojis do aplicativo (envie as imagens no portal do Discord → Emojis, com estes nomes)
export const EMOJIS = { like: 'like_orkut', comentario: 'comments_orkut', repost: 'repost_orkut', verificado: 'verificado_orkut' };
// Se o emoji ainda não foi enviado, usa estes
export const EMOJI_RESERVA = { like: '👍', comentario: '💬', repost: '🔁', verificado: '✔️' };
