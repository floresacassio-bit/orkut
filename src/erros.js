// Erro "esperado": a mensagem já está em português e pode ser mostrada para a pessoa.
export class Aviso extends Error {}
export const textoDoErro = e => e instanceof Aviso ? e.message : 'Erro inesperado. Tente de novo; se repetir, avise a administração.';
