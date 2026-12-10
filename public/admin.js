import { icons } from './icons.js';
import { REPORT_REASONS } from './report-reasons.js';
import { addTrashButton, confirmAction } from './delete-control.js';
import { requestJson } from './json-request.js';
import { postPhotoUrl, postUrl } from './review-card.js';

const status = document.querySelector('#admin-status');
const signIn = document.querySelector('#admin-signin');
const workspace = document.querySelector('#admin-workspace');
const search = document.querySelector('#admin-search-form');
const accountPanel = document.querySelector('#admin-user');
const resultsStatus = document.querySelector('#admin-results-status');
const results = document.querySelector('#admin-results');
const heading = document.querySelector('#admin-table-heading');
const table = document.querySelector('#admin-table');
const pagination = document.querySelector('.admin-pagination');
const params = new URLSearchParams(location.search);
const view = params.get('view') || 'users';
const accountId = params.get('user');
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function link(text, href) {
  const node = document.createElement('a');
  node.href = href;
  node.textContent = text;
  return node;
}

function date(value) {
  const node = document.createElement('time');
  node.dateTime = value;
  node.textContent = dates.format(new Date(value));
  return node;
}

function userUrl(id) {
  return '/admin?view=activity&user=' + encodeURIComponent(id);
}

function cell(row, value, { rowHeading = false, className = '' } = {}) {
  const node = document.createElement(rowHeading ? 'th' : 'td');
  if (rowHeading) node.scope = 'row';
  if (className) node.className = className;
  node.append(value);
  row.append(node);
  return node;
}

const messages = view === 'messages';
const reports = view === 'reports';
const money = cents => '$' + (cents / 100).toFixed(2);
const KIND_LABELS = { price: 'Price changed', 'new-item': 'Missing item', other: 'Something else' };

function tableHeaders() {
  const users = view === 'users';
  const sort = search.elements.sort.value;
  const columns = reports
    ? [['Reported', 'date'], ['Post or comment'], ['Reason'], ['Report details'], ['Reported by'], ['Status'], ['Actions']]
    : messages
    ? [['Received', 'date'], ['About'], ['What they told us'], ['From'], ['Add to the menu']]
    : users
      ? [['Username', 'name'], ['UH email'], ['Role'], ['Joined', 'date'], ['Status'], ['Actions']]
      : [['Type'], ['Post or thread'], ['Author'], ['Place'], ['Content'], ['Photos'], ['Published', 'date'], ['Actions']];
  table.dataset.view = reports ? 'reports' : messages ? 'messages' : users ? 'users' : 'activity';
  table.setAttribute('aria-label', reports ? 'Content reports' : messages ? 'Contact us messages' : users ? 'Users' : 'Posts and comments');
  for (const [label, sortable] of columns) {
    const header = document.createElement('th');
    header.scope = 'col';
    if (!sortable) {
      header.textContent = label;
    } else {
      const query = new URLSearchParams(params);
      query.delete('page');
      const dateSort = sortable === 'date';
      const active = dateSort ? sort !== 'name' : sort === 'name';
      const next = dateSort ? (sort === 'newest' ? 'oldest' : 'newest') : 'name';
      query.set('sort', next);
      const title = link(label, '/admin?' + query.toString());
      if (active) header.setAttribute('aria-sort', dateSort && sort === 'newest' ? 'descending' : 'ascending');
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = active ? (dateSort && sort === 'newest' ? ' ↓' : ' ↑') : ' ↕';
      title.append(arrow);
      header.append(title);
    }
    heading.append(header);
  }
}

