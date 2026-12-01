// Real places to eat on and near the UH Mānoa campus, used to seed the restaurants and meals tables.
// No imports here, so build scripts and tests can load it without the database code.
//
// Where the data comes from (checked December 2026):
// - On-campus vendors, hours and menus: UH Mānoa Food and Dining Services, https://manoa.hawaii.edu/food/places-to-eat/
// - Hale Aloha Café door prices: Mānoa Dining Services, https://uhm.sodexomyway.com/en-us/locations/hale-aloha-cafe
// - Each off-campus place lists its own source below.
// Prices are only filled in when a source lists them. Students can report the rest from the place page.
//
// There are no hand-typed coordinates. `locate` tells the server how to find each place in
// OpenStreetMap (by name, building or street address). The server looks them up once and saves
// the result in Postgres. To add a place, add it here, bump SEED_VERSION, and redeploy.

export const SEED_VERSION = 3;

// The UH Mānoa campus and the Mōʻiliʻili blocks around it (south, west, north, east).
export const AREA_BBOX = [21.280, -157.840, 21.310, -157.800];

// Walk times are measured from here unless a student shares their location.
export const ORIGIN = {
  name: 'Campus Center',
  locate: { building: 'Campus Center' },
  // Used only until the Campus Center building is found in OpenStreetMap.
  fallback: { lat: 21.2969, lng: -157.8171 },
};

// Filters on the Find food page. `Vegetarian` and `High protein` match meal tags.
export const MEAL_TAGS = ['Vegetarian', 'High protein', 'Plate lunch', 'Poke', 'Coffee and tea', 'All you can eat'];

const FOOD_SERVICES = 'https://manoa.hawaii.edu/food/places-to-eat/';
const paradisePalms = { building: 'Paradise Palms' };
const campusCenter = { building: 'Campus Center' };

const meal = (name, tags = [], extra = {}) => ({ name, tags, price: null, image: null, priceNote: null, ...extra });

