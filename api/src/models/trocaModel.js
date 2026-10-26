import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Troca = sequelize.define('Troca', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  itemPedidoId: { type: DataTypes.INTEGER, allowNull: false },
  motivo: { type: DataTypes.STRING(20), allowNull: false },
  novoTamanho: { type: DataTypes.SMALLINT },
  gratuita: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  valorFrete: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
  status: { type: DataTypes.STRING(15), allowNull: false, defaultValue: 'solicitada' },
}, {
  tableName: 'trocas',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

export default Troca;
