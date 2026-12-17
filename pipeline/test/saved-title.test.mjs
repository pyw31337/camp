import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
// 2026-12-12 #1295: 찜 화면(#/saved)은 하단 메뉴의 마이페이지(me.html)로 옮겼다. 찜 목록 제목·카드는
// 공용 마이페이지 SDK(lets/sdk/lets-mypage.js)가 그리고, 이 저장소는 진입 경로와 하단 메뉴를 책임진다.
test("#33 찜 화면 '찜한 캠핑장' — 마이페이지(me.html)로 이어진다", () => {
  for (const f of ["camping-atlas/public/app.js", "design/renewal/app.js"]) {
    const s = rd(f);
    assert.doesNotMatch(s, /내가 찜한 <em>/);
    assert.match(s, /if \(h\.startsWith\("#\/saved"\)\) \{ location\.replace\(`\$\{APP_BASE\}me\.html`\); return "saved"; \}/);
  }
  const me = rd("camping-atlas/public/me.html");
  assert.match(me, /<title>마이페이지 · 렛츠캠핑<\/title>/);
  assert.match(me, /data-lets-app="camp"/);
  assert.match(me, /lets\/sdk\/lets-mypage\.js/);
  assert.match(rd("design/renewal/index.html"), /<a[^>]*href="\.\/me\.html" data-nav="me">마이페이지<\/a>/);
});
