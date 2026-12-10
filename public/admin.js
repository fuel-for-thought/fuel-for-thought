import { addTrashButton } from './delete-control.js';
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

function tableHeaders() {
  const users = view === 'users';
  const sort = search.elements.sort.value;
  const columns = users
    ? [['Username', 'name'], ['UH email'], ['Role'], ['Joined', 'date']]
    : [['Type'], ['Post or thread'], ['Author'], ['Place'], ['Content'], ['Photos'], ['Published', 'date'], ['Actions']];
  table.dataset.view = users ? 'users' : 'activity';
  table.setAttribute('aria-label', users ? 'Users' : 'Posts and comments');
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
  search.elements.sort.value = params.get('sort') || 'newest';
  if (!search.elements.sort.value) search.elements.sort.value = 'newest';

  document.querySelector('#admin-name-sort').disabled = view !== 'users';
  if (view !== 'users' && search.elements.sort.value === 'name') search.elements.sort.value = 'newest';
  if (view === 'activity') {
    search.elements.user.disabled = false;
    search.elements.user.value = accountId || '';
    search.elements.kind.disabled = false;
    search.elements.kind.value = params.get('kind') || 'all';
    document.querySelector('#admin-kind-label').hidden = false;
  }

  search.elements.q.placeholder = view === 'users' ? 'Username or UH email' : 'Meal, place, author, or text';
  const current = view === 'activity' ? 'Users' : view[0].toUpperCase() + view.slice(1);
  for (const tab of document.querySelectorAll('.admin-nav a')) {
    if (tab.textContent === current) tab.setAttribute('aria-current', 'page');
  }
  for (const select of search.querySelectorAll('select')) select.addEventListener('change', () => search.requestSubmit());
}

async function load() {
  try {
    const { account, items, hasNext } = await requestJson('/api/admin?' + params.toString());
    showOptions();
    status.hidden = true;
    workspace.hidden = false;
    if (account) showAccount(account);
    resultsStatus.tabIndex = -1;
    resultsStatus.textContent = items.length ? '' : 'No matches found.';
    tableHeaders();
    results.replaceChildren(...items.map(view === 'users' ? userRow : activityRow));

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
