import { communityDefaultPhoto, communitySamples } from './community-samples.js';

const search = document.querySelector('#search');

if (search) {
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
    for (const post of posts) {
      post.hidden = !post.textContent.toLowerCase().includes(query);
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

  function authorAvatar(name) {
    const avatar = document.createElement('span');
    avatar.className = 'avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = name.trim().split(/\s+/).slice(0, 2)
      .map(part => Array.from(part)[0]).join('').toUpperCase();
    return avatar;
  }

  function showPost(post) {
    const selector = '[data-saved-post]';
    if (Array.from(feed.querySelectorAll(selector)).some(card => card.dataset.savedPost === String(post.id))) return;

    const card = document.createElement('article');
    card.className = 'post discussion-post';
    card.dataset.savedPost = post.id;

    const title = document.createElement('h3');
    title.textContent = post.title;
    const byline = document.createElement('div');
    byline.className = 'author discussion-byline';
    const author = document.createElement('strong');
    author.textContent = post.author_name;
    byline.append(authorAvatar(post.author_name), author);
    if (post.created_at) {
      const date = document.createElement('time');
      date.dateTime = post.created_at;
      date.textContent = new Date(post.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' });
      byline.append(date);
    }
    const body = document.createElement('p');
    body.textContent = post.body;
    const photo = document.createElement('img');
    photo.className = 'discussion-photo';
    photo.src = post.photo ?? communityDefaultPhoto;
    photo.alt = '';
    photo.loading = 'lazy';
    card.append(byline, title, photo, body);
    if (Number.isInteger(post.id)) addSaveButton(card, post);
    if (post.replies?.length) {
      const discussion = document.createElement('section');
      discussion.className = 'post-replies';
      discussion.id = 'replies-' + post.id;
      discussion.hidden = true;

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'discussion-toggle';
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-controls', discussion.id);
      const postTitle = document.createElement('span');
      postTitle.textContent = post.title;
      const replyCount = document.createElement('span');
      replyCount.className = 'discussion-reply-count';
      replyCount.textContent = post.replies.length + (post.replies.length === 1 ? ' reply' : ' replies');
      toggle.append(postTitle, replyCount);
      title.replaceChildren(toggle);
      card.classList.add('discussion-expandable');

      toggle.addEventListener('click', () => {
        discussion.hidden = !discussion.hidden;
        toggle.setAttribute('aria-expanded', String(!discussion.hidden));
      });
      card.addEventListener('click', event => {
        if (event.target.closest('button, a, .post-replies') || window.getSelection()?.toString()) return;
        toggle.click();
      });

      const heading = document.createElement('h4');
      heading.textContent = 'Replies';
      const list = document.createElement('ul');
      for (const reply of post.replies) {
        const item = document.createElement('li');
        const byline = document.createElement('div');
        byline.className = 'author';
        const author = document.createElement('strong');
        author.textContent = reply.author_name;
        byline.append(authorAvatar(reply.author_name), author);
        const message = document.createElement('p');
        message.textContent = reply.body;
        item.append(byline, message);
        list.append(item);
      }
      discussion.append(heading, list);
      card.append(discussion);
    }
    feed.prepend(card);
  }

  async function loadPosts() {
    try {
      const response = await fetch('/api/posts');
      if (!response.ok) throw new Error('Could not load Community posts.');
      const { posts } = await response.json();
      const visibleSamples = new Set(posts.map(post => post.sample_id));
      const missingSamples = communitySamples.filter(post => !visibleSamples.has(post.id));
      for (const post of [...posts, ...missingSamples].reverse()) showPost(post);
      updateFeed();
    } catch {
      for (const post of communitySamples.slice().reverse()) showPost(post);
      updateFeed();
      feedStatus.textContent = 'Recent discussions are unavailable right now. Try refreshing.';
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
      form.reset();
      search.value = '';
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
}
