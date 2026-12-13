// Place page: /place?slug=… shows one place's menu, prices, hours and map, and lets
// signed-in students report what they paid.
import { formatHours } from './open-hours.js';
import { openAuth } from './auth-form.js';
import { requestJson } from './json-request.js';
import { distanceMeters, formatMiles, hasPoint, transportEstimates } from './geo.js';
import { L, createMap, esc, getJson, money, originIcon, pinIcon, reduceMotion, safeUrl } from './food-common.js';
import { fromPrice, isMealItem, SNACK_TAG } from './prices.js';

const heading = document.querySelector('#place-name');
if (heading) start();

const fold = text => String(text ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ʻ’']/g, '').toLowerCase();
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const hostOf = url => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

async function start() {
  const $ = selector => document.querySelector(selector);
  const els = {
    sub: $('#place-sub'),
    savePlace: $('#save-place'),
    status: $('#place-status'),
    body: $('#place-body'),
    stats: $('#place-stats'),
    rows: $('#menu-rows'),
    filter: $('#menu-filter'),
    filterLabel: $('#menu-filter-label'),
    filterEmpty: $('#menu-filter-empty'),
    menuNote: $('#menu-note'),
    sort: $('#menu-sort'),
    credits: $('#photo-credits'),
    description: $('#place-description'),
    details: $('#place-details'),
    map: $('#place-map'),
    caption: $('#place-map-caption'),
  };

  const problem = message => {
    document.title = 'Place not found | Fuel for Thought';
    heading.textContent = 'Place not found';
    els.status.innerHTML = `${esc(message)} <a href="/find-food">Browse places to eat</a>.`;
  };

  const slug = new URLSearchParams(location.search).get('slug');
  if (!slug) return problem('Pick a place from Find food to see its menu.');

  let data;
  try {
    data = await getJson('/api/restaurants?slug=' + encodeURIComponent(slug));
  } catch (error) {
    return problem(error.status === 404 ? 'We couldn’t find that place. It may have been removed or renamed.' : 'This place couldn’t load right now. Try refreshing the page.');
  }
  const { restaurant: place, origin } = data;
  const savedFood = { place: new Set(), meal: new Set() };

  function showBookmark(button, kind, id) {
    const saved = savedFood[kind].has(id);
    button.setAttribute('aria-pressed', String(saved));
    button.textContent = saved ? `Saved ${kind}` : `Save ${kind}`;
  }

  async function refreshBookmarks() {
    try {
      const { places, meals } = await requestJson('/api/saved-food');
      savedFood.place = new Set(places.map(item => item.id));
      savedFood.meal = new Set(meals.map(item => item.id));
      if (place.id) showBookmark(els.savePlace, 'place', place.id);
      for (const button of els.rows.querySelectorAll('[data-save-meal]')) {
        showBookmark(button, 'meal', Number(button.dataset.saveMeal));
      }
    } catch (error) {
      if (error.status !== 401) els.status.textContent = error.message;
    }
  }

  async function toggleBookmark(button, kind, id) {
    button.disabled = true;
    try {
      const { saved } = await requestJson('/api/saved-food', { kind, id, saved: !savedFood[kind].has(id) });
      if (saved) savedFood[kind].add(id);
      else savedFood[kind].delete(id);
      showBookmark(button, kind, id);
    } catch (error) {
      if (error.status === 401) openAuth({ message: 'Sign in to save meals and places.' });
      else els.status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  }

  if (place.id) {
    els.savePlace.hidden = false;
    els.savePlace.setAttribute('aria-pressed', 'false');
    els.savePlace.addEventListener('click', () => toggleBookmark(els.savePlace, 'place', place.id));
  }

  function priceCell(meal) {
    if (meal.price === null) return `<span class="price-missing">${esc(meal.priceNote || 'Not reported yet')}</span>`;
    let note = '';
    if (meal.reportedAt) {
      note = `Reported by a student, ${dateFormat.format(new Date(meal.reportedAt))}`;
    } else if (meal.priceSource) {
      const checked = meal.priceChecked ? `, checked ${monthFormat.format(new Date(meal.priceChecked))}` : '';
      note = safeUrl(meal.priceSourceUrl)
        ? `<a href="${esc(meal.priceSourceUrl)}" target="_blank" rel="noopener">${esc(meal.priceSource)}</a>${checked}`
        : esc(meal.priceSource) + checked;
    }
    return `<strong>${money(meal.price)}</strong>${note ? `<span class="price-note">${meal.reportedAt ? esc(note) : note}</span>` : ''}`;
  }

  // Nutrition first: calories and protein in bold, then carbs and fat, then where the numbers come from.
  function nutritionCell(meal) {
    const n = meal.nutrition;
    if (!n) return '<span class="price-missing">Depends on what you pick</span>';
    const source = n.basis === 'official'
      ? `Official, ${safeUrl(n.sourceUrl) ? `<a href="${esc(n.sourceUrl)}" target="_blank" rel="noopener">${esc(n.source)}</a>` : esc(n.source)}`
      : 'Estimate for a typical serving';
    return `<strong>${n.calories.toLocaleString('en-US')} cal · ${n.protein} g protein</strong>
      <span class="nutrition-more">${n.carbs} g carbs · ${n.fat} g fat</span>
      <span class="price-note nutrition-source">${source}</span>`;
  }

  const thumb = meal => (meal.photo?.src && (meal.photo.src.startsWith('/images/') || meal.photo.src.startsWith('https://commons.wikimedia.org/'))
    ? `<img class="menu-thumb" src="${esc(meal.photo.src)}" alt="" loading="lazy" decoding="async" width="56" height="56" referrerpolicy="no-referrer" onerror="this.remove()">`
    : '');

  const reportButton = meal => (meal.id ? `<button class="report-button" type="button" data-meal="${meal.id}">Report price</button>` : '');

  // Generate the Save Meal button separately so it can be restored after canceling a report.
  const saveMealButton = meal => (meal.id
    ? `<button class="report-button save-meal-button" type="button" data-save-meal="${meal.id}" aria-pressed="${savedFood.meal.has(meal.id)}">${savedFood.meal.has(meal.id) ? 'Saved meal' : 'Save meal'}</button>`
    : '');

  // Always restore both meal actions together.
  const mealActionButtons = meal => `${reportButton(meal)}${saveMealButton(meal)}`;

  const travelModes = new Map([
    ['Walk', place.walkMinutes],
    ...transportEstimates(place.distanceM),
  ]);
  const directionsModes = new Map([['Walk', 'walking'], ['Bike', 'bicycling'], ['Drive', 'driving'], ['Bus', 'transit']]);
  let travelMode = 'Walk';

  function renderStats() {
    const cheapest = fromPrice(place.meals);
    const from = cheapest !== null ? money(cheapest) : 'Not reported';
    const stats = [
      ['Meals from', from],
      ['Distance', place.distanceM !== null ? formatMiles(place.distanceM) : place.area === 'On campus' ? 'On campus' : 'Not mapped yet'],
      place.area === 'On campus' ? ['Meal plan', place.mealPlan ? 'Accepted' : 'Not accepted'] : ['Area', place.area],
    ];
    const empty = new Set(['Not reported', 'Not mapped yet']);
    const cards = stats.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd${empty.has(value) ? ' class="is-empty"' : ''}>${esc(value)}</dd></div>`);
    const minutes = travelModes.get(travelMode);
    const options = travelModes.size > 1
      ? `<label><span class="visually-hidden">Travel mode</span><select class="place-travel-select">${[...travelModes.keys()].map(mode =>
        `<option${mode === travelMode ? ' selected' : ''}>${mode}</option>`).join('')}</select></label>`
      : '';
    cards.splice(1, 0, `<div class="place-travel-stat"><dt>From ${esc(origin.name)}</dt>
      <dd${minutes == null ? ' class="is-empty"' : ''}><span aria-live="polite">${minutes == null ? 'Not mapped yet' : `About ${minutes} min`}</span>${options}</dd></div>`);
    els.stats.innerHTML = cards.join('');
    els.stats.querySelector('.place-travel-select')?.addEventListener('change', event => {
      travelMode = event.target.value;
      const time = travelModes.get(travelMode);
      els.stats.querySelector('.place-travel-stat [aria-live]').textContent = `About ${time} min`;
      const link = els.caption.querySelector('[data-directions]');
      if (link) link.href = directionsUrl();
    });
  }

  function directionsUrl() {
    return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}&travelmode=${directionsModes.get(travelMode)}`;
  }

  // Long menus are split into sections: one per truck on Food Truck Row ("… from Truck name"),
  // otherwise meals first and snacks and drinks after. Sections fold so a long menu stays scannable.
  const TRUCK = / from (.+)$/;
  function menuSections(meals) {
    const trucks = new Set(meals.map(meal => meal.name.match(TRUCK)?.[1]).filter(Boolean));
    if (trucks.size >= 2) {
      const groups = new Map();
      for (const meal of meals) {
        const key = meal.name.match(TRUCK)?.[1] || 'More';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(meal);
      }
      return [...groups].map(([title, items]) => ({ title, items, strip: TRUCK }));
    }
    const mains = meals.filter(isMealItem);
    const extras = meals.filter(meal => !isMealItem(meal));
    if (!mains.length || !extras.length) return [{ title: null, items: meals }];
    return [{ title: 'Meals', items: mains }, { title: 'Snacks and drinks', items: extras, hideTag: SNACK_TAG }];
  }

  const menuRow = (meal, section) => {
    const name = section.strip ? meal.name.replace(section.strip, '') : meal.name;
    const tags = meal.tags.filter(tag => tag !== section.hideTag);
    return `<tr${meal.id ? ` id="meal-${meal.id}"` : ''} data-meal="${meal.id ?? ''}" data-search="${esc([meal.name, ...meal.tags].join(' '))}">
      <th scope="row"><div class="menu-item">${thumb(meal)}<div>${esc(name)}${tags.length ? `<div>${tags.map(tag => `<span class="tag">${esc(tag)}</span>`).join('')}</div>` : ''}</div></div></th>
      <td class="nutrition-cell">${nutritionCell(meal)}</td>
      <td class="price-cell">${priceCell(meal)}</td>
      <td class="report-cell">${mealActionButtons(meal)}</td>
    </tr>`;
  };

  const menuTable = (section, hideHead) => `<table class="menu-table live-menu">
      <thead${hideHead ? ' class="visually-hidden"' : ''}><tr><th scope="col">Item</th><th scope="col">Nutrition</th><th scope="col">Price</th><th scope="col"><span class="visually-hidden">Report a price</span></th></tr></thead>
      <tbody>${section.items.map(meal => menuRow(meal, section)).join('')}</tbody>
    </table>`;

  // Menu order, or the most protein / fewest calories first (items without nutrition go last).
  const SORTS = {
    protein: (a, b) => (b.nutrition?.protein ?? -1) - (a.nutrition?.protein ?? -1),
    calories: (a, b) => (a.nutrition?.calories ?? Infinity) - (b.nutrition?.calories ?? Infinity),
  };
  const sortedMeals = () => (SORTS[els.sort?.value] ? [...place.meals].sort(SORTS[els.sort.value]) : place.meals);

  function renderCredits() {
    const seen = new Map();
    for (const meal of place.meals) if (meal.photo?.credit) seen.set(meal.photo.credit.url, meal.photo.credit);
    els.credits.hidden = seen.size === 0;
    els.credits.innerHTML = seen.size ? `<summary>Photo credits</summary><p class="fine">Photos show the kind of dish, not this place's exact item. All are freely licensed on Wikimedia Commons:</p>
      <ul>${[...seen.values()].map(credit => `<li><a href="${esc(credit.url)}" target="_blank" rel="noopener">${esc(decodeURIComponent(credit.url.split('File:')[1]).replace(/_/g, ' '))}</a> by ${esc(credit.author)}, ${esc(credit.license)}</li>`).join('')}</ul>` : '';
  }

  function renderMenu() {
    const sections = menuSections(sortedMeals());
    const folds = sections.length > 1 || place.meals.length > 12;
    if (!place.meals.length) {
      els.rows.innerHTML = '<p class="price-missing">No menu items yet. Check back soon.</p>';
    } else if (!folds) {
      els.rows.innerHTML = menuTable(sections[0], false);
    } else {
      // With many sections (the food trucks) start folded so the list reads as an overview.
      const startOpen = index => sections.length <= 3 || index === 0;
      els.rows.innerHTML = sections.map((section, index) => {
        const from = fromPrice(section.items);
        const meta = [`${section.items.length} ${section.items.length === 1 ? 'item' : 'items'}`, from !== null ? `from ${money(from)}` : ''].filter(Boolean).join(' · ');
        return `<details class="menu-group"${startOpen(index) ? ' open data-open' : ''}>
          <summary><span class="menu-group-name">${esc(section.title || 'Menu')}</span><span class="menu-group-meta">${esc(meta)}</span></summary>
          ${menuTable(section, true)}
        </details>`;
      }).join('');
    }
    els.filterLabel.hidden = place.meals.length <= 15;
    const canReport = place.meals.some(meal => meal.id);
    els.menuNote.textContent = canReport
      ? 'Prices change. If you paid something different, report it so other students see the current price. '
      : 'Prices change, so confirm at the counter. ';
    const missing = document.createElement('a');
    missing.href = '/contact?kind=new-item&place=' + encodeURIComponent(place.slug);
    missing.textContent = 'Missing a menu item? Tell us.';
    els.menuNote.append(missing);
  }

  function renderAbout() {
    els.description.textContent = place.description || `${place.category} ${place.area === 'On campus' ? 'on the UH Mānoa campus' : `in ${place.area}`}.`;
    const hours = formatHours(place.hours);
    const services = hours.split(' · ').map(entry => entry.match(/^(Breakfast|Brunch|Lunch|Dinner) (.+)$/i));
    const hoursHtml = services.length > 1 && services.every(Boolean)
      ? `<ul class="place-service-hours">${services.map(([, name, schedule]) =>
        `<li><strong>${esc(name)}</strong><span>${esc(schedule)}</span></li>`).join('')}</ul>`
      : esc(hours);
    const details = [
      ['Where', place.locationName],
      ['Address', place.address],
      ['Source', safeUrl(place.source) ? `<a href="${esc(place.source)}" target="_blank" rel="noopener">${esc(hostOf(place.source))}</a>` : ''],
    ].filter(([, value]) => value);
    els.details.innerHTML = `<dt>Hours</dt><dd>${hoursHtml}</dd>` + details.map(([label, value]) => `<dt>${esc(label)}</dt><dd>${label === 'Source' ? value : esc(value)}</dd>`).join('');
  }

  function renderMap() {
    if (!hasPoint(place)) {
      els.map.hidden = true;
      els.caption.textContent = 'This place isn’t on the map yet. Its location is looked up from OpenStreetMap and fills in automatically.';
      return;
    }
    const map = createMap(els.map, place, 17);
    L.marker([place.lat, place.lng], { icon: pinIcon(), title: place.name }).bindPopup(`<strong class="popup-title">${esc(place.name)}</strong>${esc(place.locationName || place.address || '')}`).addTo(map);
    if (hasPoint(origin) && distanceMeters(origin, place) > 60) {
      L.marker([origin.lat, origin.lng], { icon: originIcon(), keyboard: false }).bindTooltip(origin.name).addTo(map);
      if (distanceMeters(origin, place) < 4000) map.fitBounds(L.latLngBounds([[place.lat, place.lng], [origin.lat, origin.lng]]), { padding: [40, 40], maxZoom: 18 });
    }
    const osm = `https://www.openstreetmap.org/?mlat=${place.lat}&mlon=${place.lng}#map=19/${place.lat}/${place.lng}`;
    els.caption.innerHTML = `<a href="${directionsUrl()}" data-directions target="_blank" rel="noopener">Get directions</a> · <a href="${osm}" target="_blank" rel="noopener">Open in OpenStreetMap</a>`;
  }

  // Reporting a price: the button turns into a small form in the same row.
  function closeReport(cell, meal) {
    // Restore both actions after the temporary report form is removed.
    cell.innerHTML = mealActionButtons(meal);
  }

  function openReport(button) {
    const cell = button.closest('td');
    const row = button.closest('tr');
    const meal = place.meals.find(item => String(item.id) === button.dataset.meal);
    cell.innerHTML = `<form class="report-form" novalidate>
      <label class="visually-hidden" for="report-${meal.id}">Price you paid for ${esc(meal.name)}, in dollars</label>
      <input id="report-${meal.id}" type="number" inputmode="decimal" min="0.50" max="100" step="0.01" placeholder="$0.00" required>
      <button type="submit">Save</button><button type="button" data-cancel>Cancel</button>
    </form><span class="report-status" role="status"></span>`;
    const form = cell.querySelector('form');
    const input = form.querySelector('input');
    const status = cell.querySelector('.report-status');
    input.focus();

    form.querySelector('[data-cancel]').addEventListener('click', () => {
      closeReport(cell, meal);
      cell.querySelector('button')?.focus();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const price = Number(input.value);
      if (!input.value || !Number.isFinite(price) || price < 0.5 || price > 100) {
        status.dataset.kind = 'error';
        status.textContent = 'Enter a price from $0.50 to $100.';
        return input.focus();
      }
      const submit = form.querySelector('[type=submit]');
      submit.disabled = true;
      status.dataset.kind = 'info';
      status.textContent = 'Saving…';
      try {
        const response = await fetch('/api/meal-prices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mealId: meal.id, price: Math.round(price * 100) / 100 }),
        });
        const result = await response.json().catch(() => ({}));
        if (response.status === 401) {
          const next = encodeURIComponent(location.pathname + location.search + '#menu');
          status.dataset.kind = 'error';
          status.innerHTML = `<a href="/sign-in?next=${next}">Sign in</a> with your UH account to report prices.`;
          submit.disabled = false;
          return;
        }
        if (!response.ok) throw new Error(result.error || 'That price didn’t save. Try again.');
        Object.assign(meal, { price: result.price, reportedAt: result.reportedAt, reports: result.reports, priceSource: null });
        const priceCellEl = row.querySelector('.price-cell');
        priceCellEl.innerHTML = priceCell(meal);
        // A short gold wash on the new price confirms which number changed.
        priceCellEl.animate([{ backgroundColor: 'rgb(241 190 59 / 45%)' }, { backgroundColor: 'rgb(241 190 59 / 0%)' }],
          { duration: 900, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
        closeReport(cell, meal);
        cell.insertAdjacentHTML('beforeend', '<span class="report-status" role="status">Thanks! Price saved.</span>');
        renderStats();
      } catch (error) {
        status.dataset.kind = 'error';
        status.textContent = error instanceof TypeError ? 'We couldn’t reach the server. Try again.' : error.message;
        submit.disabled = false;
      }
    });
  }

  // Search this menu: hide rows that don't match, open the sections that do.
  els.filter.addEventListener('input', () => {
    const words = fold(els.filter.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const row of els.rows.querySelectorAll('tr[data-search]')) {
      row.hidden = !words.every(word => fold(row.dataset.search).includes(word));
      if (!row.hidden) shown += 1;
    }
    for (const group of els.rows.querySelectorAll('.menu-group')) {
      const matches = group.querySelector('tr[data-search]:not([hidden])');
      group.hidden = !matches;
      group.open = words.length ? Boolean(matches) : group.hasAttribute('data-open');
    }
    els.filterEmpty.hidden = shown > 0;
  });
  els.filter.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !els.filter.value) return;
    event.preventDefault();
    els.filter.value = '';
    els.filter.dispatchEvent(new Event('input'));
  });

  els.sort?.addEventListener('change', () => {
    renderMenu();
    if (els.filter.value) els.filter.dispatchEvent(new Event('input'));
  });

  els.rows.addEventListener('click', event => {
    const button = event.target.closest('.report-button');
    if (button?.dataset.meal) openReport(button);
    const bookmark = event.target.closest('[data-save-meal]');
    if (bookmark) toggleBookmark(bookmark, 'meal', Number(bookmark.dataset.saveMeal));
  });

  document.title = `${place.name} | Fuel for Thought`;
  heading.textContent = place.name;
  els.sub.textContent = [place.category, place.locationName || place.area].filter(Boolean).join(' · ');
  renderStats();
  renderMenu();
  renderCredits();
  renderAbout();
  if (place.id) refreshBookmarks();
  if (/^#meal-\d+$/.test(location.hash)) {
    const row = document.getElementById(location.hash.slice(1));
    if (row) {
      const group = row.closest('details');
      if (group) group.open = true;
      requestAnimationFrame(() => row.scrollIntoView({ block: 'center' }));
    }
  }
  els.body.hidden = false;
  try {
    renderMap();
  } catch (error) {
    console.error(error);
    els.caption.textContent = 'The map couldn’t load.';
  }
  if (location.hash === '#menu') document.querySelector('#menu').scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' });
}