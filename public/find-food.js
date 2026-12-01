const form = document.querySelector('#meal-search');
const grid = document.querySelector('#meal-results');
const count = document.querySelector('#meal-count');
const empty = document.querySelector('#meal-empty');
const cards = Array.from(grid.children);
const fields = Array.from(form.elements);

const predicates = {
  budget: card => Number(card.dataset.price) < 10,
  walk: card => Number(card.dataset.walk) <= 10,
  vegetarian: card => card.dataset.tags.split('|').includes('Vegetarian'),
  protein: card => card.dataset.tags.split('|').includes('High protein'),
};

function render({ updateUrl = false } = {}) {
  const query = form.elements.q.value.trim().toLowerCase();
  const active = fields.filter(field => field.type === 'checkbox' && field.checked).map(field => field.name);
  const sort = form.elements.sort.value;
  const ordered = cards.slice();
  if (sort === 'price' || sort === 'walk') {
    ordered.sort((first, second) => Number(first.dataset[sort]) - Number(second.dataset[sort]));
  }

  let visible = 0;
  for (const card of ordered) {
    card.hidden = !card.textContent.toLowerCase().includes(query) || !active.every(filter => predicates[filter](card));
    if (!card.hidden) visible++;
    grid.append(card);
  }
  count.textContent = visible + (visible === 1 ? ' meal' : ' meals');
  empty.hidden = visible > 0;

  if (updateUrl) {
    const params = new URLSearchParams(new FormData(form));
    for (const [key, value] of params) {
      if (!value.trim()) params.delete(key);
    }
    const search = params.toString();
    history.replaceState(null, '', location.pathname + (search ? '?' + search : ''));
  }
}

const initial = new URLSearchParams(location.search);
for (const field of fields) {
  if (field.type === 'checkbox') field.checked = initial.get(field.name) === '1';
  else if (field.name === 'q') field.value = initial.get('q') || '';
  else if (field.name === 'sort' && ['price', 'walk'].includes(initial.get('sort'))) field.value = initial.get('sort');
}

form.addEventListener('submit', event => {
  event.preventDefault();
  render({ updateUrl: true });
});
for (const field of fields) {
  if (field.type === 'checkbox' || field.name === 'sort') {
    field.addEventListener('change', () => render({ updateUrl: true }));
  }
}
render();
