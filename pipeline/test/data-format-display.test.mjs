import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

// 렛츠 데이터 표시·정제 표준(docs/DATA_DISPLAY_STANDARD.md)의 캠핑장 표시 규칙.
// 화면 원본 design/renewal/app.js 의 CAMP-FORMAT 블록을 그대로 실행해 검사한다.
const src = readFileSync(new URL("../../design/renewal/app.js", import.meta.url), "utf8");
const pub = readFileSync(new URL("../../camping-atlas/public/app.js", import.meta.url), "utf8");
const block = src.match(/\/\/ ── CAMP-FORMAT-BEGIN[^\n]*\n([\s\S]*?)\/\/ ── CAMP-FORMAT-END ──/);
assert.ok(block, "CAMP-FORMAT 블록이 design/renewal/app.js 에 있어야 한다");
const H = new Function("fmt", `${block[1]}\nreturn { displayText, esc, campFloorText, campSizeText, campPowerText, campProductDesc, campAmenityLabel };`)((n) => Number(n).toLocaleString("ko-KR"));

test("displayText — HTML 엔티티·위키/마크다운 꼬리표를 정리하고 esc 가 다시 막는다", () => {
  assert.equal(H.displayText("예약 페이지?MM=1&amp;SM=5#"), "예약 페이지?MM=1&SM=5#");
  assert.equal(H.displayText("비토노을숲 &lt;노을숲&gt;입니다"), "비토노을숲 <노을숲>입니다");
  assert.equal(H.displayText("**성인2인, 아동2인** 예약"), "성인2인, 아동2인 예약");
  assert.equal(H.displayText("[[입/퇴실 안내]]"), "입/퇴실 안내");
  assert.equal(H.displayText("`다시 구매` 목록"), "다시 구매 목록");
  assert.equal(H.displayText("a\u00a0b"), "a b");
  assert.equal(H.esc("<노을숲> & **강조**"), "&lt;노을숲&gt; &amp; 강조");
});

test("campFloorText — site_products.floor 배열 코드를 한글 라벨+면수로", () => {
  assert.equal(H.campFloorText(["CRUSHED_STONE", 10]), "파쇄석 10면");
  assert.equal(H.campFloorText(["DECK", 38]), "데크 38면");
  assert.equal(H.campFloorText("파쇄석"), "파쇄석");
  assert.equal(H.campFloorText(""), "");
});

test("campSizeText — '8 X 10 : 2개 · 8 X 10 : 15개' → '8×10m 17면'", () => {
  assert.equal(H.campSizeText("8 X 10 : 2개 · 8 X 10 : 15개"), "8×10m 17면");
  assert.equal(H.campSizeText("7 X 8 : 10개"), "7×8m 10면");
  assert.equal(H.campSizeText("7 X 8 : 10개 · 5 X 6 : 10개"), "7×8m 10면 · 5×6m 10면");
  assert.equal(H.campSizeText(null), "");
});

test("campPowerText — 전기 라벨 통일과 W 천 단위 쉼표", () => {
  assert.equal(H.campPowerText("전기 이용 가능"), "전기 있음");
  assert.equal(H.campPowerText("전기 제공"), "전기 있음");
  assert.equal(H.campPowerText("600W"), "600W");
  assert.equal(H.campPowerText("1000W"), "1,000W");
  assert.equal(H.campPowerText("1000W 이상"), "1,000W 이상");
});

test("campProductDesc — '시설 안내:'·'글램핑 내부시설:' 접두사 제거", () => {
  assert.equal(H.campProductDesc("시설 안내: 자동차야영장사이트(38면)"), "자동차야영장사이트(38면)");
  assert.equal(H.campProductDesc("글램핑 내부시설: 침대 · TV · 에어컨"), "침대 · TV · 에어컨");
  assert.equal(H.campProductDesc("카라반 내부시설: 침대 · TV"), "침대 · TV");
});

test("campAmenityLabel — 같은 뜻 다른 편의시설 라벨을 하나로", () => {
  assert.equal(H.campAmenityLabel("무선인터넷"), "와이파이");
  assert.equal(H.campAmenityLabel("Wi-Fi"), "와이파이");
  assert.equal(H.campAmenityLabel("트렘폴린"), "트램폴린");
  assert.equal(H.campAmenityLabel("물놀이 시설"), "물놀이장");
  assert.equal(H.campAmenityLabel("마트.편의점"), "매점·편의점");
  assert.equal(H.campAmenityLabel("샤워장"), "샤워실");
  assert.equal(H.campAmenityLabel("장작판매"), "장작 판매");
  assert.equal(H.campAmenityLabel("전기"), "전기");
});

test("상세 상품 카드 — 안내 행 제외·정규화 값 사용", () => {
  assert.match(src, /isNoticeRow\(p\)/);
  assert.match(src, /campFloorText\(p\.floor\)/);
  assert.match(src, /campSizeText\(p\.size\)/);
  assert.match(src, /campPowerText\(p\.power\)/);
  assert.match(src, /campProductDesc\(p\.desc\)/);
  assert.match(src, /shown\.length\}개 구역/);
  assert.ok(pub.includes("CAMP-FORMAT-BEGIN") && pub.includes("function campFloorText"), "발행본 camping-atlas/public/app.js 에도 같은 블록이 있어야 한다");
});
