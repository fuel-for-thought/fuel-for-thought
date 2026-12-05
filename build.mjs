import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { goals, pokeDetails } from './milestone-pages.mjs';
import { foodPage, placePage } from './food-pages.mjs';
import { icons } from './public/icons.js';
import { DISH_PHOTOS } from './api/_lib/dish-photos.js';

const posts = [
  ['KE', 'kalani_eats', '2 hours ago', 'Mānoa Poke Stop', 5, 'Ask for the ¼ lb with no rice and add a side of edamame. $19 and around 49 g of protein, an 8-minute walk from Hamilton.', ['High protein', 'Budget'], 24],
  ['MS', 'mjsantos', 'Yesterday', 'Kaimukī Farm Stand', 4, 'Healthy and cheap, but far without a car. Take the bus and stock up for the week. The greens bag lasts me four days.', ['Budget', 'Vegan'], 11],
  ['DC', 'dorm_chef', '2 days ago', 'Puck’s Alley Market', 4, 'Half a rotisserie chicken for $7 covers two meals. Pair it with brown rice for a study night.', ['High protein', 'Budget'], 19],
  ['LW', 'leiwalks', '3 days ago', 'Paradise Palms Café', 4, 'The parfait is my favorite low-calorie option on upper campus. Go before class to avoid the lunch line.', ['Low calorie'], 7],
];
const tabs = [['Find food', '/find-food'], ['Community', '/community'], ['My goals', '/my-goals']];
const filters = ['Budget', 'High protein', 'Low calorie', 'Vegan'];
const detail = index => '/place-' + (index + 1);
const link = (label, href) => `<a href="${href}">${label}</a>`;
const card = ([initials, user, time, place, rating, note, tags, helpful], index) => `
<article class="post" data-tags="${tags.join('|')}">
  <div class="author"><span class="avatar" aria-hidden="true">${initials}</span><div><strong>${user}</strong><small>${time}</small></div></div>
  <h2>${link(place, detail(index))}</h2>
  <div class="stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}<span>${'★'.repeat(5 - rating)}</span></div>
  <p>${note}</p>
  <div class="post-footer"><div>${tags.map(tag => `<span class="tag">${tag}</span>`).join('')}</div>
  <a class="helpful" href="/sign-in">${icons.thumbsUp}${helpful} found this helpful</a></div>
</article>`;

const community = `<div class="columns"><section aria-label="Community posts">
  <div class="toolbar"><input id="search" type="search" aria-label="Search posts or places" placeholder="Search posts or places"><button class="button" id="new-post" type="button" aria-expanded="false" aria-controls="post-form">${icons.plus}New post</button></div>
  <div class="filters" aria-label="Filter posts">${filters.map(tag => `<button type="button" aria-pressed="false">${tag}</button>`).join('')}</div>
  <form id="post-form" class="panel" hidden>
    <p><label for="post-title">Title</label><br><input id="post-title" name="title" maxlength="120" required></p>
    <p><label for="post-body">Message</label><br><textarea id="post-body" name="body" maxlength="2000" required></textarea></p>
    <button class="button" type="submit">Publish post</button>
    <p id="post-status" role="status"></p>
  </form>
  <p id="feed-status" role="status"></p>
  <div id="posts">${posts.map(card).join('')}</div><p id="empty" hidden>No posts match your search.</p>
</section><aside aria-label="Community resources">
  <section class="panel"><h2>Most helpful this week</h2><ol>
  <li>${link(posts[0][3], detail(0))}<small>from $8, 8 min walk</small></li>
  <li>${link(posts[2][3], detail(2))}<small>from $3, 18 min walk</small></li>
  <li>${link(posts[1][3], detail(1))}<small>from $2, 42 min walk</small></li>
  </ol></section>
  <section class="panel"><h2>Posting guidelines</h2><p>Share what you paid, what you ordered and how you got there. Keep it kind. Moderators remove posts that target people or businesses.</p></section>
</aside></div>`;

// /photo-credits: every Wikimedia Commons photo the menus use, with its author and license.
const escapeHtml = text => String(text).replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
const photoCredits = `<div class="wrap content"><p>Menu photos show the kind of dish, not a place's exact item. They're freely licensed photos from Wikimedia Commons, used under the licenses below. Thank you to the photographers.</p>
<ul class="credit-list">${Object.entries(DISH_PHOTOS).sort(([a], [b]) => a.localeCompare(b)).map(([dish, photo]) => {
  const url = 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(photo.file.replace(/ /g, '_'));
  return `<li><strong>${escapeHtml(dish.replace(/-/g, ' '))}</strong>: <a href="${url}" target="_blank" rel="noopener">${escapeHtml(photo.file)}</a> by ${escapeHtml(photo.author)}, ${escapeHtml(photo.license)}</li>`;
}).join('\n')}</ul>
<p class="fine">The plate lunch, poke bowl and tofu bowl photos are the team's own.</p></div>`;

