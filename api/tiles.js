// GET /api/tiles?z=16&x=64544&y=28880&r=@2x
// Map tiles for the Leaflet maps. With GEOAPIFY_API_KEY set, the tile comes from Geoapify's
// "osm-bright" style through this route, so the key never reaches the browser, and Vercel's CDN
// keeps each tile for 30 days, so most map views use no Geoapify credits at all.
// Without a key it redirects to OpenStreetMap's own tile server.

const STYLE = 'osm-bright';
const DAY = 86400;

export function readTileParams(url) {
  const [z, x, y] = ['z', 'x', 'y'].map(name => Number(url.searchParams.get(name)));
  const valid = Number.isInteger(z) && z >= 0 && z <= 20 && [x, y].every(n => Number.isInteger(n) && n >= 0 && n < 2 ** z);
  return valid ? { z, x, y, retina: url.searchParams.get('r') === '@2x' } : null;
}

export default async function tiles(request, response) {
  const tile = readTileParams(new URL(request.url, 'http://localhost'));
  if (request.method !== 'GET' || !tile) {
    response.statusCode = 400;
    return response.end('Bad tile request');
  }
  const { z, x, y, retina } = tile;
  const key = process.env.GEOAPIFY_API_KEY;
  if (!key) {
    response.statusCode = 302;
    response.setHeader('Location', `https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
    response.setHeader('Cache-Control', `public, max-age=${DAY}`);
    return response.end();
  }
  try {
    const upstream = await fetch(`https://maps.geoapify.com/v1/tile/${STYLE}/${z}/${x}/${y}${retina ? '@2x' : ''}.png?apiKey=${encodeURIComponent(key)}`,
      { signal: AbortSignal.timeout(8000) });
    if (!upstream.ok) throw new Error(`Geoapify tiles returned ${upstream.status}`);
    response.statusCode = 200;
    response.setHeader('Content-Type', upstream.headers.get('content-type') || 'image/png');
    response.setHeader('Cache-Control', `public, max-age=${7 * DAY}, s-maxage=${30 * DAY}, stale-while-revalidate=${30 * DAY}`);
    response.end(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    console.error('Tile request failed, sending OpenStreetMap instead:', error.message);
    response.statusCode = 302;
    response.setHeader('Location', `https://tile.openstreetmap.org/${z}/${x}/${y}.png`);
    response.setHeader('Cache-Control', 'no-store');
    response.end();
  }
}
