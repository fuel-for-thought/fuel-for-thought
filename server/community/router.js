import { send } from '../../api/_lib/auth.js';
import admin from './admin.js';
import contact from './contact.js';
import popularPlaces from './popular-places.js';
import postDrafts from './post-drafts.js';
import postHelpful from './post-helpful.js';
import postPhoto from './post-photo.js';
import post from './post.js';
import posts from './posts.js';
import report from './report.js';
import savedFood from './saved-food.js';

// One Vercel function serves the Community endpoints. Local dev keeps the same public URLs.
const routes = new Map([
  ['/api/admin', admin],
  ['/api/contact', contact],
  ['/api/popular-places', popularPlaces],
  ['/api/post-drafts', postDrafts],
  ['/api/post-helpful', postHelpful],
  ['/api/post-photo', postPhoto],
  ['/api/post', post],
  ['/api/posts', posts],
  ['/api/report', report],
  ['/api/saved-food', savedFood],
]);

export const isCommunityRoute = pathname => routes.has(pathname);

export function dispatchCommunity(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const rewritten = url.searchParams.get('__fft_route');
  const path = url.pathname === '/api/posts' && rewritten ? '/api/' + rewritten : url.pathname;
  const handler = routes.get(path);
  if (!handler) return send(response, 404, { error: 'API route not found.' });
  return handler(request, response);
}
