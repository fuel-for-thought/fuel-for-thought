const search = document.querySelector('#search');

if (search) {
  const filters = Array.from(document.querySelectorAll('.filters button'));
  const feed = document.querySelector('#posts');
  const feedStatus = document.querySelector('#feed-status');
  const newPost = document.querySelector('#new-post');
  const form = document.querySelector('#post-form');
  const status = document.querySelector('#post-status');
  const publish = form.querySelector('[type="submit"]');
  const empty = document.querySelector('#empty');

  function updateFeed() {
    const posts = Array.from(feed.querySelectorAll('.post'));
    const query = search.value.trim().toLowerCase();
    const selected = filters.filter(button => button.getAttribute('aria-pressed') === 'true')
      .map(button => button.textContent);
    for (const post of posts) {
      const matchesText = post.textContent.toLowerCase().includes(query);
      const tags = post.dataset.tags.split('|');
      post.hidden = !matchesText || !selected.every(tag => tags.includes(tag));
    }
    empty.hidden = posts.some(post => !post.hidden);
  }

  function addSaveButton(card, post) {
    const button = document.createElement('button');
    const message = document.createElement('small');
    message.setAttribute('role', 'status');
    button.type = 'button';
    button.className = 'bookmark-button';

    function showSaved(saved) {
      button.textContent = saved ? 'Saved' : 'Save post';
      button.setAttribute('aria-pressed', String(saved));
    }

    showSaved(Boolean(post.saved));
    button.addEventListener('click', async () => {
      button.disabled = true;
      message.textContent = '';
      try {
        const response = await fetch('/api/saved-posts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: post.id, saved: button.getAttribute('aria-pressed') !== 'true' }),
        });
        if (response.status === 401) {
          const signIn = document.createElement('a');
          signIn.href = '/sign-in?next=%2Fcommunity';
          signIn.textContent = 'Sign in to save posts.';
          message.replaceChildren(signIn);
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not update saved posts.');
        showSaved(result.saved);
      } catch (error) {
        message.textContent = error.message;
      } finally {
        button.disabled = false;
      }
    });
    card.append(button, message);
  }

  function showPost(post) {
    const selector = '[data-saved-post]';
    if (Array.from(feed.querySelectorAll(selector)).some(card => card.dataset.savedPost === String(post.id))) return;

    const card = document.createElement('article');
    card.className = 'post';
    card.dataset.savedPost = post.id;
    card.dataset.tags = '';

    const title = document.createElement('h2');
    title.textContent = post.title;
    const author = document.createElement('small');
    author.textContent = post.author_name;
    const body = document.createElement('p');
    body.textContent = post.body;
    card.append(title, author, body);
    // Only the author sees their own posts that are waiting for review or were not approved.
    if (post.status && post.status !== 'approved') {
      card.classList.add('is-unpublished');
      const badge = document.createElement('p');
      badge.className = 'review-badge';
      badge.dataset.status = post.status;
      badge.textContent = post.status === 'pending'
        ? 'Waiting for approval. Only you can see this post for now.'
        : `Not approved${post.review_note ? `: ${post.review_note}` : '.'}`;
      card.append(badge);
    } else {
      addSaveButton(card, post);
    }
    feed.prepend(card);
  }

  async function loadPosts() {
    try {
      const response = await fetch('/api/posts');
      if (!response.ok) throw new Error('Could not load Community posts.');
      const { posts } = await response.json();
      for (const post of posts.slice().reverse()) showPost(post);
      updateFeed();
    } catch {
      feedStatus.textContent = 'Saved posts are unavailable right now. Try refreshing.';
    }
  }

  newPost.addEventListener('click', () => {
    form.hidden = !form.hidden;
    newPost.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) form.elements.title.focus();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    publish.disabled = true;
    status.textContent = 'Publishing…';

    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });

      if (response.status === 401) {
        const signIn = document.createElement('a');
        signIn.href = '/sign-in?next=%2Fcommunity';
        signIn.textContent = 'Sign in to publish.';
        status.replaceChildren(signIn);
        return;
      }

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not publish your post.');

      showPost(data.post);
      feed.querySelector(`[data-saved-post="${CSS.escape(String(data.post.id))}"]`)?.classList.add('is-new');
      form.reset();
      search.value = '';
      for (const filter of filters) filter.setAttribute('aria-pressed', 'false');
      updateFeed();
      status.textContent = data.post.status === 'approved'
        ? 'Post published.'
        : 'Thanks! A moderator will check your post before other students see it.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      publish.disabled = false;
    }
  });

  loadPosts();
  // Moderators get a link to the review queue with the number of posts waiting.
  fetch('/api/moderation', { cache: 'no-store' }).then(async response => {
    if (!response.ok) return;
    const { posts } = await response.json();
    const link = document.querySelector('#moderation-link');
    link.textContent = posts.length ? `Review posts (${posts.length} waiting)` : 'Review posts (none waiting)';
    link.hidden = false;
  }).catch(() => {});
  search.addEventListener('input', updateFeed);
  for (const button of filters) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') === 'false'));
      updateFeed();
    });
  }
}
