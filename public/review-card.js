import { formatMiles } from './geo.js';
import { TRAVEL_MODES } from './review-data.js';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

export const postUrl = id => '/post?id=' + encodeURIComponent(id);
export const postPhotoUrl = (id, index) => '/api/post-photo?id=' + encodeURIComponent(id) + '&index=' + index;

export function authorAvatar(name, picture) {
  const initials = name.trim().split(/\s+/u).slice(0, 2)
    .map(part => Array.from(part)[0]).join('').toUpperCase();
  const avatar = element('span', initials, 'avatar');
  avatar.setAttribute('aria-hidden', 'true');
  if (/^(?:data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}|https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/[A-Za-z0-9_.%()\x27!-]+\?width=120)$/.test(picture ?? '')) {
    const image = document.createElement('img');
    image.className = 'avatar-picture';
    image.alt = '';
    image.loading = 'lazy';
    image.referrerPolicy = 'no-referrer';
    image.addEventListener('error', () => { avatar.textContent = initials; }, { once: true });
    image.src = picture;
    avatar.replaceChildren(image);
  }
  return avatar;
}

export function fillPostCard(card, post, headingTag = 'h2', linked = true) {
  const review = post.review;
  card.dataset.tags = review?.tags.join('|') ?? '';
  const name = post.author_name;
  const author = element('div', '', 'author review-author');
  const avatar = authorAvatar(name, post.author_avatar);
  const byline = element('div', '', 'review-byline');
  byline.append(element('strong', name));
  if (post.created_at) {
    const published = new Date(post.created_at);
    if (Number.isFinite(published.getTime())) {
      const time = element('time', dates.format(published), 'review-published');
      time.dateTime = published.toISOString();
      byline.append(time);
    }
  }
  author.append(avatar, byline);

  const title = element(headingTag, review?.meal ?? post.title, 'review-title');
  if (linked) {
    const link = element('a', title.textContent);
    link.href = postUrl(post.id);
    title.replaceChildren(link);
  }
  card.append(author, title);

  if (review) {
    const destination = element(review.placeSlug ? 'a' : 'span', review.place, 'review-place');
    if (review.placeSlug) destination.href = '/place?slug=' + encodeURIComponent(review.placeSlug);
    card.append(destination);

    const rating = element('span', '', 'stars');
    const stars = element('span', '★'.repeat(review.rating), 'review-star-display');
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);
    stars.append(element('span', '★'.repeat(5 - review.rating), 'review-empty-stars'));
    rating.append(stars);

    const facts = [rating];
    if (review.priceCents != null) facts.push(element('span', `${dollars.format(review.priceCents / 100)} paid`));
    const nutrition = [];
    for (const [key, unit] of [['calories', 'cal'], ['protein', 'g protein']]) {
      const entry = review[key];
      if (entry) {
        const source = { estimate: 'est.', menu: 'menu', reported: 'reported' }[entry.source];
        nutrition.push(`${entry.value} ${unit}${source ? ` (${source})` : ''}`);
      }
    }
    if (nutrition.length) facts.push(element('span', nutrition.join(' · ')));

    const travel = TRAVEL_MODES.flatMap(({ key, label }) => {
      const time = review.times[key];
      return time ? [`${time.minutes} min ${label.toLowerCase()} (${time.source === 'estimate' ? 'est.' : 'reported'})`] : [];
    });
    if (review.distanceM != null) travel.unshift(`${formatMiles(review.distanceM)} away (${review.distanceReported ? 'reported' : 'est.'})`);
    if (travel.length) facts.push(element('span', `From Campus Center – ${travel.join(' · ')}`));
    const metadata = element('p', '', 'review-meta');
    for (const [index, fact] of facts.entries()) {
      const group = element('span', '', 'review-fact');
      if (index > 0) {
        const separator = element('span', '|', 'review-separator');
        separator.setAttribute('aria-hidden', 'true');
        group.append(separator);
      }
      group.append(fact);
      metadata.append(group);
    }
    card.append(metadata);

    if (review.tags.length) {
      const tags = element('div', '', 'review-tags-row');
      tags.append(...review.tags.map(tag => element('span', tag, 'tag')));
      card.append(tags);
    }
  }
  if (review?.originalTitle && review.originalTitle !== post.title) {
    card.append(element('p', `Originally posted as “${review.originalTitle}”`, 'fine'));
  }
  if (post.body) card.append(element('p', post.body, 'review-body'));
  if (post.photo_count) {
    const gallery = element('div', '', 'post-gallery');
    for (let index = 0; index < post.photo_count; index += 1) {
      const photo = document.createElement('img');
      photo.src = postPhotoUrl(post.id, index);
      photo.alt = `Photo ${index + 1} for ${title.textContent}`;
      photo.loading = 'lazy';
      photo.decoding = 'async';
      gallery.append(photo);
    }
    card.append(gallery);
  }
}
