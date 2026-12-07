import { Estoque, ItemPedido, Pedido, Produto } from '../models/index.js';
import { tratarErro } from '../utils/tratarErro.js';

const listarPorPedido = async (req, res) => {
  try {
    if (req.auth?.accountType === 'customer') {
      const pedido = await Pedido.findByPk(req.params.pedidoId);
      if (!pedido || Number(pedido.usuarioId) !== req.auth.id) {
        return res.status(404).json({ error: 'Pedido não encontrado' });
      }
    }

    const itens = await ItemPedido.findAll({
      where: { pedidoId: req.params.pedidoId },
      include: [{
        model: Estoque,
        as: 'estoque',
        attributes: ['id', 'tamanho'],
        include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }],
      }],
      order: [['id', 'ASC']],
    });
    return res.json(itens);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const buscarPorId = async (req, res) => {
  try {
    const item = await ItemPedido.findByPk(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item de pedido não encontrado' });
    if (req.auth?.accountType === 'customer') {
      const pedido = await Pedido.findByPk(item.pedidoId);
      if (!pedido || Number(pedido.usuarioId) !== req.auth.id) {
        return res.status(404).json({ error: 'Item de pedido não encontrado' });
      }
    }
    return res.json(item);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listarPorPedido, buscarPorId };
