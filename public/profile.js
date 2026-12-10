import { addTrashButton } from './delete-control.js';
import { fillPostCard, postUrl } from './review-card.js';
import { requestJson as request } from './json-request.js';
import { draftLabel } from './review-drafts.js';

const status = document.querySelector('#profile-status');
const guest = document.querySelector('#profile-guest');
const account = document.querySelector('#profile-account');
const edit = document.querySelector('#profile-edit');
const deleteForm = document.querySelector('#profile-delete');
const deleteDialog = document.querySelector('#profile-delete-dialog');
const openDelete = document.querySelector('#profile-open-delete');
const cancelDelete = document.querySelector('#profile-cancel-delete');
const deleteStatus = document.querySelector('#profile-delete-status');
const savedStatus = document.querySelector('#profile-saved-status');
const savedPosts = document.querySelector('#profile-saved-posts');
const ownHeading = document.querySelector('#profile-own-heading');
const ownStatus = document.querySelector('#profile-own-status');
const ownPosts = document.querySelector('#profile-own-posts');

const commentsHeading = document.querySelector('#profile-comments-heading');
const commentsStatus = document.querySelector('#profile-comments-status');
const commentList = document.querySelector('#profile-comments-list');
const commentDates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const options = [...document.querySelectorAll('.profile-options a[href^="#"]')];
const sections = [...document.querySelectorAll('[data-profile-section]')];
const draftStatus = document.querySelector('#profile-drafts-status');
const draftList = document.querySelector('#profile-drafts-list');

function selectSection() {
  const section = sections.find(item => '#' + item.id === location.hash) ?? sections[0];
  for (const item of sections) item.hidden = item !== section;
  for (const link of options) {
    if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

window.addEventListener('hashchange', selectSection);

function itemAction(text, path) {
  const link = document.createElement('a');
  link.className = 'review-secondary';
  link.href = path;
  link.textContent = text;
  return link;
}

function removeButton(text, label, remove) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'profile-delete-link';
  button.textContent = text;
  button.setAttribute('aria-label', label);
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await remove();
    } finally {
      button.disabled = false;
    }
  });
  return button;
}

async function loadDrafts() {
  try {
    const { drafts } = await request('/api/post-drafts');
    draftStatus.textContent = drafts.length ? '' : 'You haven’t saved any drafts yet.';
    for (const draft of drafts) {
      const label = draftLabel(draft.fields);
      const row = document.createElement('article');
      row.className = 'post';
      const title = document.createElement('h3');
      title.textContent = label;
      const actions = document.createElement('div');
      actions.className = 'profile-item-actions';
      actions.append(itemAction('Resume draft', '/community?draft=' + encodeURIComponent(draft.id)),
        removeButton('Delete draft', 'Delete draft ' + label, async () => {
          if (!window.confirm(`Delete the saved draft “${label}”?`)) return;
          try {
            await request('/api/post-drafts', { action: 'delete', id: draft.id });
            row.remove();
            draftStatus.textContent = draftList.children.length ? 'Draft deleted.' : 'You haven’t saved any drafts yet.';
          } catch (error) {
            draftStatus.textContent = error.message;
          }
        }));
      row.append(title, actions);
      draftList.append(row);
    }
  } catch (error) {
    draftStatus.textContent = error.message;
  }
}

async function loadGoalsSummary() {
  const message = document.querySelector('#profile-goals-status');
  const summary = document.querySelector('#profile-goals-summary');
  try {
    const { goals } = await request('/api/goals');
    if (!goals) {
      message.textContent = 'You haven’t saved any goals yet.';
      return;
    }
    message.textContent = '';
    const dollars = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' });
    for (const [label, value] of [
      ['Weekly budget', goals.budget == null ? 'Any budget' : dollars.format(goals.budget)],
      ['Dietary preferences', goals.diet?.join(', ') || 'Any diet'],
      ['Nutrition priority', goals.nutrition || 'Any'],
      ['Travel', goals.travel?.join(', ') || 'Any mode'],
      ['Maximum trip', goals.trip == null ? 'Any distance' : `${goals.trip} min`],
    ]) {
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      summary.append(term, detail);
    }
  } catch (error) {
    message.textContent = error.message;
  }
}

