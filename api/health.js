import { health } from "../lib/core.js";

export default function handler(req, res) {
  const r = health();
  res.setHeader("Cache-Control", "no-store");
  res.status(r.status).json(r.body);
}
