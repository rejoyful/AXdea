import assert from "node:assert/strict";
import { test } from "node:test";
import { changeActiveRound, deleteRound, renameRound, withIdeaRound } from "../lib/rounds.mjs";

// 운영 DB 없이 mysql2의 응답 형태, 대소문자 비교 및 트랜잭션 순서를 재현한다.
function fixture(active, ideas = []) {
  const db = { active, ideas, releases: 0 };
  let tx;
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const connection = {
    beginTransaction() { tx = { active: db.active, ideas: db.ideas }; },
    commit() { Object.assign(db, tx); tx = null; },
    rollback() { tx = null; },
    release() { assert.equal(tx, null); db.releases++; },
    query(sql, [name, from]) {
      if (sql.startsWith("select") && sql.includes("app_state")) {
        assert.match(sql, /for update$/);
        tx.locked = true;
        return [[{ active: tx.active, sameName: same(tx.active, name) }]];
      }
      assert.ok(tx.locked);
      if (sql.startsWith("select")) {
        const match = tx.ideas.find((idea) => same(idea, name));
        return [match ? [{ name: match }] : []];
      }
      if (sql.startsWith("insert into app_state")) {
        if (db.failUpdate) throw new Error("write failed");
        tx.active = name;
        return [{}];
      }
      assert.match(sql, /cast\(\? as binary\)/);
      if (sql.startsWith("update ideas")) {
        const matches = tx.ideas.filter((idea) => idea === from);
        tx.ideas = tx.ideas.map((idea) => idea === from ? name : idea);
        return [{ affectedRows: matches.length }];
      }
      assert.match(sql, /^delete from ideas/);
      const before = tx.ideas.length;
      tx.ideas = tx.ideas.filter((idea) => idea !== name);
      return [{ affectedRows: before - tx.ideas.length }];
    },
  };
  db.getConnection = () => connection;
  return db;
}

test("빈 라운드에서 기존 라운드로 전환하면 아이디어는 그대로 남는다", async () => {
  const name = "기존 라운드";
  const db = fixture("빈 라운드", [name, name, "여름"]);
  const result = await changeActiveRound(db, { value: name, mode: "activate", expectedActive: "빈 라운드" });
  assert.equal(result.status, 200);
  assert.equal(db.active, name);
  assert.deepEqual(db.ideas, [name, name, "여름"]);
  assert.equal(db.releases, 1);
});

test("동시에 전환했거나 선택한 라운드가 사라지면 덮어쓰지 않는다", async () => {
  const db = fixture("현재", ["Lab"]);
  assert.equal((await changeActiveRound(db, { value: "Lab", mode: "activate", expectedActive: "과거" })).status, 409);
  for (const name of ["없음", "LAB"]) {
    assert.equal((await changeActiveRound(db, { value: name, mode: "activate" })).status, 404);
  }
  assert.equal(db.active, "현재");
});

test("새 라운드의 이름과 요청 형식을 검증하고 기존 클라이언트도 지원한다", async () => {
  const db = fixture("현재", ["Lab"]);
  for (const value of [null, false, 3, [], {}, "   ", "줄\n바꿈", "가".repeat(256)]) {
    assert.equal((await changeActiveRound(db, { value })).status, 400);
  }
  assert.equal((await changeActiveRound(db, { value: "이름", mode: "invalid" })).status, 400);
  for (const value of ["현재", " Lab ", "lab"]) {
    assert.equal((await changeActiveRound(db, { value, mode: "create" })).status, 409);
  }
  assert.equal((await changeActiveRound(db, { value: " 다음 ", mode: "create" })).status, 200);
  assert.equal(db.active, "다음");
  assert.equal((await changeActiveRound(db, { value: "Lab" })).status, 200);
  assert.equal(db.active, "Lab");
});

test("현재 라운드는 대소문자가 달라도 보호하고, 삭제는 정확한 이름에만 적용한다", async () => {
  const db = fixture("Live", ["Live", "Archive", "Archive"]);
  for (const round of ["Live", " live "]) assert.equal((await deleteRound(db, { round })).status, 409);
  assert.equal((await (await deleteRound(db, { round: "archive" })).json()).deleted, 0);
  assert.equal((await (await deleteRound(db, { round: "Archive" })).json()).deleted, 2);
  assert.deepEqual(db.ideas, ["Live"]);
});

test("이름 변경은 중복·사라진 라운드를 거절하고 비어 있는 현재 라운드도 처리한다", async () => {
  const db = fixture("빈 라운드", ["Lab"]);
  assert.equal((await renameRound(db, { from: "빈 라운드", to: "LAB" })).status, 409);
  assert.equal((await renameRound(db, { from: "없음", to: "새 이름" })).status, 404);
  assert.equal((await renameRound(db, { from: "빈 라운드", to: "새 이름" })).status, 200);
  assert.equal(db.active, "새 이름");
  assert.deepEqual(db.ideas, ["Lab"]);
});

test("이름 변경 도중 오류가 나면 아이디어까지 복구하고 연결을 반환한다", async () => {
  const db = fixture("이전", ["이전"]);
  db.failUpdate = true;
  await assert.rejects(renameRound(db, { from: "이전", to: "새 이름" }), /write failed/);
  assert.deepEqual(db.ideas, ["이전"]);
  assert.equal(db.active, "이전");
  assert.equal(db.releases, 1);
});

test("뒤늦은 작성은 전환된 빈 라운드를 복구하지 않으며 별도 라운드로 복제할 수 있다", async () => {
  const db = fixture("현재");
  let saved = 0;
  const write = () => { saved++; return Response.json({ ok: true }); };
  assert.equal((await withIdeaRound(db, "이전", null, write)).status, 409);
  assert.equal(saved, 0);
  assert.equal((await withIdeaRound(db, "현재", null, write)).status, 200);
  assert.equal((await withIdeaRound(db, "다음", "원본", write)).status, 200);
  assert.equal(saved, 2);
  assert.equal(db.active, "현재");
});
