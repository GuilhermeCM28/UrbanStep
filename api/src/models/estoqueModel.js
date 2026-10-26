import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Estoque = sequelize.define('Estoque', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  produtoId: { type: DataTypes.INTEGER, allowNull: false },
  tamanho: { type: DataTypes.SMALLINT, allowNull: false },
  quantidade: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
}, {
  tableName: 'estoque',
});

export default Estoque;
