import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

const Produto = sequelize.define('Produto', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  nome: { type: DataTypes.STRING(120), allowNull: false },
  descricao: { type: DataTypes.TEXT },
  imagemUrl: { type: DataTypes.TEXT },
  marcaId: { type: DataTypes.INTEGER, allowNull: false },
  categoriaId: { type: DataTypes.INTEGER, allowNull: false },
  genero: { type: DataTypes.STRING(10), allowNull: false },
  cor: { type: DataTypes.STRING(40) },
  material: { type: DataTypes.STRING(40) },
  preco: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  precoPromocional: { type: DataTypes.DECIMAL(10, 2) },
  ativo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
}, {
  tableName: 'produtos',
  timestamps: true,
  createdAt: 'criadoEm',
  updatedAt: false,
});

export default Produto;
