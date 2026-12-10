import { REPLY_WORD_LIMIT, countWords } from '../../public/comment-replies.js';
import { requireCleanLanguage } from '../../api/_lib/language.js';
import { MAX_POST_REQUEST_LENGTH } from '../../public/post-photo-rules.js';
import { readPostPhotos } from '../../api/_lib/post-photos.js';
import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';
import { prepareReview } from '../../api/_lib/reviews.js';

function postId(value) {
  const text = String(value ?? '');
  const id = Number(text);
  if (!/^\d+$/.test(text) || id < 1 || id > 2147483647) throw httpError(404, 'Post not found.');
  return id;
}

const genericMealWords = new Set(['with', 'from', 'meal', 'plate', 'bowl', 'combo', 'side']);

async function findSimilar(post) {
  const review = post.review;
  const meal = review?.meal ?? post.title;
  const words = (meal.toLowerCase().match(/[\p{L}]{4,}/gu) ?? [])
    .filter(word => !genericMealWords.has(word));
  const { rows } = await db().query(
    `WITH matches AS (
       SELECT id, title, review->>'meal' AS meal, review->>'place' AS place,
         COALESCE(regexp_replace(lower(COALESCE(review->>'meal', title)), '[^[:alnum:]]', '', 'g')
             = regexp_replace(lower($2::text), '[^[:alnum:]]', '', 'g'), false) AS same_meal,
         COALESCE(review->>'placeSlug' = $3 OR lower(review->>'place') = lower($4::text), false) AS same_place,
         regexp_split_to_array(lower(COALESCE(review->>'meal', title)), '[^[:alnum:]]+')
             && $5::text[] AS related_meal,
         COALESCE((review->'tags') ?| $6::text[], false) AS shared_tag,
         COALESCE(abs((review->>'priceCents')::integer - $7::integer) <= 300, false) AS close_price
       FROM posts WHERE id <> $1
     )
     SELECT id, title, meal, place FROM matches
     WHERE same_meal OR same_place OR (related_meal AND (close_price OR shared_tag))
        OR (close_price AND shared_tag)
     ORDER BY same_meal DESC, same_place DESC,
              (related_meal::integer * 3 + close_price::integer * 2 + shared_tag::integer) DESC, id DESC
     LIMIT 4`,
    [post.id, meal, review?.placeSlug ?? null, review?.place ?? null, words, review?.tags ?? [], review?.priceCents ?? null],
  );
  return rows;
}

