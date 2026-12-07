const elements = {
  loginPanel: document.querySelector('#login-panel'),
  loginForm: document.querySelector('#login-form'),
  loginMessage: document.querySelector('#login-message'),
  workspace: document.querySelector('#workspace'),
  adminName: document.querySelector('#admin-name'),
  profileLink: document.querySelector('#admin-profile-link'),
  logoutButton: document.querySelector('#logout-button'),
  groups: document.querySelector('#operation-groups'),
  workspaceMessage: document.querySelector('#workspace-message'),
};

async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  const text = await response.text();
  let data = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Respostas não JSON permanecem visíveis como texto no painel.
  }
  if (!response.ok) {
    const message = data && typeof data === 'object' && data.error
      ? data.error
      : `Falha na solicitação (${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

function showLogin(message = '') {
  elements.loginPanel.hidden = false;
  elements.workspace.hidden = true;
  elements.loginMessage.textContent = message;
}

async function enterWorkspace(user) {
  const programs = await request('/auth/permissions');
  const permissions = new Set(programs.map((program) => program.codigo));
  if (!permissions.has('frontend:admin.panel')) {
    throw new Error('Seu perfil não tem permissão para acessar esta área.');
  }

  elements.loginPanel.hidden = true;
  elements.workspace.hidden = false;
  elements.adminName.textContent = user.nome;
  elements.profileLink.hidden = !permissions.has('frontend:admin.panel');
  elements.loginMessage.textContent = '';
  await loadOperations(permissions);
}

function resolveReference(value, spec, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 12) return value ?? {};
  if (value.$ref) {
    const target = value.$ref.split('/').slice(1).reduce((current, key) => current?.[key], spec);
    return resolveReference(target, spec, depth + 1);
  }
  const resolved = { ...value };
  if (Array.isArray(value.allOf)) {
    const combined = value.allOf.reduce((result, part) => {
      const schema = resolveReference(part, spec, depth + 1);
      return {
        ...result,
        ...schema,
        properties: { ...result.properties, ...schema.properties },
        required: [...(result.required ?? []), ...(schema.required ?? [])],
      };
    }, {});
    return { ...resolved, ...combined, properties: combined.properties ?? resolved.properties };
  }
  return resolved;
}

const OMIT_VALUE = Symbol('omit-value');
const FIELD_LABELS = {
  id: 'ID',
  produtoId: 'ID do produto',
  marcaId: 'ID da marca',
  categoriaId: 'ID da categoria',
  usuarioId: 'ID do usuário',
  dropId: 'ID do drop',
  pedidoId: 'ID do pedido',
  itemPedidoId: 'ID do item do pedido',
  estoqueId: 'ID do estoque',
  inicioReservas: 'Início das reservas',
  dataLancamento: 'Data de lançamento',
  quantidadeTotal: 'Quantidade total',
  precoPromocional: 'Preço promocional',
  novoTamanho: 'Novo tamanho',
  valorFrete: 'Valor do frete',
  comprimentoPeCm: 'Comprimento do pé (cm)',
  larguraPe: 'Largura do pé',
};
let controlId = 0;

function fieldLabel(name) {
  return FIELD_LABELS[name]
    ?? name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/^./, (letter) => letter.toUpperCase());
}

function createScalarInput(schema, name) {
  let input;
  if (schema.enum) {
    input = document.createElement('select');
    input.append(new Option('Selecione…', ''));
    for (const value of schema.enum) input.append(new Option(String(value), String(value)));
  } else if (schema.type === 'boolean') {
    input = document.createElement('select');
    input.append(new Option('Selecione…', ''), new Option('Sim', 'true'), new Option('Não', 'false'));
  } else {
    input = document.createElement('input');
    if (schema.format === 'date-time') input.type = 'datetime-local';
    else if (schema.format === 'date') input.type = 'date';
    else if (schema.format === 'email') input.type = 'email';
    else if (schema.format === 'password') input.type = 'password';
    else if (schema.type === 'integer' || schema.type === 'number') input.type = 'number';
    else if (name === 'descricao' || name === 'motivo') input = document.createElement('textarea');

    if (input.type === 'number') {
      input.step = schema.type === 'integer' ? '1' : 'any';
      if (schema.minimum !== undefined) input.min = String(schema.minimum);
      if (schema.maximum !== undefined) input.max = String(schema.maximum);
    }
    if (schema.maxLength !== undefined) input.maxLength = schema.maxLength;
    if (schema.minLength !== undefined) input.minLength = schema.minLength;
    if (schema.example !== undefined) {
      input.placeholder = input.type === 'datetime-local'
        ? 'AAAA-MM-DD HH:mm'
        : `Ex.: ${schema.example}`;
    }
  }

  input.classList.add('schema-input');
  input.dataset.schemaType = schema.type ?? 'string';
  input.dataset.schemaFormat = schema.format ?? '';
  input.id = `schema-control-${++controlId}`;
  if (schema.default !== undefined) input.value = String(schema.default);
  return input;
}

function createSchemaField(name, rawSchema, required, spec) {
  const schema = resolveReference(rawSchema, spec);
  const field = document.createElement('div');
  field.className = 'schema-field';
  field.dataset.property = name;
  field.dataset.required = String(required);
  field.dataset.label = fieldLabel(name);

  const label = document.createElement('label');
  label.htmlFor = `schema-control-${controlId + 1}`;
  label.textContent = `${fieldLabel(name)}${required ? ' *' : ''}`;
  field.append(label);

  const value = createSchemaValue(schema, spec, required, name);
  value.classList.add('schema-value');
  field.append(value);
  if (schema.description) {
    const description = document.createElement('small');
    description.className = 'schema-description';
    description.textContent = schema.description;
    field.append(description);
  }
  return field;
}

function createSchemaValue(rawSchema, spec, required = false, name = '') {
  const schema = resolveReference(rawSchema, spec);
  if (schema.type === 'object' || schema.properties) {
    const object = document.createElement('div');
    object.className = 'schema-value schema-object';
    object.dataset.schemaKind = 'object';
    const requiredProperties = new Set(schema.required ?? []);
    for (const [name, property] of Object.entries(schema.properties ?? {})) {
      object.append(createSchemaField(name, property, requiredProperties.has(name), spec));
    }
    return object;
  }

  if (schema.type === 'array') {
    const array = document.createElement('div');
    array.className = 'schema-value schema-array';
    array.dataset.schemaKind = 'array';
    const minimumItems = Math.max(Number(schema.minItems) || 0, required ? 1 : 0);
    array.dataset.minimumItems = String(minimumItems);
    const items = document.createElement('div');
    items.className = 'array-items';
    const addButton = document.createElement('button');
    addButton.className = 'text-button array-add';
    addButton.type = 'button';
    addButton.textContent = 'Adicionar item';

    const updateRemoveButtons = () => {
      for (const row of items.children) {
        row.querySelector('.array-remove').disabled = items.children.length <= minimumItems;
      }
    };
    const addItem = () => {
      const row = document.createElement('div');
      row.className = 'array-item';
      row.append(createSchemaValue(schema.items ?? {}, spec, false, name));
      const removeButton = document.createElement('button');
      removeButton.className = 'array-remove';
      removeButton.type = 'button';
      removeButton.textContent = 'Remover';
      removeButton.addEventListener('click', () => {
        row.remove();
        updateRemoveButtons();
      });
      row.append(removeButton);
      items.append(row);
      updateRemoveButtons();
    };

    for (let index = 0; index < minimumItems; index += 1) addItem();
    addButton.addEventListener('click', addItem);
    array.append(items, addButton);
    return array;
  }

  const scalar = document.createElement('div');
  scalar.className = 'schema-value schema-scalar';
  scalar.dataset.schemaKind = 'scalar';
  const input = createScalarInput(schema, name);
  scalar.append(input);
  if (schema.nullable) {
    const nullLabel = document.createElement('label');
    nullLabel.className = 'schema-null';
    const nullInput = document.createElement('input');
    nullInput.type = 'checkbox';
    nullInput.className = 'null-input';
    nullInput.addEventListener('change', () => {
      input.disabled = nullInput.checked;
    });
    nullLabel.append(nullInput, document.createTextNode('Enviar valor nulo'));
    scalar.append(nullLabel);
  }
  return scalar;
}

function readSchemaValue(editor) {
  if (editor.dataset.schemaKind === 'object') {
    const result = {};
    for (const field of editor.children) {
      if (!field.classList.contains('schema-field')) continue;
      const value = readSchemaValue(field.querySelector('.schema-value'));
      if (value === OMIT_VALUE) {
        if (field.dataset.required === 'true') {
          throw new Error(`Preencha o campo obrigatório "${field.dataset.label}".`);
        }
      } else {
        result[field.dataset.property] = value;
      }
    }
    return result;
  }

  if (editor.dataset.schemaKind === 'array') {
    const rows = editor.querySelector('.array-items').children;
    const values = Array.from(rows, (row) => readSchemaValue(row.querySelector('.schema-value')))
      .filter((value) => value !== OMIT_VALUE);
    const minimumItems = Number(editor.dataset.minimumItems);
    if (values.length < minimumItems) {
      throw new Error(`Adicione pelo menos ${minimumItems} item(ns) nesta lista.`);
    }
    return values.length ? values : OMIT_VALUE;
  }

  const input = editor.querySelector('.schema-input');
  if (editor.querySelector('.null-input')?.checked) return null;
  if (!input.value.trim()) return OMIT_VALUE;
  if (!input.validity.valid) {
    const label = editor.closest('.schema-field')?.dataset.label ?? 'campo';
    throw new Error(`Confira o valor informado em "${label}".`);
  }
  if (input.dataset.schemaType === 'boolean') return input.value === 'true';
  if (input.dataset.schemaType === 'integer' || input.dataset.schemaType === 'number') {
    const number = Number(input.value);
    if (!Number.isFinite(number)) throw new Error('Informe um número válido.');
    return number;
  }
  if (input.dataset.schemaFormat === 'date-time') return input.value.replace('T', ' ');
  return input.value;
}

function pathParameters(path, pathItem, operation, spec) {
  const all = [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])];
  return all.map((parameter) => resolveReference(parameter, spec))
    .filter((parameter) => parameter.in === 'path');
}

function operationParameters(pathItem, operation, spec) {
  const all = [...(pathItem.parameters ?? []), ...(operation.parameters ?? [])];
  const unique = new Map();
  for (const raw of all) {
    const parameter = resolveReference(raw, spec);
    if (parameter.in === 'query') unique.set(parameter.name, parameter);
  }
  return [...unique.values()];
}

function createParameterControl(parameter, spec) {
  const wrapper = document.createElement('div');
  wrapper.className = 'parameter';
  const label = document.createElement('label');
  label.textContent = `${parameter.name}${parameter.required ? ' · obrigatório' : ''}`;
  wrapper.append(label);
  const schema = resolveReference(parameter.schema, spec);
  let input;
  if (schema.enum) {
    input = document.createElement('select');
    input.append(new Option('—', ''));
    for (const item of schema.enum) input.append(new Option(String(item), String(item)));
  } else if (schema.type === 'boolean') {
    input = document.createElement('select');
    input.append(new Option('—', ''), new Option('true', 'true'), new Option('false', 'false'));
  } else {
    input = document.createElement('input');
    input.type = schema.type === 'integer' || schema.type === 'number' ? 'number' : 'text';
    if (input.type === 'number') input.step = schema.type === 'integer' ? '1' : 'any';
    if (schema.example !== undefined) input.value = String(schema.example);
  }
  input.dataset.parameter = parameter.name;
  input.dataset.location = parameter.in;
  if (parameter.required) input.required = true;
  wrapper.append(input);
  return wrapper;
}

function bodySchema(operation, spec) {
  const body = resolveReference(operation.requestBody, spec);
  const json = body.content?.['application/json'];
  return json ? resolveReference(json.schema, spec) : null;
}

function createOperationCard(path, method, operation, pathItem, spec) {
  const card = document.createElement('details');
  card.className = 'operation';
  card.open = path === '/drops' && method === 'post';
  const summary = document.createElement('summary');
  summary.className = 'operation-summary';
  const methodBadge = document.createElement('span');
  methodBadge.className = `method method-${method}`;
  methodBadge.textContent = method.toUpperCase();
  const title = document.createElement('span');
  title.className = 'operation-title';
  title.textContent = operation.summary ?? operation.operationId ?? path;
  const route = document.createElement('span');
  route.className = 'operation-path';
  route.textContent = path;
  summary.append(methodBadge, title, route);
  card.append(summary);

  const body = document.createElement('div');
  body.className = 'operation-body';
  const parameters = [
    ...pathParameters(path, pathItem, operation, spec),
    ...operationParameters(pathItem, operation, spec),
  ];
  if (parameters.length) {
    const parameterGrid = document.createElement('div');
    parameterGrid.className = 'parameter-grid';
    for (const parameter of parameters) parameterGrid.append(createParameterControl(parameter, spec));
    body.append(parameterGrid);
  }

  const schema = bodySchema(operation, spec);
  let bodyEditor;
  if (schema) {
    const label = document.createElement('p');
    label.className = 'body-label';
    label.textContent = 'Preencha os campos';
    bodyEditor = createSchemaValue(schema, spec, true);
    body.append(label, bodyEditor);
  }

  const actions = document.createElement('div');
  actions.className = 'operation-actions';
  const execute = document.createElement('button');
  execute.className = 'button button-dark';
  execute.type = 'button';
  execute.textContent = 'Executar';
  const response = document.createElement('pre');
  response.className = 'response';
  actions.append(execute);
  body.append(actions, response);
  card.append(body);

  execute.addEventListener('click', async () => {
    execute.disabled = true;
    response.textContent = 'Enviando solicitação…';
    try {
      let url = path;
      const query = new URLSearchParams();
      for (const input of body.querySelectorAll('[data-parameter]')) {
        const value = input.type === 'checkbox' ? String(input.checked) : input.value.trim();
        if (input.required && !value) throw new Error(`Informe o parâmetro ${input.dataset.parameter}.`);
        if (input.dataset.location === 'path') {
          url = url.replace(`{${input.dataset.parameter}}`, encodeURIComponent(value));
        } else if (value) {
          query.set(input.dataset.parameter, value);
        }
      }
      const queryString = query.toString();
      if (queryString) url += `?${queryString}`;
      const options = { method: method.toUpperCase() };
      if (bodyEditor) {
        options.body = JSON.stringify(readSchemaValue(bodyEditor));
      }
      const result = await request(url, options);
      response.textContent = result === null ? '204 No Content' : JSON.stringify(result, null, 2);
    } catch (error) {
      response.textContent = error.message;
    } finally {
      execute.disabled = false;
    }
  });

  return card;
}

async function loadOperations(permissions) {
  elements.groups.replaceChildren();
  elements.workspaceMessage.textContent = 'Carregando operações…';
  try {
    const spec = await request('/docs.json');
    const grouped = new Map();
    for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
        const code = `backend:${method.toUpperCase()}:${path}`;
        if (!permissions.has(code)) continue;
        const tag = operation.tags?.[0] ?? 'Outros';
        if (!grouped.has(tag)) grouped.set(tag, []);
        grouped.get(tag).push({ path, pathItem, method, operation });
      }
    }

    for (const [tag, operations] of grouped) {
      const group = document.createElement('details');
      group.className = 'tag-group';
      group.open = tag === 'Drops';
      const summary = document.createElement('summary');
      summary.className = 'tag-summary';
      summary.textContent = `${tag} · ${operations.length}`;
      const content = document.createElement('div');
      content.className = 'tag-content';
      for (const item of operations) {
        content.append(createOperationCard(item.path, item.method, item.operation, item.pathItem, spec));
      }
      group.append(summary, content);
      elements.groups.append(group);
    }
    elements.workspaceMessage.textContent = grouped.size
      ? `${grouped.size} grupos de operações carregados.`
      : 'Este perfil ainda não tem operações de API permitidas.';
  } catch (error) {
    elements.workspaceMessage.textContent = error.message;
  }
}

elements.loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = elements.loginForm.querySelector('button');
  button.disabled = true;
  elements.loginMessage.textContent = '';
  try {
    const credentials = Object.fromEntries(new FormData(elements.loginForm));
    const user = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    await enterWorkspace(user);
  } catch (error) {
    showLogin(error.message);
  } finally {
    button.disabled = false;
  }
});

elements.logoutButton.addEventListener('click', async () => {
  try {
    await request('/auth/logout', { method: 'POST' });
    showLogin();
  } catch (error) {
    elements.workspaceMessage.textContent = error.message;
  }
});

async function initialize() {
  try {
    await enterWorkspace(await request('/auth/me'));
  } catch (error) {
    showLogin(error.status === 401 ? '' : error.message);
  }
}

initialize();
