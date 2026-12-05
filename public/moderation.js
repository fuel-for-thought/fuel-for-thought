// Moderation page: posts that automatic review didn't approve wait here for a moderator.
const queue = document.querySelector('#moderation-queue');
const status = document.querySelector('#moderation-status');

const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function card(post) {
  const article = document.createElement('article');
  article.className = 'post moderation-item';
  const title = document.createElement('h2');
  title.textContent = post.title;
  const meta = document.createElement('small');
  meta.textContent = `${post.author_name} · ${post.author_email} · ${dateFormat.format(new Date(post.created_at))}`;
  const body = document.createElement('p');
  body.textContent = post.body;
  article.append(title, meta, body);
  if (post.review_note) {
    const note = document.createElement('p');
    note.className = 'review-badge';
    note.textContent = post.review_note;
    article.append(note);
  }

  const actions = document.createElement('div');
  actions.className = 'moderation-actions';
  const reason = document.createElement('input');
  reason.type = 'text';
  reason.maxLength = 300;
  reason.placeholder = 'Note to the author (optional)';
  reason.setAttribute('aria-label', `Note to ${post.author_name} about “${post.title}”`);
  const approve = document.createElement('button');
  approve.type = 'button';
  approve.className = 'button';
  approve.textContent = 'Approve';
  const reject = document.createElement('button');
  reject.type = 'button';
  reject.className = 'dialog-cancel';
  reject.textContent = 'Reject';
  const result = document.createElement('small');
  result.setAttribute('role', 'status');
  actions.append(reason, approve, reject);
  article.append(actions, result);

  async function decide(decision) {
    approve.disabled = reject.disabled = true;
    result.textContent = 'Saving…';
    try {
      const response = await fetch('/api/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: post.id, decision, note: reason.value }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'That didn’t save. Try again.');
      result.textContent = decision === 'approve' ? 'Approved. It’s now on Community.' : 'Rejected. Only the author can see it, with your note.';
      actions.remove();
      article.classList.add('is-reviewed');
      updateCount();
    } catch (error) {
      result.textContent = error.message;
      approve.disabled = reject.disabled = false;
    }
  }
  approve.addEventListener('click', () => decide('approve'));
  reject.addEventListener('click', () => decide('reject'));
  return article;
}

function updateCount() {
  const left = queue.querySelectorAll('.moderation-item:not(.is-reviewed)').length;
  status.textContent = left ? `${left} ${left === 1 ? 'post is' : 'posts are'} waiting for review.` : 'Nothing waiting. New posts that need a person will show up here.';
}

async function load() {
  try {
    const response = await fetch('/api/moderation', { cache: 'no-store' });
    if (response.status === 401) {
      status.innerHTML = '<a href="/sign-in?next=%2Fmoderation">Sign in</a> with a moderator account to review posts.';
      return;
    }
    if (response.status === 403) {
      status.textContent = 'Only moderators can review posts. Ask your team to add your UH email to MODERATOR_EMAILS.';
      return;
    }
    if (!response.ok) throw new Error();
    const { posts } = await response.json();
    queue.replaceChildren(...posts.map(card));
    updateCount();
  } catch {
    status.textContent = 'Posts to review couldn’t load. Try refreshing.';
  }
}

if (queue) load();
