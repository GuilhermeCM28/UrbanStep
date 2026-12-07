// Login único: clientes e equipe entram pelo mesmo formulário. Depois do login,
// o usuário volta para a página de origem ou para a página inicial, que se adapta ao perfil.
import { api } from '../core/http.js';
import { loadSession, login, postLoginPath } from '../core/auth.js';

const elements = {
  title: document.querySelector('#auth-title'),
  notice: document.querySelector('#return-notice'),
  loginForm: document.querySelector('#login-form'),
  registerForm: document.querySelector('#register-form'),
  loginMessage: document.querySelector('#login-message'),
  registerMessage: document.querySelector('#register-message'),
  modeButtons: document.querySelectorAll('[data-auth-mode]'),
};

const rawReturnTo = new URLSearchParams(window.location.search).get('returnTo');

function showMode(mode) {
  const registering = mode === 'register';
  elements.loginForm.hidden = registering;
  elements.registerForm.hidden = !registering;
  elements.loginMessage.textContent = '';
  elements.registerMessage.textContent = '';
  elements.title.textContent = registering ? 'Crie sua conta' : 'Entre na sua conta';
  for (const button of elements.modeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.authMode === mode));
  }
  (registering ? elements.registerForm : elements.loginForm).querySelector('input').focus();
}

function goToDestination(session) {
  window.location.replace(postLoginPath(session, rawReturnTo, window.location.origin));
}

async function handleSubmit(form, message, action) {
  message.textContent = '';
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    goToDestination(await action(Object.fromEntries(new FormData(form))));
  } catch (error) {
    message.textContent = error.message;
    submit.disabled = false;
  }
}

for (const button of elements.modeButtons) {
  button.addEventListener('click', () => showMode(button.dataset.authMode));
}

elements.loginForm.addEventListener('submit', (event) => {
  event.preventDefault();
  handleSubmit(elements.loginForm, elements.loginMessage, login);
});

elements.registerForm.addEventListener('submit', (event) => {
  event.preventDefault();
  handleSubmit(elements.registerForm, elements.registerMessage, async (customer) => {
    await api('/usuarios', { method: 'POST', body: JSON.stringify(customer) });
    return login({ email: customer.email, senha: customer.senha });
  });
});

async function initialize() {
  if (rawReturnTo) {
    elements.notice.hidden = false;
    elements.notice.textContent = 'Entre para continuar de onde você parou.';
  }
  if (new URLSearchParams(window.location.search).get('modo') === 'cadastro') showMode('register');

  try {
    const session = await loadSession();
    if (session.authenticated) goToDestination(session);
  } catch {
    // Sem sessão válida: permanece no formulário de login.
  }
}

initialize();
