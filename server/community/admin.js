import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db } from '../../api/_lib/db.js';
import { requireCleanLanguage } from '../../api/_lib/language.js';

const PAGE_SIZE = 20;
const contentTables = new Map([['post', 'posts'], ['comment', 'post_comments']]);

function readId(value) {
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) throw httpError(400, 'Choose a valid record.');
  return id;
}

async function searchUsers(query, sort, offset) {
  const order = sort === 'name' ? 'lower(name), id' : sort === 'oldest' ? 'created_at, id' : 'created_at DESC, id DESC';
  const { rows } = await db().query(
    `SELECT id, name, email, is_admin, banned_at, created_at
     FROM users
     WHERE strpos(lower(name || ' ' || email), lower($1)) > 0
     ORDER BY ${order}
     LIMIT $2 OFFSET $3`, [query, PAGE_SIZE + 1, offset],
  );
  return rows;
}

async function searchActivity(query, kind, sort, owner, offset) {
  const direction = sort === 'oldest' ? 'ASC' : 'DESC';
  const { rows } = await db().query(
    `WITH activity AS (
       SELECT 'post' AS kind, id, id AS post_id, title, body, author_id, created_at, review->>'place' AS place,
              jsonb_array_length(photos) AS photo_count
       FROM posts WHERE $2 <> 'comments' AND ($3::integer IS NULL OR author_id = $3)
       UNION ALL
       SELECT 'comment', post_comments.id, post_comments.post_id, posts.title, post_comments.body,
              post_comments.author_id, post_comments.created_at, posts.review->>'place',
              jsonb_array_length(posts.photos)
       FROM post_comments JOIN posts ON posts.id = post_comments.post_id
       WHERE $2 <> 'posts' AND ($3::integer IS NULL OR post_comments.author_id = $3)
     )
     SELECT activity.*, users.name AS author
     FROM activity JOIN users ON users.id = activity.author_id
     WHERE strpos(lower(concat_ws(' ', title, body, place, users.name)), lower($1)) > 0
     ORDER BY activity.created_at ${direction}, activity.id ${direction}, activity.kind
     LIMIT $4 OFFSET $5`, [query, kind, owner, PAGE_SIZE + 1, offset],
  );
  return rows;
}

// Contact us messages, newest first, with the place and the menu item they match (if listed).
async function searchMessages(query, status, sort, offset) {
  const direction = sort === 'oldest' ? 'ASC' : 'DESC';
  const { rows } = await db().query(
    `SELECT contact_messages.id, kind, status, outcome, contact_messages.created_at, handled_at,
            contact_messages.place_name, item_name, contact_messages.price_cents, message, contact_messages.email,
            restaurants.slug AS place_slug, restaurants.name AS place,
            users.id AS sender_id, users.name AS sender, users.email AS sender_email,
            listed.price_cents AS listed_cents
     FROM contact_messages
     LEFT JOIN restaurants ON restaurants.id = contact_messages.restaurant_id
     LEFT JOIN users ON users.id = contact_messages.user_id
     LEFT JOIN LATERAL (
       SELECT meals.price_cents FROM meals
       WHERE meals.restaurant_id = restaurants.id AND lower(meals.name) = lower(contact_messages.item_name) LIMIT 1
     ) listed ON true
     WHERE ($2 = 'all' OR status = $2)
       AND strpos(lower(concat_ws(' ', restaurants.name, contact_messages.place_name, item_name, message, contact_messages.email, users.name)), lower($1)) > 0
     ORDER BY contact_messages.created_at ${direction}, contact_messages.id ${direction}
     LIMIT $3 OFFSET $4`, [query, status, PAGE_SIZE + 1, offset],
  );
  return rows;
}

