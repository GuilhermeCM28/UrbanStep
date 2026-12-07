// Lista de permissões (programas) agrupadas por tipo e módulo, usada nas seções
// de Usuários e Perfis da administração.

let checkboxSequence = 0;

function groupTitle(program) {
  return `${program.tipo === 'backend' ? 'API' : 'Interface'} · ${program.modulo || 'Outros'}`;
}

function routeLabel(program) {
  return program.tipo === 'backend' ? `${program.metodo} ${program.urlPrograma}` : program.urlPrograma;
}

/**
 * @param {HTMLElement} container
 * @param {Array} programs   programas disponíveis
 * @param {object} options
 * @param {Set<string>} options.selected  códigos marcados
 * @param {Set<string>} options.required  códigos obrigatórios (sempre marcados e bloqueados)
 * @param {Set<string>} [options.allowed] quando informado, só esses códigos podem ser marcados
 * @param {Function} options.onChange
 */
export function renderPermissionPicker(container, programs, {
  selected, required, allowed, onChange,
}) {
  const grouped = new Map();
  for (const program of programs) {
    const title = groupTitle(program);
    if (!grouped.has(title)) grouped.set(title, []);
    grouped.get(title).push(program);
  }

  container.replaceChildren();
  for (const [title, groupPrograms] of grouped) {
    const section = document.createElement('section');
    section.className = 'permission-group';
    const heading = document.createElement('h3');
    heading.textContent = `${title} · ${groupPrograms.length}`;
    const list = document.createElement('div');
    list.className = 'permission-list';

    const sorted = [...groupPrograms]
      .sort((left, right) => left.nomePrograma.localeCompare(right.nomePrograma, 'pt-BR'));
    for (const program of sorted) {
      const isRequired = required.has(program.codigo);
      const option = document.createElement('label');
      option.className = 'permission-option';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.id = `permission-${++checkboxSequence}`;
      checkbox.value = program.codigo;
      checkbox.checked = selected.has(program.codigo) || isRequired;
      checkbox.disabled = isRequired || (allowed ? !allowed.has(program.codigo) : false);
      checkbox.addEventListener('change', onChange);

      const copy = document.createElement('span');
      copy.className = 'permission-copy';
      const name = document.createElement('strong');
      name.textContent = program.nomePrograma;
      const details = document.createElement('small');
      details.textContent = program.descricao || program.codigo;
      const route = document.createElement('small');
      route.className = 'permission-route';
      route.textContent = routeLabel(program);
      copy.append(name, details, route);
      option.append(checkbox, copy);
      list.append(option);
    }

    section.append(heading, list);
    container.append(section);
  }
}

export function checkedCodes(container) {
  return [...container.querySelectorAll('input[type="checkbox"]:checked')].map((checkbox) => checkbox.value);
}
