// TruthLens database layer (PostgreSQL — Neon on Vercel, any Postgres locally).
// Everything here is optional: with no DATABASE_URL the app runs without community features.
import pg from "pg";
import crypto from "node:crypto";

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
export const dbEnabled = Boolean(url);

let pool = null;
let ready = null;

function getPool() {
  if (!pool) {
    const local = /@(localhost|127\.0\.0\.1)(:|\/)/.test(url);
    pool = new pg.Pool({
      connectionString: url,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
    });
    pool.on("error", (err) => console.error("Postgres pool error", err.message));
  }
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS checks (
  id          BIGSERIAL PRIMARY KEY,
  text_hash   TEXT NOT NULL,
  snippet     TEXT NOT NULL,
  score       INT NOT NULL,
  verdict_key TEXT NOT NULL,
  verdict     TEXT NOT NULL,
  topic       TEXT,
  hoax        BOOLEAN NOT NULL DEFAULT FALSE,
  visitor     TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS checks_created_idx ON checks (created_at);
CREATE INDEX IF NOT EXISTS checks_hash_idx ON checks (text_hash);

CREATE TABLE IF NOT EXISTS ai_cache (
  text_hash  TEXT NOT NULL,
  provider   TEXT NOT NULL,
  result     JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (text_hash, provider)
);

CREATE TABLE IF NOT EXISTS shared_reports (
  id         TEXT PRIMARY KEY,
  payload    JSONB NOT NULL,
  views      INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS community_flags (
  text_hash  TEXT NOT NULL,
  visitor    TEXT NOT NULL,
  reason     TEXT NOT NULL,
  snippet    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (text_hash, visitor)
);
`;

// Create tables on first use (idempotent), once per server instance.
export async function q(text, params = []) {
  const p = getPool();
  if (!ready) ready = p.query(SCHEMA).catch((err) => { ready = null; throw err; });
  await ready;
  return p.query(text, params);
}

// Same message with different spacing/case/emoji/punctuation -> same hash.
export function normalize(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/https?:\/\/\S+/g, (u) => u.replace(/[?#].*$/, ""))
    .replace(/[^\p{L}\p{N}:/.\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
export const hashText = (text) => crypto.createHash("sha256").update(normalize(text)).digest("hex");

// Anonymous visitor id: a salted hash of the IP. Used only to count distinct people, never stored raw.
const salt = process.env.VISITOR_SALT || url.slice(-24) || "truthlens";
export const visitorId = (ip) => crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 24);

export function snippetOf(text, n = 160) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

export function newId() {
  return crypto.randomBytes(6).toString("base64url"); // 8 URL-safe chars
}
