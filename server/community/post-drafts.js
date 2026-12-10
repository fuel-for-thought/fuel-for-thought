import { MAX_POST_REQUEST_LENGTH } from '../../public/post-photo-rules.js';
import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';
import { readDraftFields, readDraftId } from '../../api/_lib/post-drafts.js';

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to access your drafts.');
  await ensureSchema();

  if (request.method === 'GET') {
    const param = new URL(request.url, 'http://localhost').searchParams.get('id');
    if (param !== null) {
      const id = readDraftId(Number(param));
      const { rows: [draft] } = await db().query(
        'SELECT id, fields, updated_at FROM post_drafts WHERE id = $1 AND author_id = $2', [id, user.id],
      );
      if (!draft) throw httpError(404, 'This draft is no longer available.');
      return send(response, 200, { draft });
    }
    const { rows } = await db().query(
      `SELECT id, fields - 'photos' AS fields, updated_at
       FROM post_drafts WHERE author_id = $1 ORDER BY updated_at DESC, id DESC`,
      [user.id],
    );
    return send(response, 200, { drafts: rows });
  }

  const input = await readJson(request, MAX_POST_REQUEST_LENGTH);
  const id = readDraftId(input?.id);
  if (input?.action === 'delete' && id != null) {
    const result = await db().query('DELETE FROM post_drafts WHERE id = $1 AND author_id = $2', [id, user.id]);
    if (!result.rowCount) throw httpError(404, 'This draft is no longer available.');
    return send(response, 200, { id });
  }

  if (input?.action !== 'save') throw httpError(400, 'Choose a draft action.');
  const fields = readDraftFields(input.fields);
  const { rows } = id == null
    ? await db().query(
      'INSERT INTO post_drafts (author_id, fields) VALUES ($1, $2) RETURNING id, fields, updated_at',
      [user.id, fields],
    )
    : await db().query(
      'UPDATE post_drafts SET fields = $3, updated_at = now() WHERE id = $1 AND author_id = $2 RETURNING id, fields, updated_at',
      [id, user.id, fields],
    );
  if (!rows[0]) throw httpError(404, 'This draft is no longer available.');
  return send(response, id == null ? 201 : 200, { draft: rows[0] });
});
