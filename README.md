# Orkut ALᴿᴾ

A rede social do RP dentro do Discord: posts, curtir, comentar e repostar, com o rosa do Orkut. É um bot separado do Arauto, feito como Worker da Cloudflare com banco D1.

## O que ele faz

- `/orkut perfil criar` cria o perfil do personagem (nome, @usuário, foto opcional). **Jogador comum tem um perfil só**; a administração pode ter até 5, além dos NPCs.
- `/postar` (sem opções) abre direto um formulário com o texto (várias linhas) e a imagem (opcional). Quem tem um perfil só nem vê escolha de perfil; quem tem vários escolhe dentro do formulário.
- Cada post tem três botões: **curtir**, **comentar** e **repostar**, com contador.
  - Comentar publica um novo post com a linha "↪ respondendo a *Fulano*" (um link para o post original).
  - Repostar publica "X repostou" com o cartão do original embaixo.
- **Menções** (em posts e comentários): `@usuario` marca o perfil e avisa o jogador dono; `@PT`, `@PDT`, `@PMDB`, `@PR` e `@PFL` avisam o cargo do partido. Nenhum outro cargo, nem `@everyone` ou `@here`, notifica. A lista de partidos está em `PARTIDOS` (`src/config.js`); para acrescentar um, é só incluir uma linha. A sigla de um partido não pode ser usada como @usuário de perfil.
- `/orkut apagar` apaga um post seu (a administração apaga qualquer um).
- `/orkut perfil editar` (o campo "perfil" só é preciso se tiver mais de um) e `/orkut perfil lista`.
- Administração: `/orkut admin npc` (perfil de NPC, com ou sem selo), `/orkut admin postar` (posta por um NPC) e `/orkut admin verificar` (dá ou tira o selo rosa). A administração também comenta e reposta pelos NPCs.

Quem é "administração": quem tem a permissão Administrador do Discord ou um dos cargos de `CARGOS_ADMIN` em `src/config.js` (os mesmos do Arauto). Dá para acrescentar mais cargos na variável `CARGOS_ADMIN_IDS` (IDs separados por vírgula).

## Como ligar (uma vez)

1. **Discord (portal de desenvolvedores):** crie o aplicativo; em *Instalação* use escopos `applications.commands` e `bot`, com as permissões Ver canais, Gerenciar webhooks, Enviar mensagens, Inserir links, Anexar arquivos e Ver histórico de mensagens. Em *Emojis*, envie `like_orkut`, `comments_orkut`, `repost_orkut` e `verificado_orkut` (sem eles o bot usa emojis comuns).
2. **Canais:** o canal do feed (onde os posts aparecem) e um canal **privado só do bot** para guardar as fotos de perfil. Dê ao bot acesso aos dois.
3. **Cloudflare:** crie o banco (*Storage & Databases → D1 → Create*, nome `orkut`); o Wrangler o liga sozinho pelo nome. Cole os IDs dos dois canais em `FEED_CANAL_ID` e `ARQUIVOS_CANAL_ID`, ambos no `wrangler.jsonc`.
4. **Projeto na Cloudflare:** *Workers & Pages → Create → Import a repository* e escolha este repositório. O nome do projeto precisa ser `orkut` (igual ao `name` do `wrangler.jsonc`).
5. **Segredo:** no projeto, *Settings → Variables and Secrets → Add*, tipo **Secret**, nome `DISCORD_BOT_TOKEN`, valor = o token do bot. O token nunca vai no código nem em conversa.
6. **Abra `https://<seu-worker>.workers.dev/instalar`.** Ele cria as tabelas, registra os comandos e mostra uma lista de ✅/❌ do que falta.
7. No portal do Discord, cole `https://<seu-worker>.workers.dev/interactions` em *Interactions Endpoint URL* e salve.

## Data do RP

O rodapé de cada post mostra a data do RP. Ela vem do Arauto (`/data-rp`, pelo service binding `ARAUTO`), então a Tabela de Tempo continua em um lugar só. Se o Arauto não responder, o post sai sem data.

## Para mexer

- `src/cartao.js`: o visual (cartão, botões, selo).
- `src/config.js`: cor, limites, cargos, nomes dos emojis.
- `src/comandos.js`: os comandos. Depois de mudar, abra `/instalar` de novo e use Ctrl+R no Discord.
- Testes: `npm test` (não precisa instalar nada; Node 22).
