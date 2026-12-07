import bcrypt from 'bcryptjs';
import { sequelize } from '../config/database.js';
import { Perfil, Programa, ProgramaPerfil, Usuario, UsuarioPrograma } from '../models/index.js';
import { criarCrudController, faltando, pegarCampos } from '../utils/crudController.js';
import { tratarErro } from '../utils/tratarErro.js';

const CAMPOS = ['nome', 'email', 'telefone'];
const REQUIRED_CUSTOMER_PERMISSIONS = [
  'backend:GET:/auth/me',
  'backend:GET:/auth/permissions',
  'backend:POST:/auth/logout',
];

const crud = criarCrudController(Usuario, {
  campos: CAMPOS,
  filtros: ['email'],
  naoEncontrado: 'Usuário não encontrado',
});

const criar = async (req, res) => {
  const ausentes = faltando(req.body, ['nome', 'email', 'senha']);
  if (ausentes.length) return res.status(400).json({ error: `Campos obrigatórios: ${ausentes.join(', ')}` });
  if (typeof req.body.email === 'string'
    && req.body.email.trim().toLowerCase() === process.env.ADMIN_EMAIL?.trim().toLowerCase()) {
    return res.status(409).json({ error: 'E-mail reservado para a conta administrativa' });
  }

  try {
    const perfilCliente = await Perfil.findOne({
      where: { codigo: 'customer' },
      attributes: ['id'],
    });
    if (!perfilCliente) {
      return res.status(503).json({ error: 'O perfil de cliente não está configurado' });
    }

    const permissoesPadrao = await ProgramaPerfil.findAll({
      where: { perfilId: perfilCliente.id },
      attributes: ['programaId'],
      include: [{ model: Programa, as: 'programa', attributes: ['codigo'] }],
    });
    const codigosPadrao = new Set(permissoesPadrao.map((permissao) => permissao.programa?.codigo));
    if (REQUIRED_CUSTOMER_PERMISSIONS.some((codigo) => !codigosPadrao.has(codigo))) {
      return res.status(503).json({ error: 'As permissões padrão para contas de cliente não estão configuradas' });
    }

    const senhaHash = await bcrypt.hash(req.body.senha, 10);
    const usuario = await sequelize.transaction(async (transaction) => {
      const novaConta = await Usuario.create({
        ...pegarCampos(req.body, CAMPOS),
        senhaHash,
        perfilId: perfilCliente.id,
        permissoesPersonalizadas: true,
      }, { transaction });
      await UsuarioPrograma.bulkCreate(permissoesPadrao.map((permissao) => ({
        usuarioId: novaConta.id,
        programaId: permissao.programaId,
      })), { transaction });
      return novaConta;
    });
    return res.status(201).json(usuario);
  } catch (error) {
    return tratarErro(res, error);
  }
};

const atualizar = async (req, res) => {
  try {
    const usuario = await Usuario.findByPk(req.params.id);
    if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado' });

    const dados = pegarCampos(req.body, CAMPOS);
    if (req.body?.senha) dados.senhaHash = await bcrypt.hash(req.body.senha, 10);

    await usuario.update(dados);
    return res.json(usuario);
  } catch (error) {
    return tratarErro(res, error);
  }
};

export default { ...crud, criar, atualizar };
