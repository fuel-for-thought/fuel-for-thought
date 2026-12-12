import { db, ensureSchema, hasDatabase } from './db.js';
import { AREA_BBOX, FALLBACK_LOCATIONS, ORIGIN, RESTAURANTS, SEED_VERSION } from './places-data.js';
import { locateQuery, matchLocation, overpass } from './osm.js';
import { hasPoint, withWalkTimes } from '../../public/geo.js';
import { fromPrice } from '../../public/prices.js';
import { nutritionFor } from './nutrition.js';
import { photoFor } from './dish-photos.js';

// How long to wait before asking OpenStreetMap again about places it couldn't find, and how often to try.
const RETRY_MINUTES = 30;
const MAX_LOOKUPS = 6;
const PLAIN_WORDS = [['All-you-care-to-eat', 'All you care to eat'], ['Grab-and-go', 'Grab and go'], ['grab-and-go', 'grab and go'],
  ['Plant-based', 'Plant based'], ['rice-only', 'rice only'], ['island-grown', 'island grown'], ['All-vegetarian', 'All vegetarian']];

const cents = dollars => (dollars === null || dollars === undefined ? null : Math.round(dollars * 100));
const dollars = value => (value === null || value === undefined ? null : value / 100);

// Finds the given places (and Campus Center) in OpenStreetMap with a single Overpass request.
async function findInOsm(places) {
  const elements = await overpass(locateQuery([...places.map(place => place.locate), ORIGIN.locate], AREA_BBOX), { timeoutMs: 8000 });
  const found = new Map();
  for (const place of places) {
    const match = matchLocation(place.locate, elements);
    if (match) found.set(place.slug, match);
  }
  const origin = matchLocation(ORIGIN.locate, elements);
  return { found, origin: origin && { name: ORIGIN.name, lat: origin.lat, lng: origin.lng } };
}

const fallbackOrigin = () => ({ name: ORIGIN.name, ...ORIGIN.fallback, approximate: true });

// Nutrition and a dish photo come from static data keyed by place and item name (nutrition.js,
// dish-photos.js), so they work with or without the database and need no migration.
const withExtras = place => ({
  ...place,
  meals: place.meals.map(meal => ({ ...meal, nutrition: nutritionFor(place.slug, meal.name), photo: photoFor(meal, place.slug) })),
});

// A place OpenStreetMap hasn't been matched to yet uses its saved location from places-data.js.
export const withFallbackLocation = place => {
  const saved = FALLBACK_LOCATIONS[place.slug];
  return place.lat == null && saved ? { ...place, lat: saved.lat, lng: saved.lng } : place;
};

function finish(restaurants, origin) {
  return withWalkTimes(restaurants.map(withFallbackLocation).map(withExtras), origin).map(place => {
    return { ...place, fromPrice: fromPrice(place.meals) };
  });
}

// ---------- Without a database (local development before `vercel env pull`) ----------

const memory = { found: new Map(), origin: null, lookups: 0, lastLookup: 0 };

async function locateInMemory() {
  const missing = RESTAURANTS.filter(place => !memory.found.has(place.slug));
  if ((!missing.length && memory.origin) || memory.lookups >= MAX_LOOKUPS) return;
  if (Date.now() - memory.lastLookup < RETRY_MINUTES * 60_000) return;
  memory.lookups += 1;
  memory.lastLookup = Date.now();
  try {
    const { found, origin } = await findInOsm(missing);
    for (const [slug, at] of found) memory.found.set(slug, at);
    memory.origin ??= origin;
  } catch (error) {
    console.error('OpenStreetMap lookup failed. Places stay off the map until the next try.', error.message);
  }
}

function sampleRestaurants() {
  return RESTAURANTS.map(({ meals, ...place }) => {
    const at = memory.found.get(place.slug);
    return {
      slug: place.slug,
      name: place.name,
      locationName: place.locationName ?? null,
      address: place.address ?? null,
      area: place.area,
      category: place.category,
      tags: place.tags ?? [],
      hours: place.hours ?? null,
      description: place.description ?? null,
      mealPlan: Boolean(place.mealPlan),
      source: place.source ?? null,
      lat: at?.lat ?? null,
      lng: at?.lng ?? null,
      meals: meals.map(meal => ({
        id: null,
        name: meal.name,
        price: meal.price,
        priceNote: meal.priceNote,
        tags: meal.tags,
        image: meal.image,
        priceSource: meal.priceSource ?? null,
        priceSourceUrl: meal.priceSourceUrl ?? null,
        priceChecked: meal.priceChecked ?? null,
        reportedAt: null,
        reports: 0,
      })),
    };
  });
}