const pages = [
  ['', 'Find food near Mānoa', '', foodPage],
  ['community', 'Community', 'Food finds from other UH students. Sign in to share a food find.', community],
  ['find-food', 'Find food', '', foodPage],
  ['place', 'Place', '', placePage],
  ['photo-credits', 'Photo credits', 'Where the menu photos come from.', photoCredits],
  ['my-goals', 'My goals', 'Tell us your budget, how you want to eat, and how you get around.', goals],
  ['my-profile', 'My profile', '', `
  <p id="profile-status" role="status">Loading your account…</p>
  <div id="profile-guest" hidden><a class="button" href="/sign-in?next=%2Fmy-profile">Sign in</a></div>
  <div id="profile-account" hidden>
    <div class="columns profile-layout">
      <section class="profile panel" aria-labelledby="profile-heading">
        <h2 id="profile-heading">Account details</h2>
        <div class="profile-identity">
          <span class="avatar" id="profile-initials" aria-hidden="true"></span>
          <dl><dt>UH email</dt><dd id="profile-email"></dd></dl>
        </div>
        <form id="profile-edit" class="profile-form">
          <label for="profile-name">Username</label>
          <input id="profile-name" name="username" autocomplete="nickname" required maxlength="80">
          <label for="profile-picture">Profile picture</label>
          <input id="profile-picture" name="picture" type="file" accept="image/jpeg,image/png,image/webp" aria-describedby="profile-picture-help">
          <small id="profile-picture-help">JPEG, PNG, or WebP up to 10 MB.</small>
          <button class="button" type="submit">Save changes</button>
          <p class="form-status" id="profile-edit-status" role="status"></p>
        </form>
        <a href="/my-goals">View my goals</a>
      </section>
      <section class="panel profile-saved" aria-labelledby="profile-saved-heading">
        <h2 id="profile-saved-heading">Saved posts</h2>
        <p id="profile-saved-status" role="status">Loading saved posts…</p>
        <div id="profile-saved-posts"></div>
        <a href="/community">Browse Community</a>
      </section>
    </div>
    <button class="profile-delete-link" id="profile-open-delete" type="button">Delete my account</button>
    <dialog class="profile-dialog" id="profile-delete-dialog" aria-labelledby="profile-delete-heading">
      <h2 id="profile-delete-heading">Delete your account?</h2>
      <p>This permanently removes your account, goals, posts, and bookmarks.</p>
      <form id="profile-delete" class="profile-form">
        <label for="profile-password">Re-enter your current password to confirm</label>
        <input id="profile-password" name="password" type="password" autocomplete="current-password" maxlength="128" required autofocus>
        <div class="profile-dialog-actions">
          <button class="dialog-cancel" id="profile-cancel-delete" type="button">Cancel</button>
          <button class="button" type="submit">Delete account</button>
        </div>
        <p class="form-status" id="profile-delete-status" role="status"></p>
      </form>
    </dialog>
  </div><script type="module" src="/profile.js"></script>`],
  ['sign-in', 'Sign in', 'Welcome back to the UH Mānoa food community.', `<section class="sign-in-card">
    <h2>Student sign-in</h2>
    <form id="auth-form" data-mode="signin" novalidate>
      <label for="email">UH email</label>
      <input id="email" name="email" type="email" placeholder="you@hawaii.edu" autocomplete="email" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      <button class="button" type="submit">Sign in</button>
      <p id="auth-status" class="form-status" role="status" aria-live="polite"></p>
    </form>
    <p class="auth-switch">New to Fuel for Thought? <a href="/sign-up">Create an account</a></p>
    <a class="guest-link" href="/community">Browse Community as a guest</a>
  </section><script type="module" src="/auth-form.js"></script>`],
  ['sign-up', 'Sign up', 'Create your account with your UH email.', `<section class="sign-in-card">
    <h2>Create an account</h2>
    <form id="auth-form" data-mode="signup" novalidate>
      <label for="name">Name</label>
      <input id="name" name="name" type="text" autocomplete="name" maxlength="80" required>
      <label for="email">UH email</label>
      <input id="email" name="email" type="email" placeholder="you@hawaii.edu" autocomplete="email" required>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="new-password" minlength="8" required aria-describedby="password-hint">
      <small id="password-hint">At least 8 characters.</small>
      <label for="confirm">Confirm password</label>
      <input id="confirm" name="confirm" type="password" autocomplete="new-password" required>
      <button class="button" type="submit">Create account</button>
      <p id="auth-status" class="form-status" role="status" aria-live="polite"></p>
    </form>
    <p class="auth-switch">Already have an account? <a href="/sign-in">Sign in</a></p>
    <a class="guest-link" href="/community">Browse Community as a guest</a>
  </section><script type="module" src="/auth-form.js"></script>`],
  ['place-1', posts[0][3], 'Restaurant on University Ave. ★ 4.6 from 38 sample reviews.', pokeDetails(posts[0])],
  ...posts.slice(1).map((post, offset) => {
    const index = offset + 1;
    return [detail(index).slice(1), post[3], 'Sample food listing near UH Mānoa', `<section class="narrow">${card(post, index)}<a href="/find-food">Back to Find food</a></section>`];
  }),
  ['project', 'Project home', 'Fuel for Thought is an ICS 314 project for University of Hawaiʻi at Mānoa students.', `<div class="project">
    <h2>GitHub</h2><p>${link('Organization', 'https://github.com/fuel-for-thought')} · ${link('All repositories', 'https://github.com/orgs/fuel-for-thought/repositories')} · ${link('Source repository', 'https://github.com/fuel-for-thought/fuel-for-thought')}</p>
    <h2>Team Contract</h2><p>The approved team contract link is pending.</p>
    <h2>Deployment</h2><p>The Vercel deployment link is pending.</p>
    <h2>Milestones</h2><ul><li>M1 project board link is pending.</li><li>M2 project board link is pending.</li></ul>
    <h2>Screenshots</h2>${['Landing', 'Community', 'Find food', 'My goals', 'Sign in', 'Place details'].map((name, i) => `<figure><img src="/screenshots/${['landing', 'community', 'find-food', 'my-goals', 'sign-in', 'place-details'][i]}.png" alt="${name} page screenshot" loading="lazy"><figcaption>${name}</figcaption></figure>`).join('')}
  </div>`],
];

