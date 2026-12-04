// TruthLens analysis engine — runs fully in the browser, no network needed.
import { TACTICS, CREDIBILITY, REPUTABLE, SATIRE, UNRELIABLE, BRANDS, TOPICS, STOPWORDS, HOAXES } from "./data.js";

const ALARM_EMOJI = /🚨|⚠️|‼️|❗|😱|🔥|💥|☠️|🛑|📢/gu;
const COMMON_ACRONYMS = new Set(["NASA", "COVID", "WHO", "CDC", "USA", "UK", "EU", "UN", "FBI", "CIA", "NATO", "GDP", "DNA", "AI", "BBC", "CNN", "NHS", "IMF", "FDA", "IPCC", "NOAA", "ESA", "AFP", "UNICEF", "HIV", "AIDS", "RBI", "ICMR", "ISRO", "SARS", "MRNA", "CEO", "USD", "GPS", "NBA", "NFL", "FIFA", "IPL"]);

// Pre-compile one regex per tactic.
const TACTIC_RE = Object.fromEntries(
  Object.entries(TACTICS).map(([key, t]) => [key, new RegExp(`(?<![\\w])(?:${t.patterns.join("|")})(?![\\w])`, "giu")])
);

export function parseInput(raw) {
  const input = raw.trim();
  const urlMatch = input.match(/https?:\/\/[^\s"'<>]+|(?:^|\s)((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s]*)?)(?=\s|$)/i);
  let url = null;
  if (urlMatch) {
    const candidate = urlMatch[0].trim();
    try { url = new URL(candidate.startsWith("http") ? candidate : `https://${candidate}`); } catch { url = null; }
  }
  const textOnly = url && input.replace(urlMatch[0], "").trim().length < 15 ? "" : input;
  return { input, url, text: textOnly };
}

function registrableDomain(host) {
  host = host.toLowerCase().replace(/^www\./, "");
  const parts = host.split(".");
  // handle 2-level public suffixes like co.uk / com.au / co.in / com.co
  const twoLevel = /^(?:co|com|org|net|gov|ac|edu)\.[a-z]{2}$/;
  if (parts.length >= 3 && twoLevel.test(parts.slice(-2).join("."))) return parts.slice(-3).join(".");
  return parts.slice(-2).join(".");
}

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

export function analyzeDomain(url) {
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const domain = registrableDomain(host);
  const report = { host, domain, status: "unknown", label: "Unknown source", note: "", adjust: 0, flags: [] };

  const match = (list) => list.find((d) => host === d || host.endsWith("." + d));
  const reputable = match(Object.keys(REPUTABLE));
  const satire = match(SATIRE);
  const unreliable = match(Object.keys(UNRELIABLE));

  if (unreliable) Object.assign(report, { status: "unreliable", label: "Known unreliable source", note: UNRELIABLE[unreliable], adjust: -40 });
  else if (satire) Object.assign(report, { status: "satire", label: "Satire / parody site", note: "This site publishes humour and parody. Its stories are not meant to be read as real news.", adjust: -30 });
  else if (reputable || /\.(?:gov|gov\.[a-z]{2}|edu|int|mil)$/.test(host)) {
    Object.assign(report, { status: "reputable", label: "Established source", note: REPUTABLE[reputable] || "Government, academic or intergovernmental domain", adjust: 15 });
  } else {
    // Look-alike / impostor detection
    const label = domain.split(".")[0];
    for (const brand of BRANDS) {
      const realDomain = Object.keys(REPUTABLE).find((d) => d.startsWith(brand + ".")) || `${brand}.com`;
      if (host === realDomain) break;
      const suspiciousTld = /\.com\.(?:co|de|ru|cn|es)$|\.(?:co|news|info|top|xyz|online|site|live|buzz)$/.test(host);
      if ((label === brand && domain !== realDomain && suspiciousTld) ||
          (brand.length >= 5 && label !== brand && levenshtein(label, brand) <= 1) ||
          (label.includes(brand) && label !== brand && brand !== "who" && (suspiciousTld || /news|report|daily|live|today|breaking/.test(label)))) {
        Object.assign(report, { status: "impostor", label: "Possible impostor domain", note: `This looks like an imitation of ${realDomain}. Impostor sites copy trusted brands to make fake stories look real.`, adjust: -35 });
        report.flags.push(`Resembles ${realDomain}`);
        break;
      }
    }
  }
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) report.flags.push("Raw IP address instead of a domain name");
  if (/(?:-news|news-|24x7|truth|patriot|freedom|exposed|leaks?|uncensored|real-?news)/.test(host) && report.status === "unknown") report.flags.push("Domain name uses words common among low-credibility sites");
  if (url.protocol === "http:") report.flags.push("Not using a secure (https) connection");
  if (/blogspot|wordpress\.com|medium\.com|substack\.com|wix|weebly/.test(host)) report.flags.push("Self-published platform — anyone can post here");
  if (/facebook|twitter|x\.com|instagram|tiktok|youtube|whatsapp|t\.me|telegram/.test(host)) report.flags.push("Social media post — trace it back to an original source");
  return report;
}

function sentences(text) {
  return (text.match(/[^.!?\n]+[.!?]*/g) || []).map((s) => s.trim()).filter((s) => s.length > 0);
}

function words(text) {
  return text.match(/[\p{L}\p{N}'’%-]+/gu) || [];
}

function syllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, "");
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "");
  return Math.max(1, (word.match(/[aeiouy]{1,2}/g) || []).length);
}

