import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const MedidaUsuario = sequelize.define('MedidaUsuario', {
  usuarioId: { type: DataTypes.INTEGER, primaryKey: true },
  tamanho: { type: DataTypes.SMALLINT, allowNull: false },
  comprimentoPeCm: { type: DataTypes.DECIMAL(4, 1) },
  larguraPe: { type: DataTypes.STRING(10) },
}, {
  tableName: 'medidas_usuario',
  timestamps: true,
  createdAt: false,
  updatedAt: 'atualizadoEm',
});

export default MedidaUsuario;
