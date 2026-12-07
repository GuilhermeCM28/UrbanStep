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
  userCount: document.querySelector('#user-count'),
  userSelect: document.querySelector('#user-select'),
  selectedUser: document.querySelector('#selected-user'),
  selectedUserName: document.querySelector('#selected-user-name'),
  selectedUserEmail: document.querySelector('#selected-user-email'),
  selectedUserProfile: document.querySelector('#selected-user-profile'),
  form: document.querySelector('#user-permissions-form'),
  permissionsMessage: document.querySelector('#permissions-message'),
  usersMessage: document.querySelector('#users-message'),
  groups: document.querySelector('#permission-groups'),
  save: document.querySelector('#save-permissions'),
  logout: document.querySelector('#logout-button'),
};

let users = [];
let availablePrograms = [];
let requiredPermissionCodes = new Set();
let activeUser = null;
let hasUnsavedChanges = false;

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

function renderProgramGroups(programs, selectedCodes) {
  const grouped = new Map();
  for (const program of programs) {
    const group = `${program.tipo === 'backend' ? 'API' : 'Interface'} · ${program.modulo || 'Outros'}`;
    if (!grouped.has(group)) grouped.set(group, []);
    grouped.get(group).push(program);
  }

  elements.groups.replaceChildren();
  let checkboxId = 0;
  for (const [title, groupPrograms] of grouped) {
    const section = document.createElement('section');
    section.className = 'permission-group';
    const heading = document.createElement('h3');
    heading.textContent = `${title} · ${groupPrograms.length}`;
    const list = document.createElement('div');
    list.className = 'permission-list';

    groupPrograms.sort((left, right) => left.nomePrograma.localeCompare(right.nomePrograma, 'pt-BR'));
    for (const program of groupPrograms) {
      const option = document.createElement('label');
      option.className = 'permission-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `permission-${++checkboxId}`;
      checkbox.value = program.codigo;
      checkbox.checked = selectedCodes.has(program.codigo)
        || requiredPermissionCodes.has(program.codigo);
      checkbox.disabled = requiredPermissionCodes.has(program.codigo);
      checkbox.addEventListener('change', () => {
        hasUnsavedChanges = true;
        elements.save.disabled = false;
        elements.permissionsMessage.textContent = 'Há alterações ainda não salvas.';
      });

      const copy = document.createElement('span');
      copy.className = 'permission-copy';
      const name = document.createElement('strong');
      name.textContent = program.nomePrograma;
      const details = document.createElement('small');
      details.textContent = program.descricao || program.codigo;
      const route = document.createElement('small');
      route.className = 'permission-route';
      route.textContent = program.tipo === 'backend'
        ? `${program.metodo} ${program.urlPrograma}`
        : program.urlPrograma;
      copy.append(name, details, route);
      option.append(checkbox, copy);
      list.append(option);
    }

    section.append(heading, list);
    elements.groups.append(section);
  }
}

function renderSelectedUser(user) {
  activeUser = user;
  elements.permissionsMessage.textContent = '';
  elements.selectedUser.hidden = false;
  elements.form.hidden = false;
  elements.selectedUserName.textContent = user.nome;
  elements.selectedUserEmail.textContent = user.email;
  elements.selectedUserProfile.textContent = `Perfil: ${user.profileName} (${user.profileCode})`;
  elements.save.disabled = true;
  hasUnsavedChanges = false;

  const selectedCodes = new Set(user.programs.map((program) => program.codigo));
  renderProgramGroups(availablePrograms, selectedCodes);
}

function renderUsers(data) {
  users = data.users;
  availablePrograms = data.availablePrograms;
  requiredPermissionCodes = new Set(data.requiredProgramCodes);
  elements.userCount.textContent = `${users.length} usuários`;
  elements.userSelect.replaceChildren();
  elements.usersMessage.textContent = '';

  if (!users.length) {
    elements.userSelect.disabled = true;
    elements.userSelect.append(new Option('Nenhum usuário cliente cadastrado', ''));
    elements.usersMessage.textContent = 'As contas de cliente aparecerão aqui após o cadastro.';
    return;
  }

  elements.userSelect.disabled = false;
  for (const user of users) {
    elements.userSelect.append(new Option(`${user.nome} · ${user.email}`, String(user.id)));
  }
  renderSelectedUser(users[0]);
}

async function initialize() {
  try {
    const user = await request('/auth/me');
    const programs = await request('/auth/permissions');
    const permissionCodes = new Set(programs.map((program) => program.codigo));
    if (user.accountType !== 'staff'
      || !permissionCodes.has('frontend:admin.panel')
      || !permissionCodes.has('frontend:admin.users')) {
      showDenied('A sessão atual não tem permissão para gerenciar usuários.');
      return;
    }

    elements.name.textContent = user.nome;
    elements.email.textContent = user.email;
    elements.profileCode.textContent = user.profileCode ?? user.role;
    elements.accountType.textContent = 'Equipe (staff)';
    elements.badge.textContent = user.profileCode === 'admin' ? 'Administrador' : 'Equipe';

    const userPermissions = await request('/admin/users');
    renderUsers(userPermissions);
    elements.loading.hidden = true;
    elements.content.hidden = false;
  } catch (error) {
    showDenied(error.status === 401
      ? 'Entre pelo painel administrativo para gerenciar usuários.'
      : error.message);
  }
}

elements.userSelect.addEventListener('change', () => {
  if (hasUnsavedChanges && !window.confirm('Descartar as alterações não salvas?')) {
    elements.userSelect.value = String(activeUser.id);
    return;
  }
  const user = users.find((item) => item.id === Number(elements.userSelect.value));
  if (user) renderSelectedUser(user);
});

elements.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!activeUser) return;

  elements.save.disabled = true;
  elements.permissionsMessage.textContent = 'Salvando permissões…';
  const programCodes = [...elements.groups.querySelectorAll('input[type="checkbox"]:checked')]
    .map((checkbox) => checkbox.value);

  try {
    const result = await request(`/admin/users/${activeUser.id}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ programCodes }),
    });
    const selectedCodes = new Set(result.programCodes);
    activeUser.programs = availablePrograms.filter((program) => selectedCodes.has(program.codigo));
    elements.permissionsMessage.textContent = 'Permissões salvas para este usuário.';
    hasUnsavedChanges = false;
  } catch (error) {
    elements.permissionsMessage.textContent = error.message;
    elements.save.disabled = false;
  }
});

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
