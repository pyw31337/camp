// 비교 화면 회귀 테스트(2026-12-12 개편): 제목·설명·비교 배지, 예시 시작하기는 비교 후보만 채우고 찜은 건드리지 않음,
// 검색으로 캠핑장을 골라 비교에 넣기, ×는 비교에서만 빼기, 칩 하트로 찜 해제해도 비교 후보 유지, 되돌리기 토스트, 빈 화면.
// 실행: node camping-atlas/scripts/compare-search-test.mjs [URL]
const { chromium } = await import(process.env.PW_MODULE || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/#.*$/, "");
const shots = process.env.SHOTS_DIR || "";
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
for (const [w, h, tag] of [[1366, 900, "1366"], [390, 844, "390"]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(w < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => { if (!/_leaflet_pos/.test(e.message)) errs.push(e.message); });
  if (process.env.STUB_MEDIA !== "0") await page.route(/\/media\//, async (r) => { const x = await r.fetch().catch(() => null); return x && x.ok() ? r.fulfill({ response: x }) : r.fulfill({ status: 200, contentType: "image/png", body: png }); });
  const stored = (key) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } }, key);
  const saved = () => stored("mc-saved");
  const picked = () => stored("mc-pick");
  const cols = () => page.$$eval(".cmp-table thead th:not(.corner)", (t) => t.length);
  await page.goto(`${base}compare`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-sample], .cmp-table", { timeout: 30000 });
  // 빈 화면: 예시 안내 + 검색창, 제목은 ‘캠핑장 비교’
  if (!(await page.$("[data-cmp-empty]"))) fails.push(`${tag}: 비교 후보 0곳 빈 화면 없음`);
  if (!/캠핑장\s*비교/.test(await page.$eval(".cmp-page h1", (e) => e.textContent))) fails.push(`${tag}: 제목에 ‘캠핑장 비교’ 없음`);
  if (!(await page.$("[data-cmp-search]"))) fails.push(`${tag}: 비교 검색창 없음`);
  if (!/예시 비교 2곳/.test(await page.$eval("[data-cmp-count]", (e) => e.textContent))) fails.push(`${tag}: 빈 화면 설명이 ‘예시 비교 2곳’이 아님`);
  // 예시 시작하기: 비교 후보만 채우고 찜은 건드리지 않는다
  await page.click("[data-sample]");
  // route()는 비동기로 비교표를 다시 그린다. 데모 버튼이 사라진 뒤 새 표를 검사한다.
  await page.waitForSelector("[data-sample]", { state: "detached", timeout: 30000 });
  await page.waitForSelector(".cmp-table");
  const p0 = await picked(), s0 = await saved();
  if (p0.length < 4) fails.push(`${tag}: 예시 비교 후보 ${p0.length}곳`);
  if (s0.length) fails.push(`${tag}: 예시 시작하기가 찜까지 채움 ${s0.length}곳`);
  if (shots) await page.screenshot({ path: `${shots}/compare-${tag}.png` });
  const cols0 = await cols();
  if (cols0 !== p0.length) fails.push(`${tag}: 표 열 ${cols0} ≠ 비교 후보 ${p0.length}`);
  // 내비 배지: 비교 수만 표시하고 찜 숫자는 없다
  const badge = await page.$eval("[data-pick-count]", (e) => e.textContent.trim()).catch(() => "");
  if (badge !== String(p0.length)) fails.push(`${tag}: ‘비교’ 내비 숫자 ${badge} ≠ ${p0.length}`);
  if (await page.$("[data-saved-count]")) fails.push(`${tag}: ‘찜’ 내비 숫자 뱃지가 남아 있음`);
  if (!new RegExp(`${p0.length}\\s*곳 비교 중`).test(await page.$eval("[data-cmp-count]", (e) => e.textContent))) fails.push(`${tag}: 설명 숫자 미갱신`);
  // 표 열 머리에는 하트를 두지 않는다(표에서는 × 빼기만)
  if (await page.$(".cmp-table thead .heart")) fails.push(`${tag}: 표 열 머리에 찜 하트가 남음`);
  // × = 비교에서만 빼기
  const xid = await page.$eval(".cmp-table thead .ch-x", (b) => b.dataset.pick);
  const xname = await page.$eval(".cmp-table thead th:not(.corner) b", (e) => e.textContent.trim());
  await page.click(".cmp-table thead .ch-x"); await page.waitForTimeout(300);
  const p1 = await picked(), cols1 = await cols();
  if (p1.includes(xid) || p1.length !== p0.length - 1) fails.push(`${tag}: ×로 비교 후보가 안 빠짐`);
  if (cols1 !== cols0 - 1) fails.push(`${tag}: ×로 열이 안 빠짐 ${cols0}→${cols1}`);
  if ((await saved()).length) fails.push(`${tag}: ×가 찜을 건드림`);
  // 검색으로 다시 넣기: 뺀 캠핑장 이름을 검색해 결과에서 고른다
  await page.fill("[data-cmp-search]", xname);
  const hit = await page.waitForSelector(`.cmp-search-hit[data-pick="${xid}"]`, { timeout: 10000 }).catch(() => null);
  if (!hit) fails.push(`${tag}: 검색 결과에 뺀 캠핑장(${xname}) 없음`);
  else {
    await hit.click(); await page.waitForTimeout(300);
    const p2 = await picked(), cols2 = await cols();
    if (!p2.includes(xid) || p2.length !== p0.length) fails.push(`${tag}: 검색으로 비교에 다시 넣지 못함`);
    if (cols2 !== cols0) fails.push(`${tag}: 검색으로 넣은 뒤 열 수 ${cols2} ≠ ${cols0}`);
    if ((await saved()).length) fails.push(`${tag}: 검색으로 넣기가 찜을 건드림`);
  }
  // 칩 하트 = 찜 해제. 찜을 심어 picker 칩을 띄우고, 해제해도 비교 후보는 유지되는지 본다.
  const hid = String((await picked())[0]);
  await page.evaluate((id) => localStorage.setItem("mc-saved", JSON.stringify([id])), hid);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".picks .pick-wrap.on .heart.on", { timeout: 30000 });
  await page.click(`.picks .heart[data-save="${hid}"]`); await page.waitForTimeout(300);
  if ((await saved()).includes(hid)) fails.push(`${tag}: 칩 하트로 찜 해제 안 됨`);
  if (!(await picked()).includes(hid)) fails.push(`${tag}: 찜 해제가 비교 후보까지 지움`);
  if ((await cols()) !== cols0) fails.push(`${tag}: 찜 해제 후 표 열이 바뀜`);
  // 되돌리기
  const undo = await page.$("#toast [data-undo]");
  if (!undo) fails.push(`${tag}: 되돌리기 토스트 없음`);
  else {
    if (shots) await page.screenshot({ path: `${shots}/compare-undo-${tag}.png` });
    await undo.click(); await page.waitForTimeout(300);
    if (!(await saved()).includes(hid)) fails.push(`${tag}: 되돌리기 후 찜 복구 안 됨`);
  }
  if (errs.length) fails.push(`${tag} pageerror: ${errs.slice(0, 3).join(" | ")}`);
  await ctx.close();
}
await browser.close();
if (fails.length) { console.error("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("OK compare search");
