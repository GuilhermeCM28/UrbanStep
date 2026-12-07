const accountLinks = document.querySelectorAll('[data-account-link]');

function updateAccountLinks(user) {
  for (const link of accountLinks) {
    link.textContent = user?.role === 'customer' ? 'Minha conta' : 'Entrar';
  }
}

window.setAccountNavUser = updateAccountLinks;

window.accountSessionPromise = fetch('/auth/me').then(async (response) => {
  if (response.status === 401) return null;
  if (!response.ok) {
    const error = new Error(`Não foi possível consultar a sessão (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return response.json();
});

window.accountSessionPromise.then(updateAccountLinks).catch(() => updateAccountLinks(null));
