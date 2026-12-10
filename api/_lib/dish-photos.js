// Use one real, credited photograph per explicitly matched menu item.
const commons = (file, author, license) => ({ file, author, license });

const menus = {
  'll-hawaiian-barbecue-paradise-palms': {
    'Spam musubi': commons('Spam musubi 001.jpg', 'Ocdp', 'CC0'),
    'Loco moco': commons('Loco moco 001.jpg', 'Ocdp', 'CC0'),
  },
  'panda-express-paradise-palms': {
    'Orange chicken': commons('Orange chicken (4363046795).jpg', 'jeffreyw', 'CC BY 2.0'),
    'Chow mein': commons('PANDA EXPRESS.jpg', 'othree', 'CC BY 2.0'),
    'Fried rice': commons('Panda Express - 9426393542.jpg', 'vagueonthehow', 'CC BY 2.0'),
  },
  'lasoon-paradise-palms': {
    'Samosa': commons('Samosa with sweet chutney.jpg', 'Swathi sri srinivasa raghavan', 'CC0'),
  },
  'ba-le-hemenway-hall': {
    'Bánh mì sandwich': commons('Banh mi PaMi 1.jpg', 'Hồ Trọng Ba', 'CC BY-SA 4.0'),
  },
  'bean-counter-shidler': {
    'Oatmeal': commons('Cooked oatmeal in bowl.jpg', 'Bodhi Peace', 'CC BY-SA 4.0'),
  },
  'fukuya-deli': {
    'Hot dog': commons('Hot dog 01.jpg', 'stu_spivack', 'CC BY-SA 2.0'),
  },
  'dagon-burmese': {
    'Tea leaf salad': commons('Laphet thoke.JPG', 'Wagaung', 'CC BY-SA 3.0'),
  },
  'honolulu-coffee-bakery-on-king': {
    'Avocado toast': commons('Avocado toast with sesame seeds.jpg', 'Jami430', 'CC BY-SA 4.0'),
  },
  'bangkok-chef-manoa': {
    'Pad thai': commons('Thai-Pad-Thai 2023-06-04.jpg', 'Andy Li', 'CC0'),
    'Papaya salad': commons('Som Tam green papaya salad, Bangkok, Thailand.jpg', 'Vyacheslav Argenberg', 'CC BY 4.0'),
  },
  'leonards-bakery': {
    'Original sugar malasada': commons('Leonard\'s malasadas.jpg', '_e.t', 'CC BY-SA 2.0'),
  },
};

export const DISH_PHOTOS = Object.entries(menus).flatMap(([slug, meals]) =>
  Object.entries(meals).map(([name, photo]) => ({ slug, name, ...photo })),
);

export function photoFor(meal, placeSlug) {
  const photo = menus[placeSlug]?.[meal.name];
  if (!photo) return null;
  const encoded = encodeURIComponent(photo.file.replaceAll(' ', '_'));
  return {
    src: `https://commons.wikimedia.org/wiki/Special:FilePath/${encoded}?width=640`,
    credit: { author: photo.author, license: photo.license, url: `https://commons.wikimedia.org/wiki/File:${encoded}` },
  };
}
