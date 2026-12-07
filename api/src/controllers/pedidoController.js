import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Estoque, ItemPedido, Pedido, Produto } from '../models/index.js';
import { pegarCampos } from '../utils/crudController.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const STATUS = ['pendente', 'pago', 'enviado', 'entregue', 'cancelado'];

const comItens = {
  include: [{
    model: ItemPedido,
    as: 'itens',
    include: [{
      model: Estoque,
      as: 'estoque',
      attributes: ['id', 'tamanho'],
      include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }],
    }],
  }],
};

const listar = async (req, res) => {
  try {
    const where = pegarCampos(req.query, ['usuarioId', 'status']);
    if (req.auth?.accountType === 'customer') where.usuarioId = req.auth.id;

    const pedidos = await Pedido.findAll({
      where,
      ...comItens,
      order: [['id', 'DESC']],
    });
    return res.json(pedidos);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const buscarPorId = async (req, res) => {
  try {
    const pedido = await Pedido.findByPk(req.params.id, comItens);
    if (!pedido) return res.status(404).json({ error: 'Pedido não encontrado' });
    if (req.auth?.accountType === 'customer' && Number(pedido.usuarioId) !== req.auth.id) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }
    return res.json(pedido);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const criar = async (req, res) => {
  const { itens } = req.body ?? {};
  const usuarioId = req.auth?.accountType === 'customer' ? req.auth.id : req.body?.usuarioId;
  if (!usuarioId || !Array.isArray(itens) || itens.length === 0) {
    return res.status(400).json({ error: 'usuarioId e itens são obrigatórios' });
  }
  if (req.auth?.accountType === 'customer' && Number(req.body?.usuarioId) !== req.auth.id) {
    return res.status(403).json({ error: 'Só é possível criar pedidos para a própria conta' });
  }
  if (!itens.every((item) => item.estoqueId && Number.isInteger(item.quantidade) && item.quantidade > 0)) {
    return res.status(400).json({ error: 'Cada item precisa de estoqueId e quantidade inteira maior que zero' });
  }

  try {
    const pedidoId = await sequelize.transaction(async (transaction) => {
      const pedido = await Pedido.create({ usuarioId }, { transaction });
      let totalCentavos = 0;

      for (const { estoqueId, quantidade } of itens) {
        const estoque = await Estoque.findByPk(estoqueId, {
          include: [{ model: Produto, as: 'produto' }],
          transaction,
        });
        if (!estoque || !estoque.produto.ativo) {
          throw new ErroNegocio(400, `Item de estoque ${estoqueId} não encontrado ou produto inativo`);
        }

        const [afetados] = await Estoque.update(
          { quantidade: sequelize.literal(`quantidade - ${quantidade}`) },
          { where: { id: estoqueId, quantidade: { [Op.gte]: quantidade } }, transaction }
        );
        if (!afetados) throw new ErroNegocio(409, `Estoque insuficiente para o item ${estoqueId}`);

        const precoUnitario = estoque.produto.precoPromocional ?? estoque.produto.preco;
        totalCentavos += Math.round(Number(precoUnitario) * 100) * quantidade;

        await ItemPedido.create({ pedidoId: pedido.id, estoqueId, quantidade, precoUnitario }, { transaction });
      }

      await pedido.update({ total: (totalCentavos / 100).toFixed(2) }, { transaction });
      return pedido.id;
    });

    return res.status(201).json(await Pedido.findByPk(pedidoId, comItens));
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
    await sequelize.transaction(async (transaction) => {
      const pedido = await Pedido.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
      if (!pedido) throw new ErroNegocio(404, 'Pedido não encontrado');
      if (pedido.status === 'cancelado') throw new ErroNegocio(409, 'Pedido cancelado não pode mudar de status');

      if (status === 'cancelado') {
        const itensDoPedido = await ItemPedido.findAll({ where: { pedidoId: pedido.id }, transaction });
        for (const item of itensDoPedido) {
          await Estoque.increment('quantidade', { by: item.quantidade, where: { id: item.estoqueId }, transaction });
        }
      }

      await pedido.update({ status }, { transaction });
    });

    return res.json(await Pedido.findByPk(req.params.id, comItens));
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listar, buscarPorId, criar, atualizarStatus };
