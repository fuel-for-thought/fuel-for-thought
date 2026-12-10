import { addReportButton } from './report-control.js';
import { addHelpfulVote, updateHelpfulVote } from './helpful-vote.js';
import { addTrashButton } from './delete-control.js';
import { loadPopular } from './popular.js';
import { setupPostPhotos } from './post-photos.js';
import { openAuth } from './auth-form.js';
import { requestJson } from './json-request.js';
import { fillPostCard, postUrl } from './review-card.js';

const id = new URLSearchParams(location.search).get('id');
const endpoint = '/api/post?id=' + encodeURIComponent(id ?? '');
const status = document.querySelector('#post-page-status');
const card = document.querySelector('#post-page-card');
const section = document.querySelector('#post-comments');
const comments = document.querySelector('#comments-list');
const commentsHeading = document.querySelector('#post-comments-heading');
const actionsStatus = document.querySelector('#post-comment-actions-status');
const empty = document.querySelector('#comments-empty');
const signIn = document.querySelector('#comment-signin');
const form = document.querySelector('#comment-form');
const commentStatus = document.querySelector('#comment-status');
const legacyEdit = document.querySelector('#legacy-edit');
const legacyStatus = document.querySelector('#legacy-edit-status');
const legacyPhotos = setupPostPhotos(legacyEdit);
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function showComment(comment) {
  const item = document.createElement('article');
  item.className = 'post-comment';
  item.id = 'comment-' + comment.id;
  item.tabIndex = -1;
  const author = document.createElement('strong');
  author.textContent = comment.author_name;
  const when = document.createElement('time');
  when.dateTime = comment.created_at;
  when.textContent = dates.format(new Date(comment.created_at));
  const text = document.createElement('p');
  text.textContent = comment.body;
  const byline = document.createElement('header');
  byline.append(author, when);
  item.append(byline, text);
  if (comment.own) {
    addTrashButton(item, 'comment', async () => {
      await requestJson(endpoint, { action: 'delete-comment', commentId: comment.id });
      item.remove();
      empty.hidden = Boolean(comments.children.length);
      actionsStatus.textContent = 'Comment deleted.';
      commentsHeading.focus({ preventScroll: true });
    }, actionsStatus);
  }
  addReportButton(item, 'comment', comment.id);
  comments.append(item);
  empty.hidden = true;
}

function showSignedIn(signedIn) {
  form.hidden = !signedIn;
  signIn.hidden = signedIn;
}

function signInForComment() {
  openAuth({
    message: 'Sign in to join the discussion.',
    afterSignIn: async () => {
      try {
        const { post, comments: updated } = await requestJson(endpoint);
        updateHelpfulVote(card, post);
        comments.replaceChildren();
        empty.hidden = Boolean(updated.length);
        updated.forEach(showComment);
      } catch (error) {
        actionsStatus.textContent = error.message;
      }
      showSignedIn(true);
      form.elements.body.focus();
    },
  });
}

signIn.addEventListener('click', signInForComment);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = event.submitter;
  button.disabled = true;
  commentStatus.textContent = 'Posting…';
  try {
    const { comment } = await requestJson(endpoint, { action: 'comment', body: form.elements.body.value });
    form.reset();
    showComment(comment);
    commentStatus.textContent = 'Comment posted.';
  } catch (error) {
    commentStatus.textContent = error.message;
    if (error.status === 401) signInForComment();
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#legacy-edit-cancel').addEventListener('click', () => {
  legacyEdit.hidden = true;
  card.querySelector('.post-edit').focus();
});

legacyEdit.addEventListener('submit', async event => {
  event.preventDefault();
  if (!legacyPhotos.checkReady()) return;
  event.submitter.disabled = true;
  legacyStatus.textContent = 'Saving…';
  try {
    await requestJson(endpoint, { action: 'edit', ...Object.fromEntries(new FormData(legacyEdit)), photos: legacyPhotos.read() });
    location.href = '/post?id=' + encodeURIComponent(id);
  } catch (error) {
    legacyStatus.textContent = error.message;
    event.submitter.disabled = false;
  }
});

function showSimilar(posts) {
  const list = document.querySelector('#similar-list');
  for (const post of posts) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = postUrl(post.id);
    const title = document.createElement('strong');
    title.textContent = post.meal ?? post.title;
    link.append(title);
    if (post.place) {
      const place = document.createElement('small');
      place.textContent = post.place;
      link.append(place);
    }
    item.append(link);
    list.append(item);
  }
  document.querySelector('#similar-heading').textContent = posts.length ? 'See similar' : 'No similar posts yet';
  document.querySelector('#similar-posts').hidden = false;
}

async function load() {
  try {
    const { post, comments: existing, similar, signedIn } = await requestJson(endpoint);
    document.title = `${post.title} | Fuel for Thought`;
    fillPostCard(card, post, 'h1', false);
    const actions = document.createElement('div');
    actions.className = 'post-card-actions';
    addHelpfulVote(actions, post, () => location.reload());
    card.append(actions);
    addReportButton(card, 'post', post.id);
    if (post.own) {
      const edit = document.createElement(post.review ? 'a' : 'button');
      edit.className = 'review-secondary post-edit';
      edit.textContent = 'Edit post';
      if (post.review) edit.href = '/community?edit=' + encodeURIComponent(post.id);
      else {
        edit.type = 'button';
        edit.addEventListener('click', async () => {
          edit.disabled = true;
          try {
            const { post: current, photos } = await requestJson(endpoint + '&edit=1');
            legacyEdit.elements.title.value = current.title;
            legacyEdit.elements.body.value = current.body;
            legacyPhotos.load(photos);
            legacyStatus.textContent = '';
            legacyEdit.hidden = false;
            legacyEdit.elements.title.focus();
          } catch (error) {
            status.textContent = error.message;
            status.hidden = false;
          } finally {
            edit.disabled = false;
          }
        });
      }
      actions.append(edit);
      if (!post.review) {
        const upgrade = document.createElement('a');
        upgrade.className = 'review-secondary post-edit';
        upgrade.href = '/community?edit=' + encodeURIComponent(post.id);
        upgrade.textContent = 'Add review details';
        actions.append(upgrade);
      }
      if (!post.review && new URLSearchParams(location.search).has('edit')) edit.click();
    }
    card.hidden = false;
    status.hidden = true;
    existing.forEach(showComment);
    showSimilar(similar);
    loadPopular(document.querySelector('[data-popular]'), post.id);
    section.hidden = false;
    showSignedIn(signedIn);
    if (/^#comment-\d+$/.test(location.hash)) {
      const target = document.getElementById(location.hash.slice(1));
      target?.focus();
      target?.scrollIntoView({ block: 'center' });
    }
  } catch (error) {
    status.textContent = error.message;
  }
}

load();
