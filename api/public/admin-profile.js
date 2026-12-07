const elements = {
  loading: document.querySelector('#profile-loading'),
  denied: document.querySelector('#profile-denied'),
  error: document.querySelector('#profile-error'),
  content: document.querySelector('#profile-content'),
  name: document.querySelector('#profile-name'),
  email: document.querySelector('#profile-email'),
  badge: document.querySelector('#profile-badge'),
  profileCode: document.querySelector('#profile-code'),
  accountType: document.querySelector('#account-type'),
  permissionCount: document.querySelector('#permission-count'),
  permissionsMessage: document.querySelector('#permissions-message'),
  groups: document.querySelector('#permission-groups'),
  logout: document.querySelector('#logout-button'),
};

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const error = new Error(data?.error ?? `Falha na solicitação (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function showDenied(message) {
  elements.loading.hidden = true;
  elements.content.hidden = true;
  elements.denied.hidden = false;
  elements.error.textContent = message;
}

function addPermissionGroup(title, permissions) {
  const section = document.createElement('section');
  section.className = 'permission-group';
  const heading = document.createElement('h3');
  heading.textContent = `${title} · ${permissions.length}`;
  const list = document.createElement('div');
  list.className = 'permission-list';

  for (const permission of permissions) {
    const row = document.createElement('article');
    row.className = 'permission-item';
    const description = document.createElement('div');
    const name = document.createElement('strong');
    name.textContent = permission.nomePrograma;
    const details = document.createElement('small');
    details.textContent = permission.descricao || permission.codigo;
    description.append(name, details);

    const route = document.createElement('span');
    route.className = 'permission-route';
    route.textContent = permission.tipo === 'backend'
      ? `${permission.metodo} ${permission.urlPrograma}`
      : permission.urlPrograma;
    row.append(description, route);
    list.append(row);
  }

  section.append(heading, list);
  elements.groups.append(section);
}

function renderPermissions(programs) {
  const groups = new Map();
  for (const program of programs) {
    const typeLabel = program.tipo === 'backend' ? 'API' : 'Interface';
    const groupName = `${typeLabel} · ${program.modulo || 'Outros'}`;
    if (!groups.has(groupName)) groups.set(groupName, []);
    groups.get(groupName).push(program);
  }

  elements.permissionCount.textContent = `${programs.length} permissões`;
  elements.groups.replaceChildren();
  for (const [title, permissions] of groups) {
    permissions.sort((left, right) => left.nomePrograma.localeCompare(right.nomePrograma, 'pt-BR'));
    addPermissionGroup(title, permissions);
  }
  elements.permissionsMessage.textContent = programs.length
    ? 'Permissões efetivas carregadas do perfil no banco de dados.'
    : 'Nenhuma permissão está associada a este perfil.';
}

async function initialize() {
  try {
    const user = await request('/auth/me');
    const programs = await request('/auth/permissions');
    const permissions = new Set(programs.map((program) => program.codigo));
    if (user.accountType !== 'staff' || !permissions.has('frontend:admin.panel')) {
      showDenied('A sessão atual não tem acesso ao perfil administrativo.');
      return;
    }

    elements.name.textContent = user.nome;
    elements.email.textContent = user.email;
    elements.profileCode.textContent = user.profileCode ?? user.role;
    elements.accountType.textContent = user.accountType === 'staff' ? 'Equipe (staff)' : user.accountType;
    elements.badge.textContent = user.profileCode === 'admin' ? 'Administrador' : 'Equipe';
    renderPermissions(programs);
    elements.loading.hidden = true;
    elements.content.hidden = false;
  } catch (error) {
    showDenied(error.status === 401
      ? 'Entre pelo painel administrativo para consultar o perfil.'
      : error.message);
  }
}

elements.logout.addEventListener('click', async () => {
  elements.logout.disabled = true;
  try {
    await request('/auth/logout', { method: 'POST' });
    window.location.assign('/admin.html');
  } catch (error) {
    elements.permissionsMessage.textContent = error.message;
    elements.logout.disabled = false;
  }
});

initialize();
