import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Drop = sequelize.define('Drop', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  produtoId: { type: DataTypes.INTEGER, allowNull: false },
  inicioReservas: { type: DataTypes.DATE, allowNull: false },
  dataLancamento: { type: DataTypes.DATE, allowNull: false },
  quantidadeTotal: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'drops',
});

export default Drop;
