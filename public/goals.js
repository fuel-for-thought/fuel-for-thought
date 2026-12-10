// My goals: loads and saves the signed-in student's goals through /api/goals.
// Signed-out visitors can still preview a plan. Saving sends them to Sign in and keeps
// their choices as a draft in this browser until they save them to their account.
import { openAuth } from './auth-form.js';
import { goalFilters, MEALS_PER_WEEK } from './goal-filters.js';

const form = document.querySelector('#goals-form');
const status = document.querySelector('#goals-status');
const saveButton = document.querySelector('#goals-save');
const draftKey = 'fuel-for-thought:goals';
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const when = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });
let guest = false;

function show(message, kind = 'info') {
  status.textContent = message;
  status.dataset.kind = kind;
}

function read() {
  const data = new FormData(form);
  return {
    budget: data.get('budget'),
    nutrition: data.get('nutrition'),
    calories: data.get('calories'),
    diet: data.getAll('diet'),
    notes: data.get('notes'),
    travel: data.getAll('travel'),
    trip: data.get('trip'),
  };
}

function fill(goals) {
  for (const input of form.elements) {
    if (!input.name || !(input.name in goals)) continue;
    const value = goals[input.name];
    if (input.type === 'checkbox') input.checked = [].concat(value).includes(input.value);
    else if (input.type === 'radio') input.checked = input.value === value;
    else input.value = value ?? '';
  }
}

function readDraft() {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey));
    if (!saved) return null;
    // Milestone 1 stored every field as an array of strings. Flatten single values.
    const single = value => (Array.isArray(value) ? value[0] : value);
    return { ...saved, budget: single(saved.budget), nutrition: single(saved.nutrition), calories: single(saved.calories), notes: single(saved.notes), trip: single(saved.trip) };
  } catch {
    return null;
  }
}

function writeDraft(goals) {
  try { localStorage.setItem(draftKey, JSON.stringify(goals)); } catch { /* storage unavailable */ }
}

function clearDraft() {
  try { localStorage.removeItem(draftKey); } catch { /* storage unavailable */ }
}

function becomeGuest(message) {
  guest = true;
  saveButton.textContent = 'Sign in to save';
  show(message, 'info');
}

function updatePlan() {
  const goals = read();
  const budget = Number(goals.budget);
  document.querySelector('#plan-budget').innerHTML = goals.budget && budget > 0
    ? `${dollars.format(budget)} a week works out to about <strong>${dollars.format(budget / MEALS_PER_WEEK)} per meal</strong> for two meals a day.`
    : 'Add a weekly budget to see what you can spend per meal.';
  const food = [goals.nutrition, ...goals.diet].filter(Boolean).map(label => label.toLowerCase());
  document.querySelector('#plan-food').textContent = food.length ? `Food: ${food.join(', ')}.` : 'No food preferences yet.';
  const modes = goals.travel.map(label => label.toLowerCase()).join(', ');
  document.querySelector('#plan-travel').textContent = goals.trip
    ? `Up to ${goals.trip} minutes${modes ? ` by ${modes}` : ''}.`
    : modes ? `Getting there by ${modes}. No trip limit yet.` : 'No trip limit yet.';
  const filters = goalFilters(goals);
  document.querySelector('#plan-filter').textContent = filters.active
    ? `Find food will show ${filters.used.join(', ')}.${filters.unchecked.length ? ` It can't check ${filters.unchecked.join(', ')} yet, since menus don't list it.` : ''}`
    : 'Pick a budget, a diet or a walking limit and Find food will filter by it.';
}

async function load() {
  const draft = readDraft();
  try {
    const response = await fetch('/api/goals', { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      if (draft) fill(draft);
      becomeGuest('Sign in to save these goals to your account.');
    } else if (!response.ok) {
      show(data.error || 'We couldn’t load your saved goals. You can still edit and try saving.', 'error');
    } else if (data.goals) {
      fill(data.goals);
      show(`Saved to your account · last updated ${when.format(new Date(data.updatedAt))}.`, 'info');
    } else if (draft) {
      fill(draft);
      show('These are the goals you set before signing in. Save them to keep them in your account.', 'info');
    } else {
      show('Set your goals, then save them to your account.', 'info');
    }
  } catch {
    if (draft) fill(draft);
    show('We couldn’t reach your account. You can still preview a plan.', 'error');
  }
  updatePlan();
}

form.addEventListener('input', () => {
  updatePlan();
  if (guest) writeDraft(read());
  if (!guest && status.dataset.kind === 'success') show('You have unsaved changes.', 'info');
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const goals = read();

  if (guest) {
    writeDraft(goals);
    openAuth({ message: 'Sign in to save your goals.' });
    return;
  }

  saveButton.disabled = true;
  show('Saving…', 'info');
  try {
    const response = await fetch('/api/goals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(goals),
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      writeDraft(goals);
      becomeGuest('You’ve been signed out. Sign in again to save. Your choices are kept.');
      return;
    }
    if (!response.ok) throw new Error(data.error || 'We couldn’t save your goals. Your choices are still here, so try again.');
    fill(data.goals);
    clearDraft();
    updatePlan();
    show('Goals saved to your account.', 'success');
  } catch (error) {
    // Leave every input as the student entered it so nothing is lost.
    show(error instanceof TypeError ? 'We couldn’t reach the server. Your choices are still here, so try again.' : error.message, 'error');
  } finally {
    saveButton.disabled = false;
  }
});

document.querySelector('#goals-clear').addEventListener('click', () => {
  form.reset();
  updatePlan();
  if (guest) writeDraft(read());
  else show('Cleared. Save to keep it that way.', 'info');
});

updatePlan();
load();
