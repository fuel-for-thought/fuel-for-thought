import { avatarFiles, avatarFileKey } from './scripts/community-avatar-photos.mjs';
import { placeCovers } from './public/place-covers.js';
import { helpGuide } from './help-guide.mjs';
import { MAX_PHOTO_BYTES, MAX_POST_PHOTOS } from './public/post-photo-rules.js';
import { REVIEW_TAGS, TRAVEL_MODES } from './public/review-data.js';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { goals, pokeDetails } from './milestone-pages.mjs';
import { foodPage, placePage } from './food-pages.mjs';
import { icons } from './public/icons.js';
import { DISH_PHOTOS } from './api/_lib/dish-photos.js';

const posts = [
  ['KE', 'kalani_eats', '2 hours ago', 'Mānoa Poke Stop', 5, 'Ask for the ¼ lb with no rice and add a side of edamame. $19 and around 49 g of protein, an 8-minute walk from Hamilton.', ['High protein', 'Budget'], 24, 'Poke with edamame', ['$19.00 paid', '49 g protein (est.)', 'From Hamilton Library – 8 min walk']],
  ['MS', 'mjsantos', 'Yesterday', 'Kaimukī Farm Stand', 4, 'Healthy and cheap, but far without a car. Take the bus and stock up for the week. The greens bag lasts me four days.', ['Budget', 'Vegan'], 11, 'Bag of greens'],
  ['DC', 'dorm_chef', '2 days ago', 'Puck’s Alley Market', 4, 'Half a rotisserie chicken for $7 covers two meals. Pair it with brown rice for a study night.', ['High protein', 'Budget'], 19, 'Rotisserie chicken', ['$7.00 paid']],
  ['LW', 'leiwalks', '3 days ago', 'Paradise Palms Café', 4, 'The parfait is my favorite low-calorie option on upper campus. Go before class to avoid the lunch line.', ['Low calorie'], 7, 'Parfait'],
];
const tabs = [['Find food', '/find-food'], ['Community', '/community'], ['My goals', '/my-goals'], ['Contact us', '/contact']];
const filters = REVIEW_TAGS;
const detail = index => '/place-' + (index + 1);
const link = (label, href) => `<a href="${href}">${label}</a>`;
const card = ([initials, user, time, place, rating, note, tags, helpful, meal, details = []], index) => `
<article class="post" data-tags="${tags.join('|')}">
  <div class="author review-author"><span class="avatar" aria-hidden="true">${initials}</span><div class="review-byline"><strong>${user}</strong><small class="review-published">${time} · Example post</small></div></div>
  <h2 class="review-title">${link(meal, detail(index))}</h2>
  <a class="review-place" href="${detail(index)}">${place}</a>
  <p class="review-meta">
    <span class="review-fact"><span class="stars"><span class="review-star-display" role="img" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}<span class="review-empty-stars">${'★'.repeat(5 - rating)}</span></span></span></span>
    ${details.map(fact => `<span class="review-fact"><span class="review-separator" aria-hidden="true">|</span><span>${fact}</span></span>`).join('')}
  </p>
  <div class="review-tags-row">${tags.map(tag => `<span class="tag">${tag}</span>`).join('')}</div>
  <p class="review-body">${note}</p>
  <div class="post-card-actions"><span class="helpful-vote sample-helpful">${icons.thumbsUp}<span>${helpful} people found this helpful</span></span></div>
</article>`;

const photoField = id => `<div class="post-photo-field">
  <label for="${id}">Photos (optional)</label>
  <input id="${id}" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple aria-describedby="${id}-help">
  <small id="${id}-help">Accepted formats are JPG, JPEG, PNG, and WebP. Up to ${MAX_POST_PHOTOS} photos, ${MAX_PHOTO_BYTES / 1_000_000} MB each.</small>
  <p class="post-photo-status review-hint" role="status"></p>
  <div class="post-photo-previews"></div>
</div>`;

