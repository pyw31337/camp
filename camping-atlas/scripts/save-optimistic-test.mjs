// 찜 개인 저장 회귀 테스트(2026-12-12 개편: 공용 찜 → 이 기기 + 계정 좋아요).
// 운영 Supabase에는 절대 닿지 않는다: 모든 supabase.co 요청을 가짜 서버(메모리)로 받는다. 쓰기 금지 플래그(webdriver)는 이 테스트에서만 끈다.
//  1) 찜을 눌러도 공용 찜(shared_save) 요청이 전혀 없고, 하트는 즉시 켜지며 새로고침해도 유지된다.
//  2) 찜 해제는 비교 후보(mc-pick)를 건드리지 않고, 되돌리기로 찜이 복구된다.
//  3) 옛 대기 동작(mc-save-ops)을 만들지 않는다.
// 실행: node camping-atlas/scripts/save-optimistic-test.mjs [URL]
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
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const heartOf = (id) => page.$eval(`.card[data-id="${id}"] [data-save]`, (b) => b.classList.contains("on")).catch(() => null);
const ls = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "null"), k);
await page.goto(base, { waitUntil: "domcontentloaded" });
await page.waitForSelector(".card[data-id] [data-save]", { timeout: 30000 });
const id = await page.$eval(".card[data-id] [data-save]", (b) => b.dataset.save);
// 1) 찜: 공용 찜 요청 없음 + 즉시 반영 + 새로고침 유지
await page.click(`.card[data-id="${id}"] [data-save]`);
await page.waitForTimeout(800);
if (!(await heartOf(id))) fails.push("1: 누른 직후 하트가 켜지지 않음");
if (!((await ls("mc-saved")) || []).includes(id)) fails.push("1: 이 기기 찜(mc-saved)에 들어가지 않음");
await page.evaluate((id) => localStorage.setItem("mc-pick", JSON.stringify([id])), id);
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForSelector(`.card[data-id="${id}"] [data-save]`, { timeout: 30000 });
await page.waitForTimeout(2000);
if (!(await heartOf(id))) fails.push("1: 새로고침 뒤 하트가 꺼짐");
// 2) 비교 후보에 넣은 뒤 찜 해제해도 후보는 그대로, 되돌리면 찜 복구
await page.click(`.card[data-id="${id}"] [data-save]`);
await page.waitForTimeout(600);
if (await heartOf(id)) fails.push("2: 찜 해제 뒤에도 하트가 켜져 있음");
if (((await ls("mc-saved")) || []).includes(id)) fails.push("2: 찜 해제 뒤에도 mc-saved에 남음");
if (!((await ls("mc-pick")) || []).includes(id)) fails.push("2: 찜 해제가 비교 후보까지 지움");
await page.click("#toast [data-undo]");
await page.waitForTimeout(600);
if (!(await heartOf(id))) fails.push("2: 되돌리기 뒤 하트가 켜지지 않음");
if (!((await ls("mc-saved")) || []).includes(id)) fails.push("2: 되돌리기 뒤 mc-saved에 없음");
// 3) 공용 찜·대기 동작 흔적 없음
if (seen.some((s) => s.includes("shared_save"))) fails.push(`3: 공용 찜 요청이 감 ${seen.filter((s) => s.includes("shared_save")).join(", ")}`);
if (await ls("mc-save-ops")) fails.push("3: 옛 대기 동작(mc-save-ops)이 만들어짐");
if (errors.length) fails.push(`pageerror ${errors[0]}`);
await browser.close();
if (fails.length) { console.error(fails.join("\n")); process.exit(1); }
console.log("save-personal ok");
