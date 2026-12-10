import { requestJson } from './json-request.js';

// Contact us: a price, a missing menu item or something else. Sent to /api/contact, read in Admin > Messages.
const form = document.querySelector('#contact-form');
const status = document.querySelector('#contact-status');
const placeSelect = document.querySelector('#contact-place');
const items = document.querySelector('#contact-items');
const signedIn = document.querySelector('#contact-signed-in');
const field = name => form.querySelector(`[data-for="${name}"]`);
const OTHER_PLACE = '__other';
const params = new URLSearchParams(location.search);
let places = [];

function say(text, kind = 'info') {
  status.textContent = text;
  status.dataset.kind = kind;
}

// Show only the fields that fit what the person is telling us about.
function update() {
  const kind = form.elements.kind.value;
  const other = kind === 'other';
  const unlisted = placeSelect.value === OTHER_PLACE;
  field('place').querySelector('select').required = !other;
  field('place-name').hidden = !unlisted;
  field('item').hidden = other;
  field('price').hidden = other;
  form.querySelector('[data-optional]').hidden = kind !== 'new-item';
  form.querySelector('[data-message-optional]').hidden = other;
  const place = places.find(entry => entry.slug === placeSelect.value);
  items.replaceChildren(...(place?.meals ?? []).map(meal => Object.assign(document.createElement('option'), { value: meal.name })));
}

async function loadPlaces() {
  try {
    const data = await requestJson('/api/restaurants');
    places = (data.restaurants ?? []).slice().sort((a, b) => a.name.localeCompare(b.name));
    placeSelect.replaceChildren(
      new Option('Choose a place', ''),
      ...places.map(place => new Option(place.name, place.slug)),
      new Option('A place that isn’t listed', OTHER_PLACE),
    );
  } catch {
    placeSelect.replaceChildren(new Option('Choose a place', ''), new Option('A place that isn’t listed', OTHER_PLACE));
  }
  // Links from a place page fill in the place (and sometimes the item and kind).
  if (params.get('place') && places.some(place => place.slug === params.get('place'))) placeSelect.value = params.get('place');
  if (['price', 'new-item', 'other'].includes(params.get('kind'))) form.elements.kind.value = params.get('kind');
  if (params.get('item')) form.elements.itemName.value = params.get('item').slice(0, 120);
  update();
}

async function loadAccount() {
  try {
    const { user } = await requestJson('/api/auth/me');
    if (!user) return;
    field('email').hidden = true;
    signedIn.textContent = `Sending as ${user.name} (${user.email}). We’ll reply there if we need to.`;
    signedIn.hidden = false;
  } catch {
    // Signed out: the optional email field stays.
  }
}

form.addEventListener('change', update);
form.addEventListener('submit', async event => {
  event.preventDefault();
  const kind = form.elements.kind.value;
  const unlisted = placeSelect.value === OTHER_PLACE;
  const body = {
    kind,
    placeSlug: !unlisted && placeSelect.value ? placeSelect.value : undefined,
    placeName: unlisted ? form.elements.placeName.value : undefined,
    itemName: kind === 'other' ? undefined : form.elements.itemName.value,
    price: kind === 'other' ? undefined : form.elements.price.value.trim().replace(/^\$/, '') || undefined,
    message: form.elements.message.value,
    email: field('email').hidden ? undefined : form.elements.email.value,
    website: form.elements.website.value,
  };
  if (body.price !== undefined) body.price = Number(body.price);
  if (body.price !== undefined && !Number.isFinite(body.price)) return say('Enter the price as a number, like 12.50.', 'error');

  const button = form.querySelector('button[type=submit]');
  button.disabled = true;
  say('Sending…');
  try {
    await requestJson('/api/contact', body);
    form.elements.itemName.value = '';
    form.elements.price.value = '';
    form.elements.message.value = '';
    form.elements.placeName.value = '';
    say('Thanks! Your message is on its way to the team.', 'success');
  } catch (error) {
    say(error.message, 'error');
  } finally {
    button.disabled = false;
  }
});

loadPlaces();
loadAccount();
