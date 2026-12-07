import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const ItemSalvo = sequelize.define('ItemSalvo', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  usuarioId: { type: DataTypes.INTEGER, allowNull: false },
  produtoId: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'itens_salvos',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

export default ItemSalvo;
