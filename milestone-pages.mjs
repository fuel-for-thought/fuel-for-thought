import { DIETS, NOTES_MAX, NUTRITION, TRAVEL, TRIP } from './api/_lib/goal-options.js';

function choices(name, labels, selected, type = 'checkbox') {
  return labels.map(label => `<label class="goal-choice">
    <input type="${type}" name="${name}" value="${label}" ${selected.includes(label) ? 'checked' : ''}>
    <span>${label}</span>
  </label>`).join('');
}

export const goals = `<div class="columns goals-layout">
<form id="goals-form" novalidate>
  <fieldset><legend>Weekly food budget</legend>
    <label for="weekly-budget">How much can you spend on food each week?</label>
    <div class="budget-input"><span aria-hidden="true">$</span><input id="weekly-budget" name="budget" type="number" inputmode="decimal" min="0" max="1000" step="0.01" placeholder="Budget"></div>
  </fieldset>
  <fieldset><legend>Nutrition goal</legend>
    <div class="goal-options">${choices('nutrition', NUTRITION, [], 'radio')}</div>
    <label for="calories">Daily calorie target (optional)</label>
    <input id="calories" name="calories" type="number" inputmode="numeric" min="500" max="10000" step="1" placeholder="Calories">
  </fieldset>
  <fieldset><legend>Dietary needs</legend>
    <div class="goal-options">${choices('diet', DIETS, [])}</div>
    <label for="diet-notes">Anything else we should filter out?</label>
    <textarea id="diet-notes" name="notes" rows="2" maxlength="${NOTES_MAX}" placeholder="For example: no pork, no shellfish"></textarea>
  </fieldset>
  <fieldset><legend>Getting there</legend>
    <p>Choose every way you can get to food.</p>
    <div class="goal-options travel-options">${choices('travel', TRAVEL, [])}</div>
    <label for="trip">Longest trip you’ll make, in minutes</label>
    <input id="trip" name="trip" type="number" inputmode="numeric" min="${TRIP.min}" max="${TRIP.max}" step="1" placeholder="Minutes">
  </fieldset>
  <div class="goals-actions">
    <button class="button" id="goals-save" type="submit">Save goals</button>
    <button class="text-button" id="goals-clear" type="button">Clear all</button>
    <p class="form-status" id="goals-status" role="status" aria-live="polite">Checking your account…</p>
  </div>
</form>
<aside class="panel plan" aria-labelledby="plan-heading">
  <h2 id="plan-heading">Your plan</h2>
  <p id="plan-budget">Add a weekly budget to see what you can spend per meal.</p>
  <p id="plan-food">No food preferences yet.</p>
  <p id="plan-travel">No trip limit yet.</p>
  <p id="plan-filter" class="plan-filter"></p>
  <a class="button" href="/find-food">Find food that fits</a>
</aside>
</div>`;

const menu = [
  ['Ahi poke bowl, regular', '$11.50', '610', '38 g', ['High protein']],
  ['Shoyu tofu bowl', '$9.00', '520', '22 g', ['Vegetarian']],
  ['Poke by the ¼ lb (no rice)', '$8.00', '190', '26 g', ['Low calorie', 'High protein']],
];

export function pokeDetails([, reviewer, , , rating, review]) {
  return `<dl class="place-stats">
  <div><dt>Meals from</dt><dd>$8</dd></div>
  <div><dt>Walk</dt><dd>8 min</dd></div>
  <div><dt>Bus</dt><dd>Not needed</dd></div>
  <div><dt>Distance from campus</dt><dd>0.4 mi</dd></div>
</dl>
<div class="place-layout">
  <div>
    <section aria-labelledby="menu-heading">
      <h2 id="menu-heading">Menu and nutrition</h2>
      <table class="menu-table" aria-labelledby="menu-heading">
        <thead><tr><th scope="col">Item</th><th scope="col">Price</th><th scope="col">Calories</th><th scope="col">Protein</th></tr></thead>
        <tbody>${menu.map(([item, price, calories, protein, tags]) => `<tr>
          <th scope="row">${item}<div>${tags.map(tag => `<span class="tag">${tag}</span>`).join('')}</div></th>
          <td><strong>${price}</strong></td><td>${calories}</td><td>${protein}</td></tr>`).join('')}</tbody>
      </table>
    </section>
    <section class="student-review">
      <h2>What students say</h2>
      <article class="post"><strong>${reviewer}</strong> <span class="stars" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}</span><p>${review}</p></article>
    </section>
  </div>
  <figure class="place-map">
    <div class="map-art" aria-hidden="true">
      <span class="map-campus">UH Mānoa</span><span class="map-road university"></span>
      <span class="map-road side-road"></span><span class="map-road king"></span><span class="map-road south"></span>
      <span class="map-label avenue-label">University Ave</span><span class="map-label king-label">King St</span>
      <span class="map-pin">1</span>
    </div>
    <figcaption class="fine">Illustrative map near UH Mānoa</figcaption>
  </figure>
</div>
<p class="fine">Sample menu, prices, and travel times for Milestone 1.</p>`;
}
