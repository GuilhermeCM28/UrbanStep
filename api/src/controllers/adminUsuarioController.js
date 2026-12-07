import { sequelize } from '../config/database.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';
import { Perfil, Programa, ProgramaPerfil, Usuario, UsuarioPrograma } from '../models/index.js';
import { listarCatalogoDeProgramas, PROGRAM_ATTRIBUTES } from '../auth/programCatalogService.js';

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

const listarUsuarios = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar permissões de usuários' });
  }

  try {
    const availablePrograms = await listarCatalogoDeProgramas('customer');
    if (!availablePrograms.length) {
      return res.status(503).json({ error: 'O catálogo de permissões de cliente não está configurado' });
    }

    const usuarios = await Usuario.findAll({
      attributes: ['id', 'nome', 'email', 'permissoesPersonalizadas'],
      include: [
        {
          model: Perfil,
          as: 'perfil',
          attributes: ['codigo', 'nomePerfil', 'tipoPerfil'],
          required: true,
          include: [{
            model: Programa,
            as: 'programas',
            attributes: PROGRAM_ATTRIBUTES,
            through: { attributes: [] },
          }],
        },
        {
          model: Programa,
          as: 'programas',
          attributes: PROGRAM_ATTRIBUTES,
          through: { attributes: [] },
        },
      ],
      order: [['nome', 'ASC'], ['id', 'ASC']],
    });

    return res.json({
      availablePrograms,
      requiredProgramCodes: PERMISSOES_SESSAO_OBRIGATORIAS,
      users: usuarios.map((usuario) => {
        const profileCodes = new Set(usuario.perfil.programas.map((program) => program.codigo));
        return {
          id: usuario.id,
          nome: usuario.nome,
          email: usuario.email,
          profileCode: usuario.perfil.codigo,
          profileName: usuario.perfil.nomePerfil,
          profileType: usuario.perfil.tipoPerfil,
          profileProgramCodes: [...profileCodes],
          programs: usuario.permissoesPersonalizadas
            ? usuario.programas.filter((program) => profileCodes.has(program.codigo))
            : usuario.perfil.programas,
        };
      }),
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
      const usuario = await Usuario.findByPk(usuarioId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!usuario) {
        throw new ErroNegocio(404, 'Usuário cliente não encontrado');
      }

      const perfil = await Perfil.findByPk(usuario.perfilId, {
        attributes: ['codigo', 'tipoPerfil'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (perfil?.tipoPerfil !== 'customer') {
        throw new ErroNegocio(404, 'Usuário cliente não encontrado');
      }

      const catalog = await listarCatalogoDeProgramas(perfil.tipoPerfil, transaction);
      const profileMemberships = await ProgramaPerfil.findAll({
        where: { perfilId: usuario.perfilId },
        attributes: ['programaId'],
        transaction,
      });
      const catalogCodes = new Set(catalog.map((program) => program.codigo));
      const profileProgramIds = new Set(profileMemberships.map((membership) => membership.programaId));
      const profileCodes = new Set(
        catalog.filter((program) => profileProgramIds.has(program.id)).map((program) => program.codigo),
      );
      const allowedCodes = new Set([...profileCodes].filter((codigo) => catalogCodes.has(codigo)));
      if (PERMISSOES_SESSAO_OBRIGATORIAS.some((codigo) => !allowedCodes.has(codigo))) {
        throw new ErroNegocio(503, 'As permissões necessárias para manter a sessão do cliente não estão configuradas');
      }
      if (requestedCodes.some((codigo) => !allowedCodes.has(codigo))) {
        throw new ErroNegocio(400, 'Só é possível atribuir permissões permitidas pelo perfil do usuário');
      }

      const programCodes = [...new Set([...requestedCodes, ...PERMISSOES_SESSAO_OBRIGATORIAS])];
      const programas = catalog.filter((programa) => programCodes.includes(programa.codigo));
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
