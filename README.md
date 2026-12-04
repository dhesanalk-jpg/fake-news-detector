# 🔍 TruthLens — Fake News Detector

A dark-themed web app that checks headlines, social posts, forwarded messages, articles and links for misinformation. It explains **why** something looks fake and sends you to the **correct sources** to check it.

## Features

### Core detection (runs in your browser, works offline)
- **Credibility score (0–100)** with an animated gauge and a plain-language verdict: Likely Credible, Needs Verification, Suspicious, Likely Fake, or Satire.
- **Manipulation X-Ray**: highlights the manipulative phrases inside the text (clickbait, fear, outrage, false urgency, conspiracy framing, vague sourcing, pseudo-science, us-vs-them, shouting). Hover over a highlight to see what trick it uses.
- **Emotional manipulation radar**: a chart of how much the text pushes fear, anger, urgency, hype, conspiracy and tribal feelings.
- **Known-hoax matcher**: recognises 13 recurring viral hoaxes (e.g. "6 days of darkness", WhatsApp charging, 5G–COVID, UNESCO "best in the world") and shows the debunk.
- **Source reputation and impostor-domain detection**: flags satire sites, known fabricated-news sites and look-alike domains such as `abcnews.com.co` and `bbc-news.live`.
- **Recycled-news check**: warns when an old year is presented as breaking news.

### Finding the correct source
- **Topic-aware authorities**: detects the topic (health, climate, space, elections, economy, science, tech, conflict, disasters, food) and links to the right official bodies, such as WHO, CDC, IPCC, NASA, IMF, USGS and FDA.
- **One-click searches on 10 fact-checkers**, including Google Fact Check Explorer, Snopes, PolitiFact, Reuters, AP, AFP, Full Fact, BOOM and Alt News. You can edit the search terms.
- **Claim extractor**: pulls out the specific claims worth checking and links each one to fact-checks, news and research.
- ✨ **AI Deep Verify** (optional): Gemini (free tier) or Claude searches the web live, rates each claim, writes out **the correct information**, and cites the best sources.
- 📚 **Published fact-checks** (optional): live results from the Google Fact Check Tools API.

### Community features (optional, need a database)
- ⚡ **AI result cache**: if someone already verified the same text, the saved answer comes back instantly and uses no AI quota.
- 🔗 **Shareable report links**: share a full result as `yoursite/#r=abc123`.
- 🔥 **Trending page**: the most-checked claims this week, the most-reported messages, and community stats. A claim is only listed after several different people have checked it, so private messages never appear.
- 🚩 **Community reports**: anyone can report a message as false, a scam, etc. Everyone who scans the same message then sees a warning.

### Features most detectors don't have
- 🧘 **Calm Mode rewrite**: rewrites the text without the hype, so you can see whether it still convinces you.
- 💬 **Reply kit**: a ready-to-send, kind correction for a friend, a family member or a group chat, with sources included. Has a one-tap WhatsApp share.
- 🛡️ **"Before you share" checklist** with a share-readiness meter.
- 🎮 **Fake or Fact game**: a headline quiz with XP, streaks and levels that trains your misinformation radar.
- ⚡ **Bookmarklet**: select text on any website and check it in one click.
- 🖼️ **Image origin finder**: reverse-image search across Google Lens, TinEye, Bing and Yandex.
- 🔊 **Listen**: reads the verdict aloud.
- 📋 Copy or ⬇️ download a Markdown report.
- 🕘 **Private history**, stored only in your browser.
- ⌨️ Keyboard shortcuts, a responsive mobile layout and reduced-motion support.

## Run it

```bash
npm install
```

```bash
npm start
```

Then open http://localhost:3000.

Detection works without any keys. To turn on the optional live features, copy `.env.example` to `.env` and fill in:

| Variable | Enables |
|---|---|
| `GEMINI_API_KEY` | ✨ AI Deep Verify using Gemini with Google Search grounding. **Free tier**: get a key at https://aistudio.google.com → Get API key |
| `GEMINI_MODEL` | Optional. The Gemini model to use (default `gemini-2.5-flash`). Change it if Google retires that model |
| `ANTHROPIC_API_KEY` | ✨ AI Deep Verify using Claude Opus 5.5 with web search (paid). Get a key at https://platform.claude.com |
| `DATABASE_URL` | Optional. PostgreSQL connection string (Neon on Vercel) for the community features |
| `AI_PROVIDER` | Optional. `gemini` or `claude`, to choose when both keys are set (Gemini is used by default) |
| `GOOGLE_FACTCHECK_API_KEY` | 📚 Published fact-check lookup ([Google Fact Check Tools API](https://developers.google.com/fact-check/tools/api)) |

API keys stay on the server. The browser never sees them.

You can also host `public/` alone as a static site (for example on GitHub Pages). Everything works there except the two optional live features.

## Deploy to Vercel

The repo is ready for Vercel: `public/` is served as the static site, and `api/` holds serverless functions (`/api/health`, `/api/verify`, `/api/factcheck`) that share their logic with the local server through `lib/core.js`.

1. On https://vercel.com, choose **Add New → Project** and import this GitHub repository.
2. Leave the build settings as they are (`vercel.json` sets them).
3. Under **Environment Variables**, add `GEMINI_API_KEY`. You can also add `GEMINI_MODEL`, `ANTHROPIC_API_KEY`, `AI_PROVIDER` or `GOOGLE_FACTCHECK_API_KEY`.
4. Click **Deploy**. After you change an environment variable, redeploy so the change takes effect.
5. Optional, for the community features: in the Vercel project, open **Storage → Create Database → Neon (Serverless Postgres)**, pick the free plan and connect it to the project. Vercel adds `DATABASE_URL` for you. Redeploy, and the tables are created automatically on first use.

## Project structure

```
server.js            Local Express server (static files + API)
lib/core.js          Shared API logic: AI Deep Verify (Gemini or Claude) and fact-check lookup
lib/db.js            Postgres connection + schema (auto-created)
lib/community.js     Check log, trending, community reports, share links, AI cache
api/*.js             Vercel serverless functions (wrap lib/core.js)
vercel.json          Vercel settings
public/index.html    App shell
public/css/styles.css
public/js/data.js    Lexicons, source-reputation lists, topic authorities, hoaxes, quiz
public/js/engine.js  Analysis engine (scoring, X-ray, claims, domain checks, rewrite)
public/js/app.js     UI: rendering, quiz, history, reply kit, shortcuts
```

## Limits

The local score measures *how* something is written (manipulation tactics, sourcing, known hoaxes and source reputation). It does not decide whether a claim is true. A careful-sounding text can still be false. For a real check, use AI Deep Verify and the linked sources.
