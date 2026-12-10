export const users = [
  ['Jimothy Halpert', 'jimothy-halpert'], ['Sam Rodgers', 'srodgers1960'],
  ['Maya Bento', 'maya-bento'], ['Leo Mochi', 'leo-mochi'],
  ['Nina Nori', 'nina-nori'], ['Theo Taro', 'theo-taro'],
  ['Ivy Miso', 'ivy-miso'], ['Ari Katsu', 'ari-katsu'],
  ['Zoe Guava', 'zoe-guava'], ['Eli Ube', 'eli-ube'],
  ['Milo Mango', 'milo-mango'], ['Tess Lotus', 'tess-lotus'],
  ['Rory Plum', 'rory-plum'], ['Pia Pandan', 'pia-pandan'],
  ['Kai Soba', 'kai-soba'], ['Lena Lychee', 'lena-lychee'],
  ['Noah Lime', 'noah-lime'], ['Ana Papaya', 'ana-papaya'],
  ['Owen Basil', 'owen-basil'], ['Jules Peach', 'jules-peach'],
];

// Rows are in author order. Comment authors are zero-based indexes into users.
export const posts = [
  ['Gateway breakfast before an 8:30 lab', 'I went around 7:20 and had time for eggs and toast before walking to lab. Going early made the all-you-care-to-eat price feel more worth it.',
    [[15, 'Was the coffee station open that early?'], [16, 'It was the morning I went. Getting there before 7:45 helped.'], [3, 'Good to know. I usually skip breakfast on lab days.']]],
  ['Ba-Le between classes', 'I grabbed a bánh mì at Hemenway with 25 minutes between classes. It held up in my bag, so next time I might pick it up before my first class.',
    [[17, 'The bread is better right away if you have time to sit.'], [18, 'I ask for the jalapeños on the side so I can split it with my roommate.'], [4, 'Going a little before noon has worked better for me.']]],
  ['A vegetarian lunch at Lasoon', 'I got a lentil dish with rice at Paradise Palms. It was filling enough that I skipped my usual afternoon snack.',
    [[19, 'I bring a container and save half for after class.'], [0, 'Did you ask which dishes are vegetarian? I always check at the counter.'], [5, 'The lentil option has been the easiest one for me to spot.']]],
  ['Dunkin’ hash browns as a snack', 'I tried the hash browns while waiting for my bus. They were nice and crisp, but I’d pair them with something else if I needed lunch.',
    [[6, 'Same. They work better as a side for me.'], [15, 'I usually pack fruit and get something hot on campus.'], [1, 'How long was the line? That’s what usually decides it for me.']]],
  ['Panda Express when I only have 20 minutes', 'I got a bowl at Paradise Palms just before the lunch rush. I’d do it again when I’m headed toward Hamilton and need something I can carry.',
    [[7, 'I try to be there by 11:30 if I’m in a hurry.'], [16, 'A bowl is easier to fit into my backpack than a plate.'], [2, 'I eat outside when I have a few more minutes.']]],
  ['Is Hale Aloha brunch worth the walk?', 'I’m thinking of meeting a friend there on Sunday. We both live off campus and are trying to decide whether to eat first or go straight there.',
    [[8, 'I’d go if you want to sit and catch up. It’s a longer outing than a quick bite.'], [17, 'Check the listed brunch hours first. I once showed up between services.'], [3, 'If you’re already near the dorms, it’s more convenient.']]],
  ['Splitting a plate lunch from L&L', 'My roommate and I split a plate and added vegetables we already had at home. That stretched it into a decent dinner for both of us.',
    [[9, 'I do the same with rice and cucumber from home.'], [18, 'Splitting works best for me if we both want the same sides.'], [4, 'Good idea for nights when nobody feels like cooking.']]],
  ['Food Truck Row when friends want different things', 'Three of us met at Food Truck Row and ordered from different trucks. We picked a meetup spot first, which made it easier when the orders came out at different times.',
    [[10, 'I’d check which trucks are there before walking over.'], [19, 'We do this too. Whoever orders first saves a spot in the shade.'], [5, 'A good choice if everyone has a little time to spare.']]],
  ['Study snack from the Bean Counter', 'I grabbed coffee before a group meeting at Shidler and brought a snack from home. It was cheaper than getting a full breakfast out.',
    [[11, 'I make coffee at home most days, but this is handy between classes.'], [0, 'Bringing a snack is what keeps me from buying a second thing.'], [6, 'I’d check the day’s hours if you’re heading over later.']]],
  ['Campus Center Subway for a packed lunch', 'I got a sandwich before lecture and saved it for after. Asking for the dressing on the side kept the bread from getting soggy.',
    [[12, 'I do the same with tomato on the side.'], [1, 'I like this for days when I’m going straight from class to work.'], [7, 'Good call on dressing. Mine never survives two hours otherwise.']]],
  ['A quick Taco Bell stop after lab', 'I wanted something small after a long lab, so I got a bean burrito at Campus Center. It worked as a snack before dinner at home.',
    [[13, 'That’s my usual order when I don’t need a full combo.'], [2, 'I also check the line before committing when class just let out.'], [8, 'I pair it with an apple if I need it to last until evening.']]],
  ['Jamba after a hot walk', 'I stopped at Campus Center for a smoothie after walking back from the dorms. It was refreshing, but I was hungry again before my last class.',
    [[14, 'I treat smoothies like a snack and bring something to go with them.'], [3, 'A cold drink sounds great after that uphill stretch.'], [9, 'I go for a smaller size if I already packed lunch.']]],
  ['Down to Earth for two lunches', 'I picked up a hot-bar box and split it into two lunches with extra rice at home. The total added up faster than I expected, so I’ll get a smaller box next time.',
    [[15, 'The heavier sides are what push mine up.'], [4, 'I pack rice from home too. Then I can just buy the main dish.'], [10, 'Good reminder to check the price by weight before filling the box.']]],
  ['Bowls at Holoholo before a study group', 'I went to Paradise Palms before meeting my group. I gave myself extra time to eat there instead of trying to balance the bowl and my laptop on the way.',
    [[16, 'Eating there also saves me from carrying leftovers around all day.'], [5, 'I try to go before our meeting too. Lunch lines are hard to predict.'], [11, 'A spot with a table is worth the extra few minutes.']]],
  ['What do you pack for a full day on campus?', 'On Thursdays I’m on campus from morning to evening. I bring lunch, but I keep buying a second meal around 4. What’s easy to pack and still good later?',
    [[17, 'Trail mix and an apple are my backup when I won’t have a fridge.'], [6, 'An insulated bag lets me bring a second sandwich.'], [12, 'I bring crackers and a sealed pouch of tuna for the long days.']]],
];

// Fictional purchases and travel times for four of the existing Community examples.
export const reviews = [
  { index: 0, placeSlug: 'gateway-cafe', place: 'Gateway Café', meal: 'All you care to eat breakfast', rating: 5, priceCents: 1200, walk: 8, tags: [] },
  { index: 3, placeSlug: 'dunkin-paradise-palms', place: 'Dunkin’', meal: 'Hash browns', rating: 4, priceCents: 249, walk: 6, tags: ['Budget'] },
  { index: 8, placeSlug: 'bean-counter-shidler', place: 'The Bean Counter', meal: 'Brewed coffee', rating: 4, priceCents: 275, walk: 7, tags: ['Budget'] },
  { index: 10, placeSlug: 'taco-bell-campus-center', place: 'Taco Bell', meal: 'Bean burrito', rating: 4, priceCents: 299, walk: 2, tags: ['Budget', 'Vegetarian'] },
];
