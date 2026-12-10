import { icons } from './icons.js';

for (const input of document.querySelectorAll('input[type="password"]')) {
  const box = document.createElement('span');
  box.className = 'password-field';
  const toggle = document.createElement('button');
  toggle.className = 'password-toggle';
  toggle.type = 'button';
  toggle.setAttribute('aria-controls', input.id);

  function showPassword(visible) {
    input.type = visible ? 'text' : 'password';
    const label = visible ? 'Hide password' : 'Show password';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    toggle.innerHTML = visible ? icons.eyeOff : icons.eye;
  }

  input.before(box);
  box.append(input, toggle);
  showPassword(false);
  toggle.addEventListener('click', () => showPassword(input.type === 'password'));
  input.form?.addEventListener('reset', () => showPassword(false));
  input.closest('dialog')?.addEventListener('close', () => showPassword(false));
}
