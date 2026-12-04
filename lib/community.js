// Community features backed by the database: check log, trending, community flags, shareable reports.
import { q, dbEnabled, hashText, visitorId, snippetOf, newId } from "./db.js";

// A claim only appears on the public Trending page after this many different people checked it,
// so one person's private message is never published.
const MIN_PEOPLE = Math.max(1, Number(process.env.TRENDING_MIN_PEOPLE) || 3);
const FLAG_REASONS = ["false", "misleading", "scam", "manipulated-media", "satire-as-news", "other"];
const VERDICT_KEYS = ["credible", "unverified", "suspicious", "fake", "satire"];

const off = { status: 503, body: { error: "Community features are not configured (no DATABASE_URL)." } };
const fail = (err) => { console.error("DB error:", err.message); return { status: 500, body: { error: "Database error. Please try again." } }; };

async function communityInfo(hash) {
  const [{ rows: c }, { rows: f }] = await Promise.all([
    q(`SELECT count(*)::int AS times, count(DISTINCT visitor)::int AS people FROM checks WHERE text_hash = $1`, [hash]),
    q(`SELECT reason, count(*)::int AS n FROM community_flags WHERE text_hash = $1 GROUP BY reason ORDER BY n DESC`, [hash]),
  ]);
  return {
    timesChecked: c[0].times,
    people: c[0].people,
    flags: f.reduce((s, r) => s + r.n, 0),
    flagReasons: f,
  };
}

// POST /api/checks — record a finished local scan, return what the community knows about this text.
export async function logCheck(body, ip) {
  if (!dbEnabled) return off;
  const text = String(body?.text || "").slice(0, 12000);
  if (text.trim().length < 3) return { status: 400, body: { error: "Nothing to record." } };
  const score = Math.max(0, Math.min(100, Math.round(Number(body.score) || 0)));
  const verdictKey = VERDICT_KEYS.includes(body.verdictKey) ? body.verdictKey : "unverified";
  const verdict = String(body.verdict || verdictKey).slice(0, 60);
  const topic = body.topic ? String(body.topic).slice(0, 40) : null;
  const hash = hashText(text);
  try {
    const before = await communityInfo(hash);
    if (body.contribute !== false) {
      await q(
        `INSERT INTO checks (text_hash, snippet, score, verdict_key, verdict, topic, hoax, visitor) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [hash, snippetOf(text), score, verdictKey, verdict, topic, Boolean(body.hoax), visitorId(ip)],
      );
    }
    return { status: 200, body: { hash, ...before } };
  } catch (err) { return fail(err); }
}

// POST /api/flag — a visitor reports a text as misinformation (one vote per visitor per text).
export async function flagText(body, ip) {
  if (!dbEnabled) return off;
  const text = String(body?.text || "").slice(0, 12000);
  if (text.trim().length < 10) return { status: 400, body: { error: "Text is too short to report." } };
  const reason = FLAG_REASONS.includes(body.reason) ? body.reason : "other";
  const hash = hashText(text);
  try {
    const { rowCount } = await q(
      `INSERT INTO community_flags (text_hash, visitor, reason, snippet) VALUES ($1,$2,$3,$4)
       ON CONFLICT (text_hash, visitor) DO UPDATE SET reason = EXCLUDED.reason`,
      [hash, visitorId(ip), reason, snippetOf(text)],
    );
    const info = await communityInfo(hash);
    return { status: 200, body: { ok: rowCount > 0, ...info } };
  } catch (err) { return fail(err); }
}

// GET /api/trending — public community stats.
export async function trending() {
  if (!dbEnabled) return off;
  try {
    const [totals, today, top, flagged, topics] = await Promise.all([
      q(`SELECT count(*)::int AS checks,
                count(*) FILTER (WHERE verdict_key IN ('fake','suspicious'))::int AS caught,
                count(*) FILTER (WHERE hoax)::int AS hoaxes,
                count(DISTINCT visitor)::int AS people
         FROM checks`),
      q(`SELECT count(*)::int AS n FROM checks WHERE created_at > now() - interval '24 hours'`),
      q(`SELECT text_hash,
                (array_agg(snippet ORDER BY created_at DESC))[1] AS snippet,
                count(*)::int AS times, count(DISTINCT visitor)::int AS people,
                round(avg(score))::int AS score,
                mode() WITHIN GROUP (ORDER BY verdict_key) AS verdict_key,
                bool_or(hoax) AS hoax, max(created_at) AS last_seen
         FROM checks WHERE created_at > now() - interval '7 days'
         GROUP BY text_hash HAVING count(DISTINCT visitor) >= $1
         ORDER BY count(DISTINCT visitor) DESC, count(*) DESC LIMIT 12`, [MIN_PEOPLE]),
      q(`SELECT text_hash, (array_agg(snippet))[1] AS snippet, count(*)::int AS reports,
                mode() WITHIN GROUP (ORDER BY reason) AS reason, max(created_at) AS last_seen
         FROM community_flags GROUP BY text_hash HAVING count(*) >= $1
         ORDER BY count(*) DESC, max(created_at) DESC LIMIT 10`, [Math.min(MIN_PEOPLE, 2)]),
      q(`SELECT topic, count(*)::int AS n FROM checks
         WHERE topic IS NOT NULL AND created_at > now() - interval '7 days'
         GROUP BY topic ORDER BY n DESC LIMIT 6`),
    ]);
    return {
      status: 200,
      body: {
        totals: { ...totals.rows[0], today: today.rows[0].n },
        trending: top.rows,
        flagged: flagged.rows,
        topics: topics.rows,
        minPeople: MIN_PEOPLE,
      },
    };
  } catch (err) { return fail(err); }
}

// POST /api/report — save a result and return a short share id.
export async function createReport(body) {
  if (!dbEnabled) return off;
  const text = String(body?.text || "").slice(0, 12000);
  const url = body?.url ? String(body.url).slice(0, 2000) : null;
  if (!text.trim() && !url) return { status: 400, body: { error: "Nothing to share." } };
  const ai = body?.ai && typeof body.ai === "object" ? body.ai : null;
  const payload = { text, url, ai, createdAt: new Date().toISOString() };
  if (JSON.stringify(payload).length > 80_000) return { status: 413, body: { error: "Report is too large to share." } };
  try {
    for (let i = 0; i < 3; i++) {
      const id = newId();
      const { rowCount } = await q(`INSERT INTO shared_reports (id, payload) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [id, payload]);
      if (rowCount) return { status: 200, body: { id } };
    }
    return { status: 500, body: { error: "Could not create a share link." } };
  } catch (err) { return fail(err); }
}

