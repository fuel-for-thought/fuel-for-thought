# Places, prices and the map

## Where the starting data comes from

`api/_lib/places-data.js` lists 34 real places, and `api/_lib/menus.js` holds their full menus: 694 menu items, checked December 2026.

- 19 on campus: Paradise Palms Café (L&L, Holoholo Grill, Panda Express, Lasoon, Dunkin’), Campus Center (Food Court, Quick Bites, Subway, Taco Bell, Starbucks, Jamba, Ding Tea), Ba-Le in Hemenway Hall, Gateway Café and its Starbucks, Hale Aloha Café, The Market at Hale Noelani, Food Truck Row (one menu item per truck) and The Bean Counter at Shidler. Names, hours and menus come from UH Mānoa Food and Dining Services and each vendor's page: https://manoa.hawaii.edu/food/places-to-eat/
- 10 in Mōʻiliʻili: Down to Earth, Yama’s Fish Market, Waiola Shave Ice, Peace Café, Fukuya Deli, Dagon, Honolulu Coffee Bakery on King, Hōʻiliʻili Market by Farm Link, Sachi Sweets and Kahai Kitchen.
- 3 in lower Mānoa by Mānoa Marketplace: Andy’s Sandwiches, Off the Hook Poke Market and Bangkok Chef Mānoa.
- 2 on Kapahulu Avenue: Leonard’s Bakery and ʻOno Seafood.

Each place's `source` is where its details came from. A meal only has a price when a source lists one (a menu, an online ordering page, the dining office's door prices, or a news or food-blog article), and the source and date are stored with it. 249 items have a sourced price. UH doesn't publish prices for most campus menus, so those items show no price until a student reports one.

What the menus cover:

- Campus vendors and every food truck: the full item list from each vendor's UH page.
- Chain counters on campus (Starbucks, Subway, Taco Bell, Jamba, Dunkin’, Ding Tea): UH only says what kind of food they serve, so these list each chain's regular items. A campus counter may not carry all of them.
- The dining halls, Campus Center Food Court, Quick Bites and The Market change their food daily, so they list the categories UH gives instead of a fixed menu.
- Off-campus places: everything their own menu or ordering page lists, except catering trays and party sizes.

Sides, drinks, desserts and add-ons are tagged **Snack or drink**. They stay on the menu, but a place's "from" price, the Under $10 filter and sorting by price only count meals (`public/prices.js`). A place that only sells snacks or drinks shows its cheapest item.

Kōkua Market and the King Street Sweet Home Café are left out because they have closed.

Hours and food truck days change every semester. Update them in the database, or in `places-data.js` before a new seed.

## Nutrition

`api/_lib/nutrition.js` has calories, protein, carbs and fat for every menu item, for one regular serving.

- **Official** numbers are copied from the restaurant's own published nutrition, with the link, and the place page says "Official". Right now that's the L&L Hawaiian Barbecue plates, musubi and saimin whose published item matches ours.
- Everything else is an **estimate** for a typical serving (marked "est." on Find food and "Estimate" on the place page), worked out from standard recipes and portions. The file's header lists the serving sizes it assumes.
- Items that depend on what someone picks (all you care to eat, salad bar, local produce) have no numbers.
- To swap an estimate for official numbers, move the item from `ESTIMATES` to `OFFICIAL` with its source and link. The Panda Express, Taco Bell, Subway, Starbucks, Dunkin' and Jamba items are the next ones to do; their nutrition pages didn't load for an automated check.

`npm test` checks that every menu item has an entry and that each item's calories match its protein, carbs and fat within 20%.

How goals use it (`public/goal-filters.js`): **High protein** is 25 g or more a meal, **Low calorie** 600 or less, **Balanced** 400 to 850 calories with 20 g+ protein and under 40% of calories from fat, **Bulking** 800+ calories with 35 g+ protein. A daily calorie target becomes a per-meal limit of a third of it. Find food keeps only the meals that fit, puts the best fits first, and adds **Most protein** and **Fewest calories** sorts and an **Under 600 cal** filter. Items without nutrition stay in but rank last.

## Photos

Most items show a photo of their kind of dish (`api/_lib/dish-photos.js`): about 90 freely licensed photos from Wikimedia Commons, matched to items by name. They load from Wikimedia, show the kind of dish rather than the exact item, and are credited on each place page and at `/photo-credits`. Restaurants' own product photos are never used, since they're copyrighted. Drinks and simple sides without a good match keep the icon tile.

## How places get on the map

There are no hand-typed coordinates. Each place has a `locate` hint: a name, a building, or a street address. The first time the API loads places, it sends one request to the free Overpass API (OpenStreetMap) for the area around campus, matches every hint, and saves `lat`, `lng` and `osm_ref` on the restaurant row.

- If a place isn't found, it stays in the list without a pin. The server tries again after 30 minutes, up to 6 times.
- To fix a pin by hand, set `lat` and `lng` on the row. Saved coordinates are never overwritten.
- To force a fresh lookup after adding places: `DELETE FROM app_meta WHERE key = 'osm_lookup';`
- Walk times are measured from the Campus Center building, or from the student after they tap **Use my location**. They are estimates: straight-line distance × 1.3, at 80 m a minute.

## Adding or changing places

**In the database (quickest):**