async function loadSavedFood() {
  const message = document.querySelector('#profile-food-status');
  const list = document.querySelector('#profile-food-list');
  function emptyMessage() {
    message.textContent = list.children.length ? '' : 'You haven’t saved any meals or places yet.';
  }
  try {
    const { meals, places } = await request('/api/saved-food');
    for (const [kind, items] of [['place', places], ['meal', meals]]) {
      for (const item of items) {
        const row = document.createElement('article');
        row.className = 'post';
        const title = document.createElement('h4');
        const link = document.createElement('a');
        link.href = '/place?slug=' + encodeURIComponent(item.slug) + (kind === 'meal' ? '#meal-' + item.id : '');
        link.textContent = item.place ? `${item.name} at ${item.place}` : item.name;
        title.append(link);
        row.append(title, removeButton('Remove bookmark', 'Remove bookmark for ' + link.textContent, async () => {
          try {
            await request('/api/saved-food', { kind, id: item.id, saved: false });
            row.remove();
            emptyMessage();
          } catch (error) {
            message.textContent = error.message;
          }
        }));
        list.append(row);
      }
    }
    emptyMessage();
  } catch (error) {
    message.textContent = error.message;
  }
}

function showAvatar(user) {
  const avatar = document.querySelector('#profile-initials');
  if (user.avatar) {
    const picture = document.createElement('img');
    picture.className = 'avatar-picture';
    picture.src = user.avatar;
    picture.alt = '';
    avatar.replaceChildren(picture);
    return;
  }
  avatar.textContent = user.name.trim().split(/\s+/)
    .slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();
}

function postCard(post) {
  const card = document.createElement('article');
  card.className = 'post';
  card.dataset.postId = post.id;
  fillPostCard(card, post, 'h3');
  return card;
}

function showSavedPost(post) {
  const card = postCard(post);
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'bookmark-button';
  remove.textContent = 'Remove bookmark';
  remove.addEventListener('click', async () => {
    remove.disabled = true;
    savedStatus.textContent = '';
    try {
      await request('/api/saved-posts', { postId: post.id, saved: false });
      card.remove();
      if (!savedPosts.children.length) savedStatus.textContent = 'You haven’t saved any posts yet.';
    } catch (error) {
      savedStatus.textContent = error.message;
      remove.disabled = false;
    }
  });
  card.append(remove);
  savedPosts.append(card);
}

function showOwnPost(post) {
  const card = postCard(post);
  addTrashButton(card, 'post', async () => {
    ownStatus.textContent = 'Deleting post…';
    await request('/api/profile', { action: 'delete-post', postId: post.id });
    card.remove();
    savedPosts.querySelector(`[data-post-id="${post.id}"]`)?.remove();
    if (!savedPosts.children.length) savedStatus.textContent = 'You haven’t saved any posts yet.';
    ownStatus.textContent = ownPosts.children.length ? 'Post deleted.' : 'Post deleted. You have no published posts.';
    ownHeading.focus();
  }, ownStatus);
  const actions = document.createElement('div');
  actions.className = 'profile-item-actions';
  const editPath = post.review ? '/community?edit=' + encodeURIComponent(post.id) : postUrl(post.id) + '&edit=1';
  actions.append(itemAction('Edit post', editPath));
  if (!post.review) actions.append(itemAction('Add review details', '/community?edit=' + encodeURIComponent(post.id)));
  card.append(actions);
  ownPosts.append(card);
}

