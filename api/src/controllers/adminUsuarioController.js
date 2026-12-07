import { Op } from 'sequelize';
import { sequelize } from '../config/database.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';
import { Perfil, Programa, Usuario, UsuarioPrograma } from '../models/index.js';

const ATRIBUTOS_PROGRAMA = [
  'id',
  'codigo',
  'nomePrograma',
  'urlPrograma',
  'metodo',
  'tipo',
  'modulo',
  'descricao',
];
const PERMISSOES_SESSAO_OBRIGATORIAS = [
  'backend:GET:/auth/me',
  'backend:GET:/auth/permissions',
  'backend:POST:/auth/logout',
];

const sessaoAdministrativa = (req) => (
  req.auth?.id === null
  && req.auth?.accountType === 'staff'
  && req.auth?.profileCode === 'admin'
);

const perfilClienteComProgramas = async (transaction) => Perfil.findOne({
  where: { codigo: 'customer', tipoPerfil: 'customer' },
  attributes: ['id'],
  include: [{
    model: Programa,
    as: 'programas',
    attributes: ATRIBUTOS_PROGRAMA,
    through: { attributes: [] },
  }],
  ...(transaction ? { transaction } : {}),
});

const listarUsuarios = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar permissões de usuários' });
  }

  try {
    const perfilCliente = await perfilClienteComProgramas();
    if (!perfilCliente) return res.status(503).json({ error: 'O perfil de cliente não está configurado' });

    const usuarios = await Usuario.findAll({
      attributes: ['id', 'nome', 'email', 'permissoesPersonalizadas'],
      include: [
        {
          model: Perfil,
          as: 'perfil',
          attributes: ['codigo', 'nomePerfil', 'tipoPerfil'],
          where: { tipoPerfil: 'customer' },
          required: true,
          include: [{
            model: Programa,
            as: 'programas',
            attributes: ATRIBUTOS_PROGRAMA,
            through: { attributes: [] },
          }],
        },
        {
          model: Programa,
          as: 'programas',
          attributes: ATRIBUTOS_PROGRAMA,
          through: { attributes: [] },
        },
      ],
      order: [['nome', 'ASC'], ['id', 'ASC']],
    });

    return res.json({
      availablePrograms: perfilCliente.programas,
      requiredProgramCodes: PERMISSOES_SESSAO_OBRIGATORIAS,
      users: usuarios.map((usuario) => ({
        id: usuario.id,
        nome: usuario.nome,
        email: usuario.email,
        profileCode: usuario.perfil.codigo,
        profileName: usuario.perfil.nomePerfil,
        programs: usuario.permissoesPersonalizadas
          ? usuario.programas
          : usuario.perfil.programas,
      })),
    });
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizarPermissoes = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar permissões de usuários' });
  }

  const usuarioId = Number(req.params.id);
  const requestedCodes = req.body?.programCodes;
  if (!Number.isInteger(usuarioId) || usuarioId < 1) {
    return res.status(400).json({ error: 'Identificador de usuário inválido' });
  }
  if (!Array.isArray(requestedCodes)
    || requestedCodes.some((codigo) => typeof codigo !== 'string' || codigo.length === 0)
    || new Set(requestedCodes).size !== requestedCodes.length) {
    return res.status(400).json({ error: 'programCodes deve ser uma lista sem valores duplicados' });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const perfilCliente = await perfilClienteComProgramas(transaction);
      if (!perfilCliente) throw new ErroNegocio(503, 'O perfil de cliente não está configurado');

      const availableCodes = new Set(perfilCliente.programas.map((program) => program.codigo));
      if (PERMISSOES_SESSAO_OBRIGATORIAS.some((codigo) => !availableCodes.has(codigo))) {
        throw new ErroNegocio(503, 'As permissões necessárias para manter a sessão do cliente não estão configuradas');
      }
      if (requestedCodes.some((codigo) => !availableCodes.has(codigo))) {
        throw new ErroNegocio(400, 'Só é possível atribuir permissões disponíveis para o perfil de cliente');
      }

      const usuario = await Usuario.findByPk(usuarioId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!usuario) throw new ErroNegocio(404, 'Usuário cliente não encontrado');

      const perfilUsuario = await Perfil.findByPk(usuario.perfilId, {
        attributes: ['tipoPerfil'],
        transaction,
      });
      if (perfilUsuario?.tipoPerfil !== 'customer') {
        throw new ErroNegocio(404, 'Usuário cliente não encontrado');
      }

      const programCodes = [...new Set([...requestedCodes, ...PERMISSOES_SESSAO_OBRIGATORIAS])];
      const programas = await Programa.findAll({
        where: { codigo: { [Op.in]: programCodes } },
        attributes: ['id', 'codigo'],
        transaction,
      });
      if (programas.length !== programCodes.length) {
        throw new ErroNegocio(503, 'Não foi possível carregar o catálogo de permissões');
      }

      await UsuarioPrograma.destroy({ where: { usuarioId }, transaction });
      await UsuarioPrograma.bulkCreate(programas.map((programa) => ({
        usuarioId,
        programaId: programa.id,
      })), { transaction });
      await usuario.update({ permissoesPersonalizadas: true }, { transaction });

      return { userId: usuarioId, programCodes };
    });
    return res.json(result);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listarUsuarios, atualizarPermissoes };
