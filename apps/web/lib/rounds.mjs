const error = (message, status = 400) => Response.json({ error: message }, { status });
const ok = (data) => Response.json({ ok: true, ...data });
const missing = () => error("라운드를 찾을 수 없어요. 목록을 다시 확인해 주세요.", 404);
const duplicate = () => error("이미 사용 중인 라운드 이름이에요.", 409);
const invalid = () => error("라운드 이름을 1~255자로 입력해 주세요.");

function nameOf(value) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && [...name].length <= 255 && !/[\x00-\x1f\x7f]/.test(name) ? name : null;
}

// 아이디어가 없는 라운드는 active_round에만 존재한다. 전환·이름 변경·삭제가
// 같은 행을 먼저 잠그도록 해, 삭제 확인 직후 현재 라운드가 바뀌는 일을 막는다.
async function withActive(pool, name, change) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const [[row]] = await c.query(
      "select `value` active, `value`=? sameName from app_state where `key`='active_round' for update",
      [name]
    );
    const active = row?.active || "lab-day";
    const response = await change(c, active, !!row?.sameName || active === name);
    if (response.ok) await c.commit();
    else await c.rollback();
    return response;
  } catch (err) {
    await c.rollback();
    throw err;
  } finally {
    c.release();
  }
}

// 중복은 DB의 대소문자 비교 규칙을 따르되, 기존 라운드를 고를 때는 정확한 이름을 확인한다.
async function findRound(c, name) {
  const [[row]] = await c.query(
    "select coalesce(round,'lab-day') name from ideas where coalesce(round,'lab-day')=? limit 1",
    [name]
  );
  return row?.name;
}

async function setActive(c, name) {
  await c.query(
    "insert into app_state (`key`,`value`) values ('active_round',?) on duplicate key update `value`=values(`value`)",
    [name]
  );
}

// 작성 중에 팀의 현재 라운드가 바뀌면 빈 라운드를 되살리지 않고 초안을 돌려준다.
export function withIdeaRound(pool, round, sourceId, save) {
  return withActive(pool, round, async (connection, active) => {
    if (!sourceId && round !== active) {
      return error("현재 라운드가 바뀌었어요. 작성한 내용은 유지돼요. 새 라운드를 확인한 뒤 다시 등록해 주세요.", 409);
    }
    return save(connection);
  });
}

export async function changeActiveRound(pool, body) {
  const name = nameOf(body?.value);
  if (!name) return invalid();
  const { mode, expectedActive } = body;
  // 기존 클라이언트의 { value } 호출은 생성·전환 모두 허용한다.
  if (mode !== undefined && mode !== "create" && mode !== "activate") return error("라운드 작업을 확인해 주세요.");
  return withActive(pool, name, async (c, active, sameName) => {
    if (expectedActive !== undefined && expectedActive !== active) {
      return error("현재 라운드가 바뀌었어요. 목록을 다시 확인해 주세요.", 409);
    }
    if (sameName) return mode === undefined && active === name ? ok() : duplicate();
    const existing = await findRound(c, name);
    if (mode === "activate" && existing !== name) return missing();
    if (existing && (mode === "create" || existing !== name)) return duplicate();
    await setActive(c, name);
    return ok();
  });
}

export async function renameRound(pool, body) {
  const from = nameOf(body?.from), to = nameOf(body?.to);
  if (!from || !to) return invalid();
  return withActive(pool, to, async (c, active, sameName) => {
    if (sameName || await findRound(c, to)) return duplicate();
    const [result] = await c.query("update ideas set round=? where coalesce(round,'lab-day')=cast(? as binary)", [to, from]);
    if (from === active) await setActive(c, to);
    else if (!result.affectedRows) return missing();
    return ok();
  });
}

export async function deleteRound(pool, body) {
  const name = nameOf(body?.round);
  if (!name) return invalid();
  return withActive(pool, name, async (c, active, sameName) => {
    if (sameName) return error("다른 라운드를 현재 라운드로 설정한 뒤 삭제해 주세요.", 409);
    const [result] = await c.query("delete from ideas where coalesce(round,'lab-day')=cast(? as binary)", [name]);
    return ok({ deleted: result.affectedRows });
  });
}
