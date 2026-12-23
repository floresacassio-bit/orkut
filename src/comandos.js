// Comandos de barra do Orkut (registrados no servidor pelo /instalar).
const str = (name, description, extra = {}) => ({ type: 3, name, description, ...extra });
const anexo = (name, description, required = false) => ({ type: 11, name, description, required });
const perfilAuto = (description, required = true) => str('perfil', description, { required, autocomplete: true });

// /postar: sem opções. Abre direto o formulário (texto + imagem) com o perfil da pessoa.
const POSTAR = { name: 'postar', type: 1, description: 'Publica um post no Orkut', dm_permission: false };

export const COMANDOS = [POSTAR, {
  name: 'orkut', type: 1, description: 'Orkut: a rede social do RP', dm_permission: false,
  options: [
    { type: 2, name: 'perfil', description: 'Os perfis (personagens) que postam no Orkut', options: [
      { type: 1, name: 'criar', description: 'Cria o perfil de um personagem', options: [
        str('nome', 'Nome que aparece nos posts', { required: true, min_length: 2, max_length: 60 }),
        str('handle', 'Usuário, sem espaço (ex.: ana_lima)', { required: true, min_length: 3, max_length: 25 }),
        anexo('foto', 'Foto do perfil (opcional)')] },
      { type: 1, name: 'editar', description: 'Muda nome, usuário ou foto de um perfil', options: [
        perfilAuto('Qual perfil (só se você tiver mais de um)', false),
        str('nome', 'Novo nome', { min_length: 2, max_length: 60 }),
        str('handle', 'Novo usuário', { min_length: 3, max_length: 25 }),
        anexo('foto', 'Nova foto')] },
      { type: 1, name: 'lista', description: 'Mostra os seus perfis' }] },
    { type: 1, name: 'apagar', description: 'Apaga um post seu (ou de qualquer um, se for da administração)', options: [
      { type: 4, name: 'post', description: 'Número do post (aparece no rodapé: post:123)', required: true, min_value: 1 }] },
    { type: 2, name: 'admin', description: 'Só administração', options: [
      { type: 1, name: 'postar', description: 'Posta por um NPC (ou por um perfil seu)', options: [perfilAuto('Quem está postando')] },
      { type: 1, name: 'npc', description: 'Cria um perfil de NPC (a administração posta por ele)', options: [
        str('nome', 'Nome do NPC', { required: true, min_length: 2, max_length: 60 }),
        str('handle', 'Usuário', { required: true, min_length: 3, max_length: 25 }),
        anexo('foto', 'Foto'),
        { type: 5, name: 'verificado', description: 'Com selo de verificado?' }] },
      { type: 1, name: 'verificar', description: 'Dá ou tira o selo de verificado', options: [
        perfilAuto('Qual perfil'),
        { type: 5, name: 'verificado', description: 'Com selo?', required: true }] }] },
  ],
}];