// ---------- With Postgres ----------

let seeded;

// Adds the places from places-data.js once per SEED_VERSION. On a version bump, existing rows only
// get blanks filled in (a missing description, hours, source or sourced price); nothing the team
// or students entered is overwritten.
async function seed() {
  const { rows } = await db().query(`SELECT value FROM app_meta WHERE key = 'seed_version'`);
  if (Number(rows[0]?.value) >= SEED_VERSION) return;
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    // Fix text that was saved by earlier versions before adding anything new, so renamed meals
    // match their rows. v2: no en or em dashes. v3: no hyphens between words (brand names stay).
    const dashes = column => `${column} = replace(replace(${column}, '–', '-'), '—', '-')`;
    await client.query(`UPDATE restaurants SET ${['name', 'location_name', 'address', 'category', 'hours', 'description'].map(dashes).join(', ')}`);
    await client.query(`UPDATE meals SET ${['name', 'price_note', 'price_source'].map(dashes).join(', ')}`);
    const phrases = column => PLAIN_WORDS.reduce((sql, [from, to]) => `replace(${sql}, '${from}', '${to}')`, column);
    await client.query(`UPDATE restaurants SET
      hours = regexp_replace(hours, '([[:alnum:]])-([[:alnum:]])', '\\1 to \\2', 'g'),
      description = regexp_replace(${phrases('description')}, '(Mon|Tue|Wed|Thu|Fri|Sat|Sun)-(Mon|Tue|Wed|Thu|Fri|Sat|Sun)', '\\1 to \\2', 'g')`);
    await client.query(`UPDATE meals SET name = ${phrases('name')}`);
    for (const place of RESTAURANTS) {
      await client.query(
        `INSERT INTO restaurants (slug, name, location_name, address, area, category, tags, hours, description, meal_plan, source_url, locate)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (slug) DO UPDATE SET
           hours = COALESCE(restaurants.hours, EXCLUDED.hours),
           description = COALESCE(restaurants.description, EXCLUDED.description),
           source_url = COALESCE(restaurants.source_url, EXCLUDED.source_url)`,
        [place.slug, place.name, place.locationName ?? null, place.address ?? null, place.area, place.category, place.tags ?? [],
          place.hours ?? null, place.description ?? null, Boolean(place.mealPlan), place.source ?? null, JSON.stringify(place.locate)],
      );
      for (const [index, meal] of place.meals.entries()) {
        await client.query(
          `INSERT INTO meals (restaurant_id, name, price_cents, price_note, tags, image, price_source, price_source_url, price_checked, sort)
           SELECT id, $2, $3, $4, $5, $6, $7, $8, $9, $10 FROM restaurants WHERE slug = $1
           ON CONFLICT (restaurant_id, name) DO UPDATE SET
             price_cents = EXCLUDED.price_cents, price_source = EXCLUDED.price_source,
             price_source_url = EXCLUDED.price_source_url, price_checked = EXCLUDED.price_checked
           WHERE meals.price_cents IS NULL AND meals.price_note IS NULL AND EXCLUDED.price_cents IS NOT NULL`,
          [place.slug, meal.name, cents(meal.price), meal.priceNote ?? null, meal.tags, meal.image, meal.priceSource ?? null, meal.priceSourceUrl ?? null, meal.priceChecked ?? null, index],
        );
      }
    }
    await client.query(
      `INSERT INTO app_meta (key, value) VALUES ('seed_version', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(SEED_VERSION)],
    );
    // New places should be looked up right away.
    await client.query(`DELETE FROM app_meta WHERE key = 'osm_lookup'`);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// Looks up coordinates for places that don't have them yet and saves them.
// The app_meta row makes sure only one request at a time asks, at most every RETRY_MINUTES.
async function locateMissing() {
  const { rows: missing } = await db().query('SELECT slug, locate FROM restaurants WHERE lat IS NULL AND locate IS NOT NULL');
  const { rows: originRows } = await db().query(`SELECT 1 FROM app_meta WHERE key = 'origin'`);
  if (!missing.length && originRows.length) return;

  const { rows: claimed } = await db().query(
    `INSERT INTO app_meta (key, value, updated_at) VALUES ('osm_lookup', '{"attempts": 1}', now())
     ON CONFLICT (key) DO UPDATE
       SET value = jsonb_build_object('attempts', COALESCE((app_meta.value->>'attempts')::int, 0) + 1), updated_at = now()
       WHERE app_meta.updated_at < now() - make_interval(mins => $1)
         AND COALESCE((app_meta.value->>'attempts')::int, 0) < $2
     RETURNING key`,
    [RETRY_MINUTES, MAX_LOOKUPS],
  );
  if (!claimed.length) return;

  try {
    const { found, origin } = await findInOsm(missing);
    for (const [slug, at] of found) {
      await db().query('UPDATE restaurants SET lat = $2, lng = $3, osm_ref = $4 WHERE slug = $1 AND lat IS NULL', [slug, at.lat, at.lng, at.osm]);
    }
    if (origin) {
      await db().query(
        `INSERT INTO app_meta (key, value) VALUES ('origin', $1)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
        [JSON.stringify(origin)],
      );
    }
  } catch (error) {
    console.error('OpenStreetMap lookup failed. Places stay off the map until the next try.', error.message);
  }
}