function userRow(user) {
  const row = document.createElement('tr');
  cell(row, link(user.name, userUrl(user.id)), { rowHeading: true });
  cell(row, user.email);
  cell(row, user.is_admin ? 'Admin' : 'Student');
  cell(row, date(user.created_at), { className: 'admin-table-date' });
  cell(row, user.banned_at ? 'Banned' : 'Active');
  const actions = cell(row, '');
  if (user.is_admin) {
    actions.textContent = '—';
    return row;
  }
  actions.classList.add('admin-user-actions');
  const banned = Boolean(user.banned_at);
  const actionLabels = [banned ? 'Unban user' : 'Ban user', 'Delete user'];
  for (const label of actionLabels) {
    const button = document.createElement('button');
    button.type = 'button';
    const deleting = label === 'Delete user';
    button.className = 'admin-user-action';
    button.title = label;
    button.setAttribute('aria-label', `${label}: ${user.name}`);
    button.innerHTML = deleting ? icons.trash : banned ? icons.unlock : icons.lock;
    button.addEventListener('click', async () => {
      const description = deleting
        ? `Permanently delete ${user.name} and their posts, comments, and account data?`
        : banned ? `Allow ${user.name} to sign in again?` : `Sign out ${user.name} and block future sign-ins?`;
      if (!await confirmAction(label, description)) return;
      const buttons = actions.querySelectorAll('button');
      buttons.forEach(control => { control.disabled = true; });
      try {
        const action = deleting ? 'delete-user' : banned ? 'unban-user' : 'ban-user';
        await requestJson('/api/admin', { action, id: user.id });
        if (deleting) row.remove();
        else row.replaceWith(userRow({ ...user, banned_at: banned ? null : new Date().toISOString() }));
        resultsStatus.textContent = deleting ? 'User deleted.' : banned ? 'User unbanned.' : 'User banned.';
      } catch (error) {
        resultsStatus.textContent = error.message;
        buttons.forEach(control => { control.disabled = false; });
      }
    });
    actions.append(button);
  }

  return row;
}

function reportRow(item) {
  const row = document.createElement('tr');
  const isComment = item.comment_id != null;
  const target = link(item.title, postUrl(item.post_id) + (isComment ? '#comment-' + item.comment_id : ''));
  cell(row, date(item.created_at), { className: 'admin-table-date' });
  const content = cell(row, target);
  const context = document.createElement('small');
  context.textContent = [isComment ? 'Comment' : 'Post', item.body].filter(Boolean).join(' · ');
  content.append(context);
  cell(row, REPORT_REASONS.get(item.reason) ?? item.reason);
  cell(row, item.details || '—', { className: 'admin-table-body' });
  cell(row, item.reporter);
  cell(row, item.dismissed_at ? 'Dismissed' : 'Open');
  const actions = cell(row, '', { className: 'admin-report-actions' });
  if (!item.dismissed_at) {
    const dismiss = document.createElement('button');
    dismiss.className = 'review-secondary';
    dismiss.type = 'button';
    dismiss.textContent = 'Dismiss report';
    dismiss.addEventListener('click', async () => {
      dismiss.disabled = true;
      try {
        await requestJson('/api/admin', { action: 'dismiss-report', id: item.id });
        location.reload();
      } catch (error) {
        resultsStatus.textContent = error.message;
        dismiss.disabled = false;
      }
    });
    actions.append(dismiss);
  }
  const deletion = document.createElement('span');
  deletion.className = 'admin-table-actions';
  addTrashButton(deletion, isComment ? 'comment' : 'post', async () => {
    await requestJson('/api/admin', {
      action: 'delete', kind: isComment ? 'comment' : 'post', id: item.comment_id ?? item.post_id,
    });
    location.reload();
  }, resultsStatus);
  actions.append(deletion);
  return row;
}

function photoPreviews(item) {
  if (!item.photo_count) return '—';
  const previews = document.createElement('div');
  previews.className = 'admin-photo-previews';
  for (let index = 0; index < item.photo_count; index += 1) {
    const url = postPhotoUrl(item.post_id, index);
    const full = link('', url);
    full.target = '_blank';
    full.rel = 'noopener';
    full.setAttribute('aria-label', `Open photo ${index + 1} for ${item.title} in a new tab`);
    const photo = document.createElement('img');
    photo.src = url;
    photo.alt = '';
    photo.loading = 'lazy';
    photo.decoding = 'async';
    full.append(photo);
    previews.append(full);
  }
  return previews;
}

function activityRow(item) {
  const row = document.createElement('tr');
  const href = postUrl(item.post_id) + (item.kind === 'comment' ? '#comment-' + item.id : '');
  cell(row, item.kind === 'comment' ? 'Comment' : 'Post');
  cell(row, link(item.title, href), { rowHeading: true });
  cell(row, link(item.author, userUrl(item.author_id)));
  cell(row, item.place || '—');
  cell(row, item.body || '—', { className: 'admin-table-body' });
  cell(row, photoPreviews(item), { className: 'admin-table-photos' });
  cell(row, date(item.created_at), { className: 'admin-table-date' });
  const actions = cell(row, '', { className: 'admin-table-actions' });
  addTrashButton(actions, item.kind, async () => {
    await requestJson('/api/admin', { action: 'delete', kind: item.kind, id: item.id });
    row.remove();
    resultsStatus.textContent = results.children.length ? 'Item deleted.' : 'Item deleted. No more items on this page.';
    resultsStatus.focus();
  }, resultsStatus);
  return row;
}

