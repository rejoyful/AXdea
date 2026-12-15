import { pool, q, json, handler } from "@/lib/db";
import { changeActiveRound } from "@/lib/rounds.mjs";
export const dynamic = "force-dynamic";
export const GET = handler(async (req, { params }) => {
  const r = await q("select `value` from app_state where `key`=?", [params.key]);
  return json({ value: r[0] ? r[0].value : null });
});
export const PUT = handler(async (req, { params }) => {
  const b = await req.json();
  if (params.key === "active_round") return changeActiveRound(pool, b);
  // MySQL에서 같은 키로 처리되는 대소문자·공백 변형이 위의 검증을 우회하지 않게 한다.
  if (!/^[\w-]+$/.test(params.key) || params.key.toLowerCase() === "active_round") {
    return json({ error: "잘못된 설정 이름이에요." }, 400);
  }
  await q("insert into app_state (`key`,`value`) values (?,?) on duplicate key update `value`=values(`value`)", [params.key, b.value]);
  return json({ ok: true });
});
