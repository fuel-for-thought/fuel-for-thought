// Full menus for the places in places-data.js, keyed by slug and merged in there.
// Plain data with no imports. Checked December 2026.
//
// Where the items come from:
// - Campus vendors and food trucks: each vendor's page on https://manoa.hawaii.edu/food/places-to-eat/
//   (those pages list items, not prices).
// - Chain counters on campus (Starbucks, Subway, Taco Bell, Jamba, Dunkin’, Ding Tea): UH lists only what
//   kind of food they serve, so these are each chain's regular items. A campus counter may not carry all of them.
// - Off-campus places: the place's own menu or online ordering page, or the article named in `source`.
// The dining halls, Campus Center Food Court, Quick Bites and The Market change their food daily, so they
// keep the categories UH lists instead of a fixed menu.
//
// A price is only filled in when its source lists one, and the source and date are stored with it.

const checked = '2026-12-04';
const meal = (name, tags = [], extra = {}) => ({ name, tags, price: null, image: null, priceNote: null, ...extra });
const items = (tags, names) => names.map(name => meal(name, tags));
const priced = (source, url) => (rows, tags = []) => rows.map(([name, price, rowTags]) =>
  meal(name, rowTags ?? tags, { price, priceSource: source, priceSourceUrl: url, priceChecked: checked }));

const V = ['Vegetarian'];
// Sides, drinks, desserts and add-ons. Must match SNACK_TAG in public/prices.js.
const SNACK = 'Snack or drink';
const SD = [SNACK];
const VSD = ['Vegetarian', SNACK];
const HP = ['High protein'];
const PL = ['Plate lunch'];
const DRINK = ['Coffee and tea'];
const POKE = ['Poke', 'High protein'];

const truck = (truckName, rows) => rows.map(([name, tags = []]) => meal(`${name} from ${truckName}`, tags));

const STARBUCKS = [
  ...items(DRINK, ['Pike Place roast', 'Caffè latte', 'Cappuccino', 'Caramel macchiato', 'Caffè mocha', 'Cold brew', 'Iced coffee',
    'Caramel Frappuccino', 'Mocha Frappuccino', 'Chai tea latte', 'Matcha latte', 'Strawberry Açaí Refresher']),
  meal('Bacon, Gouda and egg sandwich'),
  meal('Egg bites'),
  ...items(VSD, ['Butter croissant', 'Banana bread']),
];

const dte = priced('Down to Earth deli menu', 'https://www.downtoearth.org/sites/default/files/delimenus/DTE-Kapolei-Deli-Menu.pdf');
const peace = priced('Peace Café menu', 'https://www.peacecafehawaii.com/menus/');
const fukuya = priced('Fukuya deli menu', 'https://fukuyadeli.com/deli-menu/');
const bangkok = priced('Bangkok Chef Mānoa online ordering', 'https://order.online/store/-276243/');
const dagon = priced('Dagon online ordering', 'https://order.toasttab.com/online/rangoon-burmese-other-location-2671-s-king-st');
const honoluluCoffee = priced('Honolulu Coffee online ordering', 'https://www.toasttab.com/local/order/honolulu-coffee-king-street');
const yamas = priced('Yama’s catering menu on ezCater', 'https://www.ezcater.com/catering/yamas-fish-market-3');
const sachi = priced('Aloha State Daily, Sept 2025', 'https://alohastatedaily.com/2025/09/22/sachi-sweets-offers-savory-bentos-along-with-souffle-cheesecakes');

