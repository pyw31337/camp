// 캠핑장 원자 사실(fact) 만들기. 사실 1행 = (캠핑장, 속성, 값, 등급, 원천, 확인 시각, 근거 문장).
// - 속성 코드는 registry/attribute-dictionary.json에 정의된 것만 쓴다(검사: validateFacts).
// - 같은 속성에 원천이 여럿이면 모두 남긴다(충돌 포함). 고르는 일은 조회 쪽(fact-query.mjs)이 등급 순으로 한다.
// - 프로필·요약(campground-profile.mjs)은 화면용 읽기 모델이고, 이 저장소는 여러 에이전트가 조합·검증하는 원장이다.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { innerCodes } from "./gocamping.mjs";

export const DICTIONARY = JSON.parse(readFileSync(fileURLToPath(new URL("../registry/attribute-dictionary.json", import.meta.url)), "utf8"));
export const ATTR = new Map(DICTIONARY.attributes.map((a) => [a.code, a]));
// REFERENCE: 법정·표준 조례 기준 참고값(업장 미공지). 확정값처럼 쓰지 않는다 — 조회 기본 최소 등급(MENTION)보다 낮다(2026-10-22). DB grade_rank가 smallint라 정수 0.
export const GRADE_RANK = { VERIFIED: 4, OPERATOR: 3, CONFIRMED: 2, MENTION: 1, REFERENCE: 0 };

// 고캠핑 캠핑장 상세 주소는 콘텐츠 번호(c_no)로 정해진다. gc_url이 비어도 숫자 cid면 이 주소를 쓸 수 있다.
export const gocampingUrl = (cid) => (/^\d+$/.test(String(cid ?? "")) ? `https://www.gocamping.or.kr/bsite/camp/info/read.do?c_no=${cid}` : null);

// 원천 코드 → 사람이 읽는 이름
export const SOURCES = {
  pilot_verified: "렛츠 캠핑 파일럿 원문 대조",
  operator_homepage: "운영자 홈페이지",
  operator_discovered: "운영자 홈페이지(카카오 검색으로 발굴)",
  operator_form: "운영자 셀프 등록(사이트 제출·소유자 검토 승인)",
  gocamping: "한국관광공사 고캠핑 등록값",
  gocamping_intro: "고캠핑 운영자 소개글",
  kakao_local: "카카오 로컬(장소 검색 API)",
  kakao_web: "Daum 웹 검색(홈페이지 후보)",
  naver_local: "네이버 검색 API 지역 검색(업장 등록 정보)",
  review_search: "Daum 블로그·카페 검색 요약",
  // 사이트 타입 등 후기 언급(MENTION) 값의 원천(site-types.mjs). 2026-10-19: 빠져 있어 사실 검증이 실패하고 매일 발행이 통째로 막혔다.
  // ffb91fefd에서 다시 빠져 복구(2026-10-19 14:1x KST). 지우면 build-fact-store가 exit 1로 발행을 막는다 — test/fact-store-sources.test.mjs.
  blog_mention: "블로그 후기 언급(검색 API 요약·허용 본문)",
  cafe_mention: "카페 글 언급(검색 API 요약)",
  youtube_mention: "유튜브 영상 설명·자막 언급",
  kin: "네이버 지식iN 언급(검색 API 요약)",
  local_gov: "지자체 공개 데이터",
  localdata: "행정안전부 LOCALDATA 인허가(영업 중 업소)",
  gocamping_best: "문화체육관광부·한국관광공사 분야별 공공 우수야영장(고캠핑 공개 목록)",
  // 예약 엔진(땡큐캠핑 등) 공개 예약 화면에 업장이 등록한 사이트 정보 — build-thankq-facts.mjs의 d.booking_sites.
  booking_engine: "예약 엔진 공개 화면(업장 등록 사이트 정보)",
  // 고캠핑 상세 화면(read.do) 이용안내 요금표 — crawl-gocamping-detail.mjs → build-gocamping-detail.mjs의 d.gcd.
  // 당일 나들이 장소(공원·민간 캠크닉) 시드 — 관리기관 공지·업장 예약 화면 원문 URL·확인일.
  dayuse_seed: "당일 나들이 장소 원문(관리기관 공지·업장 안내)",
  gocamping_detail: "고캠핑 상세 화면(업장 등록 이용안내·요금표)",
  // 데이터 품질 표준(docs/DATA_QUALITY_PROCESS.md) 4단계 ‘검토’의 판정 — data/quality/decisions.ndjson. 원문 근거 URL 필수.
  agent_review: "에이전트·운영자 검토 판정(원문 대조, 품질 검토 대기열)",
  // 공공 야영장 표준 운영규정(lib/public-standards.mjs). 업장이 공지하지 않은 기본값이라 REFERENCE로만 넣는다.
  public_standard: "공공 야영장 표준 운영규정(업장 미공지 참고값)",
};