```sql
INSERT INTO restaurants (slug, name, location_name, address, area, category, hours, source_url, locate)
VALUES ('place-slug', 'Place Name', 'Cross streets or building', '1234 S King St, Honolulu, HI 96826', 'Mōʻiliʻili',
        'What they serve', 'Mon to Fri 10 am to 8 pm', 'https://where-you-checked',
        '{"names": ["Place Name"], "housenumber": "1234", "street": "King"}');

INSERT INTO meals (restaurant_id, name, price_cents, tags, price_source, price_source_url, price_checked)
SELECT id, 'Menu item', 1250, '{Vegetarian}', 'Posted menu', 'https://where-you-checked', '2026-12-01'
FROM restaurants WHERE slug = 'place-slug';
```

Then run the `DELETE FROM app_meta …` line above so the new place gets looked up.

**In code:** add the place to `RESTAURANTS` in `places-data.js`, bump `SEED_VERSION`, and deploy. The seed inserts rows that don't exist yet (matched by `slug`, and meals by name). For rows that already exist it only fills blanks: a missing description, hours or source, and a meal's price when the row has no price or price note. Anything the team or students entered stays. A meal or place deleted in the database comes back on the next bump, so rename its slug or name in `places-data.js` too if it should stay gone.

Meal photos are real, freely licensed photos from Wikimedia Commons, listed in `api/_lib/dish-photos.js`; set a meal's `image` to one of its dish keys (such as `poke`) to pick one by hand. Photos show the kind of dish, not the exact item. No AI-generated images.

## API routes

| Route | What it does |
| --- | --- |
| `GET /api/restaurants` | Every place with its meals, coordinates, walk time from Campus Center and cheapest known price. |
| `GET /api/restaurants?slug=…` | One place, or 404. |
| `GET /api/nearby?lat=…&lng=…&radius=800` | Other places to eat around a point in Hawaiʻi, from OpenStreetMap: through Geoapify when `GEOAPIFY_API_KEY` is set, otherwise the public Overpass servers (or Yelp when `YELP_API_KEY` is set). Cached by Vercel's CDN for a day. |
| `GET /api/tiles?z=…&x=…&y=…` | One map tile: from Geoapify when `GEOAPIFY_API_KEY` is set, otherwise a redirect to OpenStreetMap's tiles. Cached by Vercel's CDN for 30 days. |
| `POST /api/meal-prices` `{ "mealId": 12, "price": 13.5 }` | A signed-in student reports what they paid. The newest report is what everyone sees. |

## Geoapify

Geoapify's Places API serves OpenStreetMap data from its own servers, so the nearby search is faster and doesn't depend on the busy public Overpass servers. The free plan covers 3,000 credits a day, and Vercel's CDN caches each answer for a day, so the app stays well inside it. To turn it on, add `GEOAPIFY_API_KEY` (from myprojects.geoapify.com) to Vercel's environment variables and redeploy; locally, put it in `.env.local`. If Geoapify returns an error, `/api/nearby` falls back to Overpass. The map credits "Powered by Geoapify" and OpenStreetMap, as Geoapify's free plan requires. Yelp still wins when `YELP_API_KEY` is set.

## Yelp

Yelp's API (now the Yelp Places API) isn't free anymore: there's a 30-day trial with 5,000 calls, it asks for a business email, and plans start around $229 a month after that. That's why the app uses OpenStreetMap by default. To try Yelp during a trial, add `YELP_API_KEY` in Vercel's environment variables and redeploy; the nearby search switches over and links each result to its Yelp page, as Yelp's display rules require. Yelp data is cached for at most an hour.

## Credits

- Map data © OpenStreetMap contributors, under the Open Database License. Places come from the Overpass API (overpass-api.de, with overpass.private.coffee as a backup). With `GEOAPIFY_API_KEY` set, nearby places come from Geoapify (geoapify.com), which also serves OpenStreetMap data.
- Map tiles: Geoapify's "osm-bright" style (© OpenMapTiles, © OpenStreetMap contributors), served through `/api/tiles` so the key stays on the server and Vercel's CDN caches each tile for 30 days. Without `GEOAPIFY_API_KEY`, `/api/tiles` redirects to OpenStreetMap's own tiles. CARTO's free tiles were dropped because CARTO now requires an API key.
- Map library: Leaflet (BSD-2-Clause). Font: Plus Jakarta Sans (SIL Open Font License, copied to `dist/fonts/OFL.txt`).

## Contact us and Admin > Messages

Anyone can use `/contact` to tell the team about a price change, a menu item we're missing, or anything else (signed in or not; up to 8 messages an hour per person). Place pages link to it with the place filled in. Messages are saved in the `contact_messages` table.

Admins see them under **Admin > Messages** (`/admin?view=messages`), with the number still open on the tab. For a price or a missing item, the row has a small form filled in from the message: check or fix the place, item name and price, then press **Add to menu** (or **Update price** when the place already lists that item). That writes straight to the `meals` table, so the place page shows it right away, and the message is marked done. Use **Mark done** for anything else, and **Reopen** to undo. A place that isn't listed yet has to be added to `places-data.js` first (bump `SEED_VERSION`).

When an admin sets a price this way, it beats any student price report sent before it; newer student reports still win, as usual.
