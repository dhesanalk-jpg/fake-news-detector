import { trending } from "../lib/community.js";

export default async function handler(req, res) {
  const r = await trending();
  if (r.status === 200) res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
  res.status(r.status).json(r.body);
}
