// Offline stand-in for Overpass API answers, used by the tests.
// The coordinates are rough test values, NOT real locations, so never load this against a real database.
// Real coordinates come from OpenStreetMap the first time the deployed site loads its places.
const node = (id, lat, lon, tags) => ({ type: 'node', id, lat, lon, tags });
const way = (id, lat, lon, tags) => ({ type: 'way', id, center: { lat, lon }, tags });

export const locateElements = [
  way(101, 21.30005, -157.81625, { name: 'Paradise Palms Café', amenity: 'food_court', building: 'yes' }),
  way(102, 21.29840, -157.81910, { name: 'Campus Center', building: 'university' }),
  way(103, 21.29800, -157.81845, { name: 'Hemenway Hall', building: 'university' }),
  way(104, 21.29770, -157.81480, { name: 'Gateway House', building: 'dormitory' }),
  way(105, 21.29560, -157.81790, { name: 'Hale Aloha Ilima', building: 'dormitory' }),
  way(106, 21.29530, -157.81700, { name: 'Hale Aloha Lehua', building: 'dormitory' }),
  way(107, 21.29640, -157.81570, { name: 'Krauss Hall', building: 'university' }),
  node(201, 21.29050, -157.82150, { name: 'Down To Earth Organic & Natural', shop: 'supermarket', 'addr:housenumber': '2525', 'addr:street': 'South King Street' }),
  way(202, 21.29270, -157.82630, { building: 'retail', 'addr:housenumber': '2332', 'addr:street': 'Young Street' }),
  node(203, 21.29274, -157.82860, { name: 'Waiola Shave Ice', amenity: 'ice_cream' }),
  node(204, 21.29010, -157.82280, { name: 'Starbucks', amenity: 'cafe' }),
  way(108, 21.29620, -157.81420, { name: 'Hale Noelani', building: 'dormitory' }),
  node(205, 21.29310, -157.82690, { name: 'Peace Cafe', amenity: 'restaurant' }),
  node(206, 21.28940, -157.81900, { name: 'Fukuya', amenity: 'fast_food' }),
  node(207, 21.28980, -157.81960, { name: 'Dagon', amenity: 'restaurant' }),
  way(208, 21.28990, -157.81990, { building: 'retail', 'addr:housenumber': '2643', 'addr:street': 'South King Street' }),
  node(209, 21.29560, -157.82440, { shop: 'deli', 'addr:housenumber': '2065', 'addr:street': 'South Beretania Street' }),
  node(210, 21.29440, -157.83050, { name: 'Sachi Sweets', shop: 'confectionery' }),
  node(211, 21.29190, -157.82560, { amenity: 'restaurant', 'addr:housenumber': '946', 'addr:street': 'Coolidge Street' }),
  node(212, 21.31080, -157.81020, { name: "Andy's Sandwiches & Smoothies", amenity: 'fast_food' }),
  node(213, 21.31090, -157.81030, { name: 'Off the Hook Poke Market', shop: 'seafood' }),
  node(214, 21.31120, -157.80950, { amenity: 'restaurant', 'addr:housenumber': '2955', 'addr:street': 'East Manoa Road' }),
  node(215, 21.28480, -157.81350, { name: "Leonard's Bakery", shop: 'bakery' }),
  node(216, 21.28060, -157.81390, { name: 'Ono Seafood', shop: 'seafood' }),
];

export const nearbyElements = [
  ...locateElements.filter(element => element.tags.amenity || element.tags.shop),
  node(301, 21.29000, -157.82300, { name: 'Sushi Spot', amenity: 'restaurant', cuisine: 'sushi' }),
  node(302, 21.29110, -157.82000, { name: 'Corner Noodle Bar', amenity: 'restaurant', cuisine: 'ramen', 'addr:housenumber': '2600', 'addr:street': 'South King Street' }),
  node(303, 21.29200, -157.81900, { name: 'Bowl Spot', amenity: 'fast_food', cuisine: 'poke' }),
  node(304, 21.28950, -157.81850, { name: 'Late Night Plates', amenity: 'fast_food' }),
  node(305, 21.29300, -157.82450, { name: 'Morning Bakery', shop: 'bakery' }),
  node(306, 21.29400, -157.82000, { amenity: 'restaurant' }),
];