function showOwnComment(comment) {
  const row = document.createElement('article');
  row.className = 'post profile-comment';
  const title = document.createElement('h3');
  const link = document.createElement('a');
  link.href = postUrl(comment.post_id) + '#comment-' + comment.id;
  link.textContent = comment.title;
  title.append(link);
  const time = document.createElement('time');
  time.dateTime = comment.created_at;
  time.textContent = commentDates.format(new Date(comment.created_at));
  const text = document.createElement('p');
  text.textContent = comment.body;
  text.className = 'review-body';
  row.append(title, time, text);
  addTrashButton(row, 'comment', async () => {
    await request('/api' + postUrl(comment.post_id), { action: 'delete-comment', commentId: comment.id });
    row.remove();
    commentsStatus.textContent = commentList.children.length ? 'Comment deleted.' : 'Comment deleted. You have no comments.';
    commentsHeading.focus();
  }, commentsStatus);
  commentList.append(row);
}

async function loadProfilePosts() {
  try {
    const { posts, ownPosts: published, ownComments } = await request('/api/profile');
    savedStatus.textContent = posts.length ? '' : 'You haven’t saved any posts yet.';
    ownStatus.textContent = published.length ? '' : 'You haven’t published any posts yet.';
    for (const post of posts) showSavedPost(post);
    for (const post of published) showOwnPost(post);
    commentsStatus.textContent = ownComments.length ? '' : 'You haven’t posted any comments yet.';
    ownComments.forEach(showOwnComment);
  } catch (error) {
    savedStatus.textContent = error.message;
    ownStatus.textContent = error.message;
    commentsStatus.textContent = error.message;
  }
}

async function loadProfile() {
  try {
    const { user } = await request('/api/auth/me');
    if (!user) {
      status.textContent = 'Sign in to view your profile.';
      guest.hidden = false;
      return;
    }

    document.querySelector('#profile-admin-link').hidden = !user.isAdmin;
    edit.elements.username.value = user.name;
    document.querySelector('#profile-email').textContent = user.email;
    showAvatar(user);
    status.hidden = true;
    account.hidden = false;
    selectSection();
    await Promise.all([loadProfilePosts(), loadDrafts(), loadSavedFood(), loadGoalsSummary()]);
  } catch {
    status.textContent = 'Your profile couldn’t load. Refresh the page to try again.';
  }
}

async function preparePicture(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10_000_000) {
    throw new Error('Choose a JPEG, PNG, or WebP image up to 10 MB.');
  }

  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('That picture couldn’t be opened.');
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const size = Math.min(image.width, image.height);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 256, 256);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    image.close();
  }
}

edit.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  const message = document.querySelector('#profile-edit-status');
  button.disabled = true;
  message.textContent = 'Saving…';
  try {
    const name = edit.elements.username.value.trim();
    const file = edit.elements.picture.files[0];
    const input = { action: 'update', name };
    if (file) input.avatar = await preparePicture(file);
    await request('/api/profile', input);
    location.reload();
  } catch (error) {
    message.textContent = error.message;
    button.disabled = false;
  }
});

openDelete.addEventListener('click', () => deleteDialog.showModal());
cancelDelete.addEventListener('click', () => deleteDialog.close());
deleteDialog.addEventListener('cancel', event => {
  if (cancelDelete.disabled) event.preventDefault();
});
deleteDialog.addEventListener('close', () => {
  deleteForm.reset();
  deleteStatus.textContent = '';
});

deleteForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  cancelDelete.disabled = true;
  deleteStatus.textContent = 'Deleting your account…';
  try {
    await request('/api/profile', { action: 'delete', password: deleteForm.elements.password.value });
    location.assign('/');
  } catch (error) {
    deleteStatus.textContent = error.message;
    button.disabled = false;
    cancelDelete.disabled = false;
  }
});

const passwordForm = document.querySelector('#profile-change-password');
passwordForm.addEventListener('submit', async event => {
  event.preventDefault();
  const { currentPassword, newPassword, confirmation } = Object.fromEntries(new FormData(passwordForm));
  const feedback = document.querySelector('#change-password-status');
  if (newPassword !== confirmation) {
    feedback.textContent = 'The new passwords don’t match.';
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  feedback.textContent = 'Updating password…';
  try {
    await request('/api/profile', { action: 'change-password', currentPassword, newPassword });
    passwordForm.reset();
    feedback.textContent = 'Password updated.';
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

loadProfile();