const popularPanels = `<section class="panel popular-list" aria-labelledby="popular-places-heading">
  <h2 id="popular-places-heading">Popular places</h2>
  <p class="fine" data-popular-ranking="places">Ranked by average rating from at least two students.</p>
  <p data-popular-status="places" role="status">Loading popular places…</p>
  <ol data-popular-list="places"></ol>
</section>
<section class="panel popular-list" aria-labelledby="popular-posts-heading">
  <h2 id="popular-posts-heading">Popular posts</h2>
  <p class="fine" data-popular-ranking="posts">Ranked by how many other students commented or saved the post.</p>
  <p data-popular-status="posts" role="status">Loading popular posts…</p>
  <ol data-popular-list="posts"></ol>
</section>`;

const community = `<div class="community-layout">
<aside class="community-popular" aria-label="Popular places and posts" data-popular>${popularPanels}</aside>
<section class="community-feed" aria-label="Community posts">
  <div class="toolbar"><input id="search" type="search" aria-label="Search posts or places" placeholder="Search posts or places"><button class="button" id="new-post" type="button" aria-expanded="false" aria-controls="post-form">${icons.plus}New post</button></div>
  <div class="filters" aria-label="Filter posts">${filters.map(tag => `<button type="button" aria-pressed="false">${tag}</button>`).join('')}</div>
  <form id="post-form" class="panel review-form" hidden>
    <div class="review-heading">
      <h2>Review a meal</h2>
      <button class="review-close" type="button" aria-label="Close review form">×</button>
    </div>
    <details class="review-drafts" id="review-drafts">
      <summary>Saved drafts</summary>
      <p id="review-drafts-status" class="review-hint" role="status"></p>
      <ul id="review-drafts-list"></ul>
      <button type="button" class="review-secondary" id="review-new-draft">Start a blank review</button>
    </details>
    <div class="review-fields">
      <div class="review-place-field">
        <label for="review-place-input">Place</label>
        <input id="review-place-input" name="place" maxlength="121" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="review-places" aria-expanded="false" placeholder="@Search or type a place" required>
        <ul id="review-places" class="review-place-options" role="listbox" aria-label="Matching places" hidden></ul>
      </div>
      <label>What did you order? <input name="meal" maxlength="120" list="review-meals" placeholder="Choose or type a meal" required></label>
      <datalist id="review-meals"></datalist>
    </div>
    <p id="review-menu-info" class="review-hint" role="status"></p>
    <fieldset class="review-rating">
      <legend>Rating</legend>
      <div class="review-stars">
        ${[1, 2, 3, 4, 5].map(rating => `<label><input type="radio" name="rating" value="${rating}" aria-label="${rating} ${rating === 1 ? 'star' : 'stars'}" required><span aria-hidden="true">★</span></label>`).join('')}
      </div>
    </fieldset>
    <div class="review-fields review-numbers">
      <label>Price paid ($) <input name="price" type="number" inputmode="decimal" min="0" max="10000" step="0.01" placeholder="Optional"></label>
      <label>Calories <input name="calories" type="number" inputmode="numeric" min="0" max="10000" placeholder="Optional"></label>
      <label>Protein (g) <input name="protein" type="number" inputmode="decimal" min="0" max="1000" step="0.1" placeholder="Optional"></label>
    </div>
    <fieldset aria-describedby="review-trip-info">
      <legend>Travel from Campus Center</legend>
      <p id="review-trip-info" class="review-hint">Choose a listed place for estimates or enter your own distance and times.</p>
      <div class="review-fields review-numbers">
        <label>Distance (mi) <input name="distanceMiles" type="number" inputmode="decimal" min="0" max="100" step="0.1" placeholder="Optional"></label>
        ${TRAVEL_MODES.map(({ key, label }) => `<label>${label} (min) <input name="${key}" type="number" inputmode="numeric" min="1" max="600" placeholder="Optional"></label>`).join('')}
      </div>
    </fieldset>
    <label>Review <textarea name="body" rows="3" maxlength="2000" placeholder="What was worth ordering? Any tips? (optional)"></textarea></label>
    ${photoField('review-photos')}
    <fieldset>
      <legend>Tags (optional)</legend>
      <div class="review-tags">${filters.map(tag => `<label><input type="checkbox" name="tags" value="${tag}"> ${tag}</label>`).join('')}</div>
    </fieldset>
    <div class="review-actions">
      <button class="button" type="submit">Publish review</button>
      <button class="review-secondary" id="review-save-draft" type="button">Save draft</button>
      <p id="post-status" role="status"></p>
    </div>
  </form>
  <p id="feed-status" role="status"></p>
  <div id="posts">${posts.map(card).join('')}</div><p id="empty" hidden>No posts match your search.</p>
</section><aside class="community-resources" aria-label="Community resources">
  <section class="panel"><h2>Most helpful this week</h2><ol>
  <li>${link(posts[0][3], detail(0))}<small>from $8, 8 min walk</small></li>
  <li>${link(posts[2][3], detail(2))}<small>from $3, 18 min walk</small></li>
  <li>${link(posts[1][3], detail(1))}<small>from $2, 42 min walk</small></li>
  </ol></section>
  <section class="panel"><h2>Posting guidelines</h2><p>Share what you paid, what you ordered and how you got there. Keep it kind. Moderators remove posts that target people or businesses.</p></section>
</aside></div>`;

