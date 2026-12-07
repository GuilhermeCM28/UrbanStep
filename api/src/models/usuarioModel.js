import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Usuario = sequelize.define('Usuario', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome: { type: DataTypes.STRING(100), allowNull: false },
  email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
  senhaHash: { type: DataTypes.STRING(255), allowNull: false },
  telefone: { type: DataTypes.STRING(20) },
  perfilId: { type: DataTypes.INTEGER, allowNull: false },
}, {
  tableName: 'usuarios',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

Usuario.prototype.toJSON = function () {
  const { senhaHash, perfilId, ...dados } = this.get();
  return dados;
};

export default Usuario;
