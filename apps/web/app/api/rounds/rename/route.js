import { pool, handler } from "@/lib/db";
import { renameRound } from "@/lib/rounds.mjs";
export const dynamic = "force-dynamic";
export const POST = handler(async (req) => renameRound(pool, await req.json()));
