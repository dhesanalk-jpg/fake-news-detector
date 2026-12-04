// TruthLens local server: serves the static frontend (public/) and the API.
//   GET  /api/health     -> which optional features are enabled
//   POST /api/verify     -> AI Deep Verify with live web search. Uses Gemini (GEMINI_API_KEY, free tier)
//                           or Claude (ANTHROPIC_API_KEY); set AI_PROVIDER=gemini|claude to choose when both are set.
//   GET  /api/factcheck  -> Published fact-checks (Google Fact Check Tools). Needs GOOGLE_FACTCHECK_API_KEY.
// The same API runs on Vercel as serverless functions (see api/ and vercel.json).

import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { health, verify, factcheck, providerSummary } from "./lib/core.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "200kb" }));
app.use(express.static(path.join(here, "public"), { extensions: ["html"] }));

const send = (res, r) => res.status(r.status).json(r.body);
app.get("/api/health", (_req, res) => send(res, health()));
app.post("/api/verify", async (req, res) => send(res, await verify(req.body, req.ip)));
app.get("/api/factcheck", async (req, res) => send(res, await factcheck(req.query.q, req.ip)));

app.listen(PORT, () => {
  const { providerLabel, factcheck: fc } = providerSummary();
  console.log(`TruthLens running at http://localhost:${PORT}`);
  console.log(`  AI Deep Verify: ${providerLabel ? `enabled - ${providerLabel}` : "disabled (set GEMINI_API_KEY or ANTHROPIC_API_KEY)"}`);
  console.log(`  Fact-check lookup: ${fc ? "enabled" : "disabled (set GOOGLE_FACTCHECK_API_KEY)"}`);
});
