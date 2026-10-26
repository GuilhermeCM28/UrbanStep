import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Reserva = sequelize.define('Reserva', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  dropId: { type: DataTypes.INTEGER, allowNull: false },
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  tamanho: { type: DataTypes.SMALLINT, allowNull: false },
  status: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'ativa' },
}, {
  tableName: 'reservas',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

export default Reserva;
