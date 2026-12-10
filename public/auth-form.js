const dialog = document.querySelector('#auth-dialog');
const form = document.querySelector('#auth-form');
const status = document.querySelector('#auth-status');
const title = document.querySelector('#auth-title');
const description = document.querySelector('#auth-description');
const submit = form?.querySelector('[type="submit"]');
const switchButton = dialog?.querySelector('.auth-switch button');
const switchPrompt = dialog?.querySelector('.auth-switch span');

const passwordShortcut = document.querySelector('#auth-password-shortcut');

let mode;
let reason;
let onSuccess;
let changePasswordAfterSignIn = false;

function show(message, kind = 'error') {
  status.textContent = message;
  status.dataset.kind = kind;
}

function setMode(nextMode) {
  mode = nextMode;
  const signingUp = mode === 'signup';
  passwordShortcut.hidden = signingUp || changePasswordAfterSignIn;
  for (const input of [form.elements.password, form.elements.confirm]) {
    if (input.type === 'text') input.parentElement.querySelector('.password-toggle')?.click();
  }
  title.textContent = signingUp ? 'Create an account' : 'Sign in';
  description.textContent = reason || (signingUp
    ? 'Join Fuel for Thought with your UH email.'
    : 'Use your UH email to sign in to Fuel for Thought.');
  for (const section of form.querySelectorAll('[data-signup]')) {
    section.hidden = !signingUp;
    section.querySelector('input').disabled = !signingUp;
  }
  form.elements.password.autocomplete = signingUp ? 'new-password' : 'current-password';
  if (signingUp) form.elements.password.setAttribute('aria-describedby', 'auth-password-hint');
  else form.elements.password.removeAttribute('aria-describedby');
  form.elements.password.value = '';
  form.elements.confirm.value = '';
  submit.textContent = title.textContent;
  switchPrompt.textContent = signingUp ? 'Already have an account?' : 'New to Fuel for Thought?';
  switchButton.textContent = signingUp ? 'Sign in' : 'Create an account';
  show('');
}

export function openAuth({ initialMode = 'signin', message = '', afterSignIn = () => location.reload() } = {}) {
  if (dialog.open) return;
  form.reset();
  reason = message;
  onSuccess = afterSignIn;
  changePasswordAfterSignIn = false;
  setMode(initialMode);
  dialog.showModal();
}

function checkFields(values) {
  if (mode === 'signup' && !values.name.trim()) return 'Enter your name.';
  if (!/^[^\s@]+@hawaii\.edu$/i.test(values.email.trim())) return 'Use your UH email address, ending in @hawaii.edu.';
  if (mode === 'signup' && values.password.length < 8) return 'Use a password with at least 8 characters.';
  if (mode === 'signup' && values.password !== values.confirm) return 'The passwords don’t match.';
  if (!values.password) return 'Enter your password.';
  return '';
}

async function authenticate(event) {
  event.preventDefault();
  if (submit.disabled) return;
  const values = Object.fromEntries(new FormData(form));
  const problem = checkFields(values);
  if (problem) return show(problem);

  submit.disabled = true;
  switchButton.disabled = true;
  show(mode === 'signup' ? 'Creating your account…' : 'Signing in…', 'info');
  try {
    const response = await fetch(`/api/auth/${mode}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: values.name, email: values.email, password: values.password }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    dialog.close();
    document.dispatchEvent(new Event('auth:changed'));
    if (changePasswordAfterSignIn) location.assign('/my-profile#password');
    else onSuccess();
  } catch (error) {
    show(error instanceof TypeError ? 'Could not reach the server. Please try again.' : error.message);
  } finally {
    submit.disabled = false;
    switchButton.disabled = false;
  }
}

const authPaths = new Map([['/sign-in', 'signin'], ['/sign-up', 'signup']]);

if (dialog) {
  form.addEventListener('submit', authenticate);
  passwordShortcut.addEventListener('click', () => {
    changePasswordAfterSignIn = true;
    passwordShortcut.hidden = true;
    description.textContent = 'Sign in with your current password to change it in My profile.';
    form.elements.email.focus();
  });
  form.addEventListener('input', () => { if (!submit.disabled) show(''); });
  switchButton.addEventListener('click', () => {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    (mode === 'signup' ? form.elements.name : form.elements.email).focus();
  });
  dialog.querySelector('.auth-close').addEventListener('click', () => {
    if (!submit.disabled) dialog.close();
  });
  dialog.addEventListener('cancel', event => {
    if (submit.disabled) event.preventDefault();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) form.reset();
  });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.origin !== location.origin || !authPaths.has(link.pathname)) return;
    event.preventDefault();
    openAuth({ initialMode: authPaths.get(link.pathname) });
  });

  const url = new URL(location.href);
  const authPath = '/' + url.searchParams.get('auth');
  if (authPaths.has(authPath)) {
    url.searchParams.delete('auth');
    history.replaceState(history.state, '', url);
    openAuth({ initialMode: authPaths.get(authPath) });
  }
} else {
  const current = new URL(location.href);
  const path = current.pathname.replace(/\/$/, '');
  if (authPaths.has(path)) {
    let target = new URL('/community', current);
    try {
      const next = new URL(current.searchParams.get('next') || '/community', current);
      if (next.origin === current.origin && !authPaths.has(next.pathname.replace(/\/$/, ''))) target = next;
    } catch {
      // Use Community if the bookmark has an invalid destination.
    }
    target.searchParams.set('auth', path.slice(1));
    location.replace(target);
  }
}
