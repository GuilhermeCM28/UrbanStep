import { sequelize } from '../config/database.js';
import { listarCatalogoDeProgramas, PROGRAM_ATTRIBUTES } from '../auth/programCatalogService.js';
import { Perfil, Programa, ProgramaPerfil, Usuario } from '../models/index.js';
import { ErroNegocio, tratarErro } from '../utils/tratarErro.js';

const PERMISSOES_SESSAO_OBRIGATORIAS = [
  'backend:GET:/auth/me',
  'backend:GET:/auth/permissions',
  'backend:POST:/auth/logout',
];

const PERMISSOES_ADMIN_OBRIGATORIAS = [
  ...PERMISSOES_SESSAO_OBRIGATORIAS,
  'backend:GET:/admin/users',
  'backend:PUT:/admin/users/{id}/permissions',
  'backend:GET:/admin/profiles',
  'backend:GET:/admin/profiles/{code}',
  'backend:PUT:/admin/profiles/{code}/permissions',
  'frontend:admin.panel',
  'frontend:admin.users',
  'frontend:admin.profiles',
];

const sessaoAdministrativa = (req) => (
  req.auth?.id === null
  && req.auth?.accountType === 'staff'
  && req.auth?.profileCode === 'admin'
);

const permissoesObrigatorias = (perfil) => (
  perfil.codigo === 'admin' ? PERMISSOES_ADMIN_OBRIGATORIAS : PERMISSOES_SESSAO_OBRIGATORIAS
);

const listarPerfis = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar perfis' });
  }

  try {
    const perfis = await Perfil.findAll({
      attributes: ['codigo', 'nomePerfil', 'tipoPerfil', 'descricao'],
      include: [{
        model: Usuario,
        as: 'usuarios',
        attributes: ['id'],
        required: false,
      }],
      order: [['tipoPerfil', 'ASC'], ['nomePerfil', 'ASC']],
    });

    return res.json({
      profiles: perfis.map((perfil) => ({
        code: perfil.codigo,
        name: perfil.nomePerfil,
        type: perfil.tipoPerfil,
        description: perfil.descricao,
        userCount: perfil.usuarios.length,
      })),
    });
  } catch (error) {
    return tratarErro(res, error);
  }
};

const detalharPerfil = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar perfis' });
  }

  try {
    const perfil = await Perfil.findOne({
      where: { codigo: req.params.code },
      attributes: ['codigo', 'nomePerfil', 'tipoPerfil', 'descricao'],
      include: [{
        model: Programa,
        as: 'programas',
        attributes: PROGRAM_ATTRIBUTES,
        through: { attributes: [] },
      }],
    });
    if (!perfil) return res.status(404).json({ error: 'Perfil não encontrado' });

    const availablePrograms = await listarCatalogoDeProgramas(perfil.tipoPerfil);
    return res.json({
      profile: {
        code: perfil.codigo,
        name: perfil.nomePerfil,
        type: perfil.tipoPerfil,
        description: perfil.descricao,
      },
      availablePrograms,
      programs: perfil.programas,
      requiredProgramCodes: permissoesObrigatorias(perfil),
    });
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizarPermissoes = async (req, res) => {
  if (!sessaoAdministrativa(req)) {
    return res.status(403).json({ error: 'Somente o administrador principal pode gerenciar perfis' });
  }

  const requestedCodes = req.body?.programCodes;
  if (!Array.isArray(requestedCodes)
    || requestedCodes.some((codigo) => typeof codigo !== 'string' || codigo.length === 0)
    || new Set(requestedCodes).size !== requestedCodes.length) {
    return res.status(400).json({ error: 'programCodes deve ser uma lista sem valores duplicados' });
  }

  try {
    const result = await sequelize.transaction(async (transaction) => {
      const perfil = await Perfil.findOne({
        where: { codigo: req.params.code },
        attributes: ['id', 'codigo', 'tipoPerfil'],
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!perfil) throw new ErroNegocio(404, 'Perfil não encontrado');

      const catalog = await listarCatalogoDeProgramas(perfil.tipoPerfil, transaction);
      if (!catalog.length) throw new ErroNegocio(503, 'O catálogo de permissões do perfil não está configurado');
      const catalogCodes = new Set(catalog.map((program) => program.codigo));
      if (requestedCodes.some((codigo) => !catalogCodes.has(codigo))) {
        throw new ErroNegocio(400, 'Só é possível atribuir permissões disponíveis para o tipo deste perfil');
      }

      const requiredCodes = permissoesObrigatorias(perfil);
      if (requiredCodes.some((codigo) => !catalogCodes.has(codigo))) {
        throw new ErroNegocio(503, 'As permissões obrigatórias do perfil não estão configuradas no catálogo');
      }
      const programCodes = [...new Set([...requestedCodes, ...requiredCodes])];
      const programas = catalog.filter((programa) => programCodes.includes(programa.codigo));
      if (programas.length !== programCodes.length) {
        throw new ErroNegocio(503, 'Não foi possível carregar o catálogo de permissões');
      }

      await ProgramaPerfil.destroy({ where: { perfilId: perfil.id }, transaction });
      await ProgramaPerfil.bulkCreate(programas.map((programa) => ({
        perfilId: perfil.id,
        programaId: programa.id,
      })), { transaction });

      return { profileCode: perfil.codigo, programCodes };
    });
    return res.json(result);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { listarPerfis, detalharPerfil, atualizarPermissoes };
