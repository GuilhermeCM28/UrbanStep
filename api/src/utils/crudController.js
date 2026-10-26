import { tratarErro } from './tratarErro.js';

// Só repassa os campos permitidos que vieram preenchidos
export const pegarCampos = (origem, campos) => Object.fromEntries(
  campos.filter((campo) => origem?.[campo] !== undefined).map((campo) => [campo, origem[campo]])
);

export const faltando = (body, obrigatorios) => obrigatorios.filter(
  (campo) => body?.[campo] === undefined || body[campo] === null || body[campo] === ''
);

/**
 * Monta listar/buscarPorId/criar/atualizar/remover para um model.
 * - campos: o que o body pode gravar
 * - obrigatorios: exigidos no criar
 * - filtros: parâmetros de query aceitos no listar (igualdade simples)
 * - consulta: opções extras do find (include, attributes...)
 */
export const criarCrudController = (Model, {
  campos,
  obrigatorios = [],
  filtros = [],
  consulta = {},
  naoEncontrado = 'Registro não encontrado',
}) => {
  const ordem = [[Model.primaryKeyAttribute, 'ASC']];

  const listar = async (req, res) => {
    try {
      const registros = await Model.findAll({ ...consulta, where: pegarCampos(req.query, filtros), order: ordem });
      return res.json(registros);
    } catch (error) {
      return tratarErro(res, error);
    }
  };

  const buscarPorId = async (req, res) => {
    try {
      const registro = await Model.findByPk(req.params.id, consulta);
      if (!registro) return res.status(404).json({ error: naoEncontrado });
      return res.json(registro);
    } catch (error) {
      return tratarErro(res, error);
    }
  };

  const criar = async (req, res) => {
    const ausentes = faltando(req.body, obrigatorios);
    if (ausentes.length) return res.status(400).json({ error: `Campos obrigatórios: ${ausentes.join(', ')}` });

    try {
      const registro = await Model.create(pegarCampos(req.body, campos));
      return res.status(201).json(registro);
    } catch (error) {
      return tratarErro(res, error);
    }
  };

  const atualizar = async (req, res) => {
    try {
      const registro = await Model.findByPk(req.params.id);
      if (!registro) return res.status(404).json({ error: naoEncontrado });

      await registro.update(pegarCampos(req.body, campos));
      return res.json(registro);
    } catch (error) {
      return tratarErro(res, error);
    }
  };

  const remover = async (req, res) => {
    try {
      const removidos = await Model.destroy({ where: { [Model.primaryKeyAttribute]: req.params.id } });
      if (!removidos) return res.status(404).json({ error: naoEncontrado });
      return res.status(204).send();
    } catch (error) {
      return tratarErro(res, error);
    }
  };

  return { listar, buscarPorId, criar, atualizar, remover };
};
