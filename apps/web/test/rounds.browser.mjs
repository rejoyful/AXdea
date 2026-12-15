// 로컬 웹 서버와 Playwright가 있는 환경에서 node test/rounds.browser.mjs
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const base = new URL(process.env.AXDEA_TEST_URL || "http://127.0.0.1:5114");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "로컬 서버만 허용합니다.");

const first = "기획 모임", other = "시안 리뷰", empty = "빈 모임";
const ideas = [first, other].map((round, i) => ({
  id: `sample-${i}`, title: `예시 ${i}`, author: "테스트 작성자", round,
  category: "etc", color: "#6cc2ab", avatar_style: "bottts", avatar_seed: String(i),
}));
let active = first, concurrentChange = null;
const writes = [], errors = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});

try {
  const page = await browser.newPage({ serviceWorkers: "block" });
  page.setDefaultTimeout(6000);
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => localStorage.setItem("axdea_name", "테스트 멤버"));
  await page.route("**/*", route => {
    const req = route.request(), url = new URL(req.url());
    if (url.origin !== base.origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const reply = (json, status = 200) => route.fulfill({ json, status });
    const path = `${req.method()} ${url.pathname}`;
    switch (path) {
      case "GET /api/health": return reply({ ok: true });
      case "GET /api/counts": return reply({});
      case "GET /api/ideas": return reply(ideas.filter(i => i.round === url.searchParams.get("round")));
      case "GET /api/rounds": return reply(ideas.map(({ round }) => ({ round, count: 1 })));
      case "GET /api/state/active_round": return reply({ value: active });
      case "PUT /api/state/active_round": {
        const body = req.postDataJSON();
        writes.push(body);
        if (concurrentChange) { active = concurrentChange; concurrentChange = null; }
        if (body.expectedActive !== active) return reply({ error: "다른 멤버가 현재 라운드를 변경했어요." }, 409);
        active = body.value;
        return reply({ ok: true });
      }
      default:
        errors.push(path);
        return reply({ error: path }, 404);
    }
  });

  const card = name => page.locator(`#archive-items .round-card[data-round="${name}"]`);
  async function checkBoard(name, readOnly = false) {
    await page.locator("#archive-modal").waitFor({ state: "hidden" });
    const title = page.locator("#mq-track").filter({ hasText: name });
    await title.waitFor();
    assert.equal((await title.textContent()).trim(), name);
    assert.equal(await page.locator("#fab").isVisible(), !readOnly);
    assert.equal(await page.locator("#mq-return").isVisible(), readOnly);
    assert.equal(await page.locator("#compose-modal").isVisible(), false);
  }
  async function choose(name) {
    await page.click("#archive-btn");
    await card(name).locator(".round-activate").click();
    await page.locator("#round-dialog[open]").waitFor();
  }

  await page.goto(base.href);
  await page.evaluate((rounds) => localStorage.setItem("axdea_split", JSON.stringify({ mode: true, rounds })), [first, empty]);
  await page.reload();
  await checkBoard(first);
  await page.click("#archive-btn");
  await card(other).locator(".round-view").waitFor();
  assert.equal(await card(first).locator(".round-activate").count(), 0);
  assert.equal(await page.locator("#archive-items .round-del").count(), 0);
  await card(other).locator(".round-view").click();
  await checkBoard(other, true);
  await page.click("#mq-return");
  await checkBoard(first);
  await choose(other);
  await page.click("#round-cancel");
  await page.click("#archive-close");
  await checkBoard(first);
  assert.equal(writes.length, 0, "열람과 취소는 팀 전체 상태를 변경하지 않습니다.");

  await page.click("#new-round-btn");
  await page.fill("#round-input", other);
  await page.click("#round-confirm");
  await page.locator("#round-error").waitFor();
  assert.equal(writes.length, 0, "이미 있는 라운드를 새로 시작할 수 없습니다.");
  await page.fill("#round-input", empty);
  await page.click("#round-confirm");
  await checkBoard(empty);
  assert.deepEqual(writes, [{ mode: "create", value: empty, expectedActive: first }]);

  await page.setViewportSize({ width: 360, height: 780 });
  await choose(first);
  await page.click("#round-confirm");
  await checkBoard(first);
  assert.deepEqual(writes[1], { mode: "activate", value: first, expectedActive: empty });
  await page.reload();
  await checkBoard(first);
  await page.click("#archive-btn");
  await card(first).waitFor();
  assert.equal(await card(empty).count(), 0, "전환 후 빈 라운드가 남지 않습니다.");

  // 확인 창이 열린 사이 다른 멤버가 먼저 새 라운드를 시작한 경우
  await card(other).locator(".round-activate").click();
  await page.locator("#round-dialog[open]").waitFor();
  concurrentChange = "다른 멤버의 모임";
  await page.click("#round-confirm");
  await page.locator("#round-error").waitFor();
  assert.equal(active, "다른 멤버의 모임");
  assert.equal(writes.length, 3);
  assert.deepEqual(errors, []);
  console.log("라운드 열람, 취소, 중복 방지, 생성, 모바일 복구, 동시 변경 검증 통과");
} finally {
  await browser.close();
}