export default handle(async (request, response) => {
  const params = new URL(request.url, 'http://localhost').searchParams;
  const id = postId(params.get('id'));
  const user = await currentUser(request);
  await ensureSchema();

  if (request.method === 'GET') {
    const { rows: [post] } = await db().query(
      `SELECT posts.id, posts.title, posts.body, posts.review, posts.created_at, users.name AS author_name, users.avatar AS author_avatar,
              jsonb_array_length(posts.photos) AS photo_count,
              COALESCE(posts.author_id = $2, false) AS own, helpful.helpful_count, helpful.helpful_voted
       FROM posts JOIN users ON users.id = posts.author_id
       CROSS JOIN LATERAL (
         SELECT count(*)::integer AS helpful_count,
                COALESCE(bool_or(user_id = $2), false) AS helpful_voted
         FROM post_helpful_votes WHERE post_id = posts.id
       ) AS helpful
       WHERE posts.id = $1`,
      [id, user?.id ?? null],
    );
    if (!post) throw httpError(404, 'This post is unavailable.');
    if (params.get('edit') === '1') {
      if (!post.own) throw httpError(404, 'This post is unavailable.');
      const { rows: [record] } = await db().query('SELECT photos FROM posts WHERE id = $1 AND author_id = $2', [id, user.id]);
      if (!record) throw httpError(404, 'This post is unavailable.');
      return send(response, 200, { post, photos: record.photos });
    }
    const { rows: comments } = await db().query(
      `SELECT post_comments.id, post_comments.body, post_comments.created_at, post_comments.parent_comment_id, users.name AS author_name, users.avatar AS author_avatar,
              COALESCE(post_comments.author_id = $2, false) AS own
       FROM post_comments JOIN users ON users.id = post_comments.author_id
       WHERE post_id = $1 ORDER BY post_comments.id`, [id, user?.id ?? null],
    );
    const similar = await findSimilar(post);
    return send(response, 200, { post, comments, similar, signedIn: Boolean(user) });
  }

  if (!user) throw httpError(401, 'Sign in to continue.');
  const input = await readJson(request, MAX_POST_REQUEST_LENGTH);
  if (input?.action === 'comment') {
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (!body || body.length > 2000) throw httpError(400, 'Enter a comment between 1 and 2,000 characters.');
    const parentId = input.parentCommentId ?? null;
    if (parentId !== null && (!Number.isInteger(parentId) || parentId < 1 || parentId > 2147483647)) {
      throw httpError(400, 'Choose a valid comment to reply to.');
    }
    if (parentId !== null && countWords(body) > REPLY_WORD_LIMIT) {
      throw httpError(400, `Keep replies to ${REPLY_WORD_LIMIT} words or fewer.`);
    }
    requireCleanLanguage(body, 'your comment');
    try {
      const { rows: [comment] } = await db().query(
        `INSERT INTO post_comments (post_id, author_id, body, parent_comment_id)
         SELECT $1, $2, $3, $4::integer
         WHERE $4::integer IS NULL OR EXISTS (
           SELECT 1 FROM post_comments WHERE id = $4 AND post_id = $1 AND parent_comment_id IS NULL
         )
         RETURNING id, body, created_at, parent_comment_id`,
        [id, user.id, body, parentId],
      );
      if (!comment) throw httpError(404, 'This comment is unavailable.');
      return send(response, 201, { comment: { ...comment, author_name: user.name, author_avatar: user.avatar, own: true } });
    } catch (error) {
      if (error.code === '23503') throw httpError(404, 'This post is unavailable.');
      throw error;
    }
  }

  if (input?.action === 'delete-comment') {
    const { commentId } = input;
    if (!Number.isInteger(commentId) || commentId < 1 || commentId > 2147483647) {
      throw httpError(400, 'Choose a valid comment.');
    }
    const result = await db().query(
      'DELETE FROM post_comments WHERE id = $1 AND post_id = $2 AND author_id = $3',
      [commentId, id, user.id],
    );
    if (!result.rowCount) throw httpError(404, 'This comment is unavailable.');
    return send(response, 200, { deleted: true });
  }

  if (input?.action !== 'edit') throw httpError(400, 'Choose a post action.');
  const { rows: [existing] } = await db().query(
    'SELECT title, review FROM posts WHERE id = $1 AND author_id = $2', [id, user.id],
  );
  if (!existing) throw httpError(404, 'This post is unavailable.');
  let updated;
  if (existing.review || input.review != null) {
    updated = await prepareReview(input.review);
    const originalTitle = existing.review ? existing.review.originalTitle : existing.title;
    if (originalTitle) updated.review.originalTitle = originalTitle;
  } else {
    const title = typeof input.title === 'string' ? input.title.trim() : '';
    const body = typeof input.body === 'string' ? input.body.trim() : '';
    if (!title || title.length > 120 || !body || body.length > 2000) {
      throw httpError(400, 'Enter a title up to 120 characters and a message up to 2,000 characters.');
    }
    requireCleanLanguage(title, 'the post title');
    requireCleanLanguage(body, 'the post message');
    updated = { title, body, review: null };
  }
  const photos = input.photos === undefined ? null : JSON.stringify(readPostPhotos(input.photos));
  const { rowCount } = await db().query(
    `UPDATE posts SET title = $3, body = $4, review = $5, photos = COALESCE($6::jsonb, photos)
     WHERE id = $1 AND author_id = $2`,
    [id, user.id, updated.title, updated.body, updated.review, photos],
  );
  if (!rowCount) throw httpError(404, 'This post is unavailable.');
  return send(response, 200, { id });
});