// GET /api/report?id= — load a shared result.
export async function getReport(id) {
  if (!dbEnabled) return off;
  id = String(id || "");
  if (!/^[A-Za-z0-9_-]{6,16}$/.test(id)) return { status: 400, body: { error: "Invalid report id." } };
  try {
    const { rows } = await q(
      `UPDATE shared_reports SET views = views + 1 WHERE id = $1 RETURNING payload, views, created_at`, [id]);
    if (!rows.length) return { status: 404, body: { error: "This report doesn't exist or was removed." } };
    return { status: 200, body: { ...rows[0].payload, views: rows[0].views } };
  } catch (err) { return fail(err); }
}

// ---- AI result cache (used by core.verify) ----
const CACHE_DAYS = Math.max(1, Number(process.env.AI_CACHE_DAYS) || 7);

export async function cachedAi(text, url, provider) {
  if (!dbEnabled) return null;
  try {
    const { rows } = await q(
      `SELECT result, created_at FROM ai_cache WHERE text_hash = $1 AND provider = $2 AND created_at > now() - make_interval(days => $3)`,
      [hashText(`${url || ""}\n${text}`), provider, CACHE_DAYS]);
    return rows[0] ? { ...rows[0].result, cached: true, checked_at: rows[0].created_at } : null;
  } catch (err) { console.error("AI cache read failed:", err.message); return null; }
}

export async function storeAi(text, url, provider, result) {
  if (!dbEnabled) return;
  try {
    await q(
      `INSERT INTO ai_cache (text_hash, provider, result) VALUES ($1,$2,$3)
       ON CONFLICT (text_hash, provider) DO UPDATE SET result = EXCLUDED.result, created_at = now()`,
      [hashText(`${url || ""}\n${text}`), provider, result]);
  } catch (err) { console.error("AI cache write failed:", err.message); }
}
