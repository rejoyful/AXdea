// 로컬 앱에서 실행한다. API와 캐릭터 이미지는 모두 테스트 데이터로 대체한다.
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { chromium, errors } = createRequire(import.meta.url)("playwright");
const base = new URL(process.env.AXDEA_TEST_URL || "http://127.0.0.1:5114");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(base.hostname), "로컬 서버만 허용합니다.");
const round = "캐릭터 테스트";
const responses = {
  "/api/health": { ok: true },
  "/api/state/active_round": { value: round },
  "/api/rounds": [{ round, count: 1 }],
  "/api/counts": {},
  "/api/ideas": [{
    id: "sample", round, title: "예시", author: "테스트", category: "etc",
    color: "#6cc2ab", avatar_style: "bottts", avatar_seed: "guest",
  }],
};
const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="38" fill="orange"/></svg>';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  const page = await browser.newPage({ serviceWorkers: "block", reducedMotion: "no-preference" });
  const failures = [];
  page.on("pageerror", e => failures.push(e.message));
  await page.addInitScript(() => localStorage.setItem("axdea_name", "테스트 멤버"));
  await page.route("**/*", route => {
    const request = route.request(), url = new URL(request.url());
    if (url.hostname === "api.dicebear.com") {
      return route.fulfill({ contentType: "image/svg+xml", body: svg, headers: { "access-control-allow-origin": "*" } });
    }
    if (url.origin !== base.origin) return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.continue();
    if (request.method() === "GET" && responses[url.pathname]) return route.fulfill({ json: responses[url.pathname] });
    failures.push(url.pathname);
    return route.abort();
  });

  const guest = page.locator("#peek-layer .peek-guest");
  async function openBoard() {
    await page.goto(base.href);
    await page.locator(".char").waitFor({ timeout: 6000 });
    assert.equal(await page.locator("#cats, .cat").count(), 0);
    assert.equal(await page.locator("#peek-layer").count(), 1);
  }
  async function expectPeek() {
    await page.waitForFunction(() => {
      const rect = document.querySelector("#peek-layer .peek-guest")?.getBoundingClientRect();
      return rect && Math.min(rect.right, innerWidth) - Math.max(rect.left, 0) > 12
        && Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0) > 12;
    }, null, { timeout: 9000 });
    assert.match(await guest.getAttribute("data-edge"), /^(top|bottom|left|right)$/);
    assert.equal(await guest.evaluate(el => getComputedStyle(el).pointerEvents), "none");
  }

  // 빈자리가 늦게 생겨도 첫 손님을 건너뛰거나 이미지를 다시 받지 않는다.
  const prepared = page.waitForResponse((res) => res.url().includes("eyes=hearts"));
  await openBoard();
  await page.evaluate(() => {
    const blocker = document.createElement("div");
    blocker.id = "block-peeks";
    blocker.className = "demo-banner";
    blocker.style.cssText = "position:fixed; inset:0; transform:none; width:100vw; max-width:none";
    document.body.append(blocker);
  });
  await prepared;
  await page.waitForTimeout(450);
  assert.equal(await guest.count(), 0);
  await page.locator("#block-peeks").evaluate((el) => el.remove());
  await expectPeek();
  const urls = (await guest.locator(".peek-frame").evaluateAll((imgs) => imgs.map((i) => i.src))).map((src) => new URL(src));
  assert.equal(urls.length, 3);
  assert.ok(urls.every((url) => url.pathname.endsWith("/bottts/svg") && url.searchParams.get("seed") === "guest"));
  assert.equal(new Set(urls.map((url) => url.searchParams.get("eyes"))).size, 3);
  await guest.waitFor({ state: "detached", timeout: 8500 });
  await openBoard();
  await expectPeek();
  await page.click("#motion-btn");
  await guest.waitFor({ state: "hidden", timeout: 600 });
  await page.evaluate(() => localStorage.removeItem("axdea_paused"));
  await page.setViewportSize({ width: 375, height: 812 });
  await openBoard();
  await expectPeek();
  await page.click("#archive-btn");
  await page.locator("#archive-modal").waitFor({ timeout: 2000 });
  await guest.waitFor({ state: "hidden", timeout: 600 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openBoard();
  await assert.rejects(guest.waitFor({ state: "visible", timeout: 5500 }), errors.TimeoutError);
  assert.deepEqual(failures, []);
  console.log("가장자리 등장·퇴장, 클릭 통과, 일시정지, 모바일, 모달, 동작 줄이기 검증 통과");
} finally {
  await browser.close();
}
