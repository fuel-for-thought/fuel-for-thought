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

async function request(path, input) {
  const options = { cache: 'no-store' };
  if (input) Object.assign(options, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The request failed. Please try again.');
  return data;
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

function showSavedPost(post) {
  const card = document.createElement('article');
  card.className = 'post';
  const title = document.createElement('h3');
  title.textContent = post.title;
  const author = document.createElement('small');
  author.textContent = post.author_name;
  const body = document.createElement('p');
  body.textContent = post.body;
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
  const photo = document.createElement('img');
  photo.className = 'discussion-photo';
  photo.src = post.photo;
  photo.alt = '';
  photo.loading = 'lazy';
  card.append(title, author, photo, body, remove);
  savedPosts.append(card);
}

async function loadSavedPosts() {
  try {
    const { posts } = await request('/api/profile');
    savedStatus.textContent = posts.length ? '' : 'You haven’t saved any posts yet.';
    for (const post of posts) showSavedPost(post);
  } catch (error) {
    savedStatus.textContent = error.message;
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

    edit.elements.username.value = user.name;
    document.querySelector('#profile-email').textContent = user.email;
    showAvatar(user);
    status.hidden = true;
    account.hidden = false;
    await loadSavedPosts();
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

loadProfile();
