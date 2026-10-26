import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Drop, Reserva } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const STATUS = ['ativa', 'confirmada', 'cancelada'];

const crud = criarCrudController(Reserva, {
  campos: ['tamanho'],
  filtros: ['dropId', 'usuarioId', 'status'],
  naoEncontrado: 'Reserva não encontrada',
});

const criar = async (req, res) => {
  const { dropId, usuarioId, tamanho } = req.body ?? {};
  if (!dropId || !usuarioId || !tamanho) {
    return res.status(400).json({ error: 'dropId, usuarioId e tamanho são obrigatórios' });
  }

  try {
    const reserva = await sequelize.transaction(async (transaction) => {
      // Trava o drop para que reservas simultâneas não passem do limite
      const drop = await Drop.findByPk(dropId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!drop) throw new ErroNegocio(404, 'Drop não encontrado');

      const agora = new Date();
      if (agora < drop.inicioReservas || agora >= drop.dataLancamento) {
        throw new ErroNegocio(409, 'Fora do período de reservas deste drop');
      }

      const ocupadas = await Reserva.count({ where: { dropId, status: { [Op.ne]: 'cancelada' } }, transaction });
      if (ocupadas >= drop.quantidadeTotal) throw new ErroNegocio(409, 'Reservas esgotadas para este drop');

      // A tabela aceita uma reserva por usuário em cada drop: quem cancelou reaproveita a linha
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

const atualizarStatus = async (req, res) => {
  const { status } = req.body ?? {};
  if (!STATUS.includes(status)) {
    return res.status(400).json({ error: `status deve ser um de: ${STATUS.join(', ')}` });
  }

  try {
    const reserva = await Reserva.findByPk(req.params.id);
    if (!reserva) return res.status(404).json({ error: 'Reserva não encontrada' });

    await reserva.update({ status });
    return res.json(reserva);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, criar, atualizarStatus };
