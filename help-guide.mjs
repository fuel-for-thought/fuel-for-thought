const topics = [
  ['Find a meal and check hours', [
    'Open <a href="/find-food">Find food</a> and search for a meal, restaurant, or area. Combine filters such as Under $10, Walk from campus, and Vegetarian to narrow the results.',
    'Select Open now to see places whose listed hours say they are open. Use Sort by to order the results by price, walking time, or nutrition.',
    'Each card shows a menu item and price. Select Show more to see other matching items, or select the restaurant name to see its full menu, hours, map, and walking directions.',
  ]],
  ['Write a Community post or save a draft', [
    'Sign in and select New post on <a href="/community">Community</a>.',
    'Search for a place and select it from the suggestions to link it to your post. If it isn’t listed, type its name. Enter what you ordered and add a rating, what you paid, travel times, or tags as applicable.',
    'Use the photo field to attach pictures. The accepted formats and file size limit are listed beneath it.',
    'Publish when you’re ready, or choose Save draft. To finish later, open <a href="/my-profile#drafts">My profile → Drafts</a> and select Resume draft.',
  ]],
  ['Comment, reply, and mark posts helpful', [
    'Select a post title to open the discussion. Sign in and use Add a comment to leave a message.',
    'Select the speech bubble below a comment to reply to it in up to 100 words. Your reply appears below that comment with a short quote. Select the reply count to expand or collapse the thread.',
    'Select the thumbs-up to mark a post helpful. Use the trash icon to delete your own comment or reply when needed.',
  ]],
  ['Find your posts, saved items, and goals', [
    'Open <a href="/my-profile">My profile</a> and use the section links to switch between your account, posts, comments, drafts, saved items, and goals.',
    'Select a title under My posts or My comments to return to its discussion. Use Save post in Community or Save meal on a menu to keep it under Saved.',
    'Open <a href="/my-goals">My goals</a> to set an optional budget, nutrition preferences, or walking limit. Find food can use those preferences to narrow its results.',
  ]],
  ['Report a price or get more help', [
    'If a menu price is outdated, sign in and select Report price on that menu item. Submit what you paid.',
    'For a missing menu item, a correction, or a question, use <a href="/contact">Contact us</a> and include the place or page name so the team can find it.',
  ]],
];

const adminTopics = [
  ['Review users, posts, and comments', [
    'Sign in with an admin account and open Admin from My profile.',
    'Choose Users, Posts, or Comments. Use the search field and Sort by to narrow the table. Select a username to see that person’s activity, then choose posts, comments, or both.',
    'Open a post title to read the full discussion. Use the trash icon and confirmation prompt when you need to remove a post or comment.',
  ]],
  ['Change a display name in Neon', [
    'In Neon, select the database branch connected to the site you want to update. Open Postgres database → Tables and select public.users.',
    'Find the account by email, edit its name cell, and save. Refresh the website to see the updated display name on existing posts and comments.',
  ]],
];

export function helpGuide(isAdminPage) {
  const sections = isAdminPage ? [...adminTopics, ...topics] : topics;
  return `<button type="button" id="help-trigger" class="help-trigger" aria-haspopup="dialog"><span aria-hidden="true">?</span> Help</button>
<dialog id="help-dialog" class="help-dialog" aria-labelledby="help-heading">
  <header>
    <h2 id="help-heading">Help</h2>
    <form method="dialog"><button class="review-secondary" type="submit" autofocus>Close</button></form>
  </header>
  ${sections.map(([title, steps]) => `<details><summary>${title}</summary><ol>${steps.map(step => `<li>${step}</li>`).join('')}</ol></details>`).join('\n  ')}
</dialog>
<script type="module" src="/help-guide.js"></script>`;
}
