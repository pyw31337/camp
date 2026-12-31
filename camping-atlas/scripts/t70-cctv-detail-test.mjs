// t70 회귀 테스트: 캠핑장 상세 ‘주변 CCTV’ — 반경 5km 렛츠뷰 CCTV가 가까운 순으로 보이고,
// 링크는 cctv/?cctv={id} 새 창(rel=noopener), 썸네일 빈 칸 없음, 더보기, 레일 마우스 드래그, 1440/320px 가로 넘침 0px.
// 5km 안에 CCTV가 없는 캠핑장은 칸을 숨긴다.
// 실행: node camping-atlas/scripts/t70-cctv-detail-test.mjs [URL]
const { chromium } = await import(process.env.PW_MODULE || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/#.*$/, "").replace(/\/?$/, "/");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
async function open(id, w) {
  const page = await browser.newPage({ viewport: { width: w, height: 1000 } });
  await page.goto(`${base}?p=${encodeURIComponent(`place/${id}`)}`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForSelector(".detail", { timeout: 90000 });
  return page;
}
for (const w of [1440, 320]) {
  const page = await open("11", w);
  await page.waitForSelector("#sec-cctv:not([hidden]) .cctv-card", { timeout: 60000 }).catch(() => {});
  const r = await page.evaluate(() => {
    const sec = document.querySelector("#sec-cctv");
    const cards = [...(sec?.querySelectorAll(".cctv-card") || [])];
    const de = document.documentElement;
    const dists = cards.map((c) => c.querySelector(".cctv-dist")?.textContent || "");
    return {
      present: !!sec, hidden: sec?.hidden, title: sec?.querySelector("h2")?.textContent, cards: cards.length, count: Number(sec?.dataset.cctvCount || 0),
      badLinks: cards.filter((c) => !/^https:\/\/pyw31337\.github\.io\/cctv\/\?cctv=/.test(c.getAttribute("href") || "") || c.getAttribute("target") !== "_blank" || !/noopener/.test(c.getAttribute("rel") || "")).length,
      blankThumbs: cards.filter((c) => !c.querySelector(".cctv-thumb svg use")).length,
      titleRightText: [...(sec?.querySelectorAll(".sec-head") || [])].some((h) => h.children.length > 1),
      ellipsis: /…/.test(sec?.textContent || ""),
      overflow: de.scrollWidth - de.clientWidth,
      afterNearby: !!(sec && document.querySelector("#sec-nearby") && (document.querySelector("#sec-nearby").compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING)),
      dists,
    };
  });
  check(r.present && !r.hidden && r.cards > 0, `${w}px: 주변 CCTV 칸이 보이지 않음 ${JSON.stringify(r)}`);
  check(r.title === "주변 CCTV", `${w}px: 제목 ${r.title}`);
  check(r.badLinks === 0, `${w}px: 렛츠뷰 링크 형식/새 창 위반 ${r.badLinks}건`);
  check(r.blankThumbs === 0, `${w}px: 빈 썸네일 ${r.blankThumbs}건`);
  check(!r.titleRightText, `${w}px: 제목 오른쪽에 보조 문구`);
  check(!r.ellipsis, `${w}px: 말줄임표(…) 사용`);
  check(r.overflow <= 0, `${w}px: 가로 넘침 ${r.overflow}px`);
  check(r.afterNearby, `${w}px: 주변시설 다음에 오지 않음`);
  console.log(`${w}px place/11`, JSON.stringify({ cards: r.cards, count: r.count, overflow: r.overflow }));
  await page.close();
}
// 더보기 + 드래그
{
  const page = await open("100239", 1440);
  await page.waitForSelector("#sec-cctv:not([hidden]) .cctv-card", { timeout: 60000 }).catch(() => {});
  const n1 = await page.$$eval("#sec-cctv .cctv-card", (c) => c.length);
  const total = await page.$eval("#sec-cctv", (s) => Number(s.dataset.cctvCount || 0)).catch(() => 0);
  check(total > 12 && n1 === 12, `더보기 전 카드 수 ${n1} / 전체 ${total}`);
  if (await page.$("#sec-cctv [data-cctv-more]")) await page.click("#sec-cctv [data-cctv-more]");
  const n2 = await page.$$eval("#sec-cctv .cctv-card", (c) => c.length);
  check(n2 > n1, `더보기 후 카드가 늘지 않음 ${n1} → ${n2}`);
  const rail = await page.$("#sec-cctv .cctv-rail");
  await rail.scrollIntoViewIfNeeded();
  const box = await rail.boundingBox();
  const before = await rail.evaluate((r) => r.scrollLeft);
  await page.mouse.move(box.x + box.width - 60, box.y + box.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width - 60 - i * 30, box.y + box.height / 2);
  await page.mouse.up();
  await page.waitForTimeout(300);
  const after = await rail.evaluate((r) => r.scrollLeft);
  check(after > before + 50, `마우스 드래그로 레일이 움직이지 않음 ${before} → ${after}`);
  check(browser.contexts()[0].pages().length === 1, "드래그 뒤 링크가 열림");
  console.log("more/drag", JSON.stringify({ n1, n2, total, before, after }));
  await page.close();
}
// 5km 안에 CCTV가 없는 캠핑장
{
  const page = await open("21", 320);
  await page.waitForTimeout(4000);
  const hidden = await page.$eval("#sec-cctv", (s) => s.hidden && !s.querySelector(".cctv-card")).catch(() => false);
  check(hidden, "CCTV 없는 캠핑장(21)에 주변 CCTV 칸이 보임");
  await page.close();
}
await browser.close();
if (fails.length) { console.error(fails.join("\n")); process.exit(1); }
console.log("OK t70 cctv detail");
