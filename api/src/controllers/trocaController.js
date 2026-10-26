import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { ItemPedido, Pedido, Troca, Usuario } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const STATUS = ['solicitada', 'aprovada', 'recusada', 'concluida'];

const crud = criarCrudController(Troca, {
  campos: ['motivo', 'novoTamanho'],
  filtros: ['itemPedidoId', 'status'],
  naoEncontrado: 'Troca não encontrada',
});

// Trocas recusadas não contam: o usuário mantém o direito à troca grátis
const contarTrocasDoUsuario = (usuarioId, transaction) => Troca.count({
  where: { status: { [Op.ne]: 'recusada' } },
  include: [{
    model: ItemPedido,
    as: 'item',
    required: true,
    attributes: [],
    include: [{ model: Pedido, as: 'pedido', required: true, attributes: [], where: { usuarioId } }],
  }],
  transaction,
});

const trocaGratisDisponivel = async (req, res) => {
  try {
    const trocas = await contarTrocasDoUsuario(req.params.usuarioId);
    return res.json({ disponivel: trocas === 0 });
  } catch (error) {
    return tratarErro(res, error);
  }
};

// A primeira troca do usuário é gratuita (frete zerado); as seguintes cobram valorFrete
const criar = async (req, res) => {
  const { itemPedidoId, motivo, novoTamanho, valorFrete } = req.body ?? {};
  if (!itemPedidoId || !motivo) return res.status(400).json({ error: 'itemPedidoId e motivo são obrigatórios' });

  try {
    const troca = await sequelize.transaction(async (transaction) => {
      const item = await ItemPedido.findByPk(itemPedidoId, {
        include: [{ model: Pedido, as: 'pedido' }],
        transaction,
      });
      if (!item) throw new ErroNegocio(404, 'Item de pedido não encontrado');
      if (item.pedido.status !== 'entregue') throw new ErroNegocio(409, 'Só é possível trocar itens de pedidos entregues');

      // Trava o usuário para que duas solicitações simultâneas não ganhem a troca grátis
      const { usuarioId } = item.pedido;
      await Usuario.findByPk(usuarioId, { transaction, lock: transaction.LOCK.UPDATE });

      const gratuita = (await contarTrocasDoUsuario(usuarioId, transaction)) === 0;

      return Troca.create({
        itemPedidoId,
        motivo,
        novoTamanho,
        gratuita,
        valorFrete: gratuita ? 0 : (valorFrete ?? 0),
      }, { transaction });
    });

    return res.status(201).json(troca);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizarStatus = async (req, res) => {
  const { status } = req.body ?? {};
  if (!STATUS.includes(status)) {
    return res.status(400).json({ error: `status deve ser um de: ${STATUS.join(', ')}` });
  }

  try {
    const troca = await Troca.findByPk(req.params.id);
    if (!troca) return res.status(404).json({ error: 'Troca não encontrada' });

    await troca.update({ status });
    return res.json(troca);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, criar, atualizarStatus, trocaGratisDisponivel };
