import { withIdeaRound } from "@/lib/rounds.mjs";
import { pool, q, json, handler, ensureSchema } from "@/lib/db";
import { randomUUID } from "node:crypto";
export const dynamic = "force-dynamic";
export const GET = handler(async (req) => {
  const sp = new URL(req.url).searchParams;
  if (sp.has("rounds") || sp.has("compare")) {
    const arr = sp.has("compare") ? sp.getAll("compare").filter(Boolean) : sp.get("rounds").split(",").filter(Boolean);
    if (!arr.length) return json([]);
    return json(await q(`select * from ideas where coalesce(round,'lab-day') in (${arr.map(() => "?").join(",")}) order by created_at`, arr));
  }
  if (sp.get("round")) return json(await q("select * from ideas where coalesce(round,'lab-day')=? order by created_at", [sp.get("round")]));
  return json(await q("select * from ideas order by created_at"));
});
export const POST = handler(async (req) => {
  await ensureSchema();
  const b = await req.json();
  if (!b.title || !b.author) return json({ error: "title/author required" }, 400);
  const id = randomUUID();
  const round = b.round || "lab-day";
  return withIdeaRound(pool, round, b.source_id, async (c) => {
    await c.query("insert into ideas (id,title,body,category,color,avatar_style,avatar_seed,author,created_at,round,status,source_id) values (?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6),?,?,?)",
      [id, b.title, b.body || "", b.category || "etc", b.color || "#22e3ff", b.avatar_style || "bottts", b.avatar_seed || id, b.author, round, b.status || "open", b.source_id || null]);
    const [r] = await c.query("select * from ideas where id=?", [id]);
    return json(r[0]);
  });
});
