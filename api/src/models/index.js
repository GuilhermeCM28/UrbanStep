import Usuario from './usuarioModel.js';
import MedidaUsuario from './medidaUsuarioModel.js';
import Marca from './marcaModel.js';
import Categoria from './categoriaModel.js';
import Produto from './produtoModel.js';
import Estoque from './estoqueModel.js';
import Pedido from './pedidoModel.js';
import ItemPedido from './itemPedidoModel.js';
import Drop from './dropModel.js';
import Reserva from './reservaModel.js';
import Troca from './trocaModel.js';
import Alerta from './alertaModel.js';
import ItemSalvo from './itemSalvoModel.js';
import Perfil from './perfilModel.js';
import Programa from './programaModel.js';
import ProgramaPerfil from './programaPerfilModel.js';
import UsuarioPrograma from './usuarioProgramaModel.js';
import ProgramaPerfilCatalogo from './programaPerfilCatalogoModel.js';

Usuario.belongsTo(Perfil, { foreignKey: 'perfilId', as: 'perfil' });
Perfil.hasMany(Usuario, { foreignKey: 'perfilId', as: 'usuarios' });
Perfil.belongsToMany(Programa, { through: ProgramaPerfil, foreignKey: 'perfilId', otherKey: 'programaId', as: 'programas' });
Programa.belongsToMany(Perfil, { through: ProgramaPerfil, foreignKey: 'programaId', otherKey: 'perfilId', as: 'perfis' });
Perfil.hasMany(ProgramaPerfil, { foreignKey: 'perfilId', as: 'permissoes' });
ProgramaPerfil.belongsTo(Perfil, { foreignKey: 'perfilId', as: 'perfil' });
Programa.hasMany(ProgramaPerfil, { foreignKey: 'programaId', as: 'perfisPrograma' });
ProgramaPerfil.belongsTo(Programa, { foreignKey: 'programaId', as: 'programa' });
Usuario.belongsToMany(Programa, { through: UsuarioPrograma, foreignKey: 'usuarioId', otherKey: 'programaId', as: 'programas' });
Programa.belongsToMany(Usuario, { through: UsuarioPrograma, foreignKey: 'programaId', otherKey: 'usuarioId', as: 'usuarios' });

Usuario.hasOne(MedidaUsuario, { foreignKey: 'usuarioId', as: 'medida' });
MedidaUsuario.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

Marca.hasMany(Produto, { foreignKey: 'marcaId', as: 'produtos' });
Produto.belongsTo(Marca, { foreignKey: 'marcaId', as: 'marca' });

Categoria.hasMany(Produto, { foreignKey: 'categoriaId', as: 'produtos' });
Produto.belongsTo(Categoria, { foreignKey: 'categoriaId', as: 'categoria' });

Produto.hasMany(Estoque, { foreignKey: 'produtoId', as: 'estoque' });
Estoque.belongsTo(Produto, { foreignKey: 'produtoId', as: 'produto' });

Usuario.hasMany(Pedido, { foreignKey: 'usuarioId', as: 'pedidos' });
Pedido.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

Pedido.hasMany(ItemPedido, { foreignKey: 'pedidoId', as: 'itens' });
ItemPedido.belongsTo(Pedido, { foreignKey: 'pedidoId', as: 'pedido' });

Estoque.hasMany(ItemPedido, { foreignKey: 'estoqueId', as: 'itensPedido' });
ItemPedido.belongsTo(Estoque, { foreignKey: 'estoqueId', as: 'estoque' });

Produto.hasMany(Drop, { foreignKey: 'produtoId', as: 'drops' });
Drop.belongsTo(Produto, { foreignKey: 'produtoId', as: 'produto' });

Drop.hasMany(Reserva, { foreignKey: 'dropId', as: 'reservas' });
Reserva.belongsTo(Drop, { foreignKey: 'dropId', as: 'drop' });

Usuario.hasMany(Reserva, { foreignKey: 'usuarioId', as: 'reservas' });
Reserva.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

ItemPedido.hasMany(Troca, { foreignKey: 'itemPedidoId', as: 'trocas' });
Troca.belongsTo(ItemPedido, { foreignKey: 'itemPedidoId', as: 'item' });

Usuario.hasMany(Alerta, { foreignKey: 'usuarioId', as: 'alertas' });
Alerta.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

Produto.hasMany(Alerta, { foreignKey: 'produtoId', as: 'alertas' });
Alerta.belongsTo(Produto, { foreignKey: 'produtoId', as: 'produto' });

Usuario.hasMany(ItemSalvo, { foreignKey: 'usuarioId', as: 'itensSalvos' });
ItemSalvo.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

Produto.hasMany(ItemSalvo, { foreignKey: 'produtoId', as: 'salvoPor' });
ItemSalvo.belongsTo(Produto, { foreignKey: 'produtoId', as: 'produto' });

export {
  Usuario, MedidaUsuario, Marca, Categoria, Produto, Estoque,
  Pedido, ItemPedido, Drop, Reserva, Troca, Alerta, ItemSalvo,
  Perfil, Programa, ProgramaPerfil,
  UsuarioPrograma, ProgramaPerfilCatalogo,
};
