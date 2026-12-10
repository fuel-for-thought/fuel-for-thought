import { placeCovers } from './place-covers.js';
// Find food page (also the home page): search, filters, sorting, meal cards and the map.
import { formatHours, openingStatus } from './open-hours.js';
import { distanceMeters, hasPoint, transportEstimates, WALKABLE_MINUTES, withWalkTimes } from './geo.js';
import { byNutritionGoal, fitsNutrition, goalFilters } from './goal-filters.js';
import { icons } from './icons.js';
import { fromPrice, isMealItem } from './prices.js';
import { mealPool, pickKey, pickMeal, pickReasons } from './meal-generator.js';
import { L, createMap, esc, getJson, money, nutritionShort, originIcon, pinIcon, placeUrl, reduceMotion, safeUrl, shortWhere, youIcon } from './food-common.js';

const grid = document.querySelector('#meal-grid');
if (grid) start();

function start() {
  const $ = selector => document.querySelector(selector);
  const els = {
    status: $('#results-status'),
    empty: $('#meal-empty'),
    form: $('#food-search'),
    query: $('#food-query'),
    chips: [...document.querySelectorAll('.chip[data-filter]')],
    sort: $('#food-sort'),
    originNote: $('#walk-origin-note'),
    resultsHeading: $('#results-heading'),
    map: $('#food-map'),
    mapStatus: $('#map-status'),
    list: $('#place-list'),
    locate: $('#locate-me'),
    searchArea: $('#search-area'),
    nearbyDetails: $('#nearby-details'),
    nearbySummary: $('#nearby-summary'),
    nearbyList: $('#nearby-list'),
    nearbyCredit: $('#nearby-credit'),
    goalsBanner: $('#goals-banner'),
    generate: $('#generate-meal'),
    generator: $('#meal-generator'),
  };
  const state = {
    places: [],
    campus: null,
    origin: null,
    fromYou: false,
    query: '',
    filters: new Set(),
    sort: 'recommended',
    map: null,
    pinLayer: null,
    pins: new Map(),
    nearbyLayer: null,
    nearbyCenter: null,
    youMarker: null,
    credited: new Set(),
    goals: null,
    goalsOn: true,
    recentPicks: [],
  };

  // ---------- Searching, filtering and sorting ----------

  const fold = text => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[ʻ’']/g, '').toLowerCase();
  const matchesQuery = text => fold(state.query).split(/\s+/).filter(Boolean).every(word => fold(text).includes(word));
  const placeText = place => [place.name, place.category, place.locationName, place.area, ...place.tags, ...place.meals.map(meal => meal.name)].join(' ');

  const FILTERS = {
    under10: ({ meal }) => meal.price !== null && meal.price < 10 && isMealItem(meal),
    open: ({ hours }) => hours.open,
    walk: ({ place }) => place.walkMinutes !== null && place.walkMinutes <= WALKABLE_MINUTES,
    vegetarian: ({ meal, place }) => meal.tags.includes('Vegetarian') || place.tags.includes('Vegetarian'),
    // 25 g of protein or more when the nutrition is known, otherwise the menu's High protein tag.
    protein: ({ meal }) => (meal.nutrition ? meal.nutrition.protein >= 25 : meal.tags.includes('High protein')),
    lowcal: ({ meal }) => Boolean(meal.nutrition) && meal.nutrition.calories <= 600 && isMealItem(meal),
  };
  const LAST = 1e9;
  const MEAL_FILTERS = ['under10', 'vegetarian', 'protein', 'lowcal'];
  const cheapest = meals => fromPrice(meals) ?? LAST;
  const walk = card => card.place.walkMinutes ?? LAST;
  const byName = (a, b) => a.place.name.localeCompare(b.place.name);
  const fastFood = new Set([
    'll-hawaiian-barbecue-paradise-palms',
    'panda-express-paradise-palms',
    'dunkin-paradise-palms',
    'subway-campus-center',
    'taco-bell-campus-center',
    'starbucks-campus-center',
    'starbucks-gateway-cafe',
    'jamba-campus-center',
    'ding-tea-campus-center',
  ]);
  const coverOrder = ({ place }) => {
    if (!placeCovers[place.slug]) return 2;
    return fastFood.has(place.slug) ? 1 : 0;
  };
  const activeGoals = () => (state.goalsOn && state.goals?.active ? state.goals : null);
  // The meal on a card that best fits the student's nutrition goal (or the first meal, without one).
  const bestMeal = card => [...card.meals].filter(meal => meal.nutrition && isMealItem(meal)).sort(byNutritionGoal(activeGoals()))[0] ?? null;
  const mostProtein = card => Math.max(-1, ...card.meals.filter(meal => meal.nutrition && isMealItem(meal)).map(meal => meal.nutrition.protein));
  const fewestCalories = card => Math.min(LAST, ...card.meals.filter(meal => meal.nutrition && isMealItem(meal)).map(meal => meal.nutrition.calories));
  const SORTS = {
    // Group by cover first, then apply the usual ranking within each group.
    recommended: (a, b) => {
      const coverDifference = coverOrder(a) - coverOrder(b);
      if (coverDifference) return coverDifference;
      const goals = activeGoals();
      if (goals?.nutrition) {
        const [x, y] = [bestMeal(a), bestMeal(b)];
        if (x && y) return byNutritionGoal(goals)(x, y) || walk(a) - walk(b);
        if (x || y) return Number(!x) - Number(!y);
      }
      return Number(cheapest(b.meals) < LAST) - Number(cheapest(a.meals) < LAST)
        || Number(b.meals.length > 0) - Number(a.meals.length > 0) || walk(a) - walk(b) || byName(a, b);
    },
    protein: (a, b) => mostProtein(b) - mostProtein(a) || walk(a) - walk(b) || byName(a, b),
    calories: (a, b) => fewestCalories(a) - fewestCalories(b) || walk(a) - walk(b) || byName(a, b),
    price: (a, b) => cheapest(a.meals) - cheapest(b.meals) || walk(a) - walk(b) || byName(a, b),
    walk: (a, b) => walk(a) - walk(b) || cheapest(a.meals) - cheapest(b.meals) || byName(a, b),
    name: byName,
  };

  // One card per place. With a search or a food filter on, the card lists the foods that match.
  // The student's saved goals, applied on top of the chips: over-budget meals, non-vegetarian food,
  // or places past their walking limit drop out. Meals without a known price stay in.
  function fitsGoals({ meal, place }) {
    const goals = state.goalsOn && state.goals?.active ? state.goals : null;
    if (!goals) return true;
    if (goals.perMeal !== null && meal.price !== null && meal.price > goals.perMeal) return false;
    if (goals.vegetarian && !(meal.tags.includes('Vegetarian') || place.tags.includes('Vegetarian'))) return false;
    if (!fitsNutrition(goals, meal.nutrition)) return false;
    return true;
  }

  function visiblePlaces() {
    const mealFilters = [...state.filters].filter(key => MEAL_FILTERS.includes(key));
    const goals = state.goalsOn && state.goals?.active ? state.goals : null;
    const goalNeedsMeal = goals && (goals.vegetarian || goals.nutrition || goals.mealCalories !== null);
    const now = new Date();
    return state.places.flatMap(place => {
      const hours = openingStatus(place.hours, now);
      if (state.filters.has('open') && !FILTERS.open({ hours })) return [];
      if (state.filters.has('walk') && !FILTERS.walk({ place })) return [];
      if (goals?.maxWalk && place.walkMinutes !== null && place.walkMinutes > goals.maxWalk) return [];
      const placeMatches = matchesQuery([place.name, place.category, place.locationName, place.area, ...place.tags].join(' '));
      const meals = place.meals
        .filter(meal => placeMatches || matchesQuery([meal.name, ...meal.tags].join(' ')))
        .filter(meal => mealFilters.every(key => FILTERS[key]({ meal, place })))
        .filter(meal => fitsGoals({ meal, place }));
      const overBudget = Boolean(goals && goals.perMeal !== null && place.meals.length > 0 && !meals.length);
      if (!meals.length && (mealFilters.length || goalNeedsMeal || overBudget || !placeMatches)) return [];
      return [{ place, meals, hours }];
    }).sort(SORTS[state.sort] || SORTS.recommended);
  }

  function foodRow(meal, showNutrition = true) {
    const price = meal.price !== null ? `<span class="food-price">${money(meal.price)}</span>`
      : meal.priceNote ? `<span class="food-price is-missing">${esc(meal.priceNote)}</span>`
      : '<span class="food-price is-missing">Price not listed</span>';
    const facts = showNutrition && meal.nutrition ? `<span class="food-nutrition">${esc(nutritionShort(meal.nutrition))}${meal.nutrition.basis === 'estimate' ? ' <abbr title="Estimated for a typical serving">est.</abbr>' : ''}</span>` : '';
    return `<li><span class="food-text"><span class="food-name">${esc(meal.name)}</span>${facts}</span>${price}</li>`;
  }

  // enterIndex is set only on the first render, so cards fade in once after the loading skeletons, not on every filter.
  function card({ place, meals, hours }, enterIndex = null) {
    // Meals before snacks and drinks. With a nutrition goal (or the protein and calorie sorts) the best
    // fits come first; otherwise priced items first, so the card leads with real meals.
    const goals = activeGoals();
    const nutritionOrder = goals?.nutrition ? byNutritionGoal(goals)
      : state.sort === 'protein' || state.filters.has('protein') ? byNutritionGoal({ nutrition: 'High protein' })
      : state.sort === 'calories' ? byNutritionGoal({ nutrition: 'Low calorie' }) : null;
    const [featured, ...more] = [...meals].sort((a, b) => Number(isMealItem(b)) - Number(isMealItem(a))
      || (nutritionOrder ? nutritionOrder(a, b) : 0) || Number(b.price !== null) - Number(a.price !== null));
    const cover = placeCovers[place.slug];
    const initials = place.name.match(/[\p{L}\p{N}]+/gu)?.slice(0, 2).map(word => word[0]).join('').toUpperCase() || '•';
    const coverSrc = cover?.src ?? (cover ? 'https://commons.wikimedia.org/wiki/Special:FilePath/'
      + encodeURIComponent(cover.file.replaceAll(' ', '_')) + '?width=640' : '');
    const startingPrice = fromPrice(meals);
    const trips = place.walkMinutes === null ? [] : [
      ['Walk', place.walkMinutes],
      ...transportEstimates(place.distanceM),
    ];
    const foods = featured
      ? `<ul class="spot-foods">${foodRow(featured, false)}</ul>`
      : `<p class="spot-hours">${esc(place.hours ? formatHours(place.hours) : 'Menu coming soon')}</p>`;
    const remainingMenu = more.length ? `<details class="spot-menu">
      <summary><span class="spot-menu-more">Show ${more.length} more</span><span class="spot-menu-less">Show less</span></summary>
      <ul class="spot-foods spot-foods-extra">${more.map(meal => foodRow(meal)).join('')}</ul>
    </details>` : '';
    const enter = enterIndex === null ? '' : ` style="--i: ${Math.min(enterIndex, 8)}"`;
    return `<article class="meal-card spot-card${enterIndex === null ? '' : ' is-entering'}"${enter}>
      <a class="meal-link" href="${placeUrl(place.slug)}">
        <div class="meal-photo place-cover${cover?.logo ? ' is-logo' : ''}" aria-hidden="true">
          <span>${esc(initials)}</span>
          ${coverSrc ? `<img src="${esc(coverSrc)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onload="this.previousElementSibling.hidden = true" onerror="this.remove()">` : ''}
        </div>
        <div class="meal-body">
          <div class="meal-head"><div>
            <h3>${esc(place.name)}</h3>
            <p class="meal-place">${esc(place.category)} · ${esc(shortWhere(place))}</p>
            <p class="spot-status${hours.open ? ' is-open' : ''}">${esc(hours.label)}</p>
          </div></div>
        </div>
      </a>
      <div class="meal-body spot-menu-body">
        ${foods}
        ${remainingMenu}
        ${startingPrice === null ? '' : `<p class="spot-starting-price">From <strong>${money(startingPrice)}</strong></p>`}
        ${trips.length ? `<dl class="spot-travel" aria-label="Estimated travel times">
          ${trips.map(([mode, minutes]) => `<div><dt>${mode}</dt><dd>~${minutes} min</dd></div>`).join('')}
        </dl>` : `<p class="spot-area">${esc(place.area)}</p>`}
      </div>
    </article>`;
  }

  function renderMeals() {
    const cards = visiblePlaces();
    const firstRender = !state.rendered;
    state.rendered = true;
    grid.innerHTML = cards.map((item, index) => card(item, firstRender ? index : null)).join('');
    els.empty.hidden = cards.length > 0;
    renderGoalsBanner();
    const filtered = state.query || state.filters.size || (state.goalsOn && state.goals?.active);
    els.status.textContent = !cards.length ? 'No places match'
      : filtered ? `Showing ${cards.length} of ${state.places.length} places` : `${state.places.length} places on and near campus`;
  }

  // ---------- Generate a meal ----------

  // Picks one real menu item from the places on screen (search, chips and goals all apply) and shows
  // it above the results, with "Generate another" for a new pick.
  function generateMeal() {
    const goals = activeGoals();
    const pick = pickMeal(mealPool(visiblePlaces()), { goals, recent: state.recentPicks });
    const panel = els.generator;
    panel.hidden = false;
    if (!pick) {
      panel.innerHTML = `<div class="generator-body"><p class="generator-eyebrow">${icons.dice} Generate a meal</p>
        <h2>No meals match right now</h2>
        <p>Try removing a filter or clearing your search, then generate again.</p>
        <div class="generator-actions"><button class="text-button" type="button" data-generator="close">Close</button></div></div>`;
    } else {
      state.recentPicks = [...state.recentPicks, pickKey(pick)].slice(-12);
      const { meal, place, hours } = pick;
      const photo = meal.photo?.src && /^https:\/\/commons\.wikimedia\.org\//.test(meal.photo.src) ? meal.photo.src : null;
      const reasons = pickReasons(pick, { goals, filters: [...state.filters] });
      const price = meal.price !== null ? money(meal.price) : meal.priceNote || 'Price not listed';
      const n = meal.nutrition;
      const macros = n ? `<dl class="generator-macros" aria-label="Nutrition per serving${n.basis === 'estimate' ? ', estimated' : ''}">
          ${[['Calories', n.calories.toLocaleString('en-US'), ''], ['Protein', n.protein, 'g'], ['Carbs', n.carbs, 'g'], ['Fat', n.fat, 'g']]
            .map(([label, value, unit]) => `<div><dt>${label}</dt><dd>${esc(value)}${unit ? `<span> ${unit}</span>` : ''}</dd></div>`).join('')}
        </dl>${n.basis === 'estimate' ? '<p class="generator-note">Estimated for a typical serving.</p>' : ''}` : '<p class="generator-note">Nutrition isn’t listed for this item yet.</p>';
      panel.innerHTML = `${photo ? `<div class="generator-photo"><img src="${esc(photo)}" alt="" decoding="async" referrerpolicy="no-referrer" onerror="this.parentElement.remove()"></div>` : ''}
        <div class="generator-body">
          <p class="generator-eyebrow">${icons.dice} Your generated meal</p>
          <h2>${esc(meal.name)}</h2>
          <p class="generator-place"><a href="${placeUrl(place.slug)}">${esc(place.name)}</a> · ${esc(shortWhere(place))}<span class="spot-status${hours.open ? ' is-open' : ''}">${esc(hours.label)}</span></p>
          <p class="generator-facts"><strong class="${meal.price === null ? 'is-missing' : ''}">${esc(price)}</strong></p>
          ${macros}
          ${reasons.length ? `<ul class="generator-reasons" aria-label="Why this meal">${reasons.map(reason => `<li>${esc(reason)}</li>`).join('')}</ul>` : ''}
          <div class="generator-actions">
            <button class="button" type="button" data-generator="again">${icons.refresh}<span>Generate another</span></button>
            <a class="pill-button" href="${placeUrl(place.slug)}">See the menu</a>
            <button class="text-button" type="button" data-generator="close">Close</button>
          </div>
        </div>`;
    }
    els.generate.setAttribute('aria-expanded', 'true');
    panel.classList.remove('is-new');
    void panel.offsetWidth; // restart the fade-in for each new pick
    if (!reduceMotion()) panel.classList.add('is-new');
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'nearest' });
  }

  function closeGenerator() {
    els.generator.hidden = true;
    els.generator.replaceChildren();
    els.generate.setAttribute('aria-expanded', 'false');
    els.generate.focus();
  }

  function renderGoalsBanner() {
    const goals = state.goals;
    if (!goals?.active) {
      els.goalsBanner.hidden = true;
      return;
    }
    els.goalsBanner.hidden = false;
    els.goalsBanner.innerHTML = state.goalsOn
      ? `<span><strong>Using your goals:</strong> ${esc(goals.used.join(' · '))}.${goals.unchecked.length ? ` Not checked yet: ${esc(goals.unchecked.join(', '))}.` : ''}</span>
         <span class="goals-actions-inline"><button class="text-button" type="button" data-goals="off">Show everything</button><a href="/my-goals">Edit goals</a></span>`
      : `<span>Your goals are off, so you're seeing everything.</span>
         <span class="goals-actions-inline"><button class="text-button" type="button" data-goals="on">Use my goals</button><a href="/my-goals">Edit goals</a></span>`;
  }

  // Signed-in students' goals come from their account; guests' from what they typed on My goals.
  async function loadGoals() {
    try {
      const response = await fetch('/api/goals', { cache: 'no-store' });
      if (response.ok) return (await response.json()).goals;
    } catch { /* fall back to the draft */ }
    try {
      return JSON.parse(localStorage.getItem('fuel-for-thought:goals'));
    } catch {
      return null;
    }
  }

  function renderPlaces() {
    const places = state.places.filter(place => matchesQuery(placeText(place)))
      .sort((a, b) => (a.walkMinutes ?? LAST) - (b.walkMinutes ?? LAST) || a.name.localeCompare(b.name));
    els.list.innerHTML = places.map(place => {
      const facts = [place.category, shortWhere(place), place.walkMinutes !== null ? `${place.walkMinutes} min walk` : '',
        place.fromPrice !== null ? `from ${money(place.fromPrice)}` : ''].filter(Boolean).join(' · ');
      return `<li class="place-item" data-slug="${esc(place.slug)}">
        <div>
          <a class="place-name" href="${placeUrl(place.slug)}">${esc(place.name)}</a>
          <p class="place-meta">${esc(facts)}</p>
        </div>
        <button class="map-jump" type="button" data-slug="${esc(place.slug)}" aria-label="Show ${esc(place.name)} on the map"${hasPoint(place) ? '' : ' disabled'}>${icons.locate}</button>
      </li>`;
    }).join('') || '<li class="place-item">No places match your search.</li>';
  }

  function render() {
    renderMeals();
    renderPlaces();
    if (state.pinLayer) drawPins();
  }

  // Keeps the search and filters in the address bar, so a filtered list can be shared or reloaded.
  function saveToUrl() {
    const params = new URLSearchParams();
    if (state.query) params.set('q', state.query);
    if (state.filters.size) params.set('filter', [...state.filters].join(','));
    if (state.sort !== 'recommended') params.set('sort', state.sort);
    if (!state.goalsOn) params.set('goals', 'off');
    const search = params.toString();
    history.replaceState(null, '', location.pathname + (search ? '?' + search : '') + location.hash);
  }

  function readFromUrl() {
    const params = new URLSearchParams(location.search);
    state.query = params.get('q') || '';
    els.query.value = state.query;
    for (const key of (params.get('filter') || '').split(',')) if (FILTERS[key]) state.filters.add(key);
    for (const chip of els.chips) chip.setAttribute('aria-pressed', String(state.filters.has(chip.dataset.filter)));
    state.goalsOn = params.get('goals') !== 'off';
    const sort = params.get('sort');
    if (SORTS[sort]) state.sort = els.sort.value = sort;
  }

  // ---------- Map ----------

  const similar = (a, b) => {
    const x = fold(a).replace(/[^a-z0-9]/g, '');
    const y = fold(b).replace(/[^a-z0-9]/g, '');
    return x.slice(0, 6) === y.slice(0, 6);
  };

  function groupByPoint(places) {
    const groups = new Map();
    for (const place of places.filter(hasPoint)) {
      const key = `${place.lat.toFixed(5)},${place.lng.toFixed(5)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(place);
    }
    return [...groups.values()];
  }

  function popupHtml(places) {
    const title = places.length > 1 ? (places[0].locationName || places[0].area).split(',')[0] : '';
    return `${title ? `<strong class="popup-title">${esc(title)}</strong>` : ''}<ul class="popup-list">${places.map(place => {
      const facts = [place.category, place.walkMinutes !== null ? `${place.walkMinutes} min walk` : '', place.fromPrice !== null ? `from ${money(place.fromPrice)}` : '']
        .filter(Boolean).join(' · ');
      return `<li><a href="${placeUrl(place.slug)}">${esc(place.name)}</a><small>${esc(facts)}</small></li>`;
    }).join('')}</ul>`;
  }

  function drawPins() {
    state.pinLayer.clearLayers();
    state.pins.clear();
    for (const places of groupByPoint(state.places)) {
      const marker = L.marker([places[0].lat, places[0].lng], {
        icon: pinIcon(places.length > 1 ? String(places.length) : ''),
        title: places.length > 1 ? `${places.length} places at ${(places[0].locationName || '').split(',')[0]}` : places[0].name,
        riseOnHover: true,
      }).bindPopup(popupHtml(places), { maxWidth: 290 });
      marker.addTo(state.pinLayer);
      for (const place of places) state.pins.set(place.slug, marker);
    }
  }

  function credit(text) {
    if (state.credited.has(text)) return;
    state.credited.add(text);
    state.map.attributionControl.addAttribution(text);
  }

  function drawNearby(data) {
    state.nearbyLayer?.remove();
    const ours = state.places.filter(hasPoint);
    // Skip OpenStreetMap entries that are one of our gold pins (same spot, or same name or building close by).
    const isOurs = spot => ours.some(place => {
      const meters = distanceMeters(place, spot);
      return meters < 15 || (meters < 60 && (similar(place.name, spot.name) || similar(place.locationName || '', spot.name)));
    });
    const others = data.places.filter(spot => !isOurs(spot));
    const center = state.nearbyCenter;
    others.sort((a, b) => distanceMeters(center, a) - distanceMeters(center, b));

    state.nearbyLayer = L.layerGroup(others.map(spot => L.circleMarker([spot.lat, spot.lng], {
      radius: 6, color: '#ffffff', weight: 2, fillColor: '#2c5b49', fillOpacity: 0.95,
    }).bindPopup(`<strong class="popup-title">${esc(spot.name)}</strong>${esc(spot.category)}${spot.address ? `<br>${esc(spot.address)}` : ''}${safeUrl(spot.url) ? `<br><a href="${esc(spot.url)}" target="_blank" rel="noopener">${data.source === 'yelp' ? 'View on Yelp' : 'View on OpenStreetMap'}</a>` : ''}`)));
    state.nearbyLayer.addTo(state.map);
    credit(data.source === 'yelp' ? 'Nearby places from <a href="https://www.yelp.com">Yelp</a>'
      : data.source === 'geoapify' ? 'Nearby places <a href="https://www.geoapify.com/">Powered by Geoapify</a>, © OpenStreetMap contributors'
      : 'Nearby places © OpenStreetMap contributors');

    els.nearbyDetails.hidden = others.length === 0;
    els.nearbySummary.textContent = `${others.length} more places nearby`;
    els.nearbyList.innerHTML = others.slice(0, 60).map(spot => `<li>${safeUrl(spot.url) ? `<a href="${esc(spot.url)}" target="_blank" rel="noopener">${esc(spot.name)}</a>` : esc(spot.name)}<small>${esc(spot.category)}</small></li>`).join('');
    els.nearbyCredit.textContent = data.attribution + '.';
  }

  async function loadNearby(point) {
    const lat = point.lat.toFixed(3);
    const lng = point.lng.toFixed(3);
    els.searchArea.disabled = true;
    els.mapStatus.textContent = 'Looking for other places nearby…';
    try {
      const data = await getJson(`/api/nearby?lat=${lat}&lng=${lng}&radius=800`);
      state.nearbyCenter = { lat: Number(lat), lng: Number(lng) };
      drawNearby(data);
      els.mapStatus.textContent = `Showing places within about half a mile of ${state.fromYou ? 'you' : 'this spot'}.`;
      els.searchArea.hidden = true;
    } catch {
      els.mapStatus.textContent = 'Other places nearby didn’t load. The gold pins still work, and you can try again.';
      els.searchArea.hidden = false;
    } finally {
      els.searchArea.disabled = false;
    }
  }

  function initMap() {
    state.map = createMap(els.map, state.origin, 16);
    // Campus Center usually has its own gold pin; only mark it separately when it doesn't.
    if (!state.places.some(place => hasPoint(place) && distanceMeters(place, state.campus) < 25)) {
      L.marker([state.campus.lat, state.campus.lng], { icon: originIcon(), keyboard: false, zIndexOffset: -500 })
        .bindTooltip(state.campus.name).addTo(state.map);
    }
    state.pinLayer = L.layerGroup().addTo(state.map);
    drawPins();
    state.map.on('moveend', () => {
      if (!state.nearbyCenter) return;
      const center = state.map.getCenter();
      els.searchArea.hidden = distanceMeters(state.nearbyCenter, { lat: center.lat, lng: center.lng }) < 300;
    });
    loadNearby(state.origin);
  }

  function showPlaceOnMap(slug) {
    const marker = state.pins.get(slug);
    if (!marker) return;
    for (const item of els.list.querySelectorAll('.place-item')) item.classList.toggle('is-active', item.dataset.slug === slug);
    if (window.matchMedia('(max-width: 900px)').matches) els.map.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'center' });
    flyTo(marker.getLatLng(), 18);
    marker.openPopup();
  }

  // Walk times are measured from Campus Center, or from the student once they share their location.
  function setOrigin(point, fromYou) {
    state.origin = point;
    state.fromYou = fromYou;
    state.places = withWalkTimes(state.places, point);
    const walkChip = els.chips.find(chip => chip.dataset.filter === 'walk');
    walkChip.querySelector('span').textContent = fromYou ? 'Short walk from you' : 'Walk from campus';
    els.originNote.innerHTML = fromYou
      ? 'Walk times are estimated from your location. <button class="text-button" type="button" id="use-campus">Use Campus Center instead</button>'
      : 'Walk times are estimated from Campus Center.';
    render();
  }

  // Map moves glide, unless the visitor asked for less motion.
  function flyTo(latLng, zoom) {
    if (reduceMotion()) state.map.setView(latLng, zoom, { animate: false });
    else state.map.flyTo(latLng, zoom, { duration: 0.6 });
  }

  function clearSearchAndFilters() {
    state.query = '';
    els.query.value = '';
    state.filters.clear();
    for (const chip of els.chips) chip.setAttribute('aria-pressed', 'false');
    saveToUrl();
    render();
  }

  // ---------- Events ----------

  // "/" jumps to the search box from anywhere on the page; Escape clears it.
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    els.query.focus();
    els.query.select();
  });
  els.query.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !els.query.value) return;
    event.preventDefault();
    els.query.value = '';
    state.query = '';
    saveToUrl();
    render();
  });
  els.empty.addEventListener('click', event => {
    if (event.target.closest('#clear-filters')) clearSearchAndFilters();
  });

  els.form.addEventListener('submit', event => {
    event.preventDefault();
    state.query = els.query.value.trim();
    saveToUrl();
    render();
    els.resultsHeading.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  });
  els.query.addEventListener('input', () => {
    state.query = els.query.value.trim();
    saveToUrl();
    render();
  });
  for (const chip of els.chips) {
    chip.addEventListener('click', () => {
      const key = chip.dataset.filter;
      if (state.filters.has(key)) state.filters.delete(key);
      else state.filters.add(key);
      chip.setAttribute('aria-pressed', String(state.filters.has(key)));
      saveToUrl();
      renderMeals();
    });
  }
  els.sort.addEventListener('change', () => {
    state.sort = els.sort.value;
    saveToUrl();
    renderMeals();
  });
  els.generate.setAttribute('aria-expanded', 'false');
  els.generate.addEventListener('click', () => {
    if (!state.places.length) return;
    generateMeal();
  });
  els.generator.addEventListener('click', event => {
    const action = event.target.closest('[data-generator]')?.dataset.generator;
    if (action === 'again') generateMeal();
    if (action === 'close') closeGenerator();
  });
  els.goalsBanner.addEventListener('click', event => {
    const button = event.target.closest('[data-goals]');
    if (!button) return;
    state.goalsOn = button.dataset.goals === 'on';
    saveToUrl();
    renderMeals();
  });
  els.list.addEventListener('click', event => {
    const button = event.target.closest('.map-jump');
    if (button) showPlaceOnMap(button.dataset.slug);
  });
  els.searchArea.addEventListener('click', () => {
    const center = state.map.getCenter();
    loadNearby({ lat: center.lat, lng: center.lng });
  });
  document.addEventListener('click', event => {
    if (event.target.id !== 'use-campus') return;
    setOrigin(state.campus, false);
    state.youMarker?.remove();
    if (state.map) flyTo([state.campus.lat, state.campus.lng], 16);
    if (state.map) loadNearby(state.campus);
  });
  els.locate.addEventListener('click', () => {
    if (!state.campus) return;
    if (!navigator.geolocation) {
      els.mapStatus.textContent = 'This browser can’t share your location.';
      return;
    }
    els.locate.disabled = true;
    els.mapStatus.textContent = 'Finding your location…';
    navigator.geolocation.getCurrentPosition(position => {
      els.locate.disabled = false;
      const you = { lat: position.coords.latitude, lng: position.coords.longitude };
      if (distanceMeters(you, state.campus) > 25000) {
        els.mapStatus.textContent = 'You seem to be far from Mānoa, so walk times stay measured from Campus Center.';
        return;
      }
      setOrigin(you, true);
      if (!state.map) return;
      state.youMarker?.remove();
      state.youMarker = L.marker([you.lat, you.lng], { icon: youIcon(), keyboard: false, zIndexOffset: 500 }).bindTooltip('You are here').addTo(state.map);
      flyTo([you.lat, you.lng], 16);
      loadNearby(you);
    }, error => {
      els.locate.disabled = false;
      els.mapStatus.textContent = error.code === error.PERMISSION_DENIED
        ? 'Location is turned off for this site. Allow it in your browser to see walk times from where you are.'
        : 'We couldn’t find your location. Try again in a moment.';
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  });

  // ---------- Start ----------

  readFromUrl();
  Promise.all([getJson('/api/restaurants'), loadGoals()]).then(([data, goals]) => {
    state.goals = goalFilters(goals);
    state.campus = data.origin;
    state.origin = data.origin;
    state.places = data.restaurants;
    render();
    try {
      initMap();
    } catch (error) {
      console.error(error);
      els.mapStatus.textContent = 'The map couldn’t load. The list still works.';
    }
  }).catch(() => {
    grid.replaceChildren();
    els.status.textContent = '';
    els.empty.hidden = false;
    els.empty.textContent = 'Meals couldn’t load right now. Check your connection and refresh the page.';
    els.mapStatus.textContent = 'The map needs the meal list to load first.';
  });
}
