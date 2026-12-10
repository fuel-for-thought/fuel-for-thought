import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';

const tables = new Map([['place', ['saved_restaurants', 'restaurant_id']], ['meal', ['saved_meals', 'meal_id']]]);

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to save meals and places.');
  await ensureSchema();
  if (request.method === 'GET') {
    const { rows: places } = await db().query(
      `SELECT restaurants.id, restaurants.slug, restaurants.name
       FROM saved_restaurants JOIN restaurants ON restaurants.id = restaurant_id
       WHERE saved_restaurants.user_id = $1 ORDER BY saved_at DESC`, [user.id],
    );
    const { rows: meals } = await db().query(
      `SELECT meals.id, meals.name, restaurants.name AS place, restaurants.slug
       FROM saved_meals JOIN meals ON meals.id = meal_id
       JOIN restaurants ON restaurants.id = meals.restaurant_id
       WHERE saved_meals.user_id = $1 ORDER BY saved_at DESC`, [user.id],
    );
    return send(response, 200, { places, meals });
  }

  const { kind, id, saved } = (await readJson(request)) ?? {};
  if (!tables.has(kind) || !Number.isInteger(id) || id < 1 || id > 2147483647 || typeof saved !== 'boolean') {
    throw httpError(400, 'Choose a valid meal or place.');
  }
  const [table, key] = tables.get(kind);
  if (saved) {
    try {
      await db().query(`INSERT INTO ${table} (user_id, ${key}) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [user.id, id]);
    } catch (error) {
      if (error.code === '23503') throw httpError(404, 'This listing is unavailable.');
      throw error;
    }
  } else {
    await db().query(`DELETE FROM ${table} WHERE user_id = $1 AND ${key} = $2`, [user.id, id]);
  }
  return send(response, 200, { saved });
});
