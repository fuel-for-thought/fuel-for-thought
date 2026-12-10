import { requestJson } from './json-request.js';
import { postUrl } from './review-card.js';

const ratingFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
const studentCount = count => `${count} ${count === 1 ? 'student' : 'students'}`;
const currentLoads = new WeakMap();

function render(root, key, items, empty) {
  const list = root.querySelector(`[data-popular-list="${key}"]`);
  const message = root.querySelector(`[data-popular-status="${key}"]`);
  list.replaceChildren(...items.map(({ label, href, detail }) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const meta = document.createElement('small');
    link.href = href;
    link.textContent = label;
    meta.textContent = detail;
    item.append(link, meta);
    return item;
  }));
  root.querySelector(`[data-popular-ranking="${key}"]`).hidden = items.length > 0;
  message.textContent = items.length ? '' : empty;
}

export async function loadPopular(root, exclude) {
  root.hidden = false;
  const pending = requestJson('/api/popular-places' + (exclude ? '?exclude=' + encodeURIComponent(exclude) : ''));
  currentLoads.set(root, pending);
  try {
    const { places, posts } = await pending;
    if (currentLoads.get(root) !== pending) return;
    render(root, 'places', places.map(place => ({
      label: place.name,
      href: place.slug ? '/place?slug=' + encodeURIComponent(place.slug) : postUrl(place.post_id),
      detail: `${ratingFormat.format(place.rating)} out of 5 · ${studentCount(place.reviewers)}`,
    })), 'Places appear here after two students review them.');
    render(root, 'posts', posts.map(post => ({
      label: post.meal ?? post.title,
      href: postUrl(post.id),
      detail: [post.place, studentCount(post.students)].filter(Boolean).join(' · '),
    })), 'Posts appear here when another student comments or saves them.');
  } catch (error) {
    if (currentLoads.get(root) !== pending) return;
    for (const key of ['places', 'posts']) render(root, key, [], error.message);
  }
}