const saturate = (x, k = 6) => 1 - Math.exp(-x / k);

export function extractClaims(text) {
  const verbs = /\b(?:is|are|was|were|has|have|had|will|causes?|cures?|kills?|found|discover(?:ed|s)?|announced|banned|confirm(?:ed|s)?|reveal(?:ed|s)?|shows?|prove[sd]?|increase[sd]?|decrease[sd]?|rose|fell|died|contains?|admit(?:ted|s)?|said|says|claims?|reports?|estimated|launched|approved|arrested)\b/i;
  return sentences(text)
    .map((s) => {
      const w = words(s);
      let score = 0;
      if (/\d/.test(s)) score += 2;
      if (verbs.test(s)) score += 2;
      const caps = s.slice(1).match(/\b[A-Z][a-z]{2,}/g) || [];
      score += Math.min(3, caps.length);
      if (w.length < 6 || w.length > 60) score -= 3;
      if (/\?$/.test(s)) score -= 2;
      if (/\b(?:share|forward|click|subscribe|follow)\b/i.test(s)) score -= 3;
      return { text: s.replace(/^[^\p{L}\p{N}"“]+/u, ""), score };
    })
    .filter((c) => c.score >= 3 && c.text.length > 20)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

const TOPIC_WORDS = new Set(TOPICS.flatMap((t) => t.keywords));
export function buildQuery(text, max = 8, penalized = new Set()) {
  const freq = new Map();
  // keep capitalised multi-word names together
  const names = (text.match(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b/g) || []).map((n) => n.replace(/^(?:The|A|An|This|That|In|On|At)\s+/, "")).filter((n) => n.includes(" ") || n.length > 3);
  for (const n of names) freq.set(n, (freq.get(n) || 0) + 3);
  for (const w of words(text)) {
    const lw = w.toLowerCase().replace(/[’']s$/, "");
    if (lw.length < 3 || STOPWORDS.has(lw) || /['’]/.test(lw) || /^\d+$/.test(lw) && lw.length < 4) continue;
    if (names.some((n) => n.toLowerCase().includes(lw))) continue;
    const weight = TOPIC_WORDS.has(lw) ? 1.6 : penalized.has(lw) ? 0.1 : 1;
    freq.set(lw, (freq.get(lw) || 0) + weight + (/^[A-Z]/.test(w) && !penalized.has(lw) ? 0.5 : 0));
  }
  const out = [];
  let count = 0;
  for (const [w] of [...freq.entries()].sort((a, b) => b[1] - a[1])) {
    const n = w.split(" ").length;
    if (count + n > max + 2 || out.length >= max) break;
    out.push(w); count += n;
  }
  return out.join(" ");
}

export function detectTopics(text) {
  const lower = text.toLowerCase();
  return TOPICS.map((t) => {
    const hits = t.keywords.filter((k) => new RegExp(`(?<![a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(lower)).length;
    return { ...t, hits };
  }).filter((t) => t.hits > 0).sort((a, b) => b.hits - a.hits).slice(0, 3);
}

const NEUTRAL = [
  [/\b(?:BREAKING|URGENT|MUST (?:READ|WATCH|SHARE))\s*[:!-]*\s*/gi, ""],
  [/\byou won'?t believe\b/gi, "reports describe"], [/\bdoctors (?:are|were) (?:shocked|baffled|stunned) by\b/gi, "some people promote"],
  [/\bslams\b/gi, "criticizes"], [/\bdestroys\b|\bobliterates\b|\bhumiliates\b|\brips into\b|\bblasts\b/gi, "responds to"],
  [/\b(?:shocking|unbelievable|mind[- ]?blowing|jaw[- ]?dropping|stunning|astonishing|insane|bombshell|explosive|earth[- ]?shattering)\s*/gi, ""],
  [/\bmiracle cure\b/gi, "claimed remedy"], [/\bcures?\b/gi, "is claimed to treat"], [/\bdeadly\b|\blethal\b/gi, "potentially harmful"],
  [/\bterrifying\b|\bhorrifying\b|\bchilling\b/gi, "concerning"], [/\bcatastroph(?:ic|e)\b/gi, "serious"],
  [/\bexperts say\b|\bscientists say\b/gi, "unnamed experts reportedly say"], [/\bstudies (?:show|prove)\b/gi, "unspecified studies reportedly suggest"],
  [/\s*(?<!\w)100%/g, ""], [/\bguaranteed\b|\bproven\b|\bundeniable\b/gi, "claimed"], [/\bthey don'?t want you to know\b/gi, "is not widely reported"],
  [/\b(?:wake up|open your eyes)[,!.\s]*(?:people|sheeple)?[,!.]*/gi, ""], [/\bsheeple\b/gi, "people"], [/\bbig pharma\b/gi, "pharmaceutical companies"],
  [/\bcover[- ]?up\b/gi, "alleged concealment"], [/[!?]{2,}/g, "."], [/!/g, "."],
  [/\s*(?:share|forward) (?:this )?(?:before (?:it'?s|it gets) (?:deleted|removed|banned)|to everyone(?: you love)?|now|immediately)[.!]*/gi, ""],
];

export function neutralRewrite(text) {
  let out = text.replace(ALARM_EMOJI, "");
  out = out.replace(/\b[A-Z]{4,}\b/g, (w) => (COMMON_ACRONYMS.has(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()));
  for (const [re, rep] of NEUTRAL) out = out.replace(re, rep);
  out = out.replace(/\s{2,}/g, " ").replace(/\s+([.,])/g, "$1").replace(/\.{2,}/g, ".").replace(/(^|[.]\s+)([a-z])/g, (m, p, c) => p + c.toUpperCase()).trim();
  out = out.charAt(0).toUpperCase() + out.slice(1);
  return out;
}

export function verdictFor(score, domain) {
  if (domain?.status === "satire") return { key: "satire", label: "Satire / Parody", emoji: "🎭", tone: "warn", blurb: "This comes from a satire site. It is a joke, not news — but it is often shared as if it were real." };
  if (score < 35) return { key: "fake", label: "Likely Fake / Misleading", emoji: "🚫", tone: "bad", blurb: "Strong signs of manipulation and missing evidence. Do not share this without checking the sources below." };
  if (score < 55) return { key: "suspicious", label: "Suspicious", emoji: "⚠️", tone: "warn", blurb: "Several red flags. Treat this with caution and verify it with the sources below before believing or sharing." };
  if (score < 75) return { key: "unverified", label: "Needs Verification", emoji: "🔍", tone: "mid", blurb: "Mixed signals. Parts may be accurate, but the claims need to be confirmed with trusted sources." };
  return { key: "credible", label: "Likely Credible", emoji: "✅", tone: "good", blurb: "Written like careful reporting, with attribution and few manipulation tactics. Still worth confirming key facts." };
}

export function analyze(raw) {
  const { input, url, text } = parseInput(raw);
  const domain = analyzeDomain(url);
  const w = words(text);
  const wordCount = w.length;

  // ---- Manipulation tactics ----
  let marks = [];
  const tacticCounts = {};
  for (const [key, re] of Object.entries(TACTIC_RE)) {
    re.lastIndex = 0;
    let m;
    tacticCounts[key] = 0;
    while ((m = re.exec(text))) {
      marks.push({ start: m.index, end: m.index + m[0].length, text: m[0], tactic: key });
      tacticCounts[key]++;
    }
  }
  // remove overlaps (keep the longer / earlier)
  marks.sort((a, b) => a.start - b.start || b.end - a.end);
  const clean = [];
  for (const mk of marks) if (!clean.length || mk.start >= clean[clean.length - 1].end) clean.push(mk);
  marks = clean;

  // ---- Style signals ----
  const capsWords = w.filter((x) => x.length >= 4 && x === x.toUpperCase() && /[A-Z]/.test(x) && !COMMON_ACRONYMS.has(x));
  const capsRatio = wordCount ? capsWords.length / wordCount : 0;
  const exclaims = (text.match(/!/g) || []).length;
  const multiPunct = (text.match(/[!?]{2,}/g) || []).length;
  const alarmEmoji = (text.match(ALARM_EMOJI) || []).length;
  for (const cw of capsWords) {
    const re = new RegExp(`(?<![\\w])${cw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w])`, "g");
    let m;
    while ((m = re.exec(text))) {
      if (!marks.some((mk) => m.index < mk.end && m.index + cw.length > mk.start))
        marks.push({ start: m.index, end: m.index + cw.length, text: cw, tactic: "caps" });
    }
  }
  marks.sort((a, b) => a.start - b.start);

  // ---- Credibility signals ----
  const credHits = CREDIBILITY.map((c) => {
    c.re.lastIndex = 0;
    const count = (text.match(c.re) || []).length;
    return { label: c.label, count, weight: c.weight };
  });

  // ---- Scoring ----
  const lengthFactor = 1 / Math.sqrt(Math.max(1, wordCount / 60));
  let risk = 0;
  for (const [key, count] of Object.entries(tacticCounts)) risk += TACTICS[key].weight * Math.min(count, 5);
  risk *= lengthFactor;
  const style = Math.min(25, capsRatio * 120) + Math.min(14, exclaims * 2 + multiPunct * 3) + Math.min(10, alarmEmoji * 4);
  const cred = credHits.reduce((s, c) => s + c.weight * Math.min(c.count, 3), 0);

  let score = 62 - risk * 1.5 - style + Math.min(36, cred * 1.1);
  if (wordCount < 8 && !domain) score = Math.min(score, 70); // too short to judge confidently
  if (domain) score += domain.adjust;
  const hoaxes = HOAXES.filter((h) => h.re.test(text));
  if (hoaxes.length) score = Math.min(score, 18);
  score = Math.round(Math.max(2, Math.min(98, score)));

  // ---- Recycled-news check ----
  const nowYear = new Date().getFullYear();
  const years = [...new Set((text.match(/\b(?:19[5-9]\d|20[0-4]\d)\b/g) || []).map(Number))];
  const oldYears = years.filter((y) => y < nowYear - 1);
  const presentTense = /\b(?:today|tonight|right now|just (?:happened|announced)|breaking|this (?:morning|week)|happening now)\b/i.test(text);
  const recycled = oldYears.length && presentTense
    ? `Mentions ${oldYears.join(", ")} but is written as if it's happening now — old stories are often recirculated as "new".`
    : null;

  // ---- Readability ----
  const sents = sentences(text);
  const avgSentence = sents.length ? wordCount / sents.length : 0;
  const syl = w.reduce((s, x) => s + syllables(x), 0);
  const flesch = wordCount ? Math.round(206.835 - 1.015 * avgSentence - 84.6 * (syl / wordCount)) : 0;

  // ---- Radar (0..1) ----
  const t = tacticCounts;
  const radar = {
    Fear: saturate(t.fear * 3, 6),
    Anger: saturate(t.anger * 3, 6),
    Urgency: saturate(t.urgency * 5 + multiPunct * 2 + alarmEmoji * 2, 8),
    Hype: saturate((t.sensational + t.clickbait) * 4 + capsWords.length * 1.5, 10),
    Conspiracy: saturate((t.conspiracy + t.pseudoscience) * 5, 10),
    "Us vs Them": saturate(t.tribal * 3, 6),
  };

  // ---- Reasons ----
  const reasons = [];
  const tacticList = Object.entries(tacticCounts).filter(([, c]) => c > 0).sort((a, b) => b[1] * TACTICS[b[0]].weight - a[1] * TACTICS[a[0]].weight);
  for (const [key, c] of tacticList) reasons.push({ type: "bad", title: `${TACTICS[key].label} ×${c}`, detail: TACTICS[key].why, color: TACTICS[key].color });
  if (capsRatio > 0.06) reasons.push({ type: "bad", title: `Shouting in ALL CAPS (${Math.round(capsRatio * 100)}% of words)`, detail: "Professional outlets rarely use capitals for emphasis.", color: "#fb7185" });
  if (exclaims >= 2) reasons.push({ type: "bad", title: `${exclaims} exclamation marks`, detail: "Excessive punctuation signals emotional rather than factual writing.", color: "#fb7185" });
  if (alarmEmoji) reasons.push({ type: "bad", title: `${alarmEmoji} alarm emoji`, detail: "Siren and warning emoji are typical of viral hoax messages.", color: "#fb7185" });
  if (recycled) reasons.push({ type: "bad", title: "Possibly recycled old news", detail: recycled, color: "#fbbf24" });
  for (const c of credHits.filter((c) => c.count)) reasons.push({ type: "good", title: `${c.label} ×${c.count}`, detail: "A sign of accountable, checkable reporting.", color: "#34d399" });
  if (!credHits.some((c) => c.count) && wordCount > 15) reasons.push({ type: "bad", title: "No verifiable sources", detail: "No named people, institutions, dates, quotes or links you could check.", color: "#94a3b8" });
  for (const h of hoaxes) reasons.unshift({ type: "bad", title: `Matches known hoax: ${h.title}`, detail: h.fact, color: "#ef4444" });
  if (domain) reasons.unshift({ type: domain.adjust >= 0 && domain.status !== "unknown" ? "good" : domain.status === "unknown" ? "info" : "bad", title: `Source: ${domain.label}`, detail: domain.note || "Not in our reputation lists. Look up who runs it (About page, Wikipedia).", color: domain.adjust > 0 ? "#34d399" : domain.adjust < 0 ? "#f87171" : "#94a3b8" });

  const slug = url ? decodeURIComponent(url.pathname).replace(/\.[a-z]+$/i, "").replace(/[-_/+]+/g, " ").replace(/\b[a-z0-9]{12,}\b|\b\d+\b/gi, "").trim() : "";
  const hype = new Set(marks.flatMap((mk) => words(mk.text.toLowerCase())));
  const query = buildQuery(text || slug || (domain ? domain.domain : ""), 7, hype);

  return {
    input, text, url: url?.href || null, domain, wordCount, score,
    verdict: verdictFor(score, domain),
    hoaxes: hoaxes.map(({ title, fact, query }) => ({ title, fact, query })),
    marks, tacticCounts, capsRatio, exclaims, alarmEmoji, credHits, radar, reasons, recycled,
    readability: { flesch, avgSentence: Math.round(avgSentence * 10) / 10, sentences: sents.length },
    claims: extractClaims(text),
    topics: detectTopics(text || query),
    query,
    rewrite: text ? neutralRewrite(text) : "",
    totalTactics: Object.values(tacticCounts).reduce((a, b) => a + b, 0),
  };
}
