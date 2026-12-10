import pg from 'pg';

let pool;
let schemaReady;

export const hasDatabase = () => Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);

export function db() {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set. Connect a Postgres database in Vercel or add it to .env.local.');
  pool ??= new pg.Pool({ connectionString, max: 1 });
  return pool;
}

// Creates the tables on first use, so a new database needs no separate setup step.
export function ensureSchema() {
  schemaReady ??= db().query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT false;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ;
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL
    );
    CREATE TABLE IF NOT EXISTS goals (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS posts (
      id SERIAL PRIMARY KEY,
      author_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS review JSONB;
    ALTER TABLE posts ADD COLUMN IF NOT EXISTS photos JSONB NOT NULL DEFAULT '[]'::jsonb;
    CREATE TABLE IF NOT EXISTS post_helpful_votes (
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS post_comments (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    ALTER TABLE post_comments ADD COLUMN IF NOT EXISTS parent_comment_id INTEGER REFERENCES post_comments(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS post_comments_parent_idx ON post_comments (parent_comment_id);
    CREATE INDEX IF NOT EXISTS post_comments_post_idx ON post_comments (post_id, id);
    CREATE INDEX IF NOT EXISTS post_comments_author_idx ON post_comments (author_id, created_at DESC, id DESC);
    CREATE TABLE IF NOT EXISTS content_reports (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      comment_id INTEGER REFERENCES post_comments(id) ON DELETE CASCADE,
      reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      dismissed_at TIMESTAMPTZ
    );
    CREATE UNIQUE INDEX IF NOT EXISTS content_reports_post_reporter_idx
      ON content_reports (post_id, reporter_id) WHERE comment_id IS NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS content_reports_comment_reporter_idx
      ON content_reports (comment_id, reporter_id) WHERE comment_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS post_drafts (
      id SERIAL PRIMARY KEY,
      author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      fields JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS post_drafts_author_updated_idx ON post_drafts (author_id, updated_at DESC);
    CREATE TABLE IF NOT EXISTS saved_posts (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, post_id)
    );
    CREATE INDEX IF NOT EXISTS saved_posts_post_id_idx ON saved_posts(post_id);
    CREATE TABLE IF NOT EXISTS restaurants (
      id SERIAL PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      location_name TEXT,
      address TEXT,
      area TEXT NOT NULL,
      category TEXT NOT NULL,
      tags TEXT[] NOT NULL DEFAULT '{}',
      hours TEXT,
      description TEXT,
      meal_plan BOOLEAN NOT NULL DEFAULT false,
      source_url TEXT,
      locate JSONB,
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      osm_ref TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS meals (
      id SERIAL PRIMARY KEY,
      restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      price_cents INTEGER CHECK (price_cents > 0),
      price_note TEXT,
      tags TEXT[] NOT NULL DEFAULT '{}',
      image TEXT,
      price_source TEXT,
      price_source_url TEXT,
      price_checked DATE,
      sort INTEGER NOT NULL DEFAULT 0,
      UNIQUE (restaurant_id, name)
    );
    CREATE TABLE IF NOT EXISTS saved_restaurants (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      restaurant_id INTEGER NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, restaurant_id)
    );
    CREATE TABLE IF NOT EXISTS saved_meals (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
      saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, meal_id)
    );
    CREATE TABLE IF NOT EXISTS meal_prices (
      id SERIAL PRIMARY KEY,
      meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      price_cents INTEGER NOT NULL CHECK (price_cents > 0),
      reported_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS meal_prices_meal_id_idx ON meal_prices(meal_id, reported_at DESC);
    -- When an admin last set a menu price. Student reports from before then no longer override it.
    ALTER TABLE meals ADD COLUMN IF NOT EXISTS price_updated_at TIMESTAMPTZ;
    -- Contact us messages: price updates, new menu items and other reports for the team.
    CREATE TABLE IF NOT EXISTS contact_messages (
      id SERIAL PRIMARY KEY,
      kind TEXT NOT NULL CHECK (kind IN ('price', 'new-item', 'other')),
      restaurant_id INTEGER REFERENCES restaurants(id) ON DELETE SET NULL,
      place_name TEXT,
      item_name TEXT,
      price_cents INTEGER CHECK (price_cents > 0),
      message TEXT NOT NULL DEFAULT '',
      email TEXT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      sender_hash TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
      outcome TEXT,
      handled_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      handled_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS contact_messages_status_idx ON contact_messages (status, created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS contact_messages_sender_idx ON contact_messages (sender_hash, created_at DESC);
    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL DEFAULT '{}',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `).catch(error => {
    schemaReady = undefined;
    throw error;
  });
  return schemaReady;
}
