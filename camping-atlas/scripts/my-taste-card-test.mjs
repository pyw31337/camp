// t64u 회귀 테스트(소유자 2026-12-17): 홈 '내 취향' 레일의 첫 카드 '내 캠핑 취향 · 장비'는
// 내용이 적으므로 옆 캠핑장 카드보다 좁아야 하고, 높이는 내용만큼이어야 한다(아래 빈 공간 금지).
// 카드 안 글자·칩·버튼이 카드 밖으로 넘치지 않아야 한다. 칩이 많아도(최대 7개) 같다.
// 실행: node camping-atlas/scripts/my-taste-card-test.mjs [URL]
const { chromium } = await import(process.env.PW_MODULE || "playwright");
const base = (process.argv[2] || "http://127.0.0.1:8765/").replace(/#.*$/, "").replace(/\/?$/, "/");
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const fails = [];
const tastes = {
  few: { types: ["AUTO"], minSize: 8, minWatts: 1000 },
  many: { types: ["AUTO", "GLAMPING", "CARAVAN"], minSize: 10, minWatts: 1400, pet: true },
};
for (const w of [1280, 375, 320]) {
  for (const [name, taste] of Object.entries(tastes)) {
    const page = await browser.newPage({ viewport: { width: w, height: 900 } });
    await page.addInitScript((t) => localStorage.setItem("camp_my_taste", JSON.stringify(t)), taste);
    // networkidle은 기다리지 않는다: 홈 카드 사진(고캠핑 thumb_1000 등 외부 호스트)이 느려지거나
    // 응답하지 않으면 영영 도달하지 못해 30초 타임아웃이 된다(2026-12-26 Web quality 10연속 실패).
    // 다른 홈 회귀 테스트처럼 domcontentloaded 뒤 앱이 그려질 때까지, 목록 도착 뒤 한 번 더 그려질 때까지 기다린다.
    await page.goto(base, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForSelector(".my-taste-setup-card", { timeout: 30000 });
    await page.waitForFunction(() => !document.querySelector(".home-feed-wait"), null, { timeout: 90000 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await page.waitForTimeout(400);
    const r = await page.evaluate(() => {
      const rail = document.querySelector(".my-taste-rail");
      const s = rail.querySelector(".my-taste-setup-card");
      const sr = s.getBoundingClientRect();
      const next = [...rail.children].find((c) => c !== s && c.classList.contains("card"));
      const nr = next ? next.getBoundingClientRect() : null;
      const btn = s.querySelector(".taste-setup-btn")?.getBoundingClientRect();
      const chipsBox = s.querySelector(".taste-setup-chips")?.getBoundingClientRect();
      const over = [...s.querySelectorAll("*")].filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width > 0 && (b.right > sr.right - 0.5 || b.left < sr.left + 0.5);
      }).map((e) => (typeof e.className === "string" ? e.className : e.tagName));
      const textClip = [...s.querySelectorAll(".taste-setup-title, .taste-setup-desc, .taste-badge, .taste-setup-btn")]
        .filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className);
      return {
        sw: Math.round(sr.width), sh: Math.round(sr.height), top: Math.round(sr.top),
        nw: nr ? Math.round(nr.width) : null, nh: nr ? Math.round(nr.height) : null, ntop: nr ? Math.round(nr.top) : null,
        gapBelowBtn: btn ? Math.round(sr.bottom - btn.bottom) : null,
        gapChipsToBtn: btn && chipsBox ? Math.round(btn.top - chipsBox.bottom) : null,
        railKids: [...rail.children].map((c) => c.className).slice(0, 3),
        over, textClip, docOverflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    const tag = `${w}px ${name}`;
    if (r.nw != null && !(r.sw <= r.nw - 20)) fails.push(`${tag}: 요약 카드 폭 ${r.sw} 이 옆 카드 ${r.nw} 보다 충분히 좁지 않음`);
    if (r.nw != null && w <= 759 && !(r.sw < r.nw)) fails.push(`${tag}: 모바일에서 요약 카드가 옆 카드보다 좁지 않음`);
    if (r.gapBelowBtn == null || r.gapBelowBtn > 24) fails.push(`${tag}: 버튼 아래 빈 공간 ${r.gapBelowBtn}px`);
    if (r.gapChipsToBtn == null || r.gapChipsToBtn > 32) fails.push(`${tag}: 칩과 버튼 사이 빈 공간 ${r.gapChipsToBtn}px`);
    if (r.nw == null && !(r.sw <= (w <= 759 ? Math.min(236, 0.68 * w) : 236) + 1)) fails.push(`${tag}: 요약 카드 폭 ${r.sw} 이 기준보다 넓음`);
    if (r.nh != null && r.sh > r.nh + 1) fails.push(`${tag}: 요약 카드 높이 ${r.sh} 가 옆 카드 ${r.nh} 보다 큼`);
    if (r.ntop != null && Math.abs(r.top - r.ntop) > 1) fails.push(`${tag}: 카드 위쪽 정렬 어긋남 ${r.top} vs ${r.ntop}`);
    if (r.over.length) fails.push(`${tag}: 카드 밖으로 넘침 ${r.over.join(", ")}`);
    if (r.textClip.length) fails.push(`${tag}: 글자 잘림 ${r.textClip.join(", ")}`);
    if (r.docOverflow) fails.push(`${tag}: 페이지 가로 넘침`);
    console.log(tag, JSON.stringify(r));
    await page.close();
  }
}
await browser.close();
if (fails.length) { console.error("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("OK 내 취향 요약 카드 폭·높이·넘침");
