import { handle, httpError, send } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';

export default handle(async (request, response) => {
  if (request.method !== 'GET') throw httpError(405, 'Use GET.');
  await ensureSchema();
  const { rows: places } = await db().query(`
    WITH ratings AS (
      SELECT id, author_id, created_at,
             review->>'place' AS name, review->>'placeSlug' AS slug,
             COALESCE('listed:' || (review->>'placeSlug'), 'manual:' || lower(review->>'place')) AS place_key,
             (review->>'rating')::integer AS rating
      FROM posts
      WHERE review IS NOT NULL
    ), latest AS (
      SELECT DISTINCT ON (place_key, author_id) id, name, slug, place_key, rating
      FROM ratings
      ORDER BY place_key, author_id, created_at DESC, id DESC
    )
    SELECT (array_agg(name ORDER BY id DESC))[1] AS name, max(slug) AS slug,
           max(id) AS post_id, avg(rating)::float AS rating, count(*)::integer AS reviewers
    FROM latest
    GROUP BY place_key
    HAVING count(*) >= 2
    ORDER BY rating DESC, reviewers DESC, name, place_key
    LIMIT 5
  `);
  const exclude = Number(new URL(request.url, 'http://localhost').searchParams.get('exclude'));
  const currentPost = Number.isInteger(exclude) && exclude > 0 && exclude <= 2147483647 ? exclude : null;
  const { rows: posts } = await db().query(`
    WITH engaged AS (
      SELECT post_id, author_id AS user_id FROM post_comments
      UNION
      SELECT post_id, user_id FROM saved_posts
    )
    SELECT posts.id, posts.title, posts.review->>'meal' AS meal, posts.review->>'place' AS place,
           count(*)::integer AS students
    FROM posts
    JOIN engaged ON engaged.post_id = posts.id AND engaged.user_id <> posts.author_id
    WHERE $1::integer IS NULL OR posts.id <> $1
    GROUP BY posts.id
    ORDER BY students DESC, posts.created_at DESC, posts.id DESC
    LIMIT 5
  `, [currentPost]);
  send(response, 200, { places, posts });
});