const ENV = { 산: "MOUNTAIN", 숲: "FOREST", 강: "RIVER", 호수: "LAKE", 계곡: "VALLEY", 해변: "BEACH", 섬: "ISLAND", 도심: "CITY" };
const THEME = {
  여름물놀이: "SUMMER_WATER", 낚시: "FISHING", 봄꽃여행: "SPRING_FLOWER", 가을단풍명소: "AUTUMN_LEAVES", 겨울눈꽃명소: "WINTER_SNOW",
  걷기길: "WALKING", 일몰명소: "SUNSET", 일출명소: "SUNRISE", 스키: "SKI", 액티비티: "ACTIVITY", 수상레저: "WATER_LEISURE", 항공레저: "AIR_LEISURE",
};
const SEASON = { 봄: "SPRING", 여름: "SUMMER", 가을: "AUTUMN", 겨울: "WINTER" };
// 카탈로그 kinds 코드(gocamping.mjs SITE_COUNTS) → 사실 속성. 2026-10-18: PITCH·CARAVAN_RENTAL·RV_PITCH가 빠져 일반·카라반 수가 기록되지 않던 것 수정.
const KIND = { AUTO_PITCH: "AUTO", PITCH: "GENERAL", GENERAL_PITCH: "GENERAL", GLAMPING: "GLAMPING", CARAVAN_RENTAL: "CARAVAN", CARAVAN: "CARAVAN", RV_PITCH: "RV", CAMPNIC: "CAMPNIC" };
const SURFACE = { GRAVEL: "GRAVEL", DECK: "DECK", GRASS: "GRASS", SAND: "SAND", SOIL: "SOIL" };
const FEATURE = { SWIMMING_POOL: "POOL", FOREST_TRAIL: "TRAIL", PLAYGROUND: "PLAYGROUND", TRAMPOLINE: "TRAMPOLINE", STORE: "STORE", WIFI: "WIFI" };
const OP_AMENITY = { WIFI: "WIFI", STORE: "STORE", POOL: "POOL", TRAMPOLINE: "TRAMPOLINE", PLAYGROUND: "PLAYGROUND", DISHWASH: "DISHWASH" };

// 고캠핑 부대시설 자유 문자열 → 편의시설 코드. 앞에서부터 모두 검사(한 문자열이 여러 코드일 수 있다).
// 부정·예정 표현(없음·불가·준비중·공사·예정)은 버린다.
export const AMENITY_RX = [
  ["WIFI", /무선인터넷|와이파이|wi-?fi/i], ["STORE", /매점|편의점|마트|마켓/], ["POOL", /수영장|물놀이|풀장|워터|유수풀|온수풀|성인풀|유아풀|키즈수영장|바닥분수/],
  ["PLAYGROUND", /놀이터|놀이시설|놀이기구|모래놀이/], ["TRAMPOLINE", /트[렘램]폴린|트램펄린|트램플린|에어바운스|방방/],
  ["SPORTS", /운동장|운동시설|족구|풋살|농구|배드민턴|축구|테니스|배구|탁구|파크골프|골프|운동기구/], ["TRAIL", /산책로|둘레길|탐방로|숲길|등산로|산림욕|정원길|배움숲길/],
  ["CAFE", /카페|커피|베이커리/], ["RESTAURANT", /식당|음식점|한식|중식|정육점|치킨|피자|레스토랑/], ["DUMP_STATION", /덤프\s*스테이션|직배수|오수처리/],
  ["SLED", /썰매/], ["SAUNA", /사우나|찜질|노천탕|족욕|해수찜|자쿠지|월풀/], ["PET_RUN", /(반려견|애견|강아지|펫)\s*(놀이터|운동장|수영장|산책로|드라이|스파|목욕|그루밍)/],
  ["EV_CHARGER", /전기차\s*충전/], ["DISHWASH", /개수대|세척장|싱크대|취사장/], ["BBQ", /바[베비]큐|그릴/],
  ["FISHING", /낚시|송어/], ["KIDS_ROOM", /키즈(카페|방|룸|북카페)|실내\s*놀이|놀이방|플레이룸|어린이\s*(놀이방|도서|책방|영화관)/],
  ["FARM", /텃밭|농장|영농|채소밭|블루베리|원예/], ["ANIMAL", /동물(원|농장|체험)|미니\s*동물원|토끼|앵무새|승마/],
  ["LIBRARY", /도서|북카[페패]|책방|독서/], ["KARAOKE", /노래|오락/], ["SHARED_FRIDGE", /냉장고|전자레인지|전자레이지/],
  ["LAUNDRY", /세탁|탈수기/], ["PRIVATE_BBQ", /개별\s*(바[베비]큐|BBQ)/i], ["WATER_LEISURE", /카약|수상레저|서핑|스킨스쿠버/], ["STARGAZING", /천문대|천체|별빛/],
];
const AMENITY_NEG = /없음|없습니다|불가|준비\s*중|공사|예정|미비|제한/;
export function amenityCodes(text) {
  const s = String(text ?? "");
  if (AMENITY_NEG.test(s)) return [];
  return AMENITY_RX.filter(([, re]) => re.test(s)).map(([code]) => code);
}

