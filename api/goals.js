import { db, ensureSchema } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';
import { cleanGoals } from './_lib/goals.js';

// GET  /api/goals  -> the signed-in student's saved goals (or null if none yet)
// POST /api/goals  -> validates and saves them
// Both use only the session's user id, so one account can never read or change another's goals.
export default handle(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'POST') throw httpError(405, 'Use GET or POST.');
  const body = request.method === 'POST' ? await readJson(request) : null;

  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to save your goals.');

  if (body) {
    const goals = cleanGoals(body);
    const { rows } = await db().query(
      `INSERT INTO goals (user_id, data, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (user_id) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
       RETURNING data, updated_at`,
      [user.id, goals],
    );
    return send(response, 200, { user, goals: rows[0].data, updatedAt: rows[0].updated_at });
  }

  const { rows } = await db().query('SELECT data, updated_at FROM goals WHERE user_id = $1', [user.id]);
  send(response, 200, { user, goals: rows[0]?.data ?? null, updatedAt: rows[0]?.updated_at ?? null });
});
