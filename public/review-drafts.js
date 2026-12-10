import { requestJson } from './json-request.js';

export function draftLabel({ place, meal }) {
  const location = place?.trim().replace(/^@\s*/, '');
  const order = meal?.trim();
  return order && location ? `${order} at ${location}` : order || location || 'Untitled review';
}

export function setupReviewDrafts(form, { photos, refreshFields, signIn }) {
  const details = form.querySelector('#review-drafts');
  const list = form.querySelector('#review-drafts-list');
  const listStatus = form.querySelector('#review-drafts-status');
  const status = form.querySelector('#post-status');
  const save = form.querySelector('#review-save-draft');
  const blank = form.querySelector('#review-new-draft');
  const publish = form.querySelector('[type="submit"]');
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  let id = null;
  let changing = false;
  let publishing = false;
  let requestVersion = 0;

  function readFields() {
    const fields = new FormData(form);
    return { ...Object.fromEntries(fields), tags: fields.getAll('tags'), photos: photos.read() };
  }

  let savedFields = JSON.stringify(readFields());

  function canReplace() {
    return JSON.stringify(readFields()) === savedFields || window.confirm('Switch reviews and discard unsaved changes?');
  }

  function fill(draft) {
    form.reset();
    id = draft?.id ?? null;
    const fields = draft?.fields ?? {};
    for (const control of form.elements) {
      if (!control.name) continue;
      if (control.type === 'radio') control.checked = fields[control.name] === control.value;
      else if (control.type === 'checkbox') control.checked = fields.tags?.includes(control.value) ?? false;
      else if (control.name in fields) control.value = fields[control.name];
    }
    photos.load(fields.photos);
    savedFields = JSON.stringify(readFields());
    save.textContent = id == null ? 'Save draft' : 'Update draft';
    refreshFields();
  }

  function setControls() {
    save.disabled = blank.disabled = changing || publishing;
    publish.disabled = changing || publishing;
    for (const button of list.querySelectorAll('button')) button.disabled = changing || publishing;
  }

  function showError(error, target) {
    target.textContent = error.message;
    if (error.status === 401 && !form.hidden) signIn();
  }

  function renderDraft(draft) {
    const row = document.createElement('li');
    const info = document.createElement('div');
    const open = document.createElement('button');
    const time = document.createElement('small');
    const remove = document.createElement('button');
    const label = draftLabel(draft.fields);
    open.type = remove.type = 'button';
    open.className = 'review-draft-open';
    remove.className = 'review-draft-remove';
    open.textContent = label;
    time.textContent = dates.format(new Date(draft.updated_at));
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete draft ${label}`);
    open.addEventListener('click', () => change(async () => {
      if (draft.id !== id) {
        if (!canReplace()) return;
        const { draft: saved } = await requestJson('/api/post-drafts?id=' + draft.id);
        fill(saved);
      }
      details.open = false;
      form.elements.place.focus();
      status.textContent = 'Saved draft opened.';
    }, listStatus));
    remove.addEventListener('click', () => change(async () => {
      if (!window.confirm(`Delete the saved draft “${label}”?`)) return;
      await requestJson('/api/post-drafts', { action: 'delete', id: draft.id });
      if (id === draft.id) {
        id = null;
        save.textContent = 'Save draft';
      }
      await refreshList();
      status.textContent = 'Draft deleted.';
      details.querySelector('summary').focus();
    }, listStatus));
    info.append(open, time);
    row.append(info, remove);
    return row;
  }

  async function refreshList() {
    const version = ++requestVersion;
    list.replaceChildren();
    listStatus.textContent = 'Loading drafts…';
    try {
      const { drafts } = await requestJson('/api/post-drafts');
      if (version !== requestVersion) return;
      list.replaceChildren(...drafts.map(renderDraft));
      listStatus.textContent = drafts.length ? '' : 'You haven’t saved any drafts yet.';
      setControls();
    } catch (error) {
      if (version === requestVersion) showError(error, listStatus);
    }
  }

  async function change(action, target = status) {
    if (changing || publishing) return;
    changing = true;
    setControls();
    try {
      await action();
    } catch (error) {
      showError(error, target);
    } finally {
      changing = false;
      setControls();
    }
  }

  details.addEventListener('toggle', () => {
    if (details.open) refreshList();
  });

  save.addEventListener('click', () => change(async () => {
    if (!photos.checkReady()) return;
    const fields = readFields();
    status.textContent = 'Saving draft…';
    const { draft } = await requestJson('/api/post-drafts', { action: 'save', id, fields });
    id = draft.id;
    savedFields = JSON.stringify(fields);
    save.textContent = 'Update draft';
    status.textContent = 'Draft saved. You can reopen it under Saved drafts.';
    if (details.open) await refreshList();
  }));

  blank.addEventListener('click', () => {
    if (!canReplace()) return;
    fill();
    details.open = false;
    status.textContent = '';
    form.elements.place.focus();
  });

  return {
    id: () => id,
    load: fill,
    setPublishing(value) {
      publishing = value;
      setControls();
    },
    clearPublished() {
      fill();
      details.open = false;
      list.replaceChildren();
    },
  };
}
