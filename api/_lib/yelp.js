// Optional: Yelp Places API (formerly Yelp Fusion). Used by /api/nearby only when YELP_API_KEY is set.
// Yelp's API is a paid product after a 30-day trial, so the app uses OpenStreetMap by default.
// Yelp's display rules apply when this is on: link each place to its Yelp page and credit Yelp.

export function yelpPlace(business) {
  const lat = business?.coordinates?.latitude;
  const lng = business?.coordinates?.longitude;
  if (!business?.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    id: `yelp-${business.id}`,
    name: business.name,
    lat,
    lng,
    category: business.categories?.[0]?.title || 'Food',
    address: business.location?.address1 || null,
    url: business.url || null,
    rating: business.rating ?? null,
    price: business.price ?? null,
  };
}

export async function yelpNearby({ lat, lng, radius }, apiKey) {
  const url = new URL('https://api.yelp.com/v3/businesses/search');
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    radius: String(Math.min(radius, 40000)),
    categories: 'restaurants,food',
    sort_by: 'distance',
    limit: '50',
  });
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Yelp returned ${response.status}`);
  const data = await response.json();
  return (data.businesses || []).map(yelpPlace).filter(Boolean);
}
