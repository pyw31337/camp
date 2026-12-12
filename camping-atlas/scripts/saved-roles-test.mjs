// 마이페이지·비교 역할 회귀 테스트(2026-12-12 개편). 실행: node camping-atlas/scripts/saved-roles-test.mjs [URL]
// 하단 탭바: 찾기/지도/테마/비교/마이페이지(더보기·찜 탭 없음), 비교 숫자 뱃지만 표시.
// 찜은 마이페이지(me.html) 하위 — 옛 #/saved는 me.html로 보내고, 예약 오픈 알림(#/alerts)이 찜 기반으로 열린다.
// 비교(#/compare): 찜하지 않은 캠핑장도 검색해 바로 넣을 수 있고, 찜(mc-saved)은 건드리지 않는다.
const { chromium } = await import(process.env.PW_MODULE || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/#.*$/, "").replace(/\/?$/, "/");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const cat = await (await fetch(`${base}explore/data/campgrounds.lite.json`)).json();
const camps = cat.camps.slice(0, 7);
const ids = camps.map((c) => String(c.id));
for (const [w, h] of [[320, 740], [390, 844], [1366, 900]]) {
  const mob = w < 700, tag = String(w);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(mob ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route(/supabase\.co/, (r) => r.request().method() === "GET" ? r.continue() : r.abort());
  await page.goto(base); await page.waitForSelector(".card", { timeout: 30000 });
  await page.evaluate((ids) => { for (const k of Object.keys(localStorage)) if (/mc-(saved|pick)/.test(k)) localStorage.removeItem(k); localStorage.setItem("mc-saved", JSON.stringify(ids.slice(0, 3))); localStorage.setItem("mc-pick", JSON.stringify(ids.slice(0, 2))); }, ids);
  await page.reload(); await page.waitForSelector(".card", { timeout: 30000 });
  { // 하단 탭바 구성과 뱃지: 비교 숫자만, 찜 숫자 없음
    const nav = await page.evaluate(() => ({
      labels: [...document.querySelectorAll(".tabbar a")].map((a) => a.textContent.trim().replace(/\d+$/, "")),
      meHref: document.querySelector('.tabbar a[data-nav="me"]')?.getAttribute("href") || "",
      cmpHref: document.querySelector('.tabbar a[data-nav="compare"]')?.getAttribute("href") || "",
      badges: [...document.querySelectorAll("[data-pick-count]")].map((b) => b.hidden ? "" : b.textContent.trim()),
      savedBadges: document.querySelectorAll("[data-saved-count]").length,
      more: Boolean(document.querySelector("#tabMore")),
    }));
    if (nav.labels.join(",") !== "찾기,지도,테마,비교,마이페이지") fails.push(`${tag}탭바: ${nav.labels.join(",")}`);
    if (!nav.meHref.endsWith("me.html")) fails.push(`${tag}탭바: 마이페이지 링크 ${nav.meHref}`);
    if (!nav.cmpHref.endsWith("compare")) fails.push(`${tag}탭바: 비교 링크 ${nav.cmpHref}`);
    if (!nav.badges.length || nav.badges.some((t) => t !== "2")) fails.push(`${tag}메뉴: 비교 숫자 ${nav.badges.join(",")} (2여야 함)`);
    if (nav.savedBadges) fails.push(`${tag}메뉴: 찜 숫자 뱃지가 남아 있음`);
    if (nav.more) fails.push(`${tag}메뉴: 더보기 버튼이 남아 있음`);
  }
  // 비교: 찜하지 않은 캠핑장을 검색해 넣어도 찜은 그대로
  await page.goto(`${base}compare`); await page.waitForSelector("[data-cmp-search]", { timeout: 30000 });
  const target = camps[5];
  await page.fill("[data-cmp-search]", target.name);
  await page.waitForSelector(`.cmp-search-hit[data-pick="${target.id}"]`, { timeout: 10000 });
  await page.click(`.cmp-search-hit[data-pick="${target.id}"]`);
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ saved: JSON.parse(localStorage.getItem("mc-saved") || "[]"), pick: JSON.parse(localStorage.getItem("mc-pick") || "[]") }));
  if (!after.pick.includes(String(target.id))) fails.push(`${tag}비교: 검색으로 넣은 곳이 비교 후보에 없음`);
  if (after.saved.join(",") !== ids.slice(0, 3).join(",")) fails.push(`${tag}비교: 검색으로 넣기가 찜을 바꿈 ${after.saved.join(",")}`);
  const badge = await page.evaluate(() => [...document.querySelectorAll("[data-pick-count]")].map((b) => b.hidden ? "" : b.textContent.trim()));
  if (!badge.length || badge.some((t) => t !== String(after.pick.length))) fails.push(`${tag}비교: 뱃지 ${badge.join(",")} (후보 ${after.pick.length}곳)`);
  // 예약 오픈 알림 화면
  await page.goto(`${base}alerts`); await page.waitForTimeout(800);
  const alertsHead = await page.evaluate(() => document.querySelector("#view h1")?.textContent || "");
  if (!alertsHead.includes("예약 오픈")) fails.push(`${tag}알림: 제목 ${alertsHead}`);
  // 찜 기록의 ‘찜 목록 보기’는 마이페이지로
  await page.goto(`${base}saves-log`); await page.waitForTimeout(800);
  const logHref = await page.evaluate(() => [...document.querySelectorAll(".slog-links a")].find((a) => a.textContent.includes("찜 목록"))?.getAttribute("href") || "");
  if (!logHref.endsWith("me.html")) fails.push(`${tag}기록: 찜 목록 링크 ${logHref}`);
  const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (ov > 0) fails.push(`${tag}: 가로 넘침 ${ov}px`);
  if (errors.length) fails.push(`${tag}: pageerror ${errors[0]}`);
  // 옛 찜 주소는 마이페이지로 보낸다
  await page.goto(`${base}#/saved`);
  await page.waitForURL(/me\.html/, { timeout: 15000 }).catch(() => {});
  if (!page.url().includes("me.html")) fails.push(`${tag}찜: #/saved가 마이페이지로 가지 않음 ${page.url()}`);
  await ctx.close();
}
await browser.close();
if (fails.length) { console.error(fails.join("\n")); process.exit(1); }
console.log("saved-roles ok");
