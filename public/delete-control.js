import { icons } from './icons.js';

let confirmation;

export function confirmAction(label, description) {
  if (!confirmation) {
    confirmation = document.createElement('dialog');
    confirmation.className = 'profile-dialog delete-confirmation';
    confirmation.setAttribute('aria-labelledby', 'delete-confirmation-title');
    confirmation.setAttribute('aria-describedby', 'delete-confirmation-description');
    confirmation.innerHTML = `
      <button class="delete-confirmation-close" type="submit" value="cancel" form="delete-confirmation-actions" aria-label="Close">×</button>
      <h2 id="delete-confirmation-title">Are you sure?</h2>
      <p id="delete-confirmation-description"></p>
      <form id="delete-confirmation-actions" method="dialog" class="profile-dialog-actions">
        <button class="dialog-cancel" type="submit" value="cancel" autofocus>Cancel</button>
        <button class="button" type="submit" value="confirm"></button>
      </form>`;
    document.body.append(confirmation);
  }
  if (confirmation.open) return Promise.resolve(false);
  confirmation.querySelector('#delete-confirmation-description').textContent =
    description;
  confirmation.querySelector('[value="confirm"]').textContent = label;
  confirmation.returnValue = 'cancel';
  return new Promise(resolve => {
    confirmation.addEventListener('close', () => resolve(confirmation.returnValue === 'confirm'), { once: true });
    confirmation.showModal();
  });
}

export function addTrashButton(container, subject, remove, status) {
  const button = document.createElement('button');
  button.className = 'delete-icon';
  button.type = 'button';
  button.title = `Delete ${subject}`;
  button.setAttribute('aria-label', button.title);
  button.innerHTML = icons.trash;
  button.addEventListener('click', async () => {
    if (!(await confirmAction(`Delete ${subject}`, `If you delete this ${subject}, it can’t be restored.`))) return;
    button.disabled = true;
    status.textContent = '';
    try {
      await remove();
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  });
  container.classList.add('has-delete-icon');
  container.append(button);
}
