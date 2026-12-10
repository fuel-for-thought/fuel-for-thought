import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db } from '../../api/_lib/db.js';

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
    `SELECT id, name, email, is_admin, created_at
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

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to open Admin.');
  const { rows: [access] } = await db().query('SELECT is_admin FROM users WHERE id = $1', [user.id]);
  if (!access?.is_admin) throw httpError(403, 'This page is available to admins only.');

  if (request.method === 'GET') {
    const params = new URL(request.url, 'http://localhost').searchParams;
    const view = params.get('view') ?? 'users';
    if (!['users', 'posts', 'comments', 'activity'].includes(view)) throw httpError(400, 'Choose an admin section.');
    const query = (params.get('q') ?? '').trim().slice(0, 100);
    const sort = params.get('sort');
    const page = Number(params.get('page') ?? '1');
    if (!Number.isInteger(page) || page < 1 || page > 5000) throw httpError(400, 'Choose a valid page.');
    const offset = (page - 1) * PAGE_SIZE;

    let account;
    let kind = view;
    if (view === 'activity') {
      const id = readId(params.get('user'));
      const { rows: [selected] } = await db().query(
        'SELECT id, name, email, is_admin, created_at FROM users WHERE id = $1', [id],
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
  const table = contentTables.get(input?.kind);
  if (input?.action !== 'delete' || !table) throw httpError(400, 'Choose a post or comment to delete.');
  const id = readId(input.id);
  const result = await db().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
  if (!result.rowCount) throw httpError(404, 'This item is unavailable.');
  return send(response, 200, { deleted: true });
});