// /photo-credits: every Wikimedia Commons photo the menus use, with its author and license.
const escapeHtml = text => String(text).replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character]);
const photoCredits = `<div class="wrap content"><p>Meal photos show the listed dish and may come from a different kitchen. Sources and photo credits are listed below.</p><details><summary>Demo profile photo credits</summary><ul class="credit-list">
${avatarFiles.map(file => `<li><a href="https://commons.wikimedia.org/wiki/File:${avatarFileKey(file)}">${escapeHtml(file)}</a></li>`).join('\n')}
</ul></details>
<ul class="credit-list">${[...DISH_PHOTOS.map(photo => [photo.name, photo]), ...Object.entries(placeCovers)].sort(([a], [b]) => a.localeCompare(b)).map(([dish, photo]) => {
  const url = photo.source || 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(photo.file.replace(/ /g, '_'));
  return `<li><strong>${escapeHtml(dish.replace(/-/g, ' '))}</strong>: <a href="${url}" target="_blank" rel="noopener">${escapeHtml(photo.file)}</a> by ${escapeHtml(photo.author)}${photo.license ? ', ' + escapeHtml(photo.license) : ''}</li>`;
}).join('\n')}</ul>
</div>`;

// /contact: report a price, a missing menu item or anything else. Messages go to Admin > Messages.
const contactPage = `<div class="contact-layout">
  <form id="contact-form" class="panel review-form contact-form" novalidate>
    <fieldset class="contact-kinds">
      <legend>What are you telling us about?</legend>
      <label><input type="radio" name="kind" value="price" checked> A price changed</label>
      <label><input type="radio" name="kind" value="new-item"> A menu item we’re missing</label>
      <label><input type="radio" name="kind" value="other"> Something else</label>
    </fieldset>
    <label data-for="place">Place
      <select name="placeSlug" id="contact-place"><option value="">Loading places…</option></select>
    </label>
    <label data-for="place-name" hidden>Place name <input name="placeName" maxlength="120" autocomplete="off" placeholder="Name and where it is"></label>
    <label data-for="item">Menu item <input name="itemName" maxlength="120" list="contact-items" autocomplete="off" placeholder="Exactly as the menu says it"></label>
    <datalist id="contact-items"></datalist>
    <label data-for="price"><span>Price <span class="contact-optional" data-optional hidden>(optional)</span></span>
      <span class="contact-price"><span aria-hidden="true">$</span><input name="price" inputmode="decimal" maxlength="6" placeholder="12.50" autocomplete="off"></span>
    </label>
    <label><span>Message <span class="contact-optional" data-message-optional>(optional)</span></span>
      <textarea name="message" maxlength="2000" rows="4" placeholder="Anything that helps, like when you went or a photo of the menu you can describe"></textarea>
    </label>
    <label data-for="email"><span>Your email <span class="contact-optional">(optional, if you’d like a reply)</span></span>
      <input name="email" type="email" maxlength="200" autocomplete="email" placeholder="you@example.com">
    </label>
    <p class="contact-signed-in fine" id="contact-signed-in" hidden></p>
    <div class="visually-hidden" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off"></label></div>
    <div class="review-actions"><button class="button" type="submit">Send</button></div>
    <p id="contact-status" class="form-status" role="status"></p>
  </form>
  <aside class="panel contact-aside">
    <h2>What happens next</h2>
    <p>Your message goes to the Fuel for Thought team. When we confirm a price or a new menu item, we add it to the menus so every student sees it.</p>
    <p>Paid a different price for something already listed? You can also use <strong>Report price</strong> on the place’s page, and it updates right away.</p>
  </aside>
</div><script type="module" src="/contact.js"></script>`;

