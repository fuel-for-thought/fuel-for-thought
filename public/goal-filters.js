// Turns saved goals into the filters Find food can really check with the menu data it has.
// Used by the My goals plan and by the Find food page.
export const MEALS_PER_WEEK = 14; // two meals a day

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export function goalFilters(goals) {
  if (!goals) return null;
  const budget = Number(goals.budget);
  const trip = Number(goals.trip);
  const diet = goals.diet || [];
  const travel = goals.travel || [];
  const filters = {
    perMeal: goals.budget !== null && goals.budget !== '' && Number.isFinite(budget) && budget > 0 ? Math.round((budget / MEALS_PER_WEEK) * 100) / 100 : null,
    vegetarian: diet.includes('Vegetarian') || diet.includes('Vegan'),
    protein: goals.nutrition === 'High protein',
    // A trip limit only means walking distance if walking is how they get around.
    maxWalk: goals.trip !== null && goals.trip !== '' && Number.isFinite(trip) && trip > 0 && (!travel.length || travel.every(mode => mode === 'Walk')) ? trip : null,
  };
  const used = [];
  if (filters.perMeal !== null) used.push(`${dollars.format(filters.perMeal)} or less a meal`);
  if (filters.vegetarian) used.push('vegetarian');
  if (filters.protein) used.push('high protein');
  if (filters.maxWalk !== null) used.push(`${filters.maxWalk} min walk or less`);
  // Menus don't list these yet, so Find food can't check them. Say so instead of pretending.
  const unchecked = [
    ...diet.filter(item => item !== 'Vegetarian').map(item => item.toLowerCase()),
    ...(goals.nutrition && goals.nutrition !== 'High protein' ? [goals.nutrition.toLowerCase()] : []),
    ...(goals.calories ? ['calories'] : []),
  ];
  return { ...filters, used, unchecked, active: used.length > 0 };
}
