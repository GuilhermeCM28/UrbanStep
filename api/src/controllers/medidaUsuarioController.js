import { Op } from 'sequelize';
import { Estoque, MedidaUsuario, Produto } from '../models/index.js';
import { pegarCampos } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const buscar = async (req, res) => {
  try {
    const medida = await MedidaUsuario.findByPk(req.params.usuarioId);
    if (!medida) return res.status(404).json({ error: 'Usuário não tem medidas cadastradas' });
    return res.json(medida);
  } catch (error) {
    return tratarErro(res, error);
  }
};

// PUT cria ou substitui: cada usuário tem uma única linha de medidas
const salvar = async (req, res) => {
  if (!req.body?.tamanho) return res.status(400).json({ error: 'tamanho é obrigatório' });

  try {
    const [medida] = await MedidaUsuario.upsert({
      ...pegarCampos(req.body, ['tamanho', 'comprimentoPeCm', 'larguraPe']),
      usuarioId: req.params.usuarioId,
    });
    return res.json(medida);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const remover = async (req, res) => {
  try {
    const removidos = await MedidaUsuario.destroy({ where: { usuarioId: req.params.usuarioId } });
    if (!removidos) return res.status(404).json({ error: 'Usuário não tem medidas cadastradas' });
    return res.status(204).send();
  } catch (error) {
    return tratarErro(res, error);
  }
};

// Produtos ativos com estoque no tamanho cadastrado do usuário
const produtosNoTamanho = async (req, res) => {
  try {
    const medida = await MedidaUsuario.findByPk(req.params.usuarioId);
    if (!medida) return res.status(404).json({ error: 'Usuário não tem medidas cadastradas' });

    const produtos = await Produto.findAll({
      where: { ativo: true },
      include: [{
        model: Estoque,
        as: 'estoque',
        required: true,
        attributes: ['id', 'tamanho', 'quantidade'],
        where: { tamanho: medida.tamanho, quantidade: { [Op.gt]: 0 } },
      }],
      order: [['id', 'ASC']],
    });
    return res.json(produtos);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { buscar, salvar, remover, produtosNoTamanho };
