// 찜 개인 저장 회귀 테스트(2026-12-12 개편: 공용 찜 → 이 기기 + 계정 좋아요).
// 운영 Supabase에는 절대 닿지 않는다: 모든 supabase.co 요청을 가짜 서버(메모리)로 받는다. 쓰기 금지 플래그(webdriver)는 이 테스트에서만 끈다.
//  1) 찜을 눌러도 공용 찜(shared_save) 요청이 전혀 없고, 하트는 즉시 켜지며 새로고침해도 유지된다.
//  2) 찜 해제는 비교 후보(mc-pick)를 건드리지 않고, 되돌리기로 찜이 복구된다.
//  3) 옛 대기 동작(mc-save-ops)을 만들지 않는다.
// 실행: node camping-atlas/scripts/save-optimistic-test.mjs [URL]
//
// ⚠️ 2026-12-14 수정(PR #1368이 이 검사 때문에 막힘) — 앱 동작은 그대로 두고 '재는 시점'만 바로잡았다.
//  · 홈은 요약(home.json)을 먼저 그리고 목록이 오면 #view를 통째로 다시 그린다(2026-12-13 첫 진입 개편).
//    그 두 번째 렌더 전에 집은 카드는 곧 교체·소멸해, 느린 러너에서는 30초 대기 끝에 '카드가 사라졌다'로 실패했다.
//    → 목록 도착(.home-feed-wait 사라짐)까지 기다린 뒤 잰다.
//  · CI 정적 서버엔 사진(media/)이 없다. 카드는 사진이 모두 깨지면 카드째 지워진다(rail-swipe-test가 스텁을 두는 이유와 같다).
//    → 없는 사진은 PNG로 대신한다.
//  · 찜한 캠핑장은 '내 취향'과 테마 줄에 함께 서서 같은 카드가 2개 이상 생긴다(중복 selector → strict 위반·엉뚱한 노드 클릭).
//    → 화면에 보이는 카드 하나를 골라누르고, 다시 그려져도 놓치지 않게 잠깐씩 다시 확인한다.
const { chromium } = await import(process.env.PW_MODULE || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/#.*$/, "").replace(/\/?$/, "/");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const seen = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => { globalThis.__LETS_CAMP_QUALITY_SEED = "save-optimistic"; });
await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }); });
await ctx.route(/supabase\.co\//, async (r) => {
  const req = r.request(), url = new URL(req.url());
  seen.push(`${req.method()} ${url.pathname}`);
  const json = (body, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
  return req.method() === "GET" ? json([]) : json({}, 201);
});
// CI 정적 서버엔 사진(media/)이 없다. 사진이 모두 깨지면 카드가 지워져 찜 버튼도 사라지므로, 없는 사진은 PNG로 대신한다.
{
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  await ctx.route(/\/media\//, async (route) => {
    const r = await route.fetch().catch(() => null);
    if (r && r.ok()) return route.fulfill({ response: r });
    return route.fulfill({ status: 200, contentType: "image/png", body: png });
  });
}
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
// 찜한 캠핑장은 여러 줄에 함께 설 수 있다 → 화면에 보이는 카드 하나를 고른다(중복 selector로 실패하지 않게).
const heartSel = (id) => `.card[data-id="${id}"] [data-save]:visible`;
const heart = (id) => page.locator(heartSel(id)).first();
const heartOf = (id) => page.$eval(`.card[data-id="${id}"] [data-save]`, (b) => b.classList.contains("on")).catch(() => null);
const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), k);
// 홈은 요약(home.json) → 목록 도착 시 다시 그린다. 두 번째 렌더가 끝난 화면에서 잰다.
const waitHomeSettled = async () => {
  await page.waitForFunction(() => !document.querySelector(".home-feed-wait"), null, { timeout: 90000 }).catch(() => {});
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))).catch(() => {});
  await page.waitForTimeout(400);
};
// 다시 그려지는 중에 집어도 놓치지 않도록, 보이는 하트가 나타날 때까지 잠깐씩 다시 확인한다.
const waitHeart = async (id, ms = 30000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const loc = heart(id);
    if ((await loc.count()) && (await loc.isVisible().catch(() => false))) return true;
    await page.waitForTimeout(250);
  }
  return false;
};
await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".card[data-id] [data-save]", { timeout: 30000 });
await waitHomeSettled();
const firstHeart = page.locator(".card[data-id] [data-save]:visible").first();
await firstHeart.waitFor({ state: "visible", timeout: 30000 });
const id = await firstHeart.evaluate((b) => b.dataset.save);
// 1) 찜: 공용 찜 요청 없음 + 즉시 반영 + 새로고침 유지
await heart(id).click();
await page.waitForTimeout(800);
if (!(await heartOf(id))) fails.push("1: 누른 직후 하트가 켜지지 않음");
if (!((await ls("mc-saved")) || []).includes(id)) fails.push("1: 이 기기 찜(mc-saved)에 들어가지 않음");
await page.evaluate((id) => localStorage.setItem("mc-pick", JSON.stringify([id])), id);
await page.reload({ waitUntil: "domcontentloaded" });
await waitHomeSettled();
if (!(await waitHeart(id))) fails.push(`1: 새로고침 뒤 카드(${id})의 찜 버튼이 보이지 않음`);
else {
  await page.waitForTimeout(1200);
  if (!(await heartOf(id))) fails.push("1: 새로고침 뒤 하트가 꺼짐");
  // 2) 비교 후보에 넣은 뒤 찜 해제해도 후보는 그대로, 되돌리면 찜 복구
  await heart(id).click();
  await page.waitForTimeout(600);
  if (await heartOf(id)) fails.push("2: 찜 해제 뒤에도 하트가 켜져 있음");
  if (((await ls("mc-saved")) || []).includes(id)) fails.push("2: 찜 해제 뒤에도 mc-saved에 남음");
  if (!((await ls("mc-pick")) || []).includes(id)) fails.push("2: 찜 해제가 비교 후보까지 지움");
  await page.click("#toast [data-undo]");
  await page.waitForTimeout(600);
  if (!(await heartOf(id))) fails.push("2: 되돌리기 뒤 하트가 켜지지 않음");
  if (!((await ls("mc-saved")) || []).includes(id)) fails.push("2: 되돌리기 뒤 mc-saved에 없음");
}
// 3) 공용 찜·대기 동작 흔적 없음
if (seen.some((s) => s.includes("shared_save"))) fails.push(`3: 공용 찜 요청이 감 ${seen.filter((s) => s.includes("shared_save")).join(", ")}`);
if (await ls("mc-save-ops")) fails.push("3: 옛 대기 동작(mc-save-ops)이 만들어짐");
if (errors.length) fails.push(`pageerror ${errors[0]}`);
await browser.close();
if (fails.length) { console.error(fails.join("\n")); process.exit(1); }
console.log("save-personal ok");
