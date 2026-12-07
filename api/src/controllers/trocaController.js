import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { ItemPedido, Pedido, Troca, Usuario } from '../models/index.js';
import { criarCrudController, pegarCampos } from '../utils/crudController.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const STATUS = ['solicitada', 'aprovada', 'recusada', 'concluida'];

const crud = criarCrudController(Troca, {
  campos: ['motivo', 'novoTamanho'],
  filtros: ['itemPedidoId', 'status'],
  naoEncontrado: 'Troca não encontrada',
});

const trocaDoUsuario = async (id, usuarioId) => {
  const troca = await Troca.findByPk(id);
  if (!troca) return null;

  const item = await ItemPedido.findByPk(troca.itemPedidoId);
  if (!item) return null;
  const pedido = await Pedido.findByPk(item.pedidoId);
  return Number(pedido?.usuarioId) === usuarioId ? troca : null;
};

const listar = async (req, res) => {
  try {
    const where = pegarCampos(req.query, ['itemPedidoId', 'status']);
    const options = { where, order: [['id', 'ASC']] };
    if (req.auth?.accountType === 'customer') {
      options.include = [{
        model: ItemPedido,
        as: 'item',
        required: true,
        attributes: [],
        include: [{
          model: Pedido,
          as: 'pedido',
          required: true,
          attributes: [],
          where: { usuarioId: req.auth.id },
        }],
      }];
    }

    return res.json(await Troca.findAll(options));
  } catch (error) {
    return tratarErro(res, error);
  }
};

const buscarPorId = async (req, res) => {
  try {
    const troca = req.auth?.accountType === 'customer'
      ? await trocaDoUsuario(req.params.id, req.auth.id)
      : await Troca.findByPk(req.params.id);
    if (!troca) return res.status(404).json({ error: 'Troca não encontrada' });
    return res.json(troca);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizar = async (req, res) => {
  try {
    const troca = req.auth?.accountType === 'customer'
      ? await trocaDoUsuario(req.params.id, req.auth.id)
      : await Troca.findByPk(req.params.id);
    if (!troca) return res.status(404).json({ error: 'Troca não encontrada' });

    await troca.update(pegarCampos(req.body, ['motivo', 'novoTamanho']));
    return res.json(troca);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const remover = async (req, res) => {
  try {
    const troca = req.auth?.accountType === 'customer'
      ? await trocaDoUsuario(req.params.id, req.auth.id)
      : await Troca.findByPk(req.params.id);
    if (!troca) return res.status(404).json({ error: 'Troca não encontrada' });

    await troca.destroy();
    return res.status(204).send();
  } catch (error) {
    return tratarErro(res, error);
  }
};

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
    const usuarioId = req.auth?.accountType === 'customer' ? req.auth.id : req.params.usuarioId;
    const trocas = await contarTrocasDoUsuario(usuarioId);
    return res.json({ disponivel: trocas === 0 });
  } catch (error) {
    return tratarErro(res, error);
  }
};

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
      if (req.auth?.accountType === 'customer' && Number(item.pedido.usuarioId) !== req.auth.id) {
        throw new ErroNegocio(404, 'Item de pedido não encontrado');
      }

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

export default { ...crud, listar, buscarPorId, criar, atualizar, remover, atualizarStatus, trocaGratisDisponivel };
