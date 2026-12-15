import { pool, handler } from "@/lib/db";
import { deleteRound } from "@/lib/rounds.mjs";
export const dynamic = "force-dynamic";
export const POST = handler(async (req) => deleteRound(pool, await req.json()));