const authDialog = `<dialog class="auth-dialog" id="auth-dialog" aria-labelledby="auth-title" aria-describedby="auth-description">
  <button class="auth-close" type="button" aria-label="Close">×</button>
  <img class="auth-logo" src="/images/hibiscus.png" alt="" width="44" height="42">
  <h2 id="auth-title">Sign in</h2>
  <p id="auth-description"></p>
  <form id="auth-form" novalidate>
    <div data-signup hidden>
      <label for="auth-name">Name</label>
      <input id="auth-name" name="name" type="text" autocomplete="name" maxlength="80" required disabled>
    </div>
    <label for="auth-email">UH email</label>
    <input id="auth-email" name="email" type="email" placeholder="you@hawaii.edu" autocomplete="username" required autofocus>
    <label for="auth-password">Password</label>
    <input id="auth-password" name="password" type="password" autocomplete="current-password" maxlength="128" required>
    <div data-signup hidden>
      <small id="auth-password-hint">At least 8 characters.</small>
      <label for="auth-confirm">Confirm password</label>
      <input id="auth-confirm" name="confirm" type="password" autocomplete="new-password" maxlength="128" required disabled>
    </div>
    <button class="button" type="submit">Sign in</button>
    <p id="auth-status" class="form-status" role="status"></p>
  </form>
  <button type="button" class="auth-password-shortcut" id="auth-password-shortcut">Sign in to change password</button>
  <div class="auth-switch"><span></span> <button type="button"></button></div>
</dialog>`;

