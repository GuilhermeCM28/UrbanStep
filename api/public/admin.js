const elements = {
  loginPanel: document.querySelector('#login-panel'),
  loginForm: document.querySelector('#login-form'),
  loginMessage: document.querySelector('#login-message'),
  workspace: document.querySelector('#workspace'),
  adminName: document.querySelector('#admin-name'),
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
  if (user.role !== 'admin') {
    throw new Error('Esta área está disponível apenas para a conta administrativa.');
  }
  elements.loginPanel.hidden = true;
  elements.workspace.hidden = false;
  elements.adminName.textContent = user.nome;
  elements.loginMessage.textContent = '';
  await loadOperations();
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

function exampleValue(rawSchema, spec, depth = 0) {
  const schema = resolveReference(rawSchema, spec);
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum?.length) return schema.enum[0];
  if (schema.nullable) return null;
  if (depth > 8) return null;
  if (schema.type === 'array') return [exampleValue(schema.items, spec, depth + 1)];
  if (schema.type === 'object' || schema.properties) {
    return Object.fromEntries(Object.entries(schema.properties ?? {})
      .map(([key, property]) => [key, exampleValue(property, spec, depth + 1)]));
  }
  if (schema.type === 'integer' || schema.type === 'number') return schema.minimum ?? 1;
  if (schema.type === 'boolean') return false;
  return '';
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
    label.textContent = 'Corpo JSON';
    bodyEditor = document.createElement('textarea');
    bodyEditor.className = 'body-editor';
    bodyEditor.spellcheck = false;
    bodyEditor.value = JSON.stringify(exampleValue(schema, spec), null, 2);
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
        try {
          options.body = JSON.stringify(JSON.parse(bodyEditor.value));
        } catch {
          throw new Error('O corpo precisa ser um JSON válido.');
        }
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

async function loadOperations() {
  elements.groups.replaceChildren();
  elements.workspaceMessage.textContent = 'Carregando operações…';
  try {
    const spec = await request('/docs.json');
    const grouped = new Map();
    for (const [path, pathItem] of Object.entries(spec.paths ?? {})) {
      for (const [method, operation] of Object.entries(pathItem)) {
        if (!['get', 'post', 'put', 'patch', 'delete'].includes(method)) continue;
        const tag = operation.tags?.[0] ?? 'Outros';
        if (!grouped.has(tag)) grouped.set(tag, []);
        grouped.get(tag).push({ path, pathItem, method, operation });
      }
    }

    for (const [tag, operations] of grouped) {
      const group = document.createElement('details');
      group.className = 'tag-group';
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
    elements.workspaceMessage.textContent = `${grouped.size} grupos de operações carregados.`;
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
