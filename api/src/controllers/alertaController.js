import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Alerta, Produto } from '../models/index.js';
import { criarCrudController, pegarCampos } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const crud = criarCrudController(Alerta, {
  campos: ['usuarioId', 'produtoId', 'tamanho', 'tipo', 'ativo'],
  obrigatorios: ['usuarioId', 'produtoId', 'tipo'],
  filtros: ['usuarioId', 'produtoId', 'tipo', 'ativo'],
  consulta: { include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }] },
  naoEncontrado: 'Alerta não encontrado',
});

const listar = async (req, res) => {
  try {
    const where = pegarCampos(req.query, ['usuarioId', 'produtoId', 'tipo', 'ativo']);
    if (req.auth?.accountType === 'customer') where.usuarioId = req.auth.id;
    const alertas = await Alerta.findAll({
      where,
      include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }],
      order: [['id', 'ASC']],
    });
    return res.json(alertas);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const buscarPorId = async (req, res) => {
  try {
    const alerta = await Alerta.findByPk(req.params.id, {
      include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }],
    });
    if (!alerta || (req.auth?.accountType === 'customer' && Number(alerta.usuarioId) !== req.auth.id)) {
      return res.status(404).json({ error: 'Alerta não encontrado' });
    }
    return res.json(alerta);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const criar = async (req, res) => {
  if (req.auth?.accountType === 'customer' && Number(req.body?.usuarioId) !== req.auth.id) {
    return res.status(403).json({ error: 'Só é possível criar alertas para a própria conta' });
  }
  return crud.criar(req, res);
};

const atualizar = async (req, res) => {
  try {
    const alerta = await Alerta.findByPk(req.params.id);
    if (!alerta || (req.auth?.accountType === 'customer' && Number(alerta.usuarioId) !== req.auth.id)) {
      return res.status(404).json({ error: 'Alerta não encontrado' });
    }

    const campos = req.auth?.accountType === 'customer'
      ? ['produtoId', 'tamanho', 'tipo', 'ativo']
      : ['usuarioId', 'produtoId', 'tamanho', 'tipo', 'ativo'];
    await alerta.update(pegarCampos(req.body, campos));
    return res.json(alerta);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const remover = async (req, res) => {
  try {
    const alerta = await Alerta.findByPk(req.params.id);
    if (!alerta || (req.auth?.accountType === 'customer' && Number(alerta.usuarioId) !== req.auth.id)) {
      return res.status(404).json({ error: 'Alerta não encontrado' });
    }

    await alerta.destroy();
    return res.status(204).send();
  } catch (error) {
    return tratarErro(res, error);
  }
};

const disparaveis = async (req, res) => {
  try {
    const alertas = await sequelize.query(`
      SELECT a.id, a.usuario_id AS "usuarioId", u.nome AS usuario, u.email,
             a.produto_id AS "produtoId", p.nome AS produto, a.tamanho, a.tipo
        FROM alertas a
        JOIN usuarios u ON u.id = a.usuario_id
        JOIN produtos p ON p.id = a.produto_id
       WHERE a.ativo
         AND (:usuarioId IS NULL OR a.usuario_id = :usuarioId)
         AND (
              (a.tipo = 'estoque' AND EXISTS (
                  SELECT 1 FROM estoque e
                   WHERE e.produto_id = a.produto_id
                     AND (a.tamanho IS NULL OR e.tamanho = a.tamanho)
                     AND e.quantidade > 0))
           OR (a.tipo = 'desconto' AND p.preco_promocional IS NOT NULL)
         )
       ORDER BY a.id
    `, {
      replacements: {
        usuarioId: req.auth?.accountType === 'customer' ? req.auth.id : (req.query.usuarioId ?? null),
      },
      type: QueryTypes.SELECT,
    });
    return res.json(alertas);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, listar, buscarPorId, criar, atualizar, remover, disparaveis };
