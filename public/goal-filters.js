// Turns saved goals into the filters Find food can really check with the menu data it has.
// Used by the My goals plan and by the Find food page.
export const MEALS_PER_WEEK = 14; // two meals a day
export const MEALS_PER_DAY = 3; // for splitting a daily calorie target into meals

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// What each nutrition goal means for one meal. `rank` puts the best fit first (negative = a before b).
// Shares of calories use 4 cal per gram of protein and carbs and 9 per gram of fat.
export const NUTRITION_GOALS = {
  'High protein': {
    label: 'high protein (25 g or more)',
    fits: n => n.protein >= 25,
    rank: (a, b) => b.protein - a.protein || a.calories - b.calories,
  },
  'Low calorie': {
    label: 'low calorie (600 or less)',
    fits: n => n.calories <= 600,
    rank: (a, b) => a.calories - b.calories || b.protein - a.protein,
  },
  Balanced: {
    label: 'balanced (400 to 850 cal, 20 g+ protein, under 40% fat)',
    fits: n => n.calories >= 400 && n.calories <= 850 && n.protein >= 20 && (n.fat * 9) / n.calories < 0.4,
    // Closest to an even split: about 25% protein, 45% carbs, 30% fat.
    rank: (a, b) => balanceGap(a) - balanceGap(b),
  },
  Bulking: {
    label: 'bulking (800+ cal, 35 g+ protein)',
    fits: n => n.calories >= 800 && n.protein >= 35,
    rank: (a, b) => b.calories + 4 * b.protein - (a.calories + 4 * a.protein),
  },
};

function balanceGap(n) {
  if (!n.calories) return Infinity;
  const share = grams => grams / n.calories;
  return Math.abs(share(n.protein * 4) - 0.25) + Math.abs(share(n.carbs * 4) - 0.45) + Math.abs(share(n.fat * 9) - 0.3);
}

export function goalFilters(goals) {
  if (!goals) return null;
  const budget = Number(goals.budget);
  const trip = Number(goals.trip);
  const calories = Number(goals.calories);
  const diet = goals.diet || [];
  const travel = goals.travel || [];
  const nutrition = NUTRITION_GOALS[goals.nutrition] ? goals.nutrition : null;
  const filters = {
    perMeal: goals.budget !== null && goals.budget !== '' && Number.isFinite(budget) && budget > 0 ? Math.round((budget / MEALS_PER_WEEK) * 100) / 100 : null,
    vegetarian: diet.includes('Vegetarian') || diet.includes('Vegan'),
    protein: nutrition === 'High protein',
    nutrition,
    // A daily target becomes a per-meal ceiling: a third of the day, rounded to the nearest 10.
    mealCalories: goals.calories && Number.isFinite(calories) && calories > 0 ? Math.round(calories / MEALS_PER_DAY / 10) * 10 : null,
    // A trip limit only means walking distance if walking is how they get around.
    maxWalk: goals.trip !== null && goals.trip !== '' && Number.isFinite(trip) && trip > 0 && (!travel.length || travel.every(mode => mode === 'Walk')) ? trip : null,
  };
  const used = [];
  if (filters.perMeal !== null) used.push(`${dollars.format(filters.perMeal)} or less a meal`);
  if (filters.vegetarian) used.push('vegetarian');
  if (nutrition) used.push(NUTRITION_GOALS[nutrition].label);
  if (filters.mealCalories !== null) used.push(`about ${filters.mealCalories.toLocaleString('en-US')} calories or less a meal`);
  if (filters.maxWalk !== null) used.push(`${filters.maxWalk} min walk or less`);
  // Menus don't list these yet, so Find food can't check them. Say so instead of pretending.
  const unchecked = diet.filter(item => item !== 'Vegetarian').map(item => item.toLowerCase());
  return { ...filters, used, unchecked, active: used.length > 0 };
}

// Whether one item's nutrition fits the goals. Items without nutrition can't be checked, so they stay
// in (like meals without a price), but rank after the ones that are known to fit.
export function fitsNutrition(filters, nutrition) {
  if (!filters || !nutrition) return true;
  if (filters.mealCalories !== null && nutrition.calories > filters.mealCalories) return false;
  if (filters.nutrition && !NUTRITION_GOALS[filters.nutrition].fits(nutrition)) return false;
  return true;
}

// Sort helper for items: best fit for the nutrition goal first, unknown nutrition last.
export function byNutritionGoal(filters) {
  const goal = filters?.nutrition && NUTRITION_GOALS[filters.nutrition];
  return (a, b) => {
    if (!a.nutrition || !b.nutrition) return Number(!a.nutrition) - Number(!b.nutrition);
    return goal ? goal.rank(a.nutrition, b.nutrition) : 0;
  };
}
