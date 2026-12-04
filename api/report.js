import { createReport, getReport } from "../lib/community.js";

const ip = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";
const body = (req) => { let b = req.body; if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = {}; } } return b || {}; };

export default async function handler(req, res) {
  const r = req.method === "POST" ? await createReport(body(req)) : await getReport(req.query?.id);
  res.status(r.status).json(r.body);
}
