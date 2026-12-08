import { openAuth } from './auth-form.js';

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
    addSaveButton(card, post);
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

  function showComposer(visible) {
    form.hidden = !visible;
    newPost.setAttribute('aria-expanded', String(visible));
    if (visible) form.elements.title.focus();
  }

  function requirePostAccount() {
    openAuth({
      message: 'Sign in or create a UH account to share a food find.',
      afterSignIn: () => {
        status.textContent = '';
        showComposer(true);
      },
    });
  }

  newPost.addEventListener('click', async () => {
    if (!form.hidden) return showComposer(false);

    newPost.disabled = true;
    try {
      const response = await fetch('/api/auth/me', { cache: 'no-store' });
      if (!response.ok) throw new Error('Could not check your session.');
      const { user } = await response.json();
      newPost.disabled = false;
      if (user) showComposer(true);
      else {
        newPost.focus();
        requirePostAccount();
      }
    } catch {
      feedStatus.textContent = 'Could not check if you’re signed in. Please try again.';
    } finally {
      newPost.disabled = false;
    }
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
        status.textContent = 'Sign in to publish. Your draft is still here.';
        requirePostAccount();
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
      status.textContent = 'Post published.';
    } catch (error) {
      status.textContent = error.message;
    } finally {
      publish.disabled = false;
    }
  });

  loadPosts();
  search.addEventListener('input', updateFeed);
  for (const button of filters) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') === 'false'));
      updateFeed();
    });
  }
}