/** "15:00부터"·"오후 3시" → "15:00" (모르면 null) */
export function hhmm(text) {
  const s = String(text ?? "");
  let m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (m) return `${String(+m[1]).padStart(2, "0")}:${m[2]}`;
  m = s.match(/(오전|오후)?\s*(\d{1,2})\s*시(\s*(\d{1,2})\s*분|\s*반)?/);
  if (!m) return null;
  let h = +m[2];
  if (m[1] === "오후" && h < 12) h += 12;
  const min = m[3]?.includes("반") ? 30 : +(m[4] ?? 0);
  return h <= 24 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : null;
}

const NEARBY_ATTR = { CONVENIENCE: "NEARBY_CONVENIENCE_M", OTC_MEDICINE: "NEARBY_OTC_MEDICINE_M", MART: "NEARBY_MART_M", BUTCHER: "NEARBY_BUTCHER_M", FUEL: "NEARBY_FUEL_M", PHARMACY: "NEARBY_PHARMACY_M", VET: "NEARBY_VET_M" };
const REVIEW_CODE = Object.fromEntries(DICTIONARY.attributes.filter((a) => a.review_label).map((a) => [a.review_label, a.code]));
const won = (n) => (n >= 10000 ? `${+(n / 10000).toFixed(1)}만원` : `${n.toLocaleString("ko-KR")}원`);

/**
 * 캠핑장 1곳의 원자 사실 목록.
 * @param c  campgrounds.json 항목(고캠핑 등록값 + of 운영자 배지 사실 + field_conditions)
 * @param d  camps/{id}.json(spec·prices·reviews·cafe), 없으면 null
 * @param o  { site(운영자 사이트 수집 결과, 공유 호스트면 null), details(extractSiteDetails 결과), digest(digestReviews 결과), kakao(kakao-places 항목),
 *             nearby({ places: {CONVENIENCE:{m,name,n5},…}, urls: {범주: 원천 URL}, at }) }
 */