function field(label, control) {
  const wrapper = document.createElement('label');
  wrapper.append(label, control);
  return wrapper;
}

function actionButton(text, className = 'admin-action') {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  return button;
}

// What the person reported, plus the menu's current price for that item if the place lists it.
function reportDetails(item) {
  const details = document.createElement('div');
  details.className = 'admin-message';
  const lines = [];
  if (item.item_name) lines.push(['Item', item.item_name]);
  if (item.price_cents) lines.push(['Price', money(item.price_cents)]);
  if (item.listed_cents) lines.push(['Listed now', money(item.listed_cents)]);
  for (const [label, value] of lines) {
    const line = document.createElement('p');
    const name = document.createElement('strong');
    name.textContent = label + ': ';
    line.append(name, value);
    details.append(line);
  }
  if (item.message) {
    const note = document.createElement('p');
    note.className = 'admin-message-note';
    note.textContent = item.message;
    details.append(note);
  }
  return details;
}

function placeCell(item) {
  if (item.place) return link(item.place, '/place?slug=' + encodeURIComponent(item.place_slug));
  if (item.place_name) return item.place_name + ' (not listed)';
  return '—';
}

function senderCell(item) {
  const box = document.createElement('div');
  if (item.sender) box.append(link(item.sender, userUrl(item.sender_id)), document.createElement('br'), item.sender_email);
  else if (item.email) box.append(link(item.email, 'mailto:' + item.email));
  else box.append('Anonymous');
  return box;
}

// Open price and item reports get a small form, prefilled from the message, that an admin can fix
// before saving: it adds the item to the place's menu, or updates the price if the place lists it.
function messageActions(item, places, row, cellNode) {
  const statusLine = document.createElement('p');
  statusLine.className = 'admin-action-status';
  statusLine.setAttribute('role', 'status');

  const finish = (text, reopen) => {
    cellNode.replaceChildren();
    const done = document.createElement('p');
    done.className = 'admin-outcome';
    done.textContent = text;
    const again = actionButton('Reopen');
    again.addEventListener('click', () => reopen());
    cellNode.append(done, again, statusLine);
    row.dataset.status = 'done';
  };
  const reopen = async () => {
    try {
      await requestJson('/api/admin', { action: 'reopen', id: item.id });
      row.dataset.status = 'open';
      cellNode.replaceChildren(...openControls());
    } catch (error) {
      statusLine.textContent = error.message;
    }
  };
  const close = async button => {
    button.disabled = true;
    try {
      await requestJson('/api/admin', { action: 'close', id: item.id });
      finish('Marked done', reopen);
    } catch (error) {
      statusLine.textContent = error.message;
      button.disabled = false;
    }
  };

  function openControls() {
    const controls = [];
    if (item.kind !== 'other') {
      const form = document.createElement('form');
      form.className = 'admin-apply';
      const place = document.createElement('select');
      place.name = 'placeSlug';
      place.append(new Option('Choose a listed place', ''), ...places.map(entry => new Option(entry.name, entry.slug)));
      place.value = item.place_slug || '';
      const name = document.createElement('input');
      name.name = 'itemName';
      name.maxLength = 120;
      name.required = true;
      name.value = item.item_name || '';
      const price = document.createElement('input');
      price.name = 'price';
      price.inputMode = 'decimal';
      price.maxLength = 6;
      price.placeholder = 'No price';
      price.value = item.price_cents ? (item.price_cents / 100).toFixed(2) : '';
      const save = document.createElement('button');
      save.type = 'submit';
      save.className = 'button admin-save';
      save.textContent = item.listed_cents ? 'Update price' : 'Add to menu';
      form.append(field('Place', place), field('Item', name), field('Price ($)', price), save);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        save.disabled = true;
        statusLine.textContent = 'Saving…';
        try {
          const { outcome } = await requestJson('/api/admin', {
            action: 'apply', id: item.id, placeSlug: place.value, itemName: name.value, price: price.value.trim() || null,
          });
          finish(outcome, reopen);
          statusLine.textContent = 'Saved. The place page shows it now.';
        } catch (error) {
          statusLine.textContent = error.message;
          save.disabled = false;
        }
      });
      controls.push(form);
      if (!item.place_slug && item.place_name) {
        const hint = document.createElement('p');
        hint.className = 'admin-hint';
        hint.textContent = 'This place isn’t listed yet. Pick it if it is, or add the place to places-data.js first.';
        controls.push(hint);
      }
    }
    const dismiss = actionButton(item.kind === 'other' ? 'Mark done' : 'Mark done without adding');
    dismiss.addEventListener('click', () => close(dismiss));
    controls.push(dismiss, statusLine);
    return controls;
  }

  if (item.status === 'done') {
    finish(item.outcome || 'Done', reopen);
    statusLine.textContent = '';
  } else {
    cellNode.append(...openControls());
  }
}