// Adds a reported item to a place's menu, or updates its price if the place already lists it.
async function applyMessage(input, adminId) {
  const id = readId(input.id);
  const { rows: [message] } = await db().query('SELECT id, kind FROM contact_messages WHERE id = $1', [id]);
  if (!message) throw httpError(404, 'This message is unavailable.');
  if (message.kind === 'other') throw httpError(400, 'Only price updates and new menu items can be added to a menu.');

  const itemName = String(input.itemName ?? '').trim().replace(/\s+/g, ' ');
  if (!itemName || itemName.length > 120) throw httpError(400, 'Enter the item name (120 characters or fewer).');
  requireCleanLanguage(itemName, 'the item name');
  let cents = null;
  if (input.price !== null && input.price !== undefined && input.price !== '') {
    const price = Number(input.price);
    if (!Number.isFinite(price) || price < 0.5 || price > 100) throw httpError(400, 'Enter a price from $0.50 to $100.');
    cents = Math.round(price * 100);
  }
  const { rows: [place] } = await db().query('SELECT id, name FROM restaurants WHERE slug = $1', [String(input.placeSlug ?? '')]);
  if (!place) throw httpError(400, 'Choose a listed place. To add a new place, add it to places-data.js.');

  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const { rows: [existing] } = await client.query(
      'SELECT id, name FROM meals WHERE restaurant_id = $1 AND lower(name) = lower($2) FOR UPDATE', [place.id, itemName],
    );
    let outcome;
    if (existing) {
      if (cents === null) throw httpError(400, `${place.name} already lists ${existing.name}. Enter a price to update it.`);
      await client.query(
        `UPDATE meals SET price_cents = $2, price_note = NULL, price_source = 'Reported through Contact us', price_source_url = NULL,
           price_checked = (now() AT TIME ZONE 'Pacific/Honolulu')::date, price_updated_at = now()
         WHERE id = $1`, [existing.id, cents],
      );
      outcome = `Updated ${existing.name} at ${place.name} to $${(cents / 100).toFixed(2)}`;
    } else {
      await client.query(
        `INSERT INTO meals (restaurant_id, name, price_cents, price_source, price_checked, price_updated_at, sort)
         SELECT $1, $2, $3::integer, CASE WHEN $3::integer IS NULL THEN NULL ELSE 'Reported through Contact us' END,
                CASE WHEN $3::integer IS NULL THEN NULL ELSE (now() AT TIME ZONE 'Pacific/Honolulu')::date END,
                CASE WHEN $3::integer IS NULL THEN NULL ELSE now() END,
                COALESCE(max(sort), 0) + 1
         FROM meals WHERE restaurant_id = $1`, [place.id, itemName, cents],
      );
      outcome = `Added ${itemName} to ${place.name}` + (cents === null ? '' : ` at $${(cents / 100).toFixed(2)}`);
    }
    await client.query(
      `UPDATE contact_messages SET status = 'done', outcome = $2, handled_by = $3, handled_at = now() WHERE id = $1`, [id, outcome, adminId],
    );
    await client.query('COMMIT');
    return outcome;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function searchReports(query, status, sort, offset) {
  const direction = sort === 'newest' ? 'DESC' : 'ASC';
  const { rows } = await db().query(
    `SELECT report.id, report.post_id, report.comment_id, report.reason, report.details,
            report.created_at, report.dismissed_at, posts.title,
            COALESCE(post_comments.body, posts.body) AS body, reporter.name AS reporter
     FROM content_reports AS report
     JOIN posts ON posts.id = report.post_id
     LEFT JOIN post_comments ON post_comments.id = report.comment_id
     JOIN users AS reporter ON reporter.id = report.reporter_id
     WHERE ($2 = 'all' OR ($2 = 'open' AND report.dismissed_at IS NULL)
            OR ($2 = 'done' AND report.dismissed_at IS NOT NULL))
       AND strpos(lower(concat_ws(' ', posts.title, COALESCE(post_comments.body, posts.body),
                                  report.details, report.reason, reporter.name)), lower($1)) > 0
     ORDER BY report.created_at ${direction}, report.id ${direction}
     LIMIT $3 OFFSET $4`, [query, status, PAGE_SIZE + 1, offset],
  );
  return rows;
}

async function moderateUser(action, id) {
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const { rows: [account] } = await client.query('SELECT is_admin FROM users WHERE id = $1 FOR UPDATE', [id]);
    if (!account) throw httpError(404, 'This user is unavailable.');
    if (account.is_admin) throw httpError(403, 'Admin accounts are protected from this action.');

    if (action === 'delete-user') {
      await client.query('DELETE FROM posts WHERE author_id = $1', [id]);
      await client.query('DELETE FROM users WHERE id = $1', [id]);
    } else {
      const banned = action === 'ban-user';
      await client.query(
        'UPDATE users SET banned_at = CASE WHEN $2 THEN COALESCE(banned_at, now()) END WHERE id = $1',
        [id, banned],
      );
      if (banned) await client.query('DELETE FROM sessions WHERE user_id = $1', [id]);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to open Admin.');
  const { rows: [access] } = await db().query('SELECT is_admin FROM users WHERE id = $1', [user.id]);
  if (!access?.is_admin) throw httpError(403, 'This page is available to admins only.');

  if (request.method === 'GET') {
    const params = new URL(request.url, 'http://localhost').searchParams;
    const view = params.get('view') ?? 'users';
    if (!['users', 'posts', 'comments', 'activity', 'messages', 'reports'].includes(view)) throw httpError(400, 'Choose an admin section.');
    const query = (params.get('q') ?? '').trim().slice(0, 100);
    const sort = params.get('sort');
    const page = Number(params.get('page') ?? '1');
    if (!Number.isInteger(page) || page < 1 || page > 5000) throw httpError(400, 'Choose a valid page.');
    const offset = (page - 1) * PAGE_SIZE;

    if (view === 'reports') {
      const status = params.get('status') ?? 'open';
      if (!['open', 'done', 'all'].includes(status)) throw httpError(400, 'Choose open, dismissed or all reports.');
      const items = await searchReports(query, status, sort, offset);
      return send(response, 200, { items: items.slice(0, PAGE_SIZE), hasNext: items.length > PAGE_SIZE && page < 5000 });
    }

    if (view === 'messages') {
      const status = params.get('status') ?? 'open';
      if (!['open', 'done', 'all'].includes(status)) throw httpError(400, 'Choose open, done or all messages.');
      const rows = await searchMessages(query, status, sort, offset);
      const { rows: places } = await db().query('SELECT slug, name FROM restaurants ORDER BY name');
      const { rows: [counts] } = await db().query(`SELECT count(*) FILTER (WHERE status = 'open')::int AS open FROM contact_messages`);
      return send(response, 200, { items: rows.slice(0, PAGE_SIZE), hasNext: rows.length > PAGE_SIZE && page < 5000, places, open: counts.open });
    }

    let account;
    let kind = view;
    if (view === 'activity') {
      const id = readId(params.get('user'));
      const { rows: [selected] } = await db().query(
        'SELECT id, name, email, is_admin, banned_at, created_at FROM users WHERE id = $1', [id],
      );
      if (!selected) throw httpError(404, 'This user is unavailable.');
      account = selected;
      kind = params.get('kind') ?? 'all';
      if (!['all', 'posts', 'comments'].includes(kind)) throw httpError(400, 'Choose an activity type.');
    }

    const results = view === 'users'
      ? await searchUsers(query, sort, offset)
      : await searchActivity(query, kind, sort, account?.id ?? null, offset);
    return send(response, 200, { account, items: results.slice(0, PAGE_SIZE), hasNext: results.length > PAGE_SIZE && page < 5000 });
  }

  const input = await readJson(request);
  if (['delete-user', 'ban-user', 'unban-user'].includes(input?.action)) {
    await moderateUser(input.action, readId(input.id));
    return send(response, 200, { success: true });
  }
  if (input?.action === 'dismiss-report') {
    const id = readId(input.id);
    const result = await db().query(
      'UPDATE content_reports SET dismissed_at = COALESCE(dismissed_at, now()) WHERE id = $1', [id],
    );
    if (!result.rowCount) throw httpError(404, 'This report is unavailable.');
    return send(response, 200, { dismissed: true });
  }
  if (input?.action === 'apply') return send(response, 200, { outcome: await applyMessage(input, user.id) });
  if (input?.action === 'close' || input?.action === 'reopen') {
    const id = readId(input.id);
    const done = input.action === 'close';
    const result = await db().query(
      `UPDATE contact_messages SET status = $2, outcome = $3, handled_by = $4, handled_at = CASE WHEN $5 THEN now() END WHERE id = $1`,
      [id, done ? 'done' : 'open', done ? 'Marked done' : null, done ? user.id : null, done],
    );
    if (!result.rowCount) throw httpError(404, 'This message is unavailable.');
    return send(response, 200, { status: done ? 'done' : 'open' });
  }
  const table = contentTables.get(input?.kind);
  if (input?.action !== 'delete' || !table) throw httpError(400, 'Choose a post or comment to delete.');
  const id = readId(input.id);
  const result = await db().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
  if (!result.rowCount) throw httpError(404, 'This item is unavailable.');
  return send(response, 200, { deleted: true });
});
