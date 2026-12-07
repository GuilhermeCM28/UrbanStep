// Seção "Perfis" da administração: define o limite de permissões de cada perfil.
import { api } from '../core/http.js';
import { createElement } from '../core/dom.js';
import { checkedCodes, renderPermissionPicker } from './permission-picker.js';

const typeLabel = (type) => (type === 'customer' ? 'Cliente' : 'Equipe');

export async function mountProfiles(section) {
  const elements = {
    count: section.querySelector('[data-profiles-count]'),
    tableBody: section.querySelector('[data-profiles-table]'),
    message: section.querySelector('[data-profiles-message]'),
    details: section.querySelector('[data-profile-details]'),
    detailName: section.querySelector('[data-profile-name]'),
    detailType: section.querySelector('[data-profile-type]'),
    detailDescription: section.querySelector('[data-profile-description]'),
    form: section.querySelector('[data-profile-permissions-form]'),
    groups: section.querySelector('[data-profile-permission-groups]'),
    save: section.querySelector('[data-profile-save]'),
    formMessage: section.querySelector('[data-profile-permissions-message]'),
  };

  const state = {
    profiles: [],
    active: null,
    availablePrograms: [],
    required: new Set(),
    dirty: false,
  };

  function markDirty() {
    state.dirty = true;
    elements.save.disabled = false;
    elements.formMessage.textContent = 'Há alterações ainda não salvas.';
  }

  function renderTable() {
    elements.tableBody.replaceChildren();
    for (const profile of state.profiles) {
      const row = createElement('tr');
      const action = createElement('td');
      const button = createElement('button', 'button button-light table-action', 'Detalhar');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(state.active?.code === profile.code));
      button.addEventListener('click', () => openProfile(profile));
      action.append(button);
      row.append(
        createElement('td', '', `${profile.name} (${profile.code})`),
        createElement('td', '', typeLabel(profile.type)),
        createElement('td', '', profile.description || '—'),
        createElement('td', '', String(profile.userCount)),
        action,
      );
      elements.tableBody.append(row);
    }
  }

  function renderDetails(data, selectedCodes) {
    state.active = data.profile;
    state.availablePrograms = data.availablePrograms;
    state.required = new Set(data.requiredProgramCodes);
    state.dirty = false;
    elements.detailName.textContent = `${data.profile.name} (${data.profile.code})`;
    elements.detailType.textContent = typeLabel(data.profile.type);
    elements.detailDescription.textContent = data.profile.description || '';
    elements.formMessage.textContent = '';
    elements.save.disabled = true;
    renderPermissionPicker(elements.groups, state.availablePrograms, {
      selected: selectedCodes,
      required: state.required,
      onChange: markDirty,
    });
    elements.details.hidden = false;
    renderTable();
  }

  async function openProfile(profile) {
    if (state.dirty && !window.confirm('Descartar as alterações não salvas?')) return;
    elements.formMessage.textContent = 'Carregando permissões…';
    try {
      const data = await api(`/admin/profiles/${encodeURIComponent(profile.code)}`);
      renderDetails(data, new Set(data.programs.map((program) => program.codigo)));
      elements.details.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
      elements.message.textContent = error.message;
    }
  }

  elements.form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!state.active) return;
    elements.save.disabled = true;
    elements.formMessage.textContent = 'Salvando permissões…';
    try {
      const result = await api(`/admin/profiles/${encodeURIComponent(state.active.code)}/permissions`, {
        method: 'PUT',
        body: JSON.stringify({ programCodes: checkedCodes(elements.groups) }),
      });
      renderPermissionPicker(elements.groups, state.availablePrograms, {
        selected: new Set(result.programCodes),
        required: state.required,
        onChange: markDirty,
      });
      state.dirty = false;
      elements.formMessage.textContent = 'Permissões do perfil salvas.';
    } catch (error) {
      elements.formMessage.textContent = error.message;
      elements.save.disabled = false;
    }
  });

  try {
    const data = await api('/admin/profiles');
    state.profiles = data.profiles;
    elements.count.textContent = `${state.profiles.length} perfis`;
    renderTable();
  } catch (error) {
    elements.tableBody.replaceChildren();
    elements.message.textContent = error.message;
  }

  return { hasUnsavedChanges: () => state.dirty };
}