export function factsOf(c, d, { site = null, details = null, digest = null, kakao = null, nearby = null, naver = null } = {}) {
  const out = [];
  const cid = String(c.id);
  const isLocalData = c.source_type === "LOCALDATA_LICENSED" || cid.startsWith("loc-");
  const push = (attr, value, grade, src, extra = {}) => {
    if (value === null || value === undefined || value === "" || Number.isNaN(value)) return;
    // 당일 나들이 시드 및 인허가 등록 업장은 원천을 바로잡는다.
    let resolvedSrc = src;
    if (c.du && src === "gocamping") resolvedSrc = "dayuse_seed";
    else if (isLocalData && src === "gocamping") resolvedSrc = "localdata";
    out.push({ cid, attr, value, grade, src: resolvedSrc, url: null, at: null, ...extra });
  };
  // ── 고캠핑 등록값(CONFIRMED) 및 인허가 야영장 기본값
  const fc = c.field_conditions ?? {};
  // 파일럿 캠핑장 및 인허가 캠핑장은 고캠핑 링크가 없어 원문 출처를 쓴다.
  const defaultUrl = c.gc_url ?? fc.source?.url ?? c.src_url ?? (isLocalData ? "https://www.localdata.go.kr" : c.du ? null : gocampingUrl(cid));
  const defaultAt = c.modified_at ?? fc.source?.checked_at ?? c.src_at ?? (isLocalData ? "2026-11-10T00:00:00Z" : null);
  const gc = { url: defaultUrl, at: defaultAt };
  const fcAt = { url: fc.source?.url ?? gc.url, at: fc.source?.checked_at ?? gc.at };
  let total = 0;
  for (const [k, n] of c.kinds ?? []) if (KIND[k] && n > 0) { push(`STAY_${KIND[k]}_SITES`, n, "CONFIRMED", "gocamping", gc); total += n; }
  if (total) push("SITE_TOTAL", total, "CONFIRMED", "gocamping", gc);
  // 사이트·상품 타입(build-site-types.mjs가 상세 d.site_types에 근거와 함께 남긴 것). 타입마다 한 행.
  for (const t of d?.site_types ?? []) {
    if (!t.url && t.grade !== "MENTION") continue;
    push("SITE_TYPE", t.code, t.grade, t.src, { url: t.url, at: t.at, ...(t.count ? { count: t.count } : {}), ...(t.sub ? { text: t.sub } : {}), ...(t.quote ? { quote: t.quote } : {}) });
  }
  for (const e of c.env ?? []) if (ENV[e]) push(`ENV_${ENV[e]}`, true, "CONFIRMED", "gocamping", gc);
  for (const t of c.themes ?? []) if (THEME[t]) push(`THEME_${THEME[t]}`, true, "CONFIRMED", "gocamping", gc);
  const seasons = new Set(c.seasons ?? []);
  if (seasons.size) for (const [k, v] of Object.entries(SEASON)) push(`OPEN_${v}`, seasons.has(k), "CONFIRMED", "gocamping", gc);
  const days = (c.days ?? [])[0];
  if (days === "평일+주말") push("OPEN_DAYS", "ALL", "CONFIRMED", "gocamping", gc);
  else if (days === "주말") push("OPEN_DAYS", "WEEKEND", "CONFIRMED", "gocamping", gc);
  if (c.status) push("OPERATING_STATUS", c.status === "휴장" ? "PAUSED" : "OPEN", "CONFIRMED", "gocamping", gc);
  if (c.op) push("OPERATOR_TYPE", c.op, "CONFIRMED", "gocamping", gc);
  if (c.pets) push("PET_POLICY", c.pets === "불가능" ? "NOT_ALLOWED" : c.pets.includes("소형") ? "SMALL_ONLY" : "ALLOWED", "CONFIRMED", "gocamping", { ...gc, text: c.pets });
  if (c.fire) push("FIRE_PIT", c.fire === "개별" ? "INDIVIDUAL" : c.fire === "불가" ? "NONE" : "SHARED", "CONFIRMED", "gocamping", { ...gc, text: c.fire });
  if (typeof c.trailer === "boolean") push("TRAILER_ALLOWED", c.trailer, "CONFIRMED", "gocamping", gc);
  if (typeof c.caravan === "boolean") push("CARAVAN_ALLOWED", c.caravan, "CONFIRMED", "gocamping", gc);
  if (c.tel) push("PHONE", c.tel, "CONFIRMED", "gocamping", gc);
  if (c.homepage) push("HOMEPAGE", c.homepage, "CONFIRMED", "gocamping", gc);
  // ── 고캠핑 등록 부가값(2026-10-19, explore-data.mjs gxOf·buildExploreTexts). 0·N·빈값은 미입력으로 보고 행을 만들지 않는다.
  const gx = c.gx ?? {};
  const SAFETY = ["SAFETY_EXTINGUISHER", "SAFETY_FIRE_WATER", "SAFETY_FIRE_SAND", "SAFETY_FIRE_SENSOR"];
  (gx.sf ?? []).forEach((n, i) => { if (Number(n) > 0) push(SAFETY[i], Number(n), "CONFIRMED", "gocamping", gc); });
  if (gx.ins === true) push("SAFETY_INSURANCE", true, "CONFIRMED", "gocamping", { ...gc, text: "영업배상책임보험 가입(고캠핑 등록)" });
  if (Number(gx.staff) > 0) push("STAFF_ONSITE", Number(gx.staff), "CONFIRMED", "gocamping", gc);
  if (gx.lic) push("LICENSE_DATE", gx.lic, "CONFIRMED", "gocamping", gc);
  if (gx.tno) push("TOURISM_BIZ_NO", gx.tno, "CONFIRMED", "gocamping", gc);
  if (gx.org) push("OPERATOR_ORG", gx.org, "CONFIRMED", "gocamping", gc);
  if (Number(gx.gap) > 0) push("SITE_GAP_M", Number(gx.gap), "CONFIRMED", "gocamping", { ...gc, text: `${gx.gap}m` });
  if (Number(gx.area) > 0) push("AREA_TOTAL_M2", Number(gx.area), "CONFIRMED", "gocamping", gc);
  if (gx.cl) push("SEASONAL_CLOSURE", `${gx.cl[0] ?? ""}~${gx.cl[1] ?? ""}`, "CONFIRMED", "gocamping", { ...gc, period: { from: gx.cl[0] ?? null, to: gx.cl[1] ?? null } });
  for (const [label, items] of Object.entries(d?.inner ?? {})) {
    const kind = label === "caravan" ? "CARAVAN" : "GLAMPING";
    for (const code of innerCodes(items)) push("INNER_AMENITY", code, "CONFIRMED", "gocamping", { ...gc, label: kind, text: items.join(",") });
  }
  if (d?.event) push("PROGRAM_EVENT", d.event, "CONFIRMED", "gocamping", gc);
  if (d?.exp === true) push("PROGRAM_EXPERIENCE", true, "CONFIRMED", "gocamping", gc);
  // ── 분야별 공공 우수야영장(고캠핑 공개 목록, 연도별)
  for (const [year, field] of c.best ?? []) push("AWARD_PUBLIC_BEST", field, "CONFIRMED", "gocamping_best", { url: `https://gocamping.or.kr/camp/best/list.do?searchYear=${year}`, at: c.best_at ?? null, label: String(year) });
  const am = new Map();
  for (const a of c.amenities ?? []) {
    if (a === "전기") continue;
    if (a === "온수") continue;
    if (a === "장작판매") continue;
    for (const code of amenityCodes(a)) if (!am.has(code)) am.set(code, a);
  }
  for (const [code, raw] of am) push(`AMENITY_${code}`, true, "CONFIRMED", "gocamping", { ...gc, text: raw });
  for (const ch of c.booking?.channels ?? []) {
    const code = ch.platform_id ?? ch.kind;
    if (code) push("BOOKING_CHANNEL", code, "CONFIRMED", "gocamping", { url: c.booking?.source?.url ?? gc.url, at: c.booking?.source?.checked_at ?? gc.at, text: ch.platform_name ?? null });
  }
  if ((c.booking?.methods ?? []).length) push("BOOKING_REALTIME", c.booking.methods.includes("온라인실시간예약"), "CONFIRMED", "gocamping", gc);

  // ── 전수조사·파일럿 현장 조건(field_conditions). VERIFIED면 파일럿, 아니면 고캠핑 등록값·공식 소개에서 온 확인값만.
  const verified = fc.status === "VERIFIED";
  const fg = verified ? ["VERIFIED", "pilot_verified"] : ["CONFIRMED", "gocamping"];
  const ok = (x) => x && x.state && x.state !== "UNKNOWN";
  if ((c.amenities ?? []).includes("전기") || fc.power?.available === true) push("POWER_AVAILABLE", true, ...fg, fcAt);
  if (verified && Number(fc.power?.limit_w) > 0) push("POWER_MAX_W", Number(fc.power.limit_w), ...fg, { ...fcAt, text: `최대 ${fc.power.limit_w}W` });
  if (ok(fc.charcoal) && typeof fc.charcoal.allowed === "boolean") push("CHARCOAL_ALLOWED", fc.charcoal.allowed, ...fg, fcAt);
  if (ok(fc.firewood) && typeof fc.firewood.allowed === "boolean") push("FIREWOOD_ALLOWED", fc.firewood.allowed, ...fg, fcAt);
  if (fc.firewood?.sold === true || (c.amenities ?? []).includes("장작판매")) push("FIREWOOD_SOLD", true, "CONFIRMED", "gocamping", gc);
  if (verified && fc.parking?.mode) push("PARKING_MODE", fc.parking.mode === "SITE_ADJACENT" ? "SITE_SIDE" : fc.parking.mode === "DROP_OFF_EXTERNAL" ? "EXTERNAL" : fc.parking.mode, ...fg, fcAt);
  const sn = fc.sanitary ?? {};
  if (Number(sn.toilets_count) > 0) push("TOILET_COUNT", Number(sn.toilets_count), ...fg, fcAt);
  if (Number(sn.showers_count) > 0) push("SHOWER_COUNT", Number(sn.showers_count), ...fg, fcAt);
  if (sn.hot_water || (c.amenities ?? []).includes("온수")) push("HOT_WATER", true, ...fg, { ...fcAt, text: typeof sn.hot_water === "string" ? sn.hot_water : null });
  if (sn.private_bathroom === true) push("PRIVATE_BATHROOM", true, ...fg, fcAt);
  for (const t of new Set((fc.ground?.types ?? []).map((g) => g.type))) if (SURFACE[t]) push("SITE_SURFACE", SURFACE[t], ...fg, fcAt);
  for (const g of fc.site_size?.groups ?? []) if (g.width_m && g.depth_m) push("SITE_SIZE", `${g.width_m}×${g.depth_m}m`, ...fg, { ...fcAt, text: g.name ?? null, count: g.count ?? null });
  for (const f of fc.features ?? []) if (FEATURE[f]) push(`AMENITY_${FEATURE[f]}`, true, ...fg, fcAt);
  for (const r of fc.rental_offers ?? []) push("RENTAL_ITEM", r.item, ...fg, { ...fcAt, num: r.price_krw ?? null });

  // ── 운영자 공개 문장(OPERATOR). 공유 호스트(지자체 통합 예약 등)는 호출 쪽에서 site=null로 넘긴다.
  if (site) {
    const src = site.discovered ? "operator_discovered" : "operator_homepage";
    const at = site.checked_at ?? null;
    const urlOf = (q) => site.snippets?.find((s) => s.text === q)?.url ?? site.url ?? null;
    const of = c.of ?? {};
    const op = (attr, value, v, extra = {}) => push(attr, value, "OPERATOR", src, { url: v?.u ?? site.url ?? null, at: v?.t ?? at, quote: v?.q ?? null, ...extra });
    if (of.w?.v) op("POWER_MAX_W", of.w.v, of.w, { text: `최대 ${of.w.v}W` });
    if (of.pk?.v) op("PARKING_MODE", of.pk.v === "SITE_SIDE" ? "SITE_SIDE" : "EXTERNAL", of.pk);
    if (of.fire?.v) op("FIRE_RULE", of.fire.v, of.fire);
    if (typeof of.cc?.v === "boolean") op("CAR_CAMPING", of.cc.v, of.cc);
    if (details) {
      const dq = (attr, value, x, extra = {}) => push(attr, value, "OPERATOR", src, { url: urlOf(x.quote), at, quote: x.quote, ...extra });
      for (const it of details.SITE_PRICE?.items ?? []) dq("PRICE_NIGHT", it.amount, it, { text: won(it.amount), label: it.label ?? null });
      if (details.FIRE_SET_FEE) dq("FIRE_SET_FEE", details.FIRE_SET_FEE.amount, details.FIRE_SET_FEE, { text: won(details.FIRE_SET_FEE.amount) });
      if (details.BBQ_SET_FEE) dq("BBQ_SET_FEE", details.BBQ_SET_FEE.amount, details.BBQ_SET_FEE, { text: won(details.BBQ_SET_FEE.amount) });
      if (details.ELECTRIC_FEE) dq("POWER_FEE", details.ELECTRIC_FEE.amount, details.ELECTRIC_FEE, { text: won(details.ELECTRIC_FEE.amount) });
      if (details.PET_FEE) dq("PET_FEE", details.PET_FEE.amount, details.PET_FEE, { text: won(details.PET_FEE.amount) });
      for (const a of details.AMENITIES ?? []) {
        if (a.code === "HOT_WATER") dq("HOT_WATER", true, a);
        else if (a.code === "PRIVATE_TOILET") dq("PRIVATE_BATHROOM", true, a);
        else if (OP_AMENITY[a.code]) dq(`AMENITY_${OP_AMENITY[a.code]}`, true, a, a.period ? { period: a.period } : {});
      }
      if (details.SEASON?.value === "SEASONAL_CLOSURE") dq("SEASONAL_CLOSURE", "기간 휴장", details.SEASON);
      if (details.SEASON?.value === "YEAR_ROUND") dq("YEAR_ROUND", true, details.SEASON);
      if (details.REFUND) dq("REFUND_POLICY", "규정 있음", details.REFUND);
    }
  }

  // ── 스펙 시트(운영자 홈페이지·공지·고캠핑 소개 문장 + 후기 언급)
  for (const [code, f] of Object.entries(d?.spec?.fields ?? {})) {
    if (!ATTR.has(code)) continue;
    for (const v of f.values ?? []) {
      const kind = v.source?.kind;
      // 2026-10-22: 표준 운영규정(public_standard)이 운영자 홈페이지(OPERATOR)로 들어가 349곳의 입퇴실 시각이 업장 공지처럼 쓰이고 충돌을 만들었다.
      const [grade, src] = kind === "gocamping_intro" ? ["CONFIRMED", "gocamping_intro"] : kind === "public_standard" ? ["REFERENCE", "public_standard"] : ["OPERATOR", site?.discovered ? "operator_discovered" : "operator_homepage"];
      const value = ATTR.get(code).type === "time" ? hhmm(v.value) ?? v.value : code === "PET_POLICY" ? petCode(v.value) : v.value;
      push(code, value, grade, src, { url: v.source?.url ?? null, at: v.source?.date ?? null, quote: v.quote ?? null, text: v.value, period: v.period ?? undefined });
    }
    for (const m of f.mentions ?? []) {
      const value = ATTR.get(code).type === "time" ? hhmm(m.value) ?? m.value : code === "PET_POLICY" ? petCode(m.value) : m.value;
      push(code, value, "MENTION", "review_search", { url: m.samples?.[0]?.url ?? null, at: m.samples?.[0]?.date ?? null, quote: m.samples?.[0]?.quote ?? null, text: m.value, n: m.count ?? 1 });
    }
  }
  // ── 후기 요금 언급(1건 1행)
  // ── 예약 엔진에 업장이 등록한 사이트 정보(OPERATOR): 사이트별 1박 요금(관측 날짜 기준)·규격·바닥·입퇴실
  const bs = d?.booking_sites;
  if (bs?.sites?.length) {
    const be = (attr, value, extra = {}) => push(attr, value, "OPERATOR", "booking_engine", { url: bs.url ?? null, at: bs.checked_at?.slice(0, 10) ?? null, ...extra });
    const seen = new Set();
    const once = (k) => (seen.has(k) ? false : (seen.add(k), true));
    const BS_SURFACE = { 파쇄석: "GRAVEL", 데크: "DECK", 잔디: "GRASS", 모래: "SAND", 마사토: "SOIL", 흙: "SOIL" };
    for (const x of bs.sites) {
      if (x.price && once(`p${x.price}`)) be("PRICE_NIGHT", x.price, { text: won(x.price), label: `${x.name}${bs.date ? ` · ${bs.date} 1박` : ""}` });
      if (x.size && once(`s${x.size.join("x")}`)) be("SITE_SIZE", `${x.size[0]}×${x.size[1]}m`, { text: x.name });
      const sf = Object.entries(BS_SURFACE).find(([k]) => x.floor?.includes(k))?.[1];
      if (sf && once(`f${sf}`)) be("SITE_SURFACE", sf, { text: x.floor });
      if (x.checkIn && once("ci")) be("CHECKIN_TIME", x.checkIn);
      if (x.checkOut && once("co")) be("CHECKOUT_TIME", x.checkOut);
    }
  }
  // ── 고캠핑 상세 화면 요금표(업장 등록, 평상시·성수기 × 주중·주말)
  for (const f of d?.gcd?.fees ?? []) if (f.won >= 5000 && f.won <= 3000000) push("PRICE_NIGHT", f.won, "OPERATOR", "gocamping_detail", { url: d.gcd.url ?? null, at: d.gcd.checked_at?.slice(0, 10) ?? null, text: won(f.won), label: `${f.label} · ${f.period}`.replace(/ · $/, "") });
  for (const p of d?.prices ?? []) if (p.won >= 10000 && p.won <= 1000000) push("PRICE_MENTION", p.won, "MENTION", "review_search", { url: p.url ?? null, at: p.date ?? null, quote: p.quote ?? null, text: won(p.won), label: p.day ?? p.season ?? p.label ?? null });
  // ── 후기 장단점(주제별 건수)
  if (digest?.n) {
    push("REVIEW_COUNT", digest.n, "MENTION", "review_search", { n: digest.n });
    for (const [label, n] of [...(digest.all?.pros ?? digest.pros ?? []), ...(digest.all?.cons ?? digest.cons ?? [])]) {
      const code = REVIEW_CODE[label];
      const s = digest.samples?.[label]?.[0];
      if (code) push(code, n, "MENTION", "review_search", { n, url: s?.url ?? null, at: s?.date ?? null, text: label });
    }
  }
  // ── 주변 생활 인프라(LOCALDATA 인허가 최근접, registry/nearby-licensed.json)
  for (const [code, v] of Object.entries(nearby?.places ?? {})) {
    const attr = NEARBY_ATTR[code];
    if (!attr || v?.m == null) continue;
    push(attr, v.m, "CONFIRMED", "localdata", { url: nearby.urls?.[code] ?? "https://www.localdata.go.kr/", at: nearby.at ?? null, text: `${v.name} ${v.m < 1000 ? `${Math.round(v.m / 10) * 10}m` : `${(v.m / 1000).toFixed(1)}km`}`, count: v.n5 ?? null });
  }
  // ── 카카오 공식 API(장소 맞춤·홈페이지 후보)
  if (kakao?.place) {
    const at = kakao.checked_at ?? null;
    push("KAKAO_PLACE", kakao.place.url, "CONFIRMED", "kakao_local", { url: kakao.place.url, at, text: kakao.place.category ?? null });
    if (kakao.place.phone && !c.tel) push("PHONE", kakao.place.phone, "CONFIRMED", "kakao_local", { url: kakao.place.url, at });
  }
  // ── 네이버 지역 검색(업장이 네이버에 등록한 링크·전화)
  if (naver?.place) {
    const at = naver.checked_at ?? null;
    const searchUrl = `https://search.naver.com/search.naver?query=${encodeURIComponent(naver.query ?? c.name)}`;
    if (naver.place.link) push("HOMEPAGE", naver.place.link, "CONFIRMED", "naver_local", { url: naver.place.link, at, text: naver.place.category ?? null });
    if (naver.place.phone) push("PHONE", naver.place.phone, "CONFIRMED", "naver_local", { url: searchUrl, at });
  }
  if (kakao?.homepage?.url) push("HOMEPAGE", kakao.homepage.url, "MENTION", "kakao_web", { url: kakao.homepage.evidence?.[0]?.url ?? kakao.homepage.url, at: kakao.checked_at ?? null, quote: kakao.homepage.evidence?.[0]?.title ?? null });
  return out;
}

