const accountLinks = document.querySelectorAll('[data-account-link]');
const adminProfileLinks = document.querySelectorAll('[data-admin-profile-link]');

function updateAccountLinks(user) {
  const isCustomer = user?.accountType === 'customer' || user?.role === 'customer';
  const isStaff = user?.accountType === 'staff' || user?.role === 'admin';

  for (const link of accountLinks) {
    link.href = '/perfil.html';
    link.textContent = isCustomer ? 'Minha conta' : 'Entrar';
    link.hidden = isStaff;
    const isCurrent = !isStaff && window.location.pathname === '/perfil.html';
    link.classList.toggle('is-current', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  for (const link of adminProfileLinks) {
    link.href = '/admin-profile.html';
    link.textContent = 'Perfil admin';
    link.hidden = !isStaff;
    const isCurrent = isStaff && window.location.pathname === '/admin-profile.html';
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
