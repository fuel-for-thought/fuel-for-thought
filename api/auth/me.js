import { db } from '../_lib/db.js';
import { currentUser, handle, send } from '../_lib/auth.js';
import { isModerator } from '../_lib/moderation.js';

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) return send(response, 200, { user: null });

  const { rows } = await db().query('SELECT avatar FROM users WHERE id = $1', [user.id]);
  send(response, 200, { user: rows[0] ? { ...user, avatar: rows[0].avatar, moderator: isModerator(user) } : null });
});
