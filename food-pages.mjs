import { icons } from './public/icons.js';

// The home page and /find-food: search, filters, meal cards, and a map of places to eat.
// public/food.js fills in the meals and the map from /api/restaurants.
const chips = [
  ['open', '', 'Open now'],
  ['under10', icons.tag, 'Under $10'],
  ['walk', icons.walk, 'Walk from campus'],
  ['vegetarian', icons.leaf, 'Vegetarian'],
  ['protein', icons.dumbbell, 'High protein'],
  ['lowcal', icons.bowl, 'Under 600 cal'],
];
const loadingCard = `<div class="meal-card is-loading" aria-hidden="true"><div class="meal-photo"></div><div class="meal-body"><span></span><span></span><span></span></div></div>`;

export const foodPage = `<section class="food-hero">
  <img class="hero-leaf" src="/images/monstera.png" alt="" width="314" height="144">
  <div class="wrap">
    <h1>Find food near Mānoa</h1>
    <form class="food-search" id="food-search" role="search">
      <label class="search-field">
        <span class="visually-hidden">Search meals or places</span>
        ${icons.search}
        <input id="food-query" type="search" name="q" placeholder="Search meals or places" autocomplete="off" enterkeyhint="search" aria-keyshortcuts="/">
        <kbd class="search-key" aria-hidden="true" title="Press / to search">/</kbd>
      </label>
      <button class="search-button" type="submit">Search</button>
    </form>
    <div class="food-tools">
      <div class="chips" role="group" aria-label="Filter places">
        ${chips.map(([key, icon, label]) => `<button class="chip" type="button" data-filter="${key}" aria-pressed="false">${icon}<span>${label}</span></button>`).join('\n        ')}
      </div>
      <div class="food-actions">
      <button class="generate-button" id="generate-meal" type="button" aria-controls="meal-generator">${icons.dice}<span>Generate a meal</span></button>
      <label class="sort-select">
        <span class="visually-hidden">Sort places</span>
        <select id="food-sort">
          <option value="recommended">Sort by</option>
          <option value="protein">Most protein</option>
          <option value="calories">Fewest calories</option>
          <option value="price">Price: low to high</option>
          <option value="walk">Shortest walk</option>
          <option value="name">Name: A to Z</option>
        </select>
      </label>
      </div>
    </div>
  </div>
</section>
<section class="food-results" aria-labelledby="results-heading">
  <div class="wrap">
    <section class="meal-generator" id="meal-generator" aria-label="Generated meal" tabindex="-1" hidden></section>
    <div class="goals-banner" id="goals-banner" role="status" hidden></div>
    <div class="results-head">
      <h2 id="results-heading">Places to eat on and near campus</h2>
      <p id="results-status" role="status" aria-live="polite">Loading places…</p>
    </div>
    <div class="meal-grid" id="meal-grid">${loadingCard.repeat(6)}</div>
    <div class="empty-state" id="meal-empty" hidden><p>No places match. Try removing a filter or a different search.</p><button class="text-button" type="button" id="clear-filters">Clear search and filters</button></div>
    <p class="fine data-note">Prices come from menus we checked or from students who paid them, so confirm at the counter. Nutrition is per regular serving: official numbers where the restaurant publishes them, otherwise our estimate (marked est.). Photos show the kind of dish, not the exact item, and come from Wikimedia Commons (<a href="/photo-credits">photo credits</a>). <span id="walk-origin-note">Walk times are estimated from Campus Center.</span></p>
    <noscript><p class="empty-state">Turn on JavaScript to see meals and the map.</p></noscript>
  </div>
</section>
<section class="food-map-section" aria-labelledby="map-heading">
  <div class="wrap">
    <div class="map-head">
      <div>
        <h2 id="map-heading">Places to eat near you</h2>
        <p>Gold pins are places with menus on Fuel for Thought. Green dots are other places nearby.</p>
      </div>
      <div class="map-actions">
        <button class="pill-button" id="locate-me" type="button">${icons.locate}<span>Use my location</span></button>
        <button class="pill-button is-quiet" id="search-area" type="button" hidden>${icons.refresh}<span>Search this area</span></button>
      </div>
    </div>
    <p class="map-status" id="map-status" role="status" aria-live="polite"></p>
    <div class="map-layout">
      <div class="food-map" id="food-map" role="region" aria-label="Map of places to eat near UH Mānoa"></div>
      <div class="place-panel">
        <ol class="place-list" id="place-list" aria-label="Places with menus"></ol>
        <details class="nearby-details" id="nearby-details" hidden>
          <summary id="nearby-summary">More places nearby</summary>
          <ul class="nearby-list" id="nearby-list"></ul>
          <p class="fine" id="nearby-credit"></p>
        </details>
      </div>
    </div>
  </div>
</section>`;

// /place?slug=…: public/place.js loads the place from /api/restaurants?slug=….
export const placePage = `<header class="banner place-hero">
  <div class="wrap">
    <a class="back-results" href="/find-food">Back to Find food</a>
    <h1 id="place-name">Loading place…</h1>
    <p id="place-sub"></p>
    <button class="report-button" id="save-place" type="button" hidden>Save place</button>
  </div>
</header>
<div class="wrap content">
  <p class="place-status" id="place-status" role="status" aria-live="polite"></p>
  <div class="place-body" id="place-body" hidden>
    <dl class="place-stats" id="place-stats"></dl>
    <div class="place-layout">
      <div>
        <section id="menu" aria-labelledby="menu-heading">
          <div class="menu-head">
            <h2 id="menu-heading">Menu, nutrition and prices</h2>
            <div class="menu-tools">
              <label class="sort-select menu-sort">
                <span class="visually-hidden">Sort this menu</span>
                <select id="menu-sort">
                  <option value="menu">Menu order</option>
                  <option value="protein">Most protein</option>
                  <option value="calories">Fewest calories</option>
                </select>
              </label>
              <label class="menu-filter" id="menu-filter-label" hidden>
                <span class="visually-hidden">Search this menu</span>
                <input id="menu-filter" type="search" placeholder="Search this menu" autocomplete="off">
              </label>
            </div>
          </div>
          <div id="menu-rows"></div>
          <p class="menu-empty" id="menu-filter-empty" role="status" hidden>No items on this menu match.</p>
          <p class="fine" id="menu-note"></p>
          <p class="fine">Nutrition is for one regular serving. “Official” numbers come from the restaurant's published nutrition; the rest are our estimates from typical recipes and portions, so treat them as a guide, not a label.</p>
          <details class="photo-credits" id="photo-credits" hidden></details>
        </section>
        <section class="place-about" aria-labelledby="about-heading">
          <h2 id="about-heading">About this place</h2>
          <p id="place-description"></p>
          <dl class="place-details" id="place-details"></dl>
        </section>
      </div>
      <figure class="place-map">
        <div class="live-map" id="place-map" role="region" aria-label="Map"></div>
        <figcaption class="fine" id="place-map-caption"></figcaption>
      </figure>
    </div>
  </div>
</div>`;
