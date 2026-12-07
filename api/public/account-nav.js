const accountLinks = document.querySelectorAll('[data-account-link]');

function updateAccountLinks(user) {
  const isCustomer = user?.accountType === 'customer' || user?.role === 'customer';
  const isStaff = user?.accountType === 'staff' || user?.role === 'admin';
  const href = isStaff ? '/admin-profile.html' : '/perfil.html';

  for (const link of accountLinks) {
    link.href = href;
    link.textContent = isCustomer ? 'Minha conta' : isStaff ? 'Perfil admin' : 'Entrar';
    const isCurrent = window.location.pathname === href;
    link.classList.toggle('is-current', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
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
