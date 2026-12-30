// 성능 예산(소유자 2026-10-21 “빠르고 쾌적하게”) — 넘으면 CI 실패.
// 1) 크기: app.js·style.css(원본), 첫 화면 데이터(campgrounds.lite·photos·forecast, gzip 추정) 상한.
// 2) 홈: DOM 노드·첫 화면 원격 원본 사진(고캠핑 11MB급 원본) 수, 카드 표시 시간, 아래로 내리면 늦게 채우는 테마 줄이 모두 채워지는지.
// 실행: node camping-atlas/scripts/perf-budget.mjs [URL]
import { readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const fails = [];
const KB = (n) => Math.round(n / 1024);
// 2026-10-31: 오늘의 캠핑장 덱·출발지 이동시간·예약 오픈 알림·익명 지표·내리기 요청(소유자 요청 7가지)으로 app.js·css 예산을 각각 +40KB·+20KB 올렸다.
// 2026-11-04 t45u: 이색 12분류 다중선택·가까운순 위치 시트·히어로 12종(효과 3종)으로 app.js 예산 +20KB.
// 2026-11-09: 내 취향 맞춤 섹션 & 장비·세부 옵션(17종) 및 특색 시설 긍정 배지 이동, 동계휴장 정렬로 app.js 예산 +10KB (650KB).
// 2026-11-12: 히어로 22개 매핑 가드·사진 식별 방어를 정식 반영한 실제 크기(약 651KB)에
// 1% 미만의 여유를 둔다. 크기 증가를 무제한 허용하지 않고 JS 660KB·CSS 285KB에서 다시 차단한다.
// 2026-11-16: 히어로 테마 7종 전용 캔버스 애니메이션(광원 무지개 300°~135°·짚라인 3종 캐릭터(남/여/아이 세부 의상/모션 완전 차별화)·우측 스포트라이트 볼륨·터뷸런트 수증기 김 덩어리) 탑재로 app.js 예산 +10KB (695KB).
// 2026-11-18: 히어로 테마 6종 전용 인터랙티브 효과(동물체험 꽃잎 터치비산·실내놀이 풍선/물리실·트리하우스 대형햇살·이색숙소 별빛스파이크·레포츠 실사 짚라인·농촌체험 태양회전/골든보케) 탑재로 app.js 예산 +10KB (705KB).
// 2026-11-19: 히어로 5종 리파인(동물체험 민들레 홀씨 흩날림·실내놀이 3D 실키 리본/탄성 스쿼시·트리하우스 청량 틴들 빔·레포츠 광학 플레어·농촌체험 제자리 호흡 보케) 탑재로 app.js 예산 +5KB (710KB).
// 2026-11-26: 그래가·땡큐캠핑·캠핑톡·국립공원/숲나들e 플랫폼 확장 및 구역객실 모달 라이트박스·댓글 기능 고도화로 app.js 예산 +8KB (718KB), dataGz +50KB (2650KB).
// 2026-11-27: 지속 수집(그래가·캠핑톡·공공포털·후기 썸네일 2,916건·LOCALDATA) 반영으로 dataGz 예산 +100KB (2750KB).
// 2026-12-11: 320px P2 터치 영역 44px·결과 제목 줄바꿈 블록(약 5KB) 추가로 style.css 292,108바이트 → 약 297KB, css 예산 285KB → 291KB로 올렸다.
// 2026-12-12: 마이페이지·비교 개편(비교 검색 스타일 추가)으로 style.css 예산 291KB → 295KB로 올렸다.
// 2026-12-12: 디자인시스템 토큰 var() 표기로 style.css 약 329,500바이트, css 예산 295KB에서 335KB로 올렸다.
// 2026-12-30: 캠핑장 상세 표시 정규화(바닥 코드·규격·전기·안내 행·편의시설 라벨, lets 데이터 표시 표준)로 app.js 742,884 → 747,024바이트(약 730KB), app.js 예산 725KB → 730KB로 올렸다.
// 2026-12-30: 캠핑장 상세 직접 진입(place/{id})이 16MB 목록을 기다리지 않고 원본 행 하나만으로 먼저 그리게(상세 4G 39초 → 5초대) 새 경로를 넣어 app.js 747,024 → 754,728바이트(약 737KB), app.js 예산 730KB → 740KB로 올렸다.
const BUDGET = { appJs: 740, css: 335, dataGz: 2750, nodes: 12000, cardsMs: 8000, origImgs: 0 };
const app = statSync(`${root}design/renewal/app.js`).size, css = statSync(`${root}design/renewal/style.css`).size;
import { existsSync } from "node:fs";
const liteP = existsSync(`${root}camping-atlas/public/explore/data/campgrounds.lite.json`) ? "camping-atlas/public/explore/data/campgrounds.lite.json" : null;
if (!liteP) fails.push("campgrounds.lite.json 없음(node scripts/split-catalog.mjs 먼저)");
const dataGz = [liteP ?? "camping-atlas/public/explore/data/campgrounds.json", "camping-atlas/public/explore/data/photos.json", "camping-atlas/public/conditions/forecast.json"].reduce((a, f) => a + gzipSync(readFileSync(`${root}${f}`), { level: 6 }).length, 0);
console.log(`app.js ${KB(app)}KB · style.css ${KB(css)}KB · 첫 데이터 gzip ${KB(dataGz)}KB`);
if (KB(app) > BUDGET.appJs) fails.push(`app.js ${KB(app)}KB > ${BUDGET.appJs}KB`);
if (KB(css) > BUDGET.css) fails.push(`style.css ${KB(css)}KB > ${BUDGET.css}KB`);
if (KB(dataGz) > BUDGET.dataGz) fails.push(`첫 화면 데이터 gzip ${KB(dataGz)}KB > ${BUDGET.dataGz}KB`);
const url = process.argv[2];
if (url) {
  const { chromium } = await import(process.env.PW_MODULE || "playwright");
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const orig = [];
  // 원격 사진은 받지 않고(주소만 기록) 회색 PNG로 대신한다 — CI가 외부 호스트에 기대지 않게.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64");
  await p.route(/gocamping\.or\.kr\/upload\//, (r) => { if (!/\/thumb\//.test(r.request().url())) orig.push(r.request().url()); return r.fulfill({ status: 200, contentType: "image/png", body: png }); });
  await p.route(/\/media\//, async (r) => { const x = await r.fetch().catch(() => null); return x && x.ok() ? r.fulfill({ response: x }) : r.fulfill({ status: 200, contentType: "image/png", body: png }); });
  const t0 = Date.now();
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".rail .card", { timeout: 30000 });
  const cardsMs = Date.now() - t0;
  await p.waitForLoadState("networkidle").catch(() => {});
  const nodes = await p.evaluate(() => document.getElementsByTagName("*").length);
  console.log(`홈 카드 ${cardsMs}ms · DOM ${nodes} · 고캠핑 원본 사진 ${orig.length}장`);
  if (nodes > BUDGET.nodes) fails.push(`홈 DOM ${nodes} > ${BUDGET.nodes}`);
  if (cardsMs > BUDGET.cardsMs) fails.push(`홈 카드 표시 ${cardsMs}ms > ${BUDGET.cardsMs}ms`);
  if (orig.length > BUDGET.origImgs) fails.push(`첫 화면에서 고캠핑 원본 사진 ${orig.length}장(썸네일 대신): ${orig.slice(0, 2).join(", ")}`);
  // 메인은 테마 줄 6개만 먼저 보이고 나머지는 ‘테마 더 보기’로 펼친다(2026-10-31). 펼친 뒤 모든 줄이 채워지는지 본다.
  await p.click("[data-rows-more]", { timeout: 5000 }).catch(() => {});
  for (let y = 0; y < 40; y++) { await p.mouse.wheel(0, 1600); await p.waitForTimeout(120); }
  const empty = await p.$$eval(".trow", (s) => s.filter((x) => !x.querySelector(".card")).map((x) => x.getAttribute("aria-label")));
  if (empty.length) fails.push(`내려도 비어 있는 테마 줄: ${empty.join(", ")}`);
  await b.close();
}
if (fails.length) { console.error("FAIL\n" + fails.join("\n")); process.exit(1); }
console.log("OK perf budget");
