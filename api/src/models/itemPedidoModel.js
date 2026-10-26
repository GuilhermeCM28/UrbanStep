import { DataTypes } from 'sequelize';
import { sequelize } from '../config/database.js';

// O item aponta para o estoque (produto + tamanho), não direto para o produto
const ItemPedido = sequelize.define('ItemPedido', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  pedidoId: { type: DataTypes.INTEGER, allowNull: false },
  estoqueId: { type: DataTypes.INTEGER, allowNull: false },
  quantidade: { type: DataTypes.INTEGER, allowNull: false },
  precoUnitario: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
}, {
  tableName: 'itens_pedido',
});

export default ItemPedido;