// Pages without the blue title banner build their own top section.
const bare = new Set(['', 'find-food', 'place']);
const maps = new Set(['', 'find-food', 'place']);
const pageScripts = { '': '/food.js', 'find-food': '/food.js', place: '/place.js', 'my-goals': '/goals.js' };
const current = (href, slug) => href === '/' + slug || (href === '/find-food' && slug === '');

const header = slug => `<header class="site-nav"><nav class="wrap nav-inner" aria-label="Main navigation">
<a href="/" class="brand"><img class="brand-logo" src="/images/hibiscus.png" alt="" width="34" height="32"><span class="brand-name">Fuel for Thought</span></a>
<span class="brand-tag">UH Mānoa</span>
<div class="nav-links">${tabs.map(([label, href]) => `<a href="${href}"${current(href, slug) ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>
<div class="nav-icons">
<a class="nav-icon" href="/my-profile" aria-label="Saved posts" title="Saved posts">${icons.bookmark}</a>
<a class="signin" id="auth-nav" href="/sign-in">${icons.user}<span>Sign in</span></a>
</div>
</nav></header>`;

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
// Map library and web font come from npm (installed with `npm install`), so they're served from this site.
await cp('node_modules/leaflet/dist', 'dist/vendor/leaflet', { recursive: true });
await mkdir('dist/fonts', { recursive: true });
for (const subset of ['latin', 'latin-ext']) {
  await cp(`node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-${subset}-wght-normal.woff2`, `dist/fonts/plus-jakarta-sans-${subset}.woff2`);
}
await cp('node_modules/@fontsource-variable/plus-jakarta-sans/LICENSE', 'dist/fonts/OFL.txt');

for (const [slug, title, subtitle, content] of pages) {
  const head = [
    '<link rel="stylesheet" href="/style.css">',
    maps.has(slug) ? '<link rel="stylesheet" href="/vendor/leaflet/leaflet.css">' : '',
    '<script type="module" src="/community.js"></script><script type="module" src="/auth-nav.js"></script>',
    pageScripts[slug] ? `<script type="module" src="${pageScripts[slug]}"></script>` : '',
  ].join('');
  await writeFile(`dist/${slug || 'index'}.html`, `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | Fuel for Thought</title>
<link rel="icon" href="/images/favicon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/images/favicon-180.png">
<link rel="preload" href="/fonts/plus-jakarta-sans-latin.woff2" as="font" type="font/woff2" crossorigin>
${head}</head>
<body class="page-${slug || 'home'}">
${header(slug)}
<main>${bare.has(slug) ? content : `<header class="banner"><div class="wrap${slug === 'place-1' ? ' place-banner' : ''}">
${slug === 'place-1' ? '<a class="back-results" href="/find-food">Back to results</a>' : ''}
<div><h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}</div>
${slug === 'place-1' ? '<a class="button" href="/sign-in">♥ Save to favorites</a>' : ''}
</div></header>
<div class="wrap content">${content}</div>`}</main>
<footer class="site-footer"><div class="wrap footer-inner"><div><strong>Fuel for Thought</strong><br>Affordable, healthy food near UH Mānoa.</div><div>An ICS 314 project, University of Hawaiʻi at Mānoa<br><a href="https://fuel-for-thought.github.io/fuel-for-thought.io/">Project home page</a></div></div></footer>
</body></html>`);
}
