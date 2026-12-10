import { openAuth } from './auth-form.js';
import { icons } from './icons.js';
import { requestJson } from './json-request.js';
import { REPORT_REASONS } from './report-reasons.js';

let dialog;
let active;

function signInThenReport(target) {
  openAuth({
    message: 'Sign in to send a report to the moderators.',
    afterSignIn: () => showReport(target),
  });
}

function createDialog() {
  const popup = document.createElement('dialog');
  popup.className = 'profile-dialog report-dialog';
  popup.setAttribute('aria-labelledby', 'report-heading');
  popup.innerHTML = `
    <h2 id="report-heading"></h2>
    <form class="review-form">
      <label>Reason <select name="reason" required autofocus><option value="">Choose a reason</option></select></label>
      <label>Additional details (optional) <textarea name="details" maxlength="500" rows="3"></textarea></label>
      <p class="review-hint" role="status"></p>
      <div class="review-actions">
        <button class="review-secondary" type="button">Cancel</button>
        <button class="button" type="submit">Send report</button>
      </div>
    </form>`;
  const form = popup.querySelector('form');
  for (const [value, label] of REPORT_REASONS) form.elements.reason.add(new Option(label, value));
  const cancel = form.querySelector('[type="button"]');
  const submit = form.querySelector('[type="submit"]');
  const message = form.querySelector('[role="status"]');
  cancel.addEventListener('click', () => popup.close());
  popup.addEventListener('cancel', event => {
    if (submit.disabled) event.preventDefault();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const target = active;
    const { reason, details } = Object.fromEntries(new FormData(form));
    submit.disabled = cancel.disabled = true;
    message.textContent = 'Sending report…';
    try {
      const { alreadyReported } = await requestJson('/api/report', { kind: target.kind, id: target.id, reason, details });
      popup.close();
      target.status.textContent = alreadyReported ? 'You’ve already reported this item.' : 'Report sent.';
      target.button.disabled = true;
    } catch (error) {
      if (error.status === 401) {
        popup.close();
        signInThenReport({ ...target, reason, details });
      } else {
        message.textContent = error.message;
      }
    } finally {
      submit.disabled = cancel.disabled = false;
    }
  });
  document.body.append(popup);
  return popup;
}

function showReport(target) {
  dialog ??= createDialog();
  if (dialog.open) return;
  active = target;
  const form = dialog.querySelector('form');
  form.reset();
  form.elements.reason.value = target.reason ?? '';
  form.elements.details.value = target.details ?? '';
  form.querySelector('[role="status"]').textContent = '';
  dialog.querySelector('h2').textContent = `Report ${target.kind}`;
  dialog.showModal();
}

export function addReportButton(container, kind, id) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'report-link';
  if (kind === 'post') container.classList.add('has-post-report');
  button.innerHTML = icons.flag + '<span>Report</span>';
  button.setAttribute('aria-label', `Report ${kind}`);
  const status = document.createElement('small');
  status.className = 'report-status';
  status.setAttribute('role', 'status');

  button.addEventListener('click', async () => {
    button.disabled = true;
    status.textContent = '';
    const target = { kind, id, status, button };
    try {
      const { user } = await requestJson('/api/auth/me');
      button.disabled = false;
      button.focus({ preventScroll: true });
      if (user) showReport(target);
      else signInThenReport(target);
    } catch (error) {
      status.textContent = error.message;
      button.disabled = false;
    }
  });
  container.append(button, status);
}
