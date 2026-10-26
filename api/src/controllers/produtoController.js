import { Op, col, fn, where } from 'sequelize';
import { Categoria, Estoque, Marca, Produto } from '../models/index.js';
import { criarCrudController } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const comMarcaECategoria = [
  { model: Marca, as: 'marca', attributes: ['id', 'nome'] },
  { model: Categoria, as: 'categoria', attributes: ['id', 'nome'] },
];

const crud = criarCrudController(Produto, {
  campos: ['nome', 'descricao', 'marcaId', 'categoriaId', 'genero', 'cor', 'material', 'preco', 'precoPromocional', 'ativo'],
  obrigatorios: ['nome', 'marcaId', 'categoriaId', 'genero', 'preco'],
  consulta: { include: [...comMarcaECategoria, { model: Estoque, as: 'estoque', attributes: ['id', 'tamanho', 'quantidade'] }] },
  naoEncontrado: 'Produto não encontrado',
});

// Filtros avançados: ?marcaId=&categoriaId=&genero=&precoMin=&precoMax=&tamanho=&busca=
const listar = async (req, res) => {
  try {
    const { marcaId, categoriaId, genero, precoMin, precoMax, tamanho, busca } = req.query;

    const filtro = { ativo: true };
    if (marcaId) filtro.marcaId = marcaId;
    if (categoriaId) filtro.categoriaId = categoriaId;
    if (genero) filtro.genero = genero;
    if (busca) filtro.nome = { [Op.iLike]: `%${busca}%` };

    // A faixa de preço considera o preço promocional quando houver
    const precoFinal = fn('COALESCE', col('preco_promocional'), col('preco'));
    const faixa = [];
    if (precoMin) faixa.push(where(precoFinal, Op.gte, precoMin));
    if (precoMax) faixa.push(where(precoFinal, Op.lte, precoMax));
    if (faixa.length) filtro[Op.and] = faixa;

    const include = [...comMarcaECategoria];
    // Com tamanho, só entram produtos que têm aquele tamanho disponível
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

export default { ...crud, listar };
