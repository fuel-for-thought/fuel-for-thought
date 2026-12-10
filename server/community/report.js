import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db } from '../../api/_lib/db.js';
import { REPORT_REASONS } from '../../public/report-reasons.js';

export default handle(async (request, response) => {
  if (request.method !== 'POST') throw httpError(405, 'Use POST.');
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to report content.');

  const { kind, id, reason, details = '' } = (await readJson(request)) ?? {};
  if (!['post', 'comment'].includes(kind) || !Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw httpError(400, 'Choose a valid post or comment.');
  }
  if (!REPORT_REASONS.has(reason)) throw httpError(400, 'Choose a reason for reporting.');
  if (typeof details !== 'string' || details.length > 500 || details.includes('\0')) {
    throw httpError(400, 'Keep report details to 500 characters or fewer.');
  }

  const target = kind === 'comment'
    ? 'SELECT post_id, id AS comment_id FROM post_comments WHERE id = $1'
    : 'SELECT id AS post_id, NULL::integer AS comment_id FROM posts WHERE id = $1';
  try {
    const { rows: [result] } = await db().query(
      `WITH target AS (${target}), submitted AS (
         INSERT INTO content_reports (post_id, comment_id, reporter_id, reason, details)
         SELECT post_id, comment_id, $2, $3, $4 FROM target
         ON CONFLICT DO NOTHING RETURNING id
       )
       SELECT EXISTS (SELECT 1 FROM target) AS found, EXISTS (SELECT 1 FROM submitted) AS submitted`,
      [id, user.id, reason, details.trim()],
    );
    if (!result.found) throw httpError(404, 'This content is no longer available.');
    return send(response, result.submitted ? 201 : 200, { alreadyReported: !result.submitted });
  } catch (error) {
    if (error.code === '23503') throw httpError(404, 'This content is no longer available.');
    throw error;
  }
});
