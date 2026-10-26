import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Alerta, Produto } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const crud = criarCrudController(Alerta, {
  campos: ['usuarioId', 'produtoId', 'tamanho', 'tipo', 'ativo'],
  obrigatorios: ['usuarioId', 'produtoId', 'tipo'],
  filtros: ['usuarioId', 'produtoId', 'tipo', 'ativo'],
  consulta: { include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }] },
  naoEncontrado: 'Alerta não encontrado',
});

// Alertas ativos cuja condição já aconteceu: voltou ao estoque ou entrou em promoção
// ?usuarioId= filtra por usuário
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
      replacements: { usuarioId: req.query.usuarioId ?? null },
      type: QueryTypes.SELECT,
    });
    return res.json(alertas);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, disparaveis };
