// Cabeçalho comum das páginas da loja. Ajusta os links conforme o perfil logado:
// visitante -> "Entrar"; cliente -> "Minha conta"; equipe -> botão "Administração".
import {
  GUEST_SESSION,
  canOpenAdmin,
  loadSession,
  loginUrl,
  logout,
} from './auth.js';

function markCurrent(link, isCurrent) {
  link.classList.toggle('is-current', isCurrent);
  if (isCurrent) link.setAttribute('aria-current', 'page');
  else link.removeAttribute('aria-current');
}

export function renderNav(session, { root = document, location = window.location } = {}) {
  const path = `${location.pathname}${location.search ?? ''}${location.hash ?? ''}`;

  for (const link of root.querySelectorAll('[data-account-link]')) {
    if (session.customer) {
      link.href = '/perfil.html';
      link.textContent = 'Minha conta';
    } else {
      link.href = loginUrl(path);
      link.textContent = 'Entrar';
    }
    link.hidden = session.staff;
    markCurrent(link, !session.staff && ['/perfil.html', '/login.html'].includes(location.pathname));
  }

  for (const link of root.querySelectorAll('[data-admin-link]')) {
    link.href = '/admin.html';
    link.hidden = !canOpenAdmin(session);
  }

  for (const button of root.querySelectorAll('[data-logout]')) {
    button.hidden = !session.authenticated;
  }
}

function bindLogout(root) {
  for (const button of root.querySelectorAll('[data-logout]')) {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await logout();
      } catch {
        button.disabled = false;
      }
    });
  }
}

// Carrega a sessão, atualiza o cabeçalho e devolve a sessão para a página.
export async function initHeader() {
  bindLogout(document);
  let session = GUEST_SESSION;
  try {
    session = await loadSession();
  } catch (error) {
    console.error('Não foi possível consultar a sessão:', error);
  }
  renderNav(session);
  return session;
}