async function databaseRestaurants() {
  const { rows: places } = await db().query(
    `SELECT id, slug, name, location_name, address, area, category, tags, hours, description, meal_plan, source_url, lat, lng
     FROM restaurants ORDER BY name, id`,
  );
  const { rows: meals } = await db().query(
    `SELECT meals.id, meals.restaurant_id, meals.name, meals.price_cents, meals.price_note, meals.tags, meals.image,
            meals.price_source, meals.price_source_url, to_char(meals.price_checked, 'YYYY-MM-DD') AS price_checked,
            latest.price_cents AS reported_cents, latest.reported_at, COALESCE(counts.reports, 0) AS reports
     FROM meals
     LEFT JOIN LATERAL (
       SELECT price_cents, reported_at FROM meal_prices
       WHERE meal_id = meals.id AND (meals.price_updated_at IS NULL OR reported_at > meals.price_updated_at)
       ORDER BY reported_at DESC, id DESC LIMIT 1
     ) latest ON true
     LEFT JOIN LATERAL (
       SELECT count(*)::int AS reports FROM meal_prices
       WHERE meal_id = meals.id AND (meals.price_updated_at IS NULL OR reported_at > meals.price_updated_at)
     ) counts ON true
     ORDER BY meals.sort, meals.id`,
  );
  const { rows: originRows } = await db().query(`SELECT value FROM app_meta WHERE key = 'origin'`);

  const byPlace = new Map(places.map(place => [place.id, []]));
  for (const meal of meals) {
    byPlace.get(meal.restaurant_id)?.push({
      id: meal.id,
      name: meal.name,
      // The latest student report wins over the menu price, unless an admin set the price after it.
      price: dollars(meal.reported_cents ?? meal.price_cents),
      priceNote: meal.price_note,
      tags: meal.tags,
      image: meal.image,
      priceSource: meal.reported_cents ? null : meal.price_source,
      priceSourceUrl: meal.reported_cents ? null : meal.price_source_url,
      priceChecked: meal.reported_cents ? null : meal.price_checked,
      reportedAt: meal.reported_at,
      reports: meal.reports,
    });
  }

  const restaurants = places.map(place => ({
    id: place.id,
    slug: place.slug,
    name: place.name,
    locationName: place.location_name,
    address: place.address,
    area: place.area,
    category: place.category,
    tags: place.tags,
    hours: place.hours,
    description: place.description,
    mealPlan: place.meal_plan,
    source: place.source_url,
    lat: place.lat,
    lng: place.lng,
    meals: byPlace.get(place.id),
  }));
  return { restaurants, origin: originRows[0]?.value };
}

// Returns every place with its meals, coordinates and walk time from Campus Center.
export async function loadPlaces() {
  if (!hasDatabase()) {
    await locateInMemory();
    const origin = memory.origin ?? fallbackOrigin();
    return { source: 'sample', origin, restaurants: finish(sampleRestaurants(), origin) };
  }
  await ensureSchema();
  seeded ??= seed().catch(error => {
    seeded = undefined;
    throw error;
  });
  await seeded;
  await locateMissing();
  const { restaurants, origin: found } = await databaseRestaurants();
  const origin = hasPoint(found) ? found : fallbackOrigin();
  return { source: 'database', origin, restaurants: finish(restaurants, origin) };
}
