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
- The map shows the listed places plus other nearby places from OpenStreetMap. Setting `YELP_API_KEY` switches the nearby search to Yelp, which is a paid API after a 30-day trial.
- Signed-in students can report what they paid for a menu item on its place page.

See [docs/places.md](docs/places.md) for data sources, adding places, the API routes and credits.

## Community moderation

New Community posts are checked before other students see them. Claude approves posts that clearly follow the posting guidelines; anything it is unsure about waits for a moderator at `/moderation`. Claude never rejects a post: only a moderator can. Authors see their own waiting or rejected posts, with the moderator's note. Price reports are not moderated.

Set these in Vercel (Project → Settings → Environment Variables), then redeploy:

- `MODERATOR_EMAILS`: comma-separated UH emails that can approve and reject posts, e.g. `you@hawaii.edu,teammate@hawaii.edu`. Moderators see a **Review posts** link on Community.
- `ANTHROPIC_API_KEY`: turns on Claude review. Without it, every new post waits for a moderator.
- `ANTHROPIC_MODEL` (optional): defaults to `claude-haiku-5-5`.

Posts made before moderation existed stay published.

## Deploy

Import this repository in Vercel and deploy the main branch. The checked-in Vercel configuration runs the build, publishes `dist`, and enables extensionless URLs. Connect a Postgres database so `DATABASE_URL` is set. Check Find food, a place page, the map and the Community page on the deployed site.

See the [Milestone 1 checklist](docs/m1-checklist.md) for project tracking and links.
