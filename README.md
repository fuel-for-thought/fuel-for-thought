![CI](https://github.com/fuel-for-thought/fuel-for-thought/actions/workflows/ci.yml/badge.svg?branch=main)
# Fuel for Thought

Fuel for Thought is an ICS 314 project for finding affordable, healthy food near the University of Hawaiʻi at Mānoa. The home page is Find food: search meals, filter by price, walk time, vegetarian or high protein, and see places to eat on a map.

## Develop

Use Node.js 24.

```sh
npm install
npm run build
npm run dev
```

Open http://localhost:3000. Rebuild after editing the page templates or anything in `public/`.

Run `vercel env pull .env.local` first to use the shared Postgres database; the dev server reads `DATABASE_URL` from that file. Without a database, Find food still shows the starting places from `api/_lib/places-data.js`, but accounts, posts, goals and price reports need the database.

## Test

```sh
npm test
```

The database tests run only when `TEST_DATABASE_URL` points at a throwaway Postgres database, because they erase it first.

## Places, prices and the map

- Restaurants and meals live in the `restaurants` and `meals` tables. The first request seeds them from `api/_lib/places-data.js`; after that, edits in the database are kept.
- Each place's location is looked up once in OpenStreetMap and saved. No API key is needed.
- The map shows the listed places plus other nearby places from OpenStreetMap. Setting `GEOAPIFY_API_KEY` runs that search through Geoapify (free up to 3,000 requests a day), falling back to the public Overpass servers if Geoapify fails. Setting `YELP_API_KEY` switches it to Yelp instead, which is a paid API after a 30-day trial.
- Signed-in students can report what they paid for a menu item on its place page.
- Every menu item shows calories and protein (official where the restaurant publishes them, otherwise a marked estimate) and, for most items, a freely licensed photo of that kind of dish. My goals' nutrition goal and daily calories filter and rank Find food.

See [docs/places.md](docs/places.md) for data sources, adding places, the API routes and credits.

## Deploy

Import this repository in Vercel and deploy the main branch. The checked-in Vercel configuration runs the build, publishes `dist`, and enables extensionless URLs. Connect Postgres through the project’s Vercel Marketplace integration or add `DATABASE_URL` under Project Settings → Environment Variables. Set it for **Preview** and **Production** as needed, then redeploy. Use a separate database for Preview when testing writes. The connection role needs permission to create and update the app’s tables. The first API calls initialize the schema.

On the deployed URL, check that `/api/restaurants` returns `"source":"database"`. Use a test account to publish and reload a review to check database writes.

Admin access is granted in the database after an intended admin account exists. From a trusted SQL console, verify the account and set its role using its numeric user ID:

```sql
SELECT id, email, is_admin FROM users WHERE email = 'admin-email@hawaii.edu';
UPDATE users SET is_admin = true WHERE id = 123;
```

Replace `123` with the verified ID. Then sign in and open `/admin`. Local accounts and roles live in the local database.

See the [Milestone 1 checklist](docs/m1-checklist.md) for project tracking and links.
