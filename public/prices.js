// Which menu items count as a meal, shared by the server and the browser.
// Sides, drinks, desserts and add-ons are tagged SNACK_TAG (drinks may be tagged 'Coffee and tea' instead).
// They stay on the menu, but a place's "from" price, the Under $10 filter and price sorting look at meals.

export const SNACK_TAG = 'Snack or drink';

export const isMealItem = meal => !meal.tags?.includes(SNACK_TAG) && !meal.tags?.includes('Coffee and tea');

// The cheapest meal with a price. A place that only sells snacks or drinks (a coffee bar, a shave ice
// shop) shows its cheapest item instead. Null when nothing has a price.
export function fromPrice(meals) {
  const priced = meals.filter(meal => meal.price !== null && meal.price !== undefined);
  const pool = priced.some(isMealItem) ? priced.filter(isMealItem) : priced;
  return pool.length ? Math.min(...pool.map(meal => meal.price)) : null;
}
