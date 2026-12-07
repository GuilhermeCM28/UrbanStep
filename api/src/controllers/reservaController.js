import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Drop, Produto, Reserva } from '../models/index.js';
import { criarCrudController, pegarCampos } from '../utils/crudController.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const STATUS = ['ativa', 'confirmada', 'cancelada'];

const crud = criarCrudController(Reserva, {
  campos: ['tamanho'],
  filtros: ['dropId', 'usuarioId', 'status'],
  naoEncontrado: 'Reserva não encontrada',
});

const listar = async (req, res) => {
  try {
    const where = pegarCampos(req.query, ['dropId', 'usuarioId', 'status']);
    if (req.auth?.accountType === 'customer') where.usuarioId = req.auth.id;
    const reservas = await Reserva.findAll({
      where,
      include: [{
        model: Drop,
        as: 'drop',
        include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome'] }],
      }],
      order: [['id', 'DESC']],
    });
    return res.json(reservas);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const buscarPorId = async (req, res) => {
  try {
    const reserva = await Reserva.findByPk(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva não encontrada' });
    if (req.auth?.accountType === 'customer' && Number(reserva.usuarioId) !== req.auth.id) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }
    return res.json(reserva);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const criar = async (req, res) => {
  const { dropId, tamanho } = req.body ?? {};
  const usuarioId = req.auth?.accountType === 'customer' ? req.auth.id : req.body?.usuarioId;
  if (!dropId || !usuarioId || !tamanho) {
    return res.status(400).json({ error: 'dropId, usuarioId e tamanho são obrigatórios' });
  }
  if (req.auth?.accountType === 'customer'
    && req.body?.usuarioId !== undefined
    && req.body?.usuarioId !== null
    && Number(req.body.usuarioId) !== req.auth.id) {
    return res.status(403).json({ error: 'Só é possível criar reservas para a própria conta' });
  }

  try {
    const reserva = await sequelize.transaction(async (transaction) => {
      const drop = await Drop.findByPk(dropId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!drop) throw new ErroNegocio(404, 'Drop não encontrado');

      const agora = new Date();
      if (agora < drop.inicioReservas || agora >= drop.dataLancamento) {
        throw new ErroNegocio(409, 'Fora do período de reservas deste drop');
      }

      const ocupadas = await Reserva.count({ where: { dropId, status: { [Op.ne]: 'cancelada' } }, transaction });
      if (ocupadas >= drop.quantidadeTotal) throw new ErroNegocio(409, 'Reservas esgotadas para este drop');

      const existente = await Reserva.findOne({ where: { dropId, usuarioId }, transaction });
      if (existente) {
        if (existente.status !== 'cancelada') throw new ErroNegocio(409, 'Usuário já tem reserva neste drop');
        return existente.update({ tamanho, status: 'ativa' }, { transaction });
      }

      return Reserva.create({ dropId, usuarioId, tamanho }, { transaction });
    });

    return res.status(201).json(reserva);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizar = async (req, res) => {
  try {
    const reserva = await Reserva.findByPk(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva não encontrada' });
    if (req.auth?.accountType === 'customer' && Number(reserva.usuarioId) !== req.auth.id) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    await reserva.update(pegarCampos(req.body, ['tamanho']));
    return res.json(reserva);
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
    const reserva = await Reserva.findByPk(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva não encontrada' });
    if (req.auth?.accountType === 'customer') {
      if (Number(reserva.usuarioId) !== req.auth.id) {
        return res.status(404).json({ error: 'Reserva não encontrada' });
      }
      // O cliente só pode sair de uma reserva ainda ativa e antes do lançamento do drop.
      if (reserva.status !== 'ativa') {
        return res.status(409).json({ error: 'Só é possível sair de reservas ativas' });
      }
      const drop = await Drop.findByPk(reserva.dropId);
      if (drop && new Date() >= drop.dataLancamento) {
        return res.status(409).json({ error: 'O drop já foi lançado; a reserva não pode mais ser cancelada' });
      }
    }

    await reserva.update({ status });
    return res.json(reserva);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const remover = async (req, res) => {
  try {
    const reserva = await Reserva.findByPk(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva não encontrada' });
    if (req.auth?.accountType === 'customer' && Number(reserva.usuarioId) !== req.auth.id) {
      return res.status(404).json({ error: 'Reserva não encontrada' });
    }

    await reserva.destroy();
    return res.status(204).send();
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, listar, buscarPorId, criar, atualizar, atualizarStatus, remover };
