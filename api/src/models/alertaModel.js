import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Alerta = sequelize.define('Alerta', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  produtoId: { type: DataTypes.INTEGER, allowNull: false },
  tamanho: { type: DataTypes.SMALLINT }, // null = qualquer tamanho
  tipo: { type: DataTypes.STRING(10), allowNull: false },
  ativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'alertas',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

export default Alerta;
