import assert from "node:assert/strict";
import { test } from "node:test";
import { choosePeek } from "../public/js/peek-position.js";

const viewport = { width: 800, height: 500, size: 100 };
const rect = (left, top, right, bottom) => ({ left, top, right, bottom });
const header = rect(0, 0, 800, 76);
const dock = rect(190, 412, 610, 500);
const sides = [rect(0, 0, 108, 500), rect(692, 0, 800, 500)];

test("화면 비율과 관계없이 네 방향을 균등하게 고르고, 중심은 해당 축의 좌표다", () => {
  const outcomes = Array.from({ length: 4 }, (_, i) => {
    const values = [(i + .5) / 4, .5];
    return choosePeek({ ...viewport, random: () => values.shift() });
  });
  assert.deepEqual(outcomes, [
    { edge: "top", offset: 400 }, { edge: "bottom", offset: 400 },
    { edge: "left", offset: 250 }, { edge: "right", offset: 250 },
  ]);
});

test("다른 방향에 자리가 있을 때만 직전 방향을 피한다", () => {
  const args = { ...viewport, previousEdge: "bottom", blocked: [header], random: () => 0 };
  assert.notEqual(choosePeek(args).edge, "bottom");
  assert.equal(choosePeek({ ...args, blocked: [header, ...sides] }).edge, "bottom");
});

test("겹치는 장애물이 있어도 좁은 틈을 찾아내고, 막혔거나 화면이 작으면 건너뛴다", () => {
  const blocked = [header, ...sides, rect(429, 405, 800, 500), rect(0, 440, 299, 500)];
  const onlyGap = choosePeek({ ...viewport, blocked, random: () => .5 });
  assert.deepEqual(onlyGap, { edge: "bottom", offset: 364 });
  assert.equal(choosePeek({ ...viewport, blocked: [...blocked, dock] }), null);
  assert.equal(choosePeek({ ...viewport, width: 85 }), null);
  assert.equal(choosePeek({ ...viewport, size: 0 }), null);
});

test("어느 방향이든 아이디어, 상단 도구, 하단 독을 가리지 않는다", () => {
  const blocked = [rect(0, 0, 330, 70), rect(630, 0, 800, 70), dock,
    rect(17, 150, 138, 242), rect(692, 310, 810, 383)];
  const seen = new Set();
  for (let i = 0; i < 200; i++) {
    const values = [(i % 4) / 4, i / 200];
    const { edge, offset } = choosePeek({ ...viewport, blocked, random: () => values.shift() });
    seen.add(edge);
    const face = {
      top: rect(offset - 50, 0, offset + 50, 86),
      bottom: rect(offset - 50, 414, offset + 50, 500),
      left: rect(0, offset - 50, 86, offset + 50),
      right: rect(714, offset - 50, 800, offset + 50),
    }[edge];
    assert.ok(face.left >= 0 && face.top >= 0 && face.right <= 800 && face.bottom <= 500);
    for (const r of blocked) {
      assert.ok(face.right < r.left || face.left > r.right || face.bottom < r.top || face.top > r.bottom);
    }
  }
  assert.equal(seen.size, 4);
});
