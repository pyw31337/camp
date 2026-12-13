import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const rd = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), "utf8");
const abs = (f) => fileURLToPath(new URL(`../../${f}`, import.meta.url));
// 디자인시스템 이행(#1319): px 값을 4px 배수 간격 토큰(var(--lds-sp-N, Xpx))으로 바꿔도 실제 화면 값은
// 그대로여야 한다. 규격 검사 전에 토큰을 값으로 펴서 두 표기를 같은 기준으로 비교한다.
const px = (s) => s.replace(/var\(--lds-sp-(\d+), (\d+(?:\.\d+)?px)\)/g, "$2");
// t39 #45 최종 감사에서 나온 결함
test("#45 지역 주소: 301 깨진 한글(ê²½ê¸°)을 되돌리고, 링크는 끝 ‘/’", () => {
  for (const f of ["camping-atlas/public/app.js", "design/renewal/app.js"]) {
    const s = rd(f);
    const m = s.match(/function fixMojibake\(x\) \{[\s\S]*?\n\}/);
    assert.ok(m);
    const fix = new Function(`${m[0]}; return fixMojibake;`)();
    assert.equal(fix("ê²½ê¸°"), "경기");
    assert.equal(fix("ê°íêµ°".length ? decodeURIComponent(escape(unescape(encodeURIComponent("가평군")))) : ""), "가평군");
    assert.equal(fix(unescape(encodeURIComponent("가평군"))), "가평군");
    assert.equal(fix("경기"), "경기");
    assert.equal(fix("Seoul"), "Seoul");
    assert.match(s, /const regionHref = \(sido, sgg\) => `\$\{APP_BASE\}region\/\$\{encodeURIComponent\(sido\)\}\/\$\{sgg \? `\$\{encodeURIComponent\(sgg\)\}\/` : ""\}`;/);
  }
});
test("#45 320px 사이트 타입 카드: 낱글자 분해 없이 단어 단위로 줄바꿈", () => {
  for (const f of ["camping-atlas/public/style.css", "design/renewal/style.css"]) {
    const css = px(rd(f));
    assert.match(css, /\.stype-b b, \.stype-b i \{ word-break: keep-all; overflow-wrap: normal; \}/);
    // 좌우 여백은 4px 배수 토큰(var(--lds-sp-3, 12px))으로 정리됐다(이전 10px, #1319 디자인시스템 이행).
    assert.match(css, /@media \(max-width: 420px\) \{[\s\S]*?\.stype \{ gap: 8px; min-height: 78px; padding: 12px; \}/);
    assert.match(css, /\.stype \.tile-g \{ display: none; \}/);
  }
  for (const f of ["camping-atlas/public/app.js", "design/renewal/app.js"]) {
    assert.match(rd(f), /\.replace\(\/·\/g, "·<wbr>"\)/);
  }
});

test("#45 날씨 그래프 템플릿은 앱 초기화를 멈추지 않는다", () => {
  for (const f of ["camping-atlas/public/app.js", "design/renewal/app.js"]) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ["--check", abs(f)], { stdio: "pipe" }));
  }
});