function petCode(v) {
  const s = String(v ?? "");
  if (/지정 구역/.test(s)) return "ZONE_ONLY";
  if (/불가|금지|안\s*됩/.test(s)) return "NOT_ALLOWED";
  if (/소형/.test(s)) return "SMALL_ONLY";
  return /가능|동반/.test(s) ? "ALLOWED" : null;
}

/** 사전에 없는 속성·잘못된 등급·원천·타입을 찾는다(빈 배열이면 통과). */
export function validateFacts(facts) {
  const errs = [];
  for (const f of facts) {
    const a = ATTR.get(f.attr);
    if (!a) { errs.push(`${f.cid} 사전에 없는 속성 ${f.attr}`); continue; }
    if (!(f.grade in GRADE_RANK)) errs.push(`${f.cid} ${f.attr} 등급 ${f.grade}`);
    if (!SOURCES[f.src]) errs.push(`${f.cid} ${f.attr} 원천 ${f.src}`);
    if (f.grade !== "MENTION" && !f.url) errs.push(`${f.cid} ${f.attr} 원천 URL 없음`);
    const t = a.type, v = f.value;
    const bad = (t === "bool" && typeof v !== "boolean") || (["int", "count", "krw"].includes(t) && !Number.isFinite(v))
      || (t === "enum" && !(v in (a.enum ?? {}))) || (t === "time" && typeof v !== "string");
    if (bad) errs.push(`${f.cid} ${f.attr} 값 ${JSON.stringify(v)}(${t})`);
  }
  return errs;
}