function messageRow(item, places) {
  const row = document.createElement('tr');
  row.dataset.status = item.status;
  cell(row, date(item.created_at), { className: 'admin-table-date' });
  const about = document.createElement('div');
  const kind = document.createElement('strong');
  kind.textContent = KIND_LABELS[item.kind] || item.kind;
  about.append(kind, document.createElement('br'), placeCell(item));
  cell(row, about, { rowHeading: true });
  cell(row, reportDetails(item), { className: 'admin-table-body' });
  cell(row, senderCell(item));
  const actions = cell(row, '', { className: 'admin-table-actions admin-message-actions' });
  messageActions(item, places, row, actions);
  return row;
}

function showAccount(account) {
  const name = document.createElement('h2');
  name.textContent = account.name;
  const details = document.createElement('p');
  details.append(account.email, ' · Joined ', date(account.created_at));
  accountPanel.append(link('Back to users', '/admin'), name, details);
  accountPanel.hidden = false;
}

function pageLink(text, next) {
  const query = new URLSearchParams(params);
  query.set('page', next);
  return link(text, '/admin?' + query.toString());
}

function showOptions() {
  search.elements.view.value = view;
  search.elements.q.value = params.get('q') || '';
  search.elements.sort.value = params.get('sort') || (reports ? 'oldest' : 'newest');
  if (!search.elements.sort.value) search.elements.sort.value = 'newest';

  document.querySelector('#admin-name-sort').disabled = view !== 'users';
  if (messages || reports) {
    if (reports) search.elements.status.querySelector('[value="done"]').textContent = 'Dismissed';
    search.elements.status.disabled = false;
    search.elements.status.value = params.get('status') || 'open';
    document.querySelector('#admin-status-label').hidden = false;
  }
  if (view !== 'users' && search.elements.sort.value === 'name') search.elements.sort.value = 'newest';
  if (view === 'activity') {
    search.elements.user.disabled = false;
    search.elements.user.value = accountId || '';
    search.elements.kind.disabled = false;
    search.elements.kind.value = params.get('kind') || 'all';
    document.querySelector('#admin-kind-label').hidden = false;
  }

  search.elements.q.placeholder = view === 'users' ? 'Username or UH email' : messages ? 'Place, item, message, or sender' : reports ? 'Post, report reason, or reporter' : 'Meal, place, author, or text';
  const current = view === 'activity' ? 'Users' : view[0].toUpperCase() + view.slice(1);
  for (const tab of document.querySelectorAll('.admin-nav a')) {
    if (tab.firstChild.textContent.trim() === current) tab.setAttribute('aria-current', 'page');
  }
  for (const select of search.querySelectorAll('select')) select.addEventListener('change', () => search.requestSubmit());
}

async function load() {
  try {
    const { account, items, hasNext, places, open } = await requestJson('/api/admin?' + params.toString());
    showOptions();
    status.hidden = true;
    workspace.hidden = false;
    if (account) showAccount(account);
    resultsStatus.tabIndex = -1;
    resultsStatus.textContent = items.length ? '' : reports && !params.get('q') ? 'No reports here.' : messages && !params.get('q') ? 'No messages here.' : 'No matches found.';
    if (messages && open) {
      const count = document.querySelector('#admin-open-count');
      count.textContent = open;
      count.setAttribute('aria-label', `${open} open`);
      count.hidden = false;
    }
    tableHeaders();
    results.replaceChildren(...items.map(item => (reports ? reportRow(item) : messages ? messageRow(item, places) : view === 'users' ? userRow(item) : activityRow(item))));

    const current = Number(params.get('page') || '1');
    if (current > 1) pagination.append(pageLink('Previous page', current - 1));
    if (hasNext) pagination.append(pageLink('Next page', current + 1));
    pagination.hidden = !pagination.children.length;
  } catch (error) {
    status.textContent = error.message;
    signIn.hidden = error.status !== 401;
  }
}

load();
