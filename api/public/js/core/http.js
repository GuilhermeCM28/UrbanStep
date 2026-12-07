// Cliente HTTP único do frontend. Todas as páginas usam esta função para falar com a API,
// garantindo o mesmo tratamento de erros (mensagem da API + status HTTP).

const API_URL = typeof window !== 'undefined' && window.location?.protocol === 'file:'
  ? 'http://localhost:3333'
  : '';

export class ApiError extends Error {
  constructor(message, status, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

async function readBody(response) {
  if (response.status === 204) return null;
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const response = await fetch(`${API_URL}${path}`, { ...options, headers });
  const data = await readBody(response);

  if (!response.ok) {
    const message = data && typeof data === 'object' && data.error
      ? data.error
      : `Não foi possível concluir a solicitação (${response.status}).`;
    throw new ApiError(message, response.status, data);
  }
  return data;
}
