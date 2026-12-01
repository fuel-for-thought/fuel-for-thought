import { db, ensureSchema } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';

// POST /api/meal-prices { mealId, price } -> a signed-in student reports what they paid.
// The newest report becomes the price everyone sees. A second report from the same student
// within 10 minutes replaces their first one, so a typo doesn't count twice.
export default handle(async (request, response) => {
  const input = await readJson(request);
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in with your UH account to report a price.');

  const { mealId, price } = input ?? {};
  if (!Number.isInteger(mealId) || mealId < 1 || mealId > 2147483647) throw httpError(400, 'Choose a menu item.');
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0.5 || price > 100) {
    throw httpError(400, 'Enter the price you paid, from $0.50 to $100.');
  }
  const cents = Math.round(price * 100);

  await ensureSchema();
  let reportedAt;
  try {
    const updated = await db().query(
      `UPDATE meal_prices SET price_cents = $3, reported_at = now()
       WHERE id = (
         SELECT id FROM meal_prices
         WHERE meal_id = $1 AND user_id = $2 AND reported_at > now() - interval '10 minutes'
         ORDER BY reported_at DESC LIMIT 1
       )
       RETURNING reported_at`,
      [mealId, user.id, cents],
    );
    reportedAt = updated.rows[0]?.reported_at;
    if (!reportedAt) {
      const inserted = await db().query(
        'INSERT INTO meal_prices (meal_id, user_id, price_cents) VALUES ($1, $2, $3) RETURNING reported_at',
        [mealId, user.id, cents],
      );
      reportedAt = inserted.rows[0].reported_at;
    }
  } catch (error) {
    if (error.code === '23503') throw httpError(404, 'That menu item is no longer listed.');
    throw error;
  }

  const { rows } = await db().query('SELECT count(*)::int AS reports FROM meal_prices WHERE meal_id = $1', [mealId]);
  send(response, 201, { mealId, price: cents / 100, reportedAt, reports: rows[0].reports });
});
