// Administração centralizada. Uma única página reúne todas as seções; cada uma só
// aparece se o perfil logado tiver a permissão correspondente.
import {
  PERMISSIONS,
  canOpenAdmin,
  loadSession,
  logout,
  redirectToLogin,
} from '../core/auth.js';
import { createElement } from '../core/dom.js';
import { mountUsers } from './users.js';
import { mountProfiles } from './profiles.js';
import { mountOperations } from './operations.js';

const DEFAULT_SECTION = 'inicio';

export const SECTIONS = [
  {
    id: 'inicio',
    title: 'Visão geral',
    permission: PERMISSIONS.adminPanel,
  },
  {
    id: 'usuarios',
    title: 'Usuários',
    description: 'Contas cadastradas e permissões individuais de clientes.',
    permission: PERMISSIONS.adminUsers,
    mount: mountUsers,
  },
  {
    id: 'perfis',
    title: 'Perfis',
    description: 'Limite de permissões de cada perfil de acesso.',
    permission: PERMISSIONS.adminProfiles,
    mount: mountProfiles,
  },
  {
    id: 'operacoes',
    title: 'Operações da API',
    description: 'Cadastros e consultas de catálogo, estoque, drops e pedidos.',
    permission: PERMISSIONS.adminPanel,
    mount: mountOperations,
  },
];

export const STORE_SHORTCUTS = [
  {
    title: 'Cadastrar tênis',
    description: 'Abre o formulário de produto na loja.',
    href: '/?acao=cadastrar-tenis',
    permission: PERMISSIONS.createProduct,
  },
  {
    title: 'Cadastrar drop',
    description: 'Abre o formulário de drop na página de lançamentos.',
    href: '/drops.html?acao=cadastrar-drop',
    permission: PERMISSIONS.createDrop,
  },
];

export const availableSections = (session) => SECTIONS.filter((section) => session.can(section.permission));

export function resolveSectionId(hash, sections) {
  const id = String(hash ?? '').replace(/^#/, '');
  return sections.some((section) => section.id === id) ? id : DEFAULT_SECTION;
}

const elements = {
  loading: document.querySelector('#admin-loading'),
  denied: document.querySelector('#admin-denied'),
  deniedMessage: document.querySelector('#admin-denied-message'),
  shell: document.querySelector('#admin-shell'),
  nav: document.querySelector('#admin-nav'),
  shortcuts: document.querySelector('#admin-shortcuts'),
  shortcutList: document.querySelector('#admin-shortcut-list'),
  user: document.querySelector('[data-admin-user]'),
  logout: document.querySelector('[data-admin-logout]'),
};

const mounted = new Map();
let sections = [];
let currentId = null;
let activeSession = null;

function showDenied(message) {
  elements.loading.hidden = true;
  elements.shell.hidden = true;
  elements.denied.hidden = false;
  elements.deniedMessage.textContent = message;
}

function hasUnsavedChanges() {
  return mounted.get(currentId)?.controller?.hasUnsavedChanges() ?? false;
}

async function showSection(id) {
  currentId = id;
  for (const element of document.querySelectorAll('[data-section]')) {
    element.hidden = element.dataset.section !== id;
  }
  for (const link of elements.nav.querySelectorAll('a')) {
    if (link.dataset.sectionLink === id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  const section = sections.find((item) => item.id === id);
  document.title = `${section.title} — Administração UrbanStep`;
  if (section.mount && !mounted.has(id)) {
    const element = document.querySelector(`[data-section="${id}"]`);
    const entry = { controller: null };
    mounted.set(id, entry);
    entry.controller = await section.mount(element, activeSession);
  }
}

function renderNav() {
  elements.nav.replaceChildren();
  for (const section of sections) {
    const link = createElement('a', 'admin-nav-link', section.title);
    link.href = `#${section.id}`;
    link.dataset.sectionLink = section.id;
    link.addEventListener('click', (event) => {
      if (section.id !== currentId && hasUnsavedChanges()
        && !window.confirm('Há alterações não salvas. Deseja sair desta seção?')) {
        event.preventDefault();
      }
    });
    elements.nav.append(link);
  }
}

function renderShortcuts(session) {
  const shortcuts = STORE_SHORTCUTS.filter((shortcut) => session.can(shortcut.permission));
  elements.shortcuts.hidden = shortcuts.length === 0;
  elements.shortcutList.replaceChildren(...shortcuts.map((shortcut) => {
    const link = createElement('a', 'admin-shortcut', shortcut.title);
    link.href = shortcut.href;
    return link;
  }));
  return shortcuts;
}

function renderOverview(session, shortcuts) {
  const { user } = session;
  document.querySelector('[data-overview-name]').textContent = user.nome;
  document.querySelector('[data-identity-name]').textContent = user.nome;
  document.querySelector('[data-identity-email]').textContent = user.email;
  document.querySelector('[data-identity-profile]').textContent = user.profileCode ?? user.role;
  document.querySelector('[data-identity-permissions]').textContent = String(session.permissions.size);
  document.querySelector('[data-identity-badge]').textContent = user.profileCode === 'admin' ? 'Administrador' : 'Equipe';

  const cards = [
    ...sections.filter((section) => section.description).map((section) => ({
      title: section.title,
      description: section.description,
      href: `#${section.id}`,
      kind: 'Seção',
    })),
    ...shortcuts.map((shortcut) => ({ ...shortcut, kind: 'Loja' })),
  ];
  const container = document.querySelector('[data-overview-cards]');
  container.replaceChildren(...cards.map((card) => {
    const link = createElement('a', 'overview-card');
    link.href = card.href;
    link.append(
      createElement('span', 'overview-kind', card.kind),
      createElement('strong', '', card.title),
      createElement('span', 'overview-description', card.description),
    );
    return link;
  }));
}

async function initialize() {
  let session;
  try {
    session = await loadSession();
  } catch (error) {
    showDenied(error.message);
    return;
  }

  if (!session.authenticated) {
    redirectToLogin();
    return;
  }

  elements.user.textContent = session.user.nome;
  elements.logout.hidden = false;
  elements.logout.addEventListener('click', async () => {
    if (hasUnsavedChanges() && !window.confirm('Há alterações não salvas. Deseja sair mesmo assim?')) return;
    elements.logout.disabled = true;
    try {
      await logout();
    } catch {
      elements.logout.disabled = false;
    }
  });

  if (!canOpenAdmin(session)) {
    showDenied('Seu perfil não tem acesso à administração. Volte à loja para continuar navegando.');
    return;
  }

  activeSession = session;
  sections = availableSections(session);
  renderNav();
  renderOverview(session, renderShortcuts(session));

  elements.loading.hidden = true;
  elements.shell.hidden = false;
  window.addEventListener('hashchange', () => showSection(resolveSectionId(window.location.hash, sections)));
  window.addEventListener('beforeunload', (event) => {
    if (hasUnsavedChanges()) event.preventDefault();
  });
  await showSection(resolveSectionId(window.location.hash, sections));
}

initialize();
