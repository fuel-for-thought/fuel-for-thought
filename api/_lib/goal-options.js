// Shared by the My goals form (build.mjs) and the goals API, so a saved goal always matches a form choice.
// No imports here, so the static build can use it without loading the database code.
export const NUTRITION = ['High protein', 'Low calorie', 'Balanced', 'Bulking'];
export const DIETS = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal', 'Nut allergy'];
export const TRAVEL = ['Walk', 'Bus', 'Bike', 'Moped', 'Car'];
export const TRIP = { min: 5, max: 45 };
export const NOTES_MAX = 300;