export const RESTAURANTS = [
  {
    slug: 'll-hawaiian-barbecue-paradise-palms',
    name: 'L&L Hawaiian Barbecue',
    locationName: 'Paradise Palms Café',
    address: '1951 East-West Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Plate lunch',
    hours: 'Mon to Fri 7 am to 3 pm',
    description: 'Local plate lunches, saimin and musubi. Plates come as a rice only bowl, a mini with two sides, or a regular with three. The “healthier” plates swap in brown rice and green salad.',
    source: 'https://manoa.hawaii.edu/food/ll-hawaiian-barbecue/',
    locate: paradisePalms,
    meals: [
      meal('BBQ chicken plate', ['High protein', 'Plate lunch'], { image: 'plate-lunch' }),
      meal('Chicken katsu plate', ['High protein', 'Plate lunch']),
      meal('Healthy BBQ chicken with brown rice and salad', ['High protein']),
      meal('Loco moco', ['Plate lunch']),
      meal('Spam musubi'),
    ],
  },
  {
    slug: 'holoholo-grill-paradise-palms',
    name: 'Holoholo Grill',
    locationName: 'Paradise Palms Café',
    address: '1951 East-West Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Salads, poke and bentos',
    hours: 'Mon to Fri 8 am to 3 pm',
    description: 'Salads, sandwiches, wraps, sushi, poke bowls, bentos, musubi, okazuya and açaí bowls, made with island grown ingredients.',
    source: 'https://manoa.hawaii.edu/food/holoholo-grill/',
    locate: paradisePalms,
    meals: [
      meal('Poke bowl', ['Poke', 'High protein']),
      meal('Bento'),
      meal('Açaí bowl', ['Vegetarian']),
    ],
  },
  {
    slug: 'panda-express-paradise-palms',
    name: 'Panda Express',
    locationName: 'Paradise Palms Café',
    address: '1951 East-West Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'American Chinese',
    hours: 'Mon to Fri 10 am to 4:30 pm',
    source: FOOD_SERVICES,
    locate: paradisePalms,
    meals: [],
  },
  {
    slug: 'lasoon-paradise-palms',
    name: 'Lasoon',
    locationName: 'Paradise Palms Café',
    address: '1951 East-West Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Nepali and Indian',
    hours: 'Mon to Fri 10 am to 4:30 pm',
    source: FOOD_SERVICES,
    locate: paradisePalms,
    meals: [],
  },
  {
    slug: 'dunkin-paradise-palms',
    name: 'Dunkin’',
    locationName: 'Paradise Palms Café',
    address: '1951 East-West Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Coffee and donuts',
    tags: ['Coffee and tea'],
    hours: 'Mon to Fri 7 am to 2 pm',
    source: FOOD_SERVICES,
    locate: paradisePalms,
    meals: [],
  },
  {
    slug: 'campus-center-food-court',
    name: 'Campus Center Food Court',
    locationName: 'Campus Center, 2nd floor',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Plate lunches and burgers',
    hours: 'Mon to Fri 7 am to 2 pm',
    mealPlan: true,
    description: 'Plate lunches, grab and go salads, baked goods and dumplings, plus burgers and grilled plates from King’s Hawaiian Grill.',
    source: 'https://manoa.hawaii.edu/studentlife/dining/',
    locate: campusCenter,
    meals: [
      meal('Plate lunch', ['Plate lunch']),
      meal('King’s Hawaiian Grill burger'),
      meal('Grab and go salad'),
    ],
  },
  {
    slug: 'subway-campus-center',
    name: 'Subway',
    locationName: 'Campus Center',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Sandwiches',
    hours: 'Mon to Thu 8 am to 6 pm · Fri 8 am to 5 pm',
    source: FOOD_SERVICES,
    locate: campusCenter,
    meals: [],
  },
  {
    slug: 'taco-bell-campus-center',
    name: 'Taco Bell',
    locationName: 'Campus Center, 1st floor',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Tacos and burritos',
    hours: 'Mon to Fri 10 am to 3 pm',
    source: FOOD_SERVICES,
    locate: campusCenter,
    meals: [],
  },
  {
    slug: 'starbucks-campus-center',
    name: 'Starbucks',
    locationName: 'Campus Center',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Coffee',
    tags: ['Coffee and tea'],
    hours: 'Mon to Thu 6 am to 10 pm · Fri 6 am to 5 pm',
    mealPlan: true,
    source: FOOD_SERVICES,
    locate: campusCenter,
    meals: [],
  },
  {
    slug: 'jamba-campus-center',
    name: 'Jamba',
    locationName: 'Campus Center',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Smoothies',
    hours: 'Mon to Fri 8 am to 4 pm',
    mealPlan: true,
    source: FOOD_SERVICES,
    locate: campusCenter,
    meals: [],
  },
  {
    slug: 'ding-tea-campus-center',
    name: 'Ding Tea',
    locationName: 'Campus Center, 1st floor',
    address: '2465 Campus Rd, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Milk tea and boba',
    tags: ['Coffee and tea'],
    hours: 'Mon to Fri 10 am to 6 pm',
    mealPlan: true,
    source: FOOD_SERVICES,
    locate: campusCenter,
    meals: [],
  },
  {
    slug: 'ba-le-hemenway-hall',
    name: 'Ba-Le',
    locationName: 'Hemenway Hall',
    area: 'On campus',
    category: 'Vietnamese',
    hours: 'Mon to Wed 10 am to 8 pm · Thu to Fri 10 am to 9 pm',
    mealPlan: true,
    description: 'Phở and bánh mì sandwiches. Takes meal plan swipes.',
    source: FOOD_SERVICES,
    locate: { building: 'Hemenway Hall' },
    meals: [meal('Phở'), meal('Bánh mì sandwich')],
  },
  {
    slug: 'gateway-cafe',
    name: 'Gateway Café',
    locationName: 'Gateway House',
    area: 'On campus',
    category: 'Dining hall',
    tags: ['All you can eat'],
    hours: 'Breakfast Mon to Fri 7 to 10 am · Lunch Mon to Fri 11 am to 2 pm · Dinner Mon to Thu 5 to 7:30 pm',
    mealPlan: true,
    description: 'All you care to eat residential dining hall. Open to all guests, not just meal plan holders. Starbucks is inside.',
    source: FOOD_SERVICES,
    locate: { building: 'Gateway House' },
    meals: [meal('All you care to eat lunch', ['All you can eat'])],
  },
  {
    slug: 'hale-aloha-cafe',
    name: 'Hale Aloha Café',
    locationName: 'Hale Aloha Towers',
    address: '2573 Dole St, Honolulu, HI 96822',
    area: 'On campus',
    category: 'Dining hall',
    tags: ['All you can eat'],
    hours: 'Brunch Sat to Sun 10:30 am to 1:30 pm · Dinner daily 5 to 8 pm',
    mealPlan: true,
    description: 'All you care to eat dining hall on lower campus with comfort food and global dishes. Open 7 days a week.',
    source: 'https://uhm.sodexomyway.com/en-us/locations/hale-aloha-cafe',
    locate: { building: 'Hale Aloha', housenumber: '2573', street: 'Dole' },
    meals: [
      meal('All you care to eat brunch', ['All you can eat'], {
        price: 14.00, priceSource: 'Mānoa Dining Services door price', priceSourceUrl: 'https://uhm.sodexomyway.com/en-us/locations/hale-aloha-cafe', priceChecked: '2026-12-01',
      }),
      meal('All you care to eat dinner', ['All you can eat'], {
        price: 17.00, priceSource: 'Mānoa Dining Services door price', priceSourceUrl: 'https://uhm.sodexomyway.com/en-us/locations/hale-aloha-cafe', priceChecked: '2026-12-01',
      }),
    ],
  },
  {
    slug: 'food-truck-row',
    name: 'Food Truck Row',
    locationName: 'Near Legacy Path and Krauss Hall',
    area: 'On campus',
    category: 'Food trucks',
    hours: 'Weekdays, mostly 10 am to 2 pm. Each truck keeps its own days.',
    description: 'Mexi-Hale (Mon, Wed), Molokai Hot Bread (Mon, Wed), Poke Creations (Mon, Tue), Saap Saap HI (Mon to Fri), Veek Plant Based Burger (Tue), Krazy Dogs (Tue to Thu), Beyond The Crust (Tue to Fri), Chickies Hawaii (Mon, Thu, Fri), Island Banana Juice (Tue, Wed, Fri), Perfect Day Real Fruit Ice Cream (Thu), Kooks Coffee (Mon to Thu from 7 am) and Yame Matcha House (Mon to Fri from 7:30 am). Truck days change, so check @UHMFoodSvc. The pin marks Krauss Hall.',
    source: FOOD_SERVICES,
    locate: { building: 'Krauss Hall' },
    meals: [
      meal('Poke bowl from Poke Creations', ['Poke', 'High protein']),
      meal('Tacos from Mexi-Hale'),
      meal('Plant based burger from Veek', ['Vegetarian']),
    ],
  },
  {
    slug: 'bean-counter-shidler',
    name: 'The Bean Counter',
    locationName: 'Shidler College of Business, 1st floor',
    area: 'On campus',
    category: 'Coffee',
    tags: ['Coffee and tea'],
    hours: 'Mon and Fri 7:30 am to 4 pm · Tue and Thu 7:30 am to 6 pm',
    source: FOOD_SERVICES,
    locate: { names: ['Shidler College of Business'], building: 'Shidler' },
    meals: [],
  },
  {
    slug: 'down-to-earth-honolulu',
    name: 'Down to Earth Organic & Natural',
    locationName: 'King St at University Ave',
    address: '2525 S King St, Honolulu, HI 96826',
    area: 'Mōʻiliʻili',
    category: 'Vegetarian deli',
    tags: ['Vegetarian'],
    hours: 'Store 6 am to 10 pm · Deli closes at 9 pm',
    description: 'All vegetarian grocery with a deli counter, a hot table and a salad bar priced by weight. Free parking garage.',
    source: 'https://downtoearth.org/node/505',
    locate: { names: ['Down to Earth', 'Down to Earth Organic & Natural', 'Down To Earth Organic and Natural'], housenumber: '2525', street: 'King' },
    meals: [
      ...[
        ['Bean, rice and cheese burrito', 4.99],
        ['Value cheeseburger', 5.99],
        ['Mock fishwich', 5.99],
        ['Falafel wrap', 10.99],
        ['Fresh Mex burrito', 10.99],
      ].map(([name, price]) => meal(name, ['Vegetarian'], {
        price, priceSource: 'Down to Earth deli menu', priceSourceUrl: 'https://www.downtoearth.org/sites/default/files/delimenus/DTE-Kapolei-Deli-Menu.pdf', priceChecked: '2026-12-01',
      })),
      meal('Hot table plate', ['Vegetarian'], { image: 'tofu-bowl', priceNote: 'Priced by weight' }),
    ],
  },
  {
    slug: 'yamas-fish-market',
    name: 'Yama’s Fish Market',
    locationName: 'Young St near Isenberg St',
    address: '2332 Young St, Honolulu, HI 96826',
    area: 'Mōʻiliʻili',
    category: 'Hawaiian food and poke',
    tags: ['Poke', 'Plate lunch'],
    description: 'Takeout counter for Hawaiian plates (laulau, kalua pig), fresh poke and haupia. Small parking lot.',
    source: 'https://www.ezcater.com/catering/yamas-fish-market-3',
    locate: { names: ['Yama’s Fish Market', 'Yamas Fish Market'], housenumber: '2332', street: 'Young' },
    meals: [
      meal('Regular poke bowl', ['Poke', 'High protein'], {
        image: 'poke-bowl', price: 15.90, priceSource: 'Yama’s catering menu on ezCater', priceSourceUrl: 'https://www.ezcater.com/catering/yamas-fish-market-3', priceChecked: '2026-12-01',
      }),
      meal('Hawaiian plate with laulau', ['Plate lunch', 'High protein']),
    ],
  },
  {
    slug: 'waiola-shave-ice',
    name: 'Waiola Shave Ice',
    locationName: 'Waiola St at Paani St',
    address: '2135 Waiola St, Honolulu, HI 96826',
    area: 'Mōʻiliʻili',
    category: 'Shave ice',
    description: 'Shave ice from a corner store that has been here since the 1940s. The top seller is the azuki bowl with condensed milk, azuki beans and mochi.',
    source: 'https://www.hawaiimagazine.com/?p=133602',
    locate: { names: ['Waiola Shave Ice'], housenumber: '2135', street: 'Waiola' },
    meals: [meal('Shave ice'), meal('Azuki bowl')],
  },
];
