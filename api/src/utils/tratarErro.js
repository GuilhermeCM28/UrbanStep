import {
  DatabaseError,
  ForeignKeyConstraintError,
  UniqueConstraintError,
  ValidationError,
} from 'sequelize';

export class ErroNegocio extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const tratarErro = (res, error) => {
  if (error instanceof ErroNegocio) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error instanceof UniqueConstraintError) {
    return res.status(409).json({ error: 'Registro duplicado', campos: Object.keys(error.fields ?? {}) });
  }
  if (error instanceof ValidationError) {
    return res.status(400).json({ error: error.errors.map((e) => e.message).join('; ') });
  }
  if (error instanceof ForeignKeyConstraintError) {
    if (error.parent?.detail?.includes('still referenced')) {
      return res.status(409).json({ error: 'Registro em uso por outros dados, não pode ser removido' });
    }
    return res.status(400).json({ error: 'Referência inválida', detalhe: error.parent?.detail });
  }
  if (error instanceof DatabaseError) {
    if (error.parent?.code === '23514') {
      return res.status(400).json({ error: 'Valor fora das regras do banco', regra: error.parent.constraint });
    }
    if (error.parent?.code === '22P02') {
      return res.status(400).json({ error: 'Valor com formato inválido' });
    }
  }
  console.error(error);
  return res.status(500).json({ error: 'Erro interno' });
};