export const MENUS = {
  // ---------- Paradise Palms Café ----------
  'll-hawaiian-barbecue-paradise-palms': [
    ...items([...HP, ...PL], ['Chicken cutlet plate', 'Spicy katsu plate', 'Garlic chicken plate', 'BBQ beef plate', 'Hamburger steak plate']),
    ...items(PL, ['BBQ pork plate (chopped)', 'Chili dog plate', 'Fried fish plate', 'Fried shrimp plate']),
    ...items(HP, ['Healthy BBQ beef with brown rice and salad', 'Healthy BBQ pork with brown rice and salad']),
    ...items([], ['Teri beef saimin', 'BBQ chicken saimin', 'Aloha saimin (BBQ chicken and fried egg)',
      'Portuguese sausage and egg musubi', 'BBQ chicken musubi', 'Chicken katsu musubi']),
  ],
  'holoholo-grill-paradise-palms': [
    meal('Sandwich'),
    ...items(SD, ['Pastry', 'Chips', 'Bottled and specialty drinks']),
    ...items(VSD, ['Fruit cup', 'Whole fruit', 'Ice cream']),
  ],
  'panda-express-paradise-palms': [
    ...items([], ['Beijing beef', 'Mandarin chicken', 'Kung Pao chicken']),
    ...items(HP, ['SweetFire chicken breast', 'Mushroom chicken', 'Shanghai Angus steak']),
    ...items(SD, ['Chicken egg roll', 'Fried rice']),
    ...items(VSD, ['Veggie spring rolls', 'Steamed rice']),
  ],
  'lasoon-paradise-palms': [
    ...items(V, ['Rajma (red kidney beans)', 'Bodi (black-eyed peas)', 'Cabbage bhaji', 'Mixed vegetables', 'Brussels sprouts']),
    ...items(VSD, ['Roti', 'Jasmine rice', 'Fresh watermelon juice']),
    meal('Masala chai', [...V, ...DRINK]),
    ...items(HP, ['Chicken curry', 'Spicy fish', 'Pork vindaloo']),
  ],
  'dunkin-paradise-palms': [
    ...items(DRINK, ['Hot coffee', 'Iced coffee', 'Cold brew', 'Latte', 'Frozen coffee']),
    ...items(VSD, ['Glazed donut', 'Boston Kreme donut', 'Chocolate frosted donut', 'Munchkins donut holes', 'Hash browns']),
    ...items([], ['Sausage, egg and cheese sandwich', 'Bacon, egg and cheese sandwich', 'Wake-Up Wrap', 'Lunch sandwich']),
  ],

  // ---------- Campus Center ----------
  'campus-center-food-court': [meal('Dumplings'), meal('Baked goods', VSD)],
  'subway-campus-center': [
    ...items([], ['Italian B.M.T.', 'Spicy Italian', 'Oven roasted turkey sub', 'Tuna sub', 'Meatball marinara',
      'Sweet onion chicken teriyaki', 'Steak and cheese', 'Black Forest ham sub', 'Chopped salad']),
    meal('Veggie Delite sub', V),
  ],
  'taco-bell-campus-center': [
    ...items([], ['Crunchy taco', 'Soft taco', 'Crunchwrap Supreme', 'Chalupa Supreme', 'Cheesy Gordita Crunch', 'Burrito Supreme',
      'Chicken quesadilla', 'Nachos BellGrande', 'Mexican Pizza']),
    meal('Bean burrito', V),
    meal('Cinnamon twists', VSD),
  ],
  'starbucks-campus-center': STARBUCKS,
  'jamba-campus-center': items(VSD, ['Strawberry Whirl smoothie', 'Mango-a-go-go smoothie', 'Caribbean Passion smoothie',
    'Razzmatazz smoothie', 'Aloha Pineapple smoothie', 'Peanut Butter Moo’d smoothie', 'Açaí bowl']),
  'ding-tea-campus-center': [
    ...items(DRINK, ['Signature milk tea', 'Oolong milk tea', 'Jasmine green milk tea', 'Thai milk tea', 'Brown sugar milk tea',
      'Lychee milk tea', 'Wintermelon milk tea', 'Fresh fruit tea', 'Latte', 'Yakult or yogurt drink', 'Slush']),
    meal('Pop Culture artisan ice pop', VSD),
  ],

  // ---------- Hemenway Hall, dining halls ----------
  'ba-le-hemenway-hall': [meal('Pastry', SD), meal('Sandwich')],
  'starbucks-gateway-cafe': STARBUCKS,

  // ---------- Food Truck Row (one card, every truck's menu) ----------
  'food-truck-row': [
    ...truck('Saap Saap HI', [['Thom Kem (Lao caramelized pork and egg stew) plate', PL], ['Mango lilikoi glitter fruit tea', SD],
      ['Lychee dragon glitter fruit tea', SD], ['Peach pineapple glitter fruit tea', SD], ['Strawberry guava watermelon glitter fruit tea', SD],
      ['Strawberry cream soda', SD], ['Blue vanilla cream soda', SD], ['Sweet mango sago', VSD], ['Fresh strawberry sago', VSD]]),
    ...truck('Poke Creations', [['Shoyu Creation bowl', POKE], ['Spicy Creation bowl', POKE], ['Sea asparagus Creation bowl', POKE],
      ['Catch of the day Creation bowl', POKE], ['Poke and rice only bowl', POKE], ['Nachos Creations'], ['Half pound of fresh poke', POKE]]),
    ...truck('Mexi-Hale', [['Mulitas'], ['Quesadilla'], ['Horchata', VSD], ['Flavored horchata (banana, mango or Mexican chocolate)', VSD]]),
    ...truck('Veek', [['Veek Burger', V], ['Melty Lava burger', V], ['Teri Teri burger', V], ['Veek Burger Deluxe', V],
      ['Burrito bowl', V], ['Chili beans cup', VSD], ['Chili over rice', V], ['Avocado sand', V]]),
    ...truck('Krazy Dogs', [['Classic dog'], ['Bacon wrapped dog'], ['Chili cheese dog'], ['L.A. street dog'],
      ['Classic lemonade', VSD], ['Strawberry lilikoi lemonade', VSD]]),
    ...truck('Beyond The Crust', [['Cheeeeeese Gromit pizza', V], ['Queen Margherita pizza', V], ['D.I.L.F. (Damn I Love Fungi) pizza', V],
      ['Pizza Ortolana', V], ['Salami Mami pizza'], ['T.N.T pizza'], ['Cheesy breadsticks', VSD]]),
    ...truck('Molokai Hot Bread', [['Plain hot bread (1 lb loaf)', VSD], ['Strawberry and cream cheese hot bread', VSD],
      ['Blueberry and cream cheese hot bread', VSD], ['Cinnamon and cream cheese hot bread', VSD], ['Cinnamon and butter hot bread', VSD],
      ['Ube cheesecake hot bread', VSD]]),
    ...truck('Yame Matcha House', [['Yame Latte', DRINK], ['Salted Caramel Latte', DRINK], ['Coconut Hydrator', DRINK],
      ['Matcha Matcha', DRINK], ['Lychee Fizz', DRINK], ['Yuzu Refresher', DRINK], ['Strawberry Milk matcha', DRINK],
      ['Mango Cloud matcha', DRINK], ['Banana Dream matcha', DRINK]]),
    ...truck('Kooks Coffee', [['The Duke', DRINK], ['Gnarly Chai', DRINK], ['Party Wave', DRINK], ['Loco Mocha', DRINK],
      ['Dawn Patrol', DRINK], ['Nanner Bread', DRINK], ['Kooky Monster', DRINK], ['POG Rocker energy drink', SD], ['Piña Colada Rocker energy drink', SD],
      ['Hibiscus Rocker energy drink', SD], ['Espresso', DRINK], ['Cold brew', DRINK], ['Americano', DRINK], ['Latte', DRINK], ['Cappuccino', DRINK]]),
    ...truck('Island Banana Juice', [['Oreo banana smoothie', VSD], ['Green tea banana smoothie', VSD], ['Cacao nibs banana smoothie', VSD],
      ['Protein banana smoothie', VSD], ['Kinako banana smoothie', VSD], ['Strawberry chocolate banana smoothie', VSD], ['Açaí banana smoothie', VSD],
      ['Pineapple banana smoothie', VSD], ['Frozen pineapple', VSD], ['Li hing mui frozen pineapple', VSD]]),
    ...truck('Perfect Day', [['Create your own real fruit ice cream swirl', VSD], ['Açaí Swirl', VSD], ['Funky Monkey swirl', VSD],
      ['Lavender Haze swirl', VSD], ['Maui Sunset swirl', VSD], ['Matcha latte', DRINK]]),
  ],

  'bean-counter-shidler': [
    ...items(DRINK, ['Brewed coffee', 'Iced coffee', 'Americano', 'Cappuccino', 'Mocha', 'Macchiato', 'Espresso shot', 'Café au lait',
      'Shot in the Dark', 'Hot chocolate', 'Flavored steamer', 'Hot or iced tea', 'Tea misto', 'Flavored tea']),
    ...items(V, ['Local green salad', 'Chipotle corn salad', 'Cheese melt', 'Oatmeal']),
    ...items(VSD, ['Cupcake', 'Chocolate peanut butter cookie', 'Rice crispy treat', 'Odwalla or Clif bar', 'Banana', 'Apple or orange']),
    ...items(SD, ['Chips', 'Orange juice', 'Soda', 'Gatorade', 'Energy drink', 'Water']),
  ],

  // ---------- Mōʻiliʻili ----------
  'down-to-earth-honolulu': [
    ...dte([['Mock fish taco', 2.99], ['Cheese quesadilla (value menu)', 4.99], ['Grilled ham and cheese', 5.99],
      ['Spicy chik’n roll up', 6.99], ['Keiki grilled cheese', 5.99], ['Mock chicken nuggets (4 pieces)', 3.99],
      ['Black bean and roasted beets burger', 12.99], ['Earth Burger', 12.99], ['Wheat-free burger', 14.99], ['Beyond Burger', 14.99],
      ['Amy’s California veggie burger', 12.99], ['Turtle Island tempeh super burger', 12.99], ['The Reuben', 10.99],
      ['The veggie dog', 7.99], ['Focaccia panini', 10.99], ['Mediterranean panini', 10.99], ['Mock chicken supreme', 12.99],
      ['Nashville hot chik’n sandwich', 14.99], ['The Rainforest sub', 10.99], ['Mock chicken salad wrap', 10.99],
      ['Avocado wrap or sandwich', 10.99], ['Quesadilla', 10.99], ['Organic tortilla chips and salsa', 1.99, VSD],
      ['Pitaya (dragon fruit) bowl', 9.99], ['Rio açaí bowl', 9.99], ['Warrior bowl', 10.99], ['Lehua bowl', 9.99],
      ['Makai bowl', 9.99], ['Mauka bowl', 9.99]], V),
    ...dte([['Kreamy Kale super smoothie (12 oz)', 7.59], ['Mocha Mixer super smoothie (12 oz)', 7.59],
      ['Berry Blaster super smoothie (12 oz)', 7.59], ['Powerful Protein super smoothie (12 oz)', 7.59, [...V, ...HP]],
      ['Island Sunset super smoothie (12 oz)', 7.59], ['Tropical Passion fruit smoothie (12 oz)', 5.99],
      ['Lanikai Sunrise fruit smoothie (12 oz)', 5.99], ['Ultimate Berry fruit smoothie (12 oz)', 5.99],
      ['Pitaya fruit smoothie (12 oz)', 5.99], ['Mega açaí fruit smoothie (12 oz)', 5.99], ['Very Berry creamy smoothie (12 oz)', 7.99],
      ['Tropical Mango creamy smoothie (12 oz)', 7.99], ['Piña Colada creamy smoothie (12 oz)', 7.99],
      ['Vanilla ice cream shake (12 oz)', 7.99], ['Chocolate ice cream shake (12 oz)', 7.99], ['Strawberry ice cream shake (12 oz)', 7.99],
      ['Peanut butter ice cream shake (12 oz)', 7.99], ['Coconut macadamia nut ice cream shake (12 oz)', 7.99],
      ['Fresh juice (12 oz)', 6.99], ['Organic orange juice (12 oz)', 9.99], ['Superfoods shot (1 oz)', 4.59]], VSD),
    ...dte([['Americano (small)', 3.99], ['Café latte (small)', 4.59], ['Mocha latte (small)', 4.99], ['Vanilla latte (small)', 4.99],
      ['Cinnamon honey latte (small)', 4.99], ['Cappuccino (small)', 4.99], ['Flat white (small)', 4.99],
      ['Mushroom Love latte (small)', 5.59], ['Mushroom Love mocha (small)', 5.59], ['Chai latte (small)', 4.99],
      ['Hot chocolate (small)', 4.59], ['Mocha latte ice blended (small)', 5.59], ['Vanilla latte ice blended (small)', 5.59],
      ['Chai latte ice blended (small)', 5.59]], [...V, ...DRINK]),
    meal('Salad bar', V, { priceNote: 'Priced by weight' }),
  ],
  'yamas-fish-market': [
    ...yamas([['Kalua pig, lomi salmon, poke and haupia plate', 20.45, [...PL, ...HP]]]),
    ...items([...PL, ...HP], ['Lau lau, kalua pig and lomi salmon plate', 'Kalua pig and cabbage plate', 'Mochiko chicken plate',
      'Garlic chicken plate', 'Beef stew plate']),
    ...items(POKE, ['Shoyu ahi poke', 'Spicy ahi poke', 'Ahi masago poke', 'Tako poke']),
    ...items([], ['Lau lau (à la carte)', 'Kalua pig (à la carte)', 'Kalua chicken', 'Pork adobo', 'Pastele', 'Lomi salmon',
      'Fresh opihi']),
    ...items(VSD, ['Haupia', 'Haupia brownie squares', 'Lime haupia squares on mac nut shortbread', 'Sweet potato haupia pie',
      'Furikake Chex mix']),
    meal('Poi', VSD),
  ],
  'waiola-shave-ice': [
    ...priced('Hawaii Magazine', 'https://www.hawaiimagazine.com/?p=133602')([['Large shave ice bowl', 5.00], ['Jumbo shave ice bowl', 8.00]], VSD),
    ...items(VSD, ['Rainbow shave ice', 'Shave ice with snowcap (condensed milk)', 'Shave ice with ice cream', 'Custard bowl',
      'Li hing mui and lilikoi shave ice', 'Mochi topping', 'Li hing mui powder topping']),
  ],
  'peace-cafe': [
    ...peace([['Peace Sampler', 17.75], ['Katsu curry', 19.50], ['Tofu scramble plate', 18.50], ['BBQ tofu plate', 17.00],
      ['Yogini', 16.95], ['Noodle salad', 17.50], ['Yakisoba', 17.50], ['Tex Mex burrito', 16.50],
      ['Popeye sandwich', 14.50], ['Triyaki tempeh sandwich', 15.50], ['Triyaki tempeh sandwich (mini)', 13.00],
      ['Cilantro hummus sandwich', 14.25], ['Avo-Veggie sandwich', 15.00], ['Avo-Veggie sandwich (mini)', 12.50],
      ['Hanoi sandwich', 14.50], ['Hanoi sandwich (mini)', 12.00], ['BBQ tempeh sandwich', 15.50], ['BBQ tempeh sandwich (mini)', 13.00],
      ['Vegan BLT', 15.50], ['Vegan BLT (mini)', 13.00], ['Katsu sandwich', 16.00], ['Katsu sandwich (mini)', 13.50],
      ['Side salad', 7.25, VSD], ['Detox salad', 9.50], ['Caesar salad', 13.50], ['Katsu (side)', 9.00, VSD], ['Potato chips', 3.50, VSD],
      ['Organic cornbread', 4.00, VSD], ['Bread sticks', 3.75, VSD], ['Vegan ice cream cup (8 oz)', 11.75, VSD], ['Vegan cheesecake', 7.50, VSD],
      ['Mochi cake', 4.50, VSD], ['Candied nuts (120 g)', 13.50, VSD], ['Granola (120 g)', 13.50, VSD], ['Super smoothie (20 oz)', 12.00, VSD],
      ['Iced oat latte', 6.25, [...V, ...DRINK]], ['Hot oat latte', 6.75, [...V, ...DRINK]], ['Iced kinako latte', 6.50, [...V, ...DRINK]],
      ['Iced black sesame kinako latte', 7.25, [...V, ...DRINK]], ['Iced matcha latte', 7.00, [...V, ...DRINK]],
      ['Iced chai latte', 7.25, [...V, ...DRINK]], ['Iced malberry latte', 6.75, [...V, ...DRINK]], ['Americano', 4.25, [...V, ...DRINK]],
      ['Iced tea', 5.50, [...V, ...DRINK]], ['Lilikoi lemonade', 5.50, VSD], ['Coconut water', 4.50, VSD], ['Aloha Energy', 7.25, VSD]], V),
  ],
  'fukuya-deli': [
    ...fukuya([['Bento B', 17.05, PL], ['Bento D', 15.90, PL], ['Just 4 Kids bento', 8.60, PL],
      ['Fried chicken (1 piece)', 3.85, HP], ['Garlic chicken (1 piece)', 3.85, HP], ['Beef teriyaki (1 piece)', 2.35],
      ['Shoyu pork', 3.80], ['Fried hash', 2.00], ['Potato hash', 2.00, V], ['Croquette', 2.00], ['Crab cake', 3.90],
      ['Fried akule', 2.65], ['Ahi burger', 4.00, HP], ['Tofu fish burger', 2.00], ['Spring roll', 2.25], ['Egg omelet', 1.80, V],
      ['Ham', 1.80], ['Hot dog', 1.80], ['Nishime', 3.40, V], ['Special veggie', 3.40, V], ['Kimpira gobo', 3.40, V],
      ['Salad or namasu', 2.15, V], ['Hijiki or shirae', 3.15, V], ['Potato tempura', 2.00, V], ['Veggie tempura', 2.00, V],
      ['Plain musubi', 1.85, V], ['Shiso musubi', 2.50, V], ['Nori musubi with ume', 2.50, V], ['Chicken roll', 7.75], ['Hot dog roll', 7.75],
      ['Nori maki', 8.90], ['Veggie maki', 8.90, V], ['Teppo maki', 3.80], ['Inari sushi (small)', 1.30, V],
      ['Noodles or chow funn (pint)', 6.50], ['Nishime, namasu or veggies (8 oz)', 6.50, V], ['Salad (8 oz)', 6.50, V],
      ['Shoyu pork or kalua pig (8 oz)', 7.25], ['Hijiki or shirae (8 oz)', 6.50, V],
      ['Assorted mochi and manju box (12)', 17.00, VSD], ['Cookies (mini)', 6.25, VSD], ['Cookies (small)', 9.50, VSD]]),
    meal('Miso butterfish', [], { priceNote: 'Priced by weight' }),
    ...items([], ['Fried ahi', 'Teri ahi']),
  ],
  'dagon-burmese': [
    ...dagon([['Tea leaf salad', 12.00, V], ['Sampler (samusa, spring rolls, baya kyaw, fried tofu)', 17.00, V],
      ['Golden fried tofu', 10.00, V], ['Crispy tofu with salad filling', 17.00], ['Scoop of white rice', 4.00, VSD]]),
    ...items(V, ['Dagon tea leaf salad', 'Palatha']),
    ...items([], ['Mohinga (fish noodle soup)', 'Oh No Kauswe (coconut chicken noodle soup)', 'Shan noodles', 'Burmese chicken curry']),
  ],
  'honolulu-coffee-bakery-on-king': [
    ...honoluluCoffee([['Iced latte (16 oz)', 7.80], ['Iced Hawaiian latte (16 oz)', 8.60], ['Hawaiian latte', 7.45], ['Local latte', 8.25],
      ['Iced mocha (16 oz)', 8.60], ['Mango coco cold brew (16 oz)', 8.50], ['Iced mango matcha latte (16 oz)', 8.75]], DRINK),
    ...honoluluCoffee([['Summer sunset smoothie (16 oz)', 11.25], ['Mango spritzer (16 oz)', 7.95], ['Dragon fruit kava', 7.50],
      ['Lychee cola', 5.50], ['Hibiscus ginger ale', 5.50], ['Lilikoi root beer', 5.50]], SD),
    ...honoluluCoffee([['Classic açaí bowl', 16.50], ['Avocado toast', 15.50], ['Scratch buttermilk pancakes', 13.95],
      ['Dubai croissant', 8.75, VSD]], V),
    ...honoluluCoffee([['Loco moco with coffee demi-glace', 16.95, HP], ['Kalua pork omurice', 17.50]]),
    ...items(SD, ['Kimchi Spam croissant', 'Redondo hot dog croissant']),
    meal('Three cheese grilled cheese and tomato soup', V),
    ...items(VSD, ['Milk cereal croissant', 'Chocolate brownie croissant', 'Ube Chantilly croissant', 'Lilikoi croissant', 'Yogurt parfait']),
  ],
  'hoiliili-market-farm-link': [
    ...items([], ['Sub sandwich', 'Pizza', 'Ahi tataki', 'Bento']),
    ...items(V, ['Seasoned natto', 'Salad', 'Local produce']),
  ],
  'sachi-sweets': [
    ...sachi([['Chicken karaage bento', 17.00], ['Roast meat don', 18.00], ['Thick tonkatsu bento', 20.00],
      ['Fish bento (misoyaki butterfish, king salmon, hamachi)', 28.00], ['Washugyu steak bento (10 a day)', 35.00]], PL),
    ...items(VSD, ['Hojicha soufflé cheesecake', 'Ube mont blanc', 'POG pudding', 'Lilikoi tiramisu cup']),
  ],
  'kahai-kitchen': [
    ...items([...PL, ...HP], ['Braised short rib plate', 'Chicken katsu plate', 'Combo plate']),
    ...items(PL, ['Loco moco', 'Sandwich']),
  ],

  // ---------- Lower Mānoa ----------
  'andys-sandwiches': [
    ...items([], ['Tuna, tomato and cheese sandwich', 'Chicken burger (hot)', 'Ahi, avocado and tomato sandwich', 'Smoked ahi sandwich',
      'Tuna melt']),
    ...items(V, ['Eggplant melt', 'Pancakes']),
    ...items(VSD, ['Guava crème strudel sticks', 'Papaya smoothie']),
  ],
  'off-the-hook-poke-market': items(POKE, ['Shoyu ahi poke', 'Hawaiian-style ahi poke', 'Kīlauea Fire ahi poke (gochujang)']),
  'bangkok-chef-manoa': [
    ...bangkok([['Pad Thai', 15.95], ['Thai fried rice', 15.95], ['Red curry', 15.95], ['Panang curry', 15.95],
      ['Cashew nut chicken', 15.95, HP], ['Ginger chicken', 15.95, HP], ['Basil chicken', 15.95, HP], ['House special', 15.95],
      ['Pad Bliao Waan', 15.95], ['Pad Raumit', 15.95], ['Fried long rice', 15.95], ['Spring rolls', 15.95],
      ['Veggie spring rolls', 15.95, V], ['Pad Si You', 16.95], ['Larb', 16.95, HP], ['Shrimp long rice salad', 16.95],
      ['Chicken sateh', 16.95, HP], ['Grilled lemongrass chicken', 16.95, HP], ['Fried chicken wings', 17.95],
      ['Shrimp with snow peas', 17.95], ['Eggplant over noodles', 18.95]]),
  ],

  // ---------- Kapahulu ----------
  'leonards-bakery': [
    ...items(VSD, ['Original sugar malasada', 'Cinnamon-sugar malasada', 'Li hing mui sugar malasada', 'Custard malasada puff',
      'Haupia malasada puff', 'Dobash (chocolate) malasada puff', 'Guava malasada puff', 'Flavor of the month malasada puff',
      'Pão doce sweet bread', 'Custard pie']),
    meal('Portuguese sausage bun', SD),
  ],
  'ono-seafood': [
    ...items(POKE, ['Miso ahi poke', 'Wasabi ahi poke', 'Hawaiian-style ahi poke', 'Shoyu tako poke', 'Spicy tako poke',
      'Miso tako poke', 'Hawaiian-style tako poke', 'Shoyu salmon poke', 'Spicy salmon poke', 'Two-flavor combination bowl']),
  ],
};
