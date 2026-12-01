import { handle, httpError, send } from './_lib/auth.js';
import { loadPlaces } from './_lib/restaurants.js';

// GET /api/restaurants           -> every place with its meals, coordinates and walk time from Campus Center
// GET /api/restaurants?slug=...  -> one place, or 404
export default handle(async (request, response) => {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    throw httpError(405, 'Use GET.');
  }
  const slug = new URL(request.url, 'http://localhost').searchParams.get('slug');
  const { source, origin, restaurants } = await loadPlaces();

  if (slug !== null) {
    const restaurant = restaurants.find(place => place.slug === slug);
    if (!restaurant) throw httpError(404, 'We couldn’t find that place. It may have been removed.');
    return send(response, 200, { source, origin, restaurant });
  }
  send(response, 200, { source, origin, restaurants });
});
