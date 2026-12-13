import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const rd = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
// t39 #42 최근 본 캠핑장 + 오프라인 보관
// 2026-12-12 #1295 마이페이지 개편: 찜·최근 본 화면은 앱 안의 #/saved 대신 별도 마이페이지(me.html, 공용 lets-mypage)가 그린다.
// 이 저장소는 '상세를 열면 최근 본에 쌓는다'와 '찜 화면으로 이어 준다'를 책임진다.
test("#42 상세를 열면 최근 본 목록에 쌓이고 찜 화면(마이페이지)으로 이어진다", () => {
  for (const f of ["camping-atlas/public/app.js", "design/renewal/app.js"]) {
    const s = rd(f);
    assert.match(s, /if \(c\) pushRecent\(id\);/);
    assert.match(s, /const RECENT_KEY = "mc-recent", RECENT_MAX = 12;/);
    assert.match(s, /if \(h\.startsWith\("#\/saved"\)\) \{ location\.replace\(`\$\{APP_BASE\}me\.html`\); return "saved"; \}/);
    assert.match(s, /serviceWorker\.register\(`\$\{APP_BASE\}sw\.js`/);
  }
  const me = rd("camping-atlas/public/me.html");
  assert.match(me, /data-lets-app="camp"/);
  assert.match(me, /lets\/sdk\/lets-mypage\.js/);
});
test("#42 sw.js는 네트워크 먼저, 끊겼을 때만 사본(같은 출처 GET)", () => {
  const s = rd("camping-atlas/public/sw.js");
  assert.match(s, /const res = await fetch\(req\);[\s\S]*catch[\s\S]*cache\.match\(key\)/);
  assert.match(s, /req\.method !== "GET"/);
  assert.match(s, /u\.origin === self\.location\.origin/);
});
