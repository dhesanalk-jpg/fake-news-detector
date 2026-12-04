import { factcheck } from "../lib/core.js";

const ip = (req) => String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "unknown";

export default async function handler(req, res) {
  const r = await factcheck(req.query?.q, ip(req));
  res.status(r.status).json(r.body);
}