const pages = [
  ['', 'Find food near Mānoa', '', foodPage],
  ['admin', 'Admin', '', `
  <p id="admin-status" role="status">Checking access…</p>
  <a id="admin-signin" class="button" href="/sign-in?next=%2Fadmin" hidden>Sign in</a>
  <div id="admin-workspace" class="panel admin-workspace" hidden>
    <nav class="admin-nav" aria-label="Admin sections">
      <a href="/admin">Users</a>
      <a href="/admin?view=posts">Posts</a>
      <a href="/admin?view=comments">Comments</a>
      <a href="/admin?view=reports">Reports</a>
      <a href="/admin?view=messages">Messages <span class="admin-count" id="admin-open-count" hidden></span></a>
    </nav>
    <div id="admin-user" hidden></div>
    <form id="admin-search-form" action="/admin" class="admin-search">
      <div class="admin-filters">
        <label id="admin-status-label" hidden>Show <select name="status" disabled><option value="open">Open</option><option value="done">Done</option><option value="all">All</option></select></label>
        <label id="admin-kind-label" hidden>Activity <select name="kind" disabled><option value="all">Posts and comments</option><option value="posts">Posts only</option><option value="comments">Comments only</option></select></label>
        <label>Sort by <select name="sort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option id="admin-name-sort" value="name">Username A–Z</option></select></label>
      </div>
      <label for="admin-search">Search</label>
      <div class="admin-search-fields">
        <input id="admin-search" name="q" type="search" maxlength="100">
        <button class="button" type="submit">Search</button>
      </div>
      <input name="view" type="hidden">
      <input name="user" type="hidden" disabled>
    </form>
    <div class="admin-table-scroll" role="region" aria-label="Scrollable admin results" tabindex="0">
      <table id="admin-table" class="admin-table" aria-label="Admin results">
        <thead><tr id="admin-table-heading"></tr></thead>
        <tbody id="admin-results"></tbody>
      </table>
    </div>
    <p id="admin-results-status" role="status"></p>
    <nav class="admin-pagination" aria-label="Results pages" hidden></nav>
  </div><script type="module" src="/admin.js"></script>`],
  ['community', 'Community', 'Food finds from other UH students. Sign in to share a food find.', community],
  ['contact', 'Contact us', 'Tell us about a new price, a menu item we’re missing, or anything else that needs fixing.', contactPage],
  ['find-food', 'Find food', '', foodPage],
  ['place', 'Place', '', placePage],
  ['post', 'Community post', '', `<div class="wrap content post-page">
    <a href="/community">Back to Community</a>
    <p id="post-page-status" role="status">Loading post…</p>
    <div class="post-page-layout">
      <div class="post-page-main">
        <article id="post-page-card" class="post" hidden></article>
        <form id="legacy-edit" class="panel review-form" hidden>
          <h2>Edit post</h2>
          <label>Title <input name="title" maxlength="120" required></label>
          <label>Message <textarea name="body" maxlength="2000" rows="4" required></textarea></label>
          ${photoField('legacy-photos')}
          <div class="review-actions"><button class="button" type="submit">Save changes</button>
          <button class="review-secondary" type="button" id="legacy-edit-cancel">Cancel</button></div>
          <p id="legacy-edit-status" role="status"></p>
        </form>
        <section id="post-comments" class="panel" aria-labelledby="post-comments-heading" hidden>
          <h2 id="post-comments-heading" tabindex="-1">Comments</h2>
          <p id="post-comment-actions-status" role="status"></p>
          <p id="comments-empty">No comments yet.</p>
          <div id="comments-list"></div>
          <button id="comment-signin" class="button" type="button" hidden>Sign in to comment</button>
          <form id="comment-form" class="review-form" hidden>
            <label>Add a comment <textarea name="body" maxlength="2000" rows="3" required></textarea></label>
            <div class="review-actions"><button class="button" type="submit">Post comment</button><p id="comment-status" role="status"></p></div>
          </form>
        </section>
      </div>
      <aside id="similar-posts" class="panel similar-posts" aria-labelledby="similar-heading" hidden>
        <h2 id="similar-heading">See similar</h2>
        <ul id="similar-list"></ul>
      </aside>
      <aside class="post-page-popular" aria-label="Popular places and posts" data-popular hidden>${popularPanels}</aside>
    </div>
  </div><script type="module" src="/post.js"></script>`],
  ['photo-credits', 'Photo credits', 'Where the menu photos come from.', photoCredits],
  ['my-goals', 'My goals', 'Tell us your budget, how you want to eat, and how you get around.', goals],
  ['my-profile', 'My profile', '', `
  <p id="profile-status" role="status">Loading your account…</p>
  <div id="profile-guest" hidden><a class="button" href="/sign-in?next=%2Fmy-profile">Sign in</a></div>
  <div id="profile-account" hidden>
    <div class="profile-layout">
      <nav class="panel profile-options" aria-label="Profile options">
        <a href="#account">Account</a>
        <a href="#password">Change password</a>
        <a href="#posts">My posts</a>
        <a href="#comments">My comments</a>
        <a href="#drafts">Drafts</a>
        <a href="#saved">Saved</a>
        <a href="#goals">My goals</a>
        <a id="profile-admin-link" href="/admin" hidden>Admin</a>
      </nav>
      <div class="profile-content">
        <section id="account" class="profile panel" data-profile-section aria-labelledby="profile-heading">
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
          <button class="profile-delete-link" id="profile-open-delete" type="button">Delete my account</button>
        </section>
        <section id="password" class="panel profile" data-profile-section aria-labelledby="password-heading" hidden>
          <h2 id="password-heading">Change password</h2>
          <form id="profile-change-password" class="profile-form">
            <label for="current-password">Current password</label>
            <input id="current-password" name="currentPassword" type="password" autocomplete="current-password" maxlength="128" required>
            <label for="new-password">New password</label>
            <input id="new-password" name="newPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" aria-describedby="new-password-hint" required>
            <small id="new-password-hint">At least 8 characters.</small>
            <label for="confirm-new-password">Confirm new password</label>
            <input id="confirm-new-password" name="confirmation" type="password" autocomplete="new-password" minlength="8" maxlength="128" required>
            <button class="button" type="submit">Update password</button>
            <p id="change-password-status" class="form-status" role="status"></p>
          </form>
        </section>
        <section id="posts" class="panel profile-posts" data-profile-section aria-labelledby="profile-own-heading" hidden>
          <h2 id="profile-own-heading" tabindex="-1">My posts</h2>
          <p id="profile-own-status" role="status">Loading your posts…</p>
          <div id="profile-own-posts"></div>
        </section>
        <section id="comments" class="panel profile-posts" data-profile-section aria-labelledby="profile-comments-heading" hidden>
          <h2 id="profile-comments-heading" tabindex="-1">My comments</h2>
          <p id="profile-comments-status" role="status">Loading your comments…</p>
          <div id="profile-comments-list"></div>
        </section>
        <section id="drafts" class="panel profile-posts" data-profile-section hidden>
          <h2>Drafts</h2>
          <p id="profile-drafts-status" role="status">Loading drafts…</p>
          <div id="profile-drafts-list"></div>
        </section>
        <section id="saved" class="panel profile-posts" data-profile-section hidden>
          <h2>Saved</h2>
          <h3>Posts</h3>
          <p id="profile-saved-status" role="status">Loading saved posts…</p>
          <div id="profile-saved-posts"></div>
          <h3>Meals and places</h3>
          <p id="profile-food-status" role="status">Loading saved meals and places…</p>
          <div id="profile-food-list"></div>
          <a href="/find-food">Find meals and places</a>
        </section>
        <section id="goals" class="panel profile-posts" data-profile-section hidden>
          <h2>My goals</h2>
          <p id="profile-goals-status" role="status">Loading your goals…</p>
          <dl id="profile-goals-summary" class="profile-goals-summary"></dl>
          <a class="button" href="/my-goals">Edit goals</a>
        </section>
      </div>
    </div>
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
const bare = new Set(['', 'find-food', 'place', 'post']);
const maps = new Set(['', 'find-food', 'place']);
const pageScripts = { '': '/food.js', 'find-food': '/food.js', place: '/place.js', 'my-goals': '/goals.js' };
const current = (href, slug) => href === '/' + slug || (href === '/find-food' && slug === '');

const header = slug => `<header class="site-nav"><nav class="wrap nav-inner" aria-label="Main navigation">
<a href="/" class="brand"><img class="brand-logo" src="/images/hibiscus.png" alt="" width="34" height="32"><span class="brand-name">Fuel for Thought</span></a>
<span class="brand-tag">UH Mānoa</span>
<div class="nav-links">${tabs.map(([label, href]) => `<a href="${href}"${current(href, slug) ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>
<div class="nav-icons">
<a class="nav-icon" href="/my-profile#saved" aria-label="Saved posts" title="Saved posts">${icons.bookmark}</a>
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
    '<script type="module" src="/community.js"></script><script type="module" src="/auth-nav.js"></script><script type="module" src="/auth-form.js"></script><script type="module" src="/password-visibility.js"></script>',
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
${authDialog}
${helpGuide(slug === 'admin')}
<footer class="site-footer"><div class="wrap footer-inner"><div><strong>Fuel for Thought</strong><br>Affordable, healthy food near UH Mānoa.</div><div>An ICS 314 project, University of Hawaiʻi at Mānoa<br><a href="https://fuel-for-thought.github.io/fuel-for-thought.io/">Project home page</a> · <a href="/contact">Contact us</a></div></div></footer>
</body></html>`);
}

// Existing bookmarks open the shared dialog over the destination page.
for (const route of ['sign-in', 'sign-up']) {
  await writeFile(`dist/${route}.html`, `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Fuel for Thought</title>
<script type="module" src="/auth-form.js"></script></head>
<body><a href="/community?auth=${route}">Continue to Fuel for Thought</a></body></html>`);
}
