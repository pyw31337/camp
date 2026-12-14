// 홈 가로 레일(실시간 인기·곧 오픈·긍정 후기·테마 줄 등) 드래그/스와이프 회귀 테스트.
// ⚠️ 이 테스트가 실패하면 병합 금지. 레일/캐러셀 드래그 코드(.rail, .car-track, initDraggableRails, initCarousels)를
//    고친 에이전트는 반드시 로컬에서 실행: node camping-atlas/scripts/rail-swipe-test.mjs [URL]
// 검사: 1366 마우스 드래그, 390 터치 스와이프(카드 본문/썸네일), 세로 스와이프 통과, 탭하면 카드 열림, pageerror 0.
const pwPath = process.env.PW_MODULE || "playwright";
const { chromium } = await import(pwPath);
const url = process.argv[2] || "http://127.0.0.1:8765/";
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const MAX_RAILS = Number(process.env.MAX_RAILS || 6);

async function setup(mode) {
  const ctx = await browser.newContext(mode === "touch"
    ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  // CI 정적 서버엔 사진(media/)이 없다. 깨진 사진은 카드에서 지워져 레일이 비므로, 없는 사진은 회색 PNG로 대신한다.
  if (process.env.STUB_MEDIA !== "0") {
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
    await page.route(/\/media\//, async (route) => {
      const r = await route.fetch().catch(() => null);
      if (r && r.ok()) return route.fulfill({ response: r });
      return route.fulfill({ status: 200, contentType: "image/png", body: png });
    });
  }
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForSelector(".rail .card, .rail .tr-card, .rail .review-pick", { timeout: 60000 });
  await waitHomeSettled(page);
  const cdp = mode === "touch" ? await ctx.newCDPSession(page) : null;
  return { ctx, page, errs, cdp };
}
// 홈은 요약(home.json)으로 먼저 그리고 목록이 오면 #view를 통째로 다시 그린다(2026-12-13 첫 진입 개편).
// 두 번째 렌더 전에 제스처를 재면 그 사이 카드 노드가 교체되어 스와이프가 사라진다
// (2026-12-14 PR #1368 막힘: '겨울 캠핑 664 썸네일 무반응'·'레일 카드를 눌러도 안 열림').
// 목록이 도착해 요약 자리(.home-feed-wait)가 사라지고 화면이 한 번 더 그려진 뒤에 잰다.
async function waitHomeSettled(page) {
  await page.waitForFunction(() => !document.querySelector(".home-feed-wait"), null, { timeout: 90000 });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(400);
}
// 줄을 화면 가운데로 옮기면 홈의 ‘게으른 테마 줄’(data-lazy-row)이 그때 카드로 채워지며 위쪽 높이가 바뀐다.
// 좌표를 잰 뒤 레이아웃이 밀리면 제스처가 다른 곳에 떨어져 '아무것도 안 움직임'이 된다 → 높이·스크롤이 멎을 때까지 기다린다.
async function waitLayoutStable(page) {
  let prev = "";
  for (let i = 0; i < 25; i++) {
    const sig = await page.evaluate(() => [Math.round(window.scrollY), document.body.scrollHeight, document.querySelectorAll("[data-lazy-row]").length].join(":"));
    if (sig === prev) return;
    prev = sig;
    await page.waitForTimeout(150);
  }
}
async function touchSwipe(page, cdp, x, y, dx, dy) {
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let k = 1; k <= 12; k++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * k) / 12, y: y + (dy * k) / 12 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(500);
}
async function mouseDrag(page, x, y, dx) {
  await page.mouse.move(x, y); await page.mouse.down();
  for (let k = 1; k <= 12; k++) await page.mouse.move(x + (dx * k) / 12, y);
  await page.mouse.up(); await page.waitForTimeout(500);
}
// 레일 안 첫 카드에서 '본문'(썸네일 아닌 곳)과 '썸네일' 좌표를 찾는다.
async function points(rail) {
  return rail.evaluate((r) => {
    const rb = r.getBoundingClientRect();
    const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 10 && b.left >= rb.left - 2 && b.left < rb.right - 40; };
    const items = [...r.children].filter(vis);
    const it = items.find((el) => el.querySelector(".card-hit, a[href]")) || items[0] || r.children[0];
    if (!it) return null;
    const ib = it.getBoundingClientRect();
    const body = it.querySelector(".card-body, .taste-setup-body, .tr-body, .rp-body, .mi-body") || null;
    const bb = body ? body.getBoundingClientRect() : null;
    const multi = it.querySelector(".car-multi .car-track");
    const thumb = multi || it.querySelector(".car, .tr-ph, img");
    const tb = thumb ? thumb.getBoundingClientRect() : null;
    const bodyPt = bb && bb.height > 8 ? { x: Math.min(bb.left + bb.width * 0.8, rb.right - 20), y: bb.top + Math.min(bb.height / 2, 30) }
      : { x: Math.min(ib.left + ib.width * 0.8, rb.right - 20), y: ib.bottom - Math.min(ib.height * 0.2, 20) };
    // 잰 자리가 그 카드 위가 아니면(취향 설정 안내처럼 카드가 아닌 블록, 화면 밖으로 밀린 줄) 이 레일은 건너뛴다.
    // 엉뚱한 곳을 끌어 '제스처가 안 먹힌다'고 오판하지 않게 한다.
    const hit = document.elementFromPoint(bodyPt.x, bodyPt.y);
    if (!hit || !(it === hit || it.contains(hit))) return null;
    // 사진이 아직 없거나(지워진 사진) 크기가 0이면 썸네일 검사를 건너뛴다(좌표 0,0을 끌지 않게).
    const usableThumb = tb && tb.width > 8 && tb.height > 8;
    // 누르기 검사용 좌표: 카드 링크(.card-hit)가 실제로 덮고 있는 자리를 고른다.
    // 카드 안에도 지도·VR 같은 다른 링크가 얹혀 있어, 아무 데나 누르면 그 링크로 새 탭이 열려 '안 열림'으로 오판한다.
    const tapPt = (() => {
      const cand = [];
      for (const fy of [0.5, 0.35, 0.65, 0.8]) for (const fx of [0.35, 0.5, 0.2, 0.7, 0.8]) cand.push([ib.left + ib.width * fx, bb ? bb.top + bb.height * fy : ib.top + ib.height * fy]);
      for (const [x, y] of cand) {
        const el = document.elementFromPoint(Math.min(x, rb.right - 12), y);
        const a = el?.closest("a[href]");
        // 앱 안에서 열리는 링크만(지도·VR 같은 바깥 링크를 눌러 새 탭이 열리면 '안 열림'으로 오판한다).
        if (a && !/^(https?:|#|mailto:|tel:)/i.test(a.getAttribute("href") || "")) return { x: Math.min(x, rb.right - 12), y };
      }
      return null;
    })();
    return { body: bodyPt, tap: tapPt, thumb: usableThumb ? { x: Math.min(tb.left + tb.width * 0.7, rb.right - 20), y: tb.top + tb.height / 2, multi: !!multi } : null };
  });
}

for (const mode of ["mouse", "touch"]) {
  const { ctx, page, errs, cdp } = await setup(mode);
  const ids = await page.$$eval(".rail", (rs) => rs.map((r, i) => { r.dataset.rt = i; return r.scrollWidth - r.clientWidth > 40 && r.children.length > 1 && r.querySelector("a[href]") ? i : -1; }).filter((i) => i >= 0));
  if (!ids.length) fails.push(`${mode}: 스크롤 가능한 홈 레일이 없음`);
  let tested = 0, verticalDone = false;
  for (const i of ids.slice(0, MAX_RAILS)) {
    const rail = page.locator(`.rail[data-rt="${i}"]`);
    await rail.evaluate((r) => r.scrollIntoView({ block: "center" }));
    await waitLayoutStable(page);
    await rail.evaluate((r) => { r.scrollLeft = 0; r.querySelectorAll(".car-track").forEach((t) => (t.scrollLeft = 0)); });
    await page.waitForTimeout(200);
    await waitLayoutStable(page);
    const name = await rail.evaluate((r) => (r.closest("section")?.querySelector("h2,h3")?.textContent || `rail#${r.dataset.rt}`).trim().slice(0, 16));
    const p = await points(rail);
    if (!p) continue;
    tested++;
    if (process.env.DEBUG) console.log(name, JSON.stringify(p), await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + "." + e.className : "none"; }, [p.body.x, p.body.y]));
    // 1) 카드 본문에서 가로로 끌기 → 레일이 움직여야 함
    if (mode === "mouse") await mouseDrag(page, p.body.x, p.body.y, -260);
    else await touchSwipe(page, cdp, p.body.x, p.body.y, -220, 0);
    const s1 = await rail.evaluate((r) => r.scrollLeft);
    if (s1 < 30) fails.push(`${mode} ${name}: 카드 본문 가로 ${mode === "mouse" ? "드래그" : "스와이프"}로 레일이 안 움직임(scrollLeft=${s1})`);
    // 2) 썸네일에서 끌기 → 레일이나 썸네일 둘 중 하나는 반드시 움직여야 함(제스처가 먹히면 안 됨)
    if (p.thumb) {
      await rail.evaluate((r) => { r.scrollLeft = 0; r.querySelectorAll(".car-track").forEach((t) => (t.scrollLeft = 0)); });
      await page.waitForTimeout(150);
      const p2 = await points(rail);
      if (!p2 || !p2.thumb) continue;
      if (process.env.DEBUG) console.log("thumb", name, JSON.stringify(p2.thumb), await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? e.tagName + "." + e.className + " < " + e.parentElement?.className : "none"; }, [p2.thumb.x, p2.thumb.y]));
      if (mode === "mouse") await mouseDrag(page, p2.thumb.x, p2.thumb.y, -200);
      else await touchSwipe(page, cdp, p2.thumb.x, p2.thumb.y, -200, 0);
      // 사진이 여러 장(넘길 사진이 있는 트랙)이면 썸네일이 넘어가도 되고, 한 장이면 레일이 넘어가야 한다.
      // (카드 사진은 hover/터치 때 여러 장으로 채워질 수 있어서 제스처 뒤에 다시 판단)
      const r2 = await rail.evaluate((r) => {
        const tracks = [...r.querySelectorAll(".car-track")];
        return { rail: r.scrollLeft, track: Math.max(0, ...tracks.map((t) => t.scrollLeft)), multi: tracks.some((t) => t.scrollWidth - t.clientWidth > 20) };
      });
      const moved = r2.rail + (r2.multi ? r2.track : 0);
      if (moved < 30) fails.push(`${mode} ${name}: 썸네일(${r2.multi ? "여러 장" : "한 장"}) 위 가로 제스처가 ${r2.multi ? "아무것도" : "레일을"} 안 움직임`);
    }
    // 3) 세로 스와이프는 페이지를 내려야 함(레일이 막으면 안 됨)
    if (mode === "touch" && !verticalDone) {
      verticalDone = true;
      const p3 = await points(rail);
      if (!p3) continue;
      const y0 = await page.evaluate(() => window.scrollY);
      await touchSwipe(page, cdp, p3.body.x, p3.body.y, 0, -250);
      const y1 = await page.evaluate(() => window.scrollY);
      if (y1 - y0 < 50) fails.push(`touch ${name}: 레일 위 세로 스와이프가 막힘(scrollY ${y0}→${y1})`);
    }
    console.log(`${mode} ok? ${name} scrollLeft=${s1}`);
  }
  // 3-b) 공통 로그인 SDK(lets-auth.js)는 <html data-theme="light"> 를 쓴다. 그 속성을 테마 칩으로
  //      오인하면 빈 곳을 눌러도 홈이 다시 그려지며 아래 레일들이 사라진다(t57, 2026-12-10).
  {
    const before = await page.$$eval(".rail[data-rt]", (rs) => rs.length);
    const pt = await page.evaluate(() => {
      const v = document.querySelector("#view") || document.body;
      const b = v.getBoundingClientRect();
      for (let y = Math.max(b.top, 0) + 6; y < Math.min(b.bottom, innerHeight) - 6; y += 11) {
        for (let x = Math.max(b.left, 0) + 6; x < Math.min(b.right, innerWidth) - 6; x += 43) {
          const el = document.elementFromPoint(x, y);
          if (!el || el.closest("a,button,input,select,textarea,.rail,.car,header,[data-href]")) continue;
          return { x, y };
        }
      }
      return null;
    });
    if (pt) {
      if (mode === "touch") await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
      await page.waitForTimeout(500);
      const after = await page.$$eval(".rail[data-rt]", (rs) => rs.length);
      if (after < before) fails.push(`${mode}: 빈 곳을 누르면 홈이 다시 그려짐(레일 표시 ${before}→${after})`);
    }
  }
  // 4) 끌지 않고 누르면 카드가 열려야 함 — 누를 카드가 있는 레일을 앞에서부터 찾아 한 번만 누른다.
  {
    let tapped = false;
    for (const i of ids.slice(0, MAX_RAILS)) {
      const first = page.locator(`.rail[data-rt="${i}"]`);
      await first.evaluate((r) => r.scrollIntoView({ block: "center" }));
      await waitLayoutStable(page);
      await first.evaluate((r) => (r.scrollLeft = 0));
      await page.waitForTimeout(300);
      await waitLayoutStable(page);
      const p4 = await points(first);
      if (!p4 || !p4.tap) continue;
      const h0 = await page.evaluate(() => location.pathname + location.search);
      if (mode === "touch") await page.touchscreen.tap(p4.tap.x, p4.tap.y); else await page.mouse.click(p4.tap.x, p4.tap.y);
      await page.waitForTimeout(800);
      const h1 = await page.evaluate(() => location.pathname + location.search);
      if (h1 === h0) fails.push(`${mode}: 레일 카드를 눌러도 열리지 않음`);
      tapped = true;
      break;
    }
    if (!tapped) fails.push(`${mode}: 누를 수 있는 레일 카드가 없음`);
  }
  if (tested < Math.min(3, ids.length)) fails.push(`${mode}: 레일 테스트 수 부족(${tested})`);
  if (errs.length) fails.push(`${mode}: pageerror ${[...new Set(errs)].join(" | ")}`);
  await ctx.close();
}
await browser.close();
if (fails.length) { console.error("RAIL SWIPE TEST FAILED\n- " + fails.join("\n- ")); process.exit(1); }
console.log("RAIL SWIPE TEST PASSED");
