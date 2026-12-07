import { ItemSalvo, Produto } from '../models/index.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const listar = async (req, res) => {
  try {
    const itens = await ItemSalvo.findAll({
      where: { usuarioId: req.auth.id },
      include: [{ model: Produto, as: 'produto', attributes: ['id', 'nome', 'preco', 'precoPromocional'] }],
      order: [['criadoEm', 'DESC']],
    });
    return res.json(itens);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const salvar = async (req, res) => {
  const produtoId = Number(req.body?.produtoId);
  if (!Number.isInteger(produtoId) || produtoId < 1) {
    return res.status(400).json({ error: 'produtoId deve ser um inteiro positivo' });
  }

  try {
    const produto = await Produto.findByPk(produtoId);
    if (!produto || !produto.ativo) throw new ErroNegocio(404, 'Produto não encontrado');

    const [item, criado] = await ItemSalvo.findOrCreate({
      where: { usuarioId: req.auth.id, produtoId },
      defaults: { usuarioId: req.auth.id, produtoId },
    });
    return res.status(criado ? 201 : 200).json(item);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const remover = async (req, res) => {
  const produtoId = Number(req.params.produtoId);
  if (!Number.isInteger(produtoId) || produtoId < 1) {
    return res.status(400).json({ error: 'produtoId deve ser um inteiro positivo' });
  }

  try {
    const item = await ItemSalvo.findOne({ where: { usuarioId: req.auth.id, produtoId } });
    if (!item) throw new ErroNegocio(404, 'Item salvo não encontrado');
    await item.destroy();
    return res.status(204).send();
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listar, salvar, remover };
