const starbucks = { file: 'Starbucks-wordmark-green.svg', author: 'Starbucks', license: 'Public domain', logo: true };

const storefront = (file, src, source, author) => ({ file, src, source, author });

export const placeCovers = {
  'dunkin-paradise-palms': { file: "Dunkin' 2022.svg", author: 'Dunkin’', license: 'Public domain', logo: true },
  'subway-campus-center': { file: 'Subway 2016 logo.svg', author: 'Subway', license: 'Public domain', logo: true },
  'starbucks-campus-center': starbucks,
  'starbucks-gateway-cafe': starbucks,
  'waiola-shave-ice': {
    file: 'Waiola Store entrance',
    src: 'https://static.wixstatic.com/media/e655c3_f802837268984023ba25e3a51cde65f8~mv2.png',
    source: 'https://www.waiolashaveice.co/about',
    author: 'Waiola Shave Ice',
  },
  'down-to-earth-honolulu': storefront(
    'Down to Earth storefront',
    '/images/places/down-to-earth-honolulu.jpg',
    '/images/places/down-to-earth-honolulu.jpg',
    'Photographer unlisted (submitted photo)',
  ),
  'fukuya-deli': {
    file: 'Fukuya Delicatessen storefront',
    src: '/images/places/fukuya-deli.png',
    source: '/images/places/fukuya-deli.png',
    author: 'Photographer unlisted (submitted photo)',
  },
  'leonards-bakery': { file: "Leonard's Bakery (4290322777).jpg", author: 'Arnold Gatilao', license: 'CC BY 2.0' },
  'andys-sandwiches': storefront(
    'Andy’s Sandwiches & Smoothies storefront',
    'https://assets.site-static.com/userFiles/2109/image/manoa_restaurants_drink_dining_guide/AndysSandwichesAndSmoothies.png',
    'https://www.dwellhawaii.com/blog/manoa-restaurants-guide/',
    'Dwell Hawaii',
  ),
  'bangkok-chef-manoa': storefront(
    'Bangkok Chef Mānoa storefront',
    'https://static.where-e.com/United_States/Bangkok-Chef-Manoa_1c3c35d5334b0cd498993f1b571c9d5e.jpg',
    'https://bangkok-chef-manoa.wheree.com/',
    'Wheree listing',
  ),
  'off-the-hook-poke-market': storefront(
    'Off the Hook Poke Market storefront',
    'https://images.squarespace-cdn.com/content/v1/63f8b23b0626755198127ae3/1677504803362-H8HU1D2Y9W23NWFOBOK0/honolulu-2018-offthehook-poke-03.jpg',
    'https://www.barrettish.com/travel/post/north-america/usa/hawaii-best-poke-in-honolulu',
    'Barrettish',
  ),
  'ono-seafood': storefront(
    'Ono Seafood storefront',
    'https://images.squarespace-cdn.com/content/v1/63f8b23b0626755198127ae3/1677504828775-YLSJJ2KXCT9PZHCLAH87/hawaii-onoseafood-shop.jpg',
    'https://www.barrettish.com/travel/post/north-america/usa/hawaii-best-poke-in-honolulu',
    'Barrettish',
  ),
  'dagon-burmese': storefront(
    'Dagon storefront',
    'https://cdn.hey-restaurants.com/dagon/photo-1.jpg',
    'https://dagon.hey-restaurants.com/',
    'Dagon listing',
  ),
  'peace-cafe': storefront(
    'Peace Café storefront',
    'https://images.happycow.net/venues/1024/21/73/hcmp21735_129733.jpeg',
    'https://www.happycow.net/reviews/peace-cafe-honolulu-21735',
    'HappyCow listing',
  ),
  'honolulu-coffee-bakery-on-king': storefront(
    'Bakery on King storefront',
    'https://cdn.shopify.com/s/files/1/0429/0997/files/bokblog_2.jpg?v=1755858680',
    'https://www.honolulucoffee.com/blogs/news/new-bakery-on-king',
    'Honolulu Coffee',
  ),
  'kahai-kitchen': storefront(
    'Kahai Street Kitchen storefront',
    'https://static.wixstatic.com/media/89e9ad_4cb29b63707c40e0b784fc122613010c~mv2.jpg',
    'https://www.madeinhawaii.tv/product-page/kahai-street-kitchen',
    'Made in Hawaii TV',
  ),
  'yamas-fish-market': storefront(
    'Yama’s Fish Market storefront',
    'https://photos.zillowstatic.com/fp/dcabe30a23a1a4dac97b733e5cd21fd2-cc_ft_960.jpg',
    'https://www.zillow.com/homedetails/2332-Young-St-Honolulu-HI-96826/306383403_zpid/',
    'Zillow listing',
  ),
  'sachi-sweets': storefront(
    'Sachi Sweets cover',
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR4WNl0xm3d28jLqcrQDItNVtC-wrQ2VoeOqTj5lXGR2A&s=10',
    'https://onolicioushawaii.com/sachi-sweets/',
    'Onolicious Hawaiʻi',
  ),
  'jamba-campus-center': {
    ...storefront(
      'Jamba logo',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTLrHnA30xfjFGN6TRejVMocnyy-DPadREErpqfNLbQng&s=10',
      'https://www.nrn.com/quick-service/jamba-expands-retail-presence-with-ready-to-go-drink-mixes-smoothie-kits-and-more',
      'Jamba',
    ),
    logo: true,
  },
  'ding-tea-campus-center': {
    ...storefront(
      'Ding Tea logo',
      '/images/places/ding-tea-campus-center.jpg',
      'https://manoa.hawaii.edu/studentlife/dining/',
      'Ding Tea',
    ),
    logo: true,
  },
  'food-truck-row': storefront(
    'UH Mānoa Food Truck Row',
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR8jLsXa-WqsIuehgUfaBHkihM3RNCVVEkkc3rfNVnhRA&s=10',
    'https://www.hawaii.edu/news/2026/09/01/new-food-truck-row-this-semester/',
    'University of Hawaiʻi System News',
  ),
  'taco-bell-campus-center': {
    ...storefront(
      'Taco Bell logo',
      'https://cdn.mos.cms.futurecdn.net/hgRu36yguybcDeZLsZybEA.jpg',
      'https://www.creativebloq.com/news/taco-bell-reveals-new-logo',
      'Taco Bell',
    ),
    logo: true,
  },
  'll-hawaiian-barbecue-paradise-palms': {
    file: 'L&L Hawaiian Barbecue logo.svg',
    author: 'L&L Hawaiian Barbecue',
    license: 'Public domain',
    logo: true,
  },
  'panda-express-paradise-palms': {
    ...storefront(
      'Panda Express logo',
      '/images/places/panda-express.jpg',
      'https://www.doordash.com/store/panda-express-honolulu-925927/',
      'Panda Express',
    ),
    logo: true,
  },
  'bean-counter-shidler': storefront(
    'The Bean Counter cover',
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRuuePKDr14_weub8Mr1v0xOIcMb6pXE0Ys1VBLqeNVxQ&s=10',
    'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRuuePKDr14_weub8Mr1v0xOIcMb6pXE0Ys1VBLqeNVxQ&s=10',
    'Yelp listing',
  ),
};
