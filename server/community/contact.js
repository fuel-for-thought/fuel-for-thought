import { createHash } from 'node:crypto';
import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db, ensureSchema, hasDatabase } from '../../api/_lib/db.js';
import { requireCleanLanguage } from '../../api/_lib/language.js';

// POST /api/contact: anyone can tell the team about a price, a new menu item or anything else.
// Messages land in the admin page's Messages tab, where an admin can add them to the menus.
export const CONTACT_KINDS = ['price', 'new-item', 'other'];
const PER_HOUR = 8;

const text = (value, max) => String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, max + 1);

function readPrice(value, required) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, 'Enter the price, from $0.50 to $100.');
    return null;
  }
  const price = typeof value === 'string' ? Number(value.replace(/^\$/, '')) : value;
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0.5 || price > 100) {
    throw httpError(400, 'Enter the price, from $0.50 to $100.');
  }
  return Math.round(price * 100);
}

// Who sent it, for the hourly limit: the account if signed in, otherwise a hash of the address.
function senderHash(request, user) {
  if (user) return 'user:' + user.id;
  const address = String(request.headers['x-forwarded-for'] || request.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  return 'ip:' + createHash('sha256').update('fft-contact:' + address).digest('hex').slice(0, 32);
}

export default handle(async (request, response) => {
  const input = (await readJson(request)) ?? {};
  if (!hasDatabase()) throw httpError(503, 'Messages can’t be sent right now. Please try again later.');
  // Bots fill in the hidden "website" field; people never see it.
  if (text(input.website, 200)) return send(response, 201, { sent: true });

  const kind = input.kind;
  if (!CONTACT_KINDS.includes(kind)) throw httpError(400, 'Choose what you’re telling us about.');
  const itemName = text(input.itemName, 120);
  const placeName = text(input.placeName, 120);
  const message = String(input.message ?? '').trim().slice(0, 2001);
  const email = text(input.email, 200).toLowerCase();

  if (itemName.length > 120) throw httpError(400, 'Keep the item name to 120 characters or fewer.');
  if (placeName.length > 120) throw httpError(400, 'Keep the place name to 120 characters or fewer.');
  if (message.length > 2000) throw httpError(400, 'Keep your message to 2,000 characters or fewer.');
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) throw httpError(400, 'Enter a valid email address, or leave it blank.');
  if (kind !== 'other' && !itemName) throw httpError(400, 'Enter the menu item’s name.');
  if (kind === 'other' && !message) throw httpError(400, 'Write your message.');
  const priceCents = readPrice(input.price, kind === 'price');
  for (const [value, field] of [[itemName, 'the item name'], [placeName, 'the place name'], [message, 'your message']]) {
    if (value) requireCleanLanguage(value, field);
  }

  await ensureSchema();
  let restaurantId = null;
  if (input.placeSlug) {
    const { rows: [place] } = await db().query('SELECT id FROM restaurants WHERE slug = $1', [String(input.placeSlug).slice(0, 120)]);
    if (!place) throw httpError(400, 'That place isn’t listed. Choose “A place that isn’t listed” and type its name.');
    restaurantId = place.id;
  }
  if (kind !== 'other' && !restaurantId && !placeName) throw httpError(400, 'Choose the place, or type its name if it isn’t listed.');

  const user = await currentUser(request);
  const sender = senderHash(request, user);
  const { rows: [recent] } = await db().query(
    `SELECT count(*)::int AS sent FROM contact_messages WHERE sender_hash = $1 AND created_at > now() - interval '1 hour'`, [sender],
  );
  if (recent.sent >= PER_HOUR) throw httpError(429, 'Thanks for all the reports! Please wait an hour before sending more.');

  const { rows: [saved] } = await db().query(
    `INSERT INTO contact_messages (kind, restaurant_id, place_name, item_name, price_cents, message, email, user_id, sender_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [kind, restaurantId, restaurantId ? null : placeName || null, itemName || null, priceCents, message, email || null, user?.id ?? null, sender],
  );
  send(response, 201, { sent: true, id: saved.id });
});
