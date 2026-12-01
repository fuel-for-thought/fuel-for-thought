const meals = [
  { name: 'Shoyu tofu bowl', place: 'Mānoa Poke Stop', price: 9, walk: 8, tags: ['Vegetarian'], image: 'shoyu-tofu-bowl.jpg', href: '/place-1' },
  { name: 'Ahi poke bowl', place: 'Mānoa Poke Stop', price: 11.50, walk: 8, tags: ['High protein'], image: 'ahi-poke-bowl.jpg', href: '/place-1' },
  { name: 'Market lunch plate', place: 'Puck’s Alley Market', price: 8.50, walk: 18, tags: ['High protein'], image: 'teriyaki-lunch-plate.jpg', href: '/place-3' },
];

const demoMeals = [
  { slug: 'spam-musubi', name: 'Spam musubi duo', place: 'Campus grab-and-go', price: 6, walk: 5, tags: [], image: 'demo-musubi.jpg', description: 'Two grilled Spam and rice musubi wrapped in nori.' },
  { slug: 'chickpea-wrap', name: 'Chickpea salad wrap', place: 'Campus café', price: 8.75, walk: 6, tags: ['Vegetarian'], image: 'demo-salad.jpg', description: 'Chickpeas, crisp lettuce, and tomato in a soft tortilla.' },
  { slug: 'berry-parfait', name: 'Berry yogurt parfait', place: 'Campus café', price: 5.50, walk: 4, tags: ['Vegetarian'], image: 'demo-parfait.jpg', description: 'Yogurt layered with berries and crunchy granola.' },
  { slug: 'sesame-soba', name: 'Sesame soba bowl', place: 'University Avenue lunch counter', price: 9.25, walk: 11, tags: ['Vegetarian'], image: 'demo-noodles.jpg', description: 'Chilled soba with edamame, shredded vegetables, and sesame dressing.' },
  { slug: 'vegetable-curry', name: 'Vegetable curry plate', place: 'University Avenue lunch counter', price: 10.50, walk: 12, tags: ['Vegetarian'], image: 'demo-curry.jpg', description: 'Mild vegetable curry with carrots, potatoes, and steamed rice.' },
  { slug: 'turkey-avocado', name: 'Turkey avocado sandwich', place: 'Campus deli', price: 9.75, walk: 7, tags: ['High protein'], image: 'demo-sandwich.jpg', description: 'Sliced turkey, avocado, and greens on toasted bread.' },
  { slug: 'tropical-fruit', name: 'Tropical fruit cup', place: 'Campus grab-and-go', price: 4.50, walk: 5, tags: ['Vegetarian'], image: 'demo-fruit.jpg', description: 'A chilled cup of pineapple, papaya, and mango.' },
];

const catalog = [...meals, ...demoMeals.map(meal => ({ ...meal, href: '/meal-' + meal.slug }))];

const filters = [
  ['budget', 'Under $10'],
  ['walk', 'Within a 10-minute walk'],
  ['vegetarian', 'Vegetarian'],
  ['protein', 'High protein'],
];

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  trailingZeroDisplay: 'stripIfInteger',
});

function mealCards() {
  return catalog.map(meal => `<article class="meal-card" data-price="${meal.price}" data-walk="${meal.walk}" data-tags="${meal.tags.join('|')}">
    <a class="meal-link" href="${meal.href}">
      <img src="/images/${meal.image}" alt="" width="420" height="260" loading="lazy">
      <div class="meal-details">
        <h3>${meal.name}</h3>
        <span class="meal-price">${currency.format(meal.price)}</span>
        <p class="meal-place">${meal.place}</p>
        <p class="meal-meta">${meal.walk} min walk${meal.tags.length ? ` <span aria-hidden="true">·</span> ${meal.tags.join(', ')}` : ''}</p>
      </div>
    </a>
  </article>`).join('');
}

function searchForm(id) {
  return `<form action="/find-food" method="get" class="meal-search" id="${id}">
    <label class="visually-hidden" for="${id}-query">Search meals or places</label>
    <input id="${id}-query" type="search" name="q" placeholder="Search meals or places">
    <button class="button" type="submit">Search</button>
  </form>`;
}

export const foodHome = `<div class="discovery">
  <section class="discovery-hero">
    <div class="discovery-intro">
      <h1>Find good food<br>near <span>Mānoa</span></h1>
      ${searchForm('home-search')}
      <ul class="discovery-shortcuts" aria-label="Quick meal filters">
        ${filters.filter(([id]) => id !== 'vegetarian').map(([id, label]) =>
          `<li><a href="/find-food?${id}=1">${label}</a></li>`).join('')}
      </ul>
    </div>
    <img class="discovery-hero-image" src="/images/hawaii-hall.jpg" alt="Hawaiʻi Hall and the palm-lined lawn at UH Mānoa" width="676" height="381" fetchpriority="high">
  </section>
  <section class="discovery-section wrap" aria-labelledby="near-campus">
    <div class="discovery-section-heading">
      <h2 id="near-campus">Near campus</h2><a href="/find-food">Browse all meals</a>
    </div>
    <div class="meal-grid">${mealCards()}</div>
    <p class="fine">Sample meals and illustrative photos.</p>
  </section>
</div>`;

export const findFood = `<div class="discovery">
  <section class="discovery-section wrap" aria-labelledby="find-food-heading">
    <h1 id="find-food-heading">Find food near Mānoa</h1>
    ${searchForm('meal-search')}
    <div class="discovery-controls">
      <fieldset class="discovery-filters" aria-label="Filter meals">
        ${filters.map(([id, label]) => `<label><input type="checkbox" name="${id}" value="1" form="meal-search"><span>${label}</span></label>`).join('')}
      </fieldset>
      <label class="meal-sort">Sort by
        <select name="sort" form="meal-search">
          <option value="">Featured</option><option value="price">Lowest price</option><option value="walk">Shortest walk</option>
        </select>
      </label>
    </div>
    <p id="meal-count" class="meal-count" role="status"></p>
    <h2 class="visually-hidden">Meal results</h2>
    <div id="meal-results" class="meal-grid" aria-label="Meal results">${mealCards()}</div>
    <p id="meal-empty" hidden>No meals match. Try a different search or clear a filter.</p>
    <p class="fine">Sample meals, prices, and walking times. Photos are illustrative.</p>
  </section>
</div>
<script type="module" src="/find-food.js"></script>`;

export const demoMealPages = demoMeals.map(meal => [
  'meal-' + meal.slug,
  meal.name,
  meal.place,
  `<article class="demo-meal-detail narrow">
    <img src="/images/${meal.image}" alt="" width="676" height="450">
    <p><strong class="meal-price">${currency.format(meal.price)}</strong> · ${meal.walk} min walk${meal.tags.length ? ' · ' + meal.tags.join(', ') : ''}</p>
    <p>${meal.description}</p>
    <p class="fine">Demo listing with an illustrative photo.</p>
    <a href="/find-food">Back to Find food</a>
  </article>`,
]);
