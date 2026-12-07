import { Op, col, fn, where } from 'sequelize';
import { sequelize } from '../config/database.js';
import { Categoria, Estoque, Marca, Produto } from '../models/index.js';
import { criarCrudController, faltando, pegarCampos } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const comMarcaECategoria = [
  { model: Marca, as: 'marca', attributes: ['id', 'nome'] },
  { model: Categoria, as: 'categoria', attributes: ['id', 'nome'] },
];

const camposProduto = [
  'nome', 'descricao', 'marcaId', 'categoriaId', 'genero', 'cor', 'material',
  'preco', 'precoPromocional', 'imagemUrl', 'ativo',
];
const obrigatorios = ['nome', 'marcaId', 'categoriaId', 'genero', 'preco'];

const crud = criarCrudController(Produto, {
  campos: camposProduto,
  obrigatorios,
  consulta: { include: [...comMarcaECategoria, { model: Estoque, as: 'estoque', attributes: ['id', 'tamanho', 'quantidade'] }] },
  naoEncontrado: 'Produto não encontrado',
});

const criar = async (req, res) => {
  const body = req.body ?? {};
  const ausentes = faltando(body, obrigatorios);
  if (ausentes.length) return res.status(400).json({ error: `Campos obrigatórios: ${ausentes.join(', ')}` });
  if (body.estoque !== undefined && !Array.isArray(body.estoque)) {
    return res.status(400).json({ error: 'estoque deve ser uma lista de tamanhos e quantidades' });
  }
  if (Array.isArray(body.estoque)) {
    const tamanhos = new Set();
    const estoqueInvalido = body.estoque.some((item) => {
      const tamanho = Number(item?.tamanho);
      const quantidade = Number(item?.quantidade);
      if (!Number.isInteger(tamanho) || tamanho < 30 || tamanho > 50
        || !Number.isInteger(quantidade) || quantidade < 0 || tamanhos.has(tamanho)) {
        return true;
      }
      tamanhos.add(tamanho);
      return false;
    });
    if (estoqueInvalido || !body.estoque.some((item) => Number(item?.quantidade) > 0)) {
      return res.status(400).json({ error: 'Informe tamanhos únicos entre 30 e 50 e ao menos uma quantidade disponível' });
    }
  }

  try {
    const produto = await sequelize.transaction(async (transaction) => {
      const criado = await Produto.create(pegarCampos(body, camposProduto), { transaction });
      if (!Array.isArray(body.estoque)) return criado;

      const itensEstoque = await Promise.all(body.estoque.map((item) => Estoque.create({
        produtoId: criado.id,
        tamanho: Number(item.tamanho),
        quantidade: Number(item.quantidade),
      }, { transaction })));
      return { ...criado.toJSON(), estoque: itensEstoque.map((item) => item.toJSON()) };
    });
    return res.status(201).json(produto);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const listar = async (req, res) => {
  try {
    const { marcaId, categoriaId, genero, precoMin, precoMax, tamanho, busca } = req.query;

    const filtro = { ativo: true };
    if (marcaId) filtro.marcaId = marcaId;
    if (categoriaId) filtro.categoriaId = categoriaId;
    if (genero) filtro.genero = genero;
    if (busca) filtro.nome = { [Op.iLike]: `%${busca}%` };

    const precoFinal = fn('COALESCE', col('preco_promocional'), col('preco'));
    const faixa = [];
    if (precoMin) faixa.push(where(precoFinal, Op.gte, precoMin));
    if (precoMax) faixa.push(where(precoFinal, Op.lte, precoMax));
    if (faixa.length) filtro[Op.and] = faixa;

    const include = [...comMarcaECategoria];
    if (tamanho) {
      include.push({
        model: Estoque,
        as: 'estoque',
        required: true,
        attributes: ['id', 'tamanho', 'quantidade'],
        where: { tamanho, quantidade: { [Op.gt]: 0 } },
      });
    }

    const produtos = await Produto.findAll({ where: filtro, include, order: [['id', 'ASC']] });
    return res.json(produtos);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, criar, listar };
