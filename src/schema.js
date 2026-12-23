// Tabelas do banco (D1). O /instalar cria tudo sozinho; pode rodar de novo sem perder nada.
export const TABELAS = [
  `CREATE TABLE IF NOT EXISTS perfis (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dono TEXT,
    nome TEXT NOT NULL,
    handle TEXT NOT NULL UNIQUE COLLATE NOCASE,
    foto_canal TEXT, foto_msg TEXT,
    verificado INTEGER NOT NULL DEFAULT 0,
    npc INTEGER NOT NULL DEFAULT 0,
    criado_em INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS perfis_dono ON perfis(dono)`,
  `CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    perfil_id INTEGER NOT NULL,
    tipo TEXT NOT NULL,
    alvo_id INTEGER,
    texto TEXT,
    canal_id TEXT, msg_id TEXT,
    data_rp TEXT,
    autor TEXT,
    criado_em INTEGER NOT NULL,
    apagado INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS posts_alvo ON posts(alvo_id, tipo)`,
  `CREATE TABLE IF NOT EXISTS curtidas (
    post_id INTEGER NOT NULL,
    usuario TEXT NOT NULL,
    PRIMARY KEY (post_id, usuario)
  )`,
  `CREATE TABLE IF NOT EXISTS webhooks (
    canal_id TEXT PRIMARY KEY,
    id TEXT NOT NULL,
    token TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS pendentes (
    id TEXT PRIMARY KEY,
    dados TEXT NOT NULL,
    criado_em INTEGER NOT NULL
  )`,
];
