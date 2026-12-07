// Seção "Usuários" da administração: lista as contas e permite ajustar as
// permissões individuais de clientes dentro do limite do perfil atribuído.
import { api } from '../core/http.js';
import { createElement } from '../core/dom.js';
import { checkedCodes, renderPermissionPicker } from './permission-picker.js';

export async function mountUsers(section) {
  const elements = {
    count: section.querySelector('[data-users-count]'),
    tableBody: section.querySelector('[data-users-table]'),
    selected: section.querySelector('[data-selected-user]'),
    selectedName: section.querySelector('[data-selected-user-name]'),
    selectedEmail: section.querySelector('[data-selected-user-email]'),
    selectedProfile: section.querySelector('[data-selected-user-profile]'),
    form: section.querySelector('[data-user-permissions-form]'),
    groups: section.querySelector('[data-user-permission-groups]'),
    save: section.querySelector('[data-user-save]'),
    formMessage: section.querySelector('[data-user-permissions-message]'),
    message: section.querySelector('[data-users-message]'),
  };

  const state = {
    users: [],
    availablePrograms: [],
    required: new Set(),
    active: null,
    dirty: false,
  };

  function markDirty() {
    state.dirty = true;
    elements.save.disabled = false;
    elements.formMessage.textContent = 'Há alterações ainda não salvas.';
  }

  function selectUser(user) {
    state.active = user;
    state.dirty = false;
    elements.selected.hidden = false;
    elements.form.hidden = false;
    elements.selectedName.textContent = user.nome;
    elements.selectedEmail.textContent = user.email;
    elements.selectedProfile.textContent = `Perfil: ${user.profileName} (${user.profileCode})`;
    elements.save.disabled = true;
    elements.formMessage.textContent = '';
    renderPermissionPicker(elements.groups, state.availablePrograms, {
      selected: new Set(user.programs.map((program) => program.codigo)),
      required: state.required,
      allowed: new Set(user.profileProgramCodes),
      onChange: markDirty,
    });
  }

  function renderRows() {
    elements.tableBody.replaceChildren();
    if (!state.users.length) {
      const row = createElement('tr');
      const cell = createElement('td', '', 'Nenhum usuário cadastrado.');
      cell.colSpan = 4;
      row.append(cell);
      elements.tableBody.append(row);
      return;
    }

    for (const user of state.users) {
      const row = createElement('tr');
      const action = createElement('td');
      const isCustomer = user.profileType === 'customer';
      const button = createElement('button', 'button button-light table-action', isCustomer ? 'Permissões' : 'Perfil da equipe');
      button.type = 'button';
      button.disabled = !isCustomer;
      button.setAttribute('aria-pressed', String(state.active?.id === user.id));
      if (isCustomer) {
        button.addEventListener('click', () => {
          if (state.dirty && !window.confirm('Descartar as alterações não salvas?')) return;
          selectUser(user);
          renderRows();
        });
      } else {
        button.title = 'Contas da equipe seguem as permissões do perfil. Ajuste-as na seção Perfis.';
      }
      action.append(button);
      row.append(
        createElement('td', '', user.nome),
        createElement('td', '', user.email),
        createElement('td', '', `${user.profileName} (${user.profileCode})`),
        action,
      );
      elements.tableBody.append(row);
    }
  }

  elements.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.active) return;
    elements.save.disabled = true;
    elements.formMessage.textContent = 'Salvando permissões…';
    try {
      const result = await api(`/admin/users/${state.active.id}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ programCodes: checkedCodes(elements.groups) }),
      });
      const saved = new Set(result.programCodes);
      state.active.programs = state.availablePrograms.filter((program) => saved.has(program.codigo));
      state.dirty = false;
      elements.formMessage.textContent = 'Permissões salvas para este usuário.';
    } catch (error) {
      elements.formMessage.textContent = error.message;
      elements.save.disabled = false;
    }
  });

  try {
    const data = await api('/admin/users');
    state.users = data.users;
    state.availablePrograms = data.availablePrograms;
    state.required = new Set(data.requiredProgramCodes);
    elements.count.textContent = `${state.users.length} usuários`;
    elements.message.textContent = state.users.length ? '' : 'As contas aparecerão aqui após o cadastro.';
    renderRows();
  } catch (error) {
    elements.tableBody.replaceChildren();
    elements.message.textContent = error.message;
  }

  return { hasUnsavedChanges: () => state.dirty };
}
