// 렛츠 캠핑 리뉴얼
const MOD_ROOT = /\/(explore|renewal)\/[^/]*$/.test(new URL(import.meta.url).pathname) ? "../" : "./";
const APP_BASE = new URL(MOD_ROOT, import.meta.url).pathname;
const ASSETS_BASE = APP_BASE;
const DATA = `${APP_BASE}explore/data/`;
const MEDIA = `${APP_BASE}media/`;
const MEDIA_FILES = (() => { try { const v = (document.querySelector('meta[name="media-base"]')?.content || "").trim(); return v ? (v.endsWith("/") ? v : `${v}/`) : MEDIA; } catch { return MEDIA; } })();
const curHash = () => { const p = location.pathname.startsWith(APP_BASE) ? location.pathname.slice(APP_BASE.length) : ""; return `#/${p.replace(/\/+$/, "")}${location.search}`; };
const toPath = (h) => APP_BASE + String(h ?? "").replace(/^#?\/?/, "");
const legacyRoute = (r) => String(r ?? "").replace(/^\/+/, "").replace(/index\.html$/, "").replace(/^(explore|renewal)\/(?=.)/, "").replace(/^c\//, "place/").replace(/^camp\//, "place/").replace(/^openings\/?$/, "theme/OPEN").replace(/^(guide|vision|explore|renewal)\/?$/, "").replace(/^passport\/?$/, "compare").replace(/^collections\/?$/, "themes");
function nav(h, { replace = false } = {}) {
  const u = toPath(h);
  if (u !== location.pathname + location.search + location.hash) history[replace ? "replaceState" : "pushState"](null, "", u);
  route();
}
// 정적 페이지(404.html·place/{id}/ 등)가 ?p=경로&q=쿼리 로 넘겨 주면 원래 주소로 되돌린다. 옛 해시 주소도 경로로 바꾼다.
(() => {
  const u = new URL(location.href);
  if (u.searchParams.has("p")) { const q = u.searchParams.get("q"); history.replaceState(null, "", APP_BASE + legacyRoute(u.searchParams.get("p")) + (q ? `?${q}` : "") + location.hash); }
  if (location.hash.startsWith("#/")) history.replaceState(null, "", APP_BASE + legacyRoute(location.hash.slice(2)));
  else if (/^#c=/.test(location.hash)) history.replaceState(null, "", `${APP_BASE}place/${location.hash.slice(3)}`);
})();
// index.html의 머리말·아래 탭 링크(./map 등)는 깊은 주소(/camp/place/1)에서도 맞도록 절대 경로로 바꾼다.
for (const a of document.querySelectorAll('a[href^="./"]')) { const r = a.getAttribute("href").slice(2); if (!/\.(?:svg|png|webmanifest|json)$/.test(r)) a.setAttribute("href", APP_BASE + r); }
/* LDS §32 (v5.9.0) SD 로더 대기 */
const whenMotion = (fn, tries = 100) => (function tick(left) { if (window.LDSMotion) { try { fn(window.LDSMotion); } catch (e) {} return; } if (left > 0) setTimeout(() => tick(left - 1), 50); })(tries);
let _ldsClickSrc = null, _ldsCardRect = null;
document.addEventListener("click", (e) => {
  const t = e.target; if (!t || !t.closest) return;
  _ldsClickSrc = t.closest("button, a, .chip, [role='button']");
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = t.closest('a.card-hit, a[href*="/place/"]');
  const card = a && (a.closest(".card, .mi, .tr-card, .lrow") || a);
  const r = card && card.getBoundingClientRect();
  _ldsCardRect = r && r.width > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null;
}, true);
function ldsShowSheet(dlg) {
  dlg.showModal();
  const src = _ldsClickSrc;
  if (src && src.isConnected) { const panel = dlg.querySelector(".sheet-in") || dlg; whenMotion(m => m.expandInPlace(src, () => {}, { target: panel })); }
}
function skelCards(n) {
  return `<div class="skel-card"><div class="lds-skeleton lds-skeleton--img"></div><span class="lds-skeleton lds-skeleton--title"></span><span class="lds-skeleton lds-skeleton--text"></span></div>`.repeat(n);
}
function viewSkeleton(label = "캠핑장 정보를 불러오는 중") {
  return `<div class="lds-view-skel" role="status" aria-busy="true" aria-label="${label}"><div class="lds-skeleton lds-skeleton--block skel-hero"></div><div class="skel-grid">${skelCards(6)}</div></div>`;
}
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
// ── CAMP-FORMAT-BEGIN (표시 정규화 — 원본은 그대로, 화면에 내보내기 직전에만 변환) ──
// 원천의 HTML 엔티티·위키/마크다운 꼬리표를 읽기 쉬운 문자로 바꾼다. HTML 태그는 해석하지 않고
// esc()가 & < > " ' 를 다시 막으므로 XSS 경계는 그대로다. 조사·정규식은 pipeline/test/data-format-display.test.mjs 가 검사한다.
function displayText(value) {
  let s = String(value ?? "");
  for (let i = 0; i < 3; i++) {
    const next = s.replace(/&(?:amp;)?middot;?/gi, "·").replace(/&(?:amp;)?nbsp;?/gi, " ")
      .replace(/&(?:amp;)?#0*183;?/gi, "·").replace(/&(?:amp;)?#x0*b7;?/gi, "·")
      .replace(/&(?:amp;)?#0*8226;?/gi, "·").replace(/&(?:amp;)?#x0*2022;?/gi, "·")
      .replace(/&(?:amp;)?amp;/gi, "&").replace(/&(?:amp;)?quot;/gi, '"').replace(/&(?:amp;)?#0*39;?/gi, "'")
      .replace(/&(?:amp;)?lt;/gi, "<").replace(/&(?:amp;)?gt;/gi, ">");
    if (next === s) break;
    s = next;
  }
  return s.replace(/\u00a0/g, " ").replace(/[\u200b-\u200f\ufeff]/g, "")
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]]+)\]\]/g, "$1")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/__([^_\n]+)__/g, "$1").replace(/`([^`\n]+)`/g, "$1")
    .replace(/[∙⋅•]/g, "·");
}
const esc = (s) => displayText(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
// site_products: 바닥 코드 → 한글 라벨, 규격 '8 X 10 : 2개 · 8 X 10 : 15개' → '8×10m 17면', 전기 라벨·W 단위 통일
const CAMP_FLOOR_KO = { CRUSHED_STONE: "파쇄석", DECK: "데크", GRASS: "잔디", GRAVEL: "자갈", SOIL: "흙" };
function campFloorText(floor) {
  if (Array.isArray(floor)) {
    const name = CAMP_FLOOR_KO[String(floor[0] ?? "").toUpperCase()] || displayText(floor[0]);
    const count = Number(floor[1]) || 0;
    return name ? (count ? `${name} ${fmt(count)}면` : name) : "";
  }
  const s = displayText(floor).trim();
  return CAMP_FLOOR_KO[s.toUpperCase()] || s;
}
function campSizeText(size) {
  const s = displayText(size).trim();
  if (!s) return "";
  const parts = s.split(/\s*·\s*/).map((part) => {
    const m = part.match(/^\s*(\d+(?:\.\d+)?)\s*[xX×*]\s*(\d+(?:\.\d+)?)\s*(?:m)?\s*[:：]?\s*(\d+)?\s*(?:개|면)?\s*$/);
    return m ? { key: `${Number(m[1])}×${Number(m[2])}`, n: m[3] ? Number(m[3]) : 0 } : null;
  });
  if (!parts.length || !parts.every(Boolean)) return s;
  const merged = new Map();
  for (const p of parts) merged.set(p.key, (merged.get(p.key) ?? 0) + p.n);
  return [...merged].map(([k, n]) => `${k}m${n ? ` ${fmt(n)}면` : ""}`).join(" · ");
}
function campPowerText(power) {
  const s = displayText(power).trim();
  if (!s) return "";
  if (/^전기\s*(?:이용\s*가능|제공|완비|가능)$/.test(s)) return "전기 있음";
  return s.replace(/(\d{4,})(\s*W)/g, (_, n, w) => `${fmt(Number(n))}${w}`);
}
function campProductDesc(desc) {
  return displayText(desc).replace(/^(?:시설\s*안내|(?:글램핑|카라반)\s*내부시설)\s*[:：]\s*/, "").trim();
}
// 편의시설 라벨 통일(같은 뜻 다른 표기) — lets-format.js canonical('facility')와 같은 규칙
const CAMP_AMENITY_RULES = [
  [/^(?:무선\s*인터넷|유무선\s*인터넷|와이파이|wi-?fi|wifi|무선랜)$/i, "와이파이"],
  [/^(?:트램폴린|트렘폴린|트램펄린|트램플린|방방이)$/, "트램폴린"],
  [/^물놀이\s*(?:시설|장|터)$/, "물놀이장"],
  [/^(?:마트|매점|편의점)[.·]\s*(?:편의점|매점)$/, "매점·편의점"],
  [/^(?:샤워장|샤워실)$/, "샤워실"],
  [/^(?:개수대|취사장|공동\s*취사장)$/, "개수대"],
  [/^장작\s*판매$/, "장작 판매"],
  [/^주차장$/, "주차"]
];
function campAmenityLabel(label) {
  const s = displayText(label).replace(".", "·").trim();
  if (!s) return "";
  const rule = CAMP_AMENITY_RULES.find(([re]) => re.test(s));
  return rule ? rule[1] : s;
}
// ── CAMP-FORMAT-END ──
const fmt = (n) => Number(n).toLocaleString("ko-KR");
/* LDS §27 — 화면에 보이는 날짜·시각은 한국 표준시 `YYYY.MM.DD (요일) HH:MM` 로만 쓴다 */
const KO_DOW = ["일", "월", "화", "수", "목", "금", "토"];
function ksParts(ms) { const d = new Date(ms + 9 * 3600e3); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(), hh: d.getUTCHours(), mi: d.getUTCMinutes(), ss: d.getUTCSeconds() }; }
function ksDateStr(v) {
  const t = typeof v === "number" ? v : Date.parse(v ?? "");
  if (!Number.isFinite(t)) return typeof v === "string" ? v : "";
  const p = ksParts(t), z = (n) => String(n).padStart(2, "0");
  return `${p.y}.${z(p.m)}.${z(p.d)} (${KO_DOW[p.dow]})`;
}
function ksDateTimeStr(v) {
  const t = typeof v === "number" ? v : Date.parse(v ?? "");
  if (!Number.isFinite(t)) return typeof v === "string" ? v : "";
  const p = ksParts(t), z = (n) => String(n).padStart(2, "0");
  return `${p.y}.${z(p.m)}.${z(p.d)} (${KO_DOW[p.dow]}) ${z(p.hh)}:${z(p.mi)}`;
}
// 카드·목록의 1박 요금 표기를 한 형식으로: 4만~5만원, 2만~2.5만원대(후기 언급처럼 어림값이면 ‘대’).
const manWon = (n) => (n % 10000 === 0 ? `${n / 10000}만` : n >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, "")}만` : `${Math.round(n / 1000)}천`);
// 데이터 품질 플래그(c.dq, pipeline/lib/data-quality-flags.mjs) 중 이용자가 알아야 할 것만 안내한다.
const dqNotes = (c) => {
  const dq = Array.isArray(c.dq) ? c.dq : [];
  const notes = [];
  if (dq.some((x) => x.startsWith("dup:"))) notes.push("같은 이름·주소로 등록된 곳이 또 있어요. 예약 전 운영처를 확인해 주세요.");
  if (dq.includes("dead_link")) notes.push("연결되지 않는 홈페이지 링크는 버튼에서 제외했어요.");
  if (dq.includes("fee_review") || dq.includes("fee_stale") || dq.includes("fee_tier_mismatch")) notes.push("요금 정보 확인이 필요해요. 예약 전 최신 요금을 확인해 주세요.");
  return notes;
};
function feeLabel(fee) {
  if (!fee) return null;
  const lo = Number(fee.min), hi = Number(fee.max ?? fee.min);
  if (!(lo > 0)) return fee.text || null;
  const approx = /대\s*$/.test(fee.text ?? "") ? "대" : "";
  return `${manWon(lo)}${hi > lo ? `~${manWon(hi)}` : ""}원${approx}`;
}
// 숙박 형태별 1박 요금(build-price-tiers.mjs → c.fee.tiers = [[형태, 최저, 최고, 짐작]]).
// 형태를 적은 원문·등록 상품이 있는 행만 형태명과 함께 보인다. 금액만으로
// 글램핑·카라반·숙박동을 추론한 행은 데이터 보강 후보로만 남기고 화면에는
// 일반 ‘1박 요금’ 범위로 표현한다. 가격은 숙박 형태의 증거가 아니다.
const TIER_LABEL = { site: "사이트", glamp: "글램핑", caravan: "카라반", gc: "글램핑·카라반", lodge: "펜션·숙박동" };
const visibleTiers = (c) => (c.fee?.tiers ?? []).filter((x) => !x[3]);
const tierOf = (c, t) => visibleTiers(c).find((x) => x[0] === t) ?? null;
const rangeWon = (lo, hi) => `${manWon(lo)}${hi > lo ? `~${manWon(hi)}` : ""}원`;
function preferredStayTier() {
  try {
    const ts = (typeof getMyTaste === "function" ? getMyTaste()?.types : null) ?? [];
    const lowerTs = ts.map((x) => String(x).toLowerCase());
    if (lowerTs.includes("caravan")) return "caravan";
    if (lowerTs.includes("glamping")) return "glamp";
    if (lowerTs.some((x) => ["house", "pension", "lodge"].includes(x))) return "lodge";
    if (lowerTs.some((k) => ["auto", "deck", "car_camp", "solo", "pitch"].includes(k))) return "site";
  } catch {}
  if (typeof S !== "undefined") {
    if (S.stype === "CARAVAN" || S.stype === "RV") return "caravan";
    if (S.stype === "GLAMPING") return "glamp";
    if (S.stype === "HOUSE") return "lodge";
    if (["AUTO", "DECK", "PITCH", "CAR_CAMP", "SOLO"].includes(S.stype)) return "site";
  }
  return "site";
}
function feeMain(c, pref = preferredStayTier()) {
  if (!c.fee) return null;
  const t = visibleTiers(c);
  const anySiteTier = c.fee?.tiers?.find((x) => x[0] === "site");
  let main = null;
  if (pref && pref !== "site") {
    main = tierOf(c, pref) || ((pref === "glamp" || pref === "caravan") && tierOf(c, "gc")) || (c.fee?.tiers?.find((x) => x[0] === pref));
  }
  if (!main) {
    main = tierOf(c, "site") || anySiteTier || t[0] || (c.fee?.tiers?.[0]);
  }
  if (!main) return { label: "오토캠핑 요금", text: feeLabel(c.fee), tierKey: null };
  const label = main[0] === "site" ? "오토캠핑 요금" : `${TIER_LABEL[main[0]] || "사이트"} 요금`;
  return { label, text: `${rangeWon(main[1], main[2])}${/대\s*$/.test(c.fee.text ?? "") ? "대" : ""}`, tierKey: main[0] };
}
function feeTiersLine(c, pref = preferredStayTier()) {
  const t = visibleTiers(c);
  if (!t.length) return "";
  const fm = feeMain(c, pref);
  const mainKey = fm?.tierKey ?? (tierOf(c, "site") ?? t[0])[0];
  return t.filter((x) => x[0] !== mainKey).map(([k, lo, hi]) => `<span class="ft ft-${k}">${k === "site" ? "오토캠핑" : TIER_LABEL[k]} <b>${rangeWon(lo, hi)}</b></span>`).join("");
}
// 상세 화면 금액 표기: 18.9만~42만원 → 189,000~420,000원, 2만5천원 → 25,000원, 130000원 → 130,000원, 2만~4만원대 → 20,000~40,000원대.
function wonText(v) {
  const n = (m, c) => fmt(Math.round(parseFloat(m) * 10000 + (c ? parseFloat(c) * 1000 : 0)));
  return String(v ?? "")
    .replace(/(\d+(?:\.\d+)?)\s*만(?:\s*(\d)\s*천)?\s*(?=~|-|원)/g, (_, m, c) => n(m, c))
    .replace(/(?<![\d,.])(\d{4,7})\s*원/g, (_, x) => `${fmt(Number(x))}원`)
    .replace(/(\d+)\s*천\s*원/g, (_, x) => `${fmt(Number(x) * 1000)}원`);
}
// "th:키"면 테마 아이콘(TH_SVG)을 같은 크기로 쓴다(스프라이트에 없는 휴양림 등).
const ic = (id, cls = "") => (String(id).startsWith("th:") ? thIc(String(id).slice(3)).replace('class="th-ic"', `class="ic th-ic ${cls}"`) : `<svg class="ic${/^(clock-in|clock-out)$/.test(String(id)) ? ` ic-${id}` : ""} ${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`);
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
function formatKoreanDate(s) {
  if (!s) return "";
  const str = String(s).trim();
  const m = str.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) {
    const parsed = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!isNaN(parsed.getTime())) {
      const y = parsed.getFullYear();
      const mo = String(parsed.getMonth() + 1).padStart(2, "0");
      const da = String(parsed.getDate()).padStart(2, "0");
      const day = WEEKDAYS[parsed.getDay()];
      return `${y}.${mo}.${da} (${day})`;
    }
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const day = WEEKDAYS[d.getDay()];
    return `${y}.${mo}.${da} (${day})`;
  }
  return str;
}
// 댓글은 날짜만으로는 같은 날 여러 기록을 구분하기 어려우므로, 서버가 준 시각은
// 서비스 기준 시간(한국 시간)까지 함께 표기한다. 날짜만 있는 값은 기존 형식을 유지한다.
function formatKoreanDateTime(s) {
  const raw = String(s ?? "").trim();
  if (!raw) return "";
  if (!/[T\s]\d{1,2}:\d{2}/.test(raw)) return formatKoreanDate(raw);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return formatKoreanDate(raw);
  try {
    const parts = new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date);
    const value = (type) => parts.find((part) => part.type === type)?.value ?? "";
    return `${value("year")}.${value("month")}.${value("day")} (${value("weekday")}) ${value("hour")}:${value("minute")}`;
  } catch {
    return `${formatKoreanDate(raw)} ${date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false })}`;
  }
}
function formatRelativeDate(s, now = new Date()) {
  if (!s) return "";
  let d;
  const str = String(s).trim();
  const m = str.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (m) {
    d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  } else {
    d = new Date(s);
  }
  if (isNaN(d.getTime())) return "";

  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 0) return "방금전";
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "오늘";
  if (diffDays < 7) return `${diffDays}일전`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffDays < 28) {
    if (diffWeeks === 1) return "일주일전";
    return `${diffWeeks}주전`;
  }

  const diffMonths = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth()) - (now.getDate() < d.getDate() ? 1 : 0);
  if (diffMonths < 12) {
    if (diffMonths <= 1) return "한달전";
    return `${diffMonths}개월전`;
  }

  const diffYears = Math.floor(diffMonths / 12);
  if (diffYears <= 1) return "1년전";
  return `${diffYears}년전`;
}
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const S = {
  stype: "", camps: [], byId: new Map(), photos: {}, cards: {}, openings: new Map(),
  partial: false,
  q: "", area: "all", areas: [], quick: new Set(), theme: null, feeBand: store.get("mc-feeband", ""), sort: "rec", shown: 24, mode: "keyword",
  saved: store.get("mc-saved", store.get("mc-compare", [])), pick: store.get("mc-pick", []), compare: store.get("mc-compare", []),
  detailCache: new Map(), homeScroll: 0,
  origin: store.get("mc-origin", ""), drive: Number(store.get("mc-drive", 0)) || 0,
};

// ── 시안 전환 ────
const VARIANTS = { a: "A 포스터", b: "B 필드북", c: "C 인덱스" };
function setVariant(v) {
  if (!VARIANTS[v]) v = "a";
  document.documentElement.dataset.v = v;
  $$("[data-variant]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.variant === v)));
  store.set("mc-variant", v);
  // ?v=a 파라미터가 주소창에 불필요하게 남지 않도록 제거한다.
  const u = new URL(location.href);
  if (u.searchParams.has("v")) {
    u.searchParams.delete("v");
    const cleanSearch = u.searchParams.toString();
    const cleanUrl = u.pathname + (cleanSearch ? `?${cleanSearch}` : "") + u.hash;
    history.replaceState(null, "", cleanUrl);
  }
}
// A 포스터를 공개 서비스의 기본 표현으로 고정한다. B/C는 더 이상 고객 화면에 노출하지 않는다.
setVariant("a");

function updateHeaderGlass() {}

// ── 이름·지역 ────
const SIDO = [[/^서울/, "서울"], [/^부산/, "부산"], [/^대구/, "대구"], [/^인천/, "인천"], [/^광주/, "광주"], [/^대전/, "대전"], [/^울산/, "울산"], [/^세종/, "세종"], [/^경기/, "경기"], [/^강원/, "강원"], [/^충청북|^충북/, "충북"], [/^충청남|^충남/, "충남"], [/^전라북|^전북/, "전북"], [/^전라남|^전남/, "전남"], [/^경상북|^경북/, "경북"], [/^경상남|^경남/, "경남"], [/^제주/, "제주"]];
const sidoShort = (s) => (SIDO.find(([r]) => r.test(s ?? "")) ?? [, s ?? ""])[1];
const OP = { LOCAL_GOVERNMENT: "지자체", NATIONAL_PARK: "국립공원", NATURAL_RECREATION_FOREST: "휴양림", PUBLIC_LEISURE: "공공", PRIVATE: "민간" };
// 360° VR 주소: 카탈로그 c.vr은 { url, blog, tags, source } 묶음이다. 예전처럼 문자열로 href에 넣으면 “[object Object]”가 되어
// 엉뚱한 목록 화면으로 갔다(소유자 2026-10-31). 주소만 꺼낸다.
const vrUrl = (c) => { const v = c?.vr; const u = typeof v === "string" ? v : v?.url; return /^https?:\/\//i.test(u ?? "") ? u : ""; };
function nameOf(c) {
  let n = String(c.name ?? "").trim(), tag = null;
  const m = n.match(/^\[([^\]]+)\]\s*/);
  if (m) { tag = m[1]; n = n.slice(m[0].length); }
  return { tag, name: n };
}
// 큰 제목: 앞은 굵게, 마지막 낱말은 가늘게(굵기 대비)
const TAKEN = new Set(), OP_VERIFIED = new Set();
const isTaken = (u) => Boolean(u) && TAKEN.has(String(u));
const opBadge = (c) => (OP_VERIFIED.has(String(c.id)) ? `<span class="op-verified" title="운영자가 직접 정보를 등록·확인한 캠핑장">${ic("check")}운영자 확인</span>` : "");
function titleHtml(c) {
  const { name } = nameOf(c);
  const w = name.split(/\s+/);
  if (w.length < 2) return `<b>${esc(name)}</b>`;
  return `<b>${esc(w.slice(0, -1).join(" "))}</b> <span>${esc(w.at(-1))}</span>`;
}
const region = (c) => `${sidoShort(c.sido)} ${c.sigungu || (String(c.addr ?? "").trim().match(/^\S+\s+(\S+?(?:시|군|구))(?:\s|$)/)?.[1] ?? "")}`.trim();
const typeLine = (c) => (c.pf?.s ?? "").split(" · ")[0] || (c.types ?? [])[0] || "";

// 사실 해석
const GR = (s) => (s === "VERIFIED" ? "v" : s === "CONFIRMED" || s === "OPERATOR" ? "c" : s === "SURVEYED" || s === "MENTION" ? "m" : s === "REFERENCE" ? "r" : null);
const GRADE_TXT = { v: "원문 대조", c: "공식 등록", m: "소개·후기 언급", r: "법정·조례 기준 참고(업장 미공지)" };
const kw = (w) => `${fmt(w)}W`; // 소유자: ‘600W’처럼 W로 통일
const voltLimitText = (w) => (Number(w) > 0 ? `${kw(Number(w))} 제한` : "");
const GROUND = { CRUSHED_STONE: "파쇄석", MIXED: "혼합", GRAVEL: "자갈", DECK: "데크", GRASS: "잔디", SAND: "모래", SOIL: "흙", CONCRETE: "콘크리트" };
const srcOf = (fc, extra) => ({ label: fc?.source?.label || "한국관광공사 고캠핑 등록 현황", url: fc?.source?.url || "https://www.gocamping.or.kr/", at: fc?.source?.checked_at, ...extra });

const AUTOCAMP_INFO_HTML = `<strong>오토캠핑</strong><br>텐트 옆 주차 및 전기를 이용하는 캠핑장입니다.<br><small style="color:var(--text-3);display:block;margin-top:2px;">※ 일부는 짐 내린 후 공용주차장 이동(이동주차 배지).</small>`;

const isAutoCamp = (c) => (c.types ?? []).includes("자동차야영장") || (c.st ?? []).some((t) => t[0] === "AUTO");
const isMoveParking = (c) => isAutoCamp(c) && (c.of?.pk?.v === "EXTERNAL" || ["CART_REQUIRED", "SHARED_NEARBY"].includes(c.field_conditions?.parking?.mode) || c._f?.park?.ok === false);
const isPartMoveParking = (c) => isAutoCamp(c) && !isMoveParking(c) && ((c.field_conditions?.parking?.mode === "SITE_ADJACENT" && c.field_conditions?.parking?.tent_side_zones?.adjacent < c.field_conditions?.parking?.tent_side_zones?.total) || c._f?.park?.ok === "part");

function facts(c) {
  if (c._f) return c._f;
  const fc = c.field_conditions ?? {}, of = c.of ?? {}, out = {};
  // 주차
  const isAuto = isAutoCamp(c);
  if (of.pk) {
    const isSide = of.pk.v === "SITE_SIDE";
    out.park = { v: isSide ? "텐트 옆" : (isAuto ? "이동주차 (짐 내린 후 이동)" : "외부 주차장"), short: isSide ? "텐트 옆" : (isAuto ? "이동주차" : "외부 주차"), g: "c", ok: isSide, isAutoMove: isAuto && !isSide, src: { label: "운영자 홈페이지", url: of.pk.u, at: of.pk.t, quote: of.pk.q } };
  } else if (fc.parking && fc.parking.mode && fc.parking.mode !== "UNKNOWN") {
    const p = fc.parking, g = GR(p.state), z = p.tent_side_zones;
    if (p.mode === "SITE_ADJACENT") out.park = { v: z && z.adjacent < z.total ? `${z.total}구역 중 ${z.adjacent}곳 텐트 옆` : "텐트 옆", short: z && z.adjacent < z.total ? "일부 텐트 옆" : "텐트 옆", g, ok: z && z.adjacent < z.total ? "part" : true };
    else if (p.mode === "CART_REQUIRED") out.park = { v: isAuto ? "이동주차 (짐수레 이동)" : "짐수레 이동", short: isAuto ? "이동주차" : "짐수레", g, ok: false, isAutoMove: isAuto };
    else if (p.mode === "SHARED_NEARBY") out.park = { v: isAuto ? "이동주차 (공용 주차장)" : "공용 주차장", short: isAuto ? "이동주차" : "공용 주차", g, ok: false, isAutoMove: isAuto };
    if (out.park) out.park.src = srcOf(fc);
  }
  // 전기
  // 운영자 홈페이지에 공개된 W가 소개글 추출값보다 우선한다.
  const opW = of.w ? Number(of.w.v) : null;
  const w = opW || fc.power?.limit_w || null;
  if (w) out.power = { v: `최대 ${kw(w)}${!opW && fc.power?.state === "VERIFIED" && fc.power?.breaker_capacity ? ` · ${fc.power.breaker_capacity}` : ""}`, short: kw(w), w, g: opW ? "c" : GR(fc.power.state), ok: true, src: opW ? { label: "운영자 홈페이지", url: of.w.u, at: of.w.t, quote: of.w.q } : srcOf(fc) };
  else if (fc.power?.available === true) out.power = { v: "있음", short: "전기", g: GR(fc.power.state), ok: true, src: srcOf(fc) };
  else if (fc.power?.available === false) out.power = { v: "없음", short: "전기 없음", g: GR(fc.power.state), ok: false, src: srcOf(fc) };
  // 장작·숯
  if (of.fire) out.fire = { v: { FIREWOOD_OK: "장작 가능", CHARCOAL_ONLY: "숯만", NO_FIRE: "화기 불가" }[of.fire.v], short: { FIREWOOD_OK: "장작", CHARCOAL_ONLY: "숯만", NO_FIRE: "화기 불가" }[of.fire.v], kind: of.fire.v, g: "c", ok: of.fire.v === "FIREWOOD_OK", src: { label: "운영자 홈페이지", url: of.fire.u, at: of.fire.t, quote: of.fire.q } };
  else {
    const fw = fc.firewood ?? {}, cc = fc.charcoal ?? {}, g = GR(fw.state) || GR(cc.state);
    if (fw.allowed === true) out.fire = { v: fw.sold ? "장작 가능 · 판매" : "장작 가능", short: "장작", kind: "FIREWOOD_OK", g, ok: true };
    else if (cc.allowed === true && fw.allowed === false) out.fire = { v: "숯만", short: "숯만", kind: "CHARCOAL_ONLY", g, ok: false };
    else if (fw.allowed === false && cc.allowed === false) out.fire = { v: "화기 불가", short: "화기 불가", kind: "NO_FIRE", g, ok: false };
    else if (fc.fire_pit?.arrangement === "개별") out.fire = { v: "화로대 개별", short: "화로대", kind: "PIT", g: GR(fc.fire_pit.state), ok: null };
    if (out.fire) out.fire.src = srcOf(fc, fc.shelter_setup?.note ? { quote: fc.shelter_setup.note } : {});
  }
  // 사이트 규격
  const groups = fc.site_size?.groups?.length ? fc.site_size.groups.map((x) => [x.width_m, x.depth_m, x.count, x.name]) : (c.sizes ?? []);
  if (groups.length) out.size = { v: [...new Set(groups.map(([a, b]) => `${a}×${b}m`))].slice(0, 3).join(" · "), groups, g: fc.site_size?.groups?.length ? GR(fc.site_size.state) : "c", src: srcOf(fc) };
  // 바닥
  const fl = fc.ground?.types?.length ? fc.ground.types.map((t) => t.type) : (c.floors ?? []).map(([t]) => t);
  if (fl.length) out.ground = { v: [...new Set(fl.map((t) => GROUND[t] ?? t))].join(" · "), g: fc.ground?.types?.length ? GR(fc.ground.state) : "c", src: srcOf(fc) };
  // 텐트·타프
  const sh = fc.shelter_setup;
  if (sh && (sh.max_tents || sh.max_tarps)) out.shelter = { v: [sh.max_tents && `텐트 ${sh.max_tents}`, sh.max_tarps && `타프 ${sh.max_tarps}`, sh.canopy_allowed && "캐노피 가능"].filter(Boolean).join(" · "), g: GR(sh.state), src: srcOf(fc) };
  // 위생
  const sa = fc.sanitary ?? {}, t = sa.toilets_count ?? c.toilets, s = sa.showers_count ?? c.showers;
  if (t || s) out.sanitary = { v: [t && `화장실 ${t}`, s && `샤워 ${s}`].filter(Boolean).join(" · "), g: GR(sa.state) || "c", src: srcOf(fc) };
  if (sa.hot_water) out.hot = { v: sa.hot_water === "제공" ? "있음" : sa.hot_water, g: GR(sa.state) || "c", src: srcOf(fc) };
  if (sa.private_bathroom) out.bath = { v: "개별 욕실", g: "c" };
  // 반려동물(고캠핑 등록)
  if (c.pets) out.pet = { v: /에서만/.test(c.pets) ? c.pets : /가능/.test(c.pets) && !/불가/.test(c.pets) ? "동반 가능" : /불가|금지/.test(c.pets) ? "불가" : c.pets, ok: /가능/.test(c.pets) && !/불가/.test(c.pets), g: "c", src: { label: "한국관광공사 고캠핑 등록값", url: c.gc_url } };
  return (c._f = out);
}
const filled = (f) => f && (f.g === "v" || f.g === "c");

// 포스터 배지(소유자 2026-10-19): ‘전기 있음·온수 있음’처럼 거의 모든 곳에 해당하는 값은 붙이지 않는다.
// 전기는 W 제한을 아는 곳만 ‘600W’. 장작=주황 · 텐트 옆 주차=블루 · 반려견=잉크.
// 불가사항(전기·장작·숯·온수·반려동물 불가 등)은 같은 아이콘에 공통 빨간 배지로 하나씩(build-house-rules.mjs → c.nr).
const pos = (f) => f && f.g;
const NO_TAGS = {
  NO_POWER: ["전기 불가", "bolt"], HIGH_POWER: ["고출력 전열기구 금지", "bolt"], NO_FIRE: ["화기 불가", "flame"], NO_FIREWOOD: ["장작 불가", "firewood"],
  NO_CHARCOAL: ["숯 불가", "flame"], BYO_FUEL: ["개인 장작·숯 반입 금지", "flame"], BYO_PIT: ["개인 화로대 금지", "flame"], NO_HOT_WATER: ["온수 불가", "hotwater"],
  NO_PET: ["반려견 불가", "paw"], BIG_DOG: ["반려견 제한", "paw"], NO_CARAVAN: ["개인 카라반·트레일러 불가", "caravan"], NO_EXTRA_TENT: ["추가 텐트 불가", "tent"],
  NO_FIREWORKS: ["폭죽 금지", "spark"], NO_LOUD: ["음향기기 금지", "broadcast"], NO_MINOR: ["미성년자 단독 불가", "alert"], NO_VISITOR: ["방문객 불가", "door"], NO_WINTER: ["동계 휴장", "calendar"],
};
const NO_ORDER = ["NO_PET", "BIG_DOG", "NO_FIRE", "NO_FIREWOOD", "NO_CHARCOAL", "BYO_FUEL", "BYO_PIT", "NO_POWER", "HIGH_POWER", "NO_HOT_WATER", "NO_CARAVAN", "NO_EXTRA_TENT", "NO_WINTER", "NO_FIREWORKS", "NO_LOUD", "NO_MINOR", "NO_VISITOR"];
// 카드에 먼저 보일 불가사항(이용 여부를 바로 가르는 것)
const NO_CARD = ["NO_POWER", "NO_FIRE", "NO_FIREWOOD", "NO_CHARCOAL", "NO_HOT_WATER", "NO_PET", "BIG_DOG", "NO_CARAVAN", "NO_WINTER"];
/** 공식(업장 공개·고캠핑 등록) 불가 태그 키 목록. 데이터가 아직 없는 발행본에서도 사실 값으로 보탠다. */
function noKeys(c) {
  if (c._no) return c._no;
  const f = facts(c), k = new Set(c.nr ?? []);
  if (pos(f.fire) && f.fire.kind === "NO_FIRE") k.add("NO_FIRE");
  if (pos(f.fire) && f.fire.kind === "CHARCOAL_ONLY") k.add("NO_FIREWOOD");
  if (pos(f.power) && f.power.ok === false) k.add("NO_POWER");
  if (pos(f.pet) && /불가/.test(f.pet.v ?? "")) k.add("NO_PET");
  if (c.win === 0) k.add("NO_WINTER");
  if (c.win === 1) k.delete("NO_WINTER");
  if (k.has("NO_FIRE")) { k.delete("NO_FIREWOOD"); k.delete("NO_CHARCOAL"); }
  if (k.has("NO_PET")) k.delete("BIG_DOG");
  return (c._no = NO_ORDER.filter((x) => k.has(x)));
}
// 방문객·지인 초대 허용 업장(운영자 공지·규칙·요금 전수 조사 기반)
const INVITE_OK_SET = new Set([
  "100019", "100137", "100298", "100476", "100684", "100730", "100820", "100912", "100948", "101076",
  "101307", "101553", "101585", "101669", "101740", "101759", "102331", "1025", "1075", "2216",
  "2272", "2304", "2587", "2733", "3375", "512", "7008", "7124", "7132", "7174",
  "7208", "7210", "7228", "7253", "734", "7435", "7670", "7838", "7883", "7896",
  "7901", "7928", "7934", "7967", "8196", "930",
]);
const noBadge = (k) => (NO_TAGS[k] ? `<span class="bdg bdg-no">${ic(NO_TAGS[k][1])}${esc(NO_TAGS[k][0])}</span>` : "");
// 배지 정합성(소유자 2026-10-22): 섹션과 배지는 같은 판정을 쓴다 — 반려견 섹션 카드엔 늘 ‘반려견’, 지인초대 섹션엔 ‘초대가능’.
// ‘반려견’과 ‘반려견 제한’(중·대형견 금지)을 같이 붙이지 않는다: 동반 가능하면 ‘반려견(소형)’ 한 개로. 동반 불가면 가능 배지·반려견 섹션에서 뺀다.
// 전기 W를 아는 곳은 사진 배지에도 ‘500W’(아래 정보 줄과 별개로 늘 보인다).
const petAllowed = (c) => (c._pa ??= !noKeys(c).includes("NO_PET") && Boolean((pos(facts(c).pet) && facts(c).pet.ok) || c.pf?.t?.includes("PET_OK") || (/가능/.test(c.pets ?? "") && !/불가/.test(c.pets ?? ""))));
const inviteOk = (c) => (c._io ??= !noKeys(c).includes("NO_VISITOR") && (INVITE_OK_SET.has(String(c.id)) || isVisitorCamp(c)));
const isTidalCamp = (c) => Boolean(c.th?.includes("tidal") || /갯벌|해루질|조개/.test(JSON.stringify({ ...c, nearby_toilets: undefined })));
const DUMP_STATION_IDS = new Set(["217","434","814","1042","1065","1112","1668","1698","2833","6795","6951","7132","7152","7160","7893","7907","100290","100545","100879","101143","101248","101422"]);
const isDumpCamp = (c) => Boolean(c.dump || (c.amenities ?? []).some((a) => /덤프/.test(a)) || DUMP_STATION_IDS.has(String(c.id)));
const isFirstComeCamp = (c) => Boolean(c.fc || c.booking?.methods?.some((m) => /현장|선착순/.test(m)) || /선착순/.test(c.name ?? "") || /선착순/.test(c.line ?? "") || /선착순/.test(c.pf?.s ?? ""));
const isFlexTimeCamp = (c) => {
  const ci = c.ti?.i?.[0] || c.ci;
  const co = c.ti?.o?.[0] || c.co;
  return Boolean(c.early || c.late || (ci && ci <= "12:00") || (co && co >= "12:00"));
};
function campSearchText(c) {
  if (c._st) return c._st;
  const parts = [
    c.name || c.n || "",
    c.line || "",
    c.intro || "",
    ...(c.amenities || []),
    ...(c.themes || []),
    ...(c.heat || []),
    ...(c.uq || []),
    c.pets || "",
    JSON.stringify(c.pf || ""),
    JSON.stringify(c.of || ""),
    JSON.stringify(c.gcd || ""),
    JSON.stringify(c.field_conditions || "")
  ];
  return (c._st = parts.join(" "));
}
// 동계 휴장 여부
function winterClosedConflict(c) {
  return (c.win === 0 || noKeys(c).includes("NO_WINTER")) && Boolean(heaterRentalInfo(c) || (c.pf?.p?.a && String(c.pf.p.a) >= "2026-09" && c.pf.p.g === "OPERATOR") || (c.days?.includes("평일+주말") && (c.booking?.channels?.length || c.homepage)));
}
const isWinterClosedCamp = (c) => Boolean(!heaterRentalInfo(c) && !winterClosedConflict(c) && (c.win === 0 || noKeys(c).includes("NO_WINTER")));

function heaterRentalInfo(c) {
  if (!c) return null;
  const match = (re) => (c.rental ?? []).some((x) => re.test(x)) || (c.field_conditions?.rental_offers ?? []).some((x) => re.test(x.item)) || (c.notes ?? []).some((x) => re.test(x)) || (c.of && Object.values(c.of).some((v) => v?.q && re.test(v.q)));
  if (match(/팬히터/i)) return { kind: "FAN_HEATER", label: "팬히터 대여", full: "겨울철 팬히터 현장 대여 가능" };
  if (match(/(등유)?난로/i)) return { kind: "STOVE", label: "난로 대여", full: "겨울철 난로 현장 대여 가능" };
  if (match(/난방기구|난방기|온풍기|히터/i)) return { kind: "HEATER", label: "팬히터·난로", full: "겨울철 난방기기(팬히터·난로) 현장 대여 가능" };
  return null;
}
// 카드 썸네일 전용 배지 (영하 예보 등 일괄 날씨 배지는 상세 주간날씨에서 강조하므로 썸네일에서는 전면 제외)
function cardPhotoBadges(c, maxNo = 2) {
  const pet = petAllowed(c);
  const no = noKeys(c).filter((k) => NO_CARD.includes(k) && !(k === "BIG_DOG" && pet)).slice(0, maxNo).map(noBadge);
  return no.join("");
}
// 사진 배지 두 줄(소유자 2026-10-22): 윗줄은 긍정 배지(초대가능·600W·장작·반려견 등, 섹션 배지가 맨 앞),
// 아랫줄은 부정 배지(반려견 불가·장작 불가·화기 불가 등). 줄바꿈은 .bdg-br(폭 100%)로.
function badges(c, max = 4, maxNo = 2, { rows = false, theme = null } = {}) {
  const f = facts(c), out = [], pet = petAllowed(c), smallDog = pet && (c.nr ?? []).includes("BIG_DOG");
  const isMove = isMoveParking(c), isPart = isPartMoveParking(c);
  const hInfo = heaterRentalInfo(c);
  const B = {
    invite: inviteOk(c) ? `<span class="bdg bdg-teal">${ic("users")}초대가능</span>` : "",
    // 법령 기본값(r: 업장이 공지하지 않은 600W 참고값)은 배지로 올리지 않는다
    w: pos(f.power) && f.power.g !== "r" && f.power.ok && f.power.w ? `<button type="button" class="bdg bdg-volt has-volt-tip" data-volt-spec="${esc(voltLimitText(f.power.w))}" ${voltTip(f.power.short, voltLimitText(f.power.w))}>${ic("bolt")}${esc(f.power.short)}</button>` : "",
    heater: hInfo ? `<span class="bdg bdg-heater" title="${esc(hInfo.full)}">${ic("flame")}${esc(hInfo.label)}</span>` : "",
    fire: pos(f.fire) && f.fire.kind === "FIREWOOD_OK" ? `<span class="bdg bdg-flame">${ic("firewood")}장작</span>` : "",
    pet: pet ? `<span class="bdg bdg-ink">${ic("paw")}반려견${smallDog ? "(소형)" : ""}</span>` : "",
    movePark: !rows && isMove
      ? `<span class="bdg bdg-park-move" title="오토캠핑 구역이지만 짐을 내린 후 차량은 공용 주차장으로 이동해야 합니다">${ic("car")}이동주차</span>`
      : (!rows && isPart
        ? `<span class="bdg bdg-park-move" title="일부 사이트만 텐트 옆 주차가 가능하며, 나머지 구역은 이동주차입니다">${ic("car")}일부 이동주차</span>`
        : ""),
    park: !rows && !isMove && !isPart && pos(f.park) && f.park.ok === true ? `<span class="bdg bdg-cobalt">${ic("car")}텐트 옆</span>` : "",
    // 겨울 섹션 근거(전수 검수 2026-10-22): W를 모르는 난방 글램핑·카라반도 섹션 배지가 보이게 ‘난방’
    heat: c.heat?.length ? `<span class="bdg bdg-flame">${ic("hotwater")}난방</span>` : "",
    rf: c.rf ? `<span class="bdg bdg-teal">${ic("th:FOREST")}${esc(/^(국립|공립|사립)$/.test(c.rf) ? `${c.rf} 휴양림` : "휴양림")}</span>` : "",
    firstCome: isFirstComeCamp(c) ? `<span class="bdg bdg-amber">${ic("clock")}선착순</span>` : "",
    tidal: isTidalCamp(c) ? `<span class="bdg bdg-teal">${ic("tidal")}갯벌·해루질</span>` : "",
    flex: isFlexTimeCamp(c) ? `<span class="bdg bdg-teal">${ic("clock")}입퇴실 여유</span>` : "",
    vr: c.vr ? `<span class="bdg bdg-vr" title="360° VR 현장 뷰어">${ic("vr")}360° VR</span>` : "",
    dump: isDumpCamp(c) ? `<span class="bdg bdg-dump" title="오폐수 처리 및 청수 공급 한국관광공사 공인 덤프스테이션">${ic("dump")}덤프</span>` : "",
    best: c.best?.length ? `<span class="bdg bdg-best" title="문체부·한국관광공사 공인 우수야영장">${ic("award")}${esc(c.best[0].label || "우수야영장")}</span>` : "",
  };
  // 섹션 배지를 맨 앞에(잘리지 않게)
  const lead = theme === "PET" ? "pet" : theme === "VISITOR" ? "invite" : theme === "WINTER" ? (B.heater ? "heater" : wattsOf(c) >= 1100 && B.w ? "w" : B.heat ? "heat" : "w") : theme === "REC_FOREST" ? "rf" : theme === "TIDAL_FLAT" ? "tidal" : theme === "FIRST_COME" ? "firstCome" : theme === "FLEX_TIME" ? "flex" : theme === "VR_TOUR" ? "vr" : theme === "DUMP_STATION" ? "dump" : theme === "EXCELLENT" ? "best" : null;
  if (lead && B[lead]) out.push(B[lead]);
  for (const k of ["movePark", "heater", "w", "heat", "vr", "dump", "best", "rf", "tidal", "flex", "firstCome", "invite", "fire", "pet", "park"]) if (k !== lead && B[k]) out.push(B[k]);
  const no = noKeys(c).filter((k) => NO_CARD.includes(k) && !(k === "BIG_DOG" && pet)).slice(0, maxNo).map(noBadge);
  const top = out.slice(0, max);
  return `${top.join("")}${top.length && no.length ? '<i class="bdg-br" aria-hidden="true"></i>' : ""}${no.join("")}`;
}
const dot = () => "";

// ── 오픈 신호 ────
function openingOf(c) {
  const o = S.openings.get(String(c.id));
  if (!o || o.kind === "접수 마감") return null;
  const dd = Math.ceil((Date.parse(o.at) - Date.now()) / 864e5);
  if (dd < 0 || dd > 30) return null;
  return { ...o, dd, txt: dd <= 0 ? "오늘 오픈" : `오픈 D-${dd}` };
}

// ── 사이트·상품 타입(build-site-types.mjs → c.st = [[code, count, g, sub]]) ─────
function isPublicPark(c) {
  return c.du === "park" || (c.types ?? []).includes("공원");
}
const BUNGALOW_RE = /방갈로|원두막|오두막|캐빈|통나무|캠핑하우스|이글루|돔하우스|코티지/;
const PENSION_RE = /펜션|객실|독채|빌라|스테이|룸|민박/;
const isBungalow = (c) => (c.st ?? []).some((t) => (t[0] === "BUNGALOW" || t[0] === "HOUSE") && BUNGALOW_RE.test(t[3] ?? "")) || /방갈로|원두막/.test(c.name ?? "");
const isPension = (c) => (c.st ?? []).some((t) => (t[0] === "PENSION" || t[0] === "HOUSE") && PENSION_RE.test(t[3] ?? "")) || /펜션|풀빌라/.test(c.name ?? "");
const firmStBungalow = (c) => (c.st ?? []).find((t) => (t[0] === "BUNGALOW" || t[0] === "HOUSE") && t[2] !== "m" && BUNGALOW_RE.test(t[3] ?? ""));
const firmStPension = (c) => (c.st ?? []).find((t) => (t[0] === "PENSION" || t[0] === "HOUSE") && t[2] !== "m" && PENSION_RE.test(t[3] ?? ""));
const STYPES = [
  ["DECK", "데크", "layers"], ["DUPLEX_DECK", "복층 데크", "layers"], ["TARP_ZONE", "타프존", "tent"], ["GLAMPING", "글램핑", "glamping"],
  ["CARAVAN", "카라반", "caravan"], ["BUNGALOW", "방갈로", "tent"], ["PENSION", "펜션", "home"], ["HOUSE", "숙박동", "home"], ["AUTO", "오토캠핑", "car"], ["RV", "캠핑카·트레일러", "caravan"],
  ["CAR_CAMP", "차박", "car"], ["PET_SITE", "반려견 전용", "paw"], ["SOLO", "솔로·백패킹", "tent"], ["EQUIPPED", "장비 포함", "tent"],
  ["PRIVATE_BATH", "개별 화장실", "toilet"], ["PITCH", "일반 사이트", "tent"],
];
const ST = Object.fromEntries(STYPES.map(([k, l, i]) => [k, { label: l, icon: i }]));
const hasType = (c, k) => {
  if (k === "BUNGALOW") return isBungalow(c);
  if (k === "PENSION") return isPension(c);
  if (k === "HOUSE") return isBungalow(c) || isPension(c);
  if (k === "AUTO") return !isPublicPark(c) && ((c.types ?? []).includes("자동차야영장") || (c.st ?? []).some((t) => t[0] === "AUTO") || (c.auto && !c.du));
  return (c.st ?? []).some((t) => t[0] === k);
};
// 카드 한 줄: 일반 사이트 말고 다른 타입이 있으면 그것을 먼저(최대 4개).
function typeLine2(c) {
  const st = (c.st ?? []).filter((t) => t[0] !== "PRIVATE_BATH");
  const other = st.filter((t) => t[0] !== "PITCH");
  const list = (other.length ? other : st).slice(0, 4);
  return list.filter(([k]) => ST[k]).map(([k, n, , sub]) => `${(k === "HOUSE" || k === "BUNGALOW" || k === "PENSION") && sub ? sub : ST[k].label}${n ? ` ${fmt(n)}` : ""}`).join(" · ");
}
// ── 숙박 상품 배지(소유자 2026-10-21: 겨울엔 글램핑·카라반·방갈로 유무가 중요) ─────
// 근거: 고캠핑 업종(c.types) 또는 등록·운영자 근거 사이트 타입(c.st, 후기 언급 m 제외) · 트레일러는 고캠핑 c.trailer.
// 배지에 나온 타입은 같은 카드의 타입 줄에서 뺀다(중복 금지).
const firmSt = (c, k) => (c.st ?? []).find((t) => t[0] === k && t[2] !== "m");
const HOUSE_SUB = /^(방갈로|캐빈|오두막|통나무집|코티지|트리하우스|이글루|돔하우스|캠핑하우스|독채|펜션)$/;
const STAYS = [
  ["GLAMPING", "glamp", "glamping", (c) => (c.types ?? []).includes("글램핑") || Boolean(firmSt(c, "GLAMPING")), (c) => (heated(c, "g") ? "난방 글램핑" : "글램핑")],
  ["CARAVAN", "caravan", "caravan", (c) => (c.types ?? []).includes("카라반") || Boolean(firmSt(c, "CARAVAN")), (c) => (heated(c, "c") ? "난방 카라반" : "카라반")],
  ["BUNGALOW", "bungalow", "tent", (c) => Boolean(firmStBungalow(c)), (c) => firmStBungalow(c)?.[3] || "방갈로"],
  ["PENSION", "pension", "home", (c) => Boolean(firmStPension(c)), (c) => firmStPension(c)?.[3] || "펜션"],
  ["HOUSE", "house", "home", (c) => Boolean(firmSt(c, "HOUSE")) && !firmStBungalow(c) && !firmStPension(c), (c) => { const sub = firmSt(c, "HOUSE")?.[3]; return HOUSE_SUB.test(sub ?? "") ? sub : "숙박동"; }],
  ["RV", "rv", "caravan", (c) => c.trailer === true || c.caravan === true || Boolean(firmSt(c, "RV")), () => "트레일러 입장"],
];
const STAY_KEYS = new Set(STAYS.map(([k]) => k));
const stayKinds = (c) => (c._stay ??= STAYS.filter(([, , , t]) => t(c)).map(([k]) => k));
const stayBadges = (c, max = 4) => STAYS.filter(([k]) => stayKinds(c).includes(k)).slice(0, max).map(([k, cls, icon, , label]) => `<span class="bdg bdg-stay bdg-${cls}" data-stay="${k}">${ic(icon)}${esc(label(c))}</span>`).join("");
// 겨울 기능
const SNOW_IC = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 2v20M4 7l16 10M20 7 4 17M9 3.5l3 2 3-2M9 20.5l3-2 3 2"/></svg>';
const heated = (c, k) => (c.heat ?? []).includes(k);
const winterOpen = (c) => c.win === 1;
function wxAlert(c) {
  if (c._wx !== undefined) return c._wx;
  const fc = S.fc, row = fc?.camps?.[c.id];
  if (!row) return (c._wx = null);
  const [g, l, t] = row, today = fc.today, days = new Map();
  for (const [d, v] of Object.entries(fc.short?.grids?.[g] ?? {})) if (d >= today) days.set(d, { d, w: `${v[1] ?? ""} ${v[0] ?? ""}`, tmin: v[2] });
  const L = fc.mid?.land?.[l] ?? {}, T = fc.mid?.ta?.[t] ?? {};
  for (const d of new Set([...Object.keys(L), ...Object.keys(T)])) if (d >= today && !days.has(d)) days.set(d, { d, w: (L[d] ?? []).slice(0, 2).join(" "), tmin: (T[d] ?? [])[0] });
  const w = [...days.values()].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 7);
  const snow = w.find((x) => /눈/.test(x.w));
  const lows = w.map((x) => x.tmin).filter((x) => x != null && Number.isFinite(Number(x))).map(Number);
  const min = lows.length ? Math.min(...lows) : null;
  if (!snow && !(min != null && min < 0)) return (c._wx = null);
  const md = (d) => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;
  return (c._wx = { snow: snow?.d ?? null, min: min != null && min < 0 ? min : null, txt: snow ? `눈 예보 ${md(snow.d)}${min != null && min < 0 ? ` · ${min}°` : ""}` : `영하 ${min}° 예보` });
}
const wxBadge = () => "";
// ── 사이트·숙박 상품 뱃지 (오토캠핑, 데크, 카라반, 트레일러 등 전수 뱃지화) ──
function siteBadges(c, max = 5) {
  const list = [];
  // 1. 숙박 형태(글램핑, 카라반, 방갈로·숙박동, 트레일러 입장)
  for (const [k, cls, icon, test, label] of STAYS) {
    if (test(c)) list.push({ k, cls: `bdg-${cls}`, icon, label: label(c) });
  }
  const shownStays = new Set(list.map((x) => x.k));
  const bungSrc = firmStBungalow(c)?.[0], penSrc = firmStPension(c)?.[0];
  if (bungSrc) shownStays.add(bungSrc);
  if (penSrc) shownStays.add(penSrc);

  // 2. c.st의 나머지 사이트 타입 (오토캠핑, 데크, 타프존, 차박 등)
  const st = (c.st ?? []).filter((t) => t[0] !== "PRIVATE_BATH" && !shownStays.has(t[0]) && !(STAY_KEYS.has(t[0]) && t[2] === "m"));
  const other = st.filter((t) => t[0] !== "PITCH");
  const restList = (other.length ? other : st).filter(([k]) => ST[k]); // 알 수 없는 타입 코드(GENERAL 등)는 숨긴다

  for (const [k, n, , sub] of restList) {
    const info = ST[k] || { label: k, icon: "tent" };
    const label = `${k === "HOUSE" && sub ? sub : info.label}${n ? ` ${fmt(n)}` : ""}`;
    const cls = k === "AUTO" ? "bdg-auto" : (k === "DECK" || k === "DUPLEX_DECK") ? "bdg-deck" : k === "TARP_ZONE" ? "bdg-tarp" : k === "CAR_CAMP" ? "bdg-car" : "bdg-site";
    list.push({ k, cls, icon: info.icon || "tent", label });
    if (k === "AUTO" && isMoveParking(c)) {
      list.push({ k: "AUTO_MOVE", cls: "bdg-park-move bdg-stay", icon: "car", label: "이동주차" });
    }
  }

  // 3. 둘 다 없으면 typeLine fallback
  if (!list.length) {
    const tl = typeLine(c);
    if (tl) {
      tl.split(" · ").slice(0, 3).forEach((lbl) => {
        list.push({ k: "PITCH", cls: "bdg-site", icon: "tent", label: lbl });
      });
    } else {
      list.push({ k: "PITCH", cls: "bdg-site", icon: "tent", label: "야영장" });
    }
  }

  return dedupeStayBadgeList(list).slice(0, max).map((b) => `<span class="bdg bdg-stay ${b.cls}" data-stay="${b.k}">${ic(b.icon)}${esc(b.label)}</span>`).join("");
}
function stayBadgeKey(label) {
  return String(label ?? "").replace(/\s[\d,]+$/, "").trim();
}
function dedupeStayBadgeList(list) {
  const seen = new Set();
  return list.filter((b) => {
    const k = stayBadgeKey(b.label);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const typeRow = (c, extra = "") => {
  const b = siteBadges(c) + (extra ? `<span class="bdg bdg-stay bdg-size">${ic("size")}${esc(extra)}</span>` : "");
  return { b: true, rest: "", html: `<div class="card-types has-stay"><div class="stay-bdgs">${b}</div></div>` };
};

// ── 필터 ────
// 요금대 필터는 텐트 사이트 요금으로(글램핑·펜션 요금이 섞인 범위로 거르지 않게). 사이트 요금을 모르면 전체 범위.
const campFeeMin = (c) => tierOf(c, "site")?.[1] ?? c.fee?.min ?? c.pf?.p?.min;
const campFeeMax = (c) => tierOf(c, "site")?.[2] ?? c.fee?.max ?? c.pf?.p?.max ?? campFeeMin(c);
// 지역은 모든 화면에서 같은 8개 권역을 사용한다. 서울·경기·인천은
// 서로 다른 선택지로 분리하고, 충청·전라·경상만 하위 시도를 묶는다.
const REGION_GROUPS = [
  ["서울", "서울", ["서울"]], ["경기", "경기", ["경기"]], ["인천", "인천", ["인천"]],
  ["강원", "강원", ["강원"]], ["충청", "충청", ["충북", "충남", "대전", "세종"]],
  ["전라", "전라", ["전북", "전남", "광주"]], ["경상", "경상", ["경북", "경남", "대구", "부산", "울산"]],
  ["제주", "제주", ["제주"]],
];
const REGION_KEYS = new Set(REGION_GROUPS.map(([k]) => k));
const REGION_OF = Object.fromEntries(REGION_GROUPS.flatMap(([k, , sidos]) => sidos.map((s) => [s, k])));
const AREA_OF = REGION_OF;
const AREAS = [["all", "전국"], ...REGION_GROUPS.map(([k, l]) => [k, l])];
const LEGACY_AREA = { "서울·경기": ["서울", "경기"], 전국: [], all: [] };
const normalizeAreaKeys = (value) => {
  const raw = Array.isArray(value) ? value : String(value ?? "").split(",");
  const out = [];
  for (const item of raw) {
    const v = String(item).trim();
    const mapped = LEGACY_AREA[v] ?? (REGION_KEYS.has(v) ? [v] : REGION_OF[v] ? [REGION_OF[v]] : []);
    for (const k of mapped) if (!out.includes(k)) out.push(k);
  }
  return out;
};
const regionKeys = () => (Array.isArray(S.areas) ? S.areas : normalizeAreaKeys(S.area));
const setRegionKeys = (value) => {
  const keys = normalizeAreaKeys(value);
  S.areas = keys;
  S.area = keys.length === 1 ? keys[0] : "all";
  return keys;
};
const regionSelected = (key) => {
  const keys = regionKeys();
  return key === "all" ? keys.length === 0 : keys.includes(key);
};
const regionMatches = (c, keys = regionKeys()) => !keys.length || keys.includes(REGION_OF[sidoShort(c.sido)]);
const toggleRegion = (key) => setRegionKeys(key === "all" ? [] : (regionKeys().includes(key) ? regionKeys().filter((x) => x !== key) : [...regionKeys(), key]));
const QUICK = {
  power: { label: "전기", icon: "bolt", cls: "volt", test: (c) => pos(facts(c).power) && facts(c).power.ok },
  fire: { label: "장작", icon: "firewood", cls: "flame", test: (c) => pos(facts(c).fire) && facts(c).fire.kind === "FIREWOOD_OK" },
  park: { label: "텐트 옆 주차", icon: "car", cls: "cobalt", test: (c) => pos(facts(c).park) && facts(c).park.ok === true },
  pet: { label: "반려견", icon: "paw", cls: "ink", test: (c) => pos(facts(c).pet) && facts(c).pet.ok },
  glamp: { label: "글램핑", icon: "glamping", cls: "glamp", test: (c) => stayKinds(c).includes("GLAMPING") },
  caravan: { label: "카라반", icon: "caravan", cls: "caravan", test: (c) => stayKinds(c).includes("CARAVAN") },
  bungalow: { label: "방갈로", icon: "tent", cls: "bungalow", test: (c) => isBungalow(c) },
  pension: { label: "펜션", icon: "home", cls: "pension", test: (c) => isPension(c) },
  house: { label: "방갈로·숙박동", icon: "home", cls: "house", test: (c) => hasType(c, "HOUSE") },
};
// 테마 아이콘(소유자 2026-10-20 지정 SVG). 모두 currentColor, 글자 왼쪽 1.1em.
const TH_SVG = {
  UNIQUE: ["0 0 24 24", '<path fill="currentColor" d="M10 2.5l1.9 5.1 5.1 1.9-5.1 1.9L10 16.5l-1.9-5.1L3 9.5l5.1-1.9zM18 13l1 2.6 2.5.9-2.5 1-1 2.5-.9-2.5-2.6-1 2.6-.9z"/>'],
  POPULAR: ["0 0 24 24", '<path fill="currentColor" d="M12.6 2c.6 3.6 5.9 6 5.9 12a6.5 6.5 0 0 1-13 0c0-3 1.6-5 3.2-6.3-.1 2 .8 3.4 2.1 3.6-.4-3.3.2-6.6 1.8-9.3z"/>'],
  VALLEY: ["0 0 24 24", '<path fill="currentColor" d="M6.18 10.95l2.54 3.175l.084 .093a1 1 0 0 0 1.403 -.01l1.637 -1.638l1.324 1.985a1 1 0 0 0 1.457 .226l3.632 -2.906l3.647 7.697a1 1 0 0 1 -.904 1.428h-18a1 1 0 0 1 -.904 -1.428zm5.82 -7.878a3.3 3.3 0 0 1 2.983 1.888l2.394 5.057l-3.15 2.52l-1.395 -2.092l-.075 -.099a1 1 0 0 0 -1.464 -.053l-1.711 1.709l-1.301 -1.627l-1.151 -1.435l1.888 -3.98a3.3 3.3 0 0 1 2.982 -1.888"/>'],
  FOREST: ["0 0 24 24", '<path fill="currentColor" d="M14.14 12h-.06c.81 0 1.28-.91.82-1.57L9.82 3.17a1 1 0 0 0-1.64 0L3.1 10.43c-.46.66.01 1.57.82 1.57h-.06L.99 16.46c-.43.66.05 1.54.84 1.54H7v2c0 1.1.9 2 2 2s2-.9 2-2v-2h5.17c.79 0 1.27-.88.84-1.54z" /><path fill="currentColor" d="M23.01 16.46L20.14 12h-.06c.81 0 1.28-.91.82-1.57l-5.08-7.26a1 1 0 0 0-1.64 0l-1.57 2.24l3.11 4.44a2.004 2.004 0 0 1-.16 2.5l2.29 3.57c.4.62.42 1.4.07 2.04c-.01.02-.02.03-.03.04h4.28c.79 0 1.27-.88.84-1.54M13 20c0 1.1.9 2 2 2s2-.9 2-2v-1h-4z" />'],
  BEACH: ["0 0 16 16", '<path fill="currentColor" d="M11.914 1.556a4.18 4.18 0 0 0-5.694 1.52l-.152.263a.5.5 0 0 0 .183.684l2.648 1.522L7.27 8.392c-1.45.189-2.680 1.13-3.46 2.394q.13-.03.269-.035a1.5 1.5 0 0 1 1.484 1.027a.55.55 0 0 0 .192.29a.4.4 0 0 0 .235.075a.4.4 0 0 0 .228-.067a.46.46 0 0 0 .171-.247a1.5 1.5 0 0 1 2.837 0c.05.143.118.211.171.247c.062.042.14.067.229.066a.4.4 0 0 0 .234-.074a.55.55 0 0 0 .192-.29a1.5 1.5 0 0 1 1.753-.992c-.766-1.244-1.969-2.174-3.389-2.384l1.349-2.36l2.840 1.632a.5.5 0 0 0 .681-.182l.153-.264a4.14 4.14 0 0 0-1.526-5.672m-7.3 10.537a.5.5 0 0 0-.96.038c-.125.512-.358.78-.613.935c-.273.165-.628.233-1.041.233a.5.5 0 1 0 0 1c.504 0 1.066-.08 1.558-.377c.244-.148.459-.341.636-.585c.961 1.08 2.68 1.074 3.615-.019c.951 1.113 2.716 1.1 3.666-.04a2.8 2.8 0 0 0 2.142 1.021a.5.5 0 0 0 0-1c-.716 0-1.429-.468-1.664-1.201a.5.5 0 0 0-.95-.005c-.465 1.401-2.27 1.377-2.722.06a.5.5 0 0 0-.945 0c-.453 1.317-2.257 1.341-2.721-.06" />'],
  "T:BUNGALOW": ["0 0 24 24", '<path fill="currentColor" fill-rule="evenodd" d="M11 2.5h2l-.4.7L22 20h-20l9.4-16.8zM12 9.5 8 18h8z"/>'],
  "T:PENSION": ["0 0 24 24", '<path fill="currentColor" d="M12.707 2.293l9 9c.63 .63 .184 1.707 -.707 1.707h-1v6a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-6h-1c-.89 0 -1.337 -1.077 -.707 -1.707l9 -9a1 1 0 0 1 1.414 0m.793 8.707h-3a1.5 1.5 0 0 0 -1.5 1.5v3a1.5 1.5 0 0 0 1.5 1.5h3a1.5 1.5 0 0 0 1.5 -1.5v-3a1.5 1.5 0 0 0 -1.5 -1.5"/>'],
  "T:HOUSE": ["0 0 24 24", '<path fill="currentColor" d="M12.707 2.293l9 9c.63 .63 .184 1.707 -.707 1.707h-1v6a3 3 0 0 1 -3 3h-10a3 3 0 0 1 -3 -3v-6h-1c-.89 0 -1.337 -1.077 -.707 -1.707l9 -9a1 1 0 0 1 1.414 0m.793 8.707h-3a1.5 1.5 0 0 0 -1.5 1.5v3a1.5 1.5 0 0 0 1.5 1.5h3a1.5 1.5 0 0 0 1.5 -1.5v-3a1.5 1.5 0 0 0 -1.5 -1.5"/>'],
  LAKE: ["0 0 24 24", '<path fill="currentColor" d="M2 22c0-.55.45-1 1-1c.87 0 1.73-.24 2.53-.7c.29-.16.65-.17.94 0c1.59.9 3.48.9 5.06 0a.98.98 0 0 1 .94 0c1.59.9 3.48.9 5.06 0a.98.98 0 0 1 .94 0c.8.46 1.66.7 2.53.7c.55 0 1 .45 1 1s-.45 1-1 1c-1.03 0-2.06-.25-3-.75a6.36 6.36 0 0 1-6.09-.05c-1.79.87-3.92.98-5.58-.14C5.3 22.69 4.15 23 3 23c-.55 0-1-.45-1-1M12 5.5c-1.1 0-2 .9-2 2s.9 2 2 2s2-.9 2-2s-.9-2-2-2m9.47 12.95c-.42.14-.9.28-1.41.42c-.53-.15-1.03-.43-1.45-.77a.98.98 0 0 0-1.23 0c-.66.53-1.48.9-2.38.9s-1.72-.37-2.39-.91a.99.99 0 0 0-1.22 0c-.67.54-1.49.91-2.39.91s-1.72-.37-2.39-.91c-.35-.29-.87-.28-1.23 0c-.43.35-.92.62-1.45.77c-.51-.14-.98-.28-1.4-.42c-.92-.3-.92-1.6 0-1.9c1.21-.39 2.79-.82 4.6-1.13l1.35-4.17c.31-.95 1.32-1.47 2.27-1.16c.09.03.19.07.27.11l2.47 1.3l2.84-1.5l1.65-3.71l-.36-.93c-.1-.25-.09-.52.02-.76l.74-1.68a1 1 0 0 1 1.32-.51l1.37.61a1 1 0 0 1 .5 1.32l-.75 1.68c-.11.24-.31.43-.56.53l-.9.36l-3.72 8.34c2.33.3 4.35.84 5.82 1.31c.93.3.94 1.6.01 1.9m-6.45-5.49l-.59.31c-.58.31-1.28.31-1.86 0l-.81-.43l-.71 2.17c.31 0 .63-.01.95-.01c.71 0 1.4.03 2.07.08z"/>'],
  FAMILY: ["0 0 24 24", '<path fill="currentColor" d="M17 3.34a10 10 0 1 1 -14.995 8.984l-.005 -.324l.005 -.324a10 10 0 0 1 7.046 -9.232a3 3 0 0 0 2.949 3.556a1 1 0 0 0 0 -2l-.117 -.007a1 1 0 0 1 .117 -1.993c1.726 0 3.453 .447 5 1.34zm-1.8 10.946a1 1 0 0 0 -1.414 .014a2.5 2.5 0 0 1 -3.572 0a1 1 0 0 0 -1.428 1.4a4.5 4.5 0 0 0 6.428 0a1 1 0 0 0 -.014 -1.414zm-6.19 -5.286l-.127 .007a1 1 0 0 0 .117 1.993l.127 -.007a1 1 0 0 0 -.117 -1.993zm6 0l-.127 .007a1 1 0 0 0 .117 1.993l.127 -.007a1 1 0 0 0 -.117 -1.993z"/>'],
  PET: ["0 0 24 24", '<g fill="currentColor"><path d="M12 10c-1.32 0 -1.983 .421 -2.931 1.924l-.244 .398l-.395 .688a50.89 50.89 0 0 0 -.141 .254c-.24 .434 -.571 .753 -1.139 1.142l-.55 .365c-.94 .627 -1.432 1.118 -1.707 1.955c-.124 .338 -.196 .853 -.193 1.28c0 1.687 1.198 2.994 2.8 2.994l.242 -.006c.119 -.006 .234 -.017 .354 -.034l.248 -.043l.132 -.028l.291 -.073l.162 -.045l.57 -.17l.763 -.243l.455 -.136c.53 -.15 .94 -.222 1.283 -.222c.344 0 .753 .073 1.283 .222l.455 .136l.764 .242l.569 .171l.312 .084c.097 .024 .187 .045 .273 .062l.248 .043c.12 .017 .235 .028 .354 .034l.242 .006c1.602 0 2.8 -1.307 2.8 -3c0 -.427 -.073 -.939 -.207 -1.306c-.236 -.724 -.677 -1.223 -1.48 -1.83l-.257 -.19l-.528 -.38c-.642 -.47 -1.003 -.826 -1.253 -1.278l-.27 -.485l-.252 -.432c-1.011 -1.696 -1.618 -2.099 -3.053 -2.099z"/><path d="M19.78 7h-.03c-1.219 .02 -2.35 1.066 -2.908 2.504c-.69 1.775 -.348 3.72 1.075 4.333c.256 .109 .527 .163 .801 .163c1.231 0 2.38 -1.053 2.943 -2.504c.686 -1.774 .34 -3.72 -1.076 -4.332a2.05 2.05 0 0 0 -.804 -.164z"/><path d="M9.025 3c-.112 0 -.185 .002 -.27 .015l-.093 .016c-1.532 .206 -2.397 1.989 -2.108 3.855c.272 1.725 1.462 3.114 2.92 3.114l.187 -.005a1.26 1.26 0 0 0 .084 -.01l.092 -.016c1.533 -.206 2.397 -1.989 2.108 -3.855c-.27 -1.727 -1.46 -3.114 -2.92 -3.114z"/><path d="M14.972 3c-1.459 0 -2.647 1.388 -2.916 3.113c-.29 1.867 .574 3.65 2.174 3.867c.103 .013 .2 .02 .296 .02c1.39 0 2.543 -1.265 2.877 -2.883l.041 -.23c.29 -1.867 -.574 -3.65 -2.174 -3.867a2.154 2.154 0 0 0 -.298 -.02z"/><path d="M4.217 7c-.274 0 -.544 .054 -.797 .161c-1.426 .615 -1.767 2.562 -1.078 4.335c.563 1.451 1.71 2.504 2.941 2.504c.274 0 .544 -.054 .797 -.161c1.426 -.615 1.767 -2.562 1.078 -4.335c-.563 -1.451 -1.71 -2.504 -2.941 -2.504z"/></g>'],
  "T:DECK": ["0 0 24 24", '<g fill="currentColor"><path d="M19 17v3a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-3z"/><path d="M11 17v3a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-3z"/><path d="M20 12a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1z"/><path d="M8.707 3.293l2 2a1 1 0 0 1 .293 .707v5h-6v-5a1 1 0 0 1 .293 -.707l2 -2a1 1 0 0 1 1.414 0"/><path d="M16.707 3.293l2 2a1 1 0 0 1 .293 .707v5h-6v-5a1 1 0 0 1 .293 -.707l2 -2a1 1 0 0 1 1.414 0"/></g>'],
  GLAMPING: ["0 0 24 24", '<path fill="currentColor" d="M2 21v-3q0-.325.1-.625t.3-.575l8.35-11.25L9.6 4q-.125-.175-.175-.362T9.4 3.263t.125-.363t.275-.3q.35-.25.75-.2t.65.4l.8 1.075l.8-1.075q.25-.35.65-.4t.75.2t.4.65t-.2.75l-1.15 1.55L21.6 16.8q.2.275.3.575T22 18v3q0 .425-.287.713T21 22H3q-.425 0-.712-.288T2 21m6.225-1h7.55L12 14.725z"/>'],
  CARAVAN: ["0 0 24 24", '<path fill="currentColor" d="M5 7a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2a3 3 0 0 0 3 3a3 3 0 0 0 3-3h8v-2h-2V9a2 2 0 0 0-2-2zm0 2h5v3H5zm8 0h4v3h-4zm-3 7a1 1 0 0 1 1 1a1 1 0 0 1-1 1a1 1 0 0 1-1-1a1 1 0 0 1 1-1"/>'],
  AUTO: ["0 0 24 24", '<path fill="currentColor" d="m20.77 9.16l-1.37-4.1a2.99 2.99 0 0 0-2.85-2.05H7.44a3 3 0 0 0-2.85 2.05l-1.37 4.1c-.72.3-1.23 1.02-1.23 1.84v5a2 2 0 0 0 1 1.72V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-2h12v2c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-2.28a2 2 0 0 0 1-1.72v-5c0-.83-.51-1.54-1.23-1.84ZM19 13.5c0 .83-.67 1.5-1.5 1.5s-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5s1.5.67 1.5 1.5m-11 0c0 .83-.67 1.5-1.5 1.5S5 14.33 5 13.5S5.67 12 6.5 12s1.5.67 1.5 1.5M20 11v5zM7.44 5h9.12a1 1 0 0 1 .95.68L18.62 9H5.39L6.5 5.68A1 1 0 0 1 7.45 5Z"/>'],
  VISITOR: ["0 0 14 14", '<path fill="currentColor" fill-rule="evenodd" d="M9.718.338a.62.62 0 0 0-.504.722a.63.63 0 0 0 .731.503q.198-.035.398-.067c.145-.022.257.046.305.14c.476.925.9 1.838 1.194 2.782c-.378.172-.801.368-1.223.573a16 16 0 0 1-.242 1.394v.004l-.003.009q-.158.723-.416 1.454c-.144.403-.47.787-.802 1.123c-.405.41-.208 1.09.363 1.01l.445 1.702q-.85.275-1.688.65a.737.737 0 0 0-.374.98c.17.372.614.538.991.37a14.8 14.8 0 0 1 4.444-1.217a.743.743 0 0 0 .658-.82a.75.75 0 0 0-.83-.652q-.898.103-1.756.295l-.443-1.691c1.727-.695 2.728-2.506 2.388-4.305c-.29-1.527-.915-2.913-1.588-4.222A1.55 1.55 0 0 0 10.14.267q-.212.033-.422.07M4.063.352a1.58 1.58 0 0 0-1.62.808C1.746 2.467 1.095 3.852.78 5.371a3.7 3.7 0 0 0 .323 2.434a3.8 3.8 0 0 0 1.983 1.811l-.471 1.678a17 17 0 0 0-1.793-.272a.75.75 0 0 0-.147 1.493a15 15 0 0 1 2.294.402c.735.188 1.453.434 2.172.742a.75.75 0 1 0 .59-1.38a17 17 0 0 0-1.663-.61l.47-1.674c1.842.25 3.625-.82 4.24-2.548c.156-.435.278-.873.376-1.312l.002-.01c.232-1.04.328-2.092.384-3.12a1.525 1.525 0 0 0-1-1.506A20.6 20.6 0 0 0 4.063.352m3.873 5.51l.001-.006c.21-.939.3-1.912.355-2.92c.006-.101-.055-.216-.194-.268a19.3 19.3 0 0 0-4.21-1.079a.33.33 0 0 0-.342.159c-.682 1.28-1.264 2.537-1.541 3.876a3 3 0 0 0-.044.308c.934-.084 2.113-.17 3.032-.167c.888.003 2.027.089 2.925.172z" clip-rule="evenodd" />'],
  PICNIC: ["0 0 24 24", '<path fill="currentColor" d="M5.61 6.275a.977.977 0 1 0 0 1.954h1.376c.098 0 .186.057.225.146l.625 1.534a.24.24 0 0 1 0 .244l-.342.43a.244.244 0 0 1-.293.068a4.8 4.8 0 0 0-2.08-.469c-3.76.003-6.107 4.075-4.225 7.33s6.582 3.25 8.46-.007a5 5 0 0 0 .512-1.276a.235.235 0 0 1 .234-.186h.391a.98.98 0 0 0 .791-.4l4.181-5.705a.24.24 0 0 1 .225-.097a.235.235 0 0 1 .176.205l.273.742a.244.244 0 0 1-.088.293c-3.067 2.174-2.63 6.854.786 8.423c3.416 1.57 7.25-1.148 6.901-4.892a4.884 4.884 0 0 0-4.942-4.43a5 5 0 0 0-.537 0a.234.234 0 0 1-.264-.156l-1.23-3.301a.3.3 0 0 1 0-.206a.27.27 0 0 1 .156-.117l1.71-.43a.977.977 0 0 0-.48-1.895l-2.49.626c-.42.09-.778.362-.977.742c-.195.367-.227.8-.088 1.192l.078.205c.06.13-.01.282-.146.322L9.77 8.874a.235.235 0 0 1-.302-.137l-.118-.274a.18.18 0 0 1 0-.156a.19.19 0 0 1 .147-.078a.977.977 0 0 0 0-1.954Zm-.49 11.722c-2.255.007-3.672-2.431-2.55-4.388s3.942-1.965 5.076-.015q.038.066.073.134a.27.27 0 0 1 0 .244a.26.26 0 0 1-.205.118H5.12a.977.977 0 0 0 0 1.953h2.383a.24.24 0 0 1 .205.118c.04.073.04.161 0 .234a2.93 2.93 0 0 1-2.588 1.602m4.934-3.985a.1.1 0 0 1-.098 0a.1.1 0 0 1-.078-.059a4.8 4.8 0 0 0-.85-1.846a.254.254 0 0 1 0-.303l.547-.781a.2.2 0 0 1 .107 0l2.765-.977c.1-.037.213 0 .273.088c.067.082.067.2 0 .283Zm8.791 3.985a2.93 2.93 0 0 1-2.93-2.930a2.93 2.93 0 0 1 .781-1.954a.22.22 0 0 1 .146-.137a.25.25 0 0 1 .186.156l.82 2.228c.14.386.508.644.919.644q.175 0 .342-.058a.977.977 0 0 0 .576-1.26l-.977-2.56c2.256 0 3.666 2.442 2.538 4.396a2.93 2.93 0 0 1-2.538 1.465Z" />'],
  PARK: ["0 0 15 15", '<path fill="currentColor" d="M13.5 3v3h1v2.75h.5v1.5h-.5V13h-1v-2.75h-1v1.25h-1v-1.25h-8v1.25h-1v-1.25h-1V13h-1v-2.75H0v-1.5h.5V6h1V3zm0 4v1h-1v.75h1zm-2 1h-8v.75h8zm-10-1v1.75h1V8h-1z" />'],
  WINTER: ["0 0 50 50", '<path fill="currentColor" d="M23 47.689v-6.342l-3.357 1.992L18 42.305v-2.229l5-2.986v-4.168l-4 2.451v-4.416l-4 2.094v5.99l-1.653 1.23L12 39.160v-4.012L6.426 38.27L4 37.271v-2.529l5.685-3.17L6 29.75v-2.32l2.123-1.127l5.214 3.068l3.612-2.084l-.082-.065l-3.665-2.123l3.568-2.228l-3.577-2.083L7.98 23.84L6 22.871v-2.307l3.542-1.978L4 15.533v-2.529l2.321-1.114L12 15.087v-4.076l1.485-1.127l1.943 1.18l-.056 6.105l3.673 2.122l.033-4.311L23 17.079v-4.167l-5-2.988V7.71l1.643-1.05L23 8.652V2.324L24.994 1L27 2.324v6.328l3.906-2.031L33 7.84v1.992l-6 3.08v4.167l4-2.267v4.534l4-2.084v-6.524l1.455-.866l1.545.865v4.167l5.842-3.08L46 13.042v2.359l-5.495 3.17L44 20.525v2.254l-1.83.996l-5.327-3.158l-3.679 2.346l3.549 2.228l-3.659 2.122l3.772 1.992l5.389-2.986L44 27.535v2.15l-3.32 1.887l5.32 3.170v2.49l-2.522 1.037L38 35.281v3.955l-1.52 1.049L35 39.236v-6.002l-4-2.213v4.168l-4-2.268v4.168l5 2.986v2.359l-1.647.904L27 41.348v6.342L24.994 49zm-1.466-22.597L23.420 28h3.514l1.613-2.908L26.843 22h-3.514z" />'],
  WATER_PLAY: ["0 0 256 256", '<path fill="currentColor" d="M128 24a104 104 0 1 0 104 104A104.11 104.11 0 0 0 128 24m83.44 76A196 196 0 0 0 165 91a196 196 0 0 0-9-46.440A88.43 88.43 0 0 1 211.44 100M85 51.24a188.3 188.3 0 0 1 67.3 39.21a196.3 196.3 0 0 0-112.22 34.06A88.07 88.07 0 0 1 85 51.24m46.48 164.68a196.3 196.3 0 0 0 34.06-112.23A188.3 188.3 0 0 1 204.76 171a88.07 88.07 0 0 1-73.27 44.92Z" />'],
  "T:CAR_CAMP": ["0 0 24 24", '<g fill="currentColor"><path d="M3 19.723V21a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h12v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.277A1.99 1.99 0 0 0 22 18v-3c0-.831-.507-1.542-1.228-1.845l-1.368-4.104A2.995 2.995 0 0 0 16.559 7H7.441a2.995 2.995 0 0 0-2.845 2.051l-1.368 4.104A2 2 0 0 0 2 15v3c0 .738.404 1.376 1 1.723M5.5 18a1.5 1.5 0 1 1 .001-3.001A1.5 1.5 0 0 1 5.5 18m13 0a1.5 1.5 0 1 1 .001-3.001A1.5 1.5 0 0 1 18.5 18M7.441 9h9.117a1 1 0 0 1 .949.684L18.613 13H5.387l1.105-3.316c.137-.409.519-.684.949-.684"/><path d="M22 7.388V5.279l-9.684-3.228a1 1 0 0 0-.658.009L2 5.572V7.7l10.015-3.642z"/></g>'],
  TIDAL_FLAT: ["0 0 24 24", '<path fill="currentColor" d="M16.231 3.349a2.9 2.9 0 0 0-1.717-.598c-1.032-.024-2.007.453-2.688.937c-1.324-.809-2.505-.842-3.456-.297c-.841.482-1.345 1.335-1.612 2.048c-1.32.13-2.192.733-2.644 1.622c-.42.824-.412 1.772-.282 2.524l-.06.063l-.111.082c-.43.27-.63.77-.731 1.13a5.3 5.3 0 0 0-.18 1.333c-.006.455.037.93.143 1.347c.096.373.287.875.707 1.162l5.24 3.573l.056.053c.032.04.052.092.056.146l-.008.083c-.091.375-.158.885-.014 1.367a1.6 1.6 0 0 0 .44.721c.229.214.514.35.832.415l.448.084c1.008.166 1.787.137 2.867-.084l.12-.029a1.66 1.66 0 0 0 .73-.4c.23-.22.362-.484.433-.742c.1-.367.082-.749.028-1.072l-.062-.3a.27.27 0 0 1 .085-.267l5.475-3.537l.026-.017l.023-.018c.419-.322.633-.828.743-1.27c.117-.465.152-.99.121-1.491a4.9 4.9 0 0 0-.306-1.468c-.168-.42-.45-.89-.92-1.146c.214-.566.27-1.11.177-1.62a2.84 2.84 0 0 0-.668-1.352c-.575-.662-1.389-1.076-2.053-1.3q-.482-1.11-1.238-1.682M11.25 13V8a.75.75 0 0 1 1.5 0v5a.75.75 0 0 1-1.5 0M7.677 9.294c.4-.107.81.13.918.53l.777 2.898l.016.075a.75.75 0 0 1-1.442.387l-.023-.074l-.777-2.897a.75.75 0 0 1 .53-.919m7.482 4.344a.75.75 0 0 1-.53-.918l.776-2.899a.75.75 0 0 1 1.45.389l-.778 2.897a.75.75 0 0 1-.918.53"/>'],
  VR_TOUR: ["0 0 24 24", '<path fill="currentColor" d="M19 4a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zm-3.5 4H14a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1l.117-.007A1 1 0 0 0 15 15v-1.196l1.168 1.75a1 1 0 0 0 1.387.278l.093-.07a1 1 0 0 0 .184-1.317l-1.159-1.738l.044-.023A2.5 2.5 0 0 0 15.5 8m-4.184.051a1 1 0 0 0-1.265.633L9 11.838L7.949 8.684a1 1 0 0 0-1.898.632l2 6c.304.912 1.594.912 1.898 0l2-6a1 1 0 0 0-.633-1.265M15.5 10a.5.5 0 1 1 0 1H15v-1z"/>'],
  DUMP_STATION: ["0 0 15 15", '<path fill="currentColor" d="M6 8v2H3.5c-.28 0-.5.22-.5.5v4c0 .28.22.5.5.5h8c.28 0 .5-.22.5-.5v-4c0-.28-.22-.5-.5-.5H9V8h5.5c.28 0 .5-.22.5-.5s-.22-.5-.5-.5H12c1.1 0 2-.9 2-2V2.29c0-.98-.7-1.8-1.65-1.97L12.2.3C10.27.1 8.54 0 7 0S3.73.1 1.8.3C.78.4 0 1.26 0 2.29V6c0 1.1.9 2 2 2zm3.5-4c-.28 0-.5-.22-.5-.5v-1c0-.28.22-.5.5-.5h2c.28 0 .5.22.5.5v1c0 .28-.22.5-.5.5zm-7 0c-.28 0-.5-.22-.5-.5v-1c0-.28.22-.5.5-.5h4c.28 0 .5.22.5.5v1c0 .28-.22.5-.5.5zM8 11h1.31a.248.248 0 0 1 .16.44l-1.81 1.52c-.09.08-.23.08-.32 0l-1.81-1.52a.24.24 0 0 1-.03-.35c.04-.06.11-.09.19-.09H7V6.5c0-.28.22-.5.5-.5s.5.22.5.5z"/>'],
  EXCELLENT: ["0 0 32 32", '<path fill="currentColor" d="M5.25 4A3.25 3.25 0 0 0 2 7.25v7.92a7 7 0 0 1 11.5 7.938V25h13.25A3.25 3.25 0 0 0 30 21.75V7.25A3.25 3.25 0 0 0 26.75 4zM9 10h14a1 1 0 1 1 0 2H9a1 1 0 1 1 0-2m7 8a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2h-6a1 1 0 0 1-1-1m-3 1.5a5.5 5.5 0 1 1-11 0a5.5 5.5 0 0 1 11 0m-1 5.362A6.97 6.97 0 0 1 7.5 26.5A6.97 6.97 0 0 1 3 24.862V29a1 1 0 0 0 1.528.849l2.972-1.85l2.972 1.85a1 1 0 0 0 1.528-.85z"/>'],
  FLEX_TIME: ["0 0 16 16", '<path fill="currentColor" fill-rule="evenodd" d="M3 2h1v4.207L5.793 8L4 9.793V14H3v1h10v-1h-1V9.793L10.207 8L12 6.207V2h1V1H3zm4 4h2V5H7zm-1 6h4v-1H6z" clip-rule="evenodd"/>'],
  FIRST_COME: ["0 0 24 24", '<path fill="currentColor" d="M16.5 5.5a2 2 0 0 0 2-2a2 2 0 0 0-2-2a2 2 0 0 0 2 2m-3.6 13.9l1-4.4l2.1 2v6h2v-7.5l-2.1-2l.6-3A7.3 7.3 0 0 0 22 13v-2c-1.76.03-3.4-.89-4.3-2.4l-1-1.6c-.36-.6-1-1-1.7-1c-.3 0-.5.1-.8.1L9 8.3V13h2V9.6l1.8-.7l-1.6 8.1l-4.9-1l-.4 2zM4 9a1 1 0 0 1-1-1a1 1 0 0 1 1-1h3v2zm1-4a1 1 0 0 1-1-1a1 1 0 0 1 1-1h5v2zm-2 8a1 1 0 0 1-1-1a1 1 0 0 1 1-1h4v2z"/>'],
};
TH_SVG.REC_FOREST = TH_SVG.FOREST;
const thIc = (k) => (TH_SVG[k] ? `<svg class="th-ic" viewBox="${TH_SVG[k][0]}" aria-hidden="true">${TH_SVG[k][1]}</svg>` : "");
const VISITOR_IDS = new Set(["100141","101239","101366","101394","1075","1641","2146","2733","3201","467","7124","7253","7588","7741","7838","7997","3206","102320","1893","102096","101354","102293","102289","102290","101971","102271","160","922","6850","100986","102240","102202","468","2480","102188","101801","101979","100543","100546","3333","1970","2929","101426","101894","101358","6948","716","2538","102009","1473","101036","100924","101356","101868","7901","7466","101578","100376","100905","100969","100307","7272","101738","101706","100015","7314","100794","100868","101184","100468","100991","101501","101538","101487","101540","101557","3578","100576","101417","100246","100502","100606","7594","100057","101289","101303","100447","100515","100642","100658","100692","100749","101286","331","101172"]);
const PICNIC_IDS = new Set(["100148","100199","100264","100456","100462","100628","100629","100699","100748","100804","100931","100998","101031","101111","101134","101140","101297","101335","101414","101518","101522","101606","101664","101756","101764","101801","101819","101826","101855","101939","102128","102242","1043","1318","1528","1696","190","2179","2304","2358","3105","3519","357","467","508","525","597","6951","6972","6980","7039","7124","7132","7235","7271","7768","7903","8048","8054","8206","919","1467","7709","102126","102324","8121","100342","2394","101420","2793","8150","101520","101977","102044","102272","7447","100720","101081","101889","102178","420","6753","101642","101705","102110","102125","102237","101997","102211","7542","101217","8133","100916","102170","550","101399","102121","102129","101789","101795","101295","101396","101655","101858","101805","102011","7913","101508","100223","101368","101387","101425","231","101319","101381","101550","604","3205","3375","101611","101496","101869","101600","526","101450","101356","101236","101891","101242","101206","2848","100260","101672","101818","2820","101774","1931","90","100762","100799","101114","101234","101014","101104","101184","101207","101069","101171","7932","100980","101080","101085","101100","101152","101158","101162","101180","101196","101211","101231","101613","100359","101526","100172","100138","101305","100257","100345","100522","2534","101191","101296","100668","100378","102374","102375"]);
const isVisitorCamp = (c) => VISITOR_IDS.has(String(c.id)) || /지인|방문객|방문자|손님\s*초대/.test(`${c.name} ${c.line ?? ""} ${(c.amenities ?? []).join(" ")} ${JSON.stringify(c.pf ?? "")}`);
// 캠크닉: 당일 장소(c.du·캠크닉 유형)·지정 목록·이름/안내에 당일 이용이 명시된 곳만. 바비큐·평상 단어만으로는 넣지 않는다(2026-10-20 P0).
const isPicnicCamp = (c) => PICNIC_IDS.has(String(c.id)) || (Boolean(c.du) && !c.osm && !c.auto) || (c.types ?? []).some((t) => t === "캠크닉" || t === "캠프닉") || (/캠크닉|캠프닉|피크닉장|당일\s*(캠핑|피크닉|이용)/.test(`${c.name} ${c.pf?.s ?? ""}`) && !/당일\s*(취소|환불)/.test(`${c.name} ${c.pf?.s ?? ""}`));
// 공원: 당일 공원(c.du=park) 또는 이름이 공원·유원지인 곳. 휴양림(숙박 유료)은 빼고(2026-10-20 소유자 P0).
const isParkCamp = (c) => c.du === "park" || (/공원|유원지/.test(c.name) && !/휴양림/.test(c.name));
// 도시공원 표준데이터는 나들이 후보를 넓게 찾는 원장이다. 숙박 상품의
// 상세 스펙이 아닌 시설·주소 중심 값이 많으므로 일반 캠핑장과 같은 밀도로
// 지도·기본 목록에 섞으면 비교 결과가 왜곡된다. (isPublicPark 함수는 상단 정의)
const DOC_RE = /배치도|도면|layout|cert|등록증|신고서|사업자|허가증|안내도|4157qtog|7769KMjKnSuN5G6umGgImjui|3916WQ8qu2YUoU0aTu5OiSyI|5326uedfrszollnn8MKJxnRw|21ffa8f8|389ad86c|848669b7|ae803104|50ddaa3e/i;
const isDocImg = (u, c) => !u || DOC_RE.test(photoUrl(u)) || c?.layout_images?.some((x) => x && photoUrl(u).toLowerCase().includes(x.toLowerCase()));
function coreBrowseEligible(c) {
  const rejectedEntity = c?.quality?.status === "REJECTED";
  return (!rejectedEntity || namedByQuery(c)) && (!isPublicPark(c) || namedByQuery(c));
}
function mapBrowseEligible(c) {
  return !isPublicPark(c) || S.theme === "PARK";
}
// 물놀이터: 등록 편의시설에 물놀이장·수영장·풀장이 있는 곳과 공공 물놀이터(c.du=water)만. 계곡 '물놀이' 언급·추정 태그는 빼고(2026-10-20 P0).
const isWaterPlayCamp = (c) => c.du === "water" || (c.amenities ?? []).some((a) => /물놀이장|물놀이터|수영장|풀장|워터/.test(a));
const THEMES = [
  ["POPULAR", "실시간 인기", (c) => Boolean(c.m7 || c.rv?.n > 5)],
  // 이색 캠핑장(소유자 t44u 2026-11-04): 노천탕·온수풀·승마 등 하위 분류 c.uq(pipeline/lib/unique-camps.mjs, 배포 때 덧붙임). 상단 배치.
  ["UNIQUE", "이색 캠핑장", (c) => Boolean(c.uq?.length)],
  // 겨울 캠핑: 겨울 운영 + (난방 글램핑·카라반 또는 W 공지 1,100W 이상)
  ["WINTER", "겨울 캠핑", (c) => winterOpen(c) && (Boolean(c.heat?.length) || wattsOf(c) >= 1100)],
  ["VALLEY", "계곡", (c) => c.pf?.t?.includes("VALLEY")],
  ["FOREST", "숲", (c) => c.pf?.t?.includes("FOREST")],
  // 휴양림(소유자 2026-10-22): 전국휴양림표준데이터의 국립·공립·사립 휴양림(build-public-leisure.mjs → c.rf)과 고캠핑의 휴양림 야영장
  ["REC_FOREST", "휴양림", (c) => Boolean(c.rf) || c.op === "NATURAL_RECREATION_FOREST" || /휴양림/.test(c.name ?? "")],
  ["BEACH", "바다", (c) => c.pf?.t?.includes("BEACH") || c.th?.includes("sea")],
  ["LAKE", "호수·강", (c) => c.pf?.t?.includes("LAKE") || c.pf?.t?.includes("RIVER")],
  ["FAMILY", "아이랑", (c) => c.pf?.t?.includes("FAMILY")],
  ["PET", "반려견", (c) => petAllowed(c)],
  ["GLAMPING", "글램핑", (c) => c.pf?.t?.includes("GLAMPING")],
  ["CARAVAN", "카라반", (c) => c.pf?.t?.includes("CARAVAN")],
  ["AUTO", "오토캠핑", (c) => c.pf?.t?.includes("AUTO")],
  ["VISITOR", "지인초대", (c) => inviteOk(c)],
  ["PICNIC", "캠크닉", isPicnicCamp],
  ["PARK", "공원", isParkCamp],
  ["WATER_PLAY", "물놀이터", isWaterPlayCamp],
  ["TIDAL_FLAT", "갯벌·해루질", isTidalCamp],
  ["FLEX_TIME", "입퇴실 여유", isFlexTimeCamp],
  ["FIRST_COME", "선착순", isFirstComeCamp],
  ["VR_TOUR", "360° VR 뷰", (c) => Boolean(c.vr)],
  ["DUMP_STATION", "덤프스테이션", isDumpCamp],
  ["EXCELLENT", "공인 우수야영장", (c) => Boolean(c.best?.length)],
];
const THEME_FILES = {
  POPULAR: "popular.webp",
  UNIQUE: "unique-onsen.webp", // t47u: 돔·트리하우스가 있어 글램핑처럼 보이던 썸네일 → 노천탕 이미지(AI 생성, 글자 없음, 새 파일명으로 캐시 무효화)
  WINTER: "winter.webp",
  VALLEY: "valley.webp",
  FOREST: "forest.webp",
  REC_FOREST: "forest.webp",
  BEACH: "sea.webp",
  LAKE: "lake.webp",
  FAMILY: "kids.webp",
  PET: "pet.webp",
  GLAMPING: "glamping.webp",
  CARAVAN: "caravan.webp",
  AUTO: "auto.webp",
  VISITOR: "comfort.webp",
  PICNIC: "sunrise.webp",
  TIDAL_FLAT: "tidal.webp",
  FLEX_TIME: "flextime.webp",
  FIRST_COME: "firstcome.webp",
  VR_TOUR: "vrtour.webp",
  DUMP_STATION: "dumpstation.webp",
  EXCELLENT: "excellent.webp",
  PARK: "public.webp",
  WATER_PLAY: "summer.webp",
  ALL: "valley.webp",
  OPEN: "sunrise.webp",
  REVIEWS: "forest.webp",
};
const themeImg = (k) => `${ASSETS_BASE}images/themes/${THEME_FILES[k] ?? "valley.webp"}`;
// 이색 캠핑장 하위 분류(라벨은 pipeline/lib/unique-camps.mjs UNIQUE_CATS와 같은 순서·이름)
// t45u(2026-11-04): 9개 묶음 → 12개 낱개, 여러 개 골라 OR로 보기. ‘계곡 바로 옆’은 칩 없이 테마 포함만 유지.
const UNIQUE_SUBS = [["hotspring", "노천탕"], ["spa", "스파"], ["warmpool", "사계절온수풀"], ["pool", "수영장"], ["horse", "승마"], ["animal", "동물체험"], ["kidscafe", "키즈카페"], ["indoorplay", "실내놀이"], ["treehouse", "트리하우스"], ["stay", "이색숙소"], ["leisure", "레포츠"], ["farm", "체험"], ["valley", "계곡"]];
const uniqueSubs = new Set();
// 이색 테마 정렬(t45u): "" 추천순 · area 사이트 넓은순 · near 가까운순 · fee 저렴한순. 고른 값과 기준 위치는 기기에 남긴다.
let uqSort = store.get("mc-uq-sort", "");
let nearPt = store.get("mc-near-pt", null);
const siteArea = (c) => { let m = 0; for (const [w, d] of c.sizes ?? []) { const a = Number(w) * Number(d); if (a > m && a < 2000) m = a; } return m || null; };
const THEME_SUBS = {
  UNIQUE: "노천탕·온수풀·승마·키즈카페·트리하우스처럼 특별한 시설과 체험이 있는 캠핑장",
  VR_TOUR: "예약 전 사이트 시야각, 그늘, 편의시설 동선을 360° VR 실측 파노라마로 볼 수 있는 캠핑장",
  DUMP_STATION: "카라반·캠핑카 오폐수 배출(블랙/그레이) 및 청수 공급이 가능한 한국관광공사 공인 덤프스테이션 설치 야영장",
  EXCELLENT: "문화체육관광부·한국관광공사 선정 4대 분야(친환경·가족·반려동물·교통약자) 공인 우수야영장",
  WINTER: "겨울에도 운영하고 난방 글램핑·카라반이나 1,100W 이상 전기를 쓸 수 있는 캠핑장",
  POPULAR: "최근 7일간 캠퍼들 사이에서 가장 많이 언급되고 화제가 된 인기 캠핑장",
  VALLEY: "시원한 물소리와 맑은 물놀이를 즐길 수 있는 계곡 야영장",
  FOREST: "피톤치드 가득한 울창한 숲속 힐링 캠핑장",
  REC_FOREST: "국립·공립·사립 자연휴양림(산림청 전국휴양림표준데이터)과 휴양림 야영장",
  BEACH: "탁 트인 바다 전망과 파도 소리를 즐기는 해변 캠핑장",
  LAKE: "잔잔한 호수와 강변의 평화로운 자연을 담은 캠핑장",
  FAMILY: "아이들이 마음껏 뛰어놀기 좋은 가족 맞춤형 캠핑장",
  PET: "사랑하는 반려견과 함께 머물 수 있는 반려견 동반 야영장",
  GLAMPING: "장비 없이도 아늑하고 편안하게 즐기는 감성 글램핑",
  CARAVAN: "독립된 캠핑 트레일러에서 특별한 낭만을 즐기는 카라반",
  AUTO: "텐트 바로 옆 차량 주차로 편리한 오토캠핑장",
  VISITOR: "지인·방문객 초대가 가능하여 함께 즐기기 좋은 캠핑장",
  PICNIC: "숙박 부담 없이 가볍게 당일로 즐기는 캠크닉·바비큐 캠핑장",
  PARK: "부담 없이 자연을 누리는 무료 및 공공 수변·자연공원 야영장",
  WATER_PLAY: "시원한 물놀이터와 풀장이 갖춰진 캠핑장 (여름 시즌 운영 종료 · 내년 계획을 미리 세워보세요)",
  ALL: "렛츠 캠핑이 엄선한 전국 다양한 테마별 캠핑장",
  OPEN: "곧 예약이 오픈되는 캠핑장 모아보기",
  REVIEWS: "방문자들의 생생한 긍정 평가가 많은 캠핑장",
};
const SIDO_KW = new Set(["서울", "경기", "인천", "강원", "충북", "충남", "충청", "대전", "세종", "전북", "전남", "전라", "광주", "경북", "경남", "경상", "대구", "울산", "부산", "제주", "서울특별시", "경기도", "인천광역시", "강원특별자치도", "강원도", "충청북도", "충청남도", "대전광역시", "세종특별자치시", "전라북도", "전북특별자치도", "전라남도", "광주광역시", "경상북도", "경상남도", "대구광역시", "울산광역시", "부산광역시", "제주특별자치도", "제주도"]);
// 출발지에서 이동 시간(소유자 2026-10-31): 직선거리가 아니라 카카오내비 자동차 길찾기 시간(추천 경로).
// pipeline/scripts/sync-drive-times.mjs가 전국 출발 도시(lib/drive-hubs.mjs) → 캠핑장 시간을 매일 조금씩 모아
// explore/data/drive/hubs.json(도시 목록·채움 비율)과 drive/{도시}.json(캠핑장 id → 분)으로 낸다. 고른 도시 파일만 받는다.
// ‘내 위치’는 가장 가까운 출발 도시를 골라 그 도시의 내비 시간을 쓴다(위치는 도시를 고르는 데만).
// 시간을 모르는 곳(아직 안 모였거나 직선 250km 밖 = 3시간 넘음)은 ‘N시간 안’에서 빠진다(추정으로 채우지 않는다).
const DRIVES = [[0, "전체"], [1, "1시간"], [2, "2시간"], [3, "3시간"]];
let DRIVE_HUBS = [], DRIVE_T = new Map(), DRIVE_HUBS_LOAD = null;
const loadDriveHubs = () => (DRIVE_HUBS_LOAD ??= fetch(`${DATA}drive/hubs.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => (DRIVE_HUBS = j?.hubs ?? [])));
async function loadDriveHub(k) {
  if (!k || DRIVE_T.has(k)) return;
  const j = await fetch(`${DATA}drive/${encodeURIComponent(k)}.json`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  DRIVE_T.set(k, j?.t ?? {});
}
const hubName = (k) => DRIVE_HUBS.find(([h]) => h === k)?.[1] ?? k;
function driveMin(c) {
  if (!S.origin) return null;
  const v = DRIVE_T.get(S.origin)?.[String(c.id)];
  return Number.isFinite(v) ? v : null;
}
const driveText = (m) => (m == null ? "" : m < 60 ? `${Math.max(5, Math.round(m / 5) * 5)}분` : `${Math.floor(m / 60)}시간${m % 60 >= 5 ? ` ${Math.round((m % 60) / 5) * 5}분` : ""}`);
function nearestHub(lat, lng) {
  let best = null, bd = Infinity;
  for (const [k, , , a, b] of DRIVE_HUBS) { const d = km2({ lat, lng }, { lat: a, lng: b }); if (d < bd) { bd = d; best = k; } }
  return best;
}
// 출발 선택 UI: 내 위치 버튼 + 권역별 도시 선택 상자(도시가 40곳이 넘어 칩 대신)
function originPicker(cls = "") {
  const regions = [...new Set(DRIVE_HUBS.map((h) => h[2]))];
  const opts = regions.map((r) => `<optgroup label="${esc(r)}">${DRIVE_HUBS.filter((h) => h[2] === r).map(([k, l]) => `<option value="${esc(k)}"${S.origin === k && !S.originHere ? " selected" : ""}>${esc(l)}</option>`).join("")}</optgroup>`).join("");
  return `<span class="origin-pick ${cls}"><button type="button" class="chip" data-origin="here" aria-pressed="${Boolean(S.originHere)}">${ic("pin")}내 위치${S.originHere && S.origin ? ` · ${esc(hubName(S.origin))}` : ""}</button><select class="origin-select" data-origin-select aria-label="출발 도시"><option value="">출발 도시</option>${opts}</select></span>`;
}
async function setOrigin(k) {
  await loadDriveHubs();
  if (k === "here") {
    if (S.originHere) { S.origin = ""; S.originHere = false; store.set("mc-origin", ""); return; }
    const pos = await new Promise((res) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => res(p.coords), () => res(null), { maximumAge: 600000, timeout: 8000 }) : res(null)));
    if (!pos) { toast("위치 권한이 없어 가까운 출발 도시를 고를 수 없어요 — 도시를 직접 골라 주세요"); return; }
    S.origin = nearestHub(pos.latitude, pos.longitude) ?? ""; S.originHere = Boolean(S.origin); store.set("mc-origin", S.origin);
    if (S.origin) toast(`내 위치에서 가장 가까운 ${hubName(S.origin)} 출발 기준 내비 시간이에요`);
  } else { S.origin = k; S.originHere = false; store.set("mc-origin", S.origin); }
  if (!S.origin) return;
  await loadDriveHub(S.origin);
  const cover = DRIVE_HUBS.find(([h]) => h === S.origin)?.[5] ?? 0;
  if (cover < 90) toast(`${hubName(S.origin)} 출발 내비 시간을 모으는 중이에요(${Math.round(cover)}%) — 모은 곳만 보여요`);
}
loadDriveHubs().then(async () => {
  if (S.origin && !DRIVE_HUBS.some(([h]) => h === S.origin)) { S.origin = ""; S.drive = 0; store.set("mc-origin", ""); store.set("mc-drive", 0); }
  if (!S.origin) return;
  await loadDriveHub(S.origin);
  if ($("[data-list-more]")) renderList(); else if ($("[data-rows]")) renderResults();
  $$(".origin-pick").forEach((el) => { el.outerHTML = originPicker(el.className.replace("origin-pick", "").trim()); });
});
function matches(c, { useArea = true, quick = S.quick } = {}) {
  if (S.drive && S.origin) { const m = driveMin(c); if (m == null || m > S.drive * 60) return false; }
  if (useArea && !regionMatches(c)) return false;
  for (const k of quick) if (!QUICK[k].test(c)) return false;
  const fMin = campFeeMin(c), fMax = campFeeMax(c);
  if (S.feeBand === "u3" && !(fMin && fMin <= 30000)) return false;
  if (S.feeBand === "3to5" && !(fMin && fMin <= 50000 && (fMax == null || fMax >= 30000))) return false;
  if (S.feeBand === "5to7" && !(fMin && fMin <= 70000 && (fMax == null || fMax >= 50000))) return false;
  if (S.feeBand === "7to10" && !(fMin && fMin <= 100000 && (fMax == null || fMax >= 70000))) return false;
  if (S.feeBand === "10to20" && !(fMin && fMin <= 200000 && (fMax == null || fMax >= 100000))) return false;
  if (S.feeBand === "o20" && !(fMin && (fMin >= 200000 || (fMax && fMax >= 200000)))) return false;
  if (S.feeBand === "o7" && !(fMin && (fMin >= 70000 || (fMax && fMax >= 70000)))) return false;
  if (S.theme && S.theme !== "ALL") { const t = THEMES.find((x) => x[0] === S.theme); if (t && !t[2](c)) return false; }
  if (S.theme === "OPEN" && !openingOf(c)) return false;
  if (S.stype && !(KIND[S.stype] ? KIND[S.stype].test(c) : (STAY_KEYS.has(S.stype) ? stayKinds(c).includes(S.stype) : hasType(c, S.stype)))) return false;
  if (S.q && !querySets(S.q).some((set) => set.every((w) => wordHit(c, w)))) return false;
  return true;
}
// 검색어 띄어쓰기 무관(소유자 2026-10-22: ‘별빛오토’ 1건 · ‘별빛 오토’ 25건 → 같게, 많은 쪽으로).
// 공백을 지운 검색어를 조각(2글자 이상, 숲·강 같은 한 글자 낱말 허용, 최대 3조각)으로 나누는 모든 방법을 만들고,
// 그중 하나라도 모든 조각이 맞으면 결과에 넣는다. 붙여 쓴 통째 검색어도 한 방법이라, 결과는 띄어쓰기와 상관없이 늘 같고 넓은 쪽이다.
const ONE_CHAR_KW = new Set(["숲", "강", "산", "섬", "물", "들", "논", "밭"]);
let qsCache = { q: null, sets: [] };
function querySets(q) {
  if (qsCache.q === q) return qsCache.sets;
  const flat = String(q).toLowerCase().replace(/\s+/g, "");
  const sets = [];
  const ok = (p) => p.length >= 2 || ONE_CHAR_KW.has(p);
  const rec = (rest, acc) => {
    if (acc.length === 2) { if (ok(rest)) sets.push([...acc, rest]); return; }
    if (acc.length && ok(rest)) sets.push([...acc, rest]);
    for (let i = 1; i < rest.length; i++) { const head = rest.slice(0, i); if (ok(head)) rec(rest.slice(i), [...acc, head]); }
  };
  if (flat) { sets.push([flat]); if (flat.length <= 16) rec(flat, []); }
  qsCache = { q, sets };
  return sets;
}
function wordHit(c, w) {
  const sq = (v) => String(v ?? "").toLowerCase().replace(/\s+/g, "");
  const alias = Array.isArray(c.alias) ? c.alias.join(" ") : (c.alias ?? "");
  if (sq(c.name).includes(w) || (alias && sq(alias).includes(w))) return true;
  if (SIDO_KW.has(w)) {
    return Boolean((c.sido && c.sido.toLowerCase().includes(w)) || sidoShort(c.sido)?.toLowerCase() === w ||
      (c.area && c.area.toLowerCase().includes(w)) || (AREA_OF[sidoShort(c.sido)] && AREA_OF[sidoShort(c.sido)].toLowerCase().includes(w)));
  }
  const hay = c._hayN ??= sq(`${c.name} ${alias} ${c.addr ?? ""} ${c.sido ?? ""} ${c.sigungu ?? ""} ${(c.env ?? []).join(" ")} ${(c.types ?? []).join(" ")} ${c.pf?.s ?? ""} ${(c.st ?? []).map(([k, , , sub]) => `${ST[k]?.label ?? ""} ${sub ?? ""}`).join(" ")} ${(c.amenities ?? []).join(" ")} ${(c.rental ?? []).join(" ")} ${c.line ?? ""}`);
  return hay.includes(w);
}
// 정보량 점수: 목록·추천의 기본 순서(소유자 2026-10-20 — 전기 W처럼 상세 정보가 있는 곳을 위·앞으로). c.iq가 없을 때(옛 카탈로그)의 화면 계산.
// 전기 W 12 · 확인된 현장 조건(주차·불멍·규격·바닥·텐트·위생·온수·반려동물) 각 3 · 프로필 확인 항목(18개 중) 각 2 ·
// 공식 사진 장당 2(최대 5장)·후기 사진 2 · 1박 요금 4 · 사이트 타입 2 · 이용 규칙 2 · 온라인 예약 3 · 후기 4건당 1(최대 5).
const RICH_FACTS = ["park", "fire", "size", "ground", "shelter", "sanitary", "hot", "pet"];
function rich(c) {
  if (c._rich != null) return c._rich;
  // 파이프라인 정보량 점수(c.iq, pipeline/lib/info-score.mjs — 신뢰도 반영·표준 조례 기본값 제외, 모든 에이전트 공통)가 있으면 그것을 쓴다(2026-10-23).
  if (Number.isFinite(c.iq)) return (c._rich = c.iq);
  const f = facts(c);
  let s = 0;
  if (f.power?.w && filled(f.power)) s += 12; else if (filled(f.power)) s += 1;
  for (const k of RICH_FACTS) if (filled(f[k])) s += 3;
  s += Math.min(Number(c.pf?.k) || 0, 18) * 2;
  const official = (S.photos[c.id]?.length ?? 0) || (c.ph || c.img ? 1 : 0);
  s += Math.min(official, 5) * 2 + (!official && (c.pt || c.sn) ? 2 : 0);
  if (c.fee?.min || c.pf?.p?.min) s += 4;
  if (c.st?.length) s += 2;
  if (c.nr?.length) s += 2;
  if ((c.booking?.channels ?? []).some((x) => x.kind === "online")) s += 3;
  s += Math.min(Math.floor((Number(c.rv?.n) || 0) / 4), 5);
  return (c._rich = s);
}
// 메인 진열 일별 회전(소유자 2026-10-30: 매번 똑같은 진열은 지루하다). 기본 순서는 정보량(c.iq) 높은 순 그대로 두고,
// 같은 점수대(5점 구간) 안에서만 오늘 날짜(한국 시각)로 섞는다 → 날마다 다른 업장이 앞줄에 오고, 하루 안에서는 순서가 같다.
// 매일 수집으로 c.iq가 오르면 그 업장은 자연히 윗 구간으로 올라간다(자체 점수를 새로 만들지 않는다).
const DAY_KEY = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
function dayHash(s) { let h = 2166136261; for (const ch of `${DAY_KEY}:${s}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
const IQ_BAND = 5;
const dailyKey = (c) => (c._dk ??= Math.floor(rich(c) / IQ_BAND) * IQ_BAND + dayHash(c.id) * IQ_BAND * 0.999);
// 홈의 추천 레일에는 고캠핑·운영자·발행 카탈로그의 실제 사진이 있는 곳만 쓴다.
// 검색 결과용 후기/검색 썸네일(c.pt/c.sn)은 사진 공백을 줄이는 보조 수단으로만 쓰고,
// 메인 진열의 대표 사진 근거로는 쓰지 않는다.
function showcaseHasPhoto(c) {
  return Boolean((S.photos[c.id] ?? []).length || (S.cards[c.id] ?? []).length || c.ph || c.img);
}
// 메인 추천 영역은 사진만 있는 장소를 전시하지 않는다. 사진 보유 업장의 정보량
// 상위 25% 기준점의 절반을 통과한 곳만 노출한다. 검색 결과는 누락 없이 유지한다.
let showcaseFloor = null;
function showcaseEligible(c) {
  if (!showcaseHasPhoto(c)) return false;
  if (showcaseFloor == null) {
    const scores = S.camps.filter(showcaseHasPhoto).map(rich).sort((a, b) => a - b);
    const upperQuartile = scores[Math.max(0, Math.floor((scores.length - 1) * .75))] ?? 0;
    showcaseFloor = Math.max(1, Math.ceil(upperQuartile * .5));
  }
  return rich(c) >= showcaseFloor;
}
// 사진이 한 장도 없는 곳은 신뢰가 낮아 일반·추천 목록에서 뒤로 보낸다(소유자 2026-10-20). 단, 이름으로 직접 찾은 곳은 그대로.
function namedByQuery(c) {
  const q = String(S.q ?? "").replace(/\s+/g, "").toLowerCase();
  if (q.length < 2) return false;
  const n = nameOf(c).name.replace(/\s+/g, "").toLowerCase();
  // 지역 이름만 친 검색(“세종”, “가평”)은 업장을 직접 찾은 것이 아니다
  const region = `${c.sido ?? ""}${c.sigungu ?? ""}`.replace(/\s+/g, "");
  return n.includes(q) && !region.includes(q);
}
const photoLast = (c) => (hasPhoto(c) || namedByQuery(c) ? 0 : 1);
// 원문을 복제하지 않고 후기에서 집계한 언급 주제와 건수만 사용한다.
const normTopic = (t) => String(t ?? "")
  .replace("가격 부담", "요금 부담")
  .replace("화장실·샤워장 깨끗", "화장실·샤워실 깨끗")
  .replace("바베큐·불멍 힐링", "바비큐·불멍 힐링");
function results() {
  // 도시공원 원장은 당일 나들이 맥락을 위한 별도 데이터다. 캠핑장처럼
  // 사이트·요금·규칙·사진이 충분하지 않은 공원은 기본 탐색에 섞지 않고,
  // 공원 테마 또는 이름으로 직접 찾았을 때만 읽게 한다.
  // ‘조건 추가’ 시트(S.cond)도 홈 결과에 먹힌다: 목록(listResults)·지도(mapPool)는
  // 이미 condTest/condEval로 거르는데 홈 results()만 빼먹고 있었다(2026-12-11 3차 검수).
  // 조건이 없으면 condTest는 항상 참이라 기본 홈은 그대로다.
  const list = S.camps.filter((c) => matches(c) && condTest(c) && (coreBrowseEligible(c) || S.theme === "PARK"));
  if (S.sort === "near" && nearPt) {
    // ‘내 주변에서 찾기’ 히어로 CTA: 고른 기준 위치에서 가까운 순. 좌표 없는 곳은 뒤로.
    list.sort((a, b) => { const da = a.lat != null ? km2(nearPt, a) : null, db = b.lat != null ? km2(nearPt, b) : null; if (da == null || db == null) return da == null ? (db == null ? 0 : 1) : -1; return da - db; });
  } else if (S.sort === "name") list.sort((a, b) => nameOf(a).name.localeCompare(nameOf(b).name, "ko"));
  else list.sort((a, b) => dailyKey(b) - dailyKey(a));
  // 사진이 한 장도 없는 곳은 뒤로(이름으로 직접 찾은 곳은 제외)
  return list.sort((a, b) => photoLast(a) - photoLast(b));
}

// ── 사진 ────
const photoUrl = (u) => {
  const value = String(u ?? "");
  if (!value) return "";
  const rest = value.startsWith("media/") ? value.slice(6) : value.startsWith("./media/") ? value.slice(8) : value.startsWith("../media/") ? value.slice(9) : null;
  if (rest == null) return value;
  // t43: R2(media-base)에는 media 브랜치의 .webp만 올라간다. 저장소에 직접 넣은 jpg·png(예: 평택캠핑성 camps/102377/img*.jpg)는
  // Pages의 /media/에만 있으므로, webp가 아니면 항상 Pages 주소를 쓴다(R2로 보내면 404 → 대표 사진이 비어 보였음).
  return /\.webp(?=[?#]|$)/i.test(rest) ? `${MEDIA_FILES}${rest}` : `${MEDIA}${rest}`;
};
// 목록은 480px 파생본을 우선 쓰되, 고밀도 화면에서는 같은 공식 원본의 1280px 파생본을 선택한다.
// 외부 원문 URL은 변형하지 않아 원천의 표시 조건과 주소를 유지한다.
const photoHiUrl = (u) => photoUrl(u).replace(/-t\.webp(?=\?|$)/, "-l.webp");
// 성능(2026-10-21): 고캠핑 원본(최대 11MB)을 카드·갤러리에 그대로 받지 않고, 고캠핑이 같은 파일로 공개하는 1000px 썸네일(thumb_1000_)을 먼저 쓴다.
// 썸네일이 없으면(약 25%) 아래 error 캡처에서 원본(data-orig)으로 한 번 바꾼다. 라이트박스(크게 보기)는 원본 그대로.
const GC_ORIG = /^(https?:\/\/(?:www\.)?gocamping\.or\.kr\/upload\/camp\/\d+)\/([^/?#]+\.(?:jpe?g|png|webp))$/i;
const photoView = (u) => { const v = photoUrl(u), m = v.match(GC_ORIG); return m ? `${m[1]}/thumb/thumb_1000_${m[2]}` : v; };
const origAttr = (u) => { const v = photoUrl(u); return photoView(u) !== v ? ` data-orig="${esc(v)}"` : ""; };
// 썸네일이 없는 고캠핑 사진(약 25%)은 원본(최대 11MB)으로 바꾸지 않는다(소유자 2026-10-31: 첫 화면 43MB·5.6초 실측).
// 그 사진은 이번 방문 동안 깨진 사진(DEAD)으로 기억해 다음 화면부터 빼고, 지금 칸은 비운 채 둔다(다른 사진·R2 사본이 앞에 온다).
document.addEventListener("error", (e) => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  if (im.dataset.orig) {
    const o = im.dataset.orig; im.removeAttribute("data-orig"); e.stopImmediatePropagation();
    DEAD.add(o); im.removeAttribute("srcset"); im.classList.add("img-gone"); im.closest(".td-main, .car-single, .tr-ph")?.classList.add("img-gone");
    return;
  }
  im.classList.add("img-gone");
  im.closest(".layout-cand, .media-card, .sp-thumb-wrap, .layout-mobile-item, .pl-thumb-wrap, .layout-single-wrap")?.classList.add("is-broken");
}, true);
function imageTag(u, alt, { eager = false, sizes = "(max-width: 759px) 80vw, 320px" } = {}) {
  const src = photoView(u), high = photoHiUrl(u);
  const srcset = high !== photoUrl(u) ? ` srcset="${esc(src)} 480w, ${esc(high)} 1280w" sizes="${sizes}"` : "";
  // 외부 원본(블로그 사진 등)은 리퍼러를 보내지 않아야 열린다
  const ref = /^https?:/i.test(src) ? ' referrerpolicy="no-referrer"' : "";
  return `<img src="${esc(src)}"${origAttr(u)}${srcset} alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false"${ref} data-lds-blur>`;
}
// 비교·찜처럼 사진이 보조 역할인 곳은 빈 src를 만들지 않고, 사진 미보유를 중립적인 아이콘으로 표시한다.
function campThumb(c, { alt = "", sizes } = {}) {
  const u = photosOf(c)[0];
  if (u) return imageTag(u, alt, { sizes });
  return `<span class="photo-empty" role="img" aria-label="${esc(`${nameOf(c).name} 사진 없음`)}">${ic("tent")}</span>`;
}
// 카드 사진: GitHub Pages 배포 단계에서 합쳐지는 고캠핑 공식 webp를 우선 사용한다.
// 원본 URL은 사진 브랜치에 아직 파생본이 없을 때만 보조로 쓴다.
// 원본이 지워져 404가 난 사진 주소(이 방문 동안 기억). 상세 사진 묶음·라이트박스에서 뺀다.
const DEAD = new Set();
// 고캠핑 원본·썸네일은 같은 파일명을 가진다. 파일명 및 파라미터 제외 키로 중복을 거른다.
const photoKey = (u) => {
  const path = String(u ?? "").split(/[?#]/)[0];
  const raw = path.slice(path.lastIndexOf("/") + 1) || path;
  let base;
  try { base = decodeURIComponent(raw); } catch { base = raw; }
  base = base.toLowerCase();
  return base.replace(/^thumb_\d+_/, "");
};
// 사진 색인·수집기가 다른 업장 파일을 섞어도 카드에서 노출하지 않는다.
// 공식 고캠핑 URL과 파생 media 경로의 업장 ID가 현재 카드 ID와 다르면 즉시 제외한다.
function imageBelongsToCamp(c, u) {
  const raw = String(u ?? "");
  const id = String(c?.id ?? "");
  if (!raw || !id) return false;
  const official = raw.match(/(?:\/upload\/camp\/|\/camp\/)(\d{2,})\//i);
  if (official && official[1] !== id) return false;
  const derived = raw.match(/(?:^|\/)media\/(?:cards|camps)\/(\d+)\//i);
  if (derived && derived[1] !== id) return false;
  return true;
}
const PT_FB = new Map();
// ‘후기 사진’ 출처 배지는 붙이지 않는다(소유자 2026-10-22). 출처는 상세 사진 원문 링크에 남는다.
// 성능(t39 #34): 화면 전환마다 같은 캠핑장 사진 목록을 수천 번 다시 만들지 않게 기억한다.
// 사진 자료(S.photos·S.cards)가 바뀌거나 깨진 사진(DEAD)이 늘면 통째로 비운다. 결과는 그대로(복사본을 돌려준다).
let PH_MEMO = new Map(), PH_SIG = [];
function photosOf(c) {
  if (PH_SIG[0] !== S.photos || PH_SIG[1] !== S.cards || PH_SIG[2] !== DEAD.size) { PH_MEMO = new Map(); PH_SIG = [S.photos, S.cards, DEAD.size]; }
  let r = PH_MEMO.get(c.id);
  if (!r || r.c !== c || r.p !== S.photos[c.id] || r.o !== S.cards[c.id]) { r = { c, p: S.photos[c.id], o: S.cards[c.id], v: photosAll(c).filter((u) => !DEAD.has(photoUrl(u))) }; PH_MEMO.set(c.id, r); }
  return r.v.slice();
}
function photosAll(c) {
  const p = (S.photos[c.id] ?? []).filter((u) => imageBelongsToCamp(c, u));
  const own = S.cards[c.id];
  const remote = p.filter((x) => !String(x).startsWith("media/"));
  const local = p.filter((x) => String(x).startsWith("media/"));
  const generated = [...local, ...(c.ph ? [`media/${c.ph}`] : []), ...(own ?? []).map((x) => `media/${x}`)];
  let list = [];
  // 우리 사본(media → Cloudflare R2, 2026-10-31 전량 업로드·확인)을 먼저 쓴다: 작은 webp라 빠르고 원본 404가 없다.
  // 사본이 없을 때만 공식 원문(고캠핑 썸네일)을 쓴다.
  if (generated.length) {
    list = [...generated, ...remote];
    // media 브랜치의 오래된 파일이 삭제되었거나 배포 시점이 어긋난 경우에도
    // 고캠핑 대표 원문을 다음 슬라이드에 남겨 빈 카드가 되지 않게 한다.
    if (c.img && !String(c.img).startsWith("media/")) list.push(c.img);
  }
  else if (remote.length) list = remote;
  else if (c.img) list = [c.img];
  // 공식 사진이 없는 곳: 캠핑장 이름으로 찾은 블로그 사진 중 배치도·안내판·야간 사진을 거른 한 장(pick-card-fallback.mjs → c.pt).
  // 원본이 막히면 검색 썸네일로 바꾼다(PT_FB). 카드에는 ‘후기 사진’ 출처를 붙인다.
  else if (c.pt?.i || c.pt?.t) {
    // 후기 사진은 맥락 검증을 통과한 경우에만 대표 카드로 쓴다.
    if (c.quality?.photo_status !== "REVIEW" && c.quality?.photo_status !== "REJECTED") {
      list = [c.pt.i || c.pt.t]; if (c.pt.i && c.pt.t) PT_FB.set(c.pt.i, c.pt.t);
    }
  }
  // 걸러 고른 사진(c.pt)이 없을 때만 첫 검색 썸네일(c.sn, build-explore-data)
  else if (c.sn && !list.length && c.quality?.photo_status !== "REVIEW" && c.quality?.photo_status !== "REJECTED") list = [c.sn];

  const realList = [], docList = [];
  for (const u of list) (isDocImg(u, c) ? docList : realList).push(u);
  list = [...realList, ...docList];

  const seen = new Set();
  const deduped = [];
  for (const u of list) {
    if (!u) continue;
    if (!imageBelongsToCamp(c, u)) continue;
    const k = photoKey(u);
    if (seen.has(k) || seen.has(u)) continue;
    seen.add(k);
    seen.add(u);
    deduped.push(u);
    if (deduped.length >= 5) break;
  }
  return deduped;
}
// ⚠️ 레일/썸네일 제스처 가드 — 이 아래(initCarousels, initDraggableRails)와 .rail/.car-track CSS를 고치면
//    반드시 `node camping-atlas/scripts/rail-swipe-test.mjs` 를 통과시킬 것(CI 'Rail swipe' 필수 검사).
//    과거 회귀: 5c356d35f에서 startY 미선언 → window pointermove마다 ReferenceError → 홈 레일 마우스 드래그 전부 정지.
//    원칙: 카드 본문·한 장 사진 = 레일이 넘어감 / 여러 장 사진에서 시작 = 썸네일만 넘어감 / 세로 스와이프는 막지 않음 / 끌지 않은 클릭은 카드 열기.
// 카드 사진 레일: 단일 사진은 .car-single로 렌더링(레일 드래그 이벤트 통과), 다중 사진은 .car-multi(스와이프 전환 및 화살표 버튼).
function carousel(c, { eager = false, cls = "", single = false } = {}) {
  const ph = photosOf(c);
  const alt = esc(nameOf(c).name);
  if (!ph.length) return `<div class="car car-empty ${cls}">${ic("tent")}</div>`;
  if (single || ph.length === 1) {
    return `<div class="car car-single ${cls}"><img class="car-img" src="${esc(photoView(ph[0]))}"${origAttr(ph[0])} alt="${alt}" loading="${eager ? "eager" : "lazy"}" decoding="async" draggable="false"${/^https?:/i.test(photoUrl(ph[0])) ? ' referrerpolicy="no-referrer"' : ""} data-lds-blur></div>`;
  }
  const slides = ph.map((u, i) => i === 0
    ? imageTag(u, alt, { eager })
    : `<img data-src="${esc(photoView(u))}"${origAttr(u)} data-hi-src="${esc(photoHiUrl(u))}" alt="" decoding="async" draggable="false" referrerpolicy="no-referrer" data-lds-blur>`).join("");
  const dots = ph.length > 1 ? `<span class="car-dots" aria-hidden="true">${ph.map((_, i) => `<i${i ? "" : ' class="on"'}></i>`).join("")}</span>` : "";
  const nav = ph.length > 1 ? `<button class="car-nav prev" type="button" aria-label="이전 사진">${ic("left")}</button><button class="car-nav next" type="button" aria-label="다음 사진">${ic("right")}</button>` : "";
  return `<div class="car car-multi ${cls}" data-n="${ph.length}"><div class="car-track">${slides}</div>${dots}${nav}</div>`;
}
function hydrate(car) {
  if (car.dataset.h) return;
  car.dataset.h = 1;
  $$("img[data-src]", car).forEach((im) => {
    const src = im.dataset.src, high = im.dataset.hiSrc;
    im.src = src;
    if (high && high !== src && high !== im.dataset.orig) { im.srcset = `${src} 480w, ${high} 1280w`; im.sizes = "(max-width: 759px) 80vw, 320px"; }
    im.removeAttribute("data-src"); im.removeAttribute("data-hi-src");
  });
}
function initCarousels(root = document) {
  for (const car of $$(".car-multi[data-n]", root)) {
    if (car.dataset.init) continue;
    car.dataset.init = "1";
    const tr = $(".car-track", car);
    if (!tr) continue;
    let dots = $$(".car-dots i", car);
    // 깨진 사진은 그 장을 빼고, 남는 사진이 없으면 카드를 지운다(빈 썸네일 금지).
    $$("img", tr).forEach((im) => im.addEventListener("error", () => {
      im.remove();
      const left = $$("img", tr).length;
      const d = $(".car-dots", car);
      if (d) { d.lastElementChild?.remove(); dots = $$(".car-dots i", car); if (left < 2) d.remove(); }
      if (!left) {
        const c = car.closest(".card, .mi, .review-pick, .tr-card");
        if (c) c.remove();
        else car.outerHTML = `<div class="car car-empty">${ic("tent")}</div>`;
      }
    }, { once: true }));
    ["pointerenter", "touchstart", "focusin"].forEach((ev) => car.addEventListener(ev, () => hydrate(car), { passive: true, once: true }));
    tr.addEventListener("scroll", () => {
      hydrate(car);
      const w = tr.clientWidth || 1;
      const i = Math.round(tr.scrollLeft / w);
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
    }, { passive: true });
    $$(".car-nav", car).forEach((b) => b.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation(); hydrate(car);
      const w = tr.clientWidth || 200;
      tr.scrollBy({ left: (b.classList.contains("next") ? 1 : -1) * w, behavior: "smooth" });
    }));
    // 마우스 및 터치 끌기. 끌었으면 카드 열기를 막는다.
    let x0 = null, s0 = 0, moved = false;
    tr.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse") return;
      e.stopPropagation();
      x0 = e.clientX; s0 = tr.scrollLeft; moved = false; tr.classList.add("drag"); hydrate(car);
    });
    window.addEventListener("pointermove", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) > 4) moved = true;
      tr.scrollLeft = s0 - dx;
    });
    window.addEventListener("pointerup", () => {
      if (x0 === null) return;
      x0 = null; tr.classList.remove("drag");
      const w = tr.clientWidth || 1;
      tr.scrollTo({ left: Math.round(tr.scrollLeft / w) * w, behavior: "smooth" });
    });
    tr.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    // 사진 레일은 카드 링크 위에 있다(가로 스와이프를 받으려고). 사진을 누르면 카드 링크로 간다.
    tr.addEventListener("click", () => {
      if (moved) return;
      const hit = car.closest(".card, .mi, .review-pick, .tr-card, .lrow")?.querySelector(".card-hit");
      if (hit) nav(hit.getAttribute("href").slice(APP_BASE.length));
    });
  }
}
const RAIL_Q = new Set();
let railRaf = 0;
function queueRailState(rail) {
  RAIL_Q.add(rail);
  if (railRaf) return;
  railRaf = requestAnimationFrame(() => {
    railRaf = 0;
    const items = [...RAIL_Q].map((r) => [r, r.scrollWidth - r.clientWidth, r.scrollLeft]);
    RAIL_Q.clear();
    for (const [r, max, left] of items) {
      // 이미 넘긴 쪽(좌측)은 흐리게 숨기지 않는다. 다음 카드가 있는 우측만 안내한다.
      r.classList.remove("has-left-fade");
      r.classList.toggle("has-right-fade", max > 6 && left < max - 6);
    }
  });
}
function initDraggableRails(root = document) {
  const rails = $$(".rail", root);
  for (const rail of rails) {
    if (rail.dataset.dragInit) continue;
    rail.dataset.dragInit = "1";
    let isDown = false;
    let startX = 0;
    let startY = 0;
    let scrollLeft = 0;
    let hasMoved = false;
    let bounceX = 0;

    // 성능(2026-10-21): 레일 25개가 차례로 읽고 쓰며 레이아웃을 매번 다시 계산하던 것(홈 첫 화면 ~400ms)을 한 프레임에 모아 읽은 뒤 쓴다.
    const updateRailState = () => queueRailState(rail);
    rail.addEventListener("scroll", updateRailState, { passive: true });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(updateRailState);
      ro.observe(rail);
    } else updateRailState();

    // 브라우저 기본 링크·이미지 네이티브 드래그(URL 텍스트 고스트가 마우스에 붙는 현상) 완전 차단
    rail.addEventListener("dragstart", (e) => {
      e.preventDefault();
    }, true);

    rail.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      // 다중 사진 썸네일 트랙(.car-multi)과 캐러셀 버튼, 입력창, 찜 버튼은 자체 이벤트를 처리하고,
      // 칩 버튼(.chip), 단일 썸네일(.car-single), 카드 텍스트 영역(.card-body, .tr-body), 여백 등은 가로 레일을 드래그한다.
      if (e.target.closest(".car-multi, .car-nav, select, input, a.btn, [data-save]")) return;
      isDown = true;
      startX = e.clientX;
      startY = e.clientY;
      scrollLeft = rail.scrollLeft;
      hasMoved = false;
      bounceX = 0;
      rail.style.transition = "";
    });

    const onPointerMove = (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!hasMoved) {
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 5) {
          isDown = false;
          return;
        }
        if (Math.abs(dx) > 5) {
          hasMoved = true;
          rail.classList.add("is-dragging");
        }
      }
      if (hasMoved) {
        e.preventDefault();
        const targetScroll = scrollLeft - dx;
        const maxScroll = rail.scrollWidth - rail.clientWidth;
        if (targetScroll < 0) {
          rail.scrollLeft = 0;
          bounceX = -targetScroll * 0.35;
          rail.style.transform = `translateX(${bounceX}px)`;
        } else if (targetScroll > maxScroll && maxScroll > 0) {
          rail.scrollLeft = maxScroll;
          bounceX = (maxScroll - targetScroll) * 0.35;
          rail.style.transform = `translateX(${bounceX}px)`;
        } else {
          rail.scrollLeft = targetScroll;
          if (bounceX !== 0) {
            bounceX = 0;
            rail.style.transform = "";
          }
        }
        updateRailState();
      }
    };

    const onPointerUp = () => {
      if (!isDown) return;
      isDown = false;
      if (bounceX !== 0) {
        rail.style.transition = "transform 0.45s cubic-bezier(0.175, 0.885, 0.32, 1.275)";
        rail.style.transform = "translateX(0px)";
        setTimeout(() => {
          rail.style.transition = "";
          rail.style.transform = "";
          bounceX = 0;
          updateRailState();
        }, 450);
      }
      if (hasMoved) {
        setTimeout(() => {
          rail.classList.remove("is-dragging");
          hasMoved = false;
        }, 60);
      } else {
        rail.classList.remove("is-dragging");
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    rail.addEventListener("click", (e) => {
      if (hasMoved) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }
}

// ── 카드 ────
// ── 카드 ────
function formatRowVal(label, v) {
  if (!v) return "–";
  let s = esc(v);
  if (label === "전기" || /\b\d+(?:\.\d+)?A\b/.test(s)) {
    s = s.replace(/(?:(\s*·\s*)(\b\d+(?:\.\d+)?A\b)|(\b\d+(?:\.\d+)?A\b)(\s*·\s*)|(\b\d+(?:\.\d+)?A\b))/g, (m) => `<span class="rv-amp">${m}</span>`);
  }
  return s;
}

const mapLink = (name, lat, lng) => `https://map.kakao.com/link/map/${encodeURIComponent(name)},${lat},${lng}`;

// 카드 정보 6줄(소유자 2026-10-21 2차): 규격 · 전기 · 화로 · 주차 · 주변 · 요금(1박). 줄 높이는 모두 같고(grid 1fr) ‘…’로 자르지 않는다.
// 사진 배지와 겹치면 줄이 우선 — badges(..., { rows: true })가 전기·장작·주차·불가 배지를 뺀다. 규격 배지(bdg-size)도 목록 카드에서 뺐다.
function siteSizeShort(c) {
  const gs = (c.field_conditions?.site_size?.groups ?? []).filter((g) => g.width_m && g.depth_m);
  let base = "";
  if (gs.length) { const big = gs.reduce((a, g) => (Math.max(g.width_m, g.depth_m) > Math.max(a.width_m, a.depth_m) ? g : a)); base = `최대 ${big.width_m}×${big.depth_m}m`; }
  else if (c.tq?.mx) base = `최대 ${c.tq.mx[0]}×${c.tq.mx[1]}m`;
  if (c.gap) return base ? `${base} (간격 ${c.gap})` : `간격 ${c.gap}`;
  return base;
}
function cardLines(c) {
  const f = facts(c), fm = feeMain(c);
  const no = (v) => (v && /불가|금지|없음/.test(v) ? " is-no" : "");
  const near = nearLine(c, " · ").split(" · ").slice(0, 2).join(" · ");
  const rows = [
    ["규격", "size", siteSizeShort(c) && esc(siteSizeShort(c)), "r-size"],
    ["전기", "bolt", f.power?.v ? formatRowVal("전기", f.power.v) : "", `r-pow${no(f.power?.v)}`],
    ["화로", "flame", f.fire?.v ? esc(f.fire.v) : "", `r-fire${no(f.fire?.v)}`],
    ["주차", "car", f.park?.v ? esc(f.park.v) : "", `r-park${no(f.park?.v)}`],
    ["주변", "store", near && esc(near), "r-near"],
    ["요금", "won", fm?.text ? `${esc(fm.text)}${fm.est ? " 추정" : ""}` : "", "r-fee"],
  ];
  return `<ul class="rows rows-6">${rows.map(([l, i, h, cls]) => `<li class="${cls}"><span class="rl">${ic(i)}${l}</span><span class="rv${h ? "" : " none"}">${h || "–"}</span></li>`).join("")}</ul>${fm?.text && feeTiersLine(c) ? `<p class="card-tiers">${feeTiersLine(c)}</p>` : ""}`;
}
function rowsHtml(c) { return cardLines(c); }
function rowsHtmlHorizontal(c) { return cardLines(c); }
function uniqueReviewSummary(text, category) {
  const s = String(text ?? "").replace(/\s+/g, " ").trim();
  if (category === "horse") {
    if (/(아이|어린이|키즈|가족|아이랑)/i.test(s)) return "아이들 승마체험 가능";
    if (/무료/i.test(s)) return "무료 승마체험 가능";
    if (/(체험|승마장|이용)/i.test(s)) return "승마체험 가능";
    return "승마 관련 후기 확인";
  }
  return s.length > 42 ? `${s.slice(0, 41).trim()}…` : s;
}

// 특색 시설·요소 뱃지 수집 (소유자 2026-11-09): 썸네일에 있던 긍정 요소와 고유 특색을 모두 모아 디테일하게 표현한다.
function cardFeatures(c) {
  const list = [];
  const txt = campSearchText(c);
  const f = facts(c);

  // 1. 전기 W (고용량 디테일 표현)
  const w = c.watts || (c.of?.w ? Number(c.of.w.v) : null) || c.field_conditions?.power?.limit_w || wattsOf(c) || (pos(f.power) && f.power.w ? f.power.w : 0);
  const voltSpec = voltLimitText(w);
  if (w >= 1400 || (!w && /1[4-9][0-9]{2}\s*w|2[0-9]{3}\s*w/i.test(txt))) {
    list.push({ icon: "bolt", text: "1400W 초고용량", volt: true, spec: voltSpec });
  } else if (w >= 1000 || (!w && /1[0-9]{3}\s*w|1kw|1\.1kw/i.test(txt))) {
    list.push({ icon: "bolt", text: "1000W 고용량", volt: true, spec: voltSpec });
  } else if (w >= 600 || (!w && ((pos(f.power) && f.power.ok && f.power.g !== "r") || /600\s*w/i.test(txt)))) {
    list.push({ icon: "bolt", text: "600W 전기", volt: true, spec: voltSpec });
  } else if (w > 0) {
    list.push({ icon: "bolt", text: `${w}W 전기`, volt: true, spec: voltSpec });
  } else if (pos(f.power) && f.power.ok && f.power.short) {
    list.push({ icon: "bolt", text: f.power.short, volt: true, spec: voltLimitText(f.power.w) });
  }

  // 2. 장작 / 불멍
  if (pos(f.fire) && f.fire.kind === "FIREWOOD_OK") {
    list.push({ icon: "flame", text: "장작 가능" });
  }

  // 3. 입퇴실 여유
  if (isFlexTimeCamp(c)) {
    list.push({ icon: "clock", text: "입퇴실 여유" });
  }

  // 4. 지인초대 가능
  if (inviteOk(c)) {
    list.push({ icon: "users", text: "지인초대 가능" });
  }

  // 5. 팬히터 / 난로 대여
  const hInfo = heaterRentalInfo(c);
  if (hInfo) {
    list.push({ icon: "flame", text: hInfo.label || "팬히터 대여" });
  } else if (/팬히터/i.test(txt)) {
    list.push({ icon: "flame", text: "팬히터 대여" });
  }

  // 6. 타프존
  const sh = c.field_conditions?.shelter_setup;
  if ((sh && (sh.max_tarps > 0 || sh.canopy_allowed)) || /타프존/i.test(txt)) {
    list.push({ icon: "tent", text: "타프존" });
  }

  // 7. 냉장고
  if (/개별\s*냉장고|전용\s*냉장고/i.test(txt) || (c.glamp && /냉장고/.test(JSON.stringify(c.glamp)))) {
    list.push({ icon: "check", text: "개별 냉장고" });
  } else if (/공용\s*냉장고|공동\s*냉장고/i.test(txt) || (c.amenities && c.amenities.some((a) => /공용.*냉장고/.test(a)))) {
    list.push({ icon: "amenity", text: "공용 냉장고" });
  }

  // 8. 수영장 / 온수풀
  if ((c.uq && c.uq.includes("warmpool")) || /온수\s*풀|온수\s*수영장|미온수|사계절\s*온수|사계절\s*수영장/i.test(txt)) {
    list.push({ icon: "hotwater", text: "사계절 온수풀" });
  } else if ((c.uq && c.uq.includes("pool")) || c.du === "water" || (c.amenities ?? []).some((a) => /물놀이장|물놀이터|수영장|풀장|워터/.test(a))) {
    list.push({ icon: "swim", text: "수영장" });
  }
  if ((c.uq && c.uq.includes("kidscafe")) || /키즈\s*풀|유아\s*풀/i.test(txt)) {
    list.push({ icon: "playground", text: "키즈풀" });
  }

  // 9. 자연 환경 & 위치
  if (c.pf?.t?.includes("VALLEY") || (c.uq && c.uq.includes("valley")) || /계곡/.test(txt)) {
    list.push({ icon: "th:VALLEY", text: "계곡 주변" });
  }
  if (c.pf?.t?.includes("BEACH") || c.th?.includes("sea") || /바다|해변|해수욕장/.test(txt)) {
    list.push({ icon: "th:BEACH", text: "바다 주변" });
  }
  if (isTidalCamp(c)) {
    list.push({ icon: "water", text: "갯벌·해루질" });
  }
  if (c.pf?.t?.includes("LAKE") || c.pf?.t?.includes("RIVER")) {
    list.push({ icon: "th:LAKE", text: "강·호수 주변" });
  }
  if (c.rf) {
    list.push({ icon: "th:FOREST", text: /^(국립|공립|사립)$/.test(c.rf) ? `${c.rf} 휴양림` : "휴양림" });
  }

  // 10. 이색 체험 & 액티비티 (c.uq 및 주요 시설)
  if ((c.uq && c.uq.includes("horse")) || /승마|말타기/.test(txt)) {
    list.push({ icon: "spark", text: "승마 체험", review: (c.uq_reviews?.horse ?? [])[0] });
  }
  if (c.uq && c.uq.includes("hotspring")) list.push({ icon: "onsen", text: "노천탕" });
  if (c.uq && c.uq.includes("spa")) list.push({ icon: "onsen", text: "스파·자쿠지" });
  if ((c.uq && c.uq.includes("animal")) || /동물\s*체험|동물\s*먹이주기|알파카|양떼/i.test(txt)) list.push({ icon: "paw", text: "동물 체험" });
  if (c.uq && c.uq.includes("indoorplay")) list.push({ icon: "playground", text: "실내 놀이" });
  if (c.uq && c.uq.includes("treehouse")) list.push({ icon: "forest", text: "트리하우스" });
  if (c.uq && c.uq.includes("stay")) list.push({ icon: "tent", text: "이색 숙소" });
  if ((c.uq && c.uq.includes("leisure")) || /수상레저|카약|보트|패들보드/i.test(txt)) list.push({ icon: "leports", text: "수상레저·카약" });
  if (/공예|목공|도자기|만들기\s*체험/i.test(txt)) list.push({ icon: "spark", text: "공예 만들기" });
  if (/숲\s*해설|생태\s*탐방|숲\s*체험관|자연\s*체험관/i.test(txt)) list.push({ icon: "forest", text: "숲체험·탐방" });
  if (c.th?.includes("fishing") || /낚시터|낚시\s*가능|바지선.*낚시|송어\s*잡기|미꾸라지\s*잡기|다슬기\s*잡기|물고기\s*잡기/i.test(txt)) list.push({ icon: "fish", text: "낚시·물고기잡기" });
  if ((c.uq && c.uq.includes("farm")) || /수확\s*체험|농촌\s*체험|과수원|사과\s*따기|딸기\s*따기|감자\s*캐기/i.test(txt)) list.push({ icon: "experience", text: "수확 체험" });
  if (/스마트팜|영농\s*체험|작물\s*재배|원예\s*체험/i.test(txt)) list.push({ icon: "experience", text: "작물 재배" });
  if (/썰매장|눈썰매|사계절썰매|물썰매/i.test(txt)) list.push({ icon: "spark", text: "썰매장" });

  // 11. 편의 / 주차
  const isMove = isMoveParking(c), isPart = isPartMoveParking(c);
  if (isMove) {
    list.push({ icon: "car", text: "이동주차" });
  } else if (!isPart && pos(f.park) && f.park.ok === true) {
    list.push({ icon: "car", text: "텐트 옆 주차" });
  }
  if (c.vr) list.push({ icon: "vr", text: "360° VR" });
  if (isDumpCamp(c)) list.push({ icon: "dump", text: "덤프스테이션" });
  if (c.best?.length) list.push({ icon: "award", text: c.best[0].label || "우수야영장" });

  const seen = new Set();
  return list.filter((item) => {
    if (seen.has(item.text)) return false;
    seen.add(item.text);
    return true;
  });
}

function uniqueFeatureHtml(c) {
  const feats = cardFeatures(c);
  if (!feats.length) return "";
  return `<div class="unique-feature-block">
    <div class="unique-feature-head">${ic("spark")}<span>특색 시설·요소</span></div>
    <div class="unique-feature-chips">${feats.map((feat) => {
      const tip = feat.spec ? voltTip(feat.text, feat.spec) : "";
      const tag = feat.spec ? "button" : "span";
      const typ = feat.spec ? ' type="button"' : "";
      // 전력 용량도 다른 특색 배지와 같은 공통 캡슐을 사용한다.
      // data-volt는 UX 검사와 툴팁 식별용으로만 남기고, 별도 시각 클래스는 붙이지 않는다.
      const chip = `<${tag}${typ} class="unique-feature-chip${feat.spec ? " has-volt-tip" : ""}"${feat.volt ? ' data-volt="true"' : ""}${tip ? ` data-volt-spec="${esc(feat.spec)}" ${tip}` : ""}>${ic(feat.icon || "spark")}${esc(feat.text)}</${tag}>`;
      return `<span class="unique-feature-item">${chip}${feat.review?.url ? `<a class="unique-feature-review" href="${esc(feat.review.url)}" target="_blank" rel="noopener" title="후기 원문 열기">${ic("file-text")}${esc(uniqueReviewSummary(feat.review.text, "horse"))}</a>` : ""}</span>`;
    }).join("")}</div>
  </div>`;
}
function uniqueDetailsHtml(c) {
  const id = `spec-${String(c.id).replace(/[^A-Za-z0-9_-]/g, "-")}`;
  const f = facts(c);
  const fallback = [
    c.pf?.s,
    Array.isArray(c.amenities) && c.amenities.length ? `시설 ${[...new Set(c.amenities.map(campAmenityLabel).filter(Boolean))].slice(0, 5).join(" · ")}` : "",
    feeMain(c)?.text ? `요금 ${feeMain(c).text}` : "",
  ].filter(Boolean).slice(0, 3);
  const rows = fallback.length && !siteSizeShort(c) && !f.power?.v && !f.fire?.v && !f.park?.v && !nearLine(c, " · ")
    ? `<div class="unique-card-fallback">${fallback.map((x) => `<p>${esc(String(x))}</p>`).join("")}</div>`
    : rowsHtml(c);
  return `<details class="unique-card-details">
    <summary class="unique-card-summary"><span>${ic("list")}상세정보</span>${ic("chevron-up", "unique-card-chevron")}</summary>
    <div class="unique-card-panel" id="${esc(id)}">${rows}</div>
  </details>`;
}
// 찜 목록은 여러 곳을 훑어보기 위한 화면이므로, 이름·주소 아래의 모든 정보(유형·스펙·후기 뱃지)를 '상세정보'로 기본 접는다.
// 일반 목록·테마 카드에는 같은 행을 그대로 유지해 비교 정보가 숨지 않게 한다.
function savedDetailsHtml(c) {
  const o = Boolean(S.savedSpecOpen), id = `saved-spec-${String(c.id).replace(/[^A-Za-z0-9_-]/g, "-")}`;
  const t = typeRow(c).html ? `<div class="card-group card-group-types">${typeRow(c).html}</div>` : "";
  const r = c.rv && (c.rv.p?.length || c.rv.c?.length || c.rv.n > 0) ? `<div class="card-group card-group-reviews"><div class="card-reviews">${cardReviewPills(c.rv, c)}</div></div>` : "";
  return `<div class="card-group card-group-spec saved-card-spec${o ? " is-open" : ""}" data-saved-card-spec><button class="saved-card-spec-toggle" type="button" data-saved-card-spec-toggle aria-expanded="${o ? "true" : "false"}" aria-controls="${esc(id)}"><span>${ic("list")}상세정보</span>${ic("chevron-up", "saved-card-spec-chevron")}</button><div class="saved-card-spec-panel" id="${esc(id)}" data-saved-card-spec-panel${o ? "" : " hidden"}>${t}${rowsHtml(c)}${uniqueFeatureHtml(c)}${r}</div></div>`;
}
// 가는 길 장보기: 마트·편의점·정육점 중 5km 안에 있는 곳(LOCALDATA 인허가). 순서는 늘 마트 → 편의점 → 정육점(소유자 2026-10-20).
function nearLine(c, sep = " · ") {
  const nl = c.nl ?? {};
  return [["m", "마트"], ["c", "편의점"], ["b", "정육점"]].filter(([k]) => nl[k] && nl[k] <= 5000).map(([k, l]) => `${l} ${km(nl[k])}`).join(sep);
}
// 찜(하트): 카드 이름 오른쪽 회색 선 하트 → 누르면 채운 하트. 찜한 곳은 ‘찜’ 화면에서 3곳씩 나란히 비교한다.
// ── 카탈로그 원본 행(상세·비교용) ────
// 목록은 가벼운 판을 쓰고, 상세·비교를 열 때 같은 캠핑장의 원본 행(catx/{샤드}.json)을 받아 덮어쓴다 → 화면 내용은 원본과 같다.
// 계산 캐시(c._f 등 _로 시작하는 값)는 지워 다시 계산한다. 샤드 번호는 scripts/split-catalog.mjs shardOf와 같아야 한다.
const CATX = { v: "", n: 0, got: new Map() };
const shardOf = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % CATX.n; };
function loadShard(n) {
  if (!CATX.got.has(n)) CATX.got.set(n, fetch(`${DATA}catx/${n}.json?v=${CATX.v}`).then((r) => (r.ok ? r.json() : {})).catch(() => { CATX.got.delete(n); return {}; }));
  return CATX.got.get(n);
}
// 상세 첫 열기 지연 줄이기: 카드에 손가락·마우스가 닿거나 포커스가 가면 그 캠핑장 샤드를 미리 받는다(합치기는 상세에서).
function prefetchDetail(e) {
  if (!CATX.n) return;
  const a = e.target.closest?.('a[href*="/place/"]');
  if (!a) return;
  const id = decodeURIComponent(a.getAttribute("href").split("/place/")[1] ?? "");
  if (S.byId.get(id) && !S.byId.get(id).__full) loadShard(shardOf(id));
}
for (const t of ["pointerover", "focusin", "touchstart"]) document.addEventListener(t, prefetchDetail, { passive: true, capture: true });
// 화면에 보이는 카드의 샤드를 브라우저가 한가할 때 미리 받는다(동시 2개). 데이터 절약·2G면 하지 않는다.
const IDLE_PF = { q: [], busy: 0, max: 2, io: null };
const idleOk = () => { const n = navigator.connection; return !(n && (n.saveData || /2g/.test(n.effectiveType || ""))); };
const onIdle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
function pumpIdle() {
  while (IDLE_PF.busy < IDLE_PF.max && IDLE_PF.q.length) {
    const n = IDLE_PF.q.shift();
    if (CATX.got.has(n)) continue;
    IDLE_PF.busy++;
    onIdle(() => loadShard(n).finally(() => { IDLE_PF.busy--; pumpIdle(); }));
  }
}
function watchIdlePrefetch() {
  if (!("IntersectionObserver" in window) || !idleOk()) return;
  IDLE_PF.io = new IntersectionObserver((es) => {
    if (!CATX.n) return;
    for (const e of es) {
      if (!e.isIntersecting) continue;
      IDLE_PF.io.unobserve(e.target);
      const id = decodeURIComponent(e.target.getAttribute("href").split("/place/")[1] ?? ""), n = shardOf(id);
      if (!CATX.got.has(n) && !IDLE_PF.q.includes(n)) IDLE_PF.q.push(n);
    }
    pumpIdle();
  }, { rootMargin: "200px 0px" });
  const scan = (root) => root.querySelectorAll?.('a.card-hit[href*="/place/"]').forEach((a) => IDLE_PF.io.observe(a));
  scan(document);
  new MutationObserver((ms) => { for (const m of ms) for (const nd of m.addedNodes) if (nd.nodeType === 1) scan(nd); }).observe(document.body, { childList: true, subtree: true });
}
async function ensureFull(ids) {
  if (!CATX.n) return;
  const need = [...new Set(ids.map(String).filter((id) => { const c = S.byId.get(id); return c && !c.__full; }).map(shardOf))];
  await Promise.all(need.map((n) => {
    return loadShard(n);
  }));
  for (const id of ids.map(String)) {
    const c = S.byId.get(id);
    if (!c || c.__full) continue;
    const rec = (await CATX.got.get(shardOf(id)))?.[id];
    if (!rec) continue;
    for (const k of Object.keys(c)) if (k.startsWith("_")) delete c[k];
    Object.assign(c, rec);
    cleanCampTel(c); cleanCampFee(c); // 샤드가 원본 전화번호로 덮으므로 다시 정리
    Object.defineProperty(c, "__full", { value: true, enumerable: false });
  }
}
function isSaved(id) { return S.saved.includes(String(id)); }
function heartBtn(c, { label = false } = {}) {
  const on = isSaved(c.id);
  return `<button class="heart${on ? " on" : ""}${label ? " heart-label" : ""}" type="button" data-save="${esc(c.id)}" data-lds-heart="true" aria-pressed="${on}" aria-label="${on ? "찜 해제" : "찜하기"}">${ic(on ? "heart" : "heart-o")}${label ? `<span>찜</span>` : ""}</button>`;
}
function cardReviewPills(rv, c) {
  if (!rv) return "";
  const pros = (rv.p ?? []).slice(0, 2).map(([t, n]) => `<span class="c-rv-pill pro">${ic("thumb-up")}${esc(t)}<i>${n}</i></span>`);
  const cons = (rv.c ?? []).slice(0, 1).map(([t, n]) => `<span class="c-rv-pill con">${ic("alert")}${esc(t)}<i>${n}</i></span>`);
  if (pros.length || cons.length) return [...pros, ...cons].join("");
  if (c) {
    const tags = new Set(c.pf?.t ?? []);
    const M = [["REVIEW_QUIET","조용·한적"],["FAMILY","가족 추천"],["FOREST","숲속·자연 힐링"],["MOUNTAIN","숲속·자연 힐링"],["HEALING","힐링·자연 감성"],["WATER_PLAY","계곡·물놀이 좋음"],["PET_OK","반려견 동반 편함"]];
    const fb = M.filter(([k]) => tags.has(k)).map(([, l]) => l);
    if (c.of?.pk?.v === "SITE_SIDE") fb.push("주차 편함·옆 주차");
    if (c.of?.fire?.v === "FIREWOOD_OK") fb.push("바비큐·불멍 힐링");
    if (/[숲산]/.test(c.env ?? "")) fb.push("피톤치드 숲속");
    if (/[계곡강]/.test(c.env ?? "")) fb.push("시원한 계곡·물");
    const chosen = [...new Set(fb)].slice(0, 2);
    if (chosen.length) return chosen.map((t) => `<span class="c-rv-pill pro">${ic("thumb-up")}${esc(t)}${rv.n > 0 ? `<i>${rv.n}</i>` : ""}</span>`).join("");
  }
  return rv.n > 0 ? `<span class="c-rv-pill pro">${ic("thumb-up")}방문자 추천<i>${fmt(rv.n)}</i></span>` : "";
}
// 사진·예약 상품이 없는 도시공원은 캠핑장 포스터를 흉내 내지 않는다.
// 공원 테마 안에서만 공공 원장으로 확인한 관리·시설·화장실 정보를 짧게 읽힌다.
function publicParkCard(c) {
  const p = c.park_info ?? c.park ?? {};
  const facility = Array.isArray(p.facilities) ? p.facilities.join(" · ") : (p.facilities ?? p.facility_groups ?? "");
  const summary = String(c.pf?.s ?? "").split("·").map((x) => x.trim()).filter(Boolean).slice(0, 3).join(" · ");
  const toilets = c.nearby_toilets?.within_500m;
  const source = c.src?.url ? tip(`<b>공원 정보 원천</b><span>${esc(c.src?.label ?? "공공데이터")}${c.src?.checked_at ? ` · ${esc(formatKoreanDate(c.src.checked_at))}` : ""}</span><a href="${esc(c.src.url)}" target="_blank" rel="noopener">원문 보기</a>`, "공원 정보 원천") : "";
  const facts = [
    summary || String(c.types?.[0] ?? "공원"),
    facility ? `시설 ${String(facility).slice(0, 70)}` : "시설 정보 확인 중",
    toilets != null ? `500m 화장실 ${fmt(toilets)}곳` : "화장실 위치 확인 중",
    c.tel ? `문의 ${c.tel}` : "연락처 확인 중",
  ];
  return `<article class="park-card" data-id="${esc(c.id)}">
    <a class="card-hit" href="${APP_BASE}place/${encodeURIComponent(c.id)}" draggable="false" aria-label="${esc(nameOf(c).name)} 공원 정보"></a>
    <div class="park-card-icon">${thIc("PARK")}</div>
    <div class="park-card-body">
      <p class="park-card-kicker">공원 정보 ${source}</p>
      <h3>${esc(nameOf(c).name)}</h3>
      <p class="park-card-region">${ic("pin")}${esc(region(c))}</p>
      <ul>${facts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
    </div>
    <span class="park-card-arrow">${ic("right")}</span>
  </article>`;
}
function card(c, i = 0, opts) {
  const isWinterClosed = isWinterClosedCamp(c);
  const isWp = Boolean((opts && !Array.isArray(opts) && opts.isWaterPlay) || S.theme === "WATER_PLAY");
  const isClosed = isWp || isWinterClosed;
  const savedMemo = Boolean(opts && !Array.isArray(opts) && opts.savedMemo);
  const { tag } = nameOf(c), o = openingOf(c);
  const actMaps = c.lat && c.lng ? `<button type="button" class="c-act-btn" data-rv="${c.lat},${c.lng}" data-rv-name="${esc(nameOf(c).name)}" title="카카오 로드뷰 보기" aria-label="로드뷰">${ic("roadview")}</button><a class="c-act-btn" href="${esc(mapLink(nameOf(c).name, c.lat, c.lng))}" target="_blank" rel="noopener" title="카카오 지도에서 보기" aria-label="지도">${ic("map")}</a>` : "";
  const actVr = vrUrl(c) ? `<a class="c-act-btn c-act-vr" href="${esc(vrUrl(c))}" target="_blank" rel="noopener" title="360° VR 현장 둘러보기" aria-label="360° VR">${ic("vr")}</a>` : "";
  const bodyDetails = savedMemo ? savedDetailsHtml(c) : `<div class="card-group card-group-types">${typeRow(c).html}</div>${uniqueDetailsHtml(c)}${uniqueFeatureHtml(c)}${c.rv && (c.rv.p?.length || c.rv.c?.length || c.rv.n > 0) ? `<div class="card-group card-group-reviews"><div class="card-reviews">${cardReviewPills(c.rv, c)}</div></div>` : ""}`;
  return `<article class="card${isClosed ? " is-closed" : ""}${savedMemo ? " saved-memo-card" : ""}" data-id="${esc(c.id)}"><a class="card-hit" href="${APP_BASE}place/${encodeURIComponent(c.id)}" draggable="false" aria-label="${esc(nameOf(c).name)} 자세히"></a><div class="card-media">${carousel(c, { eager: i < 4 })}${isClosed ? `<span class="sig closed">${ic("clock")}운영종료</span>` : o ? `<span class="sig">${ic("clock")}${esc(o.txt)}</span>` : ""}<span class="bdgs">${cardPhotoBadges(c)}</span></div><div class="card-body"><div class="card-group card-group-head"><div class="name-row"><h3 class="card-name">${esc(nameOf(c).name)}</h3>${heartBtn(c)}</div><div class="card-meta-row"><p class="card-meta">${ic("pin")}<span class="card-meta-txt">${esc(region(c))}${tag ? ` · ${esc(tag)}` : ""}${driveMin(c) != null ? ` · 내비 ${driveText(driveMin(c))}` : ""}</span></p><div class="card-meta-actions">${actMaps}${actVr}</div></div></div>${bodyDetails}${commentsCardHtml(c)}</div></article>`;
}

// 홈의 테마 레일과 `/theme/:id`는 같은 카드 모듈을 사용한다. 예전에는
// 이색 캠핑장만 별도 조합을 거쳐 일부 정보가 빠지는 회귀가 있었으므로,
// 두 화면 모두 이 헬퍼를 통해 사진·배지·상품·6개 정보행·후기·댓글을
// 동일한 순서로 렌더링한다.
function themeCampCard(c, i, themeKey) {
  return card(c, i, { isWaterPlay: themeKey === "WATER_PLAY", theme: themeKey });
}

// ── 공통 UI: 토스트·(i) 말풍선 ────
let toastT;
// 되돌리기 토스트: 찜 해제처럼 되돌릴 수 있는 일에만(4초).
function toastUndo(msg, undo) {
  const t = $("#toast"); t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-undo" data-undo>되돌리기</button>`; t.classList.add("on", "has-act");
  t.querySelector("[data-undo]").addEventListener("click", () => { t.classList.remove("on", "has-act"); undo(); }, { once: true });
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on", "has-act"), 4000);
}
function toast(msg) { const t = $("#toast"); t.classList.remove("has-act"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 1800); }
const TIPS = new Map();
let tipN = 0;
function tip(html, label = "자세한 정보") { const k = `t${++tipN}`; TIPS.set(k, html); return `<button class="ib" type="button" data-tip="${k}" aria-label="${esc(label)}">${ic("info")}</button>`; }
function voltTip(label, spec) {
  if (!spec) return "";
  const k = `t${++tipN}`;
  TIPS.set(k, `<b>${esc(label)}</b><span>${esc(spec)}</span>`);
  return `data-tip="${k}" aria-label="${esc(`${label} · ${spec}`)}"`;
}
function showTipPop(b) {
  const pop = $("#pop");
  if (!b || !pop) return;
  pop._src = b;
  pop.innerHTML = `<button type="button" class="pop-x" data-pop-close aria-label="닫기">${ic("close")}</button>${TIPS.get(b.dataset.tip) ?? ""}`;
  pop.hidden = false;
  const r = b.getBoundingClientRect(), pw = Math.min(300, innerWidth - 24);
  pop.style.width = `${pw}px`;
  pop.style.left = `${Math.max(12, Math.min(innerWidth - pw - 12, r.left + r.width / 2 - pw / 2))}px`;
  const below = r.bottom + 8 + pop.offsetHeight < innerHeight;
  pop.style.top = `${below ? r.bottom + 8 : r.top - 8 - pop.offsetHeight}px`;
}
// 앵커가 있으면 그대로, 아니면 Chrome/Safari Text Fragment로 근거 문장부터 연다.
// 원문 사이트가 Text Fragment를 지원하지 않아도 같은 페이지를 열며, (i)의 인용문은 남는다.
function sourceLocationUrl(source = {}) {
  const raw = String(source.url ?? "");
  if (!/^https?:\/\//i.test(raw)) return "";
  try {
    const u = new URL(raw);
    const anchor = String(source.anchor ?? source.locator?.anchor ?? "").replace(/^#/, "").replace(/[^A-Za-z0-9_.:-]/g, "");
    if (anchor) { u.hash = anchor; return u.toString(); }
    if (u.hash) return u.toString();
    const quote = displayText(source.text_fragment ?? source.locator?.text ?? source.quote ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
    if (quote.length >= 8) return `${u.origin}${u.pathname}${u.search}#:~:text=${encodeURIComponent(quote)}`;
    return u.toString();
  } catch { return raw; }
}
function srcTip(x, label) {
  if (!x) return "";
  const s = x.src ?? {};
  const d = s.at ? formatKoreanDate(s.at) : "";
  // 운영자 안내 이미지에서 글자 인식(OCR)으로 읽은 값이면 원본 이미지를 함께 보인다 — 인식이 틀릴 수 있으니 눈으로 확인(소유자 2026-10-19).
  const img = s.image ? `<button type="button" class="tip-img" data-ocr-img="${esc(s.image)}" aria-label="원본 이미지 크게 보기"><img src="${esc(s.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.tip-img').classList.add('is-broken')"><span>${ic("search")}원본 이미지 크게 보기</span></button><small class="tip-note">글자 인식 결과라 틀릴 수 있어요. 이미지를 확인하세요. <a href="${esc(s.image)}" target="_blank" rel="noopener">이미지 새 창</a></small>` : "";
  const sourceUrl = sourceLocationUrl(s);
  const exact = sourceUrl && sourceUrl !== s.url;
  return tip(`<b>${esc(label)}</b><span>${GRADE_TXT[x.g] ?? ""}${s.label ? ` · ${esc(s.label)}` : ""}${d ? ` · ${esc(d)}` : ""}</span>${img}${s.quote ? `<q>${esc(String(s.quote).slice(0, 240))}</q>` : ""}${sourceUrl ? `<a href="${esc(sourceUrl)}" target="_blank" rel="noopener">${exact ? "근거 문장 열기" : "원문 보기"}</a>` : ""}`, `${label} 근거`);
}
// (i) 안의 원본 안내 이미지 → 크게 보기
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ocr-img]");
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  $("#pop").hidden = true;
  openLightboxUrls([b.dataset.ocrImg], 0, "운영자 안내 이미지 원본");
  document.querySelector("dialog.lightbox:last-of-type")?.classList.add("lb-doc"); // 투명 PNG 안내문이 어두운 바탕에 묻히지 않게
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-tip]"), pop = $("#pop");
  // 영상 카드는 article 전체에 출처 tip이 승격될 수 있지만, 썸네일·재생 버튼의
  // 클릭은 반드시 영상 핸들러(YouTube iframe 삽입/외부 링크)가 먼저 처리한다.
  // 문서 위임 핸들러가 먼저 실행되면 원문 팝업이 재생을 가로막는다.
  if (e.target.closest?.(".vid-wrap .vid")) return;
  if (e.target.closest("[data-pop-close]")) { e.preventDefault(); pop.hidden = true; pop._src = null; return; }
  if (!b) { if (!e.target.closest("#pop")) pop.hidden = true; return; }
  const a = e.target.closest("a, button:not([data-tip])");
  if (a && a !== b && b.contains(a)) return; // 카드 안의 링크·다른 버튼은 그대로 동작
  e.preventDefault(); e.stopPropagation();
  // 같은 카드·버튼을 다시 누르면 닫힌다(토글, 소유자 2026-10-22)
  if (!pop.hidden && pop._src === b) { pop.hidden = true; pop._src = null; return; }
  showTipPop(b);
});
const fineHover = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;
document.addEventListener("pointerover", (e) => {
  const b = e.target.closest?.(".has-volt-tip[data-tip]");
  if (!b || !fineHover()) return;
  showTipPop(b);
});
document.addEventListener("pointerout", (e) => {
  if (!fineHover()) return;
  const pop = $("#pop");
  const b = e.target.closest?.(".has-volt-tip[data-tip]");
  const fromPop = e.target.closest?.("#pop");
  if (!b && !fromPop) return;
  const next = e.relatedTarget;
  const src = pop?._src;
  if (next && (src?.contains?.(next) || pop?.contains(next))) return;
  if (src?.classList.contains("has-volt-tip")) { pop.hidden = true; pop._src = null; }
});
addEventListener("scroll", () => { $("#pop").hidden = true; }, { passive: true });
addEventListener("keydown", (e) => { if (e.key === "Escape") $("#pop").hidden = true; });
// 카드 상세정보 토글 시 같은 테마 레일 내 카드들 동시 토글 / 찜 카드 상세 동시 토글 (소유자 2026-11-09·10)
document.addEventListener("click", (e) => {
  const s = e.target.closest(".unique-card-summary, .card-spec-summary");
  if (s) {
    const d = s.closest("details"), rail = d?.closest(".rail, .trow, .my-taste-rail, [data-grid], .nearby-places") || d?.closest("section");
    if (rail) setTimeout(() => { const st = d.open; rail.querySelectorAll(".unique-card-details, .card-spec-details").forEach((x) => { if (x !== d && x.open !== st) x.open = st; }); }, 0);
  }
  const toggle = e.target.closest("[data-saved-card-spec-toggle]");
  if (toggle) {
    e.preventDefault();
    const panel = toggle.closest("[data-saved-card-spec]")?.querySelector("[data-saved-card-spec-panel]");
    if (!panel) return;
    const open = panel.hidden, root = toggle.closest(".saved-page, .saved-grid, #view") || document;
    S.savedSpecOpen = open;
    root.querySelectorAll("[data-saved-card-spec]").forEach((g) => {
      const p = g.querySelector("[data-saved-card-spec-panel]"), t = g.querySelector("[data-saved-card-spec-toggle]");
      if (p) p.hidden = !open;
      if (t) t.setAttribute("aria-expanded", String(open));
      g.classList.toggle("is-open", open);
    });
  }
});
// ‘불가·금지’ 값은 사이트 어디서나 빨간 글씨(소유자 2026-10-22 전수 적용). 그린 뒤 글자 노드를 훑어 감싼다.
// 짧은 값(24자 이하)은 통째로, 긴 문장은 그 낱말 묶음만. 빨간 배지·제목·입력칸은 건드리지 않는다.
const NO_RE = /(불가능|불가|금지)(?!피|사의|결|분)/;
const NO_SKIP = "script, style, textarea, input, select, option, h1, h2, h3, .sec-title, .bdg, .no-txt, .is-no, .tile-no .tile-v, [data-no-red]";
function redNo(root) {
  if (!root?.querySelectorAll) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (NO_RE.test(n.nodeValue) && !n.parentElement?.closest(NO_SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const hits = []; for (let n = w.nextNode(); n; n = w.nextNode()) hits.push(n);
  for (const n of hits) {
    const t = n.nodeValue;
    if (t.trim().length <= 24) { const sp = document.createElement("span"); sp.className = "no-txt"; n.replaceWith(sp); sp.append(n); continue; }
    const frag = document.createDocumentFragment(); let last = 0;
    for (const m of t.matchAll(/[^\s·,()\[\]]*\s?[^\s·,()\[\]]*(?:불가능|불가|금지)(?!피|사의|결|분)[^\s·,()\[\]]*/g)) {
      frag.append(t.slice(last, m.index)); const sp = document.createElement("span"); sp.className = "no-txt"; sp.textContent = m[0]; frag.append(sp); last = m.index + m[0].length;
    }
    frag.append(t.slice(last)); n.replaceWith(frag);
  }
}
// 수식어 흐리게(소유자 2026-10-22): ‘업장 미공지 · 조례 기준 14:00 부터’에서 앞 설명은 얇은 회색(.qual),
// 실제 값(‘14:00 부터’)이 눈에 먼저 들어오게. 값·출처는 그대로 두고 표시만 바꾼다.
const QUAL_RE = /(?:\(?업장\s*미공지\)?\s*·?\s*)?(?:법정|조례|표준)\s*(?:기준|상한)(?:\s*참고)?(?:\s*\(업장\s*미공지\))?\s*·?\s*|\(?업장\s*미공지\)?\s*·?\s*/g;
const QUAL_SKIP = "script, style, textarea, input, select, option, .qual, .fact-note, .sec-title, h1, h2";
function softQual(root) {
  if (!root?.querySelectorAll) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/업장\s*미공지|(?:법정|조례|표준)\s*(?:기준|상한)/.test(n.nodeValue) && !n.parentElement?.closest(QUAL_SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
  const hits = []; for (let n = w.nextNode(); n; n = w.nextNode()) hits.push(n);
  for (const n of hits) {
    const t = n.nodeValue, frag = document.createDocumentFragment(); let last = 0;
    for (const m of t.matchAll(QUAL_RE)) {
      if (!m[0].trim()) continue;
      frag.append(t.slice(last, m.index)); const sp = document.createElement("span"); sp.className = "qual"; sp.textContent = m[0]; frag.append(sp); last = m.index + m[0].length;
    }
    frag.append(t.slice(last)); n.replaceWith(frag);
  }
}
let redNoQ = false;
const redNoObs = typeof MutationObserver !== "undefined" ? new MutationObserver(() => { if (redNoQ) return; redNoQ = true; requestAnimationFrame(() => { redNoQ = false; for (const el of [document.querySelector("#view"), document.querySelector("#pop")]) { softQual(el); redNo(el); } }); }) : null;
const startRedNo = () => { for (const el of [document.querySelector("#view"), document.querySelector("#pop")]) if (el && redNoObs) redNoObs.observe(el, { childList: true, subtree: true }); };
if (document.readyState === "loading") addEventListener("DOMContentLoaded", startRedNo); else startRedNo();
// 상세 화면의 작은 (i)를 없애고 카드·행 전체를 눌러 원문을 연다(소유자 2026-10-20). 키보드: Tab으로 가서 Enter·Space.
const TIP_HOST = ".cmp-cell, .tile, .stype, .pt, .ptiers, .plist li, .use, .d-line, .sec-note, .amen-tile, .amen-n > div, .ev-card, li, p";
function hostTips(root) {
  for (const ib of $$(".ib[data-tip]", root)) {
    const host = ib.closest(TIP_HOST) ?? ib.parentElement;
    if (!host || host.hasAttribute("data-tip")) { ib.remove(); continue; }
    host.dataset.tip = ib.dataset.tip;
    host.classList.add("tip-host");
    if (!/^(BUTTON|A)$/.test(host.tagName)) { host.setAttribute("role", "button"); host.tabIndex = 0; }
    host.setAttribute("aria-label", `${(host.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60)} · 출처·원문 보기`);
    host.title = "눌러서 출처·원문 보기";
    ib.remove();
  }
}
document.addEventListener("keydown", (e) => {
  const h = e.target.closest?.(".tip-host[role=button]");
  if (!h || e.target !== h || (e.key !== "Enter" && e.key !== " ")) return;
  e.preventDefault(); h.click();
});

// 레일 및 카드 내부의 링크·이미지를 마우스로 끌 때 브라우저의 기본 링크 드래그(URL 텍스트 고스트)가 시작되는 것을 완전 차단
document.addEventListener("dragstart", (e) => {
  if (e.target.closest(".rail, .car-track, .card-hit, .open-card, .theme-card, .tr-card, .card")) {
    e.preventDefault();
  }
}, true);

// 공용 찜. 지인 목록을 서버에 두고 어느 기기에서든 같이 본다.
// 저장 직후 페이지를 닫아도 운영 기록이 빠지지 않도록 실패한 기록은 이 기기에
// 짧게 보관했다가 다음 연결 때 다시 전송한다. IP 같은 불필요한 식별 정보는 보내지 않는다.
const SAVE_LOG_QUEUE_KEY = "mc-save-log-pending";
// 자동 테스트(Playwright·WebDriver는 navigator.webdriver=true)와 ?nowrite=1 에서는 운영 DB(Supabase)에 절대 쓰지 않는다.
// 찜·비교는 이 기기 안에서만 바뀌고 찜 기록·공용 찜·한마디는 보내지 않는다(2026-10-21 테스트가 운영 기록에 67건을 남긴 사고 재발 방지).
const NO_REMOTE_WRITE = navigator.webdriver === true || /[?&]nowrite=1\b/.test(location.search);
const SAVE_LOG_QUEUE_MAX = 24;
// ── 찜: 이 기기 + 로그인하면 렛츠 계정 좋아요 ────
// 하트는 이 기기(mc-saved)에 바로 반영하고, 로그인 상태면 계정 좋아요(/me/likes)에도 같은 내용을 보낸다.
// 공용 찜 테이블은 더 이상 읽지도 쓰지도 않는다 — 찜은 개인 데이터다.
// 계정 좋아요는 하트 하나뿐이라 취향 학습(reactions)과 섞이지 않는다. 취향은 그대로 유지한다.
let letsSdkPromise = null;
function ensureLetsSdk() {
  if (window.LetsAuth) return Promise.resolve(window.LetsAuth);
  if (letsSdkPromise) return letsSdkPromise;
  letsSdkPromise = new Promise((res) => {
    const s = document.createElement("script");
    s.src = "https://pyw31337.github.io/lets-sdk/sdk/lets-auth.js?v=sso3";
    s.defer = true;
    s.onload = () => res(window.LetsAuth || null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
    setTimeout(() => res(window.LetsAuth || null), 6000);
  });
  return letsSdkPromise;
}
function likeMeta(id) {
  const c = S.byId.get(String(id));
  return {
    title: c ? c.name : "캠핑장",
    subtitle: c ? `${c.sido || ""} ${c.sigungu || ""}`.trim() : "",
    target_url: `${location.origin}${APP_BASE}#/place/${id}`,
    image_url: (c && c.img) || "",
  };
}
// 하트 토글 → 계정 좋아요 동기화. 로그인 안 했으면 이 기기만 쓴다.
// setLike/setReaction은 로그인 안 했을 때 로그인 창을 띄우므로, 토큰이 있을 때만 부른다.
// setReaction은 토글 방식이라 이미 같은 값이면 건드리지 않는다(taste.js syncServerLike와 같은 가드).
function syncAccountLike(id) {
  const A = window.LetsAuth;
  if (!A || !A.token) return;
  const on = isSaved(id);
  A.setLike(id, on, likeMeta(id)).catch(() => {});
  if (on ? A.value(id) !== 1 : A.value(id) === 1) A.setReaction(id, on ? 1 : 0, likeMeta(id)).catch(() => {});
}
// 계정 좋아요가 도착할 때까지 기다린다(SDK init은 likes/prefs 로딩을 기다리지 않는다).
function waitAccountLikes(A, ms) {
  if (A.likesLoaded()) return Promise.resolve(true);
  return new Promise((res) => {
    const t = setTimeout(() => { document.removeEventListener("lets:likes", done); res(false); }, ms);
    const done = () => { clearTimeout(t); document.removeEventListener("lets:likes", done); res(true); };
    document.addEventListener("lets:likes", done);
  });
}
const LIKES_MIGRATED_KEY = "mc-likes-migrated-v1";
let mergingLikes = false;
async function mergeAccountLikes() {
  if (mergingLikes) return false;
  mergingLikes = true;
  try {
    const A = await ensureLetsSdk();
    if (!A || !A.token) return false;
    await A.init();
    if (!await waitAccountLikes(A, 1500)) return false;
    // ① 계정 좋아요 → 이 기기 찜 합치기(다른 기기에서 찜한 곳도 보인다)
    const before = S.saved.join(",");
    const liked = Object.keys(A.likes || {}).filter((k) => k.startsWith("camp:")).map((k) => k.slice(5)).filter((id) => S.byId.has(id));
    S.saved = [...new Set([...S.saved, ...liked])];
    // ② 한 번만: 예전에 취향(reactions)으로만 쌓인 찜을 좋아요로 옮긴다.
    // prefs가 아직 안 왔으면 플래그를 세우지 않고 다음 부팅 때 다시 시도한다.
    if (!store.get(LIKES_MIGRATED_KEY, 0) && A.prefsLoaded()) {
      const prefLiked = Object.keys(A.prefs || {}).filter((k) => k.startsWith("camp:") && A.prefs[k]?.value === 1).map((k) => k.slice(5));
      for (const id of prefLiked) await A.setLike(id, true, likeMeta(id)).catch(() => {});
      store.set(LIKES_MIGRATED_KEY, 1);
    }
    store.set("mc-saved", S.saved);
    syncCompareBadge();
    paintSaveButtons();
    return before !== S.saved.join(",") ? "changed" : true;
  } catch { return false; }
  finally { mergingLikes = false; }
}
// 로그인 직후 계정 좋아요가 도착하면 이 기기 찜에 합친다(새로고침 없이 하트가 보인다).
document.addEventListener("lets:likes", () => { mergeAccountLikes().then((ok) => { if (ok === "changed" && curHash().startsWith("#/compare")) route(); }); });
// 한마디(comment)는 기록만 남긴다 — 찜 상태와 무관하다. 실패하면 대기열에 남겨 다음 연결 때 보낸다.
function logComment(id) {
  const row = { action: "comment", campground_id: String(id), ...clientMeta() };
  postSaveLog(row).catch(() => queueSaveLog(row));
}
function pendingSaveLogs() {
  const rows = store.get(SAVE_LOG_QUEUE_KEY, []);
  return Array.isArray(rows) ? rows.filter((x) => x && x.action && x.campground_id).slice(-SAVE_LOG_QUEUE_MAX) : [];
}
function queueSaveLog(row) {
  // 같은 기록이 두 번 쌓이지 않게(같은 캠핑장·같은 동작이 이미 대기 중이면 하나만)
  const rest = pendingSaveLogs().filter((x) => !(x.campground_id === row.campground_id && x.action === row.action));
  store.set(SAVE_LOG_QUEUE_KEY, [...rest, row].slice(-SAVE_LOG_QUEUE_MAX));
}
async function postSaveLog(row) {
  if (NO_REMOTE_WRITE) return;
  if (!await ensureSupabaseConfig()) throw new Error("Supabase config unavailable");
  const headers = { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json", Prefer: "return=minimal" };
  const r = await fetch(`${SB.url}/rest/v1/save_log`, { method: "POST", headers, body: JSON.stringify(row), keepalive: true });
  if (!r.ok) throw new Error(`save_log ${r.status}`);
}
async function readSaveLog(limit = 200) {
  const headers = { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json" };
  // 017 이후에는 이 최소 필드 RPC만 사용한다. 아직 017을 적용하지 않은
  // 배포본도 끊기지 않도록 함수가 없을 때에만 기존의 안전한 필드 조회로 폴백한다.
  const safe = await fetch(`${SB.url}/rest/v1/rpc/safe_save_log_feed`, { method: "POST", headers, body: JSON.stringify({ row_limit: limit }) });
  if (safe.ok) return safe.json();
  if (safe.status !== 404) throw new Error(`safe_save_log_feed ${safe.status}`);
  const legacy = await fetch(`${SB.url}/rest/v1/save_log?select=created_at,action,campground_id,language,timezone,screen,platform&order=created_at.desc&limit=${encodeURIComponent(limit)}`, { headers });
  if (!legacy.ok) throw new Error(`save_log ${legacy.status}`);
  return legacy.json();
}
// 대기 중인 찜 기록 다시 보내기(소유자 2026-10-23: 찜 상태인데 ‘찜하기’가 또 기록됨).
// 원인: ① 첫 화면과 ‘online’ 이벤트가 동시에 보내기를 돌려 같은 기록이 두 번 감 ② 모두 보낸 뒤에야 대기열을 비워,
// 중간에 화면이 닫히면(아이폰 사파리) 다음 방문 때 이미 보낸 기록을 또 보냄 ③ 서버에는 닿았는데 응답만 못 받은 기록도 다시 보냄.
// 해결: 한 번에 하나만 돌리고, 한 건 보낼 때마다 대기열에서 지우고, 보내기 전 공용 찜 상태와 이미 같으면 버린다.
let flushingSaveLogs = null;
// 대기 중인 한마디 기록 다시 보내기. 한 건 보낼 때마다 대기열에서 지운다(예전 중복 전송 사고 방지).
// 공용 찜 대조는 없어졌다 — 찜은 더 이상 Supabase에 쓰지 않는다.
function flushPendingSaveLogs() {
  if (NO_REMOTE_WRITE) return Promise.resolve();
  return (flushingSaveLogs ??= (async () => {
    try {
      if (!navigator.onLine || !await ensureSupabaseConfig()) return;
      for (const row of pendingSaveLogs()) {
        const drop = () => store.set(SAVE_LOG_QUEUE_KEY, pendingSaveLogs().filter((x) => !(x.campground_id === row.campground_id && x.action === row.action)));
        try { await postSaveLog(row); drop(); } catch { /* 남겨 두고 다음 연결 때 */ }
      }
    } finally { flushingSaveLogs = null; }
  })());
}
function paintSaveButtons() {
  $$(`[data-save]`).forEach((x) => { const on = isSaved(x.dataset.save); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); x.setAttribute("aria-label", on ? "찜 해제" : "찜하기"); x.querySelector("use")?.setAttribute("href", `#i-${on ? "heart" : "heart-o"}`); });
}
function clientMeta() {
  return {
    language: navigator.language || "",
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    screen: `${screen.width}x${screen.height}`,
    platform: navigator.platform || "",
  };
}
const VIEW_LOG_SEEN = new Map();
let pendingListDetailEntry = null;
// 상세 진입은 목록 카드에서 실제로 눌러 들어온 경우만 기록한다. 주소 직접 접근,
// 새로고침·상세 내부 재렌더는 인기 목록의 분모에 섞지 않는다.
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('a[href*="/place/"]');
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
  const fromList = a.classList.contains("card-hit") || a.closest(".card, .mi, .review-pick, .tr-card, .lrow, [data-list-entry]");
  if (!fromList) return;
  const m = a.href.match(/\/place\/([^/?#]+)/);
  if (m) pendingListDetailEntry = { id: decodeURIComponent(m[1]), at: Date.now() };
}, true);
// 익명 사용 지표(db/026_event_log.sql, 소유자 2026-10-31): 방문·검색·0건 검색·상세·예약/전화 클릭·찜·오늘의 캠핑장 넘김.
// 탭마다 무작위 세션 id만 쓴다(개인 식별 없음). 테스트(webdriver)·?nowrite=1에서는 보내지 않는다. 실패는 조용히 넘긴다.
const EV_SID = (() => { try { let v = sessionStorage.getItem("mc-sid"); if (!v) { v = Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-6); sessionStorage.setItem("mc-sid", v); } return v; } catch { return ""; } })();
const EV_SEEN = new Set();
async function logEvent(event, { id = null, q = null, once = "" } = {}) {
  if (NO_REMOTE_WRITE) return;
  if (once) { if (EV_SEEN.has(once)) return; EV_SEEN.add(once); }
  try {
    if (!await ensureSupabaseConfig()) return;
    await fetch(`${SB.url}/rest/v1/event_log`, { method: "POST", keepalive: true, headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ event, sid: EV_SID || null, campground_id: id ? String(id).slice(0, 40) : null, q: q ? String(q).slice(0, 60) : null, path: location.pathname.slice(0, 120), screen: `${screen.width}x${screen.height}` }) });
  } catch {}
}
logEvent("visit", { once: "visit" });
// 바깥으로 나가는 예약·전화 클릭(상세 예약 버튼·채널·하단 고정 바)
document.addEventListener("click", (e) => {
  const a = e.target.closest?.("a[href]"); if (!a) return;
  const id = location.pathname.match(/\/place\/([^/?#]+)/)?.[1];
  if (a.href.startsWith("tel:")) { logEvent("call_click", { id: id ? decodeURIComponent(id) : null }); return; }
  if (a.target === "_blank" && a.closest(".chans, .reserve, .reserve-split, [data-reserve], .d-dock, #sec-booking")) logEvent("booking_click", { id: id ? decodeURIComponent(id) : null, q: (() => { try { return new URL(a.href).hostname; } catch { return null; } })() });
}, true);
async function postViewLog(id, source = "") {
  if (NO_REMOTE_WRITE || !id || source !== "list") return;
  const key = String(id), now = Date.now();
  // 상세 화면의 재렌더(찜·공유·뒤로가기 등)마다 중복 집계하지 않고, 같은 탭에서는 30분마다 한 번 기록한다.
  if (now - (VIEW_LOG_SEEN.get(key) || 0) < 30 * 60 * 1000) return;
  VIEW_LOG_SEEN.set(key, now);
  try {
    if (!await ensureSupabaseConfig()) return;
    const headers = { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json", Prefer: "return=minimal" };
    const r = await fetch(`${SB.url}/rest/v1/view_log`, { method: "POST", headers, body: JSON.stringify({ campground_id: key, entry_source: "list", path: location.pathname, ...clientMeta() }), keepalive: true });
    if (!r.ok) throw new Error(`view_log ${r.status}`);
  } catch (error) { console.warn("조회 기록 동기화에 실패했습니다.", error); }
}
addEventListener("online", () => { flushPendingSaveLogs(); });
// 찜 토글 — 이 기기(mc-saved)에 바로 반영하고, 로그인 상태면 계정 좋아요에도 보낸다.
// 비교 후보(pick)는 찜과 독립이라 해제해도 그대로 둔다.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-save]");
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  e.stopImmediatePropagation();
  const id = String(b.dataset.save);
  const action = isSaved(id) ? "remove" : "add";
  if (action === "remove") {
    const prevSaved = [...S.saved];
    S.saved = S.saved.filter((x) => x !== id);
    toastUndo(`찜에서 뺐어요 · 찜 ${S.saved.length}곳`, () => { S.saved = prevSaved; saveCommit(id); syncAccountLike(id); });
  } else {
    S.saved.unshift(id); toast(`찜 ${S.saved.length}곳`);
    if (!document.querySelector(".lds-heart-burst")) whenMotion(m => m.heartBurst(b, { size: 96 }));
  }
  saveCommit(id);
  syncAccountLike(id);
});
// 찜 저장소(mc-saved·mc-pick) 반영 → 비교 뱃지·같은 곳 하트 전부·비교 화면 다시 그림
function saveCommit(id) {
  if (S.saved.includes(id)) logEvent("save", { id });
  store.set("mc-saved", S.saved); store.set("mc-pick", S.pick);
  syncCompareBadge();
  $$(`[data-save="${CSS.escape(id)}"]`).forEach((x) => { const on = isSaved(id); x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); x.setAttribute("aria-label", on ? "찜 해제" : "찜하기"); x.querySelector("use").setAttribute("href", `#i-${on ? "heart" : "heart-o"}`); });
  if (curHash().startsWith("#/compare")) route();
}
// 비교 뱃지: 지금 비교에 고른 곳 수(없으면 숨김). 찜 숫자는 더 이상 표시하지 않는다(찜은 마이페이지에 있다).
function syncCompareBadge() {
  $$("[data-pick-count]").forEach((x) => { x.textContent = S.pick.length; x.hidden = !S.pick.length; });
}

function presetOn(i) { const v = PRESETS[i][1]; return Object.entries(v).every(([k, x]) => (Array.isArray(x) ? x.every((y) => S.cond[k].includes(y)) : S.cond[k] === x)); }
function syncCondUi() {
  // 지도: 조건 창에서 고른 조건을 지도·목록에 바로 반영하고 검색칸 오른쪽 조건 버튼 숫자를 맞춘다(t39 #22).
  if (curHash().startsWith("#/map")) { const b = $(".msearch-cond"), n = condActive(); if (b) { b.classList.toggle("on", !!n); b.innerHTML = `${ic("list")}${n ? `<i data-mcond-n>${n}</i>` : ""}`; }
    const hit = n && MAP ? S.camps.filter((c) => c.lat && matches(c, { useArea: false }) && condEval(c) && mapBrowseEligible(c)) : [];
    if (hit.length) MAP.fit(hit.map((c) => [c.lat, c.lng]), { padding: 40, maxZoom: 13 }); else drawMap(); }
  if (!curHash().startsWith("#/list")) $$("[data-cond-pills]").forEach((x) => (x.innerHTML = condBadgeRow()));
  $$("[data-cond-label]").forEach((x) => (x.textContent = condSummary()));
  $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(presetOn(Number(b.dataset.preset)))));
  // 홈: 조건 시트 적용·프리셋·칩 제거 뒤에 개수·줄을 바로 다시 그린다.
  // renderResults()는 홈([data-grid])에서만 동작하고, 지도·목록·테마·상세에는
  // 그리드가 없어 즉시 반환한다. (2026-12-11 3차 후속: 시트 적용 시 칩만 뜨고
  // 개수·줄이 안 바뀌던 문제 — onCondApply가 syncCondUi(칩·라벨만)였다)
  if ($("[data-rows]")) renderResults();
}
document.addEventListener("click", (e) => {
  const cx = e.target.closest("[data-cond-x]");
  if (cx) {
    const k = cx.dataset.condX;
    if (k.startsWith("sido:")) S.cond.sido = S.cond.sido.filter((x) => x !== k.slice(5));
    else if (k.startsWith("kind:")) S.cond.kind = S.cond.kind.filter((x) => x !== k.slice(5));
    else if (k === "pet") S.cond.pet = false;
    else if (k === "w") S.cond.w = 0;
    else if (k === "size") S.cond.size = 0;
    else if (k === "fire") S.cond.fire = false;
    else if (k === "park") S.cond.park = false;
    else if (k === "win") S.cond.win = false;
    else if (k in COND_BOOL) S.cond[k] = false;
    else if (k === "near") S.cond.near = "";
    store.set("mc-cond", S.cond);
    if (curHash().startsWith("#/list")) { history.replaceState(null, "", toPath(listHash())); route(); }
    else syncCondUi();
    return;
  }
  if (e.target.closest("[data-open-cond]")) { if (!curHash().startsWith("#/list")) S.onCondApply = syncCondUi; condSheet(); return; }
  const pr = e.target.closest("[data-preset]");
  if (pr) {
    const v = PRESETS[Number(pr.dataset.preset)][1], on = presetOn(Number(pr.dataset.preset));
    for (const [k, x] of Object.entries(v)) {
      if (Array.isArray(x)) S.cond[k] = on ? S.cond[k].filter((y) => !x.includes(y)) : [...new Set([...S.cond[k], ...x])];
      else S.cond[k] = on ? (typeof x === "boolean" ? false : 0) : x;
    }
    syncCondUi();
    // 당일 캠크닉은 홈 레일이 숙박 캠핑장 위주라 켜면 바로 당일 목록으로 옮긴다(2026-10-20 소유자).
    if (!on && v.kind?.includes("DAY") && !curHash().startsWith("#/list")) nav(listHash());
    return;
  }
});

// ── 화면: 찾기(메인) ────
function countOf(test) { return S.camps.reduce((n, c) => n + (test(c) ? 1 : 0), 0); }
// ── 실시간 인기(소유자 2026-10-19): 최근 7일 블로그·카페·뉴스·동영상 글의 캠핑장 언급 순위. /context/trending.json(Trending mentions)
// 다음(Daum) 공식 아이콘(위키미디어 공용 Daum_icon_(2025–2026).svg)을 로컬 파일로 쓴다(소유자 2026-10-20).
const TR_GLYPH = {
  naver: ["네이버", '<path d="M15.6 12.8 8.1 2H2v20h6.4V11.2L15.9 22H22V2h-6.4z" transform="translate(3 3) scale(.75)"/>'],
  daum: ["Daum", '<path d="m 36,20.36 c 3.1152,0 5.6352,2.712 5.5152,5.8536 -0.1128,2.988 -2.6616,5.4264 -5.652,5.4264 h -3.9456 c -0.264,0 -0.48,-0.216 -0.48,-0.48 V 20.84 c 0,-0.264 0.216,-0.48 0.48,-0.48 h 4.08 M 36,14 h -9.6 c -0.7944,0 -1.44,0.6456 -1.44,1.44 v 21.12 c 0,0.7944 0.6456,1.44 1.44,1.44 H 36 C 42.6264,38 48,32.6264 48,26 48,19.3736 42.6264,14 36,14 Z" transform="translate(12 12) scale(.75) translate(-36.5 -26)"/>'],
  youtube: ["YouTube", '<path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/>'],
  tiktok: ["TikTok", '<path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6"/>'],
  instagram: ["Instagram", '<path d="M16 3a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm-4 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8"/>'],
  facebook: ["Facebook", '<path d="M14 8h3V4h-3a5 5 0 0 0-5 5v2H7v4h2v7h4v-7h3l1-4h-4V9a1 1 0 0 1 1-1"/>'],
};
const trIcon = (k, n) => { const [label, path] = TR_GLYPH[k] ?? [k, ""]; return `<span class="tr-src" title="${esc(label)} ${n}건" aria-label="${esc(label)} ${n}건"><svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true">${path}</svg><i>${fmt(n)}</i></span>`; };
// ── 오늘의 캠핑장(소유자 2026-10-30): 정보량 상위 100곳 중 날마다 5곳을 골라 편집 카드로 맨 위에 보인다.
// 같은 날에는 누구에게나 같은 5곳(날짜 씨앗), 다음 날엔 바뀐다 → ‘매일 관리되는 사이트’ 느낌. 카드는 뉴스보드 카드덱(스프링 물리)과 같은 방식.
const TODAY_N = 7;
function todayPicks() {
  // 오늘의 추천은 현재 동계 휴장으로 판정된 곳(c.win=0)을 제외한다.
  // 일반 검색·상세에서는 계절 정보로 숨기지 않지만, ‘오늘’ 추천에는 운영하지 않는 곳을 올리지 않는다.
  const pool = S.camps.filter((c) => !c.du && c.win !== 0 && showcaseEligible(c) && photosOf(c).length >= 2).sort((a, b) => rich(b) - rich(a)).slice(0, 100);
  return pool.map((c, i) => [c, i + 1]).sort((a, b) => dayHash(`today:${a[0].id}`) - dayHash(`today:${b[0].id}`)).slice(0, TODAY_N);
}
function todayReasons(c, rank) {
  const out = [];
  const rv = c.rv ?? {};
  const top = (rv.p ?? [])[0];
  if (top) out.push(`후기에서 ‘${normTopic(top[0])}’ 이야기가 ${fmt(top[1])}번 나와요`);
  const env = (c.env ?? []).slice(0, 2).join("·");
  if (env) out.push(`${env} 곁에서 머무는 캠핑장`);
  const fm = feeMain(c);
  if (fm?.text) out.push(`${fm.label} ${fm.text}`);
  if (c.pets && /가능/.test(String(c.pets)) && !/불가/.test(String(c.pets))) out.push("반려견과 함께 갈 수 있어요");
  out.push(`정보량 상위 ${rank}위 · 확인된 정보가 많아요`);
  return out.slice(0, 3);
}
function todayCard([c, rank], k, dateLabel) {
  const ph = photosOf(c).slice(0, 4);
  const nm = nameOf(c).name;
  const lead = c.line || c.pf?.s || "";
  const rv = c.rv ?? {};
  const chips = [
    rv.n ? `<span class="td-chip">${ic("file-text")}후기 <b>${fmt(rv.n)}</b></span>` : "",
    c.fire && c.fire !== "불가" ? `<span class="td-chip">${ic("flame")}불멍</span>` : "",
    (c.amenities ?? []).includes("전기") ? `<span class="td-chip">${ic("bolt")}전기</span>` : "",
  ].join("");
  return `<article class="td-card" data-i="${k}" data-id="${esc(c.id)}">
    <a class="td-link" draggable="false" href="${APP_BASE}place/${encodeURIComponent(c.id)}" aria-label="오늘의 캠핑장 ${k + 1}번 ${esc(nm)} 자세히"></a>
    <div class="td-media">
      <div class="td-main">${imageTag(ph[0], "", { eager: k === 0, sizes: "(max-width: 759px) 92vw, 620px" })}</div>
      ${ph.length > 1 ? `<div class="td-strip" aria-label="캠핑장 사진 선택">${ph.slice(1, 4).map((u, i) => `<button type="button" class="td-thumb" data-photo-index="${i + 1}" aria-label="사진 ${i + 2} 보기">${imageTag(u, "", { sizes: "160px" })}</button>`).join("")}</div>` : ""}
      <span class="td-no">${String(k + 1).padStart(2, "0")}</span>
    </div>
    <div class="td-body">
      <p class="td-kicker"><b>오늘의 캠핑장</b><span>${esc(dateLabel)}</span></p>
      <h3>${esc(nm)}</h3>
      <p class="td-region">${ic("pin")}${esc(region(c))}</p>
      ${lead ? `<p class="td-lead">“${esc(lead)}”</p>` : ""}
      <ul class="td-why">${todayReasons(c, rank).map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      <div class="td-chips">${chips}<span class="td-more">자세히 ${ic("right")}</span></div>
    </div>
  </article>`;
}
function todaySection() {
  const picks = todayPicks();
  if (picks.length < 2) return "";
  const dateLabel = ksDateStr(Date.now());
  const n = picks.length;
  return `<section class="today" aria-labelledby="today-t">
    <div class="sec-head"><div><h2 id="today-t">오늘의 <em>캠핑장</em></h2></div></div>
    <div class="td-wrap">
      <div class="td-deck" tabindex="0" aria-roledescription="카드 덱" aria-label="오늘의 캠핑장 카드. 좌우로 넘겨 보세요">
        <div class="td-stage">${picks.map((x, k) => todayCard(x, k, dateLabel)).join("")}</div>
        <div class="td-ctl"><button type="button" class="td-btn" data-d="-1" aria-label="이전 캠핑장" disabled>${ic("left")}</button><span class="td-pos"><b>01</b> / ${String(n).padStart(2, "0")}</span><span class="td-bar"><i style="width:${100 / n}%"></i></span><span class="td-hint">옆으로 넘겨 보세요</span><button type="button" class="td-btn" data-d="1" aria-label="다음 캠핑장">${ic("right")}</button></div>
      </div>
      <ol class="td-list">${picks.map(([c], k) => `<li data-k="${k}"${k ? "" : ' class="on"'}><button type="button" data-td-go="${k}"><span>${String(k + 1).padStart(2, "0")}</span><b>${esc(nameOf(c).name)}</b><i>${esc(region(c))}</i></button></li>`).join("")}</ol>
    </div>
  </section>`;
}
// 카드 덱(뉴스보드 assets/deck.js의 스프링 물리를 그대로 옮김, 외부 라이브러리 없음).
// 맨 위 카드를 왼쪽으로 던지면 다음 장, 오른쪽으로 끌면 이전 장이 되돌아온다. 세로로 움직이면 페이지 스크롤에 양보한다.
function initTodayDeck(root) {
  if (!root) return;
  const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const cards = [...root.querySelectorAll(".td-card")], N = cards.length;
  if (!N) return;
  let top = 0, drag = null, raf = 0, last = 0, W = root.clientWidth || 360;
  const st = cards.map(() => ({ x: 0, y: 0, r: 0, ry: 0, s: 1, l: 0, o: 1, vx: 0, vy: 0, vr: 0, vry: 0, vs: 0, vl: 0, vo: 0 }));
  const tilt = (k) => (k % 2 ? 1 : -1) * 1.1;
  function target(i) {
    const d = i - top;
    if (d < 0) return { x: -W * 1.35, y: 40, r: -24, ry: 0, s: .96, l: 0, o: 0 };
    if (d === 0) return { x: 0, y: 0, r: 0, ry: 0, s: 1, l: 0, o: 1 };
    const dd = Math.min(d, 4);
    return { x: dd * 2, y: dd * 11, r: tilt(i) * Math.min(d, 3), ry: 0, s: 1 - dd * .045, l: 0, o: d > 3 ? 0 : 1 - dd * .12 };
  }
  const K = { x: [170, 22], y: [200, 24], r: [260, 15], ry: [220, 18], s: [300, 26], l: [240, 22], o: [180, 26] };
  function step(dt) {
    let busy = false;
    st.forEach((p, i) => {
      const t = target(i);
      if (drag && drag.i === i && drag.mode === "top") { busy = true; return; }
      if (drag && drag.mode === "prev" && i === top - 1) { busy = true; return; }
      for (const k in K) {
        const v = `v${k}`, [kk, cc] = K[k]; const a = -kk * (p[k] - t[k]) - cc * p[v]; p[v] += a * dt; p[k] += p[v] * dt;
        if (Math.abs(p[k] - t[k]) > .01 || Math.abs(p[v]) > .01) busy = true; else { p[k] = t[k]; p[v] = 0; }
      }
    });
    if (drag) { const p = st[drag.i]; for (const k of ["r", "ry", "l", "s"]) { const v = `v${k}`, [kk, cc] = K[k]; const a = -kk * (p[k] - drag.t[k]) - cc * p[v]; p[v] += a * dt; p[k] += p[v] * dt; } }
    return busy;
  }
  cards.forEach((c) => { const l = document.createElement("i"); l.className = "td-lift"; l.setAttribute("aria-hidden", "true"); c.prepend(l); c._lf = l; });
  function paint() {
    const rm = RM();
    cards.forEach((c, i) => {
      const p = rm ? Object.assign({}, target(i), drag && drag.i === i ? { x: st[i].x } : {}) : st[i]; const d = i - top;
      const tr = `translate3d(${p.x.toFixed(1)}px,${(p.y - p.l * 8).toFixed(1)}px,0) rotate(${p.r.toFixed(2)}deg) rotateY(${(p.ry || 0).toFixed(2)}deg) scale(${(p.s + p.l * .035).toFixed(4)})`;
      if (c._t !== tr) { c._t = tr; c.style.transform = tr; }
      const op = clamp(p.o, 0, 1).toFixed(2); if (c._o !== op) { c._o = op; c.style.opacity = op; }
      const lf = clamp(p.l, 0, 1).toFixed(2); if (c._l !== lf) { c._l = lf; c._lf.style.opacity = lf; }
      const z = d < 0 || (drag && drag.mode === "prev" && i === top - 1) ? 200 + i : 100 - d, vis = p.o < .01 && d !== 0 ? "hidden" : "visible";
      if (c._z !== z) { c._z = z; c.style.zIndex = z; } if (c._v !== vis) { c._v = vis; c.style.visibility = vis; }
      const act = vis === "visible" && d >= -1 && d <= 2; if (c._a !== act) { c._a = act; c.classList.toggle("act", act); }
      if (c._d !== d) { c._d = d; c.setAttribute("aria-hidden", d === 0 ? "false" : "true"); c.querySelectorAll("a").forEach((a) => (a.tabIndex = d === 0 ? 0 : -1)); }
    });
  }
  function loop(ts) {
    const dt0 = Math.min(.05, last ? (ts - last) / 1000 : .016); last = ts; let b = false;
    const n = Math.ceil(dt0 / .004); for (let k = 0; k < n; k++) b = step(dt0 / n) || b; paint();
    raf = b || drag ? requestAnimationFrame(loop) : 0; if (!raf) last = 0;
  }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } };
  const sec = root.closest(".today");
  function onTop(t) { sec?.querySelectorAll(".td-list li").forEach((li) => li.classList.toggle("on", +li.dataset.k === t)); }
  function go(t, vx = 0, vr = 0) {
    t = clamp(t, 0, N - 1); if (t === top) { kick(); return; }
    const fwd = t > top;
    if (fwd) { const p = st[top]; p.vx += vx; p.vr += vr; } else { const p = st[t]; if (!drag) { p.x = -W * 1.2; p.r = -20; p.o = 1; } p.vx += vx; }
    top = t; onTop(top); kick();
    logEvent("today_swipe", { once: "today_swipe" });
    root.querySelector(".td-pos b").textContent = String(top + 1).padStart(2, "0");
    root.querySelector(".td-bar i").style.width = `${((top + 1) / N) * 100}%`;
    root.querySelector('[data-d="-1"]').disabled = top === 0; root.querySelector('[data-d="1"]').disabled = top === N - 1;
  }
  root._go = go;
  const stage = root.querySelector(".td-stage");
  stage.addEventListener("pointerdown", (e) => {
    if (e.button) return; const c = e.target.closest(".td-card"); if (!c || +c.dataset.i !== top) return;
    W = root.clientWidth; const b = c.getBoundingClientRect();
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, gy: (e.clientY - b.top) / b.height - .5, gx: (e.clientX - b.left) / b.width - .5, h: b.height, locked: false, dead: false, i: top, mode: "top", hist: [[e.timeStamp, e.clientX, e.clientY]], t: { r: 0, ry: 0, l: 1, s: 1 } };
    kick();
  });
  stage.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id || drag.dead) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.locked) {
      if (Math.hypot(dx, dy) < 7) return;
      if (Math.abs(dy) > Math.abs(dx) * 1.1) { drag.dead = true; release(e, true); return; }
      drag.locked = true; try { stage.setPointerCapture(e.pointerId); } catch {}
      if (dx > 0 && top > 0) { drag.mode = "prev"; drag.i = top - 1; const p = st[top - 1]; p.x = -W * 1.2; p.o = 1; p.r = -14; }
    }
    drag.hist.push([e.timeStamp, e.clientX, e.clientY]); if (drag.hist.length > 6) drag.hist.shift();
    const v = vel(); const p = st[drag.i];
    if (drag.mode === "prev") { p.x = -W * 1.15 + dx * 1.15; p.y = dy * .12; drag.t.r = -14 + clamp(dx / W, 0, 1) * 14 + v.x * 1.5; drag.t.ry = 0; drag.t.l = 1; }
    else {
      let rx = dx; if ((dx > 0 && top === 0) || (dx < 0 && top === N - 1)) rx = (dx * .28) / (1 + Math.abs(dx) / W);
      p.x = rx; p.y = dy * .18; const lever = drag.gy < 0 ? 1 : -1, arm = .45 + Math.min(.55, Math.abs(drag.gy) * 1.1);
      drag.t.r = clamp((rx / W) * 16 * lever * arm + v.x * 2.2 * lever, -28, 28); drag.t.ry = clamp((-rx / W) * 10, -10, 10); drag.t.l = 1 + Math.min(.2, (Math.abs(rx) / W) * .3);
    }
    kick(); e.preventDefault();
  }, { passive: false });
  function vel() { const h = drag.hist, a = h[0], b = h[h.length - 1], dt = Math.max(8, b[0] - a[0]); return { x: (b[1] - a[1]) / dt, y: (b[2] - a[2]) / dt }; }
  function release(e, cancel) {
    if (!drag) return; const d = drag; drag = null;
    if (!d.locked || cancel) { kick(); return; }
    root._moved = true; setTimeout(() => (root._moved = false), 60);
    const dx = e.clientX - d.x0;
    const vx = (d.hist.at(-1)[1] - d.hist[0][1]) / Math.max(8, d.hist.at(-1)[0] - d.hist[0][0]);
    const fast = Math.abs(vx) > .45, far = Math.abs(dx) > W * .32;
    if (d.mode === "prev") { if ((fast && vx > 0) || (far && dx > 0 && !(fast && vx < 0))) go(top - 1, vx * 1000); else { st[d.i].vx = vx * 1000; kick(); } }
    else if (dx < 0 && top < N - 1 && ((fast && vx < 0) || (far && !(fast && vx > 0)))) go(top + 1, vx * 1000 - 300, vx * 40);
    else { st[d.i].vx = vx * 600; kick(); }
  }
  stage.addEventListener("dragstart", (e) => e.preventDefault());
  stage.addEventListener("pointerup", (e) => { if (drag && e.pointerId === drag.id) release(e); });
  stage.addEventListener("pointercancel", (e) => { if (drag && e.pointerId === drag.id) release(e, true); });
  stage.addEventListener("click", (e) => {
    const thumb = e.target.closest("[data-photo-index]");
    if (thumb) {
      e.preventDefault(); e.stopPropagation();
      const card = thumb.closest(".td-card");
      const main = card?.querySelector(".td-main img");
      const image = thumb.querySelector("img");
      if (main && image?.src) {
        main.src = image.currentSrc || image.src;
        main.srcset = image.srcset || "";
        card.querySelectorAll(".td-thumb").forEach((b) => b.classList.toggle("is-active", b === thumb));
      }
      return;
    }
    if (root._moved) { e.preventDefault(); e.stopPropagation(); return; }
    const c = e.target.closest(".td-card"); if (!c) return;
    if (+c.dataset.i !== top) { e.preventDefault(); e.stopPropagation(); go(+c.dataset.i); }
  }, true);
  root.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(top + 1, -900, -30); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(top - 1, 700); } });
  root.querySelectorAll("[data-d]").forEach((b) => b.addEventListener("click", () => go(top + +b.dataset.d, +b.dataset.d > 0 ? -1100 : 800, +b.dataset.d > 0 ? -40 : 0)));
  sec?.querySelectorAll("[data-td-go]").forEach((b) => b.addEventListener("click", () => { const t = +b.dataset.tdGo; go(t, t > top ? -1100 : 800, t > top ? -40 : 0); }));
  const ro = new ResizeObserver(() => { W = root.clientWidth; kick(); }); ro.observe(root);
  cleanup.push(() => { ro.disconnect(); if (raf) cancelAnimationFrame(raf); });
  st.forEach((p, i) => Object.assign(p, target(i))); paint(); onTop(0);
}
function trendingShell() {
  return `<section class="trending" data-trending aria-labelledby="tr-t" aria-busy="true">
    <div class="sec-head">
      <h2 id="tr-t">실시간 <em>인기</em></h2>
      <div class="sec-side">
        <a class="link more-link" href="${APP_BASE}theme/POPULAR">더보기 ${ic("right")}</a>
      </div>
    </div>
    <div class="rail trending-rail" data-tr-rail>${Array.from({ length: 4 }, () => `<div class="tr-card tr-skel" aria-hidden="true"><span class="tr-ph"></span><b></b><i></i></div>`).join("")}</div>
  </section>`;
}
function trendingCard(x) {
  const c = S.byId.get(String(x.id));
  if (!c || !showcaseEligible(c)) return "";
  // 순위·순위 변동 배지는 썸네일에서 뺐다(소유자 2026-10-21). 순서는 그대로 순위순.
  const count = x.today ? `오늘 언급 <b>${fmt(x.today)}</b>건` : `7일 언급 <b>${fmt(x.week)}</b>건`;
  const srcs = Object.entries(x.by ?? {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => trIcon(k, n)).join("");
  const reasons = (c.rv?.p ?? []).slice(0, 3).map(([t]) => t);
  if (!reasons.length && c.tags?.length) reasons.push(...c.tags.slice(0, 3));
  if (!reasons.length) {
    if (c.fp) reasons.push("불멍·화로대 가능");
    if (c.pwr) reasons.push("전기 사용 가능");
    if (c.wp) reasons.push("물놀이·계곡 인접");
  }
  const reasonsHtml = reasons.length ? `<div class="tr-reasons">${reasons.slice(0, 3).map((r) => `<span class="tr-reason">${ic("thumb-up")}${esc(r)}</span>`).join("")}</div>` : "";
  return `<article class="tr-card" data-cid="${c.id}">
    <a class="card-hit" href="${APP_BASE}place/${encodeURIComponent(c.id)}" draggable="false" aria-label="${x.rank}위 ${esc(nameOf(c).name)} 자세히"></a>
    <span class="tr-ph">${carousel(c, { eager: x.rank <= 3, single: true })}</span>
    <div class="tr-body">
      <b>${esc(nameOf(c).name)}</b><i>${esc(region(c))}</i>
      ${reasonsHtml}
      <span class="tr-meta"><span class="tr-count">${count}</span><span class="tr-srcs">${srcs}</span></span>
    </div>
  </article>`;
}
async function mountTrending() {
  const sec = $("[data-trending]");
  if (!sec) return;
  const data = await fetch(new URL(`${MOD_ROOT}context/trending.json?v=${new Date().toISOString().slice(0, 13)}`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!sec.isConnected) return;
  const cards = (data?.top ?? []).slice(0, 20).map(trendingCard).filter(Boolean);
  const rail = $("[data-tr-rail]", sec);
  sec.removeAttribute("aria-busy");
  if (!cards.length) {
    rail.outerHTML = `<div class="tr-empty">${ic("broadcast")}<b>아직 집계된 글이 없어요</b><span>매일 밤 최근 7일 글을 모아 순위를 새로 매겨요.</span></div>`;
    return;
  }
  rail.innerHTML = cards.join("");
  initCarousels(sec);
  initDraggableRails(sec);
}
// 푸터는 index.html의 공통 틀(shell:footer)에 한 번만 있다 — 화면마다 따로 그리지 않는다(2026-10-21).
// ‘어디로’ 칸 아무 곳이나 눌러도 즉시 입력(라벨 기본 동작이 늦거나 막히는 모바일 브라우저 대비). 입력칸 자체를 누른 경우는 그대로 둔다.
document.addEventListener("pointerdown", (e) => {
  const f = e.target.closest?.(".finder-destination");
  if (!f || e.target.matches("input")) return;
  const inp = f.querySelector("input");
  if (inp) { e.preventDefault(); inp.focus(); const n = inp.value.length; try { inp.setSelectionRange(n, n); } catch {} }
});
function commonFinderForm({ formAttr = "data-search", isList = false } = {}) {
  return `<form class="finder-form${isList ? " list-finder-form" : ""}" role="search" ${formAttr}>
    <label class="finder-field finder-destination"><small>어디로</small><input type="search" name="q" value="${esc(S.q)}" placeholder="전국 또는 캠핑장명" aria-label="지역 또는 캠핑장명" autocomplete="off" enterkeyhint="search"></label>
    <button class="finder-field finder-static finder-cond" type="button" data-open-cond><small>조건</small><b data-cond-label>${esc(condSummary())}</b></button>
    <button class="finder-go" type="submit">${ic("search")}<span>찾기</span></button>
  </form>`;
}
// 감성 캠핑 테마 메타데이터(기존 10종 + 이색 12종)
const HERO_THEMES = [
  { id: "night-sky", emoji: "🌌", shortName: "은하수 밤하늘", badge: "오늘 밤 쏟아지는 별빛", moodDescription: "평창 600마지기 은하수 & 반딧불이", image: "hero-night-sky.webp", titleA: "쏟아지는 은하수 아래", titleB: "평창 밤하늘 캠핑", summary: "도심을 벗어나 쏟아지는 별빛과 춤추는 반딧불이를 마주하는 시간", effect: "night-sky" },
  { id: "autumn-maple", emoji: "🍁", shortName: "가을 단풍", badge: "오색빛깔 가을 낭만", moodDescription: "오색빛깔 가을 단풍 & 은행잎", image: "hero-autumn-maple.webp", titleA: "붉게 물든 가을 숲길", titleB: "오색 단풍 캠핑", summary: "살랑이는 가을 바람과 사각거리는 단풍잎 사이로 떠나는 힐링 여정", effect: "autumn-maple" },
  { id: "rainy-camp", emoji: "🌧️", shortName: "감성 우중", badge: "토닥토닥 빗소리", moodDescription: "운치 있는 숲속 낭만 우중 캠핑", image: "hero-rainy-camp.webp", titleA: "타프 위 토닥이는 비", titleB: "아늑한 우중 캠핑", summary: "촉촉한 숲의 향기와 따스한 랜턴 불빛이 머무는 가장 아늑한 순간", effect: "rainy-camp" },
  { id: "snowy-winter", emoji: "❄️", shortName: "설경 윈터", badge: "순백의 겨울 동화", moodDescription: "인제 자작나무숲 설경 캠핑", image: "hero-snowy-winter.webp", titleA: "새하얀 설원의 고요", titleB: "고요한 설경 캠핑", summary: "소복이 쌓이는 눈꽃과 모닥불의 따스함이 빚어내는 겨울 동화", effect: "snowy-winter" },
  { id: "lush-forest", emoji: "🌲", shortName: "편백 숲", badge: "피톤치드 힐링", moodDescription: "치유의 편백나무 숲 & 아침 햇살", image: "hero-lush-forest.webp", titleA: "피톤치드 가득한 숲길", titleB: "편백숲 힐링 캠핑", summary: "나무 사이로 쏟아지는 눈부신 햇살과 싱그러운 숲의 숨결", effect: "lush-forest" },
  { id: "riverside", emoji: "🚣", shortName: "호숫가 카약", badge: "물안개 피는 호수", moodDescription: "충주호 잔잔한 물결 & 카약 캠핑", image: "hero-riverside.webp", titleA: "물안개 피는 아침 강가", titleB: "호숫가 카약 캠핑", summary: "유리알처럼 투명한 수면과 황금빛 일출이 선사하는 평온함", effect: "riverside" },
  { id: "warm-bonfire", emoji: "🔥", shortName: "불멍 캠핑", badge: "타닥타닥 힐링 불멍", moodDescription: "따스한 모닥불과 솟구치는 불티", image: "hero-warm-bonfire.webp", titleA: "타닥타닥 모닥불 소리", titleB: "따스한 불멍 캠핑", summary: "밤하늘로 솟아오르는 따스한 불티와 감성 알전구 불빛", effect: "warm-bonfire" },
  { id: "sunset-coast", emoji: "🌅", shortName: "서해안 노을", badge: "붉은 석양의 감동", moodDescription: "서해안 태안 바다 일몰 & 노을 해변", image: "hero-sunset-coast.webp", titleA: "노을이 내려앉은 바다", titleB: "서해 노을 캠핑", summary: "황금빛으로 물드는 바다 수평선과 잔잔히 반짝이는 파도 소리", effect: "sunset-coast" },
  { id: "cherry-blossom", emoji: "🌸", shortName: "봄날 벚꽃", badge: "설레는 꽃비 샤워", moodDescription: "만개한 벚꽃나무 아래 봄 캠핑", image: "hero-cherry-blossom.webp", titleA: "흩날리는 분홍 꽃비", titleB: "봄날 벚꽃 캠핑", summary: "흩날리는 꽃잎 샤워와 따스한 봄 햇살 속 캠크닉", effect: "cherry-blossom" },
  { id: "green-meadow", emoji: "🌿", shortName: "초원 글램핑", badge: "탁 트인 푸른 초원", moodDescription: "대관령 푸른 언덕 & 민들레 홀씨", image: "hero-green-meadow.webp", titleA: "끝없는 초록빛 언덕", titleB: "대관령 초원 캠핑", summary: "탁 트인 푸른 하늘과 보드라운 잔디밭 위에서 누리는 자유", effect: "green-meadow" },
  { id: "uq-hotspring", emoji: "♨️", shortName: "노천탕", badge: "별빛 아래 노천탕", moodDescription: "산자락 노천탕 & 피어오르는 김", image: "hero-hotspring.webp", titleA: "별 아래 따끈한 노천탕", titleB: "노천탕 캠핑", summary: "산바람에 김이 피어오르는 노천탕에 몸을 담그는 하룻밤", effect: "steam" },
  { id: "uq-spa", emoji: "🛁", shortName: "스파", badge: "보글보글 프라이빗 스파", moodDescription: "자쿠지 & 히노끼 스파 글램핑", image: "hero-spa.webp", titleA: "캔들 불빛 아래 보글보글", titleB: "프라이빗 스파 캠핑", summary: "하루의 피로를 녹이는 따스한 물거품과 은은한 촛불", effect: "bubbles" },
  { id: "uq-warmpool", emoji: "🌡️", shortName: "사계절온수풀", badge: "겨울에도 따뜻한 물놀이", moodDescription: "사계절 온수풀 & 설경 물안개", image: "hero-warmpool.webp", titleA: "눈 내리는 날에도 첨벙", titleB: "사계절 온수풀 캠핑", summary: "하얀 설경 속 김이 오르는 따뜻한 풀에서 즐기는 물놀이", effect: "warm-pool-snow" },
  { id: "uq-pool", emoji: "🏊", shortName: "수영장", badge: "햇살 가득 수영장", moodDescription: "파란 수영장 & 여름 물놀이", image: "hero-pool.webp", titleA: "반짝이는 물빛 속으로", titleB: "수영장 캠핑", summary: "텐트 바로 앞 파란 수영장에서 하루 종일 첨벙첨벙", effect: "rainbow" },
  { id: "uq-horse", emoji: "🐎", shortName: "승마", badge: "초원 위 승마 체험", moodDescription: "노을 지는 목장 & 승마 체험", image: "hero-horse.webp", titleA: "노을 진 초원을 달려", titleB: "승마 체험 캠핑", summary: "말과 교감하며 초원을 거니는 특별한 캠핑의 추억", effect: "wind-grass" },
  { id: "uq-animal", emoji: "🦙", shortName: "동물체험", badge: "보들보들 동물 친구", moodDescription: "알파카·양·염소 먹이주기", image: "hero-animal.webp", titleA: "보들보들 동물 친구와", titleB: "동물 체험 캠핑", summary: "아이와 함께 먹이 주고 쓰다듬는 따뜻한 교감의 시간", effect: "flower-pop" },
  { id: "uq-kidscafe", emoji: "🧸", shortName: "키즈카페", badge: "아이가 먼저 웃는 곳", moodDescription: "볼풀·미끄럼틀 키즈카페", image: "hero-kidscafe.webp", titleA: "아이들의 웃음이 가득", titleB: "키즈카페 캠핑", summary: "캠핑장 안 키즈카페에서 아이는 신나고 부모는 여유롭게", effect: "confetti" },
  { id: "uq-indoorplay", emoji: "🎲", shortName: "실내놀이", badge: "비 와도 걱정 없는", moodDescription: "트램펄린·보드게임 실내놀이", image: "hero-indoorplay.webp", titleA: "비가 와도 신나는 하루", titleB: "실내놀이 캠핑", summary: "날씨와 상관없이 뛰놀 수 있는 넓은 실내 놀이 공간", effect: "balloon-float" },
  { id: "uq-treehouse", emoji: "🌳", shortName: "트리하우스", badge: "숲속 나무 위 하룻밤", moodDescription: "소나무 숲 트리하우스", image: "hero-treehouse.webp", titleA: "나무 위 작은 오두막", titleB: "트리하우스 캠핑", summary: "출렁다리를 건너 숲 높이에서 맞이하는 아침 햇살", effect: "treehouse-sun" },
  { id: "uq-stay", emoji: "🫧", shortName: "이색숙소", badge: "별을 품은 버블돔", moodDescription: "버블 텐트 & 돔 하우스", image: "hero-uniquestay.webp", titleA: "투명 돔 안에서 별 보기", titleB: "이색 숙소 캠핑", summary: "누워서 은하수를 올려다보는 버블돔과 이색 숙소", effect: "starry-dome" },
  { id: "uq-leisure", emoji: "🪂", shortName: "레포츠", badge: "짜릿한 하루 레포츠", moodDescription: "짚라인 & 카약 레포츠", image: "hero-leisure.webp", titleA: "강 위를 가르는 짜릿함", titleB: "레포츠 캠핑", summary: "짚라인과 카약으로 채우는 액티브한 캠핑 하루", effect: "zipline" },
  { id: "uq-farm", emoji: "🍓", shortName: "체험", badge: "손으로 만드는 추억", moodDescription: "딸기 따기·감자 캐기·도예 체험", image: "hero-farm.webp", titleA: "직접 따고 만드는 하루", titleB: "농촌 체험 캠핑", summary: "수확하고 빚어 보는 손끝 체험으로 남기는 캠핑 추억", effect: "golden-shine" }
];

function getInitialHeroIndex() {
  const p = new URLSearchParams(location.search);
  const heroParam = p.get("hero");
  if (heroParam) {
    const idx = HERO_THEMES.findIndex((t) => t.id === heroParam || t.shortName === heroParam);
    if (idx !== -1) return idx;
  }
  if (!HERO_THEMES.length) return 0;
  try {
    const seed = new Uint32Array(1);
    crypto.getRandomValues(seed);
    return seed[0] % HERO_THEMES.length;
  } catch {
    return Math.floor(Math.random() * HERO_THEMES.length);
  }
}

class HeroCanvasController {
  constructor(canvas, container) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext("2d");
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.running = false;
    this.rafId = null;

    this.mouse = {
      x: -1000,
      y: -1000,
      vx: 0,
      vy: 0,
      lastX: -1000,
      lastY: -1000,
      isDown: false,
      active: false
    };

    this.particles = [];
    this.steamParticles = [];
    this.ripples = [];
    this.shootingStars = [];
    this.bubblePops = [];
    this.flowerBursts = [];
    this.balloons = [];
    this.balloonSparkles = [];
    this.bokehParticles = [];
    this.currentThemeId = "night-sky";
    this.time = 0;

    this.steamPuffImg = new Image();
    this.steamPuffImg.src = `${APP_BASE}images/hero/steam-puff.webp`;
    this.steamPuffLoaded = false;
    this.steamPuffImg.onload = () => { this.steamPuffLoaded = true; };

    this.sunRayImg = new Image();
    this.sunRayImg.src = `${APP_BASE}images/hero/sun-ray.png`;
    this.sunRayLoaded = false;
    this.sunRayImg.onload = () => { this.sunRayLoaded = true; };

    this.rainbowImg = new Image();
    this.rainbowImg.src = `${APP_BASE}images/hero/rainbow-beam.webp`;
    this.rainbowLoaded = false;
    this.rainbowImg.onload = () => { this.rainbowLoaded = true; };

    this.bonfireGlowImg = new Image();
    this.bonfireGlowImg.src = `${APP_BASE}images/hero/bonfire-glow.webp`;
    this.bonfireGlowLoaded = false;
    this.bonfireGlowImg.onload = () => { this.bonfireGlowLoaded = true; };

    this.balloonImgs = [1, 2, 3].map((n) => { const img = new Image(); img.src = `${APP_BASE}images/hero/balloon-${n}.webp`; return img; });

    this.ziplineRiders = [1, 2, 3].map((n) => { const img = new Image(); img.src = `${APP_BASE}images/hero/zipline-rider-${n}.webp`; return img; });

    this.farmSunburstImg = new Image();
    this.farmSunburstImg.src = `${APP_BASE}images/hero/farm-sunburst.webp`;
    this.farmSunburstLoaded = false;
    this.farmSunburstImg.onload = () => { this.farmSunburstLoaded = true; };

    this.lensFlareImg = new Image();
    this.lensFlareImg.src = `${APP_BASE}images/hero/leisure-flare.webp`;
    this.lensFlareLoaded = false;
    this.lensFlareImg.onload = () => { this.lensFlareLoaded = true; };

    this.horseFlareImg = new Image();
    this.horseFlareImg.src = `${APP_BASE}images/hero/horse-flare.webp`;
    this.horseFlareLoaded = false;
    this.horseFlareImg.onload = () => { this.horseFlareLoaded = true; };

    this.onResize = this.resize.bind(this);
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerDown = this.handlePointerDown.bind(this);
    this.onPointerUp = this.handlePointerUp.bind(this);
    this.onPointerLeave = this.handlePointerLeave.bind(this);
    this.onVisibilityChange = this.handleVisibilityChange.bind(this);

    this.initEvents();
    this.resize();
  }

  initEvents() {
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibilityChange);
    this.container.addEventListener("pointermove", this.onPointerMove, { passive: true });
    this.container.addEventListener("pointerdown", this.onPointerDown, { passive: true });
    window.addEventListener("pointerup", this.onPointerUp, { passive: true });
    this.container.addEventListener("pointerleave", this.onPointerLeave, { passive: true });
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(rect.width * this.dpr);
    this.canvas.height = Math.floor(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  handlePointerMove(e) {
    const rect = this.container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (this.mouse.lastX > -500) {
      this.mouse.vx = (x - this.mouse.lastX) * 0.5;
      this.mouse.vy = (y - this.mouse.lastY) * 0.5;
    }
    this.mouse.lastX = this.mouse.x;
    this.mouse.lastY = this.mouse.y;
    this.mouse.x = x;
    this.mouse.y = y;
    this.mouse.active = true;

    if (this.currentThemeId === "riverside" && Math.random() < 0.10) {
      this.spawnRipple(x, y, { maxR: 140 + Math.random() * 90, alpha: 0.72, fade: 0.0035, speed: 0.58 });
    } else if (this.currentThemeId === "rainy-camp" && Math.random() < 0.3) {
      this.spawnRipple(x, y, { maxR: 70 + Math.random() * 45, alpha: 0.72, fade: 0.005, speed: 0.48, yScale: 0.34 });
    } else if (this.currentThemeId === "uq-pool" || this.currentThemeId === "rainbow") {
      const spd = Math.hypot(this.mouse.vx || 0, this.mouse.vy || 0);
      if (spd > 0.45 || Math.random() < 0.28) {
        if (Math.random() < 0.40) {
          this.spawnRipple(x, y, { maxR: 55 + spd * 12 + Math.random() * 35, alpha: 0.76, fade: 0.006, speed: 0.55 + spd * 0.1, yScale: 0.36 });
        }
        const count = spd > 1.2 ? Math.min(6, Math.floor(spd * 1.4) + 1) : 2;
        this.spawnWaterSplash(x, y, { count, speedMul: 0.85 + Math.min(0.6, spd * 0.15) });
      }
    }
  }

  handlePointerDown(e) {
    this.mouse.isDown = true;
    const rect = this.container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    this.mouse.x = x;
    this.mouse.y = y;

    if (this.currentThemeId === "night-sky") {
      this.shootingStars.push({ x: Math.max(50, x + 120), y: Math.max(20, y - 80), len: 150 + Math.random() * 70, speed: 7 + Math.random() * 3.5, angle: Math.PI / 4.5, alpha: 1, active: true });
    } else if (this.currentThemeId === "autumn-maple") {
      for (const p of this.particles) {
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = Math.hypot(dx, dy);
        if (dist < 180 && dist > 0) {
          p.vx += (dx / dist) * 2.5;
          p.vy -= Math.random() * 1.5 + 0.8;
        }
      }
    } else if (this.currentThemeId === "warm-bonfire") {
      for (let i = 0; i < 16; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 20, vx: (Math.random() - 0.5) * 1.5, vy: -Math.random() * 2.8 - 1.4, size: Math.random() * 2.8 + 1.2, life: 1, decay: Math.random() * 0.005 + 0.003, color: Math.random() < 0.4 ? "#fff9c4" : Math.random() < 0.75 ? "#ffb74d" : "#ff5722", drift: Math.random() * Math.PI * 2 });
    } else if (this.currentThemeId === "rainy-camp" || this.currentThemeId === "riverside") {
      for (let i = 0; i < 3; i++) {
        this.spawnRipple(x, y, { startR: i * 10, maxR: 150 + i * 24, alpha: 0.7 - i * 0.08, fade: 0.0035, speed: 0.58 });
      }
    } else if (this.currentThemeId === "uq-pool" || this.currentThemeId === "rainbow") {
      for (let i = 0; i < 3; i++) {
        this.spawnRipple(x, y, { startR: i * 12, maxR: 110 + i * 30, alpha: 0.85 - i * 0.12, fade: 0.0045, speed: 0.65, yScale: 0.36 });
      }
      this.spawnWaterSplash(x, y, { count: (this.width || 800) < 640 ? 10 : 14, speedMul: 1.35, isBurst: true });
    } else if (this.currentThemeId === "bubbles" || this.currentThemeId === "uq-spa") {
      this.popBubblesNear(x, y, 48);
    } else if (this.currentThemeId === "flower-pop") {
      this.popFlowersNear(x, y, 40);
    } else if (this.currentThemeId === "balloon-float") {
      this.pushBalloonsNear(x, y, 60);
    }
  }

  handlePointerUp() {
    this.mouse.isDown = false;
  }

  handlePointerLeave() {
    this.mouse.active = false;
    this.mouse.x = -1000;
    this.mouse.y = -1000;
    this.mouse.lastX = -1000;
    this.mouse.lastY = -1000;
  }

  handleVisibilityChange() {
    if (document.hidden) {
      this.stop();
    } else {
      this.start();
    }
  }

  setTheme(themeId) {
    this.currentThemeId = themeId;
    this.particles = [];
    this.steamParticles = [];
    this.ripples = [];
    this.shootingStars = [];
    this.seagulls = [];
    this.duskParticles = [];
    this.splashes = [];
    this.pollen = [];
    this.bubblePops = [];
    this.flowerBursts = [];
    this.balloons = [];
    this.balloonSparkles = [];
    this.bokehParticles = [];
    this.mistParticles = [];
    this.grassBlades = [];
    this.zipline = null;
    this.initParticlesForTheme(themeId);
  }

  spawnRipple(x, y, { maxR = 150, alpha = 0.7, startR = 2, yScale = 0.28, fade = 0.004, speed = 0.55 } = {}) {
    this.ripples.push({ x, y, r: startR, maxR, alpha, yScale, fade, speed, age: 0 });
  }

  spawnWaterSplash(x, y, { count = 3, speedMul = 1.0, isBurst = false } = {}) {
    const isMob = (this.width || 800) < 640;
    const rMin = isMob ? 1.5 : 2.0;
    const rMax = isMob ? 3.0 : 4.2;
    for (let s = 0; s < count; s++) {
      const ang = -Math.PI * (0.20 + Math.random() * 0.60);
      const spd = (Math.random() * 2.8 + 2.0) * speedMul;
      this.splashes.push({
        x: x + (Math.random() - 0.5) * (isMob ? 10 : 16),
        y: y + (Math.random() - 0.5) * (isMob ? 6 : 8),
        vx: Math.cos(ang) * spd + (this.mouse.vx || 0) * 0.16,
        vy: Math.sin(ang) * spd,
        r: Math.random() * (rMax - rMin) + rMin,
        alpha: Math.random() * 0.25 + 0.75,
        decay: isBurst ? (Math.random() * 0.016 + 0.014) : (Math.random() * 0.022 + 0.018)
      });
    }
  }

  initParticlesForTheme(themeId) {
    const w = this.width || 800;
    const h = this.height || 500;
    const isMob = w < 640;

    switch (themeId) {
      case "night-sky":
        for (let i = 0; i < (isMob ? 30 : 48); i++) {
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.18, vy: (Math.random() - 0.5) * 0.18, size: Math.random() * 2.6 + 1.4, pulse: Math.random() * Math.PI * 2, pulseSpeed: Math.random() * 0.018 + 0.009, glow: Math.random() * 16 + 10 });
        }
        break;

      case "starry-dome":
        const starCount = isMob ? 75 : 130;
        for (let i = 0; i < starCount; i++) {
          this.particles.push({
            x: Math.random() * w,
            y: Math.random() * (h * 0.38) + (isMob ? 6 : 10),
            baseR: Math.random() * 1.1 + 0.6,
            maxSpike: Math.random() * 2.8 + 1.8,
            spd: Math.random() * 0.016 + 0.008,
            phase: Math.random() * Math.PI * 2,
            alpha: Math.random() * 0.35 + 0.65
          });
        }
        break;

      case "autumn-maple":
        const mapleCount = isMob ? 18 : 30;
        for (let i = 0; i < mapleCount; i++) {
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.32, vy: Math.random() * 0.46 + 0.30, size: (Math.random() * 12 + 13) * (isMob ? 0.8 : 1.0), angle: Math.random() * Math.PI * 2, vAngle: (Math.random() - 0.5) * 0.016, flip: Math.random() * Math.PI * 2, vFlip: Math.random() * 0.018 + 0.009, roll: Math.random() * Math.PI * 2, vRoll: Math.random() * 0.02 + 0.01, isGinkgo: Math.random() < 0.38, colorIdx: Math.floor(Math.random() * 4) });
        }
        break;

      case "rainy-camp":
        for (let i = 0; i < (isMob ? 45 : 75); i++) {
          this.particles.push({ x: Math.random() * (w + 140), y: Math.random() * h, speed: Math.random() * 9 + 16, len: Math.random() * 16 + 14, alpha: Math.random() * 0.4 + 0.45 });
        }
        break;

      case "snowy-winter":
        for (let i = 0; i < (isMob ? 40 : 68); i++) {
          const flakeType = Math.random() < 0.2 ? "crystal" : Math.random() < 0.55 ? "fluffy" : "dust";
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, flakeType, r: flakeType === "crystal" ? Math.random() * 4 + 7 : flakeType === "fluffy" ? Math.random() * 2.2 + 3.0 : Math.random() * 1.8 + 1.2, vy: Math.random() * 0.42 + 0.24, vx: (Math.random() - 0.5) * 0.16, sway: Math.random() * Math.PI * 2, swaySpeed: Math.random() * 0.016 + 0.008, alpha: Math.random() * 0.35 + 0.60 });
        }
        break;

      case "lush-forest":
        for (let i = 0; i < (isMob ? 38 : 65); i++) {
          this.particles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 2.4 + 1.2,
            vy: -Math.random() * 0.20 - 0.07,
            vx: (Math.random() - 0.5) * 0.16,
            alpha: Math.random() * 0.45 + 0.30,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.026 + 0.014,
            color: Math.random() < 0.45 ? "rgba(255, 225, 110," : Math.random() < 0.75 ? "rgba(255, 240, 160," : "rgba(140, 255, 180,"
          });
        }
        break;

      case "riverside":
        for (let i = 0; i < (isMob ? 18 : 30); i++) {
          this.particles.push({
            x: Math.random() * w,
            y: h * 0.44 + Math.random() * (h * 0.54),
            size: Math.random() * 1.4 + 0.7,
            flareLen: Math.random() * 10 + 5,
            alpha: Math.random() * 0.7 + 0.25,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.045 + 0.02
          });
        }
        const mistCount = isMob ? 45 : 80;
        for (let i = 0; i < mistCount; i++) {
          const layer = i % 3;
          const psize = isMob
            ? Math.max(140, w * (0.32 + Math.random() * 0.22))
            : Math.max(220, Math.min(w, h) * (0.36 + Math.random() * 0.26));
          const driftDir = Math.random() < 0.65 ? -1 : 1;
          const driftMag = Math.random() * 0.18 + 0.06;
          this.mistParticles.push({
            baseX: (w / mistCount) * (i + 0.5) + (Math.random() - 0.5) * (w * 0.25),
            baseY: h * (0.38 + Math.random() * 0.24),
            w: psize,
            h: psize,
            rot: (Math.random() - 0.5) * 0.06,
            rotSpeed: (Math.random() - 0.5) * 0.00006,
            swayAmp: Math.random() * 22 + 10,
            swaySpeed: Math.random() * 0.004 + 0.0018,
            swayPhase: Math.random() * Math.PI * 2,
            driftVx: driftDir * driftMag,
            maxAlpha: (layer === 0 ? (Math.random() * 0.08 + 0.26) : layer === 1 ? (Math.random() * 0.10 + 0.34) : (Math.random() * 0.08 + 0.22)) * (isMob ? 0.90 : 1.0),
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.007 + 0.003
          });
        }
        break;

      case "warm-bonfire":
        for (let i = 0; i < (isMob ? 65 : 95); i++) {
          this.particles.push(this.createEmbersParticle(w, h, true));
        }
        break;

      case "sunset-coast":
        for (let i = 0; i < (isMob ? 45 : 75); i++) {
          const depth = Math.random();
          this.particles.push({ x: Math.random() * w, y: h * 0.42 + depth * (h * 0.48), vx: -0.15 - Math.random() * 0.26, len: (Math.random() * 32 + 18) * (0.65 + depth * 0.85), thick: (Math.random() * 2.0 + 1.4) * (0.7 + depth * 0.8), alpha: Math.random() * 0.7 + 0.3, pulse: Math.random() * Math.PI * 2, pulseSpeed: Math.random() * 0.035 + 0.018, depth });
        }
        for (let i = 0; i < (isMob ? 20 : 36); i++) {
          this.duskParticles.push({ x: Math.random() * w, y: Math.random() * (h * 0.65), vx: (Math.random() - 0.5) * 0.18 + 0.05, vy: -Math.random() * 0.20 - 0.07, r: Math.random() * 2.6 + 1.0, pulse: Math.random() * Math.PI * 2, alpha: Math.random() * 0.45 + 0.25 });
        }
        this.seagulls = [[0.32, 0.17, 0.85, -0.012, 34, 0, 0.054, 0, 1.0], [0.48, 0.12, 0.90, 0.010, 27, 1.3, 0.060, 1.2, 0.88], [0.18, 0.22, 0.76, 0.014, 23, 2.7, 0.050, 2.4, 0.80], [0.65, 0.19, 0.70, -0.008, 16, 4.1, 0.068, 3.6, 0.60], [0.06, 0.09, 0.78, 0.006, 20, 5.3, 0.058, 4.9, 0.72], [0.55, 0.25, 0.82, 0.012, 22, 3.5, 0.052, 1.8, 0.75]].map(([rx, ry, vx, vy, wingSpan, wingPhase, wingSpeed, bobPhase, depth]) => ({ x: w * rx, y: h * ry, vx, vy, wingSpan, wingPhase, wingSpeed, bobPhase, depth }));
        break;

      case "cherry-blossom":
        for (let i = 0; i < (isMob ? 24 : 38); i++) {
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, vx: -Math.random() * 0.30 - 0.12, vy: Math.random() * 0.38 + 0.26, size: Math.random() * 8 + 8, rot: Math.random() * Math.PI * 2, vRot: (Math.random() - 0.5) * 0.018, flip: Math.random() * Math.PI * 2, vFlip: Math.random() * 0.02 + 0.01, roll: Math.random() * Math.PI * 2, vRoll: Math.random() * 0.022 + 0.011, seed: Math.random() * 10, colorBase: Math.random() < 0.5 ? "255, 165, 195" : "255, 190, 215" });
        }
        for (let i = 0; i < (isMob ? 8 : 14); i++) {
          this.pollen.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.6 + 0.8, vx: -Math.random() * 0.18 - 0.06, vy: Math.random() * 0.12 + 0.04, alpha: Math.random() * 0.45 + 0.3, pulse: Math.random() * Math.PI * 2 });
        }
        break;

      case "steam":
        for (let i = 0; i < (isMob ? 115 : 220); i++) this.particles.push(this.makeSteam(w, h, true));
        for (let i = 0; i < (isMob ? 24 : 42); i++) {
          this.duskParticles.push({ x: Math.random() * w, y: Math.random() * (h * 0.52), r: Math.random() * 1.8 + 0.8, pulse: Math.random() * Math.PI * 2, pulseSpeed: Math.random() * 0.032 + 0.014, alpha: Math.random() * 0.6 + 0.35, isCross: Math.random() < 0.25 });
        }
        break;

      case "warm-pool-snow":
        for (let i = 0; i < (isMob ? 32 : 54); i++) {
          const flakeType = Math.random() < 0.2 ? "crystal" : Math.random() < 0.55 ? "fluffy" : "dust";
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, flakeType, r: flakeType === "crystal" ? Math.random() * 4 + 7 : flakeType === "fluffy" ? Math.random() * 2.2 + 3.0 : Math.random() * 1.8 + 1.2, vy: Math.random() * 0.42 + 0.24, vx: (Math.random() - 0.5) * 0.16, sway: Math.random() * Math.PI * 2, swaySpeed: Math.random() * 0.016 + 0.008, alpha: Math.random() * 0.35 + 0.60 });
        }
        for (let i = 0; i < (isMob ? 85 : 160); i++) this.steamParticles.push(this.makeSteam(w, h, true));
        for (let i = 0; i < (isMob ? 20 : 32); i++) this.duskParticles.push({ x: Math.random() * w, y: Math.random() * (h * 0.52), r: Math.random() * 1.8 + 0.8, pulse: Math.random() * Math.PI * 2, pulseSpeed: Math.random() * 0.032 + 0.014, alpha: Math.random() * 0.6 + 0.35, isCross: Math.random() < 0.25 });
        break;

      case "bubbles":
        for (let i = 0; i < (isMob ? 22 : 36); i++) this.particles.push(this.makeBubble(w, h, true));
        for (let i = 0; i < (isMob ? 85 : 160); i++) this.steamParticles.push(this.makeSteam(w, h, true));
        break;

      case "rainbow":
        for (let i = 0; i < 32; i++) {
          this.particles.push({
            x: Math.random() * w,
            y: h * (0.42 + Math.random() * 0.52),
            r: Math.random() * 2.4 + 1.2,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.045 + 0.02,
            alpha: Math.random() * 0.75 + 0.35,
            isPrism: i % 3 === 0
          });
        }
        break;

      case "wind-grass":
        const grassColors = ["rgba(95, 195, 75,", "rgba(135, 215, 90,", "rgba(165, 230, 110,", "rgba(80, 175, 65,", "rgba(185, 225, 95,"];
        for (let i = 0; i < (isMob ? 38 : 68); i++) {
          this.grassBlades.push({
            x: Math.random() * (w + 80),
            y: Math.random() * h,
            vx: -Math.random() * 0.95 - 0.45,
            vy: Math.random() * 0.35 - 0.1,
            len: (Math.random() * 24 + 18) * (isMob ? 0.75 : 1.0),
            thick: (Math.random() * 3.2 + 2.4) * (isMob ? 0.8 : 1.0),
            curve: (Math.random() - 0.5) * 22,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.045,
            flip: Math.random() * Math.PI * 2,
            vFlip: Math.random() * 0.035 + 0.018,
            sway: Math.random() * Math.PI * 2,
            alpha: Math.random() * 0.4 + 0.55,
            color: grassColors[Math.floor(Math.random() * grassColors.length)]
          });
        }
        for (let i = 0; i < (isMob ? 16 : 28); i++) {
          this.particles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 2.2 + 1.0,
            vy: -Math.random() * 0.16 - 0.05,
            vx: -Math.random() * 0.22 - 0.08,
            alpha: Math.random() * 0.45 + 0.3,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.03 + 0.015,
            color: "rgba(255, 225, 120,"
          });
        }
        break;

      case "zipline":
        this.zipline = {
          t: 0,
          speed: isMob ? 0.0042 : 0.0034,
          state: "gliding",
          pauseTimer: 0,
          trail: [],
          riderIdx: Math.floor(Math.random() * 3)
        };
        break;

      case "golden-shine":
        const bokehCount = isMob ? 16 : 28;
        for (let i = 0; i < bokehCount; i++) {
          this.bokehParticles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 26 + 15,
            vx: 0,
            vy: 0,
            maxAlpha: Math.random() * 0.35 + 0.45,
            phase: Math.random() * Math.PI * 2,
            phaseSpeed: Math.random() * 0.016 + 0.008,
            shape: i % 2 === 0 ? "circle" : "hexagon",
            rot: Math.random() * Math.PI,
            vRot: (Math.random() - 0.5) * 0.004,
            colorIdx: i % 4
          });
        }
        break;

      case "confetti":
        for (let i = 0; i < (isMob ? 26 : 46); i++) this.particles.push(this.makeConfetti(w, h, true));
        break;

      case "green-meadow":
        for (let i = 0; i < (isMob ? 26 : 45); i++) {
          this.particles.push({ x: Math.random() * w, y: Math.random() * h, vx: -Math.random() * 0.28 - 0.14, vy: (Math.random() - 0.5) * 0.12, size: (Math.random() * 7 + 14) * (isMob ? 0.75 : 1.0), sway: Math.random() * Math.PI * 2, swaySpeed: Math.random() * 0.014 + 0.009, alpha: Math.random() * 0.35 + 0.65, tilt: 0, tiltTarget: 0, roll: Math.random() * Math.PI * 2, vRoll: (Math.random() - 0.5) * 0.02 });
        }
        for (let i = 0; i < (isMob ? 18 : 32); i++) {
          this.pollen.push({ x: Math.random() * w, y: Math.random() * h, r: Math.random() * 2.0 + 1.0, vx: -Math.random() * 0.22 - 0.08, vy: -Math.random() * 0.12 - 0.02, alpha: Math.random() * 0.5 + 0.35, pulse: Math.random() * Math.PI * 2, pulseSpeed: Math.random() * 0.03 + 0.015 });
        }
        break;

      case "flower-pop":
        const flowerCols = [
          { type: "pink", fill: "rgba(255, 145, 190, 0.95)", stroke: "#ff69b4", petalRgb: "255, 145, 190" },
          { type: "yellow", fill: "rgba(254, 215, 60, 0.95)", stroke: "#eab308", petalRgb: "254, 215, 60" },
          { type: "white", fill: "rgba(255, 255, 255, 0.95)", stroke: "#cbd5e1", petalRgb: "255, 255, 255" },
          { type: "purple", fill: "rgba(216, 180, 254, 0.95)", stroke: "#a855f7", petalRgb: "216, 180, 254" }
        ];
        const flCount = isMob ? 18 : 28;
        for (let i = 0; i < flCount; i++) {
          const col = flowerCols[i % flowerCols.length];
          this.particles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: (Math.random() * 5.0 + 8.5) * (isMob ? 0.88 : 1.0),
            vx: (Math.random() - 0.5) * 0.16,
            vy: -Math.random() * 0.20 - 0.10,
            sway: Math.random() * Math.PI * 2,
            swaySpeed: Math.random() * 0.018 + 0.008,
            rot: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.018,
            tilt: Math.random() * Math.PI * 2,
            vTilt: Math.random() * 0.02 + 0.01,
            col,
            petals: 5
          });
        }
        break;

      case "balloon-float":
        const balCount = isMob ? 10 : 16;
        const hues = [0, 40, 95, 155, 210, 280];
        for (let i = 0; i < balCount; i++) {
          const imgIdx = i % 3;
          const hue = hues[i % hues.length];
          const scale = (Math.random() * 0.46 + 0.38) * (isMob ? 0.78 : 0.95);
          const bx = Math.random() * (w * 0.9) + w * 0.05;
          const by = Math.random() * (h + 120) + h * 0.1;
          const stringNodes = [];
          for (let s = 0; s < 6; s++) stringNodes.push({ x: bx, y: by + s * 14 * scale });
          this.balloons.push({
            x: bx,
            y: by,
            vx: 0,
            vy: -Math.random() * 0.18 - 0.14,
            scale,
            imgIdx,
            hue,
            sway: Math.random() * Math.PI * 2,
            swaySpeed: Math.random() * 0.014 + 0.008,
            squash: 1.0,
            stretch: 1.0,
            squashVel: 0,
            rot: 0,
            vRot: 0,
            stringNodes
          });
        }
        break;

      case "treehouse-sun":
        for (let i = 0; i < (isMob ? 32 : 55); i++) {
          this.particles.push({
            x: Math.random() * w,
            y: Math.random() * h,
            r: Math.random() * 2.4 + 1.2,
            vy: -Math.random() * 0.18 - 0.06,
            vx: Math.random() * 0.20 + 0.06,
            alpha: Math.random() * 0.45 + 0.25,
            pulse: Math.random() * Math.PI * 2,
            pulseSpeed: Math.random() * 0.03 + 0.015,
            color: Math.random() < 0.6 ? "rgba(255, 255, 240," : "rgba(255, 250, 210,"
          });
        }
        break;
    }
  }

  makeSteam(w, h, initial = false) {
    const isMob = (this.width || 800) < 640;
    const startY = initial ? h * (0.46 + Math.random() * 0.48) : h * (0.66 + Math.random() * 0.28);
    const scale = isMob ? 0.48 : 1.0;
    const sizeRoll = Math.random();
    const r = (sizeRoll < 0.28
      ? (Math.random() * 30 + 35)
      : sizeRoll < 0.62
        ? (Math.random() * 55 + 75)
        : sizeRoll < 0.86
          ? (Math.random() * 70 + 140)
          : (Math.random() * 80 + 220)) * scale;

    const rotDir = Math.random() < 0.5 ? -1 : 1;
    const speedRoll = Math.random();
    const speedMag = speedRoll < 0.35
      ? (Math.random() * 0.0025 + 0.0015)
      : speedRoll < 0.75
        ? (Math.random() * 0.006 + 0.005)
        : (Math.random() * 0.011 + 0.012);

    return {
      x: Math.random() * w,
      y: startY,
      r,
      rGrowth: (Math.random() * 0.16 + 0.10) * scale,
      vy: -(Math.random() * 0.65 + 0.28) * (isMob ? 0.85 : 1.0),
      vx: (Math.random() - 0.5) * 0.40,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: rotDir * speedMag,
      alphaMul: (sizeRoll >= 0.86 ? (Math.random() * 0.08 + 0.10) : (Math.random() * 0.18 + 0.15)) * (isMob ? 0.85 : 1.0),
      life: initial ? (Math.random() * 0.70 + 0.15) : 1,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: Math.random() * 0.018 + 0.008
    };
  }
  makeConfetti(w, h, initial = false) {
    const colors = ["#ff8a80", "#ffd54f", "#81d4fa", "#a5d6a7", "#ce93d8", "#ffab91"];
    return { x: Math.random() * w, y: initial ? Math.random() * h : -12, w: Math.random() * 6 + 5, h: Math.random() * 4 + 3, vy: Math.random() * 0.6 + 0.35, vx: (Math.random() - 0.5) * 0.4, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.06, color: colors[Math.floor(Math.random() * colors.length)], sway: Math.random() * Math.PI * 2 };
  }
  renderSteam(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const s of this.duskParticles) {
      s.pulse += s.pulseSpeed;
      const alpha = Math.max(0.15, s.alpha + Math.sin(s.pulse) * 0.35);
      ctx.fillStyle = `rgba(235, 245, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s.isCross && alpha > 0.6) {
        ctx.strokeStyle = `rgba(215, 235, 255, ${alpha * 0.75})`;
        ctx.lineWidth = 1;
        const fl = s.r * 3.5;
        ctx.beginPath();
        ctx.moveTo(s.x - fl, s.y); ctx.lineTo(s.x + fl, s.y);
        ctx.moveTo(s.x, s.y - fl); ctx.lineTo(s.x, s.y + fl);
        ctx.stroke();
      }
    }
    ctx.restore();
    const steamParticles = this.steamParticles.length ? this.steamParticles : this.particles;
    const puffReady = this.steamPuffLoaded || (this.steamPuffImg && this.steamPuffImg.complete && this.steamPuffImg.naturalWidth > 0);
    for (let i = 0; i < steamParticles.length; i++) {
      const p = steamParticles[i];
      p.sway += p.swaySpeed || 0.012;
      p.rot = (p.rot || 0) + (p.rotSpeed || 0.005);
      p.y += p.vy;
      p.x += p.vx + Math.sin(p.sway) * 0.35;
      p.r += p.rGrowth || 0.12;
      p.life -= 0.0020;
      if (hasMouse) {
        const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy);
        if (d < 140) {
          p.x += (dx / (d || 1)) * 1.4;
          p.y += (dy / (d || 1)) * 0.7;
        }
      }
      if (p.life <= 0 || p.y + p.r < 0) {
        steamParticles[i] = this.makeSteam(w, h);
        continue;
      }
      const fadeIn = Math.min(1, (1 - p.life) * 4.5);
      const fadeOut = Math.min(1, p.life * 3.5);
      const topFade = Math.min(1, Math.max(0, (p.y + p.r * 0.5) / (h * 0.20)));
      const a = fadeIn * fadeOut * topFade * (p.alphaMul || 0.28);
      if (puffReady) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = a * 0.9;
        ctx.drawImage(this.steamPuffImg, -p.r, -p.r, p.r * 2, p.r * 2);
        ctx.restore();
      } else {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        g.addColorStop(0, `rgba(255, 255, 255, ${a})`);
        g.addColorStop(0.5, `rgba(240, 245, 255, ${a * 0.45})`);
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  makeBubble(w, h, initial = false) {
    const isLarge = Math.random() < 0.2, r = isLarge ? Math.random() * 7 + 8 : Math.random() * 4.5 + 2.5;
    return { x: Math.random() * w, y: initial ? Math.random() * h : h + 15, r, vy: -(Math.random() * 0.75 + 0.35) * (isLarge ? 0.78 : 1), sway: Math.random() * Math.PI * 2, swaySpeed: Math.random() * 0.03 + 0.02, alpha: Math.random() * 0.35 + 0.45 };
  }

  createBubblePop(x, y, r, alpha = 0.8) {
    this.bubblePops.push({ kind: "ring", x, y, r: Math.max(2, r * 0.85), maxR: r * 1.9 + 5, alpha: Math.min(1, alpha * 1.6), lw: Math.max(1, r * 0.18) });
    const count = Math.min(6, Math.max(3, Math.floor(r * 0.6) + 2));
    for (let k = 0; k < count; k++) {
      const a = Math.random() * Math.PI * 2, sp = Math.random() * 2.5 + 1;
      this.bubblePops.push({ kind: "drop", x: x + Math.cos(a) * (r * 0.5), y: y + Math.sin(a) * (r * 0.5), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.7, size: Math.random() * 1.5 + 0.8, alpha: Math.min(1, alpha * 1.4), life: 1.0, decay: Math.random() * 0.05 + 0.04 });
    }
  }

  popBubblesNear(x, y, radius = 48) {
    const w = this.width || 800, h = this.height || 500;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (Math.hypot(p.x - x, p.y - y) < p.r + radius) {
        this.createBubblePop(p.x, p.y, p.r, p.alpha);
        this.particles[i] = this.makeBubble(w, h);
      }
    }
  }

  renderBubbles(ctx, w, h, mx, my, hasMouse) {
    if (this.steamParticles.length) {
      this.renderSteam(ctx, w, h, mx, my, hasMouse);
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.sway += p.swaySpeed || 0.03; p.y += p.vy; p.x += Math.sin(p.sway) * 0.38;
      if (hasMouse && Math.hypot(p.x - mx, p.y - my) < p.r + 28) {
        this.createBubblePop(p.x, p.y, p.r, p.alpha);
        this.particles[i] = this.makeBubble(w, h);
        continue;
      }
      if (p.y < -15) { this.particles[i] = this.makeBubble(w, h); continue; }
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.95})`; ctx.lineWidth = Math.max(1, p.r * 0.12); ctx.stroke();
      ctx.fillStyle = `rgba(195, 240, 255, ${p.alpha * 0.22})`; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(1, p.r * 0.28), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, p.alpha * 1.3)})`; ctx.fill();
      if (p.r > 6) {
        ctx.beginPath(); ctx.arc(p.x + p.r * 0.28, p.y + p.r * 0.28, p.r * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.5})`; ctx.fill();
      }
    }
    for (let i = this.bubblePops.length - 1; i >= 0; i--) {
      const bp = this.bubblePops[i];
      if (bp.kind === "ring") {
        bp.r += (bp.maxR - bp.r) * 0.42; bp.alpha -= 0.10; bp.lw *= 0.86;
        if (bp.alpha <= 0.02 || bp.lw < 0.3) { this.bubblePops.splice(i, 1); continue; }
        ctx.beginPath(); ctx.arc(bp.x, bp.y, bp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${bp.alpha})`; ctx.lineWidth = bp.lw; ctx.stroke();
      } else if (bp.kind === "drop") {
        bp.x += bp.vx; bp.y += bp.vy; bp.vy += 0.12; bp.vx *= 0.96; bp.vy *= 0.96; bp.life -= bp.decay;
        if (bp.life <= 0) { this.bubblePops.splice(i, 1); continue; }
        const ca = bp.alpha * bp.life;
        ctx.beginPath(); ctx.arc(bp.x, bp.y, bp.size * (0.6 + bp.life * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(215, 245, 255, ${ca})`; ctx.fill();
      }
    }
  }
  renderConfetti(ctx, w, h, mx, my, hasMouse) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.sway += 0.02; p.y += p.vy; p.x += p.vx + Math.sin(p.sway) * 0.5; p.rot += p.vr;
      if (hasMouse) { const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy); if (d < 110) { p.x += (dx / (d || 1)) * 2; p.vr += 0.004; } }
      if (p.y > h + 12) { this.particles[i] = this.makeConfetti(w, h); continue; }
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, Math.abs(Math.cos(p.sway * 2)) * 0.7 + 0.3);
      ctx.globalAlpha = 0.85; ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
  }

  createEmbersParticle(w, h, initial = false) {
    const originX = w * 0.52 + (Math.random() - 0.5) * (w * 0.32);
    const originY = initial ? Math.random() * h : h * (0.80 + Math.random() * 0.12);
    const typeRand = Math.random();
    const type = typeRand < 0.45 ? "capsule" : typeRand < 0.75 ? "spark" : "speck";

    // 크기 랜덤 스펙트럼 확대 (얇은 불티 0.6~1.1, 중간 1.2~2.1, 큼직한 불씨 2.2~3.5)
    const rSize = Math.random();
    const baseThick = rSize < 0.40
      ? (Math.random() * 0.5 + 0.6)
      : rSize < 0.78
      ? (Math.random() * 0.9 + 1.2)
      : (Math.random() * 1.3 + 2.2);

    return {
      type,
      x: originX,
      y: originY,
      vx: (Math.random() - 0.5) * (type === "spark" ? 1.6 : 0.85),
      vy: type === "spark" ? -Math.random() * 2.8 - 1.8 : -Math.random() * 1.8 - 1.0,
      size: baseThick,
      len: type === "spark" ? Math.random() * 10.0 + 4.0 : type === "capsule" ? Math.random() * 7.0 + 3.0 : 3,
      angle: 0,
      life: initial ? Math.random() * 0.85 + 0.15 : 1,
      decay: type === "spark" ? Math.random() * 0.0055 + 0.0030 : Math.random() * 0.0030 + 0.0016,
      color: Math.random() < 0.38 ? "#ffffff" : Math.random() < 0.72 ? "#ffe082" : Math.random() < 0.90 ? "#ff9800" : "#ff4500",
      drift: Math.random() * Math.PI * 2
    };
  }

  splitEmberParticle(parent) {
    if (this.particles.length >= 118) return;
    const count = 3;
    for (let i = 0; i < count && this.particles.length < 118; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
      const speed = Math.random() * 1.15 + 0.7;
      this.particles.push({
        type: "speck",
        x: parent.x + (Math.random() - 0.5) * 6,
        y: parent.y + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.45,
        size: Math.max(0.6, parent.size * (Math.random() * 0.35 + 0.35)),
        len: 2.5,
        angle: 0,
        life: Math.random() * 0.35 + 0.55,
        decay: Math.random() * 0.008 + 0.005,
        color: parent.color,
        drift: Math.random() * Math.PI * 2,
        splitCooldown: 16
      });
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.updateAndDraw();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    window.removeEventListener("resize", this.onResize);
    document.removeEventListener("visibilitychange", this.onVisibilityChange);
    this.container.removeEventListener("pointermove", this.onPointerMove);
    this.container.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    this.container.removeEventListener("pointerleave", this.onPointerLeave);
  }

  updateAndDraw() {
    const { ctx, width: w, height: h } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);
    this.time += 0.02;

    const mx = this.mouse.x;
    const my = this.mouse.y;
    const hasMouse = this.mouse.active && mx > -500;

    switch (this.currentThemeId) {
      case "night-sky":
        this.renderNightSky(ctx, w, h, mx, my, hasMouse);
        break;
      case "starry-dome":
        this.renderStarryDome(ctx, w, h, mx, my, hasMouse);
        break;
      case "flower-pop":
        this.renderFlowerPop(ctx, w, h, mx, my, hasMouse);
        break;
      case "balloon-float":
        this.renderBalloonFloat(ctx, w, h, mx, my, hasMouse);
        break;
      case "treehouse-sun":
        this.renderTreehouseSun(ctx, w, h, mx, my, hasMouse);
        break;
      case "autumn-maple":
        this.renderAutumnMaple(ctx, w, h, mx, my, hasMouse);
        break;
      case "rainy-camp":
        this.renderRainyCamp(ctx, w, h, mx, my, hasMouse);
        break;
      case "snowy-winter":
        this.renderSnowyWinter(ctx, w, h, mx, my, hasMouse);
        break;
      case "warm-pool-snow":
        this.renderSnowyWinter(ctx, w, h, mx, my, hasMouse);
        this.renderSteam(ctx, w, h, mx, my, hasMouse);
        break;
      case "lush-forest":
        this.renderLushForest(ctx, w, h, mx, my, hasMouse);
        break;
      case "riverside":
        this.renderRiverside(ctx, w, h, mx, my, hasMouse);
        break;
      case "warm-bonfire":
        this.renderWarmBonfire(ctx, w, h, mx, my, hasMouse);
        break;
      case "sunset-coast":
        this.renderSunsetCoast(ctx, w, h, mx, my, hasMouse);
        break;
      case "cherry-blossom":
        this.renderCherryBlossom(ctx, w, h, mx, my, hasMouse);
        break;
      case "green-meadow":
        this.renderGreenMeadow(ctx, w, h, mx, my, hasMouse);
        break;
      case "rainbow":
        this.renderRainbow(ctx, w, h, mx, my, hasMouse);
        break;
      case "wind-grass":
        this.renderWindGrass(ctx, w, h, mx, my, hasMouse);
        break;
      case "zipline":
        this.renderZipline(ctx, w, h, mx, my, hasMouse);
        break;
      case "golden-shine":
        this.renderGoldenShine(ctx, w, h, mx, my, hasMouse);
        break;
      case "steam":
        this.renderSteam(ctx, w, h, mx, my, hasMouse);
        break;
      case "bubbles":
        this.renderBubbles(ctx, w, h, mx, my, hasMouse);
        break;
      case "confetti":
        this.renderConfetti(ctx, w, h, mx, my, hasMouse);
        break;
    }

    this.mouse.vx *= 0.85;
    this.mouse.vy *= 0.85;
  }

  renderNightSky(ctx, w, h, mx, my, hasMouse) {
    if (Math.random() < 0.012 && this.shootingStars.length < 2) {
      this.shootingStars.push({
        x: Math.random() * (w * 0.75) + w * 0.1,
        y: Math.random() * (h * 0.30) + 10,
        len: 190 + Math.random() * 110,
        speed: 8 + Math.random() * 4,
        angle: Math.PI / 4.8 + (Math.random() - 0.5) * 0.15,
        alpha: 1,
        active: true
      });
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter"; // add 블렌드 모드로 발광 극대화

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      const dx = Math.cos(s.angle) * s.len;
      const dy = Math.sin(s.angle) * s.len;
      const grad = ctx.createLinearGradient(s.x, s.y, s.x - dx, s.y - dy);
      grad.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
      grad.addColorStop(0.2, `rgba(200, 255, 0, ${s.alpha * 0.85})`);
      grad.addColorStop(0.6, `rgba(140, 240, 255, ${s.alpha * 0.45})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - dx, s.y - dy);
      ctx.stroke();

      const headG = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 8);
      headG.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
      headG.addColorStop(0.5, `rgba(200, 255, 0, ${s.alpha * 0.7})`);
      headG.addColorStop(1, "rgba(200, 255, 0, 0)");
      ctx.fillStyle = headG;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
      ctx.fill();

      s.x += Math.cos(s.angle) * s.speed;
      s.y += Math.sin(s.angle) * s.speed;
      s.alpha -= 0.016;
      if (s.alpha <= 0) this.shootingStars.splice(i, 1);
    }

    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      const glowAlpha = Math.max(0.20, (Math.sin(p.pulse) + 1) * 0.5);



      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 0) {
          const force = (130 - dist) / 130;
          if (this.mouse.isDown) {
            p.vx -= (dx / dist) * force * 0.45;
            p.vy -= (dy / dist) * force * 0.45;
          } else {
            p.vx += (dx / dist) * force * 0.32;
            p.vy += (dy / dist) * force * 0.32;
          }
        }
      }

      p.x += p.vx + Math.sin(this.time * 0.35 + p.pulse) * 0.22;
      p.y += p.vy + Math.cos(this.time * 0.28 + p.pulse) * 0.16;
      p.vx *= 0.95;
      p.vy *= 0.95;

      if (p.x < -25) p.x = w + 25;
      else if (p.x > w + 25) p.x = -25;
      if (p.y < -25) p.y = h + 25;
      else if (p.y > h + 25) p.y = -25;

      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.glow * 1.3);
      g.addColorStop(0, `rgba(240, 255, 140, ${glowAlpha * 0.9})`);
      g.addColorStop(0.35, `rgba(200, 255, 0, ${glowAlpha * 0.55})`);
      g.addColorStop(1, "rgba(200, 255, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.glow * 1.3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, glowAlpha + 0.35)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
      ctx.fill();

      if (glowAlpha > 0.68) {
        const sp = p.size * 1.8;
        ctx.strokeStyle = `rgba(255, 255, 230, ${glowAlpha * 0.75})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(p.x - sp, p.y);
        ctx.lineTo(p.x + sp, p.y);
        ctx.moveTo(p.x, p.y - sp);
        ctx.lineTo(p.x, p.y + sp);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  renderAutumnMaple(ctx, w, h, mx, my, hasMouse) {
    const MAPLE_COLORS = [
      { base: "#ff1744", dark: "#c62828", vein: "#ffcdd2", rim: "#ff8a80" },
      { base: "#ff6d00", dark: "#e65100", vein: "#ffe0b2", rim: "#ffd180" },
      { base: "#ffab00", dark: "#ff8f00", vein: "#fff8e1", rim: "#ffe57f" },
      { base: "#ffd600", dark: "#f57f17", vein: "#fffde7", rim: "#ffff8d" }
    ];

    for (const p of this.particles) {
      p.angle += p.vAngle;
      p.flip += p.vFlip;
      p.roll += p.vRoll;

      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 110 && dist > 0) {
          p.vx += this.mouse.vx * 0.15 + (dx / dist) * 0.9;
          p.vy -= 0.35;
        }
      }

      p.x += p.vx + Math.sin(p.flip) * 0.55;
      p.y += p.vy;
      p.vx *= 0.97;

      if (p.y > h + 40) {
        p.y = -40;
        p.x = Math.random() * w;
        p.vy = Math.random() * 0.46 + 0.30;
      }
      if (p.x < -40) p.x = w + 40;
      else if (p.x > w + 40) p.x = -40;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      const sx = Math.cos(p.flip);
      const sy = Math.cos(p.roll) * 0.35 + 0.65;
      ctx.scale(sx, sy);

      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;

      const pal = MAPLE_COLORS[p.colorIdx % MAPLE_COLORS.length];

      if (p.isGinkgo) {
        const s = p.size * 0.95;
        ctx.fillStyle = "#ffd600";
        ctx.beginPath();
        ctx.moveTo(0, s * 0.6);
        ctx.lineTo(-s * 0.08, s * 0.1);
        ctx.bezierCurveTo(-s * 0.8, -s * 0.1, -s * 0.85, -s * 0.65, -s * 0.15, -s * 0.8);
        ctx.lineTo(0, -s * 0.62);
        ctx.lineTo(s * 0.15, -s * 0.8);
        ctx.bezierCurveTo(s * 0.85, -s * 0.65, s * 0.8, -s * 0.1, s * 0.08, s * 0.1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = "#fffde7";
        ctx.lineWidth = 1.0;
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
        ctx.lineWidth = 0.8;
        for (let a = -0.5; a <= 0.5; a += 0.5) {
          ctx.beginPath();
          ctx.moveTo(0, s * 0.1);
          ctx.quadraticCurveTo(a * s * 0.4, -s * 0.3, a * s * 0.7, -s * 0.7);
          ctx.stroke();
        }

        ctx.strokeStyle = "#e65100";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * 0.08, s * 0.35, s * 0.05, s * 0.75);
        ctx.stroke();
      } else {
        const s = p.size;
        ctx.fillStyle = pal.base;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.18, -s * 0.7, s * 0.32, -s * 0.65, s * 0.45, -s * 0.72);
        ctx.bezierCurveTo(s * 0.35, -s * 0.45, s * 0.55, -s * 0.35, s * 0.8, -s * 0.32);
        ctx.bezierCurveTo(s * 0.55, -s * 0.1, s * 0.6, 0.15, s * 0.45, 0.35);
        ctx.bezierCurveTo(s * 0.25, 0.2, s * 0.1, 0.3, 0, s * 0.5);
        ctx.bezierCurveTo(-s * 0.1, 0.3, -s * 0.25, 0.2, -s * 0.45, 0.35);
        ctx.bezierCurveTo(-s * 0.6, 0.15, -s * 0.55, -s * 0.1, -s * 0.8, -s * 0.32);
        ctx.bezierCurveTo(-s * 0.55, -s * 0.35, -s * 0.35, -s * 0.45, -s * 0.45, -s * 0.72);
        ctx.bezierCurveTo(-s * 0.32, -s * 0.65, -s * 0.18, -s * 0.7, 0, -s);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = pal.rim;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.strokeStyle = pal.vein;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.48);
        ctx.lineTo(0, -s * 0.85);
        ctx.moveTo(0, s * 0.15);
        ctx.lineTo(s * 0.65, -s * 0.25);
        ctx.moveTo(0, s * 0.15);
        ctx.lineTo(-s * 0.65, -s * 0.25);
        ctx.stroke();

        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, s * 0.48);
        ctx.lineTo(0, s * 0.78);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  renderRainyCamp(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    for (const p of this.particles) {
      p.y += p.speed;
      p.x -= 1.8;

      if (hasMouse && Math.hypot(p.x - mx, p.y - my) < 32) {
        this.spawnRipple(p.x, p.y, { maxR: 70, alpha: 0.78, fade: 0.006, speed: 0.46, yScale: 0.34 });
        for (let s = 0; s < 3; s++) {
          this.splashes.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3 - 1.5, alpha: 0.9 });
        }
        p.y = -20;
        p.x = Math.random() * (w + 140);
      }

      if (p.y > h - 10) {
        if (Math.random() < 0.26) {
          this.spawnRipple(p.x, h - 5, { maxR: 80 + Math.random() * 45, alpha: 0.64, fade: 0.0055, speed: 0.46, yScale: 0.34 });
          for (let s = 0; s < 2; s++) {
            this.splashes.push({ x: p.x, y: h - 5, vx: (Math.random() - 0.5) * 2.5, vy: -Math.random() * 2.8 - 1, alpha: 0.8 });
          }
        }
        p.y = -20;
        p.x = Math.random() * (w + 140);
      }

      const rGrad = ctx.createLinearGradient(p.x, p.y, p.x - 3, p.y + p.len);
      rGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, p.alpha * 1.3)})`);
      rGrad.addColorStop(1, `rgba(160, 235, 255, ${p.alpha * 0.4})`);
      ctx.strokeStyle = rGrad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - 3, p.y + p.len);
      ctx.stroke();
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.18;
      sp.alpha -= 0.04;
      if (sp.alpha <= 0) {
        this.splashes.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(215, 245, 255, ${sp.alpha})`;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r = Math.min(r.maxR || 999, r.r + (r.speed || 0.55));
      r.alpha -= r.fade || 0.004;
      if (r.alpha <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(210, 245, 255, ${r.alpha * 0.65})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * (r.yScale || 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();

      if (r.r > 6) {
        ctx.strokeStyle = `rgba(170, 225, 255, ${r.alpha * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r * 0.65, r.r * (r.yScale || 0.35) * 0.63, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  renderSnowyWinter(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "screen";

    for (const p of this.particles) {
      p.sway += p.swaySpeed;
      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 110 && dist > 0) {
          const force = (110 - dist) / 110;
          p.vx += (dx / dist) * force * 0.18;
          p.vy += (dy / dist) * force * 0.10;
        }
      }

      p.x += p.vx + Math.sin(p.sway) * 0.40;
      p.y += p.vy;
      p.vx *= 0.94;

      if (p.y > h + 16) {
        p.y = -16;
        p.x = Math.random() * w;
      }
      if (p.x < -16) p.x = w + 16;
      else if (p.x > w + 16) p.x = -16;

      if (p.flakeType === "crystal") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.sway * 0.5);
        ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.95})`;
        ctx.lineWidth = 1.2;
        const cr = p.r;
        for (let a = 0; a < 3; a++) {
          ctx.beginPath();
          ctx.moveTo(-cr, 0);
          ctx.lineTo(cr, 0);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(cr * 0.6, -cr * 0.25);
          ctx.lineTo(cr * 0.4, 0);
          ctx.lineTo(cr * 0.6, cr * 0.25);
          ctx.moveTo(-cr * 0.6, -cr * 0.25);
          ctx.lineTo(-cr * 0.4, 0);
          ctx.lineTo(-cr * 0.6, cr * 0.25);
          ctx.stroke();
          ctx.rotate(Math.PI / 3);
        }
        ctx.restore();
      } else if (p.flakeType === "fluffy") {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2);
        g.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
        g.addColorStop(0.45, `rgba(220, 245, 255, ${p.alpha * 0.6})`);
        g.addColorStop(1, "rgba(200, 240, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  renderVolumetricBeam(ctx, ox, oy, angle, length, spreadAngle, colorRgb, baseAlpha) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);

    const steps = 8;
    const dy = length / steps;
    const maxHalfW = Math.tan(spreadAngle) * length;

    const haloW = maxHalfW * 1.45;
    const haloGrad = ctx.createLinearGradient(0, 0, 0, length);
    haloGrad.addColorStop(0, `${colorRgb}, ${baseAlpha * 0.50})`);
    haloGrad.addColorStop(0.3, `${colorRgb}, ${baseAlpha * 0.28})`);
    haloGrad.addColorStop(0.7, `${colorRgb}, ${baseAlpha * 0.10})`);
    haloGrad.addColorStop(1, `${colorRgb}, 0)`);
    ctx.fillStyle = haloGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(haloW, length);
    ctx.lineTo(-haloW, length);
    ctx.closePath();
    ctx.fill();

    for (let i = 0; i < steps; i++) {
      const y0 = i * dy;
      const y1 = (i + 1) * dy;
      const t0 = i / steps;
      const w0 = Math.max(4, Math.tan(spreadAngle) * y0);
      const w1 = Math.max(8, Math.tan(spreadAngle) * y1);
      const maxW = Math.max(w0, w1);

      const segAlpha = baseAlpha * (1 - t0 * 0.68) * (t0 === 0 ? 1.4 : 1.0);

      const hGrad = ctx.createLinearGradient(-maxW, 0, maxW, 0);
      hGrad.addColorStop(0, `${colorRgb}, 0)`);
      hGrad.addColorStop(0.20, `${colorRgb}, ${segAlpha * 0.35})`);
      hGrad.addColorStop(0.38, `${colorRgb}, ${segAlpha * 0.82})`);
      hGrad.addColorStop(0.50, `rgba(255, 255, 255, ${Math.min(1, segAlpha * 1.25)})`); // 중심 눈부신 스포트라이트 코어
      hGrad.addColorStop(0.62, `${colorRgb}, ${segAlpha * 0.82})`);
      hGrad.addColorStop(0.80, `${colorRgb}, ${segAlpha * 0.35})`);
      hGrad.addColorStop(1, `${colorRgb}, 0)`);

      ctx.fillStyle = hGrad;
      ctx.beginPath();
      ctx.moveTo(-w0, y0);
      ctx.lineTo(w0, y0);
      ctx.lineTo(w1, y1);
      ctx.lineTo(-w1, y1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  renderLushForest(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 태양 x 좌표(우측 0.76w)는 유지하고, 빛 효과 진행 방향을 좌우반전하여 우측 태양에서 좌측(텐트·숲길)으로 쏟아지도록 양수 각도 적용
    const ox = w * 0.76, oy = -Math.max(60, h * 0.16);

    const breatheMain = Math.sin(this.time * 1.1);
    const breatheSub = Math.sin(this.time * 2.1 + 0.9);
    const breathePulse = (breatheMain * 0.7 + breatheSub * 0.3); // -1.0 ~ 1.0
    const scalePulse = 1.0 + breathePulse * 0.12; // 0.88 ~ 1.12
    const beamLength = h * (1.75 + breathePulse * 0.20);
    const sunGlowR = Math.min(w, h) * (0.72 + breathePulse * 0.12);

    // 1. 우측 상단 태양 외곽에서 숲 전역으로 은은하게 쏟아지는 골드 샤이니 앰비언트 아우라
    const sunGrad = ctx.createRadialGradient(ox, oy, 20, ox, oy, sunGlowR);
    const coreAlpha = 0.42 + breathePulse * 0.18;
    sunGrad.addColorStop(0, `rgba(255, 255, 240, ${Math.min(1, coreAlpha * 1.35)})`);
    sunGrad.addColorStop(0.22, `rgba(255, 225, 120, ${coreAlpha * 0.85})`);
    sunGrad.addColorStop(0.50, `rgba(255, 195, 60, ${coreAlpha * 0.45})`);
    sunGrad.addColorStop(0.80, `rgba(255, 160, 30, ${coreAlpha * 0.15})`);
    sunGrad.addColorStop(1, "rgba(255, 140, 20, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(ox, oy, sunGlowR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 우측에서 좌측으로(우상단 태양 → 좌하단 텐트·숲길) 쏟아지도록 좌우반전된 6갈래 골드 샤이니 틴들 광선
    const baseAngles = [0.22, 0.36, 0.50, 0.65, 0.78, 0.92];
    const beamColors = [
      "rgba(255, 230, 120",
      "rgba(255, 245, 170",
      "rgba(255, 210, 85",
      "rgba(255, 235, 140",
      "rgba(255, 195, 60",
      "rgba(255, 240, 180"
    ];
    for (let b = 0; b < baseAngles.length; b++) {
      const sway = Math.sin(this.time * 0.55 + b * 1.15) * 0.022;
      const alpha = (0.24 + (b % 2 === 0 ? 0.05 : 0.02) + breathePulse * 0.09) * scalePulse;
      this.renderVolumetricBeam(ctx, ox, oy, baseAngles[b] + sway, beamLength, 0.085 * scalePulse, beamColors[b], alpha);
    }

    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      const alpha = Math.max(0.12, p.alpha + Math.sin(p.pulse) * 0.20);

      if (hasMouse) {
        const dx = mx - p.x;
        const dy = my - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 0) {
          p.vx += (dx / dist) * 0.12;
          p.vy += (dy / dist) * 0.12;
        }
      }

      p.x += p.vx + Math.sin(p.pulse) * 0.28;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;

      if (p.y < -20) p.y = h + 20;
      if (p.x < -20) p.x = w + 20;
      else if (p.x > w + 20) p.x = -20;

      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.5);
      g.addColorStop(0, `${p.color} ${alpha})`);
      g.addColorStop(0.35, `${p.color} ${alpha * 0.65})`);
      g.addColorStop(1, `${p.color} 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha + 0.3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderRiverside(ctx, w, h, mx, my, hasMouse) {
    ctx.save();

    ctx.globalCompositeOperation = "source-over";
    const puffReady = this.steamPuffLoaded || (this.steamPuffImg && this.steamPuffImg.complete && this.steamPuffImg.naturalWidth > 0);

    for (const m of this.mistParticles) {
      m.pulse += m.pulseSpeed;
      m.rot += m.rotSpeed;
      m.baseX += m.driftVx;

      if (m.baseX < -m.w) m.baseX = w + m.w * 0.4;
      else if (m.baseX > w + m.w) m.baseX = -m.w * 0.4;

      const sway = Math.sin(this.time * m.swaySpeed + m.swayPhase) * m.swayAmp;
      const curX = m.baseX + sway;
      const curY = m.baseY + Math.cos(this.time * (m.swaySpeed * 0.6) + m.swayPhase) * (m.swayAmp * 0.08);

      const edgeMargin = Math.max(70, w * 0.16);
      let edgeFade = 1;
      if (curX < edgeMargin) {
        edgeFade = Math.max(0, (curX + m.w * 0.4) / (edgeMargin + m.w * 0.4));
      } else if (curX > w - edgeMargin) {
        edgeFade = Math.max(0, (w - curX + m.w * 0.4) / (edgeMargin + m.w * 0.4));
      }
      const breathFade = 0.55 + ((Math.sin(m.pulse) + 1) * 0.5) * 0.45;
      const alpha = (m.maxAlpha || 0.38) * breathFade * edgeFade;

      if (alpha <= 0.005) continue;

      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(m.rot);
      ctx.globalAlpha = alpha;

      if (puffReady) {
        ctx.drawImage(this.steamPuffImg, -m.w / 2, -m.w / 2, m.w, m.w);
      } else {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, m.w / 2);
        g.addColorStop(0, "rgba(245, 250, 255, 0.70)");
        g.addColorStop(0.38, "rgba(235, 245, 255, 0.35)");
        g.addColorStop(0.72, "rgba(235, 245, 255, 0.10)");
        g.addColorStop(1, "rgba(235, 245, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, m.w / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.globalCompositeOperation = "lighter";
    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      let extraGlow = 0;
      if (hasMouse) {
        const dist = Math.hypot(p.x - mx, p.y - my);
        if (dist < 110) {
          extraGlow = (1 - dist / 110) * 0.35;
        }
      }

      const alpha = Math.max(0, (Math.sin(p.pulse) * 0.5 + 0.5) * p.alpha) + extraGlow;
      if (alpha > 0.03) {
        const r = p.size * 2.8;

        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15)})`);
        g.addColorStop(0.25, `rgba(230, 250, 255, ${alpha * 0.75})`);
        g.addColorStop(0.60, `rgba(160, 235, 255, ${alpha * 0.25})`);
        g.addColorStop(1, "rgba(120, 220, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();

        const fl = p.flareLen || 12;
        const flareH = ctx.createLinearGradient(p.x - fl, p.y, p.x + fl, p.y);
        flareH.addColorStop(0, "rgba(100, 230, 255, 0)");
        flareH.addColorStop(0.3, `rgba(200, 245, 255, ${alpha * 0.5})`);
        flareH.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(1, alpha * 0.9)})`);
        flareH.addColorStop(0.7, `rgba(200, 245, 255, ${alpha * 0.5})`);
        flareH.addColorStop(1, "rgba(100, 230, 255, 0)");
        ctx.fillStyle = flareH;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, fl, 1.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r = Math.min(r.maxR || 999, r.r + (r.speed || 0.55));
      r.alpha -= r.fade || 0.004;
      if (r.alpha <= 0) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(160, 240, 255, ${r.alpha * 0.75})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * (r.yScale || 0.28), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderWarmBonfire(ctx, w, h, mx, my, hasMouse) {
    // 1. 하단 모닥불 발광 이미지: 화로 바닥 고정 & lighter(밝게 합성)으로 따스하고 눈부신 모닥불 광원 연출
    const isMob = w < 640;
    const cx = w * 0.52;
    const cy = h * 0.94;
    const baseSize = Math.max(w * 0.95, h * 0.92, isMob ? 460 : 720);

    const breathe1 = Math.sin(this.time * 2.0);
    const breathe2 = Math.sin(this.time * 4.2 + 0.9);
    const flicker = Math.sin(this.time * 16.5) * Math.cos(this.time * 27.2);
    const firePulse = breathe1 * 0.65 + breathe2 * 0.25 + flicker * 0.10;

    const scale = 1.0 + firePulse * 0.08;
    const drawW = baseSize * scale;
    const drawH = baseSize * scale;
    const alpha = Math.max(0.60, Math.min(1.0, 0.78 + firePulse * 0.18));

    ctx.save();
    // 밝게 합성(lighter) 모드로 배경을 따스하고 눈부시게 밝힘
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha;

    const glowReady = this.bonfireGlowLoaded || (this.bonfireGlowImg && this.bonfireGlowImg.complete && this.bonfireGlowImg.naturalWidth > 0);
    if (glowReady) {
      ctx.drawImage(this.bonfireGlowImg, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    } else {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, drawW / 2);
      g.addColorStop(0, "rgba(255, 255, 235, 1.0)");
      g.addColorStop(0.18, "rgba(255, 185, 45, 0.85)");
      g.addColorStop(0.42, "rgba(220, 90, 15, 0.50)");
      g.addColorStop(0.72, "rgba(140, 35, 0, 0.18)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, drawW / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 고온 불티 파티클 렌더링 (랜덤 크기 스펙트럼 & 선명한 불투명도 유지)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (p.splitCooldown > 0) p.splitCooldown -= 1;
      p.life -= p.decay;
      if (p.life <= 0 || p.y < -25) {
        this.particles[i] = this.createEmbersParticle(w, h, false);
        continue;
      }

      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 120 && dist > 0) {
          if (!p.splitCooldown) {
            this.splitEmberParticle(p);
            p.splitCooldown = 24;
            p.life *= 0.65;
            p.size *= 0.85;
          }
          p.vx += this.mouse.vx * 0.08 + (dx / dist) * 0.45;
          p.vy -= 0.34;
        }
      }

      p.y += p.vy;
      p.x += p.vx + Math.sin(this.time * 2.0 + p.drift) * 0.75;
      p.drift += 0.018;
      p.vx *= 0.985;

      // 투명도를 낮춰(불투명도 상향) 선명하게 잘 보이도록 처리
      const alpha = Math.max(0.65, Math.min(1.0, 0.45 + p.life * 0.65));
      ctx.globalAlpha = alpha;

      if (p.type === "spark") {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1.0, p.size * 1.25);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.4);
        ctx.stroke();

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = Math.max(0.55, p.size * 0.55);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 1.7, p.y - p.vy * 1.9);
        ctx.stroke();
      } else if (p.type === "capsule") {
        ctx.save();
        ctx.translate(p.x, p.y);
        const heading = Math.atan2(p.vy, p.vx + Math.sin(this.time * 2.0 + p.drift) * 0.75);
        ctx.rotate(heading);

        const g = ctx.createLinearGradient(0, -p.len, 0, p.len);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.3, p.color);
        g.addColorStop(0.85, p.color);
        g.addColorStop(1, "rgba(255, 60, 0, 0)");
        ctx.fillStyle = g;

        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(0.75, p.size * 0.75), p.len, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const currentSize = Math.max(0.9, p.size * (0.6 + p.life * 0.5));
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentSize * 2.0);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.35, p.color);
        g.addColorStop(0.85, p.color);
        g.addColorStop(1, "rgba(255, 60, 0, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentSize * 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  renderSunsetCoast(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter"; // add 블렌드로 윤슬 및 노을빛 극대화

    const glowCycle = (Math.sin(this.time * 0.5) + 1) * 0.5;
    const sunsetGrad = ctx.createRadialGradient(w * 0.5, h * 0.50, 20, w * 0.5, h * 0.50, w * 0.70);
    sunsetGrad.addColorStop(0, `rgba(255, 155, 55, ${0.20 + glowCycle * 0.08})`);
    sunsetGrad.addColorStop(0.45, `rgba(255, 95, 30, ${0.10 + glowCycle * 0.04})`);
    sunsetGrad.addColorStop(1, "rgba(255, 87, 34, 0)");
    ctx.fillStyle = sunsetGrad;
    ctx.fillRect(0, 0, w, h);

    for (let b = 0; b < 3; b++) {
      const bandY = h * (0.45 + b * 0.10);
      const bandWave = Math.sin(this.time * 0.75 + b * 2.1) * 10;
      const bandGrad = ctx.createLinearGradient(0, bandY, w, bandY);
      bandGrad.addColorStop(0, "rgba(255, 160, 50, 0)");
      bandGrad.addColorStop(0.3, `rgba(255, 205, 90, ${0.05 + glowCycle * 0.03})`);
      bandGrad.addColorStop(0.55, `rgba(255, 240, 160, ${0.10 + glowCycle * 0.04})`);
      bandGrad.addColorStop(0.8, `rgba(255, 180, 60, ${0.05 + glowCycle * 0.03})`);
      bandGrad.addColorStop(1, "rgba(255, 160, 50, 0)");
      ctx.fillStyle = bandGrad;
      ctx.fillRect(0, bandY + bandWave - 2.0, w, 4.0);
    }

    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      p.x += p.vx;
      if (p.x < -60) p.x = w + 60;

      let extraGlow = 0;
      if (hasMouse) {
        const dist = Math.hypot(p.x - mx, p.y - my);
        if (dist < 120) {
          p.pulse += 0.05;
          extraGlow = (1 - dist / 120) * 0.45;
        }
      }

      const alpha = Math.max(0, (Math.sin(p.pulse) * 0.5 + 0.5) * p.alpha) + extraGlow;
      if (alpha > 0.02) {
        const halfLen = p.len * 0.55;
        const shimmerGrad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, halfLen);
        shimmerGrad.addColorStop(0, `rgba(255, 255, 235, ${Math.min(1, alpha * 1.1)})`);
        shimmerGrad.addColorStop(0.35, `rgba(255, 215, 95, ${Math.min(1, alpha * 0.85)})`);
        shimmerGrad.addColorStop(0.75, `rgba(255, 145, 40, ${Math.min(1, alpha * 0.45)})`);
        shimmerGrad.addColorStop(1, "rgba(255, 120, 30, 0)");

        ctx.fillStyle = shimmerGrad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, halfLen, p.thick * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const d of this.duskParticles) {
      d.pulse += 0.024;
      d.x += d.vx;
      d.y += d.vy;
      if (d.y < -15) d.y = h * 0.65;
      if (d.x < -15) d.x = w + 15;
      else if (d.x > w + 15) d.x = -15;

      const da = Math.max(0.08, d.alpha + Math.sin(d.pulse) * 0.16);
      ctx.fillStyle = `rgba(255, 235, 175, ${da})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. 고품질 갈매기 무리 (편대 비행, 유선형 실루엣 & 골든 림 라이트)
    ctx.save();
    for (const g of this.seagulls) {
      g.bobPhase = (g.bobPhase || 0) + 0.032;
      g.x += g.vx;
      g.y += g.vy + Math.sin(g.bobPhase) * 0.18;
      g.wingPhase += g.wingSpeed;

      // 마우스 반응: 마우스가 가까이 오면 부드럽게 회피하며 날갯짓 가속
      if (hasMouse) {
        const mDist = Math.hypot(g.x - mx, g.y - my);
        if (mDist < 120) {
          g.y -= (1 - mDist / 120) * 0.45;
          g.wingSpeed = Math.min(0.085, g.wingSpeed + 0.002);
        } else if (g.wingSpeed > 0.055) {
          g.wingSpeed *= 0.995;
        }
      }

      if (g.x > w + 80) g.x = -80;

      const ws = g.wingSpan;
      const depth = g.depth || 1.0;
      // 날갯짓 역학: 다운스트로크와 업스트로크의 자연스러운 파형
      const wingNorm = Math.sin(g.wingPhase) + 0.16 * Math.sin(g.wingPhase * 2);
      const wingY = wingNorm * (ws * 0.45);
      const tipY = wingY > 0 ? wingY * 1.22 : wingY * 0.88;

      // 날개 관절 (어깨 -> 팔꿈치/손목 -> 날개깃 끝)
      const elbowX = ws * 0.42;
      const elbowY = wingY * 0.62 - 2;

      ctx.save();
      ctx.translate(g.x, g.y);

      // (1) 역광 석양 림 라이트 (외곽 골든 글로우)
      ctx.strokeStyle = `rgba(255, 235, 160, ${0.80 * depth})`;
      ctx.lineWidth = Math.max(2.0, 3.6 * depth);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      // 좌측 날개 윗선
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(-elbowX, elbowY - 2, -ws, tipY);
      // 우측 날개 윗선
      ctx.moveTo(0, -1);
      ctx.quadraticCurveTo(elbowX, elbowY - 2, ws, tipY);
      // 머리/등 윗선
      ctx.moveTo(-ws * 0.2, 0);
      ctx.lineTo(ws * 0.35, -ws * 0.04);
      ctx.stroke();

      // (2) 날개 실루엣 면 (유선형 블레이드)
      ctx.fillStyle = `rgba(16, 8, 4, ${Math.min(0.98, 0.82 + depth * 0.18)})`;
      ctx.strokeStyle = `rgba(16, 8, 4, ${Math.min(0.98, 0.82 + depth * 0.18)})`;
      ctx.lineWidth = 1.2;

      // 좌측 날개 패스 (어깨 -> 관절 -> 날개끝 -> 날개밑선 -> 몸통)
      ctx.beginPath();
      ctx.moveTo(-ws * 0.05, -ws * 0.02);
      ctx.quadraticCurveTo(-elbowX, elbowY - 2, -ws, tipY);
      ctx.quadraticCurveTo(-elbowX * 0.9, elbowY + ws * 0.14, -ws * 0.12, ws * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 우측 날개 패스
      ctx.beginPath();
      ctx.moveTo(ws * 0.05, -ws * 0.02);
      ctx.quadraticCurveTo(elbowX, elbowY - 2, ws, tipY);
      ctx.quadraticCurveTo(elbowX * 0.9, elbowY + ws * 0.14, ws * 0.12, ws * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // (3) 몸통 & 꼬리깃 실루엣
      ctx.beginPath();
      ctx.ellipse(0, 0, ws * 0.24, ws * 0.08, 0.06, 0, Math.PI * 2);
      // 꼬리깃
      ctx.moveTo(-ws * 0.15, 0);
      ctx.lineTo(-ws * 0.36, -ws * 0.03);
      ctx.lineTo(-ws * 0.34, ws * 0.04);
      ctx.closePath();
      ctx.fill();

      // (4) 머리와 비행 방향 부리 (Beak) 실루엣
      ctx.beginPath();
      ctx.arc(ws * 0.22, -ws * 0.03, ws * 0.07, 0, Math.PI * 2);
      ctx.fill();
      // 날렵한 부리
      ctx.beginPath();
      ctx.moveTo(ws * 0.26, -ws * 0.04);
      ctx.lineTo(ws * 0.40, -ws * 0.015);
      ctx.lineTo(ws * 0.26, ws * 0.005);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  renderCherryBlossom(ctx, w, h, mx, my, hasMouse) {
    // 경량 벚꽃 샤워: 38개 벚꽃잎 꽃비 + 14개 봄빛 꽃가루 (부하 없는 가벼운 고속 렌더링)
    // 1. 봄빛 바람 꽃가루
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const po of this.pollen) {
      po.pulse += 0.025;
      po.x += po.vx;
      po.y += po.vy;
      if (po.x < -20) po.x = w + 20;
      if (po.y > h + 20) po.y = -20;

      const alpha = Math.max(0.12, po.alpha + Math.sin(po.pulse) * 0.22);
      ctx.fillStyle = `rgba(255, 195, 220, ${alpha * 0.8})`;
      ctx.beginPath();
      ctx.arc(po.x, po.y, po.r * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 벚꽃잎 꽃비 (shadowBlur 연산 제거로 고속 60fps 보장)
    for (const p of this.particles) {
      p.rot += p.vRot;
      p.flip += p.vFlip;
      p.roll += p.vRoll;

      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 110 && dist > 0) {
          p.vx += this.mouse.vx * 0.14 + (dx / dist) * 0.9;
          p.vy -= 0.40;
        }
      }

      const gust = Math.sin(this.time * 0.4 + p.seed) * 0.48;
      p.x += p.vx + Math.sin(p.flip) * 0.65 + gust;
      p.y += p.vy;
      p.vx *= 0.98;

      if (p.y > h + 25) {
        p.y = -25;
        p.x = Math.random() * w;
        p.vy = Math.random() * 0.38 + 0.28;
      }
      if (p.x < -25) p.x = w + 25;
      else if (p.x > w + 25) p.x = -25;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(Math.cos(p.flip), Math.sin(p.roll) * 0.35 + 0.65);

      const grad = ctx.createLinearGradient(0, p.size * 0.7, 0, -p.size * 0.7);
      grad.addColorStop(0, `rgba(${p.colorBase}, 0.95)`);
      grad.addColorStop(0.6, `rgba(${p.colorBase}, 0.88)`);
      grad.addColorStop(1, "rgba(255, 245, 250, 0.95)");
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, p.size * 0.7);
      ctx.bezierCurveTo(-p.size * 0.55, p.size * 0.3, -p.size * 0.65, -p.size * 0.4, -p.size * 0.25, -p.size * 0.7);
      ctx.lineTo(0, -p.size * 0.52);
      ctx.lineTo(p.size * 0.25, -p.size * 0.7);
      ctx.bezierCurveTo(p.size * 0.65, -p.size * 0.4, p.size * 0.55, p.size * 0.3, 0, p.size * 0.7);
      ctx.closePath();
      ctx.fill();

      // 밝은 림 하이라이트 테두리
      ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      ctx.restore();
    }
  }

  renderRainbow(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    const isMob = w < 640;
    // 무지개 살아있는 움직임: 투명한 밝기 호흡 + 부드러운 스웨이 및 수면 유영 (뿌연 안개 완벽 제거)
    const rainbowPulse = Math.sin(this.time * 0.65) * 0.5 + 0.5; // 0.0 ~ 1.0 밝기 호흡
    const beamAlpha = 0.20 + rainbowPulse * 0.22; // 0.20 ~ 0.42 (뿌옇지 않고 선명하며 투명한 7색 프리즘 스펙트럼)
    const beamScale = 0.96 + rainbowPulse * 0.08; // 0.96 ~ 1.04 스케일 호흡
    const rot = -0.04 + Math.sin(this.time * 0.40) * 0.06; // 수면 미풍에 의해 부드럽게 흔들림
    const driftX = Math.sin(this.time * 0.35) * (w * 0.030); // 좌우 유영
    const driftY = Math.cos(this.time * 0.28) * (h * 0.018); // 상하 유영

    const rainbowReady = this.rainbowLoaded || (this.rainbowImg && this.rainbowImg.complete && this.rainbowImg.naturalWidth > 0);
    if (rainbowReady) {
      // 수영장 상공 하늘에 자연스럽게 배치하여 하단 풀장과 인물을 가리지 않음
      const cx = (isMob ? w * 0.52 : w * 0.55) + driftX;
      const cy = (isMob ? h * 0.30 : h * 0.26) + driftY;
      const baseW = (isMob ? Math.min(w * 0.95, h * 0.88) : Math.min(w * 0.60, h * 0.95)) * beamScale;
      const baseH = baseW * (1024 / 675);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      // screen 블렌드 모드로 맑고 투명하면서도 7색 스펙트럼이 은은하게 살아있는 햇살 프리즘 광선 렌더링
      ctx.globalCompositeOperation = "screen";
      ctx.globalAlpha = beamAlpha;
      ctx.drawImage(this.rainbowImg, -baseW / 2, -baseH / 2, baseW, baseH);

      ctx.restore();
    }

    // 3. 수면 맑은 물빛 스파클 & 프리즘 물방울
    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      const alpha = Math.max(0.1, (Math.sin(p.pulse) * 0.5 + 0.5) * p.alpha);
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.8);
      g.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      g.addColorStop(0.40, p.isPrism ? `rgba(180, 240, 255, ${alpha * 0.75})` : `rgba(210, 245, 255, ${alpha * 0.6})`);
      g.addColorStop(1, "rgba(140, 220, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. 수영장 자연 수면 물결 및 자동 물방울 튀김
    if (Math.random() < 0.022) {
      const sx = w * (0.16 + Math.random() * 0.68), sy = h * (0.54 + Math.random() * 0.34);
      this.spawnRipple(sx, sy, { maxR: isMob ? 45 + Math.random() * 25 : 65 + Math.random() * 35, alpha: 0.72, fade: 0.005, speed: 0.52, yScale: 0.35 });
      this.spawnWaterSplash(sx, sy, { count: isMob ? 2 : 3, speedMul: 0.8 });
    }

    // 5. 마우스 위치 물결 및 연속 물방울 튀김
    if (hasMouse && my > h * 0.25) {
      const spd = Math.hypot(this.mouse.vx || 0, this.mouse.vy || 0);
      if (spd > 0.4 || Math.random() < 0.24) {
        if (Math.random() < 0.36) this.spawnRipple(mx, my, { maxR: (isMob ? 40 : 50) + spd * 10, alpha: 0.75, fade: 0.006, speed: 0.52 + spd * 0.1, yScale: 0.36 });
        this.spawnWaterSplash(mx, my, { count: spd > 1.2 ? (isMob ? 2 : 3) : 1, speedMul: 0.85 + Math.min(0.5, spd * 0.12) });
      }
    }

    // 6. 수면 파문
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.r = Math.min(r.maxR || 999, r.r + (r.speed || 0.55));
      r.alpha -= r.fade || 0.004;
      if (r.alpha <= 0) { this.ripples.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(140, 235, 255, ${r.alpha * 0.82})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * (r.yScale || 0.36), 0, 0, Math.PI * 2);
      ctx.stroke();
      if (r.r > 8) {
        ctx.strokeStyle = `rgba(255, 255, 255, ${r.alpha * 0.6})`;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r * 0.62, r.r * (r.yScale || 0.36) * 0.60, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 7. 수영장 맑고 자연스러운 물방울 렌더링 (용접 스파크 십자선 제거 -> 영롱한 물빛 하이라이트)
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.25; sp.vx *= 0.96;
      sp.alpha -= sp.decay || 0.020;
      if (sp.alpha <= 0) { this.splashes.splice(i, 1); continue; }
      const dropR = sp.r || 2.5;
      const g = ctx.createRadialGradient(sp.x - dropR * 0.3, sp.y - dropR * 0.3, 0, sp.x, sp.y, dropR);
      g.addColorStop(0, `rgba(255, 255, 255, ${sp.alpha})`);
      g.addColorStop(0.38, `rgba(180, 245, 255, ${sp.alpha * 0.88})`);
      g.addColorStop(0.80, `rgba(65, 205, 245, ${sp.alpha * 0.75})`);
      g.addColorStop(1, `rgba(30, 160, 220, ${sp.alpha * 0.18})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, dropR, 0, Math.PI * 2);
      ctx.fill();
      if (sp.alpha > 0.42) {
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, sp.alpha * 1.25)})`;
        ctx.beginPath();
        ctx.arc(sp.x - dropR * 0.32, sp.y - dropR * 0.32, Math.max(0.6, dropR * 0.26), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  renderWindGrass(ctx, w, h, mx, my, hasMouse) {
    // 승마: 노을 지는 목장 - 우측 지평선 너머 석양의 회전하는 광학 플레어 & 밝아졌다 어두워지는 살아있는 노을빛 + 흩날리는 잔디 풀잎
    ctx.save();
    const isMob = w < 640;
    // 배경 사진의 실제 노을 태양 광원 좌표 (데스크톱 0.91, 0.16 / 모바일 0.93, 0.12)
    const ox = isMob ? w * 0.93 : w * 0.91;
    const oy = isMob ? h * 0.12 : h * 0.16;

    // 살아 움직이는 다이내믹 호흡 & 연속 회전 (밝아졌다 어두워졌다 + 천천히 회전)
    const lightBreathe = Math.sin(this.time * 0.75) * 0.32; // 밝기 호흡 (-0.32 ~ +0.32)
    const pulseScale = 1.0 + Math.sin(this.time * 0.55) * 0.12; // 스케일 호흡 (0.88 ~ 1.12)
    const sunRot = this.time * 0.12; // 실사 광학 플레어의 부드러운 회전

    // 1. 노을빛 웜톤 태양 코어 후광 (밝아졌다 어두워졌다 호흡하는 태양)
    ctx.globalCompositeOperation = "screen";
    const sunR = (isMob ? Math.min(w, h) * 0.55 : Math.min(w, h) * 0.45) * pulseScale;
    const sunGlow = ctx.createRadialGradient(ox, oy, 15, ox, oy, sunR);
    const coreAlpha = Math.max(0.35, Math.min(0.95, 0.65 + lightBreathe));
    sunGlow.addColorStop(0, `rgba(255, 255, 240, ${coreAlpha})`);
    sunGlow.addColorStop(0.18, `rgba(255, 220, 130, ${coreAlpha * 0.75})`);
    sunGlow.addColorStop(0.45, `rgba(255, 160, 60, ${coreAlpha * 0.35})`);
    sunGlow.addColorStop(0.80, `rgba(240, 100, 30, ${coreAlpha * 0.08})`);
    sunGlow.addColorStop(1, "rgba(240, 80, 20, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(ox, oy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 광학 노을 렌즈 플레어 스프라이트 - 회전 및 밝기/스케일 다이내믹 호흡 (인위적인 SVG 광선 제거 -> 실사 플레어 단일화)
    const flareReady = this.horseFlareLoaded || (this.horseFlareImg && this.horseFlareImg.complete && this.horseFlareImg.naturalWidth > 0);
    if (flareReady) {
      const flareSize = (isMob ? Math.max(w * 0.95, h * 1.05) : Math.max(w * 0.85, h * 1.15)) * pulseScale;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(sunRot);
      ctx.globalAlpha = Math.max(0.35, Math.min(0.85, 0.60 + lightBreathe * 0.8));
      ctx.drawImage(this.horseFlareImg, -flareSize / 2, -flareSize / 2, flareSize, flareSize);
      ctx.restore();
    }

    // 3. 목장 대기 중을 유영하는 황금빛 꽃가루 & 햇살 스포어
    ctx.globalCompositeOperation = "lighter";
    for (const po of this.particles) {
      po.pulse += po.pulseSpeed;
      po.x += po.vx;
      po.y += po.vy;
      if (po.x < -20) po.x = w + 20;
      if (po.y < -20) po.y = h + 20;
      const alpha = Math.max(0.1, po.alpha + Math.sin(po.pulse) * 0.2);
      const g = ctx.createRadialGradient(po.x, po.y, 0, po.x, po.y, po.r * 2.8);
      g.addColorStop(0, `${po.color} ${alpha})`);
      g.addColorStop(0.4, `${po.color} ${alpha * 0.6})`);
      g.addColorStop(1, `${po.color} 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(po.x, po.y, po.r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 바람에 흩날리는 풍성한 잔디 풀잎 (확대된 크기와 갯수)
    for (const p of this.grassBlades) {
      p.rot += p.vRot;
      p.flip += p.vFlip;
      p.sway += 0.022;

      if (hasMouse) {
        const dx = p.x - mx, dy = p.y - my, dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 0) {
          p.vx += (dx / dist) * 1.5;
          p.vy += (dy / dist) * 0.9;
        }
      }

      p.x += p.vx + Math.sin(p.sway) * 0.45;
      p.y += p.vy;
      p.vx *= 0.98;

      if (p.x < -40) { p.x = w + 40; p.y = Math.random() * h; }
      if (p.y > h + 40) { p.y = -40; p.x = Math.random() * w; }
      else if (p.y < -40) p.y = h + 40;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(Math.cos(p.flip), 1);

      ctx.beginPath();
      ctx.moveTo(-p.len * 0.5, 0);
      ctx.quadraticCurveTo(0, p.curve, p.len * 0.5, -p.thick * 0.4);
      ctx.quadraticCurveTo(0, p.curve + p.thick, -p.len * 0.5, 0);
      ctx.closePath();
      ctx.fillStyle = `${p.color} ${p.alpha})`;
      ctx.fill();

      // 풀잎 잎맥 입체감
      ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.4})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(-p.len * 0.42, 0);
      ctx.quadraticCurveTo(0, p.curve * 0.6, p.len * 0.38, -p.thick * 0.2);
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  triggerFlowerDrift(x, y, col, count = 14) {
    const pRgb = (col && col.petalRgb) ? col.petalRgb : "255, 145, 190";
    for (let k = 0; k < count; k++) {
      const isSeed = k % 2 === 0;
      const spread = (Math.random() - 0.5) * 0.75;
      const windAngle = -Math.PI * 0.35 + spread;
      const speed = Math.random() * 1.8 + 0.8;
      this.flowerBursts.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(windAngle) * speed + 0.35,
        vy: Math.sin(windAngle) * speed - 0.30,
        isSeed,
        w: isSeed ? (Math.random() * 1.2 + 1.2) : (Math.random() * 2.2 + 3.0),
        len: isSeed ? (Math.random() * 4 + 7) : (Math.random() * 4 + 6),
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.05,
        flip: Math.random() * Math.PI * 2,
        vFlip: (Math.random() - 0.5) * 0.06,
        sway: Math.random() * Math.PI * 2,
        swaySpeed: Math.random() * 0.02 + 0.015,
        alpha: 1.0,
        decay: Math.random() * 0.009 + 0.007,
        petalRgb: pRgb
      });
    }
  }

  popFlowersNear(x, y, radius = 40) {
    const w = this.width || 800, h = this.height || 500;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.col && Math.hypot(p.x - x, p.y - y) < p.r + radius) {
        this.triggerFlowerDrift(p.x, p.y, p.col, 14);
        p.x = Math.random() * w;
        p.y = h + 30;
        p.vx = (Math.random() - 0.5) * 0.16;
        p.vy = -Math.random() * 0.20 - 0.10;
      }
    }
  }

  renderFlowerPop(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    // 1. 또렷하고 사랑스러운 5엽 꽃송이
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.sway += p.swaySpeed || 0.015;
      p.rot += p.vRot || 0.01;
      p.tilt += p.vTilt || 0.015;
      p.x += Math.sin(p.sway) * 0.35 + p.vx;
      p.y += p.vy;

      // 마우스에 닿으면 폭죽처럼 터지지 않고, 민들레 홀씨가 바람에 흩날려 가듯 날아감 (색상 100% 일치)
      if (hasMouse && Math.hypot(p.x - mx, p.y - my) < p.r + 26) {
        this.triggerFlowerDrift(p.x, p.y, p.col, 14);
        p.x = Math.random() * w;
        p.y = h + 30;
        continue;
      }

      if (p.y < -30) {
        p.y = h + 30;
        p.x = Math.random() * w;
      }
      if (p.x < -30) p.x = w + 30;
      else if (p.x > w + 30) p.x = -30;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.scale(1, Math.cos(p.tilt) * 0.35 + 0.65);

      // 풍성하고 아름다운 5개 꽃잎
      const petR = p.r * 1.15;
      const petW = p.r * 0.68;
      for (let k = 0; k < 5; k++) {
        const ang = (Math.PI * 2 * k) / 5;
        ctx.save();
        ctx.rotate(ang);
        ctx.fillStyle = p.col.fill;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(-petW, petR * 0.45, -petW * 0.85, petR, 0, petR * 0.92);
        ctx.bezierCurveTo(petW * 0.85, petR, petW, petR * 0.45, 0, 0);
        ctx.fill();
        ctx.strokeStyle = p.col.stroke;
        ctx.lineWidth = 0.6;
        ctx.stroke();
        ctx.restore();
      }

      // 중앙 꽃술 코어 & 미세 꽃가루 점들
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 0.5;
      ctx.stroke();

      ctx.fillStyle = "#ca8a04";
      for (let dot = 0; dot < 4; dot++) {
        const da = (Math.PI / 2) * dot;
        ctx.beginPath();
        ctx.arc(Math.cos(da) * (p.r * 0.18), Math.sin(da) * (p.r * 0.18), p.r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // 2. 바람을 타고 우상향으로 날아가는 민들레 홀씨 & 3D 꽃잎 (색상 100% 동일)
    for (let i = this.flowerBursts.length - 1; i >= 0; i--) {
      const b = this.flowerBursts[i];
      b.sway += b.swaySpeed || 0.02;
      b.x += b.vx + Math.sin(b.sway) * 0.45;
      b.y += b.vy;
      b.vy += 0.005; // 부드럽고 가벼운 부력
      b.vx *= 0.99;
      b.rot += b.vRot;
      b.flip += b.vFlip;
      b.alpha -= b.decay;

      if (b.alpha <= 0) {
        this.flowerBursts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);

      if (b.isSeed) {
        // 민들레 홀씨: 관모(솜털 우산) + 줄기 + 작은 씨앗
        const stemLen = b.len;
        // 미세 씨앗
        ctx.fillStyle = `rgba(${b.petalRgb}, ${b.alpha * 0.85})`;
        ctx.beginPath();
        ctx.ellipse(0, stemLen * 0.5, b.w * 0.5, b.w * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // 실크 줄기
        ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha * 0.65})`;
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(0, stemLen * 0.4);
        ctx.lineTo(0, -stemLen * 0.3);
        ctx.stroke();

        // 방사형 솜털 우산 (꽃 색상 은은한 틴트)
        ctx.strokeStyle = `rgba(${b.petalRgb}, ${b.alpha * 0.75})`;
        ctx.lineWidth = 0.5;
        for (let s = -3; s <= 3; s++) {
          const sa = -Math.PI * 0.5 + s * 0.22;
          ctx.beginPath();
          ctx.moveTo(0, -stemLen * 0.3);
          ctx.lineTo(Math.cos(sa) * (b.len * 0.65), -stemLen * 0.3 + Math.sin(sa) * (b.len * 0.65));
          ctx.stroke();
        }
      } else {
        // 3D 흩날리는 꽃잎 (색상 100% 동일)
        ctx.scale(Math.cos(b.flip), 1);
        ctx.fillStyle = `rgba(${b.petalRgb}, ${b.alpha})`;
        ctx.beginPath();
        ctx.moveTo(0, -b.len * 0.5);
        ctx.bezierCurveTo(b.w, -b.len * 0.3, b.w, b.len * 0.35, 0, b.len * 0.5);
        ctx.bezierCurveTo(-b.w, b.len * 0.35, -b.w, -b.len * 0.3, 0, -b.len * 0.5);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  spawnBalloonSparkles(x, y, hue = 0) {
    const count = 12;
    for (let k = 0; k < count; k++) {
      const a = (Math.PI * 2 * k) / count + (Math.random() - 0.5) * 0.3;
      const sp = Math.random() * 2.8 + 1.2;
      this.balloonSparkles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.2,
        r: Math.random() * 2.2 + 1.2,
        alpha: 1.0,
        decay: Math.random() * 0.024 + 0.018,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.12,
        hue
      });
    }
  }

  pushBalloonsNear(x, y, radius = 70) {
    for (const b of this.balloons) {
      const dx = b.x - x;
      const dy = b.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < radius + 40 && dist > 0) {
        const force = (1 - dist / (radius + 40)) * 2.2;
        b.vx += (dx / dist) * force;
        b.vy += (dy / dist) * force - 0.8;
        // 터치/클릭 시 젤리 스쿼시 탄성 & 신나는 회전 바운스
        b.squash = 0.72;
        b.stretch = 1.35;
        b.squashVel = 0.18;
        b.vRot = (Math.random() < 0.5 ? -1 : 1) * (Math.random() * 0.28 + 0.16);
        this.spawnBalloonSparkles(b.x, b.y, b.hue);
      }
    }
  }

  renderBalloonFloat(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    for (const b of this.balloons) {
      b.sway += b.swaySpeed;
      b.x += b.vx + Math.sin(b.sway) * 0.30;
      b.y += b.vy;
      b.vx *= 0.97;

      // 탄성 고무 스쿼시/스트레치 복원 물리
      if (typeof b.squash !== "number") b.squash = 1.0;
      if (typeof b.stretch !== "number") b.stretch = 1.0;
      if (typeof b.squashVel !== "number") b.squashVel = 0;
      if (typeof b.rot !== "number") b.rot = 0;
      if (typeof b.vRot !== "number") b.vRot = 0;

      b.squash += (1.0 - b.squash) * 0.14 + b.squashVel;
      b.squashVel *= 0.82;
      b.stretch = 1.0 / Math.max(0.4, b.squash);
      b.rot += b.vRot;
      b.vRot *= 0.94;

      if (hasMouse) {
        const dx = b.x - mx, dy = b.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 90 && dist > 0) {
          const force = (1 - dist / 90) * 0.14;
          b.vx += (dx / dist) * force;
          b.vy += (dy / dist) * force;
          // 마우스 접근 시 가벼운 탄성 젤리 반응
          b.squashVel += 0.015;
        }
      }

      const img = this.balloonImgs[b.imgIdx];
      const nw = img && img.naturalWidth > 0 ? img.naturalWidth : 180;
      const nh = img && img.naturalHeight > 0 ? img.naturalHeight : 220;
      const drawW = nw * 0.48 * b.scale;
      const drawH = nh * 0.48 * b.scale;

      if (b.y < -drawH - 60) {
        b.y = h + drawH + Math.random() * 40;
        b.x = Math.random() * (w * 0.9) + w * 0.05;
        b.vx = 0;
        b.rot = 0;
        b.vRot = 0;
        b.squash = 1.0;
        b.stretch = 1.0;
        for (let s = 0; s < b.stringNodes.length; s++) {
          b.stringNodes[s].x = b.x;
          b.stringNodes[s].y = b.y + s * 14 * b.scale;
        }
      }

      // 풍선 매듭 뒤를 입체감 있게 찰랑이며 뒤따르는 3D 실키 리본 (두께 변화 + 음영 + 하이라이트)
      const knotX = b.x;
      const knotY = b.y + (drawH * 0.46) * b.stretch;

      // 끈 마디 물리 시뮬레이션
      let prevX = knotX, prevY = knotY;
      for (let s = 0; s < b.stringNodes.length; s++) {
        const node = b.stringNodes[s];
        const targetX = prevX + Math.sin(b.sway + s * 0.4) * (2.4 + s * 0.4);
        const targetY = prevY + (12 + s * 1.5) * b.scale;
        node.x += (targetX - node.x) * 0.28;
        node.y += (targetY - node.y) * 0.28;
        prevX = node.x;
        prevY = node.y;
      }

      // 입체 실키 리본 끈 (밑그림자 + 실크 하이라이트 2중 스트로크)
      ctx.beginPath();
      ctx.moveTo(knotX, knotY);
      for (let s = 0; s < b.stringNodes.length - 1; s++) {
        const curr = b.stringNodes[s], next = b.stringNodes[s + 1];
        ctx.quadraticCurveTo(curr.x, curr.y, (curr.x + next.x) * 0.5, (curr.y + next.y) * 0.5);
      }
      const last = b.stringNodes[b.stringNodes.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(180, 160, 120, 0.45)";
      ctx.lineWidth = Math.max(1.4, 2.2 * b.scale);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = Math.max(0.7, 1.1 * b.scale);
      ctx.stroke();

      // 3) 풍선 묶음꼭지 아래 작은 매듭 고리 (Knot Loop)
      ctx.beginPath();
      ctx.ellipse(knotX, knotY + 2 * b.scale, 2.5 * b.scale, 1.5 * b.scale, Math.sin(b.sway) * 0.2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.70)";
      ctx.lineWidth = 1.0 * b.scale;
      ctx.stroke();

      // 다채로운 hue 회전 & 탄성 스쿼시/스트레치 풍선 스프라이트
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot + Math.sin(b.sway) * 0.06);
        ctx.scale(b.squash, b.stretch);
        if (b.hue !== 0) ctx.filter = `hue-rotate(${b.hue}deg)`;
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }
    }

    // 풍선 인터랙션 스파클 파티클
    for (let i = this.balloonSparkles.length - 1; i >= 0; i--) {
      const sp = this.balloonSparkles[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vy += 0.06;
      sp.rot += sp.vRot;
      sp.alpha -= sp.decay;
      if (sp.alpha <= 0) {
        this.balloonSparkles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(sp.rot);
      if (sp.hue !== 0) ctx.filter = `hue-rotate(${sp.hue}deg)`;
      ctx.fillStyle = `rgba(255, 255, 255, ${sp.alpha})`;
      ctx.beginPath();
      const r = sp.r;
      ctx.moveTo(0, -r * 2);
      ctx.lineTo(r * 0.6, -r * 0.6);
      ctx.lineTo(r * 2, 0);
      ctx.lineTo(r * 0.6, r * 0.6);
      ctx.lineTo(0, r * 2);
      ctx.lineTo(-r * 0.6, r * 0.6);
      ctx.lineTo(-r * 2, 0);
      ctx.lineTo(-r * 0.6, -r * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  renderTreehouseSun(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    const isMob = w < 640;
    const ox = isMob ? -w * 0.04 : 0;
    const oy = isMob ? -h * 0.04 : 0;
    const breathe = Math.sin(this.time * 0.8) * 0.14;

    ctx.globalCompositeOperation = "screen";

    // 1. 눈부시게 청량하고 맑은 태양 중심 코로나 (어둡고 습한 스모그 느낌 완전 제거, 순백 & 맑은 샴페인 골드)
    const sunR = Math.max(w, h) * (isMob ? 0.38 : 0.46);
    const sunGrad = ctx.createRadialGradient(ox, oy, 4, ox, oy, sunR);
    sunGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
    sunGrad.addColorStop(0.18, "rgba(255, 254, 235, 0.78)");
    sunGrad.addColorStop(0.45, "rgba(255, 248, 205, 0.34)");
    sunGrad.addColorStop(0.80, "rgba(255, 242, 180, 0.10)");
    sunGrad.addColorStop(1, "rgba(255, 240, 160, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(ox, oy, sunR, 0, Math.PI * 2);
    ctx.fill();

    // 2. 쨍하고 맑은 숲속 Crystalline Crepuscular Sunlight Rays (나뭇잎 사이로 쏟아지는 샤이니한 아침 햇살 빔)
    const rayCount = 7;
    const rayMaxLen = Math.max(w, h) * 1.55;
    const baseAngles = [0.08, 0.22, 0.38, 0.54, 0.70, 0.86, 1.02];
    for (let k = 0; k < rayCount; k++) {
      const a = baseAngles[k] + Math.sin(this.time * 0.4 + k * 1.1) * 0.025;
      const spread = 0.075 + Math.sin(this.time * 0.6 + k) * 0.012;
      const rayAlpha = Math.max(0.12, (0.32 + Math.sin(this.time * 0.7 + k * 0.9) * 0.14 + breathe * 0.5) * (isMob ? 0.85 : 1.0));

      const rGrad = ctx.createRadialGradient(ox, oy, 20, ox, oy, rayMaxLen);
      rGrad.addColorStop(0, `rgba(255, 255, 252, ${rayAlpha * 0.92})`);
      rGrad.addColorStop(0.35, `rgba(255, 253, 230, ${rayAlpha * 0.60})`);
      rGrad.addColorStop(0.70, `rgba(255, 248, 200, ${rayAlpha * 0.22})`);
      rGrad.addColorStop(1, "rgba(255, 245, 180, 0)");

      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, rayMaxLen, a - spread * 0.5, a + spread * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // 3. 다이아몬드 아침 이슬 글린트 & 청량한 숲속 스파클
    for (const p of this.particles) {
      p.pulse += p.pulseSpeed;
      const alpha = Math.max(0.08, p.alpha + Math.sin(p.pulse) * 0.25);
      if (hasMouse) {
        const dx = mx - p.x, dy = my - p.y, dist = Math.hypot(dx, dy);
        if (dist < 100 && dist > 0) {
          p.vx += (dx / dist) * 0.08;
          p.vy += (dy / dist) * 0.08;
        }
      }
      p.x += p.vx + Math.sin(p.pulse) * 0.20;
      p.y += p.vy;
      p.vx *= 0.97;
      p.vy *= 0.97;

      if (p.y < -20) p.y = h + 20;
      if (p.x < -20) p.x = w + 20;
      else if (p.x > w + 20) p.x = -20;

      // 맑은 다이아몬드 스펙큘러 글린트
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // 은은한 햇살 후광
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.2);
      g.addColorStop(0, `rgba(255, 255, 235, ${alpha * 0.70})`);
      g.addColorStop(0.5, `rgba(255, 250, 190, ${alpha * 0.35})`);
      g.addColorStop(1, "rgba(255, 245, 170, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderStarryDome(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 유성우
    if (Math.random() < 0.010 && this.shootingStars.length < 2) {
      this.shootingStars.push({
        x: Math.random() * (w * 0.75) + w * 0.1,
        y: Math.random() * (h * 0.22) + 10,
        len: 160 + Math.random() * 90,
        speed: 7 + Math.random() * 4,
        angle: Math.PI / 4.6 + (Math.random() - 0.5) * 0.12,
        alpha: 1
      });
    }
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      const dx = Math.cos(s.angle) * s.len;
      const dy = Math.sin(s.angle) * s.len;
      const grad = ctx.createLinearGradient(s.x, s.y, s.x - dx, s.y - dy);
      grad.addColorStop(0, `rgba(255, 255, 255, ${s.alpha})`);
      grad.addColorStop(0.3, `rgba(180, 230, 255, ${s.alpha * 0.7})`);
      grad.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - dx, s.y - dy);
      ctx.stroke();

      s.x += Math.cos(s.angle) * s.speed;
      s.y += Math.sin(s.angle) * s.speed;
      s.alpha -= 0.016;
      if (s.alpha <= 0) this.shootingStars.splice(i, 1);
    }

    // 밤하늘 별 (하늘 영역에만 제한, 과도하지 않은 섬세한 반짝임)
    for (const p of this.particles) {
      p.phase += p.spd;
      const cycle = (Math.sin(p.phase) + 1) * 0.5;
      const alpha = Math.pow(cycle, 1.8) * p.alpha;
      if (alpha <= 0.01) continue;

      // 중앙 고정 원형 코어 (크기 불변)
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.baseR, 0, Math.PI * 2);
      ctx.fill();

      // 섬세하고 짧은 4방향 십자 스파이크
      const spikeLen = p.maxSpike * (0.40 + 0.60 * cycle);
      ctx.strokeStyle = `rgba(220, 245, 255, ${alpha * 0.80})`;
      ctx.lineWidth = Math.max(0.5, p.baseR * 0.45);
      ctx.beginPath();
      ctx.moveTo(p.x - spikeLen, p.y);
      ctx.lineTo(p.x + spikeLen, p.y);
      ctx.moveTo(p.x, p.y - spikeLen);
      ctx.lineTo(p.x, p.y + spikeLen);
      ctx.stroke();

      // 중앙 다이아몬드 미세 글린트
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.40})`;
      ctx.beginPath();
      const dSize = spikeLen * 0.22;
      ctx.moveTo(p.x, p.y - dSize);
      ctx.lineTo(p.x + dSize, p.y);
      ctx.lineTo(p.x, p.y + dSize);
      ctx.lineTo(p.x - dSize, p.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  renderZipline(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    const isMob = w < 640;
    const y1 = h * 0.225;
    const y2 = h * 0.485;
    const getPos = (t) => {
      const x = w * t;
      const sag = Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * (h * 0.035);
      const y = y1 + (y2 - y1) * t + sag;
      return { x, y };
    };

    // 1. 산봉우리 상공 햇빛 렌즈 플레어 (과도한 골드 배제, 샤이니한 화이트 코어 & 무지개 프리즘 링 정밀 정렬)
    const flareReady = this.lensFlareLoaded || (this.lensFlareImg && this.lensFlareImg.complete && this.lensFlareImg.naturalWidth > 0);
    if (flareReady) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const fx = isMob ? w * 0.82 : w * 0.72;
      const fy = isMob ? h * 0.05 : h * 0.07;
      const fScale = 1.0 + Math.sin(this.time * 0.5) * 0.08;
      const fSize = Math.max(w, h) * (isMob ? 0.72 : 0.60) * fScale;
      ctx.globalAlpha = 0.68 + Math.sin(this.time * 0.7) * 0.12;
      // 렌즈 플레어 이미지 내부 태양 중심 핫스팟 (0.392, 0.315) 정렬
      ctx.drawImage(this.lensFlareImg, fx - fSize * 0.392, fy - fSize * 0.315, fSize, fSize);
      ctx.restore();
    }

    // 2. 강철 짚라인 와이어
    ctx.strokeStyle = "rgba(220, 240, 255, 0.40)";
    ctx.lineWidth = Math.max(1.4, w * 0.0016);
    ctx.beginPath();
    for (let s = 0; s <= 20; s++) {
      const pt = getPos(s / 20);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    if (!this.zipline) this.zipline = { t: 0, speed: 0.0034, state: "gliding", pauseTimer: 0, trail: [], riderIdx: 0 };
    const zl = this.zipline;
    if (!zl.trail) zl.trail = [];
    if (typeof zl.riderIdx !== "number") zl.riderIdx = 0;

    if (zl.state === "gliding") {
      const accel = Math.sin(Math.max(0, Math.min(1, zl.t)) * Math.PI);
      let currentSpeed = (isMob ? 0.0036 : 0.0028) + accel * 0.0036;
      if (hasMouse) {
        const cur = getPos(zl.t);
        if (Math.hypot(cur.x - mx, cur.y - my) < 100) currentSpeed *= 1.35;
      }
      zl.t += currentSpeed;

      if (Math.random() < 0.75) {
        const cur = getPos(zl.t);
        zl.trail.push({ x: cur.x, y: cur.y, alpha: 0.85, len: Math.random() * 30 + 18 });
      }

      if (zl.t >= 1.05) {
        zl.state = "paused";
        zl.pauseTimer = 85;
      }
    } else if (zl.state === "paused") {
      zl.pauseTimer--;
      if (zl.pauseTimer <= 0) {
        zl.t = -0.05;
        zl.state = "gliding";
        zl.riderIdx = (zl.riderIdx + 1) % 3;
      }
    }

    // 스피드 트레일
    for (let i = zl.trail.length - 1; i >= 0; i--) {
      const tr = zl.trail[i];
      tr.alpha -= 0.045;
      tr.x -= 2.2;
      tr.y -= 0.7;
      if (tr.alpha <= 0) { zl.trail.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(255, 255, 255, ${tr.alpha * 0.65})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y);
      ctx.lineTo(tr.x - tr.len, tr.y - tr.len * 0.26);
      ctx.stroke();
    }

    // 도르레와 와이어 100% 밀착 실사 탑승자 렌더링
    if (zl.t >= -0.04 && zl.t <= 1.04) {
      const pos = getPos(zl.t);
      const anchors = [
        { ax: 0.821, ay: 0.008 },
        { ax: 0.543, ay: 0.000 },
        { ax: 0.261, ay: 0.000 }
      ];
      const anchor = anchors[zl.riderIdx] || anchors[0];
      const img = this.ziplineRiders[zl.riderIdx];

      const dt = 0.02;
      const pNext = getPos(Math.min(1.0, zl.t + dt));
      const cableAngle = Math.atan2(pNext.y - pos.y, pNext.x - pos.x);
      const sway = Math.sin(this.time * 6.0) * 0.05;

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(cableAngle * 0.35 + sway);

      const targetH = isMob ? 95 : 140;
      const nw = img && img.naturalWidth > 0 ? img.naturalWidth : 280;
      const nh = img && img.naturalHeight > 0 ? img.naturalHeight : 360;
      const targetW = targetH * (nw / nh);

      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -targetW * anchor.ax, -targetH * anchor.ay, targetW, targetH);
      }

      // 와이어에 고정된 도르레 휠
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(2.5, targetH * 0.025), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.0;
      ctx.stroke();

      ctx.restore();
    }
    ctx.restore();
  }

  renderGoldenShine(ctx, w, h, mx, my, hasMouse) {
    ctx.save();
    const isMob = w < 640;
    // 실제 배경 이미지의 태양 위치와 100% 정밀 정렬 (데스크톱 0.90, 모바일 0.94)
    const ox = isMob ? w * 0.94 : w * 0.90;
    const oy = isMob ? h * 0.03 : h * 0.05;
    const angle = this.time * 0.04;
    const scale = 1.0 + Math.sin(this.time * 0.35) * 0.08;
    const burstReady = this.farmSunburstLoaded || (this.farmSunburstImg && this.farmSunburstImg.complete && this.farmSunburstImg.naturalWidth > 0);

    ctx.globalCompositeOperation = "screen";

    // 1. 태양 중심점 정밀 일치 회전 갓레이 스프라이트
    if (burstReady) {
      const burstSize = Math.max(w, h) * (isMob ? 1.45 : 1.65) * scale;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      ctx.globalAlpha = (isMob ? 0.62 : 0.50) + Math.sin(this.time * 0.5) * 0.08;
      ctx.drawImage(this.farmSunburstImg, -burstSize / 2, -burstSize / 2, burstSize, burstSize);
      ctx.restore();
    }

    // 2. 광학 자연법칙을 따른 빛처럼 쨍한 Circle & Hexagon 보케 (제자리 호흡, 상승 제거)
    const bokehCols = [
      "rgba(255, 235, 140,",
      "rgba(254, 215, 75,",
      "rgba(255, 248, 200,",
      "rgba(255, 195, 90,"
    ];
    for (const p of this.bokehParticles) {
      p.phase += p.phaseSpeed || 0.012;
      p.rot += p.vRot;

      const rawCycle = Math.sin(p.phase);
      // 완전히 어두워졌을 때 아주 가끔씩 새로운 지점으로 자연스럽게 이동
      if (rawCycle < -0.96 && Math.random() < 0.08) {
        p.x = Math.random() * w;
        p.y = Math.random() * h;
      }

      // 제자리에서 호흡하되 최대치에서 빛처럼 쨍하게 빛남
      const lum = Math.pow(Math.max(0, rawCycle), 1.6) * (p.maxAlpha || 0.60);
      if (lum <= 0.01) continue;

      const colPrefix = bokehCols[p.colorIdx] || bokehCols[0];

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.shape === "hexagon") {
        // 6각형 조리개 보케 (날카로운 조리개 회절 림 + 스펙큘러 다이아몬드 코어)
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const hx = Math.cos(a) * p.r;
          const hy = Math.sin(a) * p.r;
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = `${colPrefix} ${lum * 0.45})`;
        ctx.fill();

        // 쨍한 조리개 회절 림 라인
        ctx.strokeStyle = `rgba(255, 255, 255, ${lum * 0.90})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 2차 내부 림
        ctx.strokeStyle = `${colPrefix} ${lum * 0.65})`;
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // 중앙 스펙큘러 하이라이트 다이아몬드
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          const hx = Math.cos(a) * (p.r * 0.32);
          const hy = Math.sin(a) * (p.r * 0.32);
          if (k === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        ctx.fillStyle = `rgba(255, 255, 255, ${lum * 0.85})`;
        ctx.fill();
      } else {
        // 원형 서클 보케 (구면수차로 인해 테두리 림이 가장 쨍하게 빛나는 Caustic Edge)
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.r);
        g.addColorStop(0, `rgba(255, 255, 255, ${lum * 0.90})`);
        g.addColorStop(0.35, `${colPrefix} ${lum * 0.30})`);
        g.addColorStop(0.82, `${colPrefix} ${lum * 0.50})`);
        g.addColorStop(1, `rgba(255, 255, 255, ${lum * 0.96})`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();

        // 쨍하고 선명한 외곽 발광 림
        ctx.strokeStyle = `rgba(255, 255, 255, ${lum * 0.88})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  renderGreenMeadow(ctx, w, h, mx, my, hasMouse) {
    // 초원 글램핑: 45개 3D 텀블링 민들레 홀씨 + 32개 들판 황금 꽃가루/스포어
    // 1. 들판 황금 꽃가루/스포어 (Lighter 모드로 몽환적 반짝임)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const po of this.pollen) {
      po.pulse += po.pulseSpeed || 0.02;
      po.x += po.vx;
      po.y += po.vy;
      if (po.x < -20) po.x = w + 20;
      if (po.y < -20) po.y = h + 20;

      const alpha = Math.max(0.14, po.alpha + Math.sin(po.pulse) * 0.22);
      const g = ctx.createRadialGradient(po.x, po.y, 0, po.x, po.y, po.r * 2.8);
      g.addColorStop(0, `rgba(245, 255, 200, ${alpha})`);
      g.addColorStop(0.45, `rgba(200, 255, 120, ${alpha * 0.75})`);
      g.addColorStop(1, "rgba(160, 230, 80, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(po.x, po.y, po.r * 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. 45개 3D 텀블링 민들레 홀씨 (Pappus Dome & 18가닥 우산살)
    for (const p of this.particles) {
      p.sway += p.swaySpeed;
      p.roll += p.vRoll;

      if (hasMouse) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist < 130 && dist > 0) {
          p.vx += this.mouse.vx * 0.2 + (dx / dist) * 1.5;
          p.vy += this.mouse.vy * 0.1 - 0.45;
          p.tiltTarget = (dx / dist) * 0.55;
        }
      }

      p.tiltTarget = Math.sin(p.sway) * 0.24 + p.vx * 0.65;
      p.tilt += (p.tiltTarget - p.tilt) * 0.055;

      p.x += p.vx + Math.sin(p.sway) * 0.38;
      p.y += p.vy;
      p.vx *= 0.98;
      p.vy *= 0.98;

      if (p.x < -40) p.x = w + 40;
      if (p.y < -40) p.y = h + 40;
      else if (p.y > h + 40) p.y = -40;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.tilt);
      ctx.scale(Math.cos(p.roll) * 0.3 + 0.7, 1);

      const stemLen = p.size * 0.8;
      const umbrellaR = p.size * 0.75;

      // 우산살 18가닥
      ctx.strokeStyle = `rgba(255, 255, 255, ${p.alpha * 0.85})`;
      ctx.lineWidth = 0.9;
      for (let i = 0; i < 18; i++) {
        const ang = -Math.PI * 0.88 + (i / 17) * (Math.PI * 0.76);
        const fx = Math.cos(ang) * umbrellaR;
        const fy = Math.sin(ang) * umbrellaR * 0.75 - stemLen;
        ctx.beginPath();
        ctx.moveTo(0, -stemLen);
        ctx.lineTo(fx, fy);
        ctx.stroke();

        // 우산살 끝 발광 솜털 팁
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.95})`;
        ctx.beginPath();
        ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 우산대 줄기
      ctx.strokeStyle = `rgba(240, 235, 220, ${p.alpha * 0.95})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -stemLen);
      ctx.stroke();

      // 씨앗 (Achene)
      ctx.fillStyle = `rgba(175, 145, 105, ${p.alpha})`;
      ctx.beginPath();
      ctx.ellipse(0, 2, 1.4, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }
}

let heroCanvasInstance = null;
let heroThemeIndex = 0;

function initHeroDynamicEngine(v) {
  const heroSec = v.querySelector("[data-hero-section]");
  if (!heroSec) return;

  const canvas = heroSec.querySelector("#hero-fx-canvas");
  const layerA = heroSec.querySelector(".hero-bg-a");
  const layerB = heroSec.querySelector(".hero-bg-b");
  const titleAEl = heroSec.querySelector("[data-hero-title-a]");
  const titleBEl = heroSec.querySelector("[data-hero-title-b]");
  const summaryEl = heroSec.querySelector("[data-hero-summary]");

  if (heroCanvasInstance) {
    heroCanvasInstance.destroy();
    heroCanvasInstance = null;
  }

  if (canvas) {
    heroCanvasInstance = new HeroCanvasController(canvas, heroSec);
    heroCanvasInstance.start();
  }

  let activeLayer = "A";

  function applyTheme(idx, animate = false) {
    heroThemeIndex = (idx + HERO_THEMES.length) % HERO_THEMES.length;
    const theme = HERO_THEMES[heroThemeIndex];
    heroSec.dataset.heroCurrentTheme = theme.id;

    const imgUrl = `${APP_BASE}images/hero/${theme.image}`;
    const nextLayer = activeLayer === "A" ? layerB : layerA;
    const curLayer = activeLayer === "A" ? layerA : layerB;

    if (nextLayer && curLayer) {
      nextLayer.style.backgroundImage = `url("${imgUrl}")`;
      nextLayer.classList.add("active");
      curLayer.classList.remove("active");
      activeLayer = activeLayer === "A" ? "B" : "A";
    }

    if (heroCanvasInstance) {
      heroCanvasInstance.setTheme(theme.effect || theme.id);
    }

    if (animate) {
      [titleAEl, titleBEl, summaryEl].forEach((el) => el?.classList.add("hero-text-changing"));
      setTimeout(() => {
        updateText();
        [titleAEl, titleBEl, summaryEl].forEach((el) => el?.classList.remove("hero-text-changing"));
      }, 150);
    } else {
      updateText();
    }

    function updateText() {
      if (titleAEl) titleAEl.textContent = theme.titleA;
      if (titleBEl) {
        titleBEl.innerHTML = `<em>${esc(theme.titleB)}</em>`;
      }
      if (summaryEl) {
        summaryEl.innerHTML = `전국 <b class="hero-n" data-lds-roll data-hero-total>${fmt(heroCounts().total)}</b>곳 (캠핑장 <b data-lds-roll data-hero-stay>${fmt(heroCounts().stay)}</b>곳 · 당일 나들이 <b data-lds-roll data-hero-day>${fmt(heroCounts().day)}</b>곳), ${esc(theme.summary)}`;
      }
    }
  }

  // Initial theme
  const initialId = heroSec.dataset.heroCurrentTheme;
  const initialIdx = Math.max(0, HERO_THEMES.findIndex((t) => t.id === initialId));
  applyTheme(initialIdx, false);

  // IntersectionObserver to pause canvas animation when hero is offscreen
  let heroIo = null;
  if ("IntersectionObserver" in window) {
    heroIo = new IntersectionObserver((entries) => {
      const isVis = entries[0].isIntersecting;
      if (!isVis) {
        if (heroCanvasInstance) heroCanvasInstance.stop();
      } else {
        if (heroCanvasInstance) heroCanvasInstance.start();
      }
    }, { threshold: 0.05 });
    heroIo.observe(heroSec);
  }

  cleanup.push(() => {
    if (heroIo) {
      heroIo.disconnect();
      heroIo = null;
    }
    if (heroCanvasInstance) {
      heroCanvasInstance.destroy();
      heroCanvasInstance = null;
    }
  });
}

// ── 내 취향 맞춤 섹션 및 장비 설정 (소유자 2026-11-09) ────
const DEFAULT_MY_TASTE = {
  types: ["AUTO"],
  minSize: 0,
  minWatts: 0,
  fire: false,
  tarp: false,
  privateFridge: false,
  sharedFridge: false,
  heaterRental: false,
  rental: false,
  pet: false,
  warmPool: false,
  kidsPool: false,
  pool: false,
  valley: false,
  river: false,
  beach: false,
  horse: false,
  animal: false,
  craft: false,
  leisure: false,
  sled: false,
  tidal: false,
  fishing: false,
  forestTrail: false,
  catch: false,
  harvest: false,
  grow: false,
};

const getMyTaste = () => {
  try {
    const r = localStorage.getItem("camp_my_taste");
    if (r) {
      const parsed = JSON.parse(r);
      if (parsed.power && !parsed.minWatts) parsed.minWatts = 600;
      if (parsed.farm && !parsed.harvest) parsed.harvest = true;
      // 잡기(물고기 잡기)는 낚시와 같은 개념. 예전 저장값 catch를 fishing으로 이어 준다(원본 키는 그대로 둔다).
      if (parsed.catch) parsed.fishing = true;
      return { ...DEFAULT_MY_TASTE, ...parsed };
    }
  } catch {}
  return { ...DEFAULT_MY_TASTE };
};

const saveMyTaste = (t) => {
  try {
    localStorage.setItem("camp_my_taste", JSON.stringify(t));
  } catch {}
};

function isFishingTasteCamp(c, txt = campSearchText(c)) {
  return Boolean(c.th?.includes("fishing") || /낚시터|낚시\s*가능|낚시/.test(txt) || /송어\s*잡기|미꾸라지\s*잡기|다슬기\s*잡기|물고기\s*잡기|송어축제/.test(txt));
}

function matchMyTaste(c, taste = getMyTaste()) {
  if (isPublicPark(c)) return false;
  const txt = campSearchText(c), uq = c.uq ?? [], am = c.amenities ?? [];
  const hit = (re) => re.test(txt);
  if (taste.types?.length && !taste.types.some((k) => hasType(c, k) || (k === "AUTO" && !isPublicPark(c) && (c.auto || hasType(c, "AUTO"))) || (k === "GLAMPING" && (c.glamp || c.types?.includes("글램핑"))) || (k === "CARAVAN" && (c.caravan || c.types?.includes("카라반"))))) return false;
  if (taste.minSize > 0 && maxSide(c) < taste.minSize) return false;
  if (taste.minWatts > 0) {
    const w = c.watts || (c.of?.w ? Number(c.of.w.v) : null) || c.field_conditions?.power?.limit_w || wattsOf(c) || (pos(facts(c).power) && facts(c).power.w ? facts(c).power.w : 0);
    if (w > 0 ? w < taste.minWatts : (taste.minWatts >= 1400 ? !/(?:1[4-9]\d{2}|[23]\d{3})\s*w|1\.[4-9]\s*kw|[23](\.\d+)?\s*kw|초고용량\s*전기/i.test(txt) : taste.minWatts >= 1000 ? !/(?:1\d{3}|[23]\d{3})\s*w|1(\.\d+)?\s*kw|고용량\s*전기/i.test(txt) : !(c.pwr || c.field_conditions?.power?.available || facts(c).power?.ok || /600\s*w|전기/i.test(txt)))) return false;
  }
  if (taste.fire) { const v = facts(c).fire?.v ?? ""; if (!(c.fp === 1 || /가능|개별|화로/i.test(v)) || /불가|금지/i.test(v)) return false; }
  if (taste.tarp && !((c.field_conditions?.shelter_setup?.max_tarps > 0 || c.field_conditions?.shelter_setup?.canopy_allowed) || hit(/타프/i))) return false;
  if (taste.privateFridge && !(hit(/개별.*냉장고|전용.*냉장고|객실.*냉장고/i) || (c.glamp && /냉장고/.test(JSON.stringify(c.glamp))))) return false;
  if (taste.sharedFridge && !(hit(/공[용동].*냉장고/i) || am.some((a) => /공[용동].*냉장고/.test(a)))) return false;
  if (taste.heaterRental && !heaterRentalInfo(c)) return false;
  if (taste.sidePark && (isMoveParking(c) || facts(c).park?.ok === false)) return false;
  if (taste.crushedStone && !((c.floors ?? []).some((f) => ["CRUSHED_STONE", "GRAVEL", "파"].includes(f[0])) || hit(/파쇄석/))) return false;
  if (taste.deckFloor && !((c.floors ?? []).some((f) => ["DECK", "데"].includes(f[0])) || hit(/데크/))) return false;
  if (taste.grassFloor && !((c.floors ?? []).some((f) => ["GRASS", "잔"].includes(f[0])) || hit(/잔디/))) return false;
  if (taste.rental && !(hit(/장비.*(대여|렌탈)|텐트.*(대여|렌탈)|캠핑용품.*대여/i) || am.some((a) => /대여|렌탈/.test(a)))) return false;
  if (taste.pet && !(c.pets?.includes("가능") || facts(c).pet?.ok)) return false;
  if (taste.warmPool && !(uq.includes("warmpool") || hit(/온수\s*풀|온수\s*수영장|미온수|사계절\s*(온수|수영장)|실내\s*수영장/i))) return false;
  if (taste.kidsPool && !(uq.includes("kidscafe") || uq.includes("indoorplay") || hit(/키즈\s*풀|유아\s*풀|어린이\s*수영장|물놀이/i))) return false;
  if (taste.pool && !(c.du === "water" || am.some((a) => /물놀이장|물놀이터|수영장|풀장|워터/.test(a)) || hit(/수영장|물놀이장|야외풀|인피니티풀/i))) return false;
  if (taste.valley && !(c.pf?.t?.includes("VALLEY") || uq.includes("valley") || hit(/계곡/))) return false;
  if (taste.river && !(c.pf?.t?.includes("LAKE") || c.pf?.t?.includes("RIVER") || hit(/강변|강가|호수|저수지|하천|천변/))) return false;
  if (taste.beach && !(c.pf?.t?.includes("BEACH") || c.th?.includes("sea") || hit(/바다|해변|해수욕장|백사장/))) return false;
  if (taste.horse && !(uq.includes("horse") || hit(/승마|말타기|포니체험/))) return false;
  if (taste.animal && !(uq.includes("animal") || hit(/동물\s*(체험|먹이주기)|알파카|양떼|토끼/))) return false;
  if (taste.craft && !hit(/공예|목공|도자기|만들기\s*체험/)) return false;
  if (taste.leisure && !(uq.includes("leisure") || hit(/수상레저|카약|보트|패들보드|카누|래프팅/))) return false;
  if (taste.sled && !hit(/썰매장|눈썰매|사계절썰매|물썰매/)) return false;
  if (taste.tidal && !(isTidalCamp(c) || hit(/갯벌|해루질|조개잡이|바지락/))) return false;
  if ((taste.fishing || taste.catch) && !isFishingTasteCamp(c, txt)) return false;
  if (taste.forestTrail && !hit(/숲\s*해설|생태\s*탐방|숲\s*체험관|자연\s*체험관/)) return false;
  if (taste.harvest && !(uq.includes("farm") || hit(/수확\s*체험|농촌\s*체험|과수원|사과\s*따기|딸기\s*따기|감자\s*캐기|고구마\s*캐기|과일\s*따기/))) return false;
  if (taste.grow && !hit(/스마트팜|영농\s*체험|작물\s*재배|원예\s*체험|모종\s*심기|채소\s*재배/)) return false;
  return true;
}

function getMyTastePicks() {
  const taste = getMyTaste();
  const pool = S.camps.filter((c) => hasPhoto(c) && matchMyTaste(c, taste));
  if (!pool.length) return [];
  const sorted = qualityOrder(pool);
  const now = new Date(Date.now() + 9 * 3600e3);
  const dStr = `${now.getUTCFullYear()}-${now.getUTCMonth() + 1}-${now.getUTCDate()}`;
  let seed = 0; for (let i = 0; i < dStr.length; i++) seed = (seed * 31 + dStr.charCodeAt(i)) >>> 0;
  const cands = sorted.slice(0, Math.min(sorted.length, 42));
  const off = cands.length ? (seed * 7) % cands.length : 0;
  const picked = [];
  for (let i = 0; i < Math.min(7, cands.length); i++) picked.push(cands[(off + i) % cands.length]);
  return picked.sort((a, b) => {
    const wa = isWinterClosedCamp(a) ? 1 : 0, wb = isWinterClosedCamp(b) ? 1 : 0;
    if (wa !== wb) return wa - wb;
    return rich(b) - rich(a);
  });
}

const TASTE_TYPES = [["AUTO", "car", "오토캠핑"], ["GLAMPING", "glamping", "글램핑"], ["CARAVAN", "caravan", "카라반"], ["BUNGALOW", "tent", "방갈로"], ["PENSION", "home", "펜션"], ["CAR_CAMP", "car", "차박"], ["DECK", "layers", "데크"], ["SOLO", "tent", "백패킹"]];
const TASTE_SIZES = [[0,"규격 무관"],[6,"6m+"],[8,"8m+"],[10,"10m+"]];
const TASTE_WATTS = [[0,"전기 무관"],[600,"600W+ (기본)"],[1000,"1000W+ (고용량)"],[1400,"1400W+ (초고용량)"]];
const TASTE_ENVS = [["valley","th:VALLEY","계곡"],["river","th:LAKE","강·호수·천"],["beach","th:BEACH","바다·해변"]];
const TASTE_EXPS = [["horse","horse","승마"],["animal","paw","동물"],["craft","craft","공예"],["leisure","waterleisure","수상레저"],["sled","sled","썰매"],["tidal","tidal","갯벌"],["fishing","fish","낚시"],["forestTrail","forest","숲체험"],["harvest","experience","수확"],["grow","experience","재배"]];
const TASTE_FACS = [["fire","flame","장작·불멍"],["tarp","tent","타프존"],["privateFridge","fridge","개별냉장고"],["sharedFridge","amenity","공용냉장고"],["heaterRental","flame","팬히터 대여"],["sidePark","car","텐트 옆 주차"],["crushedStone","layers","파쇄석"],["deckFloor","layers","데크"],["grassFloor","forest","잔디"],["rental","cart","장비 대여"],["pet","paw","반려견"],["warmPool","hotwater","온수풀"],["kidsPool","playground","키즈풀"],["pool","swim","수영장"]];

function myTasteSummaryChips(taste = getMyTaste()) {
  const b = [];
  if (taste.types?.length) for (const t of taste.types) b.push(`<span class="taste-badge">${ic(ST[t]?.icon || (TASTE_TYPES.find((x) => x[0] === t)?.[1]) || "tent")}${esc(ST[t]?.label || (TASTE_TYPES.find((x) => x[0] === t)?.[2]) || (KINDS.find((k) => k[0] === t)?.[1]) || t)}</span>`);
  if (taste.minSize > 0) b.push(`<span class="taste-badge">${ic("size")}${taste.minSize}m+</span>`);
  if (taste.minWatts >= 1400) b.push(`<span class="taste-badge">${ic("bolt")}1400W+ 초고용량</span>`);
  else if (taste.minWatts >= 1000) b.push(`<span class="taste-badge">${ic("bolt")}1000W+ 고용량</span>`);
  else if (taste.minWatts >= 600) b.push(`<span class="taste-badge">${ic("bolt")}600W+ 전기</span>`);
  for (const [k, i, l] of [...TASTE_ENVS, ...TASTE_EXPS, ...TASTE_FACS]) if (taste[k]) b.push(`<span class="taste-badge">${ic(i)}${l}</span>`);
  return b;
}

function myTasteThemeTopBar(taste = getMyTaste()) {
  const b = myTasteSummaryChips(taste);
  const tc = (a, p, i, t) => `<button type="button" class="chip top-taste-chip" data-top-taste="${a}" aria-pressed="${p}">${i ? ic(i) : ""}${esc(t)}</button>`;
  const grp = (lbl, arr, aFn, pFn) => `<div class="top-taste-group"><span class="top-taste-lbl">${lbl}</span><div class="rail chips top-taste-chips">${arr.map(([k, i, l]) => tc(aFn(k), pFn(k), l ? i : "", l || i)).join("")}</div></div>`;
  return `<div class="theme-my-taste-box"><div class="theme-my-taste-head"><div class="theme-my-taste-title-wrap"><span class="taste-box-badge">${ic("tent")}<b>내 취향 맞춤 필터 옵션</b></span><span class="taste-box-count">적용된 조건 <b>${b.length}개</b></span></div><div class="theme-my-taste-actions"><button type="button" class="btn ghost btn-sm" data-top-taste="reset">${ic("refresh")}취향 초기화</button><button type="button" class="taste-box-change-btn" data-open-my-taste>${ic("spark")}상세 설정 시트 ${ic("right")}</button></div></div><div class="theme-my-taste-chips">${b.length ? b.join("") : '<span class="taste-badge none">선택된 조건 없음 (전체 캠핑장 표시 중)</span>'}</div><div class="theme-my-taste-panel">${grp("캠핑 타입", TASTE_TYPES, (k) => `type:${k}`, (k) => (taste.types ?? []).includes(k))}${grp("전기 허용", TASTE_WATTS, (v) => `watts:${v}`, (v) => (taste.minWatts ?? 0) === v)}${grp("사이트 규격", TASTE_SIZES, (v) => `size:${v}`, (v) => (taste.minSize ?? 0) === v)}${grp("자연 환경", TASTE_ENVS, (k) => `toggle:${k}`, (k) => Boolean(taste[k]))}${grp("체험 활동", TASTE_EXPS, (k) => `toggle:${k}`, (k) => Boolean(taste[k]))}${grp("장비 & 편의", TASTE_FACS, (k) => `toggle:${k}`, (k) => Boolean(taste[k]))}</div></div>`;
}
function myTasteBoxHtml(taste = getMyTaste()) {
  return myTasteThemeTopBar(taste);
}

function myTasteSetupCard(taste) {
  const b = myTasteSummaryChips(taste);
  return `<article class="card my-taste-setup-card" data-open-my-taste tabindex="0" role="button" aria-label="내 취향 설정 열기">
    <div class="taste-setup-media"><div class="taste-setup-icon-wrap">${ic("tent")}</div><span class="taste-setup-badge">내 취향 맞춤</span></div>
    <div class="taste-setup-body">
      <h3 class="taste-setup-title">내 캠핑 취향 · 장비</h3>
      <p class="taste-setup-desc">내 텐트와 스타일에 맞는 곳을 매일 새로 골라드려요.</p>
      <div class="taste-setup-chips">${b.slice(0, 6).join("")}${b.length > 6 ? `<span class="taste-badge">+${b.length - 6}</span>` : ""}</div>
      <button type="button" class="taste-setup-btn" data-open-my-taste>${ic("spark")}취향 설정하기 (${b.length}개) ${ic("right")}</button>
    </div>
  </article>`;
}

function myTasteSection() {
  const taste = getMyTaste(), picks = getMyTastePicks();
  const content = picks.length
    ? picks.map((c, i) => themeCampCard(c, i, "MY_TASTE")).join("")
    : `<div class="taste-rail-empty">${ic("filter")}<span>설정하신 조건에 맞는 캠핑장을 찾지 못했습니다.<br><button type="button" class="btn ghost btn-sm" data-open-my-taste>조건 변경하기</button></span></div>`;
  return `<section class="my-taste-section" aria-labelledby="my-taste-t">
    <div class="sec-head"><div><h2 id="my-taste-t">내 <em>취향</em></h2></div><div class="sec-side"><a class="link more-link" href="${APP_BASE}theme/MY_TASTE">더보기 ${ic("right")}</a></div></div>
    <div class="rail my-taste-rail">${myTasteSetupCard(taste)}${content}</div>
  </section>`;
}

function refreshMyTasteUi() {
  const sec = $(".my-taste-section");
  if (sec) {
    const div = document.createElement("div"); div.innerHTML = myTasteSection();
    const f = div.firstElementChild;
    if (f) { sec.replaceWith(f); initCarousels(f); initDraggableRails(f); }
  }
  if (typeof window.__refreshMyTasteTheme === "function") window.__refreshMyTasteTheme();
}

function openMyTasteDialog() {
  let dlg = $("#my-taste-dialog");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "sheet my-taste-sheet"; dlg.id = "my-taste-dialog"; dlg.setAttribute("aria-labelledby", "my-taste-title");
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("[data-taste-act]"); if (!b) return;
      const act = b.dataset.tasteAct;
      if (act === "close") { dlg.close(); return; }
      if (act === "reset") { S._tasteDraft = { ...DEFAULT_MY_TASTE }; paintMyTasteDialog(); return; }
      if (act === "save") {
        saveMyTaste(S._tasteDraft); dlg.close(); toast("내 취향이 저장되었습니다");
        refreshMyTasteUi();
        return;
      }
      const [type, val] = act.split(":");
      if (type === "type") { const cur = S._tasteDraft.types ?? []; S._tasteDraft.types = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val]; }
      else if (type === "size") S._tasteDraft.minSize = Number(val);
      else if (type === "watts") S._tasteDraft.minWatts = Number(val);
      else if (type === "toggle") S._tasteDraft[val] = !S._tasteDraft[val];
      paintMyTasteDialog();
    });
  }
  S._tasteDraft = { ...getMyTaste(), types: [...(getMyTaste().types ?? [])] };
  paintMyTasteDialog();
  ldsShowSheet(dlg);
}

function paintMyTasteDialog() {
  const dlg = $("#my-taste-dialog"); if (!dlg) return;
  const t = S._tasteDraft;
  const btns = (arr, aFn, pFn) => arr.map(([k, i, l]) => `<button type="button" class="chip" data-taste-act="${aFn(k)}" aria-pressed="${pFn(k)}">${l ? ic(i) : ""}${esc(l || i)}</button>`).join("");
  const sec = (title, content) => `<section class="taste-group"><h3>${title}</h3><div class="cond-chips">${content}</div></section>`;
  dlg.innerHTML = `<div class="sheet-in my-taste-in"><div class="sheet-head"><h2 id="my-taste-title">내 취향 & 장비 설정</h2><button type="button" class="icon-btn sheet-close" data-taste-act="close" aria-label="닫기">${ic("close")}</button></div><div class="sheet-body my-taste-body">${sec("캠핑 타입 (복수 선택)", btns(TASTE_TYPES, (k) => `type:${k}`, (k) => (t.types ?? []).includes(k)))}${sec("사이트 규격 (내 텐트 크기)", btns(TASTE_SIZES, (v) => `size:${v}`, (v) => t.minSize === v))}${sec("전기 허용 용량 (W)", btns(TASTE_WATTS, (v) => `watts:${v}`, (v) => (t.minWatts ?? 0) === v))}${sec("장비 & 편의 시설", btns(TASTE_FACS, (k) => `toggle:${k}`, (k) => Boolean(t[k])))}${sec("자연 환경", btns(TASTE_ENVS, (k) => `toggle:${k}`, (k) => Boolean(t[k])))}${sec("체험", btns(TASTE_EXPS, (k) => `toggle:${k}`, (k) => Boolean(t[k])))}</div><div class="sheet-foot my-taste-foot"><button type="button" class="btn ghost" data-taste-act="reset">초기화</button><button type="button" class="btn primary" data-taste-act="save">취향 저장</button></div></div>`;
}
document.addEventListener("click", (e) => {
  const topTasteBtn = e.target.closest("[data-top-taste]");
  if (topTasteBtn) {
    e.preventDefault();
    const act = topTasteBtn.dataset.topTaste;
    const t = { ...getMyTaste(), types: [...(getMyTaste().types ?? [])] };
    if (act === "reset") {
      saveMyTaste({ ...DEFAULT_MY_TASTE });
    } else {
      const [type, val] = act.split(":");
      if (type === "type") { const cur = t.types ?? []; t.types = cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val]; }
      else if (type === "size") t.minSize = t.minSize === Number(val) ? 0 : Number(val);
      else if (type === "watts") t.minWatts = t.minWatts === Number(val) ? 0 : Number(val);
      else if (type === "toggle") t[val] = !t[val];
      saveMyTaste(t);
    }
    refreshMyTasteUi();
    return;
  }
  if (e.target.closest("[data-open-my-taste]")) { e.preventDefault(); openMyTasteDialog(); }
  const spCard = e.target.closest("[data-sp-idx]");
  if (spCard) {
    e.preventDefault();
    const idx = Number(spCard.getAttribute("data-sp-idx"));
    const cid = spCard.closest(".detail")?.getAttribute("data-id");
    const d = S.detailCache?.get(cid) || S.activeDetail;
    const prod = d?.site_products?.[idx];
    if (prod) openProductModal(prod);
  }
  if (e.target.closest("[data-sp-close]") || e.target.classList.contains("sp-modal-backdrop")) {
    document.getElementById("sp-modal")?.remove();
  }
});

// 홈 머리(히어로) — 첫 화면 요약(home.json)만으로도 바로 그린다.
function heroSection() {
  const initialIdx = getInitialHeroIndex();
  const initialTheme = HERO_THEMES[initialIdx];
  return `
  <section class="hero" aria-labelledby="hero-t" data-hero-section data-hero-current-theme="${initialTheme.id}">
    <div class="hero-bg-layer hero-bg-a active" style="background-image: url('${APP_BASE}images/hero/${initialTheme.image}');" aria-hidden="true"></div>
    <div class="hero-bg-layer hero-bg-b" aria-hidden="true"></div>
    <canvas id="hero-fx-canvas" class="hero-fx-canvas" aria-hidden="true"></canvas>
    <div class="hero-dim" aria-hidden="true"></div>
    <div class="hero-in">
      <h1 id="hero-t">
        <span class="h1-a" data-hero-title-a>${esc(initialTheme.titleA)}</span>
        <span class="h1-b" data-hero-title-b><em>${esc(initialTheme.titleB)}</em></span>
      </h1>
      <p class="hero-summary" data-hero-summary>전국 <b class="hero-n" data-lds-roll data-hero-total>${fmt(heroCounts().total)}</b>곳 (캠핑장 <b data-lds-roll data-hero-stay>${fmt(heroCounts().stay)}</b>곳 · 당일 나들이 <b data-lds-roll data-hero-day>${fmt(heroCounts().day)}</b>곳), ${esc(initialTheme.summary)}</p>
      <div class="finder"><div class="rail chips finder-regions" aria-label="지역">${AREAS.map(([k, l]) => `<button type="button" class="chip" data-area="${k}" aria-pressed="${regionSelected(k)}">${l}</button>`).join("")}</div>${commonFinderForm({ formAttr: "data-search", isList: false })}</div>
      <p class="hero-guide">지역·조건을 골라 캠핑장을 찾으세요.</p>
    </div>
  </section>
`;
}
function themeCatalogSection() {
  const themeItems = THEMES.map(([key, label, test]) => {
    const imgSrc = themeImg(key);
    const isWp = key === "WATER_PLAY";
    return `<a class="theme-card${isWp ? " is-closed" : ""}" href="${APP_BASE}theme/${encodeURIComponent(key)}" draggable="false"><img data-lds-blur src="${imgSrc}" alt="${esc(label)}" loading="lazy" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none';">${isWp ? `<span class="theme-closed-badge">운영종료</span>` : ""}<span><b>${thIc(key)}${esc(label)}</b><i>${fmt(countOf(test))}곳</i></span></a>`;
  }).join("");
  return themeItems ? `<section class="themes-catalog" aria-labelledby="theme-t">
    <div class="sec-head"><h2 id="theme-t">테마로 <em>고르기</em></h2><div class="sec-side"><a class="link more-link" href="${APP_BASE}theme/ALL">더보기 ${ic("right")}</a></div></div>
    <div class="rail theme-catalog-rail">${themeItems}</div>
  </section>` : "";
}
function setResCount(n, tipHtml) {
  const rc = $("[data-res-count]"); if (!rc) return;
  let nEl = $("[data-res-n]", rc);
  if (!nEl) { rc.innerHTML = `검색된 결과 <b data-lds-roll data-res-n></b>건 <span data-res-tip></span>`; nEl = $("[data-res-n]", rc); }
  nEl.textContent = fmt(n);
  const tEl = $("[data-res-tip]", rc); if (tEl) tEl.innerHTML = tipHtml ? tip(tipHtml, "이 숫자의 기준") : "";
}
function resultsSection() {
  return `<section class="results" id="results">
    <div class="filter-zone" aria-label="캠핑장 조건 필터">
      ${filterModules()}
    </div>
    <div class="list-tools res-tools">
      <span class="list-result" data-res-count>검색된 결과 <b data-lds-roll data-res-n>0</b>건 <span data-res-tip></span></span>
      <div class="list-tools-right">
        <label class="list-sort" aria-label="정렬"><select data-sort>
          <option value="rec"${S.sort === "rec" ? " selected" : ""}>추천순</option>
          <option value="name"${S.sort === "name" ? " selected" : ""}>이름순</option>
        </select></label>
        <div class="rail active-chips" data-active></div>
        <span class="cond-pills" data-cond-pills>${condBadgeRow()}</span>
        <button type="button" class="chip cond-open" data-open-cond>${ic("list")}조건${condActive() ? ` <i>${condActive()}</i>` : ""}</button>
      </div>
    </div>
    <div class="trows" data-rows></div>
    <div class="grid" data-grid></div>
    <div class="nophoto" data-nophoto></div>
    <div class="more-wrap"><button class="btn ghost" type="button" data-more>더 보기</button></div>
  </section>
`;
}
function homeView() {
  return `${heroSection()}
  ${todaySection()}
  ${trendingShell()}
  ${myTasteSection()}
  ${themeCatalogSection()}
  ${resultsSection()}`;
}
// 첫 화면 미리보기: 16MB 목록(campgrounds.lite.json)을 기다리지 않고 히어로·오늘의 캠핑장·실시간 인기를 먼저 그린다.
// 아래 테마·조건·결과 줄은 목록이 도착하면 homeView()로 채운다.
function homePreview() {
  return `${heroSection()}
  ${todaySection()}
  ${trendingShell()}
  <section class="home-feed-wait" aria-live="polite" aria-busy="true" style="display:block;max-width:var(--content,1320px);margin:0 auto;padding:0 var(--gut,20px)"><div class="skel-grid" role="status" aria-label="캠핑장 목록을 불러오는 중">${skelCards(4)}</div></section>`;
}
// 사진이 없는 곳은 카드로 보이지 않는다(소유자: 사진 없는 썸네일 금지). 이름 검색일 때만 아래 글 목록으로 남긴다.
const hasPhoto = (c) => photosOf(c).length > 0;
// 성능(2026-10-21): 홈 테마 줄 17개×16장(카드 280여 장·노드 2만 개)을 한 번에 만들지 않는다.
// 앞 LAZY_FROM줄만 바로 그리고, 나머지는 같은 카드 목록을 정해 둔 채 화면 가까이(1,200px) 오면 채운다. 순서·중복 제거·내용은 같다.
const LAZY_FROM = 4;
const LAZY_ROWS = new Map();
let lazyIO = null;
function fillLazyRow(sec) {
  const r = LAZY_ROWS.get(sec.dataset.lazyRow);
  if (!r) return;
  LAZY_ROWS.delete(sec.dataset.lazyRow);
  const rail = $(".trow-rail", sec);
  rail.innerHTML = r.items.map((c) => themeCampCard(c, 9, r.k)).join("");
  rail.style.minHeight = "";
  sec.removeAttribute("data-lazy-row");
  initCarousels(sec);
  initDraggableRails(sec);
}
function watchLazyRows(root) {
  const secs = $$("[data-lazy-row]", root);
  if (!secs.length) return;
  // 자리 높이는 CSS(.trow[data-lazy-row] .trow-rail)가 잡는다 → 여기서 레이아웃을 강제로 계산하지 않는다(t39 #34).
  if (!("IntersectionObserver" in window)) { secs.forEach(fillLazyRow); return; }
  lazyIO?.disconnect();
  lazyIO = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { lazyIO.unobserve(e.target); fillLazyRow(e.target); } }, { rootMargin: "1200px 0px" });
  secs.forEach((sec) => lazyIO.observe(sec));
}
function themeRow([k, label, test], list, first, used, idx = 0) {
  // 가까운순이 켜져 있으면 줄도 거리순으로 보인다. qualityOrder는 기본 품질순이라
  // results()의 거리 순서를 뒤집어 버린다. distance 모드는 입력 순서(거리순)를
  // 그대로 두고 동계 휴장만 뒤로 보낸다 — 테마 격자의 가까운순과 같은 방식.
  // 꺼져 있으면 기존 품질순 그대로다. (2026-12-11 3차 후속)
  const all = qualityOrder(list.filter(test), { distance: S.sort === "near" && Boolean(nearPt), explicit: S.sort === "name" });
  // 같은 캠핑장이 여러 줄 맨 앞에 반복되지 않게, 앞줄에 나온 곳은 뺀다 (테마별 8개로 경량화).
  const items = all.filter((c) => hasPhoto(c) && !used.has(c.id)).slice(0, 8);
  if (items.length < 3) return "";
  items.forEach((c) => used.add(c.id));
  return `<section class="trow" aria-label="${esc(label)}">
    <div class="trow-head"><h3>${thIc(k)}${esc(label)} <i>${fmt(all.length)}</i></h3><button type="button" class="link more-link" data-theme-all="${k}">더보기 ${ic("right")}</button></div>
    <div class="rail trow-rail">${idx >= LAZY_FROM ? "" : items.map((c, i) => themeCampCard(c, first && i < 4 ? i : 9, k)).join("")}</div>
  </section>`.replace('<section class="trow"', idx >= LAZY_FROM ? `<section class="trow" data-lazy-row="${(LAZY_ROWS.set(`r${idx}`, { items, k }), `r${idx}`)}"` : '<section class="trow"');
}
const themeName = (k) => (k === "ALL" ? "전체 테마" : k === "OPEN" ? "곧 오픈" : k === "MY_TASTE" ? "내 취향 추천" : k === "REVIEWS" ? "긍정 후기 추천" : THEMES.find((t) => t[0] === k)?.[1] ?? k);
// 홈 ‘검색된 결과 N건’의 기준: 둘러보기 모드에서는 조건에 맞는 캠핑장+당일 나들이(공원 제외,
// 사진 없는 곳 포함)를 세고, 검색·테마 모드에서는 사진이 있는 곳만 센다(공원 테마는 예외).
const HOME_COUNT_INFO_HTML = `<b>이 숫자의 기준</b><span>검색 조건에 맞는 캠핑장과 당일 나들이를 함께 센 수예요. 공원은 빼고, 사진이 없는 곳도 포함해요.</span>`;
const HOME_COUNT_PHOTO_INFO_HTML = `<b>이 숫자의 기준</b><span>검색 조건에 맞고 사진이 있는 곳만 센 수예요.</span>`;
const HOME_COUNT_PARK_INFO_HTML = `<b>이 숫자의 기준</b><span>공원 테마라 사진이 없어도 공공 원장 카드를 함께 세요.</span>`;
function renderResults({ reset = true } = {}) {
  const grid = $("[data-grid]");
  if (!grid) return;
  const list = results();
  if (reset) S.shown = 24;
  const act = [];
  if (S.q) act.push(`<button class="chip on" data-clear="q">“${esc(S.q)}” ${ic("close")}</button>`);
  const activeAreas = regionKeys();
  if (activeAreas.length) act.push(`<button class="chip on" data-clear="area">${esc(activeAreas.join(" · "))} ${ic("close")}</button>`);
  if (S.theme) act.push(`<button class="chip on" data-clear="theme">${esc(themeName(S.theme))} ${ic("close")}</button>`);
  if (S.feeBand) {
    const fbLabel = {
      u3: "~3만원",
      "3to5": "3~5만원",
      "5to7": "5~7만원",
      "7to10": "7만원~10만원",
      "10to20": "10만원~20만원",
      o20: "20만원+",
      o7: "7만원+",
    }[S.feeBand] ?? S.feeBand;
    act.push(`<button class="chip on" data-clear="feeBand">${esc(fbLabel)} ${ic("close")}</button>`);
  }
  for (const k of S.quick) act.push(`<button class="chip on" data-clear="quick:${k}">${esc(QUICK[k].label)} ${ic("close")}</button>`);
  if (S.sort === "near" && nearPt) act.push(`<button class="chip on" data-clear="near">${ic("pin")}가까운순 · ${esc(nearPt.label)} ${ic("close")}</button>`);
  $("[data-active]").innerHTML = act.join("");
  if (S.stype) act.push(`<button class="chip on" data-clear="stype">${esc(ST[S.stype].label)} ${ic("close")}</button>`);
  $("[data-active]").innerHTML = act.join("");
  const rows = $("[data-rows]"), noph = $("[data-nophoto]");
  // 둘러보기(검색어·테마·사이트 타입 없음): 테마·사이트 타입마다 한 줄씩 가로로 넘기는 줄(소유자 요청). 고르면 격자.
  if (!S.q && !S.theme && !S.stype) {
    setResCount(list.length, HOME_COUNT_INFO_HTML);
    const themeList = THEMES.filter(([k]) => k !== "POPULAR");
    const defs = [
      ...themeList.slice(0, 3),
      ["T:BUNGALOW", "방갈로", (c) => isBungalow(c)],
      ["T:PENSION", "펜션", (c) => isPension(c)],
      ...themeList.slice(3, 7),
      ["T:DECK", "데크", (c) => hasType(c, "DECK")],
      ...themeList.slice(7, 10),
      ["T:CAR_CAMP", "차박", (c) => hasType(c, "CAR_CAMP")],
      ...themeList.slice(10),
    ];
    const used = new Set();
    LAZY_ROWS.clear();
    let shownRows = 0;
    // 메인은 테마 줄 6개만 먼저(소유자 2026-10-31: 화면 32장 분량 → 10장 이하). 나머지는 ‘테마 더 보기’로 펼친다(펼치기 전에는 그리지 않음).
    const ROWS_FIRST = 6;
    const html = list.length ? defs.map((dd, i) => { const h = themeRow(dd, list, i === 0, used, shownRows); if (h) shownRows++; return h; }).filter(Boolean) : [];
    rows.innerHTML = html.length
      ? html.slice(0, ROWS_FIRST).join("") + (html.length > ROWS_FIRST ? `<div class="trow-extra" hidden>${html.slice(ROWS_FIRST).join("")}</div><div class="more-wrap trow-more-wrap"><button type="button" class="btn ghost" data-rows-more>${ic("down")}테마 ${fmt(html.length - ROWS_FIRST)}개 더 보기</button></div>` : "")
      : `<div class="empty">${ic("search")}<b>맞는 곳이 없어요</b><span>${emptyHint()}</span><button class="btn ghost" data-clear="all">조건 지우기</button></div>`;
    $("[data-rows-more]", rows)?.addEventListener("click", (e) => { const x = $(".trow-extra", rows); x.hidden = false; e.currentTarget.closest(".trow-more-wrap").remove(); initCarousels(x); initDraggableRails(x); watchLazyRows(rows); });
    grid.innerHTML = ""; noph.innerHTML = "";
    $("[data-more]").hidden = true;
    initCarousels(rows);
    initDraggableRails(rows);
    watchLazyRows(rows);
    return;
  }
  rows.innerHTML = "";
  const parkTheme = S.theme === "PARK";
  const shown = list.filter((c) => hasPhoto(c) && (!isPublicPark(c) || namedByQuery(c))), bare = list.filter((c) => !hasPhoto(c) && (!isPublicPark(c) || namedByQuery(c)));
  // 공원 테마는 사진이 없어도 공공 원장 카드로 읽힌다. 일반 목록은 사진 없는
  // 업장을 포스터처럼 진열하지 않는 기존 원칙을 유지한다.
  const renderable = parkTheme ? list : shown;
  setResCount(renderable.length, parkTheme ? HOME_COUNT_PARK_INFO_HTML : HOME_COUNT_PHOTO_INFO_HTML);
  grid.innerHTML = renderable.length ? renderable.slice(0, S.shown).map((c, i) => isPublicPark(c) ? publicParkCard(c) : card(c, i)).join("") : bare.length ? "" : `<div class="empty">${ic("search")}<b>맞는 곳이 없어요</b><span>${emptyHint()}</span><button class="btn ghost" data-clear="all">조건 지우기</button></div>`;
  $("[data-more]").hidden = renderable.length <= S.shown;
  noph.innerHTML = !parkTheme && S.q && bare.length ? `<h4>사진 없는 곳 ${fmt(bare.length)}</h4><ul>${bare.slice(0, 30).map((c) => `<li><a href="${APP_BASE}place/${encodeURIComponent(c.id)}"><b>${esc(nameOf(c).name)}</b><i>${esc(region(c))}</i></a>${heartBtn(c)}</li>`).join("")}</ul>` : "";
  initCarousels(grid);
  initDraggableRails(grid);
  syncCardCommentsInDom();
}
function moreResults() {
  const parkTheme = S.theme === "PARK";
  const list = parkTheme ? results() : results().filter((c) => hasPhoto(c) && (!isPublicPark(c) || namedByQuery(c))), grid = $("[data-grid]");
  const from = S.shown; S.shown += 24;
  grid.insertAdjacentHTML("beforeend", list.slice(from, S.shown).map((c, i) => isPublicPark(c) ? publicParkCard(c) : card(c, from + i)).join(""));
  $("[data-more]").hidden = list.length <= S.shown;
  initCarousels(grid);
  initDraggableRails(grid);
  syncCardCommentsInDom();
}
// ── 조건 검색(히어로·목록 공통, 소유자 2026-10-19) ─────────────────
// 키워드 대신 조건을 조합한다: 지역 여러 곳 · 시군 주변 반경 · 상품(글램핑·카라반 등, 하나라도) · 반려견 · 전기 W · 사이트 크기 · 장작 · 텐트 옆 주차 · 1박 요금.
// 값을 모르는 곳은 그 조건으로 걸러지지 않는다(“없음”으로 보지 않음) — 조건을 켜면 근거가 있는 곳만 남는다.
const maxSide = (c) => (c._ms ??= Math.max(0, ...(c.field_conditions?.site_size?.groups ?? []).map((g) => Math.max(Number(g.width_m) || 0, Number(g.depth_m) || 0)), ...(c.tq?.mx ?? [])));
const wattsOf = (c) => (c._w ??= facts(c).power?.w ?? 0);
const hasPower = (c) => (c._pw ??= Boolean(facts(c).power?.ok));
const petOk = (c) => petAllowed(c); // 반려견 조건 필터도 섹션·배지와 같은 판정
const dayUse = (c) => (Boolean(c.du) && !c.osm && !c.auto) || (c.types ?? []).some((t) => t === "캠크닉" || t === "캠프닉") || /캠프닉|캠크닉|데이\s*캠핑|당일\s*(캠핑|이용)/.test(`${c.name} ${(c.amenities ?? []).join(" ")} ${c.pf?.s ?? ""}`);
// 상품 조건은 등록·운영자 근거가 있는 타입만(후기 언급 m은 “있다”의 근거로 약하다).
const hasFirmType = (c, k) => (c.st ?? []).some((t) => t[0] === k && t[2] !== "m");
const KINDS = [["GLAMPING","글램핑",(c)=>stayKinds(c).includes("GLAMPING"),"glamping"],["CARAVAN","카라반",(c)=>stayKinds(c).includes("CARAVAN"),"caravan"],["BUNGALOW","방갈로",(c)=>isBungalow(c),"tent"],["PENSION","펜션",(c)=>isPension(c),"home"],["RV","캠핑카·트레일러",(c)=>stayKinds(c).includes("RV"),"caravan"],["DECK","데크",(c)=>hasType(c,"DECK"),"layers"],["DUPLEX_DECK","복층 데크",(c)=>hasType(c,"DUPLEX_DECK"),"layers"],["TARP_ZONE","타프존",(c)=>hasType(c,"TARP_ZONE"),"tent"],["AUTO","오토캠핑",(c)=>(c.types??[]).includes("자동차야영장")||hasFirmType(c,"AUTO")||hasType(c,"AUTO"),"car"],["CAR_CAMP","차박",(c)=>hasFirmType(c,"CAR_CAMP")||hasType(c,"CAR_CAMP"),"car"],["PET_SITE","반려견 전용",(c)=>hasType(c,"PET_SITE"),"paw"],["SOLO","솔로·백패킹",(c)=>hasType(c,"SOLO"),"tent"],["EQUIPPED","장비 포함",(c)=>hasType(c,"EQUIPPED"),"tent"]];
const EXTRA_KINDS = [
  ["GENERAL", "일반 사이트", (c) => (c.types ?? []).includes("일반야영장") || hasFirmType(c, "PITCH"), "tent"],
  ["DAY", "당일 캠크닉", dayUse, "sun"],
];
const ALL_KINDS = [...KINDS, ...EXTRA_KINDS];
const KIND = Object.fromEntries(ALL_KINDS.map(([k, l, t]) => [k, { label: l, test: t }]));
const W_OPTS = [[0, "상관없음"], [1, "전기 있음"], [600, "600W 이상"], [1100, "1,100W 이상"]];
const SIZE_OPTS = [[0, "상관없음"], [6, "6m 이상"], [8, "8m 이상"], [10, "10m 이상"]];
const R_OPTS = [10, 20, 30];
const emptyCond = () => ({ sido: [], kind: [], pet: false, w: 0, size: 0, fire: false, park: false, win: false, heater: false, dump: false, vr: false, best: false, sun: false, leaf: false, spring: false, summer: false, movePark: false, floorStone: false, floorDeck: false, floorGrass: false, near: "", r: 20 });
// VR·우수야영장은 실제 근거가 있는 레코드만 조건에 포함한다.
const hasVerifiedVr = (c) => Boolean(vrUrl(c));
const hasExcellentBadge = (c) => Array.isArray(c.best) ? c.best.length > 0 : Boolean(c.best);
// t39 #41 계절·풍경·차박 조건(고캠핑 테마 th · 부대시설). 근거가 있으면 y, 테마 정보는 있는데 없으면 n, 정보 없으면 ?(아래 ‘확인 필요’).
// 보험(영업배상책임)은 목록 카탈로그에 값이 없어(고캠핑 등록 0곳) 조건으로 두지 않는다 — 상세 ‘보험’ 줄에만.
const COND_BOOL = {
  dump: ["덤프스테이션", (c) => (c.dump || (c.amenities ?? []).includes("덤프스테이션") ? "y" : "?")],
  vr: ["360° VR 뷰", (c) => (c.vr ? "y" : "n")],
  best: ["공인 우수야영장", (c) => (c.best?.length ? "y" : "n")],
  sun: ["일출 명소", (c) => (c.th?.includes("sunrise") ? "y" : c.th?.length ? "n" : "?")],
  leaf: ["단풍 명소", (c) => (c.th?.includes("autumn") ? "y" : c.th?.length ? "n" : "?")],
  spring: ["봄꽃", (c) => (c.th?.includes("spring") ? "y" : c.th?.length ? "n" : "?")],
  summer: ["여름 물놀이", (c) => (c.th?.includes("summer") ? "y" : c.th?.length ? "n" : "?")],
  heater: ["팬히터·난로 대여", (c) => (heaterRentalInfo(c) ? "y" : "n")],
};
S.cond = emptyCond();
const km2 = (a, b) => { const R = 6371, dLa = ((b.lat - a.lat) * Math.PI) / 180, dLo = ((b.lng - a.lng) * Math.PI) / 180; const x = Math.sin(dLa / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
// “파주 일대”: 그 시·군 캠핑장 좌표의 가운데에서 반경 r km
function nearCenter(name) {
  const q = String(name ?? "").trim().replace(/(시|군|구)$/, "");
  if (q.length < 2) return null;
  const pts = S.camps.filter((c) => c.lat && String(c.sigungu ?? "").replace(/(시|군|구)$/, "").startsWith(q));
  if (!pts.length) return null;
  return { lat: pts.reduce((a, c) => a + c.lat, 0) / pts.length, lng: pts.reduce((a, c) => a + c.lng, 0) / pts.length, label: pts[0].sigungu };
}
// 조건 판정은 세 갈래다(소유자 2026-10-19: “데이터가 없어서 걸러지는 건 안 좋다”).
//   y = 근거로 맞음 · ref = 법령 기준으로 맞다고 볼 수 있음(전기 있음 + W 미공지 → 관광진흥법 사이트당 600W) · ? = 정보 없음 · n = 근거로 안 맞음
// 정보 없음(?)은 결과에서 빼지 않고 아래쪽에 ‘확인 필요’로 남긴다. 지역·반경만 위치 사실이라 바로 거른다.
function condEval(c, k = S.cond, skip = null) {
  const st = {};
  if (skip !== "sido" && k.sido.length && !k.sido.includes(REGION_OF[sidoShort(c.sido)])) return null;
  if (skip !== "near" && k.near) { const ctr = k._ctr; if (!ctr || !c.lat || km2(ctr, c) > k.r) return null; }
  if (skip !== "kind" && k.kind.length) {
    const hasInfo = (c.types ?? []).length > 0 || (c.st ?? []).length > 0;
    st.kind = k.kind.some((x) => KIND[x]?.test(c)) ? "y" : (k.kind.length === 1 && k.kind[0] === "DAY") ? "n" : k.kind.includes("DAY") || !hasInfo ? "?" : "n";
  }
  if (skip !== "pet" && k.pet) st.pet = petOk(c) ? "y" : /불가/.test(c.pets ?? "") || noKeys(c).includes("NO_PET") ? "n" : "?";
  if (skip !== "w" && k.w) {
    const p = facts(c).power, w = wattsOf(c);
    if (k.w === 1) st.w = p?.ok ? "y" : p && p.ok === false ? "n" : "?";
    else if (w) st.w = w >= k.w ? "y" : "n";
    else if (p?.ok) st.w = k.w <= 600 ? "ref" : "?";
    else st.w = p && p.ok === false ? "n" : "?";
  }
  if (skip !== "size" && k.size) { const m = maxSide(c); st.size = m ? (m >= k.size ? "y" : "n") : "?"; }
  if (skip !== "fire" && k.fire) { const f = facts(c).fire?.kind; st.fire = f === "FIREWOOD_OK" ? "y" : f ? "n" : "?"; }
  if (skip !== "win" && k.win) st.win = c.win === 1 ? "y" : c.win === 0 || noKeys(c).includes("NO_WINTER") ? "n" : "?";
  if (skip !== "vr" && k.vr) st.vr = hasVerifiedVr(c) ? "y" : "n";
  if (skip !== "best" && k.best) st.best = hasExcellentBadge(c) ? "y" : "n";
  if (skip !== "movePark" && k.movePark) st.movePark = isMoveParking(c) ? "y" : "n";
  if (skip !== "floorStone" && k.floorStone) st.floorStone = (c.floors ?? []).some((f) => ["CRUSHED_STONE", "GRAVEL", "파"].includes(f[0])) ? "y" : "n";
  if (skip !== "floorDeck" && k.floorDeck) st.floorDeck = (c.floors ?? []).some((f) => ["DECK", "데"].includes(f[0])) ? "y" : "n";
  if (skip !== "floorGrass" && k.floorGrass) st.floorGrass = (c.floors ?? []).some((f) => ["GRASS", "잔"].includes(f[0])) ? "y" : "n";
  for (const [b, [, t]] of Object.entries(COND_BOOL)) if (skip !== b && k[b]) st[b] = t(c);
  if (skip !== "park" && k.park) {
    const o = facts(c).park?.ok;
    if (o === true) st.park = "y";
    else if (o === false || isMoveParking(c)) st.park = "n";
    else if (o === "part" || isPartMoveParking(c)) st.park = "?";
    else if (isAutoCamp(c)) st.park = "ref";
    else st.park = "?";
  }
  const vals = Object.values(st);
  if (vals.includes("n")) return null;
  return { st, unknown: vals.filter((v) => v === "?").length, ref: vals.filter((v) => v === "ref").length };
}
// strict(확인된 곳만)이면 정보 없음(?)도 뺀다. 법령 기준(ref)은 남긴다.
function condTest(c, k = S.cond, skip = null, strict = S.condStrict) {
  const r = condEval(c, k, skip);
  return Boolean(r) && (!strict || r.unknown === 0);
}
const COND_LABEL = { heater: "팬히터·난로 대여", dump: "덤프스테이션", vr: "360° VR 뷰", best: "공인 우수야영장", sun: "일출 명소", leaf: "단풍 명소", spring: "봄꽃", summer: "여름 물놀이", win: "겨울 운영", kind: "상품", pet: "반려견", w: "전기", size: "사이트 크기", fire: "장작", park: "텐트 옆 주차", movePark: "이동주차", floorStone: "파쇄석", floorDeck: "데크", floorGrass: "잔디" };
const condActive = (k = S.cond) => k.sido.length + k.kind.length + (k.pet ? 1 : 0) + (k.w ? 1 : 0) + (k.size ? 1 : 0) + (k.fire ? 1 : 0) + (k.park ? 1 : 0) + (k.movePark ? 1 : 0) + (k.floorStone ? 1 : 0) + (k.floorDeck ? 1 : 0) + (k.floorGrass ? 1 : 0) + (k.win ? 1 : 0) + (k.vr ? 1 : 0) + (k.best ? 1 : 0) + Object.keys(COND_BOOL).filter((b) => k[b]).length + (k.near ? 1 : 0);
function condChips(k = S.cond) {
  const out = [];
  if (k.near) out.push(["near", `${k._ctr?.label ?? k.near} ${k.r}km 안`]);
  for (const x of k.sido) out.push([`sido:${x}`, x]);
  for (const x of k.kind) out.push([`kind:${x}`, KIND[x]?.label ?? x]);
  if (k.pet) out.push(["pet", "반려견 동반"]);
  if (k.w) out.push(["w", W_OPTS.find(([v]) => v === k.w)?.[1] ?? ""]);
  if (k.size) out.push(["size", `사이트 ${k.size}m 이상`]);
  if (k.fire) out.push(["fire", "장작 가능"]);
  if (k.park) out.push(["park", "텐트 옆 주차"]);
  if (k.movePark) out.push(["movePark", "이동주차"]);
  if (k.floorStone) out.push(["floorStone", "파쇄석"]);
  if (k.floorDeck) out.push(["floorDeck", "데크"]);
  if (k.floorGrass) out.push(["floorGrass", "잔디"]);
  if (k.win) out.push(["win", "겨울 운영"]);
  if (k.vr) out.push(["vr", "360° VR 뷰"]);
  if (k.best) out.push(["best", "공인 우수야영장"]);
  for (const [b, [l]] of Object.entries(COND_BOOL)) if (k[b]) out.push([b, l]);
  return out;
}
function condBadgeRow() {
  return condChips().map(([k, label]) => `<button type="button" class="cond-pill" data-cond-x="${esc(k)}">${esc(label)}<span aria-hidden="true">×</span></button>`).join("");
}
function condSummary() { const ch = condChips(); return ch.length ? (ch.length > 2 ? `${ch[0][1]} · ${ch[1][1]} 외 ${ch.length - 2}` : ch.map((x) => x[1]).join(" · ")) : "조건 추가"; }
function condToParams(p, k = S.cond) {
  if (k.sido.length) p.set("sido", k.sido.join(","));
  if (k.kind.length) p.set("kind", k.kind.join(","));
  if (k.pet) p.set("pet", "1");
  if (k.w) p.set("w", String(k.w));
  if (k.size) p.set("size", String(k.size));
  if (k.fire) p.set("fire", "1");
  if (k.park) p.set("park", "1");
  if (k.movePark) p.set("movePark", "1");
  if (k.floorStone) p.set("floorStone", "1");
  if (k.floorDeck) p.set("floorDeck", "1");
  if (k.floorGrass) p.set("floorGrass", "1");
  if (k.win) p.set("win", "1");
  if (k.vr) p.set("vr", "1");
  if (k.best) p.set("best", "1");
  for (const b of Object.keys(COND_BOOL)) if (k[b]) p.set(b, "1");
  if (k.near) { p.set("near", k.near); p.set("r", String(k.r)); }
  if (S.feeBand) p.set("fee", S.feeBand);
  if (S.stype) p.set("stype", S.stype);
  if (S.condStrict) p.set("strict", "1");
}
function condFromParams(q) {
  const k = emptyCond(), list = (n) => (q.get(n) ?? "").split(",").filter(Boolean);
  k.sido = normalizeAreaKeys(list("sido"));
  k.kind = list("kind").filter((x) => KIND[x]);
  k.pet = q.get("pet") === "1"; k.fire = q.get("fire") === "1"; k.park = q.get("park") === "1"; k.win = q.get("win") === "1"; k.vr = q.get("vr") === "1"; k.best = q.get("best") === "1";
  k.movePark = q.get("movePark") === "1"; k.floorStone = q.get("floorStone") === "1"; k.floorDeck = q.get("floorDeck") === "1"; k.floorGrass = q.get("floorGrass") === "1";
  for (const b of Object.keys(COND_BOOL)) k[b] = q.get(b) === "1";
  k.w = W_OPTS.some(([v]) => v === Number(q.get("w"))) ? Number(q.get("w")) : 0;
  k.size = SIZE_OPTS.some(([v]) => v === Number(q.get("size"))) ? Number(q.get("size")) : 0;
  k.near = (q.get("near") ?? "").slice(0, 20); k.r = R_OPTS.includes(Number(q.get("r"))) ? Number(q.get("r")) : 20;
  k._ctr = k.near ? nearCenter(k.near) : null;
  return k;
}
// 조건 시트: 고르는 동안 각 선택지 옆에 “지금 다른 조건과 겹치는 곳 수”를 보인다.
function condSheet() {
  let dlg = $("#cond-dialog");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "sheet cond-sheet"; dlg.id = "cond-dialog"; dlg.setAttribute("aria-labelledby", "cond-title");
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) { dlg.close(); return; }
      const b = e.target.closest("[data-c]");
      if (!b) return;
      const [key, val] = b.dataset.c.split(":"), k = S.condDraft;
      if (key === "sido" || key === "kind") k[key] = k[key].includes(val) ? k[key].filter((x) => x !== val) : [...k[key], val];
      else if (key === "pet" || key === "fire" || key === "park" || key === "win" || key === "vr" || key === "best" || key in COND_BOOL) k[key] = !k[key];
      else if (key === "w" || key === "size" || key === "r") k[key] = Number(val);
      else if (key === "fee") S.feeDraft = S.feeDraft === val ? "" : val;
      else if (key === "strict") S.strictDraft = !S.strictDraft;
      else if (key === "reset") { S.condDraft = emptyCond(); S.feeDraft = ""; S.strictDraft = false; }
      else if (key === "apply") { S.cond = S.condDraft; S.feeBand = S.feeDraft; S.condStrict = S.strictDraft; store.set("mc-feeband", S.feeBand); dlg.close(); S.onCondApply?.(); return; }
      else if (key === "close") { dlg.close(); return; }
      paintCondSheet();
    });
    dlg.addEventListener("input", (e) => { if (e.target.matches("[data-near]")) { S.condDraft.near = e.target.value.trim(); S.condDraft._ctr = nearCenter(S.condDraft.near); clearTimeout(S._nt); S._nt = setTimeout(() => { S._nearFocus = true; paintCondSheet(); S._nearFocus = false; }, 350); } });
  }
  S.condDraft = { ...S.cond, sido: [...S.cond.sido], kind: [...S.cond.kind] };
  S.feeDraft = S.feeBand ?? "";
  S.strictDraft = Boolean(S.condStrict);
  paintCondSheet();
  ldsShowSheet(dlg);
}
function paintCondSheet() {
  const dlg = $("#cond-dialog"), k = S.condDraft;
  const base = S.camps;
  const feeOk = (c, fb) => {
    const mn = campFeeMin(c), mx = campFeeMax(c);
    if (!fb) return true;
    if (fb === "u3") return Boolean(mn && mn <= 30000);
    if (fb === "3to5") return Boolean(mn && mn <= 50000 && (mx == null || mx >= 30000));
    if (fb === "5to7") return Boolean(mn && mn <= 70000 && (mx == null || mx >= 50000));
    if (fb === "7to10") return Boolean(mn && mn <= 100000 && (mx == null || mx >= 70000));
    if (fb === "10to20") return Boolean(mn && mn <= 200000 && (mx == null || mx >= 100000));
    if (fb === "o20") return Boolean(mn && (mn >= 200000 || (mx && mx >= 200000)));
    return Boolean(mn && (mn >= 70000 || (mx && mx >= 70000)));
  };
  const strict = S.strictDraft;
  // ‘N곳 보기’와 칩 옆 숫자도 지도·홈에서 켠 빠른 칩(전기·장작·반려견 등)을 함께 반영한다.
  // 예전에는 조건 시트 값만 세어 빠른 칩을 켜고 시트를 열면 전체 개수처럼 보였다(2026-12-11 사용성 검수).
  const pool = (skip) => base.filter((c) => condTest(c, k, skip, strict) && [...S.quick].every((qk) => QUICK[qk].test(c)) && (skip === "fee" || feeOk(c, S.feeDraft)));
  const count = (skip, test) => pool(skip).reduce((n, c) => n + (test(c) ? 1 : 0), 0);
  // 선택지 숫자: 근거로 맞는 곳(법령 기준 포함) + 정보 없어 함께 보일 곳(+n, ‘확인된 곳만’이면 0)
  const tally = (key, val) => {
    const k2 = { ...k, [key]: val }; let y = 0, u = 0;
    for (const c of pool(key)) { const r = condEval(c, k2); if (!r) continue; const v = r.st[key]; if (v === "?") u++; else y++; }
    return [y, strict ? 0 : u];
  };
  const chip = (key, val, label, on, n) => {
    const [y, u] = Array.isArray(n) ? n : [n, 0];
    return `<button type="button" class="chip" data-c="${key}:${val}" aria-pressed="${on}"${n != null && y + u === 0 && !on ? " disabled" : ""}>${esc(label)}${n != null ? ` <i>${fmt(y)}${u ? `<em>+${fmt(u)}</em>` : ""}</i>` : ""}</button>`;
  };
  const all = pool(null), total = all.length, sure = all.filter((c) => condEval(c, k)?.unknown === 0).length;
  const pSido = pool("sido");
  dlg.innerHTML = `<div class="sheet-in cond-in">
    <div class="sheet-head"><h2 id="cond-title">조건으로 찾기</h2><button type="button" class="icon-btn sheet-close" data-c="close" aria-label="닫기">${ic("close")}</button></div>
    <div class="cond-body">
      <section><h3>지역</h3><div class="cond-chips">${REGION_GROUPS.map(([x, label]) => chip("sido", x, label, k.sido.includes(x), pSido.filter((c) => REGION_OF[sidoShort(c.sido)] === x).length)).join("")}</div></section>
      <section><h3>출발지에서 내비 시간</h3><div class="cond-chips drive-chips">${originPicker("in-sheet")}</div><div class="cond-chips drive-chips">${DRIVES.map(([h, l]) => `<button type="button" class="chip" data-drive="${h}" aria-pressed="${S.drive === h}"${!S.origin && h ? " disabled" : ""}>${h ? `${l} 안` : l}</button>`).join("")}</div></section>
      <section><h3>주변으로</h3><div class="cond-near"><input type="search" data-near value="${esc(k.near)}" placeholder="예: 파주, 가평, 양평" aria-label="시·군 이름" autocomplete="off">${R_OPTS.map((r) => chip("r", r, `${r}km`, k.r === r)).join("")}</div>${k.near ? `<p class="cond-hint">${k._ctr ? `${esc(k._ctr.label)} 가운데에서 ${k.r}km 안` : "그 이름의 시·군을 찾지 못했어요"}</p>` : ""}</section>
      <section><h3>상품·이용</h3><div class="cond-chips">${KINDS.map(([x, l]) => {
        const ch = chip("kind", x, l, k.kind.includes(x), tally("kind", [x]));
        if (x === "AUTO") return `<span class="chip-with-info">${ch}${tip(AUTOCAMP_INFO_HTML, "오토캠핑이란?")}</span>`;
        return ch;
      }).join("")}</div></section>
      <section><h3>반려견</h3><div class="cond-chips">${chip("pet", 1, "동반 가능", k.pet, tally("pet", true))}</div></section>
      <section><h3>전기</h3><div class="cond-chips">${W_OPTS.map(([v, l]) => chip("w", v, l, k.w === v, v ? tally("w", v) : null)).join("")}</div></section>
      <section><h3>사이트 크기</h3><div class="cond-chips">${SIZE_OPTS.map(([v, l]) => chip("size", v, l, k.size === v, v ? tally("size", v) : null)).join("")}</div></section>
      <section><h3>계절·풍경</h3><div class="cond-chips">${chip("win", 1, "겨울 운영", k.win, tally("win", true))}${chip("heater", 1, "팬히터·난로 대여", k.heater, tally("heater", true))}${["spring", "summer", "leaf", "sun"].map((b) => chip(b, 1, COND_BOOL[b][0], k[b], tally(b, true))).join("")}</div></section>
      <section><h3>시설·인프라</h3><div class="cond-chips">${chip("fire", 1, "장작 가능", k.fire, tally("fire", true))}${chip("park", 1, "텐트 옆 주차", k.park, tally("park", true))}${chip("movePark", 1, "이동주차", k.movePark, tally("movePark", true))}${chip("dump", 1, "덤프스테이션", k.dump, tally("dump", true))}${chip("vr", 1, "360° VR 뷰", k.vr, tally("vr", true))}${chip("best", 1, "공인 우수야영장", k.best, tally("best", true))}</div></section>
      <section><h3>바닥 재질</h3><div class="cond-chips">${chip("floorStone", 1, "파쇄석", k.floorStone, tally("floorStone", true))}${chip("floorDeck", 1, "데크", k.floorDeck, tally("floorDeck", true))}${chip("floorGrass", 1, "잔디", k.floorGrass, tally("floorGrass", true))}</div></section>
      <section><h3>요금</h3><div class="cond-chips">${[["u3", "~3만원"], ["3to5", "3~5만원"], ["5to7", "5~7만원"], ["7to10", "7만원~10만원"], ["10to20", "10만원~20만원"], ["o20", "20만원+"]].map(([v, l]) => chip("fee", v, l, S.feeDraft === v, count("fee", (c) => feeOk(c, v)))).join("")}</div></section>
    </div>
    <p class="cond-legend"><button type="button" class="link" data-c="strict">${strict ? "정보 없는 곳도 함께 보기" : "확인된 곳만 보기"}</button></p>
    <div class="cond-foot"><button type="button" class="btn ghost" data-c="reset">초기화</button><button type="button" class="btn primary wide" data-c="apply">${fmt(total)}곳 보기${total !== sure ? ` <small>(확인 ${fmt(sure)})</small>` : ""}</button></div>
  </div>`;
  // 반경 입력 중에 다시 그리면 커서를 잃지 않게 되돌린다.
  if (S._nearFocus) { const inp = $("[data-near]", dlg); inp?.focus(); inp?.setSelectionRange(inp.value.length, inp.value.length); }
}
// 히어로 아래 바로 쓰는 예시 조건(소유자 예시를 그대로 버튼으로)
const PRESETS = [
  ["반려견 동반", { pet: true }], ["1,100W 이상 전기", { w: 1100 }], ["사이트 8m 이상", { size: 8 }],
  ["글램핑·카라반", { kind: ["GLAMPING", "CARAVAN"] }], ["당일 캠크닉", { kind: ["DAY"] }], ["장작 불멍", { fire: true }],
];

// ── 화면: 목록(히어로 검색 결과) ────
// 주소: #/list?area=강원&q=가평&d=2026-10-25. 히어로의 ‘찾기’가 이 화면으로 옮겨 온다(소유자 2026-10-19).
// 한 줄 가로 행: 왼쪽 썸네일, 오른쪽 요금·입퇴실·매너타임·전기·주차·장작·반려견·사이트·주변·후기·날짜 상태.
const LIST_PAGE = 30;
const ymdKst = (t) => new Date(t).toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
const mdKst = (s) => new Date(s).toLocaleDateString("ko-KR", { month: "numeric", day: "numeric", timeZone: "Asia/Seoul" }).replace(/\.\s?/g, "/").replace(/\/$/, "");
const THANKQ_VIEW = (cseq, d) => `https://m.thankqcamping.com/resv/view.hbb?cseq=${encodeURIComponent(cseq)}${d ? `&res_dt=${d.replaceAll("-", "")}` : ""}`;
function listParams() {
  const q = new URLSearchParams(curHash().split("?")[1] ?? "");
  const areas = normalizeAreaKeys(q.get("area"));
  return { area: areas.length === 1 ? areas[0] : "all", areas, q: q.get("q") ?? "", cond: condFromParams(q), fee: q.get("fee") ?? "", stype: q.get("stype") ?? "" };
}
function listHash({ area = S.area, areas = regionKeys(), q = S.q } = {}) {
  const p = new URLSearchParams();
  const keys = normalizeAreaKeys(areas?.length ? areas : area);
  if (keys.length) p.set("area", keys.join(","));
  if (q) p.set("q", q);
  condToParams(p);
  const s = p.toString();
  return `#/list${s ? `?${s}` : ""}`;
}
function listResults(p) {
  const shown = S.camps.filter((c) => (!c.du || S.q || S.cond.kind.includes("DAY")) && matches(c) && condTest(c)).map((c) => ({ c, ce: condEval(c) }));
  const fee = (c) => campFeeMin(c) ?? Infinity;
  if (S.listSort === "fee") shown.sort((a, b) => fee(a.c) - fee(b.c) || rich(b.c) - rich(a.c));
  else if (S.listSort === "name") shown.sort((a, b) => nameOf(a.c).name.localeCompare(nameOf(b.c).name, "ko"));
  // 조건이 근거로 맞는 곳 → 법령 기준으로 맞는 곳 → 정보 없어 확인 필요한 곳 순, 그 안에서 정보량(+오픈 임박·운영 중 가점)
  else {
    const openBonus = (c) => openingOf(c) ? 10 : 0;
    shown.sort((a, b) => (a.ce?.unknown ?? 0) - (b.ce?.unknown ?? 0) || (a.ce?.ref ?? 0) - (b.ce?.ref ?? 0) || (rich(b.c) + openBonus(b.c)) - (rich(a.c) + openBonus(a.c)));
  }
  // 거리순을 제외한 모든 목록은 공통 품질 순서를 적용한다.
  const byCamp = new Map(shown.map((x) => [x.c, x]));
  return { shown: qualityOrder(shown.map((x) => x.c), { distance: S.listSort === "near", explicit: S.listSort === "fee" || S.listSort === "name" }).map((c) => byCamp.get(c)) };
}
// 켜진 조건이 이 캠핑장에서 어떻게 맞는지: ✓ 근거 · 법정 기준 · 확인 필요
function condLine(c, ce) {
  if (!ce || !Object.keys(ce.st).length) return "";
  // 상품 조건이 숙박 상품뿐이고 맞으면(y) 카드의 숙박 배지가 이미 보여 주므로 다시 쓰지 않는다(중복 금지).
  const st = Object.fromEntries(Object.entries(ce.st).filter(([k, v]) => !(k === "kind" && v === "y" && S.cond.kind.every((x) => STAY_KEYS.has(x)))));
  if (!Object.keys(st).length) return "";
  const txt = { kind: () => S.cond.kind.map((x) => KIND[x]?.label).join("·"), pet: () => "반려견", w: () => (S.cond.w === 1 ? "전기" : `전기 ${fmt(S.cond.w)}W+`), size: () => `사이트 ${S.cond.size}m+`, fire: () => "장작", park: () => "텐트 옆 주차", win: () => "겨울 운영", ...Object.fromEntries(Object.entries(COND_BOOL).map(([b, [l]]) => [b, () => l])) };
  return `<p class="lrow-cond">${Object.entries(st).map(([k, v]) => `<span class="cs cs-${v === "?" ? "unk" : v}">${v === "y" ? ic("check") : ""}${esc(txt[k]())}${v === "ref" ? " · 법정 기준 600W" : v === "?" ? " · 확인 필요" : ""}</span>`).join("")}</p>`;
}
function listRow({ c, ce }, i = 0) {
  const isWinterClosed = isWinterClosedCamp(c);
  const isClosed = isWinterClosed;
  const { tag } = nameOf(c), o = openingOf(c), main = bookingChannels(c)[0];
  const href = `${APP_BASE}place/${encodeURIComponent(c.id)}`;
  const actMaps = c.lat && c.lng ? `<button type="button" class="c-act-btn" data-rv="${c.lat},${c.lng}" data-rv-name="${esc(nameOf(c).name)}" title="카카오 로드뷰 보기" aria-label="로드뷰">${ic("roadview")}</button><a class="c-act-btn" href="${esc(mapLink(nameOf(c).name, c.lat, c.lng))}" target="_blank" rel="noopener" title="카카오 지도에서 보기" aria-label="지도">${ic("map")}</a>` : "";
  const cta = main ? reserveSplit(c, { inline: true, lazy: true }) : c.tel ? `<a class="btn primary" href="tel:${esc(c.tel)}">${ic("phone")}전화 문의</a>` : "";
  const rvs = c.rv && (c.rv.p?.length || c.rv.c?.length || c.rv.n > 0) ? `<div class="card-group card-group-reviews"><div class="card-reviews">${cardReviewPills(c.rv, c)}</div></div>` : "";
  return `<article class="card card-horizontal lrow${isClosed ? " is-closed" : ""}" data-id="${esc(c.id)}"><a class="card-hit" href="${href}" draggable="false" aria-label="${esc(nameOf(c).name)} 자세히"></a><div class="card-media">${carousel(c, { eager: i < 3 })}${isClosed ? `<span class="sig closed">${ic("clock")}운영종료</span>` : o ? `<span class="sig">${ic("clock")}${esc(o.txt)}</span>` : ""}<span class="bdgs">${badges(c, 3, 2, { rows: true, theme: S.theme })}</span></div><div class="card-body"><div class="card-group card-group-head"><div class="name-row"><h3 class="card-name">${esc(nameOf(c).name)}</h3>${heartBtn(c)}</div><div class="card-meta-row"><p class="card-meta">${ic("pin")}<span class="card-meta-txt">${esc(region(c))}${driveMin(c) != null ? ` · 내비 ${driveText(driveMin(c))}` : ""}${tag ? ` · ${esc(tag)}` : ""}${!c.st?.length && typeLine(c) ? ` · ${esc(typeLine(c))}` : ""}</span></p><div class="card-meta-actions">${actMaps}</div></div></div>${condLine(c, ce)}<div class="card-group card-group-types">${typeRow(c).html}</div><div class="card-group card-group-spec">${rowsHtmlHorizontal(c)}</div>${rvs}${cta ? `<div class="card-cta">${cta}</div>` : ""}</div></article>`;
}

/** 지역·사이트·요금 필터 모듈 (목록·메인 공통). prefix로 data-attr 구분. */
function filterModules({ areaAttr = "data-area", stypeAttr = "data-stype", feeAttr = "data-fee-band", areaPressed = (k) => regionSelected(k), stypePressed = (k) => S.stype === k, feePressed = (k) => (S.feeBand ?? "") === k } = {}) {
  const areaChips = AREAS.map(([k, l]) => `<button type="button" class="chip" ${areaAttr}="${k}" aria-pressed="${areaPressed(k)}">${l}</button>`).join("");
  const typeChips = KINDS
    .map(([k, l, test, i]) => {
      const n = countOf(test);
      if (!n) return "";
      const btn = `<button type="button" class="chip type-chip" ${stypeAttr}="${k}" aria-pressed="${stypePressed(k)}">${ic(i)}${l} <i>${fmt(n)}</i></button>`;
      if (k === "AUTO") return `<span class="chip-with-info">${btn}${tip(AUTOCAMP_INFO_HTML, "오토캠핑이란?")}</span>`;
      return btn;
    }).join("");
  const fee = (k, l) => `<button type="button" class="chip fee-chip" ${feeAttr}="${k}" aria-pressed="${feePressed(k)}">${l}</button>`;
  return `<div class="filter-mod" aria-label="지역"><span class="fee-band-lbl">지역</span><div class="rail chips">${areaChips}</div></div>
    <div class="filter-mod" aria-label="사이트"><span class="fee-band-lbl">사이트</span><div class="rail chips"><button type="button" class="chip" ${stypeAttr}="" aria-pressed="${!S.stype}">전체</button>${typeChips}</div></div>
    <div class="filter-mod" aria-label="출발지에서 이동 시간"><span class="fee-band-lbl">출발</span><div class="rail chips drive-chips">${originPicker()}<span class="chip-sep" aria-hidden="true"></span>${DRIVES.map(([h, l]) => `<button type="button" class="chip" data-drive="${h}" aria-pressed="${S.drive === h}"${!S.origin && h ? " disabled" : ""}>${h ? `${l} 안` : l}</button>`).join("")}</div></div>
    <div class="filter-mod" aria-label="요금"><span class="fee-band-lbl">요금</span><div class="rail chips fee-bands">${fee("", "전체")}${fee("u3", "~3만원")}${fee("3to5", "3~5만원")}${fee("5to7", "5~7만원")}${fee("7to10", "7만원~10만원")}${fee("10to20", "10만원~20만원")}${fee("o20", "20만원+")}</div></div>`;
}

// 모바일 목록(≤760px)은 지역·사이트·요금 칩 줄을 접고 ‘조건’ 버튼(조건 시트) 하나만 둔다(소유자 2026-10-21, ux-proposals #3).
// 접힌 칩 줄에서 고른 값(지역 묶음·사이트 형태·요금)은 지울 수 있는 알약으로만 보인다(PC는 칩 줄에 이미 보이므로 숨김 = 중복 없음).
function listMobilePills() {
  const out = [];
  const areas = regionKeys();
  if (areas.length && !S.cond.sido.length) out.push(`<button type="button" class="cond-pill m-only" data-list-area-k="all" aria-label="${esc(areas.join(" · "))} 지우기">${esc(areas.join(" · "))}<span aria-hidden="true">×</span></button>`);
  const st = S.stype && STYPES.find(([k]) => k === S.stype);
  if (st) out.push(`<button type="button" class="cond-pill m-only" data-list-stype="" aria-label="${esc(st[1])} 지우기">${esc(st[1])}<span aria-hidden="true">×</span></button>`);
  const FEE_L = { u3: "~3만원", "3to5": "3~5만원", "5to7": "5~7만원", "7to10": "7만원~10만원", "10to20": "10만원~20만원", o20: "20만원+", o7: "7만원+" };
  if (S.feeBand && FEE_L[S.feeBand]) out.push(`<button type="button" class="cond-pill" data-fee-band="" aria-label="요금 ${esc(FEE_L[S.feeBand])} 지우기">${esc(FEE_L[S.feeBand])}<span aria-hidden="true">×</span></button>`);
  return out.join("");
}
function listView() {
  const p = listParams();
  setRegionKeys(p.cond.sido.length ? [] : p.areas); S.q = p.q;
  S.cond = p.cond; if (["u3", "3to5", "5to7", "7to10", "10to20", "o20", "o7", ""].includes(p.fee)) S.feeBand = p.fee;
  S.condStrict = new URLSearchParams(curHash().split("?")[1] ?? "").get("strict") === "1";
  // 목록 화면에 보이는 조건만 결과를 바꾼다.
  S.theme = null; S.quick.clear();
  S.stype = p.stype || "";
  return `<section class="list-page">
    <div class="list-head">
      <a class="link list-back" href="${APP_BASE}">${ic("left")}처음으로</a>
      ${commonFinderForm({ formAttr: "data-list-search", isList: true })}
      <div class="filter-zone list-filters">
        ${filterModules({
          areaAttr: "data-list-area-k",
          stypeAttr: "data-list-stype",
          feeAttr: "data-fee-band",
          areaPressed: (k) => regionSelected(k) && !S.cond.sido.length,
        })}
      </div>
      <div class="list-tools">
        <span class="list-result" data-list-count>검색된 결과</span>
        <div class="list-tools-right">
          <label class="list-sort" aria-label="정렬"><select data-list-sort>
            <option value=""${!S.listSort ? " selected" : ""}>추천순</option>
            <option value="fee"${S.listSort === "fee" ? " selected" : ""}>저렴한순</option>
            <option value="name"${S.listSort === "name" ? " selected" : ""}>이름순</option>
          </select></label>
          <span class="cond-pills" data-cond-pills>${condBadgeRow()}${listMobilePills()}</span>
          <button type="button" class="chip cond-open" data-open-cond>${ic("list")}조건${condActive() ? ` <i>${condActive()}</i>` : ""}</button>
        </div>
      </div>
    </div>
    <div class="lrows" data-lrows></div>
    <div class="more-wrap"><button class="btn ghost" type="button" data-list-more>더 보기</button></div>
  </section>`;
}
// 2단계: 0건일 때 무엇을 하면 되는지 알려 준다. 이름 검색이면 검색어 기준, 아니면 조건 기준으로 안내한다.
function emptyHint() {
  if (S.q) return `“${esc(S.q)}” 검색 결과가 없어요. 이름의 일부만 입력하거나 시·군 이름으로 찾아보세요.`;
  return "조건에 맞는 곳이 없어요. 추가한 조건을 하나씩 빼거나 지역을 넓혀 보세요.";
}
// 목록 ‘검색된 결과 N건’의 기준: 숙박 캠핑장만 센다. 당일 나들이는 이름으로 찾거나
// ‘당일 캠크닉’ 조건을 고르면 함께 보인다.
const LIST_COUNT_INFO_HTML = `<b>이 숫자의 기준</b><span>숙박 캠핑장만 센 수예요. 당일 나들이는 이름으로 찾거나 ‘당일 캠크닉’ 조건을 고르면 함께 보여요.</span>`;
function renderList({ reset = true } = {}) {
  const box = $("[data-lrows]");
  if (!box) return;
  const { shown } = listResults(listParams());
  if (reset) { S.listN = LIST_PAGE; box.innerHTML = ""; }
  const from = box.children.length, to = Math.min(S.listN, shown.length);
  box.insertAdjacentHTML("beforeend", shown.slice(from, to).map((x, i) => listRow(x, from + i)).join("") || (reset ? `<p class="empty">${emptyHint()}</p>` : ""));
  const rc = $("[data-list-count]"); if (rc) rc.innerHTML = `검색된 결과 ${fmt(shown.length)}건 ${tip(LIST_COUNT_INFO_HTML, "이 숫자의 기준")}`;
  if (S.q) logEvent(shown.length ? "search" : "search_zero", { q: S.q, once: `s:${S.q}:${shown.length ? 1 : 0}` });
  const cp = $("[data-cond-pills]"); if (cp) cp.innerHTML = condBadgeRow() + (curHash().startsWith("#/list") ? listMobilePills() : "");
  $$("[data-cond-label]").forEach((x) => (x.textContent = condSummary()));
  $("[data-list-more]").hidden = to >= shown.length;
  initCarousels(box);
}
function bindList() {
  renderList();
  const v = $("#view");
  const go = () => { const h = listHash(); if (curHash() !== h) nav(h); else renderList(); };
  S.onCondApply = go;
  const onSubmit = (e) => { const f = e.target.closest("[data-list-search]"); if (!f) return; e.preventDefault(); S.q = f.q.value.trim(); go(); };
  const onClick = (e) => {
    const a = e.target.closest("[data-list-area-k]");
    if (a) { setRegionKeys(a.dataset.listAreaK === "all" ? [] : toggleRegion(a.dataset.listAreaK)); S.cond.sido = []; go(); return; }
    const st = e.target.closest("[data-list-stype]");
    if (st) { S.stype = st.dataset.listStype || ""; go(); return; }
    const x = e.target.closest("[data-cond-x]");
    if (x) { const [key, val] = x.dataset.condX.split(":"); if (val) S.cond[key] = S.cond[key].filter((v) => v !== val); else if (key === "near") S.cond.near = ""; else S.cond[key] = typeof S.cond[key] === "boolean" ? false : 0; go(); return; }
    const fb = e.target.closest("[data-fee-band]");
    if (fb) { S.feeBand = fb.dataset.feeBand || ""; go(); return; }
    if (e.target.closest("[data-strict]")) { S.condStrict = !S.condStrict; go(); return; }
    if (e.target.closest("[data-list-more]")) { S.listN += LIST_PAGE; renderList({ reset: false }); }
  };
  const onChange = (e) => { if (e.target.matches("[data-list-sort]")) { S.listSort = e.target.value; renderList(); } };
  v.addEventListener("submit", onSubmit); v.addEventListener("click", onClick); v.addEventListener("change", onChange);
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting && !$("[data-list-more]").hidden) { S.listN += LIST_PAGE; renderList({ reset: false }); } }, { rootMargin: "800px" });
  io.observe($(".list-page .more-wrap"));
  initDraggableRails($(".list-page"));
  cleanup.push(() => { io.disconnect(); v.removeEventListener("submit", onSubmit); v.removeEventListener("click", onClick); v.removeEventListener("change", onChange); });
}

// ── 화면: 테마 모음 ────
function themesView() {
  const cards = THEMES.map(([key, label, test]) => {
    const closed = key === "WATER_PLAY";
    return `<a class="theme-card${closed ? " is-closed" : ""}" href="${APP_BASE}theme/${encodeURIComponent(key)}" draggable="false"><img data-lds-blur src="${themeImg(key)}" alt="${esc(label)}" loading="lazy" draggable="false" referrerpolicy="no-referrer" onerror="this.style.display='none';">${closed ? '<span class="theme-closed-badge">운영종료</span>' : ""}<span><b>${thIc(key)}${esc(label)}</b><i>${fmt(countOf(test))}곳</i></span></a>`;
  }).join("");

  return `<section class="themes-page"><header class="themes-head shell"><h1>캠핑 테마별 <em>캠핑장 찾기</em></h1><p class="sec-sub">원하는 캠핑 스타일과 분위기부터 골라보세요.</p></header><div class="themes-grid shell">${cards}</div></section>`;
}

// ── 화면: 시·도 / 시·군·구 랜딩(t39 #40) ────
// /region/경기도, /region/경기도/가평군 — 그 지역 캠핑장 목록(카드 양식은 테마 화면과 같음) + 아래 시·군·구 바로가기.
// 검색·공유용 정적 미리보기 페이지는 scripts/publish-explorer-pages.mjs가 같은 주소에 만든다.
const regionHref = (sido, sgg) => `${APP_BASE}region/${encodeURIComponent(sido)}/${sgg ? `${encodeURIComponent(sgg)}/` : ""}`; // 끝 ‘/’: 정적 페이지로 바로(301 없이)
// 시·도는 짧은 이름(경기·서울…)으로 맞춘다: /region/경기도 도 /region/경기 와 같은 화면.
const regionPool = (sido, sgg) => { const sd = sidoShort(sido); return S.camps.filter((c) => sidoShort(c.sido) === sd && (!sgg || c.sigungu === sgg) && !c.du && coreBrowseEligible(c)); };
/** UTF-8 바이트를 Latin-1로 잘못 읽은 글자(“ê²½”)면 되돌린다. 아니면 그대로. */
function fixMojibake(x) {
  const t = String(x ?? "");
  if (!/[\u00c0-\u00ff][\u0080-\u00bf]/.test(t) || /[\uac00-\ud7a3]/.test(t)) return t;
  try { return decodeURIComponent(escape(t)); } catch { return t; }
}
function regionView(sido, sgg) {
  const all = regionPool(sido, "");
  const list = sgg ? all.filter((c) => c.sigungu === sgg) : all;
  const counts = new Map();
  for (const c of all) if (c.sigungu) counts.set(c.sigungu, (counts.get(c.sigungu) ?? 0) + 1);
  const subs = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"));
  sido = sidoShort(sido);
  const title = sgg ? `${sido} ${sgg}` : sido;
  if (!all.length) return `<section class="cmp-page region-page"><div class="sec-head big"><h1>${esc(title || "지역")} <em>캠핑장</em></h1></div><div class="empty">${ic("pin")}<b>이 지역에 등록된 캠핑장이 없어요</b><a class="btn ghost" href="${APP_BASE}list">캠핑장 찾기</a></div></section>`;
  return `<section class="cmp-page region-page" aria-labelledby="rg-title">
    <div class="sec-head big"><div><h1 id="rg-title">${esc(title)} <em>캠핑장</em></h1>
      <p class="sec-sub">${sgg ? `<a class="link" href="${regionHref(sido)}">${esc(sido)}</a> · ` : ""}<b>${fmt(list.length)}곳</b> · 사진·정보가 많은 곳부터</p></div></div>
    <div class="rail chips region-subs" aria-label="시·군·구">
      <a class="chip" href="${regionHref(sido)}" aria-pressed="${!sgg}">전체 ${fmt(all.length)}</a>
      ${subs.map(([k, n]) => `<a class="chip" href="${regionHref(sido, k)}" aria-pressed="${k === sgg}">${esc(k)} ${fmt(n)}</a>`).join("")}
    </div>
    <div class="grid" data-region-grid></div>
    <div class="more-wrap"><button class="btn ghost" type="button" data-region-more>더 보기</button></div>
  </section>`;
}
function bindRegion(sido, sgg) {
  sido = sidoShort(sido);
  const list = qualityOrder(regionPool(sido, sgg).sort((a, b) => rich(b) - rich(a)));
  let n = 24;
  const grid = $("[data-region-grid]"), more = $("[data-region-more]");
  if (!grid) return;
  const draw = () => {
    grid.innerHTML = list.slice(0, n).map((c, i) => card(c, i < 4 ? i : 9)).join("");
    initCarousels(grid);
    if (more) more.hidden = n >= list.length;
  };
  more?.addEventListener("click", () => { n += 24; draw(); });
  draw();
  document.title = `${sgg ? `${sido} ${sgg}` : sido} 캠핑장 ${fmt(list.length)}곳 · 렛츠 캠핑`;
  cleanup.push(() => { document.title = "렛츠 캠핑 · 취향대로 찾아 떠나는 전국 캠핑장"; });
}

// 가까운순 기준 위치 고르기(t45u): 내 위치(GPS) 또는 시·군·구/주소 검색(카카오 장소 검색, 안 되면 수집 데이터의 시·군 중심).
function nearSheet(onPick) {
  let dlg = $("#near-dialog");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "sheet near-sheet"; dlg.id = "near-dialog"; dlg.setAttribute("aria-labelledby", "near-title");
    document.body.append(dlg);
  }
  const sggs = [...new Set(S.camps.map((c) => `${sidoShort(c.sido)} ${c.sigungu ?? ""}`.trim()).filter((x) => / /.test(x)))].sort((a, b) => a.localeCompare(b, "ko"));
  const pick = (pt) => { nearPt = pt; store.set("mc-near-pt", pt); dlg.close(); toast(`${pt.label} 기준으로 가까운 순이에요`); onPick?.(); };
  const paint = (q = "", found = []) => {
    const loc = q ? sggs.filter((x) => x.replace(/\s/g, "").includes(q.replace(/\s/g, ""))).slice(0, 8) : [];
    dlg.innerHTML = `<div class="sheet-in near-in">
      <div class="sheet-head"><h2 id="near-title">어디서 가까운 순으로 볼까요</h2><button type="button" class="icon-btn sheet-close" data-n="close" aria-label="닫기">${ic("close")}</button></div>
      <button type="button" class="btn near-here" data-n="here">${ic("pin")}내 위치 사용</button>
      <label class="near-q">${ic("search")}<input type="search" data-near-q value="${esc(q)}" placeholder="시·군·구 또는 주소 (예: 수원, 가평)" autocomplete="off" enterkeyhint="search"></label>
      <div class="near-list">
        ${found.map((f, i) => `<button type="button" class="near-opt" data-n="k:${i}">${ic("pin")}<span><b>${esc(f.label)}</b><small>${esc(f.sub ?? "")}</small></span></button>`).join("")}
        ${loc.map((x) => `<button type="button" class="near-opt" data-n="s:${esc(x)}">${ic("map")}<span><b>${esc(x)}</b></span></button>`).join("")}
      </div>
      ${nearPt ? `<p class="near-cur">지금 기준: <b>${esc(nearPt.label)}</b></p>` : ""}
    </div>`;
    dlg._found = found;
    const inp = dlg.querySelector("[data-near-q]");
    if (S._nearFocus) { inp.focus(); inp.setSelectionRange(q.length, q.length); }
  };
  if (!dlg._bound) {
    dlg._bound = true;
    dlg.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-n]"); if (!b) { if (e.target === dlg) dlg.close(); return; }
      const v = b.dataset.n;
      if (v === "close") { dlg.close(); return; }
      if (v === "here") {
        b.disabled = true;
        const pos = await new Promise((res) => (navigator.geolocation ? navigator.geolocation.getCurrentPosition((p) => res(p.coords), () => res(null), { maximumAge: 600000, timeout: 8000 }) : res(null)));
        b.disabled = false;
        if (!pos) { toast("위치를 가져오지 못했어요. 지역을 검색해 주세요"); return; }
        dlg._pick({ lat: pos.latitude, lng: pos.longitude, label: "내 위치", kind: "gps" });
        return;
      }
      if (v.startsWith("k:")) { const f = dlg._found?.[Number(v.slice(2))]; if (f) dlg._pick({ lat: f.lat, lng: f.lng, label: f.label, kind: "kakao" }); return; }
      if (v.startsWith("s:")) {
        const [sd, ...rest] = v.slice(2).split(" "); const sg = rest.join(" ");
        const pts = S.camps.filter((c) => c.lat && sidoShort(c.sido) === sd && c.sigungu === sg);
        if (pts.length) dlg._pick({ lat: pts.reduce((a, c) => a + c.lat, 0) / pts.length, lng: pts.reduce((a, c) => a + c.lng, 0) / pts.length, label: `${sd} ${sg}`, kind: "region" });
      }
    });
    dlg.addEventListener("input", (e) => {
      if (!e.target.matches("[data-near-q]")) return;
      const q = e.target.value.trim();
      clearTimeout(dlg._t);
      dlg._t = setTimeout(async () => {
        let found = [];
        if (q.length >= 2) {
          try {
            const kakao = await loadKakao();
            if (kakao.maps.services) found = await new Promise((res) => new kakao.maps.services.Places().keywordSearch(q, (d, st) => res(st === "OK" ? d.slice(0, 5).map((x) => ({ label: x.place_name, sub: x.road_address_name || x.address_name, lat: Number(x.y), lng: Number(x.x) })) : [])));
          } catch { found = []; }
        }
        S._nearFocus = true; paint(q, found); S._nearFocus = false;
      }, 300);
    });
  }
  dlg._pick = pick;
  paint();
  ldsShowSheet(dlg);
}

// ── 이번 주말(토·일) — KST 기준. 오늘이 일요일이면 남은 오늘 하루만 본다.
const kstDay = (ms) => { const d = new Date(ms + 9 * 3600e3); return { m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(), str: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}` }; };
const weekendDays = () => { const t = kstDay(Date.now()); if (t.dow === 0) return [t]; const off = (6 - t.dow + 7) % 7; return [kstDay(Date.now() + off * 864e5), kstDay(Date.now() + (off + 1) * 864e5)]; };
const weekendLabel = () => { const ds = weekendDays(); if (!ds.length) return ""; const a = ksDateStr(ds[0].str); return ds.length === 1 ? a : `${a}~${ksDateStr(ds[1].str).slice(5)}`; };
const weekendOnly = () => new URLSearchParams(curHash().split("?")[1] ?? "").get("weekend") === "1";
const openingIsWeekend = (c) => { const o = openingOf(c); if (!o) return false; return weekendDays().some((d) => d.str === kstDay(Date.parse(o.at)).str); };

function themeView(themeKey) {
  const wk = themeKey === "OPEN" && weekendOnly();
  const tName = wk ? "이번 주말 접수 오픈" : themeName(themeKey);
  const tImg = themeImg(themeKey);
  const isParkTheme = themeKey === "PARK";
  const tSub = wk
    ? `이번 주말(${weekendLabel()})에 접수가 열리는 곳만 모았어요`
    : isParkTheme
    ? "공공 원천으로 확인한 공원·생활 시설입니다. 야영·취사는 관리기관에 확인하세요."
    : themeKey === "MY_TASTE"
    ? "내 캠핑 장비와 취향에 딱 맞춘 추천 캠핑장"
    : (THEME_SUBS[themeKey] ?? "자연과 함께하는 특별한 테마 캠핑장");
  const headingNoun = isParkTheme ? "공원 정보" : /캠핑장$/.test(tName) ? "" : "캠핑장";
  const testFn = themeKey === "ALL" ? () => true : themeKey === "OPEN" ? (c) => (wk ? openingIsWeekend(c) : Boolean(openingOf(c))) : themeKey === "MY_TASTE" ? (c) => matchMyTaste(c, getMyTaste()) : themeKey === "REVIEWS" ? (c) => Boolean((c.rv?.p?.length ?? 0) >= 2 || (c.rv?.t ?? 0) >= 4) : THEMES.find((t) => t[0] === themeKey)?.[2] ?? (() => true);
  const totalInTheme = (isParkTheme ? S.camps : S.camps.filter((c) => !isPublicPark(c))).filter(testFn).length;
  const isWp = themeKey === "WATER_PLAY";
  if (themeKey !== "UNIQUE") uniqueSubs.clear();

  return `<section class="theme-page" aria-labelledby="tp-title">
    <div class="theme-hero" style="background-image: url('${tImg}')">
      <div class="theme-hero-overlay"></div>
      <div class="theme-hero-content">
        <a class="link theme-back" href="${APP_BASE}">${ic("left")} 처음으로</a>
        <h1 id="tp-title">${esc(tName)}${headingNoun ? ` <em>${headingNoun}</em>` : ""}</h1>
        <p class="theme-hero-sub">${esc(tSub)} · 전국 <b>${fmt(totalInTheme)}곳</b></p>
      </div>
    </div>
    <div class="theme-body">
      ${isWp ? `<div class="theme-closed-alert">${ic("info")}<div><strong>여름 시즌 물놀이터 운영 종료 안내</strong><p>전국 물놀이터·야영장 수영장 정보입니다. 현재는 하절기 운영이 종료된 상태입니다. 렛츠 캠핑에서 미리 시설 정보를 확인하시고 다음 시즌 피서 계획에 참고해 보세요!</p></div></div>` : ""}
      ${themeKey === "MY_TASTE" ? myTasteBoxHtml() : ""}
      <div class="theme-uq-bar${themeKey === "UNIQUE" ? "" : " sort-only"}">
        ${themeKey === "UNIQUE" ? `<div class="rail chips theme-uq" aria-label="이색 분류 (여러 개 선택)">
          <button type="button" class="chip" data-theme-uq="" aria-pressed="${!uniqueSubs.size}">전체 <i>${fmt(totalInTheme)}</i></button>
          ${UNIQUE_SUBS.map(([k, l]) => [k, l, S.camps.filter((c) => c.uq?.includes(k)).length]).filter((x) => x[2]).map(([k, l, n]) => `<button type="button" class="chip" data-theme-uq="${k}" aria-pressed="${uniqueSubs.has(k)}">${esc(l)} <i>${fmt(n)}</i></button>`).join("")}
        </div>` : ""}
        <div class="theme-sort" role="group" aria-label="정렬">
          <button type="button" class="chip" data-uq-sort="area" aria-pressed="${uqSort === "area"}">${ic("size")}사이트 넓은순</button>
          <button type="button" class="chip" data-uq-sort="near" aria-pressed="${uqSort === "near"}">${ic("pin")}<span data-near-lbl>${uqSort === "near" && nearPt ? esc(nearPt.label) : "가까운순"}</span></button>
          <button type="button" class="chip" data-uq-sort="fee" aria-pressed="${uqSort === "fee"}">${ic("won")}저렴한순</button>
        </div>
      </div>
      <div class="theme-tools-bar">
        <div class="rail chips theme-areas" aria-label="지역">
          ${AREAS.map(([k, l]) => `<button type="button" class="chip" data-theme-area="${k}" aria-pressed="${regionSelected(k)}">${l}</button>`).join("")}
        </div>
        <div class="theme-subtools">
          <span class="theme-count" data-theme-count></span>
        </div>
      </div>
      <div class="grid" data-theme-grid></div>
      <div class="more-wrap"><button class="btn ghost" type="button" data-theme-more>더 보기</button></div>
    </div>
  </section>`;
}

function uniqueIsForest(c) {
  return c.op === "NATURAL_RECREATION_FOREST" || Boolean(c.rf) || /휴양림/.test(String(c.name ?? ""));
}
function uniqueEvidenceCount(c) {
  return Object.values(c.uq_evidence ?? {}).filter((x) => typeof x === "string" && x.trim()).length;
}

// 모든 비거리 배열의 공통 품질 순서. 새로고침마다 최고 그룹만 섞어
// 같은 테마에서도 새로운 업장이 먼저 보이게 하되, 정보 부족 업장이
// 일반 캠핑장보다 앞으로 오는 일은 없게 한다.
const QUALITY_SEED = globalThis.__LETS_CAMP_QUALITY_SEED ?? Math.random();
const qualityPoor = (c) => Number(c.iq ?? rich(c)) < 20 || (!c.pf?.s && !c.fee?.text && !(c.st?.length));
function qualityBucket(c) {
  // 동계 휴장/운영종료 업장은 메인 화면이든 테마 페이지든 가장 후순위(버킷 3)로 배치 (소유자 2026-11-09)
  if (isWinterClosedCamp(c)) return 3;
  if (uniqueIsForest(c) || qualityPoor(c)) return 2;
  const featureCount = (c.uq ?? []).length;
  const explained = !featureCount || uniqueEvidenceCount(c) >= featureCount;
  return explained && hasPhoto(c) ? 0 : 1;
}
function qualityShuffleKey(c) {
  let h = 2166136261;
  for (const ch of `${QUALITY_SEED}:${c.id}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function qualityOrder(items, { distance = false, explicit = false } = {}) {
  if (distance) {
    return items.slice().sort((a, b) => {
      const wa = isWinterClosedCamp(a) ? 1 : 0, wb = isWinterClosedCamp(b) ? 1 : 0;
      return wa - wb;
    });
  }
  return items.map((c, i) => [c, i, qualityBucket(c)]).sort((a, b) => {
    if (a[2] !== b[2]) return a[2] - b[2];
    // explicit(사용자가 고른 저렴한순/이름순 등)에서는 버킷 안 입력 순서를
    // 그대로 둔다. 셔플하면 선택한 정렬이 화면에서 무효가 된다(C-2 잔여).
    // 버킷 순서 자체(동계 휴장·정보 부족 후순위)는 explicit에서도 유지한다.
    if (a[2] === 0 && !explicit) return qualityShuffleKey(a[0]) - qualityShuffleKey(b[0]);
    return a[1] - b[1];
  }).map(([c]) => c);
}

function bindTheme(themeKey) {
  const wk = themeKey === "OPEN" && weekendOnly();
  const isParkTheme = themeKey === "PARK";
  const testFn = themeKey === "ALL" ? () => true : themeKey === "OPEN" ? (c) => (wk ? openingIsWeekend(c) : Boolean(openingOf(c))) : themeKey === "MY_TASTE" ? (c) => matchMyTaste(c, getMyTaste()) : THEMES.find((t) => t[0] === themeKey)?.[2] ?? (() => true);

  let pageN = 24;
  const getThemeList = () => {
    let list = S.camps.filter(testFn);
    if (!isParkTheme) list = list.filter((c) => !isPublicPark(c));
    if (themeKey === "UNIQUE" && uniqueSubs.size) list = list.filter((c) => c.uq?.some((k) => uniqueSubs.has(k)));
    if (regionKeys().length) list = list.filter((c) => regionMatches(c));
    if (uqSort) {
      // 값이 없는 곳은 지우지 않고 맨 뒤(정보 많은 순)로 둔다.
      const key = uqSort === "area" ? (c) => { const a = siteArea(c); return a == null ? null : -a; }
        : uqSort === "fee" ? (c) => campFeeMin(c) ?? null
        : (c) => (nearPt && c.lat ? km2(nearPt, c) : null);
      const has = [], none = [];
      for (const c of list) { const k = key(c); (k == null ? none : has).push([k, c]); }
      has.sort((a, b) => a[0] - b[0] || rich(b[1]) - rich(a[1]));
      none.sort((a, b) => rich(b[1]) - rich(a[1]));
      return qualityOrder([...has, ...none].map((x) => x[1]), { distance: uqSort === "near" });
    }
    // 공원은 사진이 없는 공공 장소를 포함하는 별도 탐색 테마다. 이 경로에서는
    // 공원 전용 정보 카드로 보이므로 사진 유무로 제거하지 않는다.
    if (themeKey === "PARK") {
      if (S.sort === "name") list.sort((a, b) => nameOf(a).name.localeCompare(nameOf(b).name, "ko"));
      else list.sort((a, b) => rich(b) - rich(a));
      return qualityOrder(list);
    }
    if (themeKey === "UNIQUE") {
      // 이색 테마도 전체 공통 품질 순서를 따른다. 값이 없는 곳은 삭제하지 않고 뒤로 보낸다.
      return qualityOrder(list);
    }
    const withPhoto = list.filter(hasPhoto);
    const noPhoto = list.filter((c) => !hasPhoto(c));
    if (S.sort === "name") {
      withPhoto.sort((a, b) => nameOf(a).name.localeCompare(nameOf(b).name, "ko"));
    } else if (S.sort === "fee") {
      withPhoto.sort((a, b) => (campFeeMin(a) ?? 999999) - (campFeeMin(b) ?? 999999));
    } else {
      withPhoto.sort((a, b) => rich(b) - rich(a));
    }
    noPhoto.sort((a, b) => rich(b) - rich(a));
    return qualityOrder([...withPhoto, ...noPhoto]);
  };

  const renderThemeGrid = () => {
    const grid = $("[data-theme-grid]");
    if (!grid) return;
    const list = getThemeList();
    const shown = list.slice(0, pageN);
    $("[data-theme-count]").innerHTML = `총 <b>${fmt(list.length)}</b>곳`;
    grid.innerHTML = shown.length
      ? shown.map((c, i) => isPublicPark(c) ? publicParkCard(c) : themeCampCard(c, i, themeKey)).join("")
      : wk
        ? `<div class="empty">${ic("search")}<b>이번 주말에 열리는 접수가 없어요</b><span>다음 주말 일정을 보거나 곧 오픈 전체를 확인해 보세요.</span><a class="btn ghost" href="${APP_BASE}theme/OPEN">곧 오픈 전체 보기</a></div>`
        : `<div class="empty">${ic("search")}<b>이 지역에는 맞는 캠핑장이 없어요</b><button class="btn ghost" type="button" data-theme-clear-area>전국 보기</button></div>`;
    $("[data-theme-more]").hidden = pageN >= list.length;
    initCarousels(grid);
    initDraggableRails(grid);
  };

  renderThemeGrid();
  initDraggableRails($(".theme-body"));

  if (themeKey === "MY_TASTE") {
    window.__refreshMyTasteTheme = () => {
      pageN = 24;
      renderThemeGrid();
      const heroSub = $(".theme-hero-sub b");
      if (heroSub) heroSub.textContent = `${fmt(S.camps.filter(testFn).length)}곳`;
      const box = $(".theme-my-taste-box");
      if (box) {
        const div = document.createElement("div"); div.innerHTML = myTasteBoxHtml();
        if (div.firstElementChild) box.replaceWith(div.firstElementChild);
      }
    };
  }

  const v = $("#view");
  const onClick = (e) => {
    const u = e.target.closest("[data-theme-uq]");
    if (u) {
      const k = u.dataset.themeUq;
      if (!k) uniqueSubs.clear(); else if (uniqueSubs.has(k)) uniqueSubs.delete(k); else uniqueSubs.add(k);
      $$("[data-theme-uq]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.themeUq ? uniqueSubs.has(x.dataset.themeUq) : !uniqueSubs.size)));
      pageN = 24;
      renderThemeGrid();
      return;
    }
    const so = e.target.closest("[data-uq-sort]");
    if (so) {
      const k = so.dataset.uqSort;
      const apply = (val) => {
        uqSort = val; store.set("mc-uq-sort", uqSort);
        $$("[data-uq-sort]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.uqSort === uqSort)));
        const lbl = $("[data-near-lbl]"); if (lbl) lbl.textContent = uqSort === "near" && nearPt ? nearPt.label : "가까운순";
        pageN = 24; renderThemeGrid();
      };
      if (k === "near") { nearSheet(() => apply("near")); return; }
      apply(uqSort === k ? "" : k);
      return;
    }
    const a = e.target.closest("[data-theme-area]");
    if (a) {
      toggleRegion(a.dataset.themeArea);
      $$("[data-theme-area]").forEach((x) => x.setAttribute("aria-pressed", String(regionSelected(x.dataset.themeArea))));
      pageN = 24;
      renderThemeGrid();
      return;
    }
    if (e.target.closest("[data-theme-clear-area]")) {
      setRegionKeys([]);
      $$("[data-theme-area]").forEach((x) => x.setAttribute("aria-pressed", String(regionSelected(x.dataset.themeArea))));
      pageN = 24;
      renderThemeGrid();
      return;
    }
    if (e.target.closest("[data-theme-more]")) {
      pageN += 24;
      renderThemeGrid();
      return;
    }
  };
  const onChange = (e) => {
    if (e.target.matches("[data-theme-sort]")) {
      S.sort = e.target.value;
      pageN = 24;
      renderThemeGrid();
    }
  };

  v.addEventListener("click", onClick);
  v.addEventListener("change", onChange);
  cleanup.push(() => {
    v.removeEventListener("click", onClick);
    v.removeEventListener("change", onChange);
  });
}

function bindHome({ preview = false } = {}) {
  if (!preview) renderResults();
  const v = $("#view");
  v.addEventListener("click", homeClicks);
  // 히어로 ‘찾기’: 지역·검색어·날짜를 담아 목록 화면(#/list)으로 옮겨 간다(소유자 2026-10-19).
  v.addEventListener("submit", (e) => { const f = e.target.closest("[data-search]"); if (!f) return; e.preventDefault(); S.q = f.q.value.trim(); nav(listHash()); });
  v.addEventListener("change", (e) => { if (e.target.matches("[data-sort]")) { S.sort = e.target.value; renderResults(); } });
  // 첫 화면 미리보기에는 목록 줄(.more-wrap)이 아직 없다 → 있을 때만 지켜본다.
  const sentinel = $(".more-wrap"), moreBtn = $("[data-more]");
  const io = sentinel && moreBtn ? new IntersectionObserver((es) => { if (es[0].isIntersecting && !$("[data-more]").hidden) moreResults(); }, { rootMargin: "800px" }) : null;
  io?.observe(sentinel);
  initCarousels(v);
  initDraggableRails(v);
  mountTrending();
  initTodayDeck($(".td-deck", v));
  setTimeout(savedOpenNudge, 2500);
  initHeroDynamicEngine(v);
  cleanup.push(() => { io?.disconnect(); v.removeEventListener("click", homeClicks); });
}
// 출발지·이동 시간 칩(홈·목록 공통): 고르면 같은 화면을 다시 그린다.
document.addEventListener("change", async (e) => {
  const sel = e.target.closest?.("[data-origin-select]"); if (!sel) return;
  e.stopPropagation();
  await setOrigin(sel.value);
  if (!S.origin) { S.drive = 0; store.set("mc-drive", 0); } else if (!S.drive) { S.drive = 2; store.set("mc-drive", 2); }
  $$(".origin-pick").forEach((el) => { el.outerHTML = originPicker(el.className.replace("origin-pick", "").trim()); });
  $$("[data-drive]").forEach((x) => { x.setAttribute("aria-pressed", String(Number(x.dataset.drive) === S.drive)); x.disabled = !S.origin && Number(x.dataset.drive) > 0; });
  if ($("[data-list-more]")) renderList(); else if ($("[data-rows]")) renderResults();
}, true);
document.addEventListener("click", async (e) => {
  const o = e.target.closest("[data-origin]"), d = e.target.closest("[data-drive]");
  if (!o && !d) return;
  e.preventDefault(); e.stopPropagation();
  if (o) { await setOrigin(o.dataset.origin); if (!S.origin) { S.drive = 0; store.set("mc-drive", 0); } else if (!S.drive) { S.drive = 2; store.set("mc-drive", 2); } }
  if (d) { S.drive = Number(d.dataset.drive) || 0; store.set("mc-drive", S.drive); }
  $$(".origin-pick").forEach((el) => { el.outerHTML = originPicker(el.className.replace("origin-pick", "").trim()); });
  $$("[data-drive]").forEach((x) => { x.setAttribute("aria-pressed", String(Number(x.dataset.drive) === S.drive)); x.disabled = !S.origin && Number(x.dataset.drive) > 0; });
  if ($("[data-list-more]")) renderList(); else if ($("[data-rows]")) renderResults();
}, true);
function homeClicks(e) {
  const a = e.target.closest("[data-area]");
  if (a) { toggleRegion(a.dataset.area); $$("[data-area]").forEach((x) => x.setAttribute("aria-pressed", String(regionSelected(x.dataset.area)))); renderResults(); return; }
  // 테마 칩(#view 안 [data-theme="THEME_KEY"])만 고른다. 공통 로그인 SDK(lets-auth.js)는
  // <html data-theme="light|dark"> 를 쓰므로, 문서 전체를 훑는 closest 로 [data-theme] 을 찾으면
  // 그 속성이 테마 칩으로 잡혀 페이지 어디를 눌러도 홈이 다시 그려진다(t57: 레일 33→8, 2026-12-10).
  const t = e.target.closest("#view [data-theme]");
  if (t && THEMES.some(([k]) => k === t.dataset.theme)) { S.theme = S.theme === t.dataset.theme ? null : t.dataset.theme; $$("#view [data-theme]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.theme === S.theme))); renderResults(); return; }
  const all = e.target.closest("[data-theme-all]");
  if (all) {
    const k = all.dataset.themeAll;
    if (k.startsWith("T:")) {
      S.stype = k.slice(2);
      renderResults();
      $("#results").scrollIntoView({ block: "start" });
      return;
    }
    nav(`#/theme/${encodeURIComponent(k)}`);
    return;
  }
  const st = e.target.closest("[data-stype]");
  if (st) { S.stype = S.stype === st.dataset.stype ? "" : st.dataset.stype; $$("[data-stype]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.stype === S.stype))); renderResults(); return; }
  const fb = e.target.closest("[data-fee-band]");
  if (fb) {
    S.feeBand = S.feeBand === fb.dataset.feeBand ? "" : fb.dataset.feeBand;
    store.set("mc-feeband", S.feeBand);
    $$("[data-fee-band]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.feeBand === S.feeBand)));
    renderResults();
    return;
  }
  const q = e.target.closest("[data-quick]");
  if (q) { const k = q.dataset.quick; if (S.quick.has(k)) S.quick.delete(k); else S.quick.add(k); q.setAttribute("aria-pressed", String(S.quick.has(k))); renderResults(); return; }
  const cl = e.target.closest("[data-clear]");
  if (cl) {
    const k = cl.dataset.clear;
    if (k === "q") S.q = ""; else if (k === "area") setRegionKeys([]); else if (k === "theme") S.theme = null; else if (k === "stype") S.stype = "";
    else if (k === "near") S.sort = "rec";
    else if (k === "feeBand") { S.feeBand = ""; store.set("mc-feeband", ""); $$("[data-fee-band]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.feeBand === ""))); }
    else if (k.startsWith("quick:")) S.quick.delete(k.slice(6));
    else {
      // ‘조건 지우기’(결과 0건 화면): 칩 조건뿐 아니라 조건 시트(S.cond)·확인된 곳만·출발지 이동 시간까지 모두 지운다(소유자 2026-11-01: 버튼이 안 먹음 — 시트 조건이 남아 계속 0건).
      S.q = ""; setRegionKeys([]); S.theme = null; S.stype = ""; S.quick.clear(); S.feeBand = ""; store.set("mc-feeband", "");
      S.cond = emptyCond(); S.condStrict = false; S.drive = 0; store.set("mc-drive", 0); S.sort = "rec";
      $$("[data-fee-band]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.feeBand === "")));
    }
    const keep = scrollY; render(); scrollTo(0, keep);
    return;
  }
  if (e.target.closest("[data-more]")) moreResults();
}

// ── 화면: 상세 ────
let extrasCache = null, extrasData = null;
const PRE_DETAIL = { id: null, p: null }; // 상세 직접 진입이 미리 보낸 camps/{id}.json 요청
// 여행 참고 정보(extras.json, gzip 589KB)는 첫 그리기를 막지 않는다 — 받는 대로 주변시설 칸에 덧붙인다.
async function loadExtras() {
  return (extrasCache ??= fetch(new URL(`${MOD_ROOT}context/extras.json`, import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => {
    extrasData = j;
    if (!j) return null;
    for (const [cid, d] of S.detailCache) if (d && j.camps?.[cid] && !d.extras) { d.extras = j.camps[cid]; d.extrasSources = j.sources; }
    refreshNearbyExtras();
    return j;
  }));
}
// extras가 늦게 도착하면 이미 그린 상세의 주변시설 칸만 다시 만든다(응급실·반려견·걷기길 등).
function refreshNearbyExtras() {
  const el = $("#sec-nearby"), id = $(".detail")?.dataset.id;
  if (!el || !id || document.body.dataset.view !== "detail") return;
  const c = S.byId.get(String(id)), d = S.detailCache.get(String(id));
  if (!c || !d?.extras) return;
  const t = document.createElement("template");
  t.innerHTML = nearbyHubHtml(c, d).trim();
  const fresh = t.content.firstElementChild;
  if (!fresh) return;
  if (fresh.hasAttribute("hidden")) el.setAttribute("hidden", ""); else el.removeAttribute("hidden");
  el.innerHTML = fresh.innerHTML;
}
async function detailOf(id) {
  if (S.detailCache.has(id)) return S.detailCache.get(id);
  let d = PRE_DETAIL.id === String(id) ? await PRE_DETAIL.p : null;
  if (!d) d = await fetch(`${DATA}camps/${encodeURIComponent(id)}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (d) d = { ...d }; // 미리 받아 둔 객체를 다시 그릴 때도 원본을 그대로 두고 새로 쓴다
  if (d) d = await reviewTexts(d, S.camps.find((c) => String(c.id) === String(id)));
  if (d?.gcd) mergeGcd(id, d);
  const ext = extrasData;
  if (ext?.camps?.[id]) {
    d = d ?? {};
    d.extras = ext.camps[id];
    d.extrasSources = ext.sources;
  } else if (!extrasCache) loadExtras(); // 받아 오는 대로 refreshNearbyExtras가 주변시설 칸을 채운다
  S.detailCache.set(id, d);
  return d;
}
// 고캠핑 상세 화면 수집본(d.gcd, crawl-gocamping-detail.mjs): 배치도는 공식 배치도로, 시설 사진은 기존 사진 뒤에, 소개 전문은 더 길 때만 바꾼다.
function mergeGcd(id, d) {
  const g = d.gcd;
  if (g.layout?.length) {
    const imgs = d.layout?.images ?? [];
    const add = g.layout.filter((u) => !imgs.some((x) => (x.img || x.thumb) === u)).map((u) => ({ img: u, thumb: u, url: g.url, src: "고캠핑", official: true, date: g.updated }));
    d.layout = { ...(d.layout ?? {}), images: [...add, ...imgs] };
  }
  if (g.intro && g.intro.length > String(d.intro ?? "").length) { d.intro = g.intro; d.intro_url = g.url; d.intro_at = g.checked_at; }
}
const gcdFact = (g, label, quote) => ({ g: "c", src: { label, url: g.url, at: g.checked_at, quote } });
const gcdFac = (d, re) => d?.gcd?.facilities?.find((f) => re.test(f.k));
// 같은 사진인지: 파일 이름(썸네일 접두어 제외)으로 비교
const photoName = (u) => String(photoUrl(u) ?? u).split(/[?#]/)[0].split("/").pop().replace(/^thumb_\d+_/, "").replace(/\.(jpe?g|png|webp)$/i, "");
// 상세 글 점검(pipeline/lib/detail-text-review.mjs와 같은 파일): 이 캠핑장 이야기가 아니거나 칸에 맞지 않는 글을 뺀다.
// 다음 데이터 갱신부터는 파이프라인에서 이미 걸러져 오고, 같은 규칙을 다시 적용해도 결과가 같다.
let textReview, textCommonP = null;
async function reviewTexts(d, c) {
  if (!c) return d;
  try {
    textReview ??= import(new URL(`${MOD_ROOT}context/text-review.js`, import.meta.url).href);
    const m = await textReview;
    if (!S.reviewCtx) {
      textCommonP ??= fetch(new URL(`${MOD_ROOT}context/text-common.json`, import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      const common = await textCommonP;
      const cores = new Map();
      for (const x of S.camps) { const k = `${x.sido} ${x.sigungu}`; (cores.get(k) ?? cores.set(k, []).get(k)).push(m.nameCoreOf(x.name, x.sigungu)); }
      const regions = new Set(S.camps.map((x) => String(x.sigungu ?? "").split(/\s+/)[0].replace(/(시|군|구)$/, "")).filter((x) => x.length >= 2));
      S.reviewCtx = { cores, regions, common: new Set(common) };
    }
    return m.reviewDetailTexts(d, c, { others: S.reviewCtx.cores.get(`${c.sido} ${c.sigungu}`) ?? [], regions: S.reviewCtx.regions, common: S.reviewCtx.common }).d;
  } catch { return d; }
}
const PF = (d, k) => d?.profile?.fields?.[k];
function profFact(x) { return x ? { v: x.value, g: GR(x.grade), src: { label: x.source?.label, url: x.source?.url, at: x.source?.date, quote: x.source?.quote, image: x.source?.image } } : null; }
function specFact(d, k) {
  const f = d?.spec?.fields?.[k];
  if (!f) return null;
  const top = f.values?.[0] ?? f.mentions?.[0];
  if (!top) return null;
  const s = top.samples?.[0] ?? top.source ?? {};
  return { v: top.value, g: f.values?.length ? GR(f.grade) || "c" : "m", src: { label: s.label, url: s.url, at: s.date, quote: s.quote, image: s.image ?? top.source?.image } };
}
// 값 검증(영우 님 2026-10-21 '옳은 정보인지, 가치 있는 정보인지'): 레이블과 맞지 않거나 시각이 말이 안 되는 값, 내용 없는 값은 화면에서 빼고 다음 출처로 넘어간다. 원본은 보존.
const FACT_RULES = {
  입실: (v) => { const h = +(String(v).match(/(\d{1,2})\s*[:시]/)?.[1] ?? NaN); return h >= 9 && h <= 19; },
  퇴실: (v) => { const h = +(String(v).match(/(\d{1,2})\s*[:시]/)?.[1] ?? NaN); return h >= 8 && h <= 17; },
  매너타임: (v) => { const h = +(String(v).match(/(\d{1,2})\s*[:시]/)?.[1] ?? NaN); return (h >= 20 && h <= 24) || h <= 1; },
  환불: (v) => !/^\s*(?:규정\s*있음|있음|별도|문의|확인)\s*$/.test(String(v)),
};
const validFact = (label, x) => (x?.v != null && x.v !== "" && (FACT_RULES[label]?.(x.v) ?? true) ? x : null);
const firstValid = (label, ...xs) => xs.reduce((a, x) => a ?? validFact(label, x), null);
// 상세 프로필·후기 값이 없으면 목록 데이터의 입·퇴실(c.ti / c.checkin·checkout)을 쓴다(수기 보강 캠핑장 포함).
const tiFact = (c, k, alt) => { const v = c?.ti?.[k]?.[0] ?? c?.[alt]; return v ? { v, g: ["v", "c", "m", "r"].includes(c?.ti?.[k]?.[1]) ? c.ti[k][1] : "c", src: { label: "업장·관리기관 안내", url: c.homepage || c.gc_url || c.src?.url } } : null; };
// 같은 뜻 다른 표기를 하나로(소유자 2026-10-22): ‘14:00부터’·‘14시’·‘오후 2시’ → ‘14:00’, 짧은 ‘불가능’·‘동반 불가’ → ‘불가’.
function clockText(v) {
  const t = String(v ?? "").trim();
  let m = t.match(/^(오전|오후)?\s*(\d{1,2})\s*(?::\s*(\d{2})|시\s*(\d{1,2})?\s*분?|시)\s*(부터|이후|까지|이전|~)?\s*$/);
  if (!m) return null;
  let h = Number(m[2]); const mm = Number(m[3] ?? m[4] ?? 0);
  if (m[1] === "오후" && h < 12) h += 12;
  if (m[1] === "오전" && h === 12) h = 0;
  return h <= 24 && mm < 60 ? `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}` : null;
}
const normClock = (x) => { const t = x?.v != null && clockText(detailValue(x)); return t ? { ...x, v: t } : x; };
const normNo = (x) => (x?.v != null && String(detailValue(x)).length <= 10 && /불가|금지/.test(detailValue(x)) && !/만|외|소형|중형|대형|kg/.test(detailValue(x)) ? { ...x, v: "불가" } : x);
function usage(c, d) {
  const u = usageRaw(c, d);
  u[0][1] = normClock(u[0][1]); u[1][1] = normClock(u[1][1]);
  return u;
}
function usageRaw(c, d) {
  const f = facts(c);
  const list = [
    ["입실", firstValid("입실", profFact(PF(d, "CHECKIN")), specFact(d, "CHECKIN_TIME"), tiFact(c, "i", "checkin")), "clock-in"],
    ["퇴실", firstValid("퇴실", profFact(PF(d, "CHECKOUT")), specFact(d, "CHECKOUT_TIME"), tiFact(c, "o", "checkout")), "clock-out"],
    ["매너타임", firstValid("매너타임", profFact(PF(d, "MANNER")), specFact(d, "MANNER_TIME")), "bed"],
    ["환불", firstValid("환불", profFact(PF(d, "REFUND")), specFact(d, "REFUND_POLICY")), "calc"],
    ["운영", profFact(PF(d, "SEASON")) ?? ((c.seasons ?? []).length ? { v: (c.seasons ?? []).length === 4 ? "사계절 운영" : `${(c.seasons ?? []).join("·")} 운영`, g: "c", src: { label: "고캠핑 등록 운영 기간", url: c.gc_url } } : null), "calendar"],
    ["대여", (d?.field_conditions ?? c.field_conditions)?.rental_offers?.length ? { v: (d?.field_conditions ?? c.field_conditions).rental_offers.map((r) => r.item).slice(0, 5).join(" · "), g: "c", src: srcOf(c.field_conditions) } : (specFact(d, "RENTAL") ?? null), "cart"],
  ];
  const hot = specFact(d, "HOT_WATER_OPERATING");
  if (hot) list.push(["온수", hot, "hotwater"]);
  const winter = specFact(d, "WINTER_SAFETY_RENTALS");
  if (winter) list.push(["동계안전", winter, "flame"]);
  const manner = specFact(d, "MANNER_ENFORCEMENT");
  if (manner) list.push(["매너순찰", manner, "moon"]);
  const docking = specFact(d, "CAR_DOCKING");
  if (docking) list.push(["차박·도킹", docking, "car"]);
  const trash = specFact(d, "TRASH_BAG_POLICY");
  if (trash) list.push(["쓰레기봉투", trash, "recycle"]);
  return list;
}
// 값이 없는 항목은 칸마다 ‘확인필요’를 늘어놓지 않고 한 줄로 모은다(소유자 2026-10-19 · 빈 상태 정리).
function specSection(c, d) {
  const html = specTiles(c, d);
  const tiles = html.match(/<div class="tile[\s\S]*?(?=<div class="tile|$)/g) ?? [];
  const known = tiles.filter((t) => !/^<div class="tile unk/.test(t));
  const unknown = tiles.filter((t) => /^<div class="tile unk/.test(t)).map((t) => (t.match(/<span class="tile-l">([^<]*)<\/span>/) ?? [])[1]).filter(Boolean);
  if (!known.length && !unknown.length) return "";
  return `<section class="d-sec" id="sec-spec"><div class="sec-head">${iconTitle("summary", "요약 사항")}</div>${known.length ? `<div class="tiles">${known.join("")}</div>` : ""}</section>`;
}
function specTiles(c, d) {
  const f = facts(c);
  // 고캠핑·운영자 값이 없으면 후기·게시글 언급(MENTION)으로 채운다 — 주차 방식·전기 용량·반려동물
  const mention = {
    park: specFact(d, "PARKING"),
    power: specFact(d, "POWER_W"),
    powerA: specFact(d, "POWER_MAX_A"),
    pet: specFact(d, "PET_POLICY"),
    hot: specFact(d, "HOT_WATER_OPERATING"),
  };
  // A 값이 있으면 전기 타일에 우선 표시 (예: "15A"). W와 둘 다 있으면 함께.
  if (mention.powerA?.v) {
    const aVal = mention.powerA.v;
    const aText = typeof aVal === "number" ? `${aVal}A` : String(aVal);
    if (mention.power?.v && !String(mention.power.v).includes("A")) {
      mention.power = { ...mention.power, v: `${aText} · ${mention.power.v}` };
    } else if (!mention.power) {
      mention.power = { ...mention.powerA, v: aText };
    }
  }
  // 위생은 화장실·샤워실로 나누고 개수대를 더한다(소유자 2026-10-20). 개수는 고캠핑 등록값.
  const fc = c.field_conditions ?? {}, sa = fc.sanitary ?? {};
  const cnt = (n, unit = "개") => (Number(n) > 0 ? { v: `${fmt(n)}${unit}`, g: GR(sa.state) || "c", src: srcOf(fc) } : null);
  mention.toilet = cnt(sa.toilets_count ?? c.toilets);
  mention.shower = cnt(sa.showers_count ?? c.showers);
  mention.sink = cnt(c.sinks);
  const T = [["size", "size", "설치 공간", ""], ["park", "car", "텐트 옆 주차", "cobalt"], ["power", "bolt", "전기", "volt"], ["fire", "flame", "장작·숯", "flame"], ["ground", "layers", "바닥", ""], ["shelter", "tent", "텐트·타프", ""], ["toilet", "toilet", "화장실", ""], ["shower", "bath", "샤워실", ""], ["sink", "fountain", "개수대", ""], ["hot", "drop", "온수", ""], ["pet", "paw", "반려견", ""]];
  const isMove = isMoveParking(c);
  return T.map(([k, i, l, cls]) => {
    let x = f[k] ?? mention[k] ?? null;
    let label = l;
    if (k === "park" && isMove) {
      x = { v: "이동주차 (짐 내린 후 이동)", short: "이동주차", g: f.park?.g || "c", ok: false, src: f.park?.src || srcOf(c.field_conditions) };
      label = "주차 (이동주차)";
    }
    // 반려견 칸은 카드 배지·반려견 섹션과 같은 판정(전수 검수 2026-10-22): 업장 규칙 ‘반려견 불가’가 있으면 불가,
    // 카드가 ‘반려견’이면(공식 가능) 후기·다른 페이지의 ‘불가’ 언급으로 뒤집지 않는다.
    if (k === "pet") {
      const nk = noKeys(c);
      if (nk.includes("NO_PET")) { const t = d?.house_rules?.tags?.find((y) => y.k === "NO_PET"); x = { v: "불가", g: t?.g ?? "c", src: { label: t?.src ?? "업장 이용 규칙", url: t?.url, at: t?.at, quote: t?.quote } }; }
      else if (petAllowed(c) && x && /불가|금지/.test(detailValue(x))) x = f.pet?.ok ? f.pet : { v: nk.includes("BIG_DOG") ? "소형견 동반 가능" : "동반 가능", g: "c", src: { label: "고캠핑·업장 등록 분류(반려견 동반)", url: c.gc_url ?? c.homepage } };
      x = normNo(x);
      // 일부 사이트만 동반 가능(운영 기관 확인, 영우 님 2026-11-04 승인)은 원문 그대로 보인다.
      if (/에서만/.test(PF(d, "PET")?.value ?? "")) x = profFact(PF(d, "PET"));
    }
    if (k === "power" && f.power?.v === "있음" && mention.power?.v) x = mention.power;
    if (k === "hot" && (!f.hot || f.hot?.v === "있음") && mention.hot?.v) x = mention.hot;
    const isNo = Boolean(x && (x.ok === false || (k === "fire" && x.kind === "NO_FIRE") || /불가|금지|불가능/.test(detailValue(x))));
    const on = x && cls && !isNo;
    return `<div class="tile${x ? "" : " unk"}${isNo ? " tile-no" : on ? ` t-${cls}` : ""}"><span class="tile-ic">${ic(i)}</span><span class="tile-l">${label}</span><b class="tile-v">${x ? `${factValueHtml(x)}${asOfMention(x)}` : "확인필요"}</b>${x ? `<span class="tile-g">${dot(x.g)}${srcTip(x, label)}</span>` : ""}</div>`;
  }).join("") + extraTiles(c, d, f);
}
// 자료가 있을 때만 보이는 요약 카드(없으면 칸을 만들지 않는다 · 지어내지 않는다).
// 방문객 칸은 카드 ‘초대가능’·지인초대 섹션과 같은 판정(전수 검수 2026-10-22): 업장 규칙 ‘방문객 불가’면 불가,
// ‘최대 인원 초과 시 방문객 불가’는 조건부라 ‘인원 초과 시 불가’로 보인다.
function visitorFact(c, d) {
  const x = specFact(d, "VISITOR_POLICY");
  if (noKeys(c).includes("NO_VISITOR")) { const t = d?.house_rules?.tags?.find((y) => y.k === "NO_VISITOR"); return { v: "불가", g: t?.g ?? "c", src: { label: t?.src ?? "업장 이용 규칙", url: t?.url, at: t?.at, quote: t?.quote } }; }
  if (x && /불가|금지/.test(String(x.v)) && /초과\s*(시|하|할|일|되)/.test(d?.spec?.fields?.VISITOR_POLICY?.values?.[0]?.quote ?? x.src?.quote ?? "")) return { ...x, v: "인원 초과 시 불가" };
  return x;
}
function extraTiles(c, d, f) {
  const am = (c.amenities ?? []).map(String);
  const gc = (items) => ({ g: "c", src: { label: "한국관광공사 고캠핑 등록 편의시설", url: c.gc_url, quote: items.join(" · ") } });
  const pick = (re, skip) => am.filter((a) => re.test(a) && !(skip && skip.test(a)));
  const names = (pairs) => { const out = []; for (const [re, label] of pairs) if (am.some((a) => re.test(a)) && !out.includes(label)) out.push(label); return out; };
  const out = [];
  const add = (icon, label, x) => {
    if (!x?.v) return;
    const isNo = Boolean(x.ok === false || /불가|금지|불가능/.test(String(x.v)));
    out.push(`<div class="tile${isNo ? " tile-no" : ""}"><span class="tile-ic">${ic(icon)}</span><span class="tile-l">${label}</span><b class="tile-v">${esc(serviceText(x.v, 48))}${asOfMention(x)}</b><span class="tile-g">${dot(x.g)}${srcTip(x, label)}</span></div>`);
  };
  // 당일 나들이: 취사·그늘막(원문 근거가 있을 때만 값, 없으면 '미확인' — 취사 가능을 추정하지 않는다)
  if (c.du) {
    const ck = d?.day?.cooking, sh = d?.day?.shade;
    const COOK = { PROHIBITED: "취사 금지", PROHIBITED_OUTSIDE_DESIGNATED: "지정 장소 외 취사 금지", ALLOWED_GRILL: "지정 바비큐장 이용", ALLOWED_BURNER: "휴대용 버너만", ALLOWED_OPEN_FIRE: "직화·숯 가능", UNKNOWN: "미확인" };
    add("flame", "취사", ck?.url ? { v: COOK[ck.v] ?? ck.text, g: "c", src: { label: d?.du_src?.label ?? "관리기관 안내", url: ck.url, at: ck.at, quote: ck.text } } : { v: "미확인 · 관리기관에 확인", g: "m", src: { label: "근거 없음" } });
    if (sh?.url) add("tent", "그늘막", { v: `${sh.v === "ZONE_ONLY" ? "지정 구역만" : sh.v === "PROHIBITED" ? "설치 금지" : "가능"}${sh.size ? ` · ${sh.size}` : ""}`, g: "c", src: { label: d?.du_src?.label ?? "관리기관 안내", url: sh.url, at: sh.at, quote: `${sh.season ?? ""} ${sh.hours ?? ""}`.trim() } });
  }
  // 휴양림 표준데이터(소유자 2026-10-22, build-public-leisure.mjs → d.rf): 기관이 공개한 값만, 원천·기준일과 함께
  if (d?.rf) {
    const r = d.rf, rfFact = (v) => ({ v, g: "c", src: { label: r.src?.label ?? "전국휴양림표준데이터", url: r.src?.url, at: r.src?.at } });
    if (r.cls) add("th:FOREST", "휴양림 구분", rfFact(`${r.cls} 휴양림`));
    if (r.fee) add("won", "입장료", rfFact(r.fee));
    if (r.stay) add("bed", "숙박", rfFact(r.stay));
    if (r.fac) add("amenity", "주요 시설", rfFact(r.fac));
    if (r.cap) add("users", "수용 인원", rfFact(/\d$/.test(String(r.cap)) ? `${fmt(r.cap)}명` : r.cap));
    if (r.inst) add("company", "관리 기관", rfFact(r.inst));
  }
  add("users", "방문객", visitorFact(c, d));
  add("clock-in", "얼리 입실", specFact(d, "EARLY_CHECKIN"));
  add("clock-out", "레이트 퇴실", specFact(d, "LATE_CHECKOUT"));
  add("bed", "최소 숙박", specFact(d, "MIN_STAY"));
  add("car", "추가 차량", specFact(d, "EXTRA_CAR_FEE"));
  add("flame", "동계안전·대여", specFact(d, "WINTER_SAFETY_RENTALS"));
  add("moon", "매너 순찰", specFact(d, "MANNER_ENFORCEMENT"));
  add("car", "차박·도킹", specFact(d, "CAR_DOCKING"));
  add("recycle", "쓰레기봉투", specFact(d, "TRASH_BAG_POLICY"));
  const shop = pick(/매점|편의점|마트|무인카페/, /근처|주변|분\s*거리|km|미비|2km/);
  if (shop.length) add("store", "매점", { v: shop.some((a) => /마트\.편의점/.test(a)) && shop.length === 1 ? "마트·편의점 있음" : "매점 있음", ...gc(shop) });
  const wifi = pick(/무선인터넷|와이파이|wifi/i);
  if (wifi.length) add("wifi", "와이파이", { v: wifi.some((a) => /일부|제한|부분/.test(a)) ? "일부 가능" : "있음", ...gc(wifi) });
  const play = names([[/놀이터|놀이방|놀이시설/, "놀이터"], [/트렘폴린|트램폴린|트램펄린|트램플린|방방이/, "트램펄린"], [/에어바운스/, "에어바운스"], [/키즈카페|키즈방/, "키즈카페"], [/모래놀이/, "모래놀이"]]);
  if (play.length) {
    const playIcon = play.some((p) => /트램|트렘|방방/.test(p)) ? "trampoline" : play.some((p) => /키즈카페/.test(p)) && play.length === 1 ? "kidscafe" : "playout";
    add(playIcon, "놀이시설", { v: play.slice(0, 3).join(" · "), ...gc(pick(/놀이|트렘|트램|방방|에어바운스|키즈/)) });
  }
  const water = names([[/물놀이장|물놀이/, "물놀이장"], [/수영장|풀장|온수풀|유수풀/, "수영장"], [/워터슬라이드/, "워터슬라이드"]]);
  if (water.length) add("swim", "물놀이", { v: water.join(" · "), ...gc(pick(/물놀이|수영|풀장|온수풀|유수풀|워터슬라이드/)) });
  const sport = names([[/운동시설|운동기구/, "운동시설"], [/운동장/, "운동장"], [/족구/, "족구장"], [/풋살/, "풋살장"], [/배드민턴/, "배드민턴"]]);
  if (sport.length) add("sports", "운동시설", { v: sport.slice(0, 3).join(" · "), ...gc(pick(/운동|족구|풋살|배드민턴/)) });
  const walk = pick(/산책로|둘레길|탐방로/);
  if (walk.length) add("route", "산책로", { v: "있음", ...gc(walk) });
  const fw = pick(/장작판매|장작.*판매|숯판매/);
  if (fw.length) add("firewood", "장작 판매", { v: "현장 판매", ...gc(fw) });
  const rec = pick(/분리수거|재활용/);
  if (rec.length) add("recycle", "분리수거", { v: "분리수거장 있음", ...gc(rec) });
  if (c.fire === "개별" && !/화로대/.test(f.fire?.v ?? "")) add("pit", "화로대", { v: "개별 화로대 지참", ...gc(["화로대: 개별"]) });
  // 고캠핑 상세 시설정보: 글램핑·카라반 내부시설, 장비 대여(‘캠핑장 문의’만 있으면 뺌)
  for (const [re, icon, label] of [[/글램핑 내부/, "tent", "글램핑 내부"], [/카라반 내부/, "caravan", "카라반 내부"], [/장비대여|장비 대여/, "tent", "장비 대여"]]) {
    const r = gcdFac(d, re), v = (r?.items ?? (r?.v ? [r.v] : [])).filter((x) => !/^캠핑장 문의$/.test(x));
    if (v.length) add(icon, label, { v: v.join(" · "), ...gcdFact(d.gcd, "고캠핑 상세 캠핑장 시설정보", `${r.k}: ${r.v}`) });
  }
  const rv = [c.trailer === true && "개인 트레일러", c.caravan === true && "개인 카라반"].filter(Boolean);
  if (rv.length) add("caravan", "차량 진입", { v: `${rv.join(" · ")} 입장 가능`, ...gc(rv.map((x) => `${x} 입장 가능`)) });
  if (c.gap) add("size", "사이트 간격", { v: `${c.gap} 여유`, ...gc([`사이트 간격: ${c.gap}`]) });
  if (c.rental?.length) add("cart", "장비 대여", { v: c.rental.join(" · "), ...gc([`대여: ${c.rental.join(" · ")}`]) });
  const hInfo = heaterRentalInfo(c);
  if (hInfo) add("flame", "난방 대여", { v: `${hInfo.label} 가능`, g: "c", src: { label: "고캠핑 장비대여 공식 등록 및 운영자 안내", url: c.gc_url ?? c.homepage } });
  if (c.safety_info) add("check", "안전 시설", { v: c.safety_info, ...gc([`안전시설: ${c.safety_info}`]) });
  if (c.floors_detail) add("layers", "바닥 구성", { v: c.floors_detail, ...gc([`바닥: ${c.floors_detail}`]) });
  if (c.gc_url) add("award", "정식 등록", { v: "지자체 인허가 등록 야영장 (보험 가입)", ...gc(["관광진흥법 정식 등록"]) });
  return out.join("");
}
const km = (m) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`);
// 생활·안전·관광을 한 섹션으로 묶는다. 관광 사진은 한국관광공사 원본 URL이 있는 항목만 직접 보인다.
const NEARBY_LABELS = {
  CONVENIENCE: ["편의점", "store"], MART: ["마트", "cart"], BUTCHER: ["정육", "meat"], FUEL: ["주유", "fuel"],
  PHARMACY: ["약국", "pharmacy"], HOSPITAL: ["병원", "cross"], VET: ["동물병원", "vet"],
  DROWSY_SHELTER: ["졸음쉼터", "restarea"], REST_AREA: ["휴게소", "restarea"], TOILET: ["공중화장실", "toilet"],
  TOUR: ["관광", "tour"], FOOD: ["맛집", "food"], EV: ["전기차 충전", "bolt"],
  PUBLIC_FOREST: ["휴양림", "forest"], PUBLIC_INDOORPLAY: ["실내놀이터", "playground"], PUBLIC_POOL: ["수영장", "swim"], PUBLIC_MUSEUM: ["박물관", "museum"], PUBLIC_LEISURE: ["레포츠", "leports"], PUBLIC_REST: ["휴게소", "restarea"],
  OTC_MEDICINE: ["상비약", "pharmacy"], GAS_STATION: ["주유", "fuel"], ANIMAL_HOSPITAL: ["동물병원", "vet"], GEAR: ["캠핑용품", "tent"],
};
const FUEL_BRANDS = [[/S-?OIL|에쓰오일|에스오일/i, "S-OIL"], [/GS칼텍스|\bGS\b|^GS/i, "GS칼텍스"], [/SK에너지|\bSK\b|^SK/i, "SK에너지"], [/현대오일뱅크|오일뱅크|HD현대/i, "HD현대오일뱅크"], [/알뜰/, "알뜰주유소"], [/농협|NH/i, "농협(알뜰)"], [/E1|이원/, "E1(LPG)"], [/LPG|충전소/, "LPG"]];
/** 주유소 이름에서 상표(정유사)를 짐작한다. 모르면 null */
function fuelBrand(name) { return FUEL_BRANDS.find(([re]) => re.test(String(name ?? "")))?.[1] ?? null; }
/** 주변 주유소 최대 3곳: 인허가·지도 자료에 겹쳐 올라온 같은 곳(80m 안)은 하나로 */
function fuelPlaces(rows, licensedGas) {
  const all = [...rows, ...(licensedGas ? [licensedGas] : [])]
    .map((x) => ({ type: "FUEL", name: x.name ?? x.n, m: Number(x.m), lat: x.lat, lng: x.lng, url: x.u }))
    .filter((x) => x.name && Number.isFinite(x.m)).sort((a, b) => a.m - b.m);
  const near = (a, b) => a.lat && b.lat && Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 88000) < 80;
  const out = [];
  for (const x of all) {
    const dup = out.find((y) => near(x, y) || y.name.replace(/\s+/g, "") === x.name.replace(/\s+/g, ""));
    if (dup) { if (dup.name.length < 5 && x.name.length > dup.name.length) dup.name = x.name; continue; } // OSM의 "SK"처럼 상표만 적힌 이름은 긴 이름으로
    out.push(x);
    if (out.length >= 3) break;
  }
  return out.map((x) => {
    const brand = fuelBrand(x.name);
    // 지도 자료엔 "SK"처럼 상표만 적힌 곳이 있다 → "SK에너지 주유소"
    return { ...x, name: brand && x.name.replace(/\s+/g, "").length <= 5 && !/주유소/.test(x.name) ? `${brand} 주유소` : x.name, sub: brand };
  });
}
const isOfficialTourImage = (u) => /^https:\/\/(?:[\w-]+\.)?(?:visitkorea\.or\.kr|kto\.or\.kr)\//i.test(String(u ?? ""));
/** 주변 칸 한 곳(주유·충전 칸은 상세 화면이 뜬 뒤 충전소를 덧붙일 때도 쓴다) */
// 위경도(WGS84) → 다음 지도 좌표(WCONGNAMUL = GRS80 TM(38N 127E, FE 200000, FN 500000) × 2.5).
// 2026-10-19: 위경도를 그대로 넘겨 모든 주변시설 썸네일이 바다(빈 하늘색)로 나오던 것을 고쳤다. 서울시청으로 위치 확인.
// 주변시설 한 줄: 아이콘 · 이름 · 종류 · 캠핑장에서 직선거리(850m / 1.2km) · 지도. 빈 지도 그림 대신 작게 줄였다(소유자 2026-10-19).
// 프랜차이즈 브랜드 표식 [글자, 바탕색, 글자색] — 이름 앞부분으로 고른다(지점명은 무시)
const BRAND_MARKS = [
  [/^(GS25|지에스25)/i, "GS25", "#0aa1dd", "#fff"], [/^(CU|씨유)(\b|\s|[가-힣])/i, "CU", "#652d90", "#b4d334"], [/^(세븐일레븐|7-?eleven)/i, "7-ELEVEN", "#00795f", "#fff"],
  [/^(이마트24|emart24)/i, "emart24", "#ffd400", "#2b2b2b"], [/^(미니스톱|ministop)/i, "MINISTOP", "#004098", "#fff"], [/^(하나로마트|농협하나로|nh하나로)/i, "하나로", "#0b8c3a", "#fff"],
  [/^(이마트에브리데이|이마트 에브리데이)/i, "emart", "#ffd400", "#2b2b2b"], [/^(롯데마트|롯데슈퍼)/i, "LOTTE", "#e60012", "#fff"], [/^(홈플러스)/i, "Home+", "#e2001a", "#fff"],
  [/^(노브랜드)/i, "no brand", "#ffd700", "#2b2b2b"], [/^(다이소)/i, "DAISO", "#e60012", "#fff"], [/^(올리브영)/i, "OLIVE", "#9ac31c", "#fff"],
  [/^(S-?OIL|에쓰오일|에스오일)/i, "S-OIL", "#ffd500", "#1a1a1a"], [/^(GS칼텍스|GS)(\b|\s|[가-힣])/i, "GS", "#00a0e2", "#ff8200"], [/^(SK)(\b|\s|[가-힣])/i, "SK", "#ea002c", "#ff7a00"],
  [/^(현대오일뱅크|HD현대오일뱅크|오일뱅크)/i, "HD", "#00a650", "#fff"], [/^알뜰/, "알뜰", "#2d7d46", "#fff"],
];
function brandMark(name) {
  const n = String(name ?? "").trim();
  for (const [re, t, b, f] of BRAND_MARKS) if (re.test(n)) return [t, b, f];
  return null;
}
function nearbyCard(x) {
  const [label, baseIcon] = NEARBY_LABELS[x.type] ?? [x.type, "pin"];
  const icon = x.icon ?? baseIcon;
  const map = x.lat && x.lng ? `https://map.kakao.com/link/map/${encodeURIComponent(x.name)},${x.lat},${x.lng}` : x.url;
  const photo = x.image && /^https?:\/\//.test(x.image) ? x.image : "";
  // 실제 모습 사진(검색 API 썸네일 · 관광공사 사진): 64px로 보이고, 사진을 누르면 원문 글로 간다(줄 전체는 지도 링크).
  const open = x.imgU ? ` data-open="${esc(x.imgU)}" title="사진 원문 보기${x.imgS ? ` · ${esc(x.imgS)}` : ""}"` : "";
  // 사진이 없는 프랜차이즈는 브랜드 글자 표식(브랜드 색)으로(소유자 2026-10-23: “업체 로고를 보여주도록”)
  const brand = !photo ? brandMark(x.name) : null;
  const lead = brand ? `<span class="nb-logo" style="--lb:${brand[1]};--lf:${brand[2]}" aria-hidden="true">${esc(brand[0])}</span>` : photo ? `<img class="nb-thumb${x.imgU ? " nb-photo" : ""}" data-lds-blur src="${esc(photo)}" alt="${esc(x.name)} 사진" loading="lazy" decoding="async" referrerpolicy="no-referrer"${open} onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'nb-ic',innerHTML:this.dataset.ic}))" data-ic="${esc(ic(icon))}">` : `<span class="nb-ic">${ic(icon)}</span>`;
  const credit = photo && x.imgU ? `<small class="nb-credit">사진 · ${esc(x.imgS || "블로그")}</small>` : "";
  const dist = x.summary === true || !Number.isFinite(x.m) ? "" : km(x.m);
  const body = `${lead}<span class="nb-txt"><b>${esc(x.name)}</b><i>${esc(label)}${x.sub ? ` · ${esc(x.sub)}` : ""}${x.summary && x.summary !== true ? ` · ${x.summary}` : ""}</i>${credit}</span>${dist ? `<span class="nb-dist" aria-label="캠핑장에서 ${esc(dist)}">${esc(dist)}</span>` : ""}`;
  // 실제 모습: 좌표가 있으면 ‘로드뷰’(카카오 지도 로드뷰, 화면 안 팝업). 줄 자체는 지도 링크.
  const rv = x.lat && x.lng ? `<span class="nb-rv" role="button" tabindex="0" data-rv="${esc(`${x.lat},${x.lng}`)}" data-rv-name="${esc(x.name)}" aria-label="${esc(x.name)} 로드뷰 보기">${ic("roadview")}</span>` : "";
  const actions = `<span class="nb-actions">${rv}<span class="nb-go" aria-hidden="true">${ic("map")}</span></span>`;
  return map
    ? `<a class="nearby-place nb-row" href="${esc(map)}" target="_blank" rel="noopener" aria-label="${esc(x.name)} 지도 열기 · ${esc(label)}${dist ? ` · ${esc(dist)}` : ""}">${body}${actions}</a>`
    : `<div class="nearby-place nb-row">${body}</div>`;
}
/** 주변 > 주유 · 충전 칸에 가까운 전기차 충전소(최대 3곳)를 덧붙인다. ev: context/card.js evFor() 결과 */
function mountNearbyEv(ev) {
  const group = $("[data-energy]");
  if (!ev || !group) return;
  const places = group.querySelector("[data-energy-places]");
  // 아파트·입주민 전용 충전소는 외부인이 못 쓴다(원천의 이용 제한 표시로 다음 갱신부터 빠지며, 그 전까지 이름으로 거른다)
  const open = ev.list.filter((x) => !/아파트|APT|오피스텔|입주민|빌라|맨션/i.test(x.name ?? ""));
  if (!open.length) return;
  places.insertAdjacentHTML("beforeend", open.map((x) => nearbyCard({ type: "EV", name: x.name || "이름 없는 충전소", m: x.km * 1000, lat: x.lat, lng: x.lng, sub: x.fast === 1 ? "급속" : x.fast === 0 ? "완속" : "" })).join(""));
  group.closest(".nearby-hub")?.removeAttribute("hidden");
  const tab = $("[data-nb-tab='energy']");
  if (tab) {
    tab.hidden = false;
    const n = places.children.length;
    if (n && !tab.querySelector("i")) tab.insertAdjacentHTML("beforeend", `<i>${n}</i>`);
    if (!$("[data-nb-tab][aria-selected='true']:not([hidden])")) tab.click();
  } else group.hidden = false;
}
const NEARBY_ICON_RULES = [
  [/미술관|갤러리|아트센터/, "gallery"], [/키즈카페|키즈파크/, "kidscafe"], [/실내\s*놀이|플레이\s*센터/, "playground"], [/놀이터|어린이\s*놀이/, "playout"],
  [/온천|스파|찜질|사우나/, "onsen"], [/전통\s*시장|재래\s*시장|오일장|5일장|[가-힣]시장$|장터/, "market"],
  [/레포츠|레저|짚라인|집라인|래프팅|패러|카트|루지|서핑|번지/, "leports"], [/수목원|휴양림|숲|생태원/, "forest"], [/공원/, "park"],
];
// 관광·공공 시설에만 쓴다(맛집 이름의 ‘시장’·‘숲’ 같은 말로 아이콘이 바뀌지 않게).
const nearbyIcon = (type, text) => (type === "TOUR" || /^PUBLIC_/.test(type) ? NEARBY_ICON_RULES.find(([re]) => re.test(text))?.[1] : undefined);
function nearbyHubHtml(c, d) {
  const nearby = d?.nearby ?? {}, licensed = d?.nearby_licensed ?? {};
  const entry = (type, x = {}) => {
    const name = x?.name ?? x?.n;
    const m = Number(x?.m ?? x?.distance_m);
    // 소유자 2026-10-23: 주소는 지도로 보면 되니 빼고 딱 필요한 정보만 — 구분·유형(‘기타’ 제외)과 짧은 입장료
    const f = x.facts ?? {};
    const factSummary = [f["구분"] ?? (f["유형"] && f["유형"] !== "기타" ? f["유형"] : null), f["입장료"] && String(f["입장료"]).length <= 8 ? `입장료 ${f["입장료"]}` : null].filter(Boolean).join(" · ");
    // 아이콘(소유자 제공 2026-10-23): 이름·유형으로 더 맞는 그림을 고른다. 못 고르면 종류 기본 아이콘.
    const icon = nearbyIcon(type, `${name ?? ""} ${f["유형"] ?? ""}`);
    return name && Number.isFinite(m) ? { type, name, m, lat: x.lat, lng: x.lng, url: x.u ?? x.url, image: x.img ?? x.image, imgU: x.img_u, imgS: x.img_s, sub: x.sub && !/[시군구읍면동로길]\s*\d|번지|\(.+동\)/.test(x.sub) ? x.sub : undefined, summary: factSummary || undefined, icon } : null;
  };
  // 한 종류에 가까운 순 최대 3곳(이름이 같으면 하나로)
  const pick = (type, ...lists) => [...new Map(lists.flat().map((x) => entry(type, x)).filter(Boolean).sort((a, b) => a.m - b.m).map((x) => [x.name.replace(/\s+/g, ""), x])).values()].slice(0, 3);
  const k = (arr, re) => (arr ?? []).filter((x) => re.test(`${x.k ?? ""} ${x.n ?? ""}`));
  const conv = pick("CONVENIENCE", licensed.CONVENIENCE ?? [], nearby.conv ?? []);
  // 상비약 판매처는 보통 같은 편의점이다 → 편의점과 이름이 같으면 약국 칸에 넣지 않는다
  const otc = pick("OTC_MEDICINE", licensed.OTC_MEDICINE ?? []).filter((x) => !conv.some((y) => y.name === x.name));
  const toilet = c.nearby_toilets ?? {};
  const er = d?.extras?.er;
  const erList = er ? [{
    type: "HOSPITAL",
    name: `[응급실] ${er[0]}`,
    m: (Number(er[1]) || 0) * 1000,
    sub: er[2] || undefined, // 전화번호는 빼고 응급의료기관 구분만(전화는 줄을 누르면 연결)
    url: er[3] ? `tel:${er[3]}` : null,
  }] : [];
  // 아이콘은 스프라이트(#i-…)에 있는 것만(없는 id는 빈 칸으로 보인다)
  const publicLabels = { forest: ["휴양림", "forest"], rest: ["휴게소", "restarea"], indoorplay: ["실내놀이터", "playground"], pool: ["수영장", "swim"], leisure: ["레포츠", "leports"], museum: ["박물관", "museum"] };
  const publicGroups = Object.entries(nearby.public ?? {}).map(([kind, rows]) => {
    const [title, icon] = publicLabels[kind] ?? ["공공시설", "amenity"];
    return [`public-${kind}`, title, icon, rows.map((x) => entry(`PUBLIC_${kind.toUpperCase()}`, x)).filter(Boolean)];
  }).filter(([, , , rows]) => rows.length);
  // 소유자 2026-10-23: 탭은 편의점(편의점·마트·정육·캠핑용품)·병원(약국·병원·동물병원)·관광(박물관·수영장·실내놀이터·휴양림·관광지)으로 묶는다.
  // 묶어도 줄마다 원래 종류(마트·약국·휴양림 …)는 그대로 보인다. 탭 안은 가까운 순.
  const byDist = (...lists) => lists.flat().filter(Boolean).sort((a, b) => (a.m ?? 1e9) - (b.m ?? 1e9));
  // 같은 시설이 프로그램별로 여러 줄(‘…체육센터(수영 자유수영 화목)’ 등) → 괄호 앞 이름·위치가 같으면 하나로
  const pub = (kinds) => [...new Map(publicGroups.filter(([key]) => kinds.includes(key.replace("public-", ""))).flatMap(([, , , rows]) => rows)
    .map((x) => [`${x.name.replace(/\s*\(.*$/, "")}|${Math.round((x.lat ?? 0) * 1000)}`, { ...x, name: x.name.replace(/\s*\((?:수영|자유수영|강습)[^)]*\)\s*$/, "") }])).values()];
  const otherPublic = publicGroups.filter(([key]) => !["forest", "indoorplay", "pool", "museum"].includes(key.replace("public-", "")));
  // 화장실: 2km 안 전부(상세 toilet_list) — 없으면 카탈로그의 가까운 3곳
  const toiletRows = (d?.toilet_list ?? toilet.nearest ?? []).map((t) => entry("TOILET", { name: t.name, m: t.m, lat: t.lat, lng: t.lng, sub: t.h24 ? "24시간" : undefined })).filter(Boolean);
  const tourRows = (() => {
    const list = (nearby.tour ?? []).slice(0, 4).map((x) => entry("TOUR", x)).filter(Boolean);
    const ext = d?.extras ?? {};
    if (ext.pet) list.push({ type: "TOUR", name: "반려견 동반 여행지", sub: "한국관광공사 등록", summary: true, url: "https://korean.visitkorea.or.kr/" });
    if (ext.bf) list.push({ type: "TOUR", name: "무장애 여행지", sub: "한국관광공사(휠체어·유아차)", summary: true, url: "https://korean.visitkorea.or.kr/" });
    if (ext.tr?.length) {
      for (const [n, distKm, h, kind] of ext.tr.slice(0, 3)) {
        list.push({ type: "TOUR", name: `[걷기길] ${n}`, m: (Number(distKm) || 0) * 1000, sub: [kind, h ? `약 ${h}시간` : null].filter(Boolean).join(" · "), url: `https://map.kakao.com/link/search/${encodeURIComponent(n)}` });
      }
    }
    return list;
  })();
  const groups = [
    ["conv", "편의점", "store", byDist(conv, pick("MART", licensed.MART ?? [], k(nearby.mart, /supermarket|마트|greengrocer/)), pick("BUTCHER", licensed.BUTCHER ?? [], k(nearby.mart, /정육|바베큐|butcher/)), pick("GEAR", nearby.gear ?? []))],
    ["hospital", "병원", "cross", [...erList, ...byDist([...pick("PHARMACY", licensed.PHARMACY ?? [], k(nearby.medical, /약국|pharmacy|의약/)), ...otc].slice(0, 3), pick("HOSPITAL", k(nearby.medical, /병원|의료원|hospital|clinic/)).slice(0, 3), pick("VET", licensed.VET ?? [], nearby.vet ?? []))]],
    ["tour", "관광", "tour", byDist(pub(["museum", "pool", "indoorplay", "forest"]), tourRows)],
    ["food", "맛집", "food", (nearby.food ?? []).slice(0, 4).map((x) => entry("FOOD", x)).filter(Boolean)],
    ["toilet", "화장실", "toilet", toiletRows],
    ["fuel", "주유소", "fuel", fuelPlaces(nearby.fuel ?? [], licensed.FUEL ?? licensed.GAS_STATION)],
    ["rest", "휴게소", "restarea", pick("REST_AREA", k(nearby.rest, /REST_AREA|SERVICE_AREA|DROWSY_SHELTER/))],
    ...otherPublic,
  ].filter(([, , , rows]) => rows.length);
  // 충전소: /context/extras.json에서 화면이 뜬 뒤 덧붙인다(mountNearbyEv). 그때까지 칩·칸을 숨긴다.
  const energy = `<section class="nearby-group" id="nb-p-energy" role="tabpanel" aria-labelledby="nb-t-energy" data-energy hidden><div class="nearby-places" data-energy-places></div><p class="nearby-note" data-energy-note hidden></p></section>`;
  // 탭 순서(소유자 2026-10-23): 편의점·병원·관광·맛집·화장실·주유소·충전소·휴게소(·그 밖의 공공시설)
  const tabs = groups.map(([key, title, icon, rows]) => ({ key, title, icon, n: rows.length }));
  const at = tabs.findIndex((t) => !["conv", "hospital", "tour", "food", "toilet", "fuel"].includes(t.key));
  tabs.splice(at < 0 ? tabs.length : at, 0, { key: "energy", title: "충전소", icon: "bolt", n: 0, hide: true });
  const tabsHtml = `<div class="nb-tabs" role="tablist" aria-label="주변시설 종류">${tabs.map((t, i) => `<button type="button" role="tab" id="nb-t-${t.key}" data-nb-tab="${t.key}" aria-controls="nb-p-${t.key}" aria-selected="${i === 0 && !t.hide}"${t.hide ? " hidden" : ""}>${ic(t.icon)}${esc(t.title)}${t.n ? `<i>${t.n}</i>` : ""}</button>`).join("")}</div>`;
  return `<section class="d-sec nearby-hub" id="sec-nearby"${groups.length ? "" : " hidden"}><div class="sec-head">${iconTitle("nearby-hub", "주변시설")}<span class="sec-note">${tip("<b>주변 정보</b><span>편의점·마트·정육·약국·동물병원·주유소는 인허가·공공 데이터, 병원·휴게소·화장실은 공공·지도 데이터, 관광·맛집은 한국관광공사 데이터, 휴양림·수영장·실내놀이터·레포츠·박물관은 공개 공공시설 색인과 원문 링크로 연결합니다. 종류마다 가까운 곳 최대 3곳(관광·맛집 4곳)을 보여요. 운영 시간과 영업 여부는 원문에서 다시 확인하세요.</span>")}</span></div>${tabsHtml}<div class="nearby-groups">${groups.map(([key, , , rows], i) => `<section class="nearby-group" id="nb-p-${key}" role="tabpanel" aria-labelledby="nb-t-${key}"${i ? " hidden" : ""}><div class="nearby-places">${rows.map(nearbyCard).join("")}</div></section>`).join("")}${energy}</div></section>`;
}
function reviewHtml(d, c) {
  const rv = d?.rv ?? c?.rv;
  const total = rv?.n ?? 0;
  if (!rv || (!rv.p?.length && !rv.c?.length && !total)) return "";
  const fact = { g: "m", src: { label: "블로그·카페 방문자 후기 빅데이터 분석", url: c?.gc_url || "https://www.gocamping.or.kr/" } };
  const block = (label, rows, cls, icon) => `<div class="review-block ${cls}"><span>${ic(icon)}${label}</span><div>${rows?.length ? rows.map(([topic, count]) => `<b>${esc(normTopic(topic))} <i>${count}</i></b>`).join("") : `<span class="review-empty">없음</span>`}</div></div>`;
  return `<section class="d-sec review-summary"><div class="sec-head">${iconTitle("rating", "평가")}<span class="sec-note">${srcTip(fact, "후기 장단점 분석")}</span></div><div class="review-summary-grid">${block("장점", rv.p, "pro", "thumb-up")}${block("단점", rv.c, "con", "thumb-down")}</div></section>`;
}
function bookingRank(channel) {
  const hay = `${channel?.platform_id ?? ""} ${channel?.platform_name ?? ""} ${channel?.url ?? ""}`.toLowerCase();
  if (/campit|캠핏/.test(hay)) return 0;
  // 네이버 카페·블로그는 운영자 페이지일 수 있으므로, 네이버 예약 경로만 2순위로 본다.
  if (/booking\.naver\.com|m\.booking\.naver\.com|naver\.me|naver[_ -]?reservation|네이버\s*예약/.test(hay)) return 1;
  if (/thank.?camp|땡큐/.test(hay)) return 2;
  if (/foresttrip|숲나들|knps|국립공원|huyang/.test(hay)) return 3;
  if (/gocamping|고캠핑/.test(hay)) return 6;
  if (channel?.kind === "online") return 4;
  if (channel?.kind === "homepage") return 4;
  if (channel?.kind === "phone") return 5;
  return 10;
}
const DEAD_BOOKING = /(^|\.)ticketplay\.zone$|(^|\.)(example\.(com|org|net)|localhost)$/i;
function liveBookingUrl(u) {
  try {
    const h = new URL(u).hostname;
    return h && h.includes(".") && !DEAD_BOOKING.test(h); // 점 없는 호스트(“http://https////…”, 한글 키워드 주소)는 깨진 주소
  } catch { return false; }
}
// 네이버 예약 상세 주소(booking.naver.com/…/bizes/번호)는 고캠핑 등록값이 낡아 ‘운영하지 않는 예매 페이지’로 가는 경우가 있고,
// robots.txt가 모든 봇을 막아 자동으로 살아 있는지 확인할 수 없다(소유자 2026-10-20). → 네이버 검색(캠핑장 이름·시군구)으로 연다.
// 검색 결과의 플레이스 카드에 지금 쓰는 ‘예약’ 버튼이 나온다.
const NAVER_BOOKING_DEEP = /^https?:\/\/(m\.)?booking\.naver\.com\/booking\/\d+\/bizes\/\d+/i;
const naverSearchUrl = (c) => `https://search.naver.com/search.naver?query=${encodeURIComponent(`${c.sigungu ?? ""} ${nameOf(c).name} 예약`.trim())}`;
function bookingChannels(c) {
  // 땡큐캠핑 엔진에서 같은 업장(이름·시군구 일치)을 찾았으면, 등록 경로에 없을 때 날짜별 예약 화면을 덧붙인다.
  const tq = c.tq?.s && !(c.booking?.channels ?? []).some((x) => /thankqcamping|camperstory/.test(x?.url ?? "")) ? [{ platform_id: "thankqcamping", platform_name: "땡큐캠핑", url: THANKQ_VIEW(c.tq.s), kind: "online", confidence: 0.7, evidence: ["땡큐캠핑 업장 검색(이름·시군구 일치)"] }] : [];
  return [...(c.booking?.channels ?? []), ...tq]
    .filter((x) => x?.url && liveBookingUrl(x.url) && !c.dl?.includes(x.url)) // c.dl: 열어 보니 없는 링크(check-links.mjs)
    .map((x) => (NAVER_BOOKING_DEEP.test(x.url) ? { ...x, url: naverSearchUrl(c), registered_url: x.url, evidence: [...(x.evidence ?? []), "네이버 검색에서 현재 예약 버튼으로 연결"] } : x))
    .sort((a, b) => bookingRank(a) - bookingRank(b) || Number(b.confidence ?? 0) - Number(a.confidence ?? 0));
}
function bookingLabel(channel) {
  const hay = `${channel?.platform_id ?? ""} ${channel?.platform_name ?? ""} ${channel?.url ?? ""}`.toLowerCase();
  if (/campit|캠핏/.test(hay)) return "캠핏";
  if (/booking\.naver\.com|m\.booking\.naver\.com|naver\.me|naver[_ -]?reservation|네이버\s*예약/.test(hay)) return "네이버 예약";
  if (/thank.?camp|땡큐/.test(hay)) return "땡큐캠핑";
  if (/foresttrip|숲나들/.test(hay)) return "숲나들e";
  if (/knps|국립공원/.test(hay)) return "국립공원";
  if (/gocamping|고캠핑/.test(hay)) return "고캠핑";
  if (channel?.kind === "homepage") return "홈페이지";
  return serviceText(channel?.platform_name, 20) || "온라인 예약";
}
// 캠퍼가 많이 쓰는 순: 캠핏 → 네이버 예약 → 땡큐캠핑 → 숲나들e·국립공원 → 기타 온라인 → 홈페이지 → 고캠핑.
// 1순위를 대표 버튼으로, 2·3순위는 대안 링크로 남겨 한 곳이 죽어도 예약이 끊기지 않게 한다.
function primaryBooking(c) {
  return bookingOptions(c)[0] ?? null;
}
function bookingOptions(c) {
  const seen = new Set();
  const out = [];
  for (const ch of bookingChannels(c)) {
    if (ch.kind !== "online" && ch.kind !== "homepage") continue;
    const label = bookingLabel(ch);
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ch);
    if (out.length >= 3) break;
  }
  if (c.gc_url && liveBookingUrl(c.gc_url) && !seen.has("고캠핑") && out.length < 3) {
    out.push({ url: c.gc_url, kind: "online", platform_name: "고캠핑", platform_id: "gocamping" });
  }
  return out;
}
function getAllBookingChannels(c) {
  const seen = new Set();
  const list = [];
  for (const ch of bookingChannels(c)) {
    if (ch.kind !== "online" && ch.kind !== "homepage") continue;
    const label = bookingLabel(ch);
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({
      platform: ch.platform_id || key,
      name: label,
      title: `${label}에서 예약하기`,
      url: ch.url,
      kind: "online",
      rank: bookingRank(ch),
    });
  }
  if (c.gc_url && liveBookingUrl(c.gc_url) && !seen.has("고캠핑")) {
    seen.add("고캠핑");
    list.push({
      platform: "gocamping",
      name: "고캠핑",
      title: "고캠핑에서 예약하기",
      url: c.gc_url,
      kind: "online",
      rank: 6,
    });
  }
  if (c.homepage && liveBookingUrl(c.homepage) && !seen.has("홈페이지") && !c.dl?.includes(c.homepage)) {
    seen.add("홈페이지");
    list.push({
      platform: "homepage",
      name: "공식 홈페이지",
      title: "공식 홈페이지에서 예약하기",
      url: c.homepage,
      kind: "homepage",
      rank: 5,
    });
  }
  list.sort((a, b) => a.rank - b.rank);
  const tel = telText(c.tel);
  if (tel) {
    const digits = tel.replace(/[^\d+]/g, "");
    if (digits) {
      list.push({
        platform: "phone",
        name: "전화 예약",
        title: `전화로 예약 ${tel}`,
        tel: digits,
        telFmt: tel,
        kind: "phone",
        rank: 99,
      });
    }
  }
  return list;
}
// 예약 오픈 방식은 시각 정보와 분리해 아이콘으로도 즉시 구분한다.
// ‘선착순’이 포함된 원문만 사람 아이콘을 쓰고, 나머지 오픈 일정은 시계로 표시한다.
function openingIcon(label = "") {
  return ic(/선착순/.test(String(label)) ? "first-come" : "clock");
}
function bookingSource(channel, label = "대표 예약 채널") {
  const evidence = Array.isArray(channel?.evidence) ? channel.evidence.join(" · ") : "";
  return sourceFact({
    g: "c",
    src: { label: "등록된 예약 경로", url: channel?.url, quote: [bookingLabel(channel), evidence].filter(Boolean).join("\n") },
  }, label);
}
function reserveCard(c) {
  const options = bookingOptions(c);
  const main = options[0] ?? null;
  const alts = options.slice(1);
  const o = openingOf(c) ?? (S.openings.get(String(c.id)) ?? null);
  const altHtml = alts.length
    ? `<div class="rs-alts"><span>다른 예약처</span>${alts.map((ch, i) => `<a href="${esc(ch.url)}" target="_blank" rel="noopener">${i + 2}순위 · ${esc(bookingLabel(ch))}</a>`).join("")}</div>`
    : "";
  return `<div class="reserve">
    <div class="rs-top"><span>${esc(main ? bookingLabel(main) : "예약")}${main ? " · 1순위" : ""}</span>${o ? `<span class="rs-dd">${esc(o.txt ?? o.kind)}</span>` : ""}</div>
    ${o ? `<p class="rs-open">${openingIcon(o.label)}<span><b>${esc(ksDateTimeStr(o.at))}</b><span>${esc(o.label ?? "")}</span></span></p>` : ""}
    <div class="rs-btns">
      ${main ? reserveSplit(c, { inline: true }) : ""}
      ${c.tel ? `<a class="btn ghost" href="tel:${esc(c.tel)}">${ic("phone")}전화</a>` : ""}
    </div>
    ${altHtml}
  </div>`;
}
function galleryHtml(c) {
  let ph = photosOf(c);
  if (!ph.length) {
    const fallback = themeImg(c.th?.[0] ? c.th[0].toUpperCase() : "AUTO");
    return `<div class="gallery"><div class="gal-grid n1"><div class="gal-cell">${imageTag(fallback, esc(nameOf(c).name), { eager: true, sizes: "100vw" })}</div></div></div>`;
  }
  const alt = esc(nameOf(c).name);
  const have = new Set(ph.map(photoName));
  const more = (S.detailCache.get(c.id)?.gcd?.photos ?? []).filter((u) => !have.has(photoName(u))).length;
  const shown = Math.min(ph.length, 5);
  const grid = `<div class="gal-grid n${shown}">${ph.slice(0, 5).map((u, i) => `<button type="button" class="gal-cell" data-gal="${i}">${imageTag(u, i ? "" : alt, { eager: !i, sizes: "(max-width: 759px) 100vw, 65vw" })}${more && i === shown - 1 ? `<span class="cand-zoom-badge">${ic("search")}사진 +${more}장</span>` : ""}</button>`).join("")}</div>`;
  const rail = `<div class="gal-rail">${carousel(c, { eager: true, cls: "car-gal" })}</div>`;
  return `<div class="gallery">${grid}${rail}</div>`;
}
async function detailView(id) {
  if (S.byId.get(id) && String(S.byId.get(id).id) !== id) { history.replaceState(null, "", `${APP_BASE}place/${encodeURIComponent(S.byId.get(id).id)}`); id = String(S.byId.get(id).id); }
  await ensureFull([id]);
  const c = S.byId.get(id);
  if (c) pushRecent(id);
  if (!c) return `<div class="empty">${ic("search")}<b>캠핑장을 찾지 못했어요</b><a class="btn ghost" href="${APP_BASE}">찾기로</a></div>`;
  const listEntry = pendingListDetailEntry && pendingListDetailEntry.id === String(id) && Date.now() - pendingListDetailEntry.at < 15000;
  pendingListDetailEntry = null;
  postViewLog(id, listEntry ? "list" : "direct");
  logEvent("detail", { id, once: `d:${id}` });
  const d = await detailOf(id);
  const f = facts(c), { tag } = nameOf(c);
  const spec = ["size", "park", "power", "fire", "ground", "shelter", "sanitary", "hot", "pet"];
  const known = spec.filter((k) => f[k]).length;
  const o = openingOf(c);
  const us = usage(c, d);
  const extraUsageRows = profileUsageRows(d, "EXTRA_FEE", "기타");
  const usageRows = us.filter(([, x]) => x).map(([l, x, icon]) => `<div class="use"><dt>${icon ? ic(icon) : ""}${l}</dt><dd><span class="use-val">${factValueHtml({ ...x, v: wonText(detailValue(x)) })}${asOfMention(x)}</span><span class="use-meta">${dot(x.g)}${srcTip(x, l)}</span></dd></div>`).join("");
  const usageBlock = usageRows || extraUsageRows
    ? `<section class="d-sec" id="sec-usage"><div class="sec-head">${iconTitle("usage-info", "이용 정보")}</div><dl class="uses">${usageRows}${extraUsageRows}</dl></section>`
    : `<section class="d-sec" id="sec-usage"><div class="sec-head">${iconTitle("usage-info", "이용 정보")}</div><p class="muted" style="padding: 18px 0; color: var(--ink-3); font-size: .88rem;">등록된 상세 이용 정보가 없습니다.</p></section>`;
  return `<article class="detail" data-id="${esc(c.id)}"><div class="d-bar"><a class="icon-btn" href="${APP_BASE}" data-back aria-label="뒤로">${ic("left")}</a><span class="d-bar-acts">${heartBtn(c, { label: true })}<button class="d-share" type="button" data-share-place="${esc(c.id)}" aria-label="링크 공유">${ic("share")}<span>공유</span></button></span></div><header class="d-head"><div class="d-head-main"><p class="d-eyebrow">${c.sido && c.sigungu ? `<a class="d-region-link" href="${regionHref(sidoShort(c.sido), c.sigungu)}">${esc(region(c))}</a>` : esc(region(c))}${c.op && OP[c.op] ? ` · ${OP[c.op]}` : tag ? ` · ${esc(tag)}` : ""}${!c.st?.length && typeLine(c) ? ` · ${esc(typeLine(c))}` : ""}</p><h1 class="d-title">${titleHtml(c)}</h1>${opBadge(c)}${c.line ? `<p class="d-line">${esc(serviceText(c.line, 400))}${c.gc_url ? srcTip({ g: "c", src: { label: "고캠핑 소개", url: c.gc_url, quote: c.line } }, "한 줄 소개") : ""}</p>` : ""}<div class="d-bdgs">${stayBadges(c)}${badges(c, 14, 10)}</div></div><aside class="d-side">${reserveCard(c, d)}</aside></header>${galleryHtml(c)}<nav class="d-jump-bar" aria-label="상세 카테고리"><div class="d-jump-in">${[["sec-price", "요금"], ...(c.layout_images?.length || d?.layout?.images?.length ? [["sec-layout", "배치도"]] : []), ["sec-usage", "정보"], ["sec-rules", "규칙"], ["sec-reviews", "후기"], ["sec-nearby", "주변"], ["sec-events", "행사"], ["sec-info", "업체"]].map(([id, l], i) => `<a href="#${id}" data-jump="${id}"${i === 0 ? " aria-current" : ""}>${l}</a>`).join("")}</div></nav><div class="d-body"><div class="d-main">${winterClosedConflict(c) ? `<div class="theme-closed-alert warning" style="margin-bottom:14px;border-left:4px solid #f59e0b;background:#fffbeb;padding:12px 14px;border-radius:10px;display:flex;gap:10px;font-size:13px;line-height:1.5;">${ic("info")}<div><strong>동계 운영 사전 확인 권장</strong><p style="margin:2px 0 0;color:var(--ink-2);">공식 등록상 동계 미운영(봄~가을)으로 표기되어 있으나, 최근 운영자 예약 및 이용 사실이 확인되었습니다. 늦가을·동계 방문 시에는 업장(${esc(c.tel || "전화")})으로 실제 운영 여부를 확인하세요.</p></div></div>` : ""}${siteTypesHtml(c, d)}${siteProductsHtml(c, d)}${specSection(c, d)}${priceHtml(c, d)}${bookingHtml(c, d)}${usageBlock}${amenityHtml(c, d)}${houseRulesHtml(c, d)}<section class="d-sec" data-cond hidden></section>${operatorHtml(d, c)}${programsHtml(d)}${layoutHtml(d, c)}<section class="d-sec site-picks-sec" id="sec-site-picks" data-site-picks hidden></section>${operatorMediaHtml(d)}${mediaHubHtml(d, c)}${reviewHtml(d, c)}${reviewLinksHtml(d, c)}${nearbyHubHtml(c, d)}
        ${similarHtml(c)}<section class="d-sec cctv-sec" id="sec-cctv" data-cctv-near hidden></section>
        <section class="d-sec ev-sec" id="sec-events" data-events><div class="sec-head">${iconTitle("fest", "행사")}</div><div data-events-body></div></section>
        ${infoHtml(c)}
        ${introHtml(d)}
        ${commentsHtml(c)}
        <section class="d-sec" data-opform-sec hidden></section>
      </div>
    </div>
    <div class="d-dock">${reserveDock(c)}</div>
  </article>`;
}

// ── 벤치마크(t39 #37): 주변 비슷한 캠핑장 3곳 ─────────────────
// 같은 숙박 형태(오토·글램핑·카라반…)를 하나라도 가진 곳 중 40km 안에서 가까운 순. 사진 있는 곳만, 공원 원장 제외.
// 추천(주변 캠핑장)은 업장 정보가 어느 정도 있는 곳만(소유자 2026-10-22: 정보도 거의 없고 사진은 남의 음식 사진인 곳이 추천됨).
// 전화·홈페이지·소개·요금·사이트 종류·편의시설·규격·후기 중 2가지 이상. 검색·지도 목록에서는 빼지 않는다.
const infoRich = (x) => (x._ir ??= [x.tel, x.homepage, x.line, x.fee, x.st?.length, x.amenities?.length, x.sizes?.length, x.rv?.n].filter(Boolean).length >= 2);
function similarNearby(c, n = 3) {
  if (!Number.isFinite(c?.lat) || !Number.isFinite(c?.lng)) return [];
  const mine = new Set(stayKinds(c));
  return S.camps
    .filter((x) => String(x.id) !== String(c.id) && Number.isFinite(x.lat) && Number.isFinite(x.lng) && !isPublicPark(x) && coreBrowseEligible(x) && x?.quality?.status !== "REJECTED" && hasPhoto(x) && infoRich(x))
    .map((x) => ({ x, km: km2(c, x), share: mine.size ? stayKinds(x).filter((k) => mine.has(k)).length : 1 }))
    .filter((r) => r.km <= 40 && r.share > 0)
    // 가장 가까운 곳부터(소유자 2026-10-31). 거리가 같으면 정보량이 많은 곳을 앞에.
    .sort((a, b) => a.km - b.km || rich(b.x) - rich(a.x))
    .slice(0, n);
}
function similarHtml(c) {
  const rows = similarNearby(c);
  if (!rows.length) return "";
  return `<section class="d-sec sim-sec" id="sec-similar" data-similar><div class="sec-head">${iconTitle("tent", "주변 캠핑장")}</div>
    <div class="rail sim-rail">${rows.map(({ x, km }) => `<div class="sim-item"><span class="sim-km">${ic("pin", "inline")}${km < 10 ? km.toFixed(1) : Math.round(km)}km</span>${card(x, 9)}</div>`).join("")}</div></section>`;
}

// ── 상세 보강(2026-10-18 소유자: 정보가 너무 부족) ─────────────────
const GRADE_OF = { CONFIRMED: "c", OPERATOR: "c", VERIFIED: "v", MENTION: "m" };
// 후기·게시글에서 온 값이 올해 글이 아니면 값 오른쪽에 “(2025.09.16 기준)”을 붙인다(소유자 2026-10-19).
function asOf(at) {
  const t = Date.parse(at ?? "");
  if (!Number.isFinite(t)) return "";
  const d = new Date(t);
  if (d.getFullYear() >= new Date().getFullYear()) return "";
  return `<em class="asof">(${ksDateStr(t)} 기준)</em>`;
}
const asOfMention = (x) => (x?.g === "m" ? `<span class="badge-check">확인필요</span>${asOf(x.src?.at)}` : "");
const SRC_LABEL = { gocamping: "한국관광공사 고캠핑 등록값", gocamping_intro: "고캠핑 소개글", kakao_local: "카카오 장소 분류", naver_local: "네이버 장소 분류", operator_homepage: "운영자 홈페이지", blog_mention: "블로그 후기 언급", cafe_mention: "카페 글 언급", kin: "지식iN 언급" };
// 추가 요금·대여(EXTRA_FEE)와 샤워·위생(SANITARY) 프로필 값을 상세 섹션으로(영우 님 2026-11-04 승인). 값이 없으면 섹션을 만들지 않는다.
const PIECE_IC = (t) => (/샤워|탈수|드라이|화장실|세면/.test(t) ? "bath" : /장작|화로|숯/.test(t) ? "flame" : /입실|퇴실|연장/.test(t) ? "clock-in" : /대여|렌탈/.test(t) ? "cart" : /개수대|설거지/.test(t) ? "fountain" : "won");
function factPieces(v) {
  return String(v ?? "").split(/\s+·\s+|\n+/).map((t) => t.trim()).filter(Boolean).map((t) => {
    const w = t.split(/\s+/); const i = w.findIndex((x) => /\d/.test(x));
    return i > 0 ? [w.slice(0, i).join(" "), w.slice(i).join(" ")] : ["", t];
  });
}
// 추가 요금·대여는 이용 정보 안에 합쳐 표시한다. 샤워·위생은 편의시설과
// 같은 수량을 반복하므로 별도 섹션으로 렌더링하지 않는다.
function profileUsageRows(d, key, other = "기타") {
  const x = profFact(PF(d, key));
  if (!x?.v || /^업장 미공지/.test(String(x.v))) return "";
  return factPieces(x.v).map(([l, v]) => {
    const label = /인원/.test(`${l} ${v}`) ? "추가 인원" : (l || other);
    return `<div class="use"><dt>${ic(PIECE_IC(l + v))}${esc(label)}</dt><dd><span class="use-val">${esc(l ? wonText(v) : v)}</span><span class="use-meta">${dot(x.g)}${srcTip(x, "추가 요금·대여")}</span></dd></div>`;
  }).join("");
}
const extraFeeSection = () => "";
const sanitarySection = () => "";

function detailedOpeningCycle(value) {
  const s = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!s || /통신판매|중개자|예약.?이용 책임|오픈 일정은 캠핑장이 정한다|운영자 안내|홈페이지마다|홈페이지\s*(?:공지|예약\s*안내)|일정을 따른다/.test(s)) return "";
  return /(?:매월|매주|매일|첫째|둘째|셋째|넷째|마지막|요일|\d{1,2}\s*일|(?:월|화|수|목|금|토|일)요일)/.test(s) ? s : "";
}
function iconTitle(icon, label) { return `<div class="sec-title">${ic(icon, "line")}<h2>${esc(label)}</h2></div>`; }
// 화면에서 쓰는 문장은 데이터 원문을 그대로 반복하지 않는다. 공통 규칙으로 공백·목록기호를
// 정리하고 한 줄 길이만 남긴다. 원문과 출처는 항상 srcTip()의 작은 i에 보관한다.
function serviceText(value, limit = 44) {
  let text = String(value ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/^[\s*#·•\-–—√✓✔※▶►▷■□●○◆◇★☆>]+/, "")
    .replace(/\s*([,.:;])\s*(?!\d)/g, "$1 ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return "";
  text = text
    .replace(/사이트\s*옆\s*주차/g, "텐트 옆 주차")
    .replace(/얼리\s*체크인/g, "얼리 입실")
    .replace(/레이트\s*체크아웃/g, "레이트 퇴실")
    .replace(/바베큐/g, "바비큐")
    .replace(/공동취사장|취사장/g, "개수대")
    .replace(/샤워장/g, "샤워실")
    .replace(/가격\s*부담/g, "요금 부담")
    .replace(/반려동물\s*동반/g, "반려견 동반")
    .replace(/동반\s*가능\s*\(/g, "동반 가능 (")
    .replace(/^연중\s*운영$/, "사계절 운영")
    .replace(/(\d{1,3}(?:,\d{3})+|\d{4,})(\s*W)/g, (_, n, w) => `${fmt(Number(n.replace(/,/g, "")))}${w}`);
  // 상세 내용(limit 44 이상)은 중간에서 자르지 않고 전부 보인다. 아주 길면 화면에서 4줄 + 더보기(fitLongText). 짧은 이름표만 자른다(영우 님 2026-10-21).
  if (limit >= 44) return text.replace(/[\s,;:]+$/, "");
  const sentence = text.match(/^(.+?(?:[.!?]|다\.|요\.|함\.|됨\.))(?:\s|$)/)?.[1] ?? text;
  if (sentence.length <= limit) return sentence.replace(/[\s,;:]+$/, "");
  const cut = sentence.slice(0, limit);
  const at = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf("·"), cut.lastIndexOf(","));
  return `${(at > limit * .58 ? cut.slice(0, at) : cut).replace(/[\s,;:]+$/, "")}…`;
}
function sourceName(value, fallback = "원문") {
  const text = String(value ?? "").trim();
  if (/campfit|캠핏/i.test(text)) return "캠핏";
  if (/thank.?camp|땡큐캠핑/i.test(text)) return "땡큐캠핑";
  if (/naver|네이버/i.test(text)) return "네이버";
  if (/youtube|유튜브/i.test(text)) return "YouTube";
  if (/instagram|인스타/i.test(text)) return "Instagram";
  if (/facebook|페이스북/i.test(text)) return "Facebook";
  if (/tiktok|틱톡/i.test(text)) return "TikTok";
  if (/blog|블로그/i.test(text)) return "블로그";
  if (/cafe|카페/i.test(text)) return "카페";
  return text && text.length <= 18 ? text : fallback;
}
function sourceFact(item, fallback = "원문", quote) {
  return {
    g: "m",
    src: {
      label: sourceName(item?.src ?? item?.source?.label, fallback),
      url: item?.url,
      at: item?.date ?? item?.at,
      quote: quote ?? item?.quote ?? item?.title ?? item?.text ?? item?.snippet,
    },
  };
}
function detailValue(x, fallback = "확인필요") { return x?.v ? serviceText(x.v, 48) || fallback : fallback; }
// 핵심 값(시간·요금·규격)과 근거성 보조 문구를 분리해 핵심 정보가 먼저 읽히게 한다.
function factValueHtml(x, fallback = "확인필요") {
  const text = detailValue(x, fallback);
  // ‘조례 기준 14:00 부터’처럼 수식어가 값 앞에 붙은 조각은 수식어와 값으로 나눈다(소유자 2026-10-22: 값이 더 잘 보이게)
  const parts = text.split(/\s*·\s*/).filter(Boolean).flatMap((p) => { const m = p.match(/^((?:업장\s*미공지|(?:법정|조례|표준)\s*(?:기준|상한)(?:\s*참고)?)\s*)+(?=\S)/); return m && p.slice(m[0].length).trim() ? [m[0].trim(), p.slice(m[0].length).trim()] : [p]; });
  const notes = parts.filter((p) => /업장\s*미공지|법정|조례|기준\s*참고|참고값/.test(p));
  if (!notes.length) return esc(text);
  const main = parts.filter((p) => !notes.includes(p));
  const valueParts = main.length ? main : (parts.find((p) => /\d/.test(p)) ? [parts.find((p) => /\d/.test(p))] : [parts[0] || fallback]);
  const value = valueParts.map((p) => clockText(p) ?? p).join(" · ");
  const noteParts = parts.filter((p) => !valueParts.includes(p) && /업장\s*미공지|법정|조례|기준\s*참고|참고값/.test(p));
  return `${esc(value)}${noteParts.length ? `<span class="fact-note">${esc(noteParts.join(" · "))}</span>` : ""}`;
}
function openProductModal(prod) {
  if (!prod) return;
  document.getElementById("sp-modal")?.remove();
  const photos = prod.photos || (prod.img ? [prod.img] : []);
  const floor = campFloorText(prod.floor), size = campSizeText(prod.size), power = campPowerText(prod.power), desc = campProductDesc(prod.desc);
  const gallery = photos.map((u, i) => `<button type="button" class="sp-gallery-btn" data-sp-img-idx="${i}" aria-label="${esc(prod.name)} 사진 ${i + 1} 크게 보기"><img data-lds-blur src="${esc(u)}" alt="${esc(prod.name)}" loading="lazy" referrerpolicy="no-referrer"><span class="sp-gallery-zoom-badge">${ic("search")}</span></button>`).join("");
  document.body.insertAdjacentHTML("beforeend", `<div class="sp-modal-backdrop" id="sp-modal"><div class="sp-modal-content"><button type="button" class="sp-modal-close" data-sp-close aria-label="닫기">✕</button><h3 class="sp-modal-title">${esc(prod.name)}</h3><div class="sp-badges">${floor ? `<span class="sp-badge">${esc(floor)}</span>` : ""}${size ? `<span class="sp-badge">${esc(size)}</span>` : ""}${power ? `<span class="sp-badge accent">${esc(power)}</span>` : ""}</div>${prod.price ? `<p class="sp-price" style="font-size:16px;margin:8px 0 10px;">1박 ${fmt(prod.price)}원~</p>` : ""}${desc ? `<p class="sp-desc" style="white-space:normal;margin-bottom:12px;">${esc(desc)}</p>` : ""}${photos.length ? `<div class="sp-modal-gallery">${gallery}</div>` : ""}</div></div>`);
  const modal = document.getElementById("sp-modal");
  modal?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-sp-img-idx]");
    if (btn) {
      e.stopPropagation();
      const idx = Number(btn.getAttribute("data-sp-img-idx")) || 0;
      openLightboxUrls(photos.map((u, i) => ({
        src: u,
        cap: `${prod.name} 실물 사진 (${i + 1}/${photos.length})`
      })), idx, `${prod.name} 실물 사진`);
    }
  });
}
function siteProductsHtml(c, d) {
  const prods = d?.site_products || [];
  if (!prods.length) return "";
  // 주차요금 안내·영업배상책임보험 같은 안내 행은 사이트 상품이 아니다(원본은 그대로, 카드만 제외)
  const isNoticeRow = (p) => !p || /^(?:주차\s*요금\s*안내|영업배상책임보험|보험\s*안내)$/.test(String(p.name ?? "").trim());
  const shown = prods.map((p, idx) => ({ p, idx })).filter(({ p }) => !isNoticeRow(p));
  if (!shown.length) return "";
  const cards = shown.map(({ p, idx }) => {
    const thumb = p.photos?.[0] || p.img || "";
    const cnt = p.photos?.length || 0;
    const priceStr = p.price ? `${fmt(p.price)}원~` : (p.fee_text || "");
    const floor = campFloorText(p.floor), size = campSizeText(p.size), power = campPowerText(p.power), desc = campProductDesc(p.desc);
    return `<div class="sp-card" data-sp-idx="${idx}" role="button" tabindex="0" aria-label="${esc(p.name)} 사진"><div class="sp-thumb-wrap">${thumb ? `<img class="sp-thumb" data-lds-blur src="${esc(thumb)}" alt="${esc(p.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.closest('.sp-thumb-wrap').innerHTML='<div class=\\\'sp-thumb\\\' style=\\\'display:flex;align-items:center;justify-content:center;color:#98a2b3;\\\'>${esc(ic("tent"))}</div>';">` : `<div class="sp-thumb" style="display:flex;align-items:center;justify-content:center;color:#98a2b3;">${ic("tent")}</div>`}${cnt > 1 ? `<span class="sp-photo-cnt">${cnt}장</span>` : ""}</div><div class="sp-body"><h4 class="sp-title">${esc(p.name)}</h4><div class="sp-badges">${floor ? `<span class="sp-badge">${esc(floor)}</span>` : ""}${size ? `<span class="sp-badge">${esc(size)}</span>` : ""}${power ? `<span class="sp-badge accent">${esc(power)}</span>` : ""}</div>${priceStr ? `<p class="sp-price">${esc(priceStr)}</p>` : ""}${desc ? `<p class="sp-desc">${esc(desc)}</p>` : ""}</div></div>`;
  }).join("");
  return `<section class="d-sec sp-sec"><div class="sec-head">${iconTitle("tent", "구역·객실별 실물 사진 & 세부 규격")}<span class="sec-side" style="font-size:12px;color:var(--ink-3);font-weight:700;">${shown.length}개 구역</span></div><div class="sp-rail rail">${cards}</div></section>`;
}
function siteTypesHtml(c, d) {
  const list = d?.site_types ?? (c.st ?? []).map(([code, count, g, sub]) => ({ code, count, sub, grade: g === "o" ? "OPERATOR" : "CONFIRMED" }));
  if (!list.length) return "";
  const isMove = isMoveParking(c);
  const tiles = list.map((t) => {
    const meta = ST[t.code] ?? { label: t.code, icon: "tent" };
    const unit = t.code === "GLAMPING" || t.code === "CARAVAN" || t.code === "HOUSE" ? "동" : "면";
    const x = { v: meta.label, g: GRADE_OF[t.grade] ?? "c", src: { label: SRC_LABEL[t.src] ?? t.src, url: t.url, at: t.at, quote: t.quote } };
    // 320px의 2열 카드도 낱글자씩 쪼개지지 않게 한다. 복합 명칭은 가운데점에서만
    // 줄바꿈 기회를 주므로 “오토캠핑”은 한 단어로, “숙박·특별휴양”은 읽기 좋게 나뉜다.
    const label = esc(t.code === "HOUSE" && t.sub ? `${meta.label} · ${t.sub}` : meta.label).replace(/·/g, "·<wbr>");
    const autoTip = t.code === "AUTO" ? tip(AUTOCAMP_INFO_HTML, "오토캠핑이란?") : "";
    const moveBdg = t.code === "AUTO" && isMove ? ` <span class="bdg bdg-park-move" style="font-size:12px;padding:2px 7px;margin-left:5px;vertical-align:middle;">${ic("car")}이동주차</span>` : "";
    return `<div class="stype"><span class="stype-ic">${ic(meta.icon)}</span><span class="stype-b"><b>${label}${autoTip}${moveBdg}</b><i>${t.count ? `${fmt(t.count)}${unit}` : t.grade === "OPERATOR" ? "운영자 안내" : t.grade === "MENTION" ? "후기 언급" : "있음"}${t.grade === "MENTION" ? asOf(t.at) : ""}</i></span><span class="tile-g">${dot(x.g)}${srcTip(x, meta.label)}</span></div>`;
  }).join("");
  const hasLayout = Boolean(c.layout_images?.length || d?.layout?.images?.length);
  const layoutBtn = hasLayout ? `<button type="button" class="btn ghost btn-sm d-btn-layout" data-layout-open="0" style="margin-left:auto;font-size:12px;padding:3px 9px;border-radius:999px;">${ic("map")}배치도 크게 보기</button>` : "";
  return `<section class="d-sec"><div class="sec-head">${iconTitle("sitetype", "사이트 타입")}${layoutBtn}</div><div class="stypes">${tiles}</div></section>`;
}
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
function introHtml(d) {
  let t = String(d?.intro ?? "").replace(/\s+/g, " ").trim();
  t = t.replace(/\s*\((?:내용\s*및\s*)?(?:사진\s*)?출처\s*:\s*[^)]+\)/gi, "");
  t = t.replace(/\s*\[출처[^\n\]]*\]?/gi, "");
  t = t.replace(/\s*※\s*(?:내용|사진)?\s*출처\s*:[^\n]+/gi, "");
  t = t.replace(/\s*\(출처\s*:[^)]+\)/gi, "");
  t = t.replace(/\s+/g, " ").trim();
  if (!t) return "";
  const fact = sourceFact({ src: "고캠핑 소개", url: d?.intro_url, date: d?.intro_at, quote: d?.intro }, "고캠핑 소개");
  return `<section class="d-sec intro-sec"><div class="sec-head">${iconTitle("company", "업체 소개")}<span class="sec-note">${srcTip(fact, "업체 소개")}</span></div><div class="intro intro-full"><p class="intro-copy">${esc(t)}</p></div></section>`;
}
function amenityIcon(x) {
  const s = String(x ?? "");
  if (/트렘|트램|방방/i.test(s)) return ic("trampoline");
  if (/운동|체육|족구|풋살|배드민턴/i.test(s)) return ic("sports");
  if (/장작/i.test(s)) return ic("firewood");
  if (/화로|바비큐/i.test(s)) return ic("pit");
  if (/인터넷|와이파이|wifi/i.test(s)) return ic("broadcast");
  if (/화장실/i.test(s)) return ic("toilet");
  if (/샤워/i.test(s)) return ic("bath");
  if (/개수대/i.test(s)) return ic("fountain");
  if (/전기/i.test(s)) return ic("bolt");
  if (/온수/i.test(s)) return ic("hotwater");
  if (/마트|매점|편의점|카페/i.test(s)) return ic("store");
  if (/물놀이|수영|풀장/i.test(s)) return ic("swim");
  if (/놀이터|놀이|키즈/i.test(s)) return ic("playground");
  if (/산책로|둘레길/i.test(s)) return ic("route");
  if (/분리수거|재활용/i.test(s)) return ic("recycle");
  return ic("check");
}
function amenityHtml(c, d) {
  const a = [...new Set((c.amenities ?? []).map(campAmenityLabel).filter((x) => x && !/캠핑장\s*문의|문의\s*바람/.test(x)))];
  const cnt = [["화장실", c.toilets, "toilet"], ["샤워실", c.showers, "bath"], ["개수대", c.sinks, "fountain"]].filter(([, n]) => n > 0);
  const rent = (c.rental ?? []).filter((x) => !/캠핑장\s*문의|문의\s*바람/.test(x));
  const pt = c.nearby_toilets?.within_2km;
  if (!a.length && !cnt.length && !rent.length) return "";

  const seen = new Set(cnt.map(([l]) => l.replace(/실|장$/, "")));
  const amenityItems = a.filter((item) => {
    const base = item.replace(/실|장$/, "");
    return !seen.has(base);
  });

  const hasUniqueRental = rent.length > 0 && !usage(c, d).some(([l, x]) => l === "대여" && x);

  const cntCards = cnt.map(([l, n, icon]) => {
    const tipText = `<b>${esc(l)}</b><span>고캠핑 등록 시설 기준, 캠핑장 내 ${esc(l)} ${fmt(n)}개입니다.${c.gc_url ? `<br><a href="${esc(c.gc_url)}" target="_blank" rel="noopener">고캠핑 원문 보기 ${ic("external")}</a>` : ""}</span>`;
    return `<div class="amen-tile"><b>${ic(icon)} ${fmt(n)}</b><span>${esc(l)}${tip(tipText)}</span></div>`;
  });
  const ptCard = pt ? `<div class="amen-tile"><b>${ic("toilet")} ${fmt(pt)}</b><span>2km 안 공중화장실 ${tip("<b>공중화장실</b><span>행정안전부 공중화장실 표준데이터 기준, 캠핑장 2km 안 개수입니다.</span>")}</span></div>` : "";
  const amCards = amenityItems.map((x) => {
    const tipText = `<b>${esc(x)}</b><span>고캠핑 등록 편의시설 정보입니다.${c.gc_url ? `<br><a href="${esc(c.gc_url)}" target="_blank" rel="noopener">고캠핑 원문 보기 ${ic("external")}</a>` : ""}</span>`;
    return `<div class="amen-tile"><b>${amenityIcon(x)}</b><span>${esc(x)}${tip(tipText)}</span></div>`;
  });

  const allCards = [...cntCards, ptCard, ...amCards].filter(Boolean);
  if (!allCards.length && !hasUniqueRental) return "";

  return `<section class="d-sec"><div class="sec-head">${iconTitle("amenity", "편의시설")}<span class="sec-note">${srcTip({ g: "c", src: { label: c.gc_url ? "고캠핑 등록 편의시설" : "업장·관리기관 안내", url: c.gc_url || c.homepage } }, "편의시설")}</span></div>
    ${allCards.length ? `<div class="amen-n">${allCards.join("")}</div>` : ""}
    ${hasUniqueRental ? `<p class="amen-rent"><b>${ic("cart")}대여</b>${rent.map((x) => `<span>${esc(x)}</span>`).join("")}</p>` : ""}
  </section>`;
}
const DAY = { weekday: "평일", weekend: "주말", holiday: "공휴일" };
// 1박 요금: 숙박 요금(캠프 사이트·글램핑·타프존·카라반 등)을 최우선으로, 추가 요금(인원·차량·방문객 등)을 후순위로 공통되게 표시
function parseWonAmount(s) {
  const str = String(s || "");
  const numRe = /(\d{1,3}(?:,\d{3})+|\d{4,7})\s*원/;
  const m1 = str.match(numRe);
  if (m1) return Number(m1[1].replace(/,/g, ""));
  const manRe = /(\d+(?:\.\d+)?)\s*만\s*원?/;
  const m2 = str.match(manRe);
  if (m2) return Math.round(parseFloat(m2[1]) * 10000);
  return 0;
}

function priceRows(c, d) {
  const stayRows = [], extraRows = [];
  const seenStay = new Set(), seenExtra = new Set();

  const addStay = (won, label, kind, fact, extra = "", text = "") => {
    const key = `${won}|${label}|${text}`;
    if (seenStay.has(key)) return;
    seenStay.add(key);
    stayRows.push({ won, label, kind, fact, extra, text });
  };

  const addExtra = (won, label, kind, fact, extra = "", text = "") => {
    const key = `${label}|${won}|${text}`;
    if (seenExtra.has(key)) return;
    seenExtra.add(key);
    extraRows.push({ won, label, kind, fact, extra, text, isExtra: true });
  };

  // 1. 예약 화면 실제 사이트별 요금 (오토캠핑, 글램핑, 타프존, 카라반 등 최우선)
  const bs = d?.booking_sites;
  if (bs?.sites?.length) {
    const groups = new Map();
    for (const x of bs.sites) {
      const k = [x.kind, x.size?.join("x"), x.floor, x.price, x.parking, x.pet, x.people, x.carCamp].join("|");
      if (!groups.has(k)) groups.set(k, { ...x, names: [] });
      groups.get(k).names.push(x.name);
    }
    const day = bs.date ? ksDateStr(`${bs.date}T12:00:00+09:00`) : "";
    for (const g of groups.values()) {
      const ns = g.names, name = serviceText(ns.length > 2 ? `${ns[0]} ~ ${ns.at(-1)}` : ns.join(", "), 30);
      const label = [name, g.kind, `${ns.length}개`, g.size ? `${g.size[0]}×${g.size[1]}m` : "", g.floor, g.people ? String(g.people).replace(/^기준인원\s*/, "기준 ") : "", g.parking ? serviceText(String(g.parking).replace(/주차$/, " 주차"), 14) : "", g.carCamp ? "차박 가능" : "", g.pet ? "반려견 동반" : ""].filter(Boolean).join(" · ");
      addStay(g.price || 0, label, "업장 등록", { g: "c", src: { label: bs.label ?? "예약 화면(업장 등록)", url: bs.url, at: bs.checked_at, quote: `${name}${g.size ? ` 규격 ${g.size[0]}m × ${g.size[1]}m` : ""}${g.price ? ` ${fmt(g.price)}원` : ""}${day ? ` · ${day} 1박` : ""}` } }, day ? `${day} 1박` : "");
    }
  }
  // 고캠핑 상세 이용안내 요금표: 계절·요일·서비스별 원래 행을 보존한다.
  // 금액이 같아도 주중/주말 또는 성수기/비수기의 선택 조건이 다르면 서로 다른 요금이다.
  if (d?.gcd?.fees?.length) {
    for (const x of d.gcd.fees) {
      const lab = serviceText(String(x.label ?? "").replace(/^(.+?) · \1$/, "$1"), 44);
      const period = serviceText(x.period, 30);
      if (!lab && !period) continue;
      const label = [lab || "캠핑 사이트", period].filter(Boolean).join(" · ");
      addStay(x.won, label, "업장 등록", gcdFact(d.gcd, "고캠핑 상세 이용안내 요금표", `${x.label ?? ""} ${x.period ?? ""} ${fmt(x.won)}원`.trim()));
    }
  }
  if (!bs?.sites?.length && (d?.products ?? []).length) {
    for (const [i, x] of d.products.entries()) {
      const label = [serviceText(x.name, 26) || `사이트 ${i + 1}`, serviceText(x.size, 20), x.base ? `기준 ${serviceText(x.base, 16)}인` : ""].filter(Boolean).join(" · ");
      addStay(Number(x.price) || 0, label, "업장 등록", { g: "c", src: { label: d?.products_src?.label || "공식 시설 및 상품 등록", url: d?.products_src?.url || c.gc_url, at: d?.products_src?.checked_at, quote: `${x.name ?? ""} ${x.size ? `규격: ${x.size}` : ""} ${x.price ? `${fmt(x.price)}원` : ""}`.trim() } });
    }
  }

  // 2. 형태별 요금(tiers) 또는 대표 요금(c.fee / PF)
  if (!stayRows.length) {
    const tiers = visibleTiers(c);
    if (tiers.length) {
      for (const [k, lo, hi] of tiers) {
        const tierName = TIER_LABEL[k] || "캠핑 사이트";
        const range = lo > 0 ? (hi > lo ? `${fmt(lo)}~${fmt(hi)}원` : `${fmt(lo)}원`) : "";
        addStay(0, `${tierName} (1박 기준)`, "대표 요금", { g: "c", src: { label: c.fee.basis || "요금 근거", url: c.fee.url, at: c.fee.checked_at, quote: c.fee.text } }, "", range);
      }
    } else {
      const pf = profFact(PF(d, "PRICE"));
      const fee = c.fee;
      const unit = c.du ? "당일 이용" : "캠핑 사이트 (1박 기준)";
      if (c.du && fee && Number(fee.min) === 0 && (fee.g === "FREE" || /무료/.test(fee.text ?? ""))) addStay(0, "입장", "관리기관 안내", { g: "c", src: { label: d?.du_src?.label || "관리기관 안내", url: d?.du_src?.url || c.homepage, at: d?.du_src?.checked_at } }, "", "무료");
      // 운영 기관·업장이 공개한 요금(OFFICIAL·OPERATOR·CONFIRMED)이 있으면 후기 기반 요약보다 먼저(영우 님 2026-10-21)
      else if (pf?.v && !/^(OFFICIAL|OPERATOR|CONFIRMED)$/.test(fee?.grade ?? "")) addStay(0, unit, "대표 요금", pf, "", wonText(detailValue(pf)));
      else if (fee) {
        const lo = Number(fee.min), hi = Number(fee.max ?? fee.min);
        const range = lo > 0 ? `${fmt(lo)}${hi > lo ? `~${fmt(hi)}` : ""}원${/대\s*$/.test(fee.text ?? "") ? "대" : ""}` : wonText(fee.text ?? "");
        addStay(0, unit, "대표 요금", { g: GR(fee.grade) || "m", src: { label: sourceName(fee.basis, "요금 근거"), url: fee.url, at: fee.checked_at, quote: fee.quote ?? fee.text } }, "", range);
      }
    }
  }

  // 3. 운영자 안내 숙박 요금 (타프존, 글램핑, 카라반 등 특정 사이트 형태 요금 문장 보완)
  for (const x of opSnips(d)) {
    const t = typeof x === "string" ? x : x.text;
    if (!t) continue;
    if (/환불|취소|위약|수수료|보증금/.test(t)) continue;
    const isExtra = /추가|방문객|지인|손님|인원추가|추가인원|차량추가|추가차량|차1대|트레일러|캠핑카|카라반.*추가|피크닉|당일|숯|그릴|장작|바베큐|바비큐|얼리|레이트|시간\s*연장/.test(t);
    const isStay = /글램핑|카라반|타프|데크|파쇄석|오토|방갈로|펜션|객실|사이트|야영|1박|숙박/.test(t);
    if (!isExtra && isStay) {
      const won = parseWonAmount(t);
      if (won >= 25000 && won <= 1000000) {
        const cleanLabel = serviceText(t.replace(/(\d{1,3}(?:,\d{3})+|\d{4,7})\s*원|(\d+(?:\.\d+)?)\s*만\s*원?/g, "").replace(/^[\s:：·\-]+|[\s:：·\-]+$/g, ""), 32);
        if (cleanLabel.length >= 2 && !stayRows.some(r => r.label && r.label.includes(cleanLabel))) {
          addStay(won, `${cleanLabel} (1박)`, "운영자 안내", { g: "c", src: { label: sourceName(x.src, "운영자 홈페이지"), url: x.url, at: x.date, quote: x.orig ?? t } });
        }
      }
    }
  }

  // 4. 후기 언급: 공식 요금이 있으면 모호한 1박은 제외하고, 글램핑/타프존 등 고유 형태만 보완
  if (stayRows.length === 0) {
    for (const x of d?.prices ?? []) {
      if (!x.won) continue;
      addStay(x.won, [serviceText(x.label, 22), DAY[x.day], serviceText(x.season, 14)].filter(Boolean).join(" · ") || "요금", "후기 언급", sourceFact(x, "후기 원문", x.quote), asOf(x.date));
      if (stayRows.length >= 2) break;
    }
  } else {
    for (const x of d?.prices ?? []) {
      if (!x.won || !x.label) continue;
      const l = String(x.label);
      const isDistinctType = /글램핑|카라반|타프|방갈로|펜션/.test(l);
      const alreadyHas = stayRows.some(r => r.label && r.label.includes(l));
      if (isDistinctType && !alreadyHas) {
        addStay(x.won, `${l} (1박 기준)`, "후기 언급", sourceFact(x, "후기 원문", x.quote), asOf(x.date));
      }
    }
  }

  // 5. 추가 요금: 인원 추가, 지인 방문(방문객), 추가 차량, 캠핑카/트레일러 등 후순위 공통 정규화
  const extraCats = new Map();

  for (const x of opSnips(d)) {
    const t = typeof x === "string" ? x : x.text;
    if (!t) continue;
    if (/환불|취소|위약|수수료|보증금/.test(t)) continue;

    const isVisitor = /방문객|지인|손님|피크닉/.test(t);
    const isPerson = /인원\s*추가|추가\s*인원|1인\s*추가|추가인원|초과\s*인원/.test(t);
    const isCar = /차량\s*추가|추가\s*차량|차\s*1대|추가차량|주차\s*추가/.test(t);
    const isTrailer = /(캠핑카|카라반|트레일러|모터홈).*(추가|입장)/.test(t);
    const isBbq = /숯|그릴|화로대|바베큐|바비큐/.test(t);

    const fact = { g: "c", src: { label: sourceName(x.src, "운영자 홈페이지"), url: x.url, at: x.date, quote: x.orig ?? t } };

    if (isTrailer) {
      const won = parseWonAmount(t);
      if (won >= 5000 && won <= 200000 && !extraCats.has("TRAILER")) {
        extraCats.set("TRAILER", { won, label: "캠핑카 · 카라반 · 트레일러 동반 추가", kind: "추가 요금", fact });
      }
    }

    if (isPerson || isVisitor) {
      let pWon = 0;
      const mP = t.match(/(?:1인|인당|인원)[^0-9]*(\d+(?:\.\d+)?)\s*만?\s*원/);
      if (mP) pWon = mP[0].includes("만") ? Math.round(parseFloat(mP[1]) * 10000) : Number(mP[1].replace(/,/g, ""));
      else pWon = parseWonAmount(t);

      if (pWon >= 3000 && pWon <= 100000) {
        if (!extraCats.has("PERSON")) {
          extraCats.set("PERSON", {
            won: pWon, minWon: pWon, maxWon: pWon,
            label: isVisitor ? "인원 추가 · 지인 방문 (1인 기준)" : "추가 인원 (1인 기준)",
            kind: "추가 요금", fact
          });
        } else {
          const cur = extraCats.get("PERSON");
          if (pWon < cur.minWon) cur.minWon = pWon;
          if (pWon > cur.maxWon) cur.maxWon = pWon;
          if (isVisitor && !cur.label.includes("방문")) cur.label = "인원 추가 · 지인 방문 (1인 기준)";
        }
      }
    }

    if (isCar) {
      let cWon = 0;
      const mC = t.match(/(?:차\s*1대|차량)[^0-9]*(\d+(?:\.\d+)?)\s*만?\s*원/);
      if (mC) cWon = mC[0].includes("만") ? Math.round(parseFloat(mC[1]) * 10000) : Number(mC[1].replace(/,/g, ""));
      else cWon = parseWonAmount(t);

      if (cWon >= 3000 && cWon <= 100000 && !extraCats.has("CAR")) {
        extraCats.set("CAR", { won: cWon, label: "추가 차량 (1대 기준)", kind: "추가 요금", fact });
      }
    }

    if (isBbq && !extraCats.has("BBQ")) {
      const won = parseWonAmount(t);
      if (won >= 5000 && won <= 100000) {
        extraCats.set("BBQ", { won, label: "숯 · 그릴 이용", kind: "추가 요금", fact });
      }
    }
  }

  // Spec facts fallback if not found in snippets
  const extraPersonFact = profFact(PF(d, "EXTRA_FEE")) ?? specFact(d, "EXTRA_PERSON_FEE");
  // 인원·방문 칸에는 사람 이야기만(소유자 2026-10-22: ‘인원 추가 · 지인 방문’ 줄에 ‘차량 불가’가 나오던 오류)
  const personVal = extraPersonFact?.v ? detailValue(extraPersonFact) : "";
  const personOff = /차량|주차|자동차/.test(personVal) && !/인원|방문|지인|손님|1인|인당/.test(personVal);
  if (extraPersonFact?.v && !extraCats.has("PERSON") && !personOff) {
    const val = personVal;
    const won = parseWonAmount(val);
    extraCats.set("PERSON", {
      won, text: won ? "" : wonText(val),
      label: "인원 추가 · 지인 방문 (1인 기준)", kind: "추가 요금", fact: extraPersonFact
    });
  }
  const extraCarFact = specFact(d, "EXTRA_CAR_FEE");
  const carVal = extraCarFact?.v ? detailValue(extraCarFact) : "";
  const carOff = /인원|방문|지인|손님|1인|인당/.test(carVal) && !/차량|주차|차\s*1대/.test(carVal);
  if (extraCarFact?.v && !extraCats.has("CAR") && !carOff) {
    const val = carVal;
    const won = parseWonAmount(val);
    extraCats.set("CAR", {
      won, text: won ? "" : wonText(val),
      label: "추가 차량 (1대 기준)", kind: "추가 요금", fact: extraCarFact
    });
  }

  // Format person range if min/max differ
  if (extraCats.has("PERSON")) {
    const p = extraCats.get("PERSON");
    if (p.minWon && p.maxWon && p.minWon !== p.maxWon) {
      p.won = 0;
      p.text = `${fmt(p.minWon)}~${fmt(p.maxWon)}원`;
    }
  }

  const EXTRA_ORDER = ["PERSON", "CAR", "TRAILER", "BBQ"];
  for (const cat of EXTRA_ORDER) {
    if (extraCats.has(cat)) {
      const item = extraCats.get(cat);
      addExtra(item.won, item.label, item.kind, item.fact, "", item.text || "");
    }
  }
  for (const [k, item] of extraCats.entries()) {
    if (!EXTRA_ORDER.includes(k)) {
      addExtra(item.won, item.label, item.kind, item.fact, "", item.text || "");
    }
  }

  // 숙박 형태 우선순위에 맞춰 stayRows 정렬 (선택 타입 최우선, 디폴트는 오토캠핑/사이트 우선)
  const pref = preferredStayTier();
  stayRows.sort((a, b) => {
    const score = (r) => {
      const l = String(r.label || "");
      if (pref === "caravan" && /카라반/.test(l)) return 0;
      if (pref === "glamp" && /글램핑/.test(l)) return 0;
      if (pref === "lodge" && /풀빌라|펜션|방갈로|숙박동/.test(l)) return 0;
      if (pref === "site" && /오토|야영|데크|파쇄석|잔디|사이트/.test(l) && !/풀빌라|펜션|카라반|글램핑/.test(l)) return 0;
      if (/오토|야영|데크|파쇄석|잔디|사이트/.test(l) && !/풀빌라|펜션|카라반|글램핑/.test(l)) return 1;
      if (/카라반/.test(l)) return 2;
      if (/글램핑/.test(l)) return 3;
      if (/풀빌라|펜션|방갈로|숙박동/.test(l)) return 4;
      return 5;
    };
    return score(a) - score(b);
  });

  const rows = [...stayRows, ...extraRows];
  return { stayRows, extraRows, rows, bs };
}

// 요금 줄 이름: 앞 조각에 이미 들어 있는 조각은 뺀다(‘일반캠핑 · 일반 · 평상시 주중’ → ‘일반캠핑 · 평상시 주중’, 소유자 2026-10-22).
function feeRowLabel(label) {
  const parts = String(label ?? "").split(/\s*·\s*/).filter(Boolean), out = [];
  for (const p of parts) if (!out.some((q) => q.replace(/\s+/g, "").includes(p.replace(/\s+/g, "")))) out.push(p);
  return out.join(" · ");
}
const isDocOrLayout = (u, c, d) => !u || DOC_RE.test(u) || c?.layout_images?.some((x) => x && u.toLowerCase().includes(x.toLowerCase())) || d?.layout?.some?.((x) => x && u.toLowerCase().includes(x.toLowerCase()));
function feeRowProduct(r, c, d) {
  const lbl = `${r.label ?? ""} ${r.kind ?? ""}`;
  const prod = d?.site_products?.find((x) => x.name && (lbl.includes(x.name) || x.name.includes(r.label))) || null;
  const photos = prod?.photos ? [...prod.photos] : [];
  let thumb = photos[0] || prod?.img || null;
  if (!thumb) {
    thumb = /글램핑|glamp/i.test(lbl) ? themeImg("GLAMPING") : /카라반|caravan/i.test(lbl) ? themeImg("CARAVAN") : /트레일러|캠핑카|차박|모터홈/i.test(lbl) ? `${ASSETS_BASE}images/themes/trailer.webp` : /펜션|풀빌라|독채|객실|숙박동|민박|스테이/i.test(lbl) ? `${ASSETS_BASE}images/themes/comfort.webp` : /방갈로|방가로|원두막|오두막|캐빈/i.test(lbl) ? `${ASSETS_BASE}images/hero/hero-treehouse.webp` : ((ph) => { const cp = ph.find((p) => !isDocOrLayout(photoUrl(p), c, d)); return cp ? photoUrl(cp) : (ph.length ? photoUrl(ph[0]) : themeImg("AUTO")); })(photosOf(c));
  }
  return { thumb, photos, prod };
}

function priceHtml(c, d) {
  const { stayRows, extraRows, rows, bs } = priceRows(c, d);
  if (!rows.length) return "";
  const renderLi = (r, i) => {
    const isM = r.kind === "후기 언급", val = String(r.text || "예약처 확인").replace(/(방문객)\s+\1/g, "$1"), isNo = !r.won && /불가|금지/.test(val);
    const { thumb, photos, prod } = !r.isExtra ? feeRowProduct(r, c, d) : { thumb: null, photos: [], prod: null };
    const pCnt = photos.length, bHtml = pCnt > 1 ? `<span class="pl-photo-badge">${ic("photo")}${pCnt}장</span>` : "";
    const tHtml = thumb ? `<div class="pl-thumb-wrap"><img class="pl-thumb" data-lds-blur src="${esc(thumb)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null;this.closest('.pl-thumb-wrap').remove();">${bHtml}</div>` : "";
    const pIdx = prod && d?.site_products ? d.site_products.indexOf(prod) : -1;
    return `<li class="pl-${isM ? "m" : "c"}${r.isExtra ? " pl-extra" : ""}${thumb ? " has-thumb" : ""}"${pIdx >= 0 ? ` data-sp-idx="${pIdx}"` : ""}>${tHtml}<div class="pl-info"><b${isNo ? ' class="is-no"' : ""}>${r.won ? `${fmt(r.won)}원` : esc(val)}</b><span class="pl-lbl">${esc(feeRowLabel(r.label))}</span></div>${isM ? '<i class="pl-kind">확인필요</i>' : ""}${r.extra && isM ? r.extra : ""}${r.fact ? srcTip(r.fact, `요금 정보 ${i + 1}`) : ""}</li>`;
  };
  const stayItems = stayRows.map((r, i) => renderLi({ ...r, isExtra: false }, i)).join("");
  const extraDivider = extraRows.length && stayRows.length ? `<li class="pl-divider"><span>추가 옵션 요금 (지인 방문 · 추가 차량 등)</span></li>` : "";
  const extraItems = extraRows.map((r, i) => renderLi({ ...r, isExtra: true }, stayRows.length + i)).join("");
  const foot = bs?.url ? `<p class="st-foot">요금은 날짜마다 달라요. <a href="${esc(bs.url)}" target="_blank" rel="noopener">날짜별 예약 화면 열기</a></p>` : "";
  return `<section class="d-sec price-sec" id="sec-price"><div class="sec-head">${iconTitle("won", "요금")}</div><ul class="plist">${stayItems}${extraDivider}${extraItems}</ul>${foot}</section>`;
}
// 이용 규칙 · 공지(2026-10-19 소유자: 금지사항·이용수칙·이용제한은 업장 이용에 매우 중요 — 수집해서 노출, 공지는 눌러 바로 원문으로).
// build-house-rules.mjs → d.house_rules { tags, rules[{cat,text,url,at}], ops, notices[{title,date,url}] }. 업장 공개 문장만(후기 제외).
const RULE_CATS = [["ban", "금지사항", "alert"], ["limit", "이용 제한", "report"], ["rule", "이용 수칙", "check"]];
const ymd = (at) => { const t = Date.parse(at ?? ""); if (!Number.isFinite(t)) return ""; const d = new Date(t); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`; };
function houseRulesHtml(c, d) {
  const h = d?.house_rules ?? {};
  const tags = (h.tags ?? []).filter((t) => NO_TAGS[t.k]);
  const clean = (xs) => (xs ?? []).filter((x) => !operatorNoise(x?.text ?? x?.title));
  const rules = clean(h.rules), ops = clean(h.ops), notices = clean(h.notices);
  if (!tags.length && !rules.length && !ops.length && !notices.length) return "";
  // 줄 전체가 원문 링크(소유자 2026-10-20: 오른쪽 ‘원문’ 버튼 대신 글줄을 누르면 원문으로)
  const list = (rows, cls) => {
    const li = (x) => {
      const t = esc(compactOperatorText(x.text));
      return /^https?:/.test(x.url ?? "") ? `<li><a class="hr-line" href="${esc(textFragUrl(x.url, x.text))}" target="_blank" rel="noopener" title="원문 보기">${t}</a></li>` : `<li><span>${t}</span></li>`;
    };
    return `<ul class="hr-list ${cls}">${rows.map(li).join("")}</ul>`;
  };
  // 불가 배지 = 근거 팝업 버튼: (아이콘 · 이름 · i) 한 덩어리, 배지를 누르면 근거 문장·원문 보기 팝업(소유자 2026-10-20)
  const tagBtn = (t) => {
    const k = srcTip({ g: "c", src: { label: t.src ?? "업장 공개", url: t.url, at: t.at, quote: t.quote } }, NO_TAGS[t.k][0]).match(/data-tip="([^"]+)"/)?.[1];
    return `<button type="button" class="bdg bdg-no hr-badge"${k ? ` data-tip="${k}"` : ""} aria-label="${esc(NO_TAGS[t.k][0])} 근거·원문 보기">${ic(NO_TAGS[t.k][1])}${esc(NO_TAGS[t.k][0])}</button>`;
  };
  const tagRow = tags.length ? `<div class="hr-tags">${tags.map(tagBtn).join("")}</div>` : "";
  const groups = RULE_CATS.map(([k, l, icon]) => [l, icon, rules.filter((r) => r.cat === k)]).filter(([, , rows]) => rows.length);
  const cols = [
    ...groups.map(([l, icon, rows]) => `<div class="hr-col"><h3>${ic(icon)}${l}<i>${rows.length}</i></h3>${list(rows, "")}</div>`),
    ops.length ? `<div class="hr-col"><h3>${ic("clock")}운영 안내<i>${ops.length}</i></h3>${list(ops, "")}</div>` : "",
  ].filter(Boolean);
  const noticeList = notices.length ? `<div class="hr-notices"><h3>${ic("report")}공지사항</h3><ul>${notices.map((n) => `<li>${/^https?:/.test(n.url ?? "") ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">` : "<span>"}${n.date ? `<time>${esc(formatKoreanDate(n.date))}</time>` : ""}<b>${esc(n.title)}</b>${n.url ? ic("external") : ""}${/^https?:/.test(n.url ?? "") ? "</a>" : "</span>"}</li>`).join("")}</ul></div>` : "";
  const at = [...rules, ...ops].map((x) => x.at).filter(Boolean).sort().at(-1);
  return `<section class="d-sec hr-sec" id="sec-rules"><div class="sec-head">${iconTitle("rules", "이용 규칙")}<span class="sec-note">${tip("<b>이용 규칙</b><span>운영자 홈페이지·예약 페이지와 고캠핑 등록값에서 업장이 직접 공개한 금지사항·이용 제한·이용 수칙만 모았어요. 후기 글은 쓰지 않아요. 규칙은 바뀔 수 있으니 예약 전 원문을 확인하세요. 각 줄과 공지 제목을 누르면 원래 페이지가 열리고, 빨간 배지를 누르면 근거 문장과 원문 링크가 보여요.</span>", "이용 규칙 기준")}</span></div>${tagRow}${cols.length ? `<div class="hr-grid">${cols.join("")}</div>` : ""}${noticeList}</section>`;
}
// 운영자 홈페이지에서 긁힌 글 중 캠핑과 상관없는 것(사이트 약관·결제 화면 문구·아이콘 이름·다른 사업 안내)은 화면에서 뺀다. 원본 데이터는 그대로 둔다(영우 님 2026-10-21).
const OPERATOR_NOISE = [
  /(?<!표준)약관|회원(?:은|이|가|의)|전기통신|기간통신|불가항력|국가비상사태|천재지변|전자우편|개인정보|서비스\s*(?:이용\s*시간|중단|중지)|사전\s*공지나\s*예고|사후\s*공지|운영정책|제\d+조|전항|본\s*사이트|취소일\s*[:：]|결제일\s*[:：]|예약일\s*[:：]|^\s*\d{4}-\d{2}-\d{2}(?:\s+\d{1,2}:\d{2})?\s*$|취소된\s*예약|^\s*결제완료|할인\s*대상자가|할인이\s*적용되었|다시\s*결제|\((?:취소|결제완료|예약)\)\s*$|(?:^|\s)[a-z]+_[a-z_]+(?:\s|$)|탑승|노선|승차권|차내\s|티켓\s*분실|맹인안내견|순환형|빠르게\s*확인해\s*주세요|함께\s*확인해\s*주세요|시설\s*별\s*이용\s*시간은\s*상이/,
];
const OPERATOR_KEEP = /환불|입실|퇴실|퇴소|매너.?타임|반려|화로|장작|텐트|사이트당|전기\s*(?:사용|용량)|\d+\s*W\b|주차장(?:에|으로|은)|예약할인/;
const OPERATOR_LEGAL = /법(?:\s|$|령|률|에|의)|법\s*제|제\d+조|약관|회원(?:은|이|가|의)|개인정보|기간통신|^\s*결제완료|\((?:취소|결제완료)\)\s*$|_[a-z]/;
const operatorNoise = (t) => { const x = String(t ?? ""); return OPERATOR_NOISE.some((re) => re.test(x)) && !(OPERATOR_KEEP.test(x) && !OPERATOR_LEGAL.test(x)); };
const opSnips = (d) => (d?.operator_snippets ?? []).filter((x) => !operatorNoise(typeof x === "string" ? x : x?.text));
// 원문 보기: 페이지 첫 화면이 아니라 그 문장으로 바로(텍스트 조각 링크 #:~:text=). 지원하지 않는 브라우저는 페이지만 열린다.
const textFragUrl = (url, text) => {
  if (!/^https?:/.test(url ?? "") || String(url).includes("#")) return url;
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length < 6) return url;
  const w = t.split(" ");
  const frag = w.length > 8 ? `${encodeURIComponent(w.slice(0, 4).join(" "))},${encodeURIComponent(w.slice(-3).join(" "))}` : encodeURIComponent(t);
  return `${url}#:~:text=${frag.replace(/-/g, "%2D")}`;
};
// 운영자 원문은 말투·질문·반복이 섞여 있으므로, 예약에 필요한 항목으로 묶어 읽기 좋게 정리한다.
// 값 자체는 바꾸지 않고 같은 항목의 짧은 원문만 합치며, 전체 원문은 작은 (i)에서 다시 열 수 있다.
const OPERATOR_CATEGORIES = [
  ["입·퇴실", /입실|퇴실|얼리.?체크/], ["요금 · 환불", /요금|할인|환불|취소|수수료|\d+원/],
  ["주차", /주차|차량|견인|차박/], ["전기", /전기|리드선|차단/], ["불멍 · 화로", /화로|장작|숯|불씨|화재/],
  ["반려견", /반려동물|반려견|마리/], ["매너타임 · 소음", /매너.?타임|소음|정숙|취침|소등/], ["시설", /온수|화장실|휴게실|산책로|편의시설/],
  ["이용 규칙", /쓰레기|분리수거|외부인|준수|강제퇴장|입장/], ["사이트 이용", /일반.?사이트|오토.?캠핑|캠핑카|카라반|텐트/],
];
function compactOperatorText(value) {
  return String(value ?? "").replace(/^\s*[a-z]+(?:_[a-z]+)*\s+(?=[가-힣])/, "").replace(/(^|\n)\s*\+\s*/g, "$1").replace(/^[*\-·\s√✓✔※▶►▷■□●○◆◇★☆>]+/, "").replace(/\s+/g, " ").replace(/\s*([,.:])\s*(?!\d)/g, "$1 ").trim();
}
function operatorSummary(label, texts) {
  const text = texts.join(" · ");
  const scan = text.replace(/,\s+/g, ",");
  const matches = (re) => [...scan.matchAll(re)].map((x) => serviceText(x[0], 26)).filter(Boolean);
  if (label === "입·퇴실") {
    const clock = (part) => {
      const m = part.match(/(오전|오후)?\s*(\d{1,2})(?:\s*[:시]\s*(\d{2})?)?/);
      if (!m) return "";
      let h = Number(m[2]);
      if (m[1] === "오후" && h < 12) h += 12;
      if (m[1] === "오전" && h === 12) h = 0;
      return `${String(h).padStart(2, "0")}:${String(m[3] ?? "00").padStart(2, "0")}`;
    };
    const times = [...text.matchAll(/(?:입실|퇴실|체크인|체크아웃|얼리.?체크)[^.!?·]{0,28}/gi)].map((x) => clock(x[0])).filter(Boolean);
    return [...new Set(times)].slice(0, 2).join(" · ") || "입·퇴실 시간 확인";
  }
  if (label === "매너타임 · 소음" || label === "매너타임") {
    const clock = (part) => {
      const m = part.match(/(오전|오후)?\s*(\d{1,2})(?:\s*[:시]\s*(\d{2})?)?/);
      if (!m) return "";
      let h = Number(m[2]);
      if (m[1] === "오후" && h < 12) h += 12;
      if (m[1] === "오전" && h === 12) h = 0;
      return `${String(h).padStart(2, "0")}:${String(m[3] ?? "00").padStart(2, "0")}`;
    };
    const times = [...text.matchAll(/(?:매너.?타임|소등|취침)[^.!?·]{0,28}/gi)].map((x) => clock(x[0])).filter(Boolean);
    return times[0] ? `매너타임 ${times[0]}` : "매너타임 준수";
  }
  if (label === "취소 · 환불") return /당일.{0,8}(환불\s*불가|불가)/.test(text) ? "당일 취소 환불 불가" : "취소·환불 규정 확인";
  if (label === "요금 · 환불") {
    const parsePriceWon = (str) => {
      const clean = str.replace(/[^\d.만천]/g, "");
      if (clean.includes("만")) {
        const [m, rem] = clean.split("만");
        return (parseFloat(m) || 0) * 10000 + (parseFloat(rem) || 0);
      }
      if (clean.includes("천")) {
        const [t, rem] = clean.split("천");
        return (parseFloat(t) || 0) * 1000 + (parseFloat(rem) || 0);
      }
      return parseInt(clean, 10) || 0;
    };
    const priceCandidates = [...scan.matchAll(/(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?(?:만|천)?)\s*원/g)]
      .map((x) => ({
        raw: x[0].replace(/\s+/g, ""),
        index: x.index,
        num: parsePriceWon(x[0]),
      }))
      .filter((p) => {
        if (!p.num) return false;
        const start = Math.max(0, p.index - 35);
        const end = Math.min(scan.length, p.index + p.raw.length + 35);
        const context = scan.slice(start, end);
        if (/입장료|입장권|상품권|관광지|문화재|쓰레기\s*봉투/.test(context) && p.num < 10000) return false;
        if (p.num < 5000) return false;
        return true;
      });
    const prices = priceCandidates.map((p) => p.raw);
    if (prices.length) return [...new Set(prices)].slice(0, 2).join(" · ");
    if (/환불|취소/.test(text)) return "취소·환불 규정 확인";
    return "이용 요금 확인";
  }
  if (label === "주차") return /텐트.?옆|사이트.?옆/.test(text) ? "텐트 옆 주차 안내" : /외부|공용/.test(text) ? "외부 주차 안내" : "주차 방법 확인";
  if (label === "전기") {
    const wattMatches = [...scan.matchAll(/(?<![a-zA-Z\d,.])(\d{1,2}(?:,\d{3})+|\d{3,4}(?:\.\d+)?)\s*(?:[wW]|와트)(?![a-zA-Z])/gi)];
    const kwMatches = [...scan.matchAll(/(?<![a-zA-Z\d.])(\d+(?:\.\d+)?)\s*(?:kW|킬로와트)(?![a-zA-Z])/gi)];
    const parsed = [];
    for (const m of wattMatches) {
      const val = parseInt(m[1].replace(/,/g, ""), 10);
      if (val >= 200 && val <= 5000) parsed.push(`${val.toLocaleString()}W`);
    }
    for (const m of kwMatches) {
      const val = parseFloat(m[1]);
      if (val >= 0.5 && val <= 5) parsed.push(`${Math.round(val * 1000).toLocaleString()}W`);
    }
    if (parsed[0]) return parsed[0];
    return /없음|불가/.test(text) ? "전기 이용 불가" : "전기 이용 안내";
  }
  if (label === "불멍 · 화로") return /장작/.test(text) ? "장작 이용 안내" : /숯/.test(text) ? "숯 이용 안내" : /불가|금지/.test(text) ? "화기 이용 불가" : "화기 이용 안내";
  if (label === "반려견" || label === "반려동물") return /불가|금지/.test(text) ? "반려견 동반 불가" : "반려견 동반 안내";
  if (label === "시설") return "시설 이용 안내";
  if (label === "사이트 이용") return "사이트 이용 안내";
  return "운영 규정 확인";
}
function operatorHtml(d, c) {
  const used = new Set(), grouped = new Map();
  for (const raw of opSnips(d)) {
    const x = typeof raw === "string" ? { text: raw } : raw;
    const text = compactOperatorText(x.text);
    if (text.length < 14 || used.has(text) || /^(캠핑 이용요금|예약 취소|이용요금 환불기준|.+가능한가요)\??$/.test(text)) continue;
    used.add(text);
    let label = x.cat ?? OPERATOR_CATEGORIES.find(([, re]) => re.test(text))?.[0] ?? "운영 안내";
    // 금액 문장은 ‘1박 요금’ 칸으로 옮겼다. 여기에는 취소·환불 규정만 남긴다.
    if (label === "요금 · 환불") { if (!/환불|취소|위약|수수료/.test(text)) continue; label = "취소 · 환불"; }
    const row = grouped.get(label) ?? { label, texts: [], url: x.url, src: x.src, at: x.date, image: null };
    if (x.image && !row.image) row.image = x.image;
    if (row.texts.length < 3 && !row.texts.some((t) => t.includes(text) || text.includes(t))) row.texts.push(text);
    if (!row.url && x.url) row.url = x.url;
    grouped.set(label, row);
  }
  const order = new Map(["입·퇴실", "예약 · 성수기", "취소 · 환불", "인원 · 추가", "주차", "전기", "불멍 · 화로", "반려견", "매너타임 · 소음", "시설", "이용 규칙", "사이트 이용", ...OPERATOR_CATEGORIES.map(([l]) => l)].map((label, i) => [label, i]));
  const rows = [...grouped.values()].filter((x) => x.texts.length).sort((a, b) => (order.get(a.label) ?? 99) - (order.get(b.label) ?? 99)).slice(0, 8);
  if (!rows.length) return "";

  // 상단 이용 정보·요약 사항과 중복되는 단순 정보는 걸러낸다.
  const us = c ? usage(c, d) : [];
  const ti = c?.ti ?? {};
  const f = c ? facts(c) : {};
  const inVal = us.find(([l]) => l === "입실")?.[1]?.v ?? ti.i?.[0];
  const outVal = us.find(([l]) => l === "퇴실")?.[1]?.v ?? ti.o?.[0];
  const mannerVal = us.find(([l]) => l === "매너타임")?.[1]?.v ?? ti.m?.[0];
  const powerVal = f.power?.v ?? (c?.of?.w?.v ? `${c.of.w.v}W` : null) ?? (c?.field_conditions?.power?.limit_w ? `${c.field_conditions.power.limit_w}W` : null);

  const filtered = rows.map((x) => {
    const sum = operatorSummary(x.label, x.texts);
    // ‘○○ 안내’ ‘○○ 확인’ 같은 빈 요약 대신 운영자가 쓴 첫 문장을 짧게 정리해 보인다.
    const statement = x.texts.find((t) => !/(\?|까요|나요|가요|인가요)\s*$/.test(t));
    const value = /(안내|확인)$/.test(sum) && statement ? serviceText(statement, 200) || sum : sum;
    return { ...x, sum, value };
  }).filter((x) => {
    // 실질적 정보가 없는 더미 확인 문구 제외
    if (/^(?:운영 규정 확인|사이트 이용 안내|공지사항 확인|운영 안내|이용 안내 확인|이용 수칙 확인|확인|안내)$/.test(x.value)) return false;
    // 1. 입·퇴실: 상단 이용정보에 입/퇴실 시각이 이미 있고, 공지 내용이 단순 시각 나열이거나 "확인" 문구면 제외
    if (x.label === "입·퇴실" && (inVal || outVal)) {
      if (/^(?:\d{1,2}:\d{2}(?:\s*·\s*\d{1,2}:\d{2})?|입·퇴실 시간 확인)$/.test(x.value)) return false;
    }
    // 2. 전기: 상단 요약사항에 전기 용량이 이미 있고, 공지 내용이 단순 와트수 표기나 단순 안내면 제외
    if (x.label === "전기" && powerVal) {
      if (/^(?:\d+(?:,\d+)?\s*[wW]|전기 이용 (?:안내|확인))$/.test(x.value)) return false;
    }
    // 3. 매너타임: 상단 이용정보에 매너타임이 이미 있고, 단순 시각이나 일반 안내면 제외
    if ((x.label === "매너타임 · 소음" || x.label === "매너타임") && mannerVal) {
      if (/^(?:\d{1,2}:\d{2}(?:\s*[~·-]\s*\d{1,2}:\d{2})?|매너타임 (?:안내|확인|\d{1,2}:\d{2})|운영 규정 확인)$/.test(x.value)) return false;
      const mDigits = String(mannerVal).replace(/[^\d]/g, "");
      const vDigits = String(x.value).replace(/[^\d]/g, "");
      if (mDigits && (mDigits === vDigits || x.value.includes(String(mannerVal))) && !/경고|퇴실|환불|벌금|민원|소등|음악|금지/.test(x.value)) return false;
    }
    // 4. 주차: 상단 요약사항에 주차 정보가 이미 있고, 단순 주차 안내/확인이면 제외
    if (x.label === "주차" && f.park) {
      if (/^(?:(?:사이트 옆|외부) 주차 안내|주차 방법 확인)$/.test(x.value)) return false;
    }
    return true;
  });

  if (!filtered.length) return "";
  return `<section class="d-sec operator-sec" id="sec-operator"><div class="sec-head">${iconTitle("report", "공지사항")}</div><div class="operator-grid">${filtered.map((x) => {
    const source = srcTip({ g: "c", src: { label: x.image ? "운영자 안내 이미지(글자 인식)" : sourceName(x.src, "운영자 홈페이지"), url: textFragUrl(x.url, x.texts[0]), at: x.at, quote: x.texts.join("\n"), image: x.image } }, x.label);
    const opIc = /입실|퇴실/.test(x.label) ? "clock-in" : /요금|환불/.test(x.label) ? "won" : /주차/.test(x.label) ? "car" : /전기/.test(x.label) ? "bolt" : /화로|장작/.test(x.label) ? "flame" : /반려/.test(x.label) ? "paw" : /시설/.test(x.label) ? "drop" : /예약/.test(x.label) ? "calendar" : /인원/.test(x.label) ? "plus" : /매너/.test(x.label) ? "moon" : "report";
    return `<article><span>${ic(opIc)}${esc(x.label)}</span><p>${esc(x.value)}</p>${source}</article>`;
  }).join("")}</div></section>`;
}
// 예약 방법: 화면에는 우선순위로 고른 대표 채널 하나만 보이고, 모든 원본 채널은 데이터에 보존한다.
// 예약 안내 글은 한 줄로 잘라 붙이지 않고 항목(줄바꿈·글머리표·번호·문장·" / ")마다 줄을 나눈다(소유자 2026-10-21).
function bookingLines(v, { dateLike = false } = {}) {
  const raw = String(v ?? "").replace(/<[^>]*>/g, " ").trim();
  if (!raw) return [];
  const parts = dateLike
    ? raw.split(/\s+·\s+/)
    : raw.split(/\n+|\s+\/\s+|\s*(?:^|\s)(?:[•·※▶►■●○◆-]|\d{1,2}[.)])\s+(?=\S)|(?<=[가-힣)]\.)\s+(?=\S)/);
  // serviceText()는 첫 문장만 남겨 "12."처럼 잘리므로 여기서는 글머리표·공백만 정리한다.
  const clean = (x) => { const t = x.replace(/^[\s*#·•\-–—※▶►■●○◆]+/, "").replace(/\s+/g, " ").trim(); return t.length > 110 ? `${t.slice(0, 108)}…` : t; };
  return parts.map(clean).filter(Boolean);
}
const bookingValue = (lines) => (lines.length > 1 ? `<span class="bo-lines">${lines.map((x) => `<span>${esc(x)}</span>`).join("")}</span>` : esc(lines[0] ?? ""));
function bookingHtml(c, d) {
  const main = primaryBooking(c);
  const g = d?.guide;
  const pf = g?.platform ?? {};
  const o = openingOf(c) ?? (S.openings.get(String(c.id)) ?? null);
  const openTimeStr = o?.at ? ksDateTimeStr(o.at) : "";
  const cycleText = detailedOpeningCycle(pf.opening);
  const meta = [
    o ? ["다음 오픈", [o.txt, openTimeStr, o.label].filter(Boolean).join(" · ")] : null,
    cycleText ? ["오픈 주기", cycleText] : null
  ].filter(Boolean).filter(([, v]) => v && !/운영자 안내에 따름|홈페이지마다 다름|홈페이지\s*(공지|예약\s*안내)|일정을 따른다/.test(v));
  if (!main && !c.tel && !meta.length && !o) return "";
  return `<section class="d-sec" id="sec-booking"><div class="sec-head">${iconTitle("booking", "예약 방법")}${main ? `<span class="sec-note">${srcTip(bookingSource(main), "대표 예약 채널")}</span>` : ""}</div>
    ${o ? `<div class="bo-highlight ${o.dd <= 0 ? "bo-today" : ""}"><span class="bo-badge">${openingIcon(o.label)}${esc(o.txt ?? "오픈 예정")}</span><div class="bo-detail"><b>다음 예약 오픈</b><span>${esc([openTimeStr, o.label].filter(Boolean).join(" · ") || o.txt)}</span></div><button type="button" class="btn ghost btn-sm bo-ics" data-open-ics="${esc(String(c.id))}">${ic("clock")}캘린더 알림</button></div>` : ""}
    ${main || c.tel ? `<div class="chans">${main ? `<a class="chan" href="${esc(main.url)}" target="_blank" rel="noopener">${ic(/네이버/.test(bookingLabel(main)) ? "naver" : "booking")}<b>${esc(bookingLabel(main))}</b><i>예약 페이지</i></a>` : ""}${c.tel ? `<a class="chan" href="tel:${esc(telText(c.tel).replace(/[^\d+]/g, ""))}">${ic("phone")}<b>전화 문의</b><i>${esc(telText(c.tel))}</i></a>` : ""}</div>` : ""}
    ${meta.length ? `<dl class="uses">${meta.map(([l, v]) => `<div class="use"><dt>${l === "다음 오픈" ? openingIcon(v) : ""}${l}</dt><dd><span class="use-val${l === "다음 오픈" ? " hot" : ""}">${bookingValue(bookingLines(v, { dateLike: l === "다음 오픈" }))}</span><span class="use-meta">${srcTip({ g: "c", src: { label: l === "다음 오픈" ? "예약 오픈 정보" : "예약 안내", url: g?.source?.url, at: g?.source?.date, quote: v } }, l)}</span></dd></div>`).join("")}</dl>` : ""}
  </section>`;
}
function programsHtml(d) {
  const pr = String(d?.programs ?? "").split(/[,·\n]/).map((x) => x.trim()).filter(Boolean);
  const ft = String(d?.feature ?? "").trim();
  if (!pr.length && !ft) return "";
  const fact = sourceFact({ src: "고캠핑 등록", url: d?.feature_url, quote: [ft, ...pr].join(" · ") }, "고캠핑 등록");
  return `<section class="d-sec"><div class="sec-head">${iconTitle("experience", "특징·체험")}<span class="sec-note">${srcTip(fact, "특징·체험")}</span></div>${ft ? `<p class="feat">${esc(serviceText(ft, 400))}</p>` : ""}${pr.length ? `<div class="amen">${pr.slice(0, 8).map((x) => `<span>${esc(serviceText(x, 20))}</span>`).join("")}</div>` : ""}</section>`;
}
// 외부 게시물은 embed/display_rights가 명시된 경우에만 미리보기·라이트박스를 사용한다.
// 그 외에는 플랫폼이 제공하는 원문 카드로만 열어 저작권·저장 조건을 지킨다.
const canPreviewExternalMedia = (x) => Boolean(x && (x.display_rights === "EMBED" || x.display_rights === "DISPLAY" || x.embed_url));
const externalImage = (x) => x.embed_url || x.img || x.thumb;
// 검색 API가 결과와 함께 주는 작은 썸네일(카카오 검색 CDN)은 원문 링크와 함께 보여 준다(원본 저장·확대 없음).
// 후기 썸네일 고화질(소유자 2026-10-21): 카카오 검색 썸네일(130×130)은 같은 이미지의 600px 판으로,
// 네이버 블로그 썸네일(blogthumb …?type=w2 등)은 같은 경로의 postfiles 773px 판으로 바꾼다. 실패하면 원래 주소로 한 번 더.
// 검색 썸네일 CDN은 kakaocdn.net과 daumcdn.net 둘 다 같은 argon 경로를 쓴다(2027-01-02 데이터 동기화가 daumcdn으로 넘어옴).
const hiThumb = (u) => {
  const s = String(u ?? "");
  if (/^https:\/\/search\d?\.(?:kakaocdn|daumcdn)\.net\/argon\/130x130_85_c\//.test(s)) return s.replace("/130x130_85_c/", "/600x0_65_wr/");
  const m = s.match(/^https?:\/\/(?:blogthumb|postfiles|mblogthumb-phinf)\.pstatic\.net(\/[^?]+)(?:\?type=(\w+))?/);
  if (m && !/^w(?:7\d\d|[89]\d\d|\d{4})$/.test(m[2] ?? "")) return `https://postfiles.pstatic.net${m[1]}?type=w773`;
  return s;
};
const thumbImg = (u, alt = "") => { const hi = hiThumb(u); return `<img src="${esc(hi)}" alt="${esc(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer"${hi !== u ? ` data-alt="${esc(u)}"` : ""} onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.removeAttribute('data-alt')}else{this.closest('.media-card-photo')?.classList.add('is-empty');this.remove()}">`; };
// 후기 썸네일(소유자 2026-10-30 “비어 있는 게 너무 많다”): 검색 API 썸네일 + 글의 대표 이미지(og:image, fill-review-thumbs)를 쓴다.
// 티스토리·브런치 등은 자기 이미지 서버(daumcdn·kakaocdn 등)를 쓰므로 호스트를 막지 않고, 기본·프로필·로고 그림만 뺀다.
const BAD_THUMB = /blogpfthumb|profile|default|favicon|logo|ssl\.pstatic\.net\/static|og_image_default|noimage|blank\.gif/i;
const apiThumb = (x) => { const t = String(x?.thumb ?? ""); return /^https:\/\//.test(t) && !BAD_THUMB.test(t) ? t : null; };
function thumbLinks(list, label) {
  return `<div class="thumb-links">${list.map((x, i) => `<a href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${label} ${i + 1} 원문 열기"><img src="${esc(apiThumb(x))}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('a')?.remove();"><i>${esc(sourceName(x.src, hostOf(x.url) || "원문"))}</i></a>`).join("")}</div>`;
}
function operatorMediaHtml(d) {
  const imgs = (d?.operator_media?.images ?? []).filter((x) => x.url).slice(0, 8);
  if (!imgs.length) return "";
  const cards = imgs.map((x, i) => `<a class="media-card" href="${esc(x.page || x.url)}" target="_blank" rel="noopener"><div class="media-card-photo"><img data-lds-blur src="${esc(x.url)}" alt="${esc(x.alt || "운영자 사진")}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.closest('.media-card').remove()"></div><div class="media-card-body"><i>${x.layout ? "배치·시설" : "운영자 사진"}</i><b>${esc(x.alt || `사진 ${i + 1}`)}</b></div></a>`).join("");
  return `<section class="d-sec"><div class="sec-head">${iconTitle("layers", "운영자 제공 사진")}</div><div class="media-grid">${cards}</div></section>`;
}
// 시설 배치도·캠퍼 사진: 누르면 이 화면 안 라이트박스에서 원본 그림을 크게 연다(소유자 2026-10-19).
// 원본을 못 불러오면 검색 API 썸네일을 대신 보이고, 원문 링크는 라이트박스 아래에 둔다. 그림은 저장하지 않는다.
const mediaFull = (x) => externalImage(x) || apiThumb(x);
const mediaSmall = (x) => apiThumb(x) || externalImage(x);
const layoutImages = (d) => (d?.layout?.images ?? []).filter((x) => (x.img || x.thumb || x.url)).filter((x, i, all) => all.findIndex((y) => (y.img || y.thumb || y.url) === (x.img || x.thumb || x.url)) === i).slice(0, 6);
// ng: 사진 내용 판정에서 걸러진 후기 사진(음식·인물·차 안 등, apply-photo-judgments.mjs) — 갤러리·대표에서 뺀다(2026-10-22)
const snsOk = (x) => x && !x.ng; // ng: 내용 판정(사진 lib/photo-judge · 글 lib/text-judge)으로 숨긴 항목 — 데이터는 남아 있다
const snsImages = (d) => (d?.sns_images ?? []).filter((x) => snsOk(x) && x.url && mediaFull(x));

const isOfficialLayout = (x) => Boolean(x && (x.official || /gocamping\.or\.kr|mgocamping/i.test(x.img || x.url || "") || x.src === "고캠핑" || x.src === "한국관광공사"));

function layoutHtml(d, c) {
  let allImages = (d?.layout?.images ?? [])
    .filter((x) => x && (x.img || x.thumb))
    .filter((x, i, arr) => arr.findIndex((y) => (y.img || y.thumb) === (x.img || x.thumb)) === i);

  if (c?.layout_images?.length) {
    for (const imgUrl of c.layout_images) {
      if (!allImages.some((x) => (x.img || x.thumb) === imgUrl)) {
        allImages.unshift({ img: imgUrl, thumb: imgUrl, official: true, src: "한국관광공사 고캠핑", title: "공식 시설 및 안전 배치도" });
      }
    }
  }

  // 후보 카드 오른쪽 아래(단일 사진은 오른쪽 위) 원문 링크 아이콘: 누르면 그 사진이 실린 글로 이동(소유자 2026-10-20)
  const srcIcon = (x, pos = "") => (/^https?:/.test(x?.url ?? "") ? `<a class="cand-src${pos ? ` cand-src-${pos}` : ""}" href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="원문 보기" title="원문 보기">${ic("external", "line")}</a>` : "");
  const candSource = (x) => {
    const s = sourceName(x.src, hostOf(x.url) || "후기");
    const isNaver = /naver|네이버/i.test(s) || /naver\.com|naver\.me/i.test(x.url ?? "");
    const badge = isNaver ? platIc("naver") : esc(s);
    return `<span>${badge}${x.date ? ` · ${esc(formatKoreanDate(x.date))}` : ""}</span>`;
  };
  if (!allImages.length) return "";

  const officialList = allImages.filter(isOfficialLayout);
  const hasOfficial = officialList.length > 0;
  const officialImg = officialList[0];
  // 좁은 화면에서는 배치도 후보를 세로로 쌓지 않는다. 한 장씩 넘기며
  // 라이트박스로 확대하는 동일한 순서의 가로 레일을 별도로 제공한다.
  const mobileRail = (items) => `<div class="layout-mobile-rail rail" aria-label="시설 배치도 사진">
    ${items.map((x, i) => {
      const imgUrl = x.img || x.thumb;
      return `<button type="button" class="layout-mobile-item" data-layout-open="${i}" aria-label="시설 배치도 ${i + 1} 크게 보기">
        <img src="${esc(imgUrl)}" alt="시설 배치도 ${i + 1}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="if(this.src!=='${esc(x.thumb)}'&&'${esc(x.thumb)}'){this.src='${esc(x.thumb)}'}else{this.onerror=null;this.closest('.layout-cand, .layout-single-wrap, .layout-mobile-item')?.classList.add('is-broken');this.style.display='none';}">
        <span>${i + 1} / ${items.length}</span>
      </button>`;
    }).join("")}
  </div>`;

  if (hasOfficial) {
    const candidates = allImages.filter((x) => x !== officialImg).slice(0, 4);
    const mainImgUrl = officialImg.img || officialImg.thumb;
    return `<section class="d-sec layout-sec" id="sec-layout">
      <div class="sec-head">
        ${iconTitle("sitemap", "시설 배치도")}
        
      </div>
      ${mobileRail([officialImg, ...candidates])}
      <div class="layout-single-wrap">
        <button type="button" class="layout-single-btn" data-layout-open="0" aria-label="고캠핑 공식 시설 배치도 원본 크게 보기">
          <img src="${esc(mainImgUrl)}" alt="고캠핑 공식 시설 배치도" decoding="async" referrerpolicy="no-referrer" onerror="if(this.src!=='${esc(officialImg.thumb)}'&&'${esc(officialImg.thumb)}'){this.src='${esc(officialImg.thumb)}'}else{this.onerror=null;this.closest('.layout-cand, .layout-single-wrap, .layout-mobile-item')?.classList.add('is-broken');this.style.display='none';}">
          <span class="cand-zoom-badge">${ic("search")}고화질 크게 보기</span>
        </button>
      </div>
      ${candidates.length ? `
      <div class="layout-extra-zone">
        <p class="layout-note">캠퍼 후기 참고 배치도 (${candidates.length}장)</p>
        <div class="layout-candidate-grid">
          ${candidates.map((x, i) => {
            const imgUrl = x.img || x.thumb;
            return `
            <div class="layout-cand"><button type="button" class="layout-cand-btn" data-layout-open="${i + 1}" aria-label="참고 시설배치도 ${i + 1} 크게 보기">
              <div class="layout-cand-photo">
                <img src="${esc(imgUrl)}" alt="참고 배치도 ${i + 1}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="if(this.src!=='${esc(x.thumb)}'&&'${esc(x.thumb)}'){this.src='${esc(x.thumb)}'}else{this.onerror=null;this.closest('.layout-cand, .layout-single-wrap, .layout-mobile-item')?.classList.add('is-broken');this.style.display='none';}">
                <span class="cand-zoom-badge">${ic("search")}크게 보기</span>
              </div>
              <div class="layout-cand-info">
                <b>참고 배치도 ${i + 1}</b>
                ${candSource(x)}
              </div>
            </button>${srcIcon(x)}</div>`;
          }).join("")}
        </div>
      </div>` : ""}
    </section>`;
  }

  // 고캠핑 공식 배치도가 없는 경우: 후보 사진 표시
  const candidates = allImages.slice(0, 6);
  if (candidates.length === 1) {
    const single = candidates[0];
    const imgUrl = single.img || single.thumb;
    return `<section class="d-sec layout-sec" id="sec-layout">
      <div class="sec-head">
        ${iconTitle("sitemap", "시설 배치도")}
        
      </div>
      ${mobileRail([single])}
      <div class="layout-single-wrap">
        <button type="button" class="layout-single-btn" data-layout-open="0" aria-label="추정 시설 배치도 원본 크게 보기">
          <img src="${esc(imgUrl)}" alt="추정 시설 배치도" decoding="async" referrerpolicy="no-referrer" onerror="if(this.src!=='${esc(single.thumb)}'&&'${esc(single.thumb)}'){this.src='${esc(single.thumb)}'}else{this.onerror=null;this.closest('.layout-cand, .layout-single-wrap, .layout-mobile-item')?.classList.add('is-broken');this.style.display='none';}">
          <span class="cand-zoom-badge">${ic("search")}고화질 크게 보기</span>
        </button>
        ${srcIcon(single, "top")}
      </div>
    </section>`;
  }

  if (candidates.length > 1) {
    return `<section class="d-sec layout-sec" id="sec-layout">
      <div class="sec-head">
        ${iconTitle("sitemap", "시설 배치도")}
        
      </div>
      ${mobileRail(candidates)}
      <div class="layout-candidate-grid">
        ${candidates.map((x, i) => {
          const imgUrl = x.img || x.thumb;
          return `
          <div class="layout-cand"><button type="button" class="layout-cand-btn" data-layout-open="${i}" aria-label="시설배치도 추정 후보 ${i + 1} 원본 크게 보기">
            <div class="layout-cand-photo">
              <img src="${esc(imgUrl)}" alt="배치도 후보 ${i + 1}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="if(this.src!=='${esc(x.thumb)}'&&'${esc(x.thumb)}'){this.src='${esc(x.thumb)}'}else{this.onerror=null;this.closest('.layout-cand, .layout-single-wrap, .layout-mobile-item')?.classList.add('is-broken');this.style.display='none';}">
              <span class="cand-zoom-badge">${ic("search")}크게 보기</span>
            </div>
            <div class="layout-cand-info">
              <b>배치도 후보 ${i + 1}</b>
              ${candSource(x)}
            </div>
          </button>${srcIcon(x)}</div>`;
        }).join("")}
      </div>
    </section>`;
  }

  // 사진 없이 관련 글만 있는 경우는 칸을 보이지 않는다(소유자 2026-10-20: ‘배치도 관련 글’ 박스 제거)
  return "";
}
// 플랫폼별 더 보기(docs/PLATFORM_HUB.md, 2026-10-19): 수집한 영상은 위 영상 칸에서 재생하고,
// 직접 수집하지 않는 플랫폼(인스타·페이스북·틱톡 등)은 캠핑장 이름 검색 결과로 새 탭에서 연다.
// 관련 영상 · 플랫폼(소유자 2026-10-20): ‘더 보기’ 칸을 없애고 영상 칸 제목 아래에 플랫폼 칩(주변시설 칩과 같은 모양)을 둔다.
// 모은 글·영상이 있는 플랫폼(YouTube 영상, 네이버·다음 글)은 칩을 누르면 이 자리에서 목록을, 없는 플랫폼(인스타·페이스북·틱톡 등)은
// 그 플랫폼의 캠핑장 이름 검색 결과를 새 탭으로 연다(자동 수집하지 않는 플랫폼). 아이콘은 모두 검은 바탕·흰 글리프.
const PLAT_SVG = {
  youtube: '<path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3z"/>',
  instagram: '<path d="M16 3a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5zm0 2H8a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3V8a3 3 0 0 0-3-3m-4 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8m0 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4m4.6-3.4a1 1 0 1 1 0 2 1 1 0 0 1 0-2"/>',
  facebook: '<path d="M14 8h3V4h-3a5 5 0 0 0-5 5v2H7v4h2v7h4v-7h3l1-4h-4V9a1 1 0 0 1 1-1"/>',
  tiktok: '<path d="M16.6 5.8A4.3 4.3 0 0 1 15.5 3h-3.1v12.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.7a5.7 5.7 0 1 0 4.9 5.7V9.1a7.4 7.4 0 0 0 4.3 1.4V7.4a4.3 4.3 0 0 1-3.2-1.6"/>',
  naver: '<path d="M15.6 12.8 8.1 2H2v20h6.4V11.2L15.9 22H22V2h-6.4z" transform="translate(3 3) scale(.75)"/>',
  daum: '<path d="M6 4h5.2a8 8 0 0 1 0 16H6zm3.2 3.1v9.8h2a4.9 4.9 0 0 0 0-9.8z"/>',
  kakao: '<path d="M12 3c-5.5 0-10 3.6-10 8 0 2.8 1.8 5.3 4.6 6.7l-1.2 4.4c-.1.4.3.7.6.5l5.2-3.5c.3 0 .5.1.8.1 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>',
  kakaomap: '<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/>',
  gocamping: '<path d="M12 2 2 19h7l3-5.2L15 19h7L12 2zm0 6 3 5.2H9L12 8z"/>',
};
const platIc = (k) => `<span class="plat-ic"><svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${PLAT_SVG[k] || PLAT_SVG.naver}</svg></span>`;
function sourcePlatformKey(x) {
  const u = String(x?.url ?? "").toLowerCase();
  const s = String(x?.src ?? "").toLowerCase();
  const t = String(x?.t ?? "").toLowerCase();
  if (u.includes("naver.com") || u.includes("naver.me") || s.includes("네이버") || t.startsWith("n")) return "naver";
  if (u.includes("map.kakao.com")) return "kakaomap";
  if (u.includes("kakao.com") || u.includes("daum.net") || u.includes("tistory.com") || s.includes("카카오") || s.includes("다음") || t.startsWith("d")) return "kakao";
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "youtube";
  if (u.includes("instagram.com")) return "instagram";
  if (u.includes("facebook.com")) return "facebook";
  if (u.includes("tiktok.com")) return "tiktok";
  if (u.includes("gocamping.or.kr") || s.includes("고캠핑")) return "gocamping";
  return "naver";
}
function sourcePlatformLabel(x) {
  const pk = sourcePlatformKey(x);
  if (pk === "naver") return x?.t === "cafe" ? "네이버 카페" : x?.t === "kin" ? "지식iN" : x?.t === "web" ? "네이버 웹" : "네이버 블로그";
  if (pk === "kakao") return x?.t === "cafe" ? "카카오 카페" : "카카오 블로그";
  if (pk === "kakaomap") return "카카오맵";
  if (pk === "youtube") return "유튜브";
  if (pk === "instagram") return "인스타그램";
  if (pk === "gocamping") return "고캠핑";
  return sourceName(x?.src, hostOf(x?.url) || "블로그");
}
const isHost = (u, re) => { try { return re.test(new URL(u).hostname); } catch { return false; } };
function mediaHubHtml(d, c) {
  const name = nameOf(c).name;
  const q = encodeURIComponent(`${name} 캠핑`);
  const videoQ = encodeURIComponent(name);

  // 1. YouTube 영상 목록 (x.yt 또는 url 기반)
  const ytVideos = (d?.videos ?? []).filter(snsOk).map((x) => {
    const yt = x.yt || (x.url && x.url.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/)?.[1]) || null;
    return { ...x, yt };
  }).filter((x) => !HIDDEN_VIDEOS[String(c.id)]?.includes(x.yt)); // 표시층에서만 숨김(데이터는 그대로)
  // SNS 영상 칸은 ‘이 페이지에서 바로 재생되는 영상’만(소유자 2026-10-30): 영상처럼 보이는데 네이버 블로그로 넘어가던 블로그 글·블로그 안 영상,
  // 다음 뉴스 영상은 넣지 않는다(블로그 글은 아래 ‘후기’ 칸에 있다). YouTube(일반·숏츠) · 네이버TV만.
  // 카카오TV는 서비스가 끝나 옛 클립이 “영상을 찾을 수 없습니다”로 나와 넣지 않는다(2026-10-30 확인).
  const ytList = ytVideos.filter((x) => x.yt);

  // 2. 영상 썸네일이 깨질 때 쓸 이 캠핑장 사진
  const bigByUrl = new Map((d?.sns_images ?? []).filter((p) => snsOk(p) && p.url && (p.img || p.thumb)).map((p) => [p.url, p.img || hiThumb(p.thumb)]));
  const thumbPool = [...new Set([...photosOf(c).slice(0, 6).map((u) => photoUrl(u)), ...(d?.sns_images ?? []).filter(snsOk).map((p) => p.img || hiThumb(p.thumb))].filter(Boolean))];

  // 공식 임베드 주소가 있는 네이버TV 영상만 페이지 안에서 재생한다.
  const videoEmbedUrl = (x, platformKey) => {
    const u = String(x?.url ?? "");
    if (platformKey === "naver") {
      const id = u.match(/tv\.naver\.com\/(?:v|embed)\/([0-9]+)/i)?.[1];
      return id ? `https://tv.naver.com/embed/${id}` : "";
    }
    return "";
  };
  const seenVid = new Set();
  const embedList = (key) => (d?.videos ?? []).filter((x) => snsOk(x) && x.url && !x.yt && (key === "naver" ? /tv\.naver\.com|naver\.com|clip\.naver\.com/i.test(x.url) : true) && !seenVid.has(x.url) && seenVid.add(x.url))
    .sort((a, b) => String(b.date ?? "").localeCompare(String(a.date ?? "")));
  const naverList = embedList("naver");

  // 플랫폼별 동일한 카드 포맷 렌더러
  const renderMediaRail = (items, platformKey, platformLabel, searchUrl) => {
    if (!items.length) {
      return `<div class="mh-empty"><p>${esc(name)} 관련 등록된 ${esc(platformLabel)} 영상이 없습니다.</p><div class="mh-more-wrap"><a class="mh-more-btn" href="${esc(searchUrl)}" target="_blank" rel="noopener">${platIc(platformKey)}<span>${esc(platformLabel)}에서 영상 검색하기</span>${ic("right")}</a></div></div>`;
    }

    // 유튜브 숏츠(t39 #36): 수집 단계에서 /shorts/ 주소 또는 60초 이하로 표시한 것(kind "short")은 세로 카드 줄로 따로 먼저 보인다.
    const isShort = (x) => platformKey === "youtube" && (x.kind === "short" || /youtube\.com\/shorts\//i.test(x.url ?? ""));
    const cardHtml = (x, i) => {
      const isYt = Boolean(x.yt);
      const fact = sourceFact({
        src: isYt ? "YouTube" : sourceName(x.src || x.author, platformLabel),
        url: x.url ?? (isYt ? `https://www.youtube.com/watch?v=${x.yt}` : searchUrl),
        date: x.date,
        title: x.title,
      }, "영상");

      // 썸네일 고화질·빈칸 없음(영우 님 2026-10-21): 유튜브 1280px(hq720) → 480px, 그 밖은 같은 글의 큰 사진 → 고화질 판 → 캠핑장 사진 순.
      const fb = thumbPool.length ? thumbPool[i % thumbPool.length] : "";
      const thumbUrl = isYt
        ? `https://i.ytimg.com/vi/${encodeURIComponent(x.yt)}/${isShort(x) ? "hqdefault" : "hq720"}.jpg` // 숏츠는 hq720이 없는 경우가 많아 회색 빈 그림이 온다
        : (bigByUrl.get(x.url) || hiThumb(x.thumb) || fb);
      const altUrl = isYt ? `https://i.ytimg.com/vi/${encodeURIComponent(x.yt)}/hqdefault.jpg` : (x.thumb && x.thumb !== thumbUrl ? x.thumb : "");

      const authorText = x.author || (x.src ? sourceName(x.src, hostOf(x.url) || platformLabel) : platformLabel);
      const metaText = [authorText, x.date ? formatKoreanDate(x.date) : ""].filter(Boolean).join(" · ") || (isYt ? "재생하기" : "영상 보기");
      const titleText = serviceText(x.title, 60) || `${platformLabel} 영상 ${i + 1}`;

      const playIcon = `<span class="vid-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14z"/></svg></span>`;

      const inner = thumbUrl
        ? `<img src="${esc(thumbUrl)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${altUrl ? ` data-alt="${esc(altUrl)}"` : ""}${fb && fb !== thumbUrl ? ` data-fb="${esc(fb)}"` : ""} onerror="if(this.dataset.alt){this.src=this.dataset.alt;this.dataset.alt=''}else if(this.dataset.fb){this.src=this.dataset.fb;this.dataset.fb=''}else{this.closest('.vid-wrap')?.classList.add('vid-noimg-wrap')}">${playIcon}<b>${esc(titleText)}</b><i>${esc(metaText)}</i>`
        : `<div class="vid-noimg">${platIc(platformKey)}<span>${esc(platformLabel)}</span></div>${playIcon}<b>${esc(titleText)}</b><i>${esc(metaText)}</i>`;

      const embedUrl = !isYt ? videoEmbedUrl(x, platformKey) : "";
      if (isYt) {
        return `<article class="vid-wrap"><button type="button" class="vid" data-yt="${esc(x.yt)}">${inner}</button>${srcTip(fact, `관련 영상 ${i + 1}`)}</article>`;
      }
      if (embedUrl) {
        return `<article class="vid-wrap"><button type="button" class="vid" data-inline-video="${esc(embedUrl)}">${inner}</button>${srcTip(fact, `${platformLabel} 영상 ${i + 1}`)}</article>`;
      }
      return `<article class="vid-wrap"><a class="vid" href="${esc(x.url)}" target="_blank" rel="noopener">${inner}</a>${srcTip(fact, `${platformLabel} 영상 ${i + 1}`)}</article>`;
    };
    const shorts = items.filter(isShort), longs = items.filter((x) => !isShort(x));
    const shortsUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} #shorts`)}`;
    const shortsHtml = shorts.length ? `<div class="rail vids-shorts" data-shorts>${shorts.map((x, i) => cardHtml(x, i).replace('<article class="vid-wrap">', '<article class="vid-wrap is-short">')).join("")}</div>` : "";
    const longsHtml = longs.length ? `${shorts.length ? `<p class="mh-sub">${platIc("youtube")}영상 <i>${longs.length}</i></p>` : ""}<div class="rail vids">${longs.map((x, i) => cardHtml(x, shorts.length + i)).join("")}</div>` : "";

    const ytFactsStrip = (() => {
      if (platformKey !== "youtube" || !Array.isArray(d?.youtube_facts) || !d.youtube_facts.length) return "";
      const labelOf = (f) => {
        const v = f?.value;
        switch (f?.attr) {
          case "POWER_MAX_W": return `전기 ${fmt(v)}W`;
          case "POWER_MAX_A": return `전기 ${fmt(v)}A`;
          case "CHECKIN_TIME": return `입실 ${v}`;
          case "CHECKOUT_TIME": return `퇴실 ${v}`;
          case "MANNER_TIME": return `매너타임 ${v}`;
          case "PET_POLICY": return `반려견 ${v === "ALLOWED" ? "가능" : v === "SMALL_ONLY" ? "소형견만" : "불가"}`;
          case "PARKING_MODE": return `주차 ${v === "SITE_ADJACENT" ? "텐트옆" : "카트·이동"}`;
          case "SITE_SURFACE": return `바닥 ${({ DECK: "데크", GRAVEL: "파쇄석", GRASS: "잔디", SAND: "모래" })[v] || v}`;
          case "SITE_SIZE": return `사이트 ${v}`;
          case "PRICE_MENTION": return `언급 요금 ${fmt(v)}원`;
          case "HOT_WATER_OPERATING":
          case "CAR_DOCKING":
          case "TRASH_BAG_POLICY": return String(v);
          default: return null;
        }
      };
      const chips = [], seenLbl = new Set();
      for (const f of d.youtube_facts) {
        const lbl = labelOf(f);
        if (!lbl || seenLbl.has(lbl)) continue;
        seenLbl.add(lbl);
        chips.push(`<a class="chip" href="${esc(f.url)}" target="_blank" rel="noopener" title="${esc(f.evidence || lbl)}">${esc(lbl)}</a>`);
        if (chips.length >= 8) break;
      }
      return chips.length ? `<div class="yt-facts-wrap" aria-label="영상 설명·자막에서 추출한 이용 단서"><p class="mh-sub">${platIc("youtube")}영상 설명·자막 단서 <i>${chips.length}</i> <span class="muted">(참고용)</span></p><div class="rail chips">${chips.join("")}</div></div>` : "";
    })();

    return `
      ${shortsHtml}
      ${longsHtml}
      ${ytFactsStrip}
      <div class="mh-more-wrap">
        <a class="mh-more-btn" href="${esc(searchUrl)}" target="_blank" rel="noopener">
          ${platIc(platformKey)}<span>${esc(platformLabel)}에서 더보기</span>${ic("right")}
        </a>${platformKey === "youtube" ? `
        <a class="mh-more-btn" href="${esc(shortsUrl)}" target="_blank" rel="noopener" data-shorts-more>
          ${platIc("youtube")}<span>Shorts 더보기</span>${ic("right")}
        </a>` : ""}
      </div>
    `;
  };

  // 내부 탭으로 목록을 전환하는 플랫폼: YouTube, 네이버TV (동일 포맷 유지)
  const inSiteTabs = [
    { key: "youtube", label: "유튜브", n: ytList.length, panel: renderMediaRail(ytList, "youtube", "유튜브", `https://www.youtube.com/results?search_query=${videoQ}`), url: `https://www.youtube.com/results?search_query=${videoQ}` },
    { key: "naver", label: "네이버TV", n: naverList.length, panel: renderMediaRail(naverList, "naver", "네이버TV", `https://search.naver.com/search.naver?where=video&query=${q}`), url: `https://search.naver.com/search.naver?where=video&query=${q}` },
  ].filter((t) => t.key === "youtube" || t.n > 0); // 재생할 영상이 있는 탭만(유튜브는 늘)

  // 외부 플랫폼 바로가기: Instagram, Facebook, TikTok (직접 수집 불가 플랫폼만 새창 이동)
  const extTabs = [
    ...(naverList.length ? [] : [{ key: "naver", label: "네이버 영상", url: `https://search.naver.com/search.naver?where=video&query=${q}` }]),
    { key: "instagram", label: "인스타그램", url: `https://www.instagram.com/explore/search/keyword/?q=${q}` },
    { key: "facebook", label: "페이스북", url: `https://www.facebook.com/search/posts/?q=${q}` },
    { key: "tiktok", label: "틱톡", url: `https://www.tiktok.com/search?q=${q}` },
  ];

  const defaultTab = inSiteTabs.find((t) => t.n > 0) || inSiteTabs[0];

  const tabBtn = (t) => `
    <button type="button" role="tab" id="mh-t-${t.key}" data-mh-tab="${t.key}" aria-controls="mh-p-${t.key}" aria-selected="${t === defaultTab}">
      ${platIc(t.key)}${esc(t.label)}${t.n ? `<i>${t.n}</i>` : ""}
    </button>
  `;

  const extBtn = (t) => `
    <a class="mh-link" href="${esc(t.url)}" target="_blank" rel="noopener" title="${esc(t.label)}에서 ${esc(name)} 검색">
      ${platIc(t.key)}${esc(t.label)}${ic("external", "line")}
    </a>
  `;

  const panels = inSiteTabs.map((t) => `
    <section class="mh-panel" id="mh-p-${t.key}" role="tabpanel" aria-labelledby="mh-t-${t.key}"${t === defaultTab ? "" : " hidden"}>
      ${t.panel}
    </section>
  `).join("");

  return `<section class="d-sec media-hub" id="sec-media">
    <div class="sec-head">${iconTitle("video-slate", "SNS 영상")}</div>
    <div class="mh-tabs-bar">
      <div class="nb-tabs mh-tabs" role="tablist" aria-label="정보 불러오기 플랫폼">
        ${inSiteTabs.map(tabBtn).join("")}
      </div>
      <div class="mh-exts" aria-label="외부 플랫폼 검색">
        ${extTabs.map(extBtn).join("")}
      </div>
    </div>
    ${panels}
  </section>`;
}
function reviewSummary(value) {
  const text = String(value ?? "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  const parts = text.split(/(?<=[.!?])\s+|\s{2,}/).map((x) => serviceText(x, 400)).filter(Boolean);
  const useful = /캠핑|사이트|시설|풍경|주차|전기|화장실|샤워|반려|텐트|잔디|숲|바다|요금|입실|대여/;
  const candidate = parts.find((x) => x.length >= 12 && useful.test(x) && !/^[^가-힣A-Za-z]*(?:\d{4}[./-]\d|\d{1,2}:\d{2})/.test(x) && !/^[^\p{L}\p{N}]{1,}/u.test(x) && !/^(못|ㅋㅋ|ㅎㅎ|ㅠㅠ|\.{2,})/.test(x) && !/[가-힣]+(?:시|군|구|읍|면|리).{0,24}(?:길|로|\d)/.test(x));
  return candidate || "";
}
function reviewLinksHtml(d, c) {
  const campName = c ? nameOf(c).name : "";
  const q = encodeURIComponent(`${campName} 캠핑장 후기`);
  const naverSearch = `https://search.naver.com/search.naver?where=blog&query=${q}`;
  const daumSearch = `https://search.daum.net/search?w=blog&q=${q}`;
  const kakaoMap = c?.lat && c?.lng ? `https://map.kakao.com/link/search/${encodeURIComponent(campName)}` : `https://map.kakao.com/link/search/${q}`;
  const gcReview = c?.gc_url || "https://www.gocamping.or.kr/";
  // 후기 채널 탭(소유자 2026-10-23): 누르면 아래 카드가 그 채널 글로 바뀐다. 모은 글이 없는 채널은 원문 검색 링크를 보인다.
  const channels = [["naver", "네이버", naverSearch], ["kakao", "카카오", daumSearch], ["kakaomap", "카카오맵", kakaoMap], ...(c?.gc_url ? [["gocamping", "고캠핑", gcReview]] : [])];
  const catChips = (counts) => `
    <div class="rail chips review-cat-chips" role="tablist" aria-label="후기 채널">
      <button type="button" class="chip rmc-chip" data-rv-pk="all" aria-pressed="true">전체${counts ? `<i>${counts.all}</i>` : ""}</button>
      ${channels.map(([pk, label, href]) => `<button type="button" class="chip rmc-chip" data-rv-pk="${pk}" data-rv-href="${esc(href)}" data-rv-label="${label}" aria-pressed="false">${platIc(pk)}${label}${counts?.[pk] ? `<i>${counts[pk]}</i>` : ""}</button>`).join("")}
    </div>`;

  const seenUrl = new Set();
  const titleByUrl = new Map();
  for (const r of [...(d?.reviews ?? []), ...(d?.cafe ?? []), ...(d?.web ?? [])]) {
    if (r.url && r.title) titleByUrl.set(r.url, r.title);
  }
  const rawReviews = [...(d?.reviews ?? []), ...(d?.cafe ?? []), ...(d?.web ?? [])].filter((x) => snsOk(x) && x.url && x.title && !isTaken(x.url) && !seenUrl.has(x.url) && seenUrl.add(x.url));
  const photos = snsImages(d);
  const photoByUrl = new Map(photos.map((x) => [x.url, x]));
  const photoReviews = photos.filter((x) => x.url && !isTaken(x.url) && !isTaken(x.img) && !seenUrl.has(x.url) && seenUrl.add(x.url)).map((x, i) => {
    const fallbackTitle = campName ? `${campName} 캠퍼 사진 후기` : `캠퍼 사진 후기`;
    const resolvedTitle = x.title || titleByUrl.get(x.url) || fallbackTitle;
    return {
      url: x.url,
      title: resolvedTitle,
      date: x.date,
      src: x.src || "캠퍼 사진",
      thumb: mediaSmall(x),
      img: mediaFull(x),
      isPhoto: true,
    };
  });
  // 사진이 있는 글을 먼저(같은 조건이면 최신순) — 빈 썸네일 카드가 앞줄을 차지하지 않게.
  const hasPic = (x) => Boolean(x.isPhoto || photoByUrl.get(x.url) || apiThumb(x));
  const allItems = [...rawReviews, ...photoReviews].sort((a, b) => Number(hasPic(b)) - Number(hasPic(a)) || String(b.date ?? "").localeCompare(String(a.date ?? "")));

  if (!allItems.length) {
    return `<section class="d-sec" id="sec-reviews"><div class="sec-head">${iconTitle("review-bubble", "후기")}</div>
      ${catChips(null)}
      <p class="review-empty-note" data-rv-empty>연동된 본문 후기가 적은 곳입니다. 채널을 누르면 그 채널의 최신 방문자 후기를 열어요.</p>
    </section>`;
  }

  const cards = allItems.map((x, i) => {
    const pk = sourcePlatformKey(x);
    const platformLabel = sourcePlatformLabel(x);
    const fact = sourceFact(x, platformLabel, [x.title, x.snippet].filter(Boolean).join("\n"));
    const summary = reviewSummary(x.snippet);
    const matchedPhoto = photoByUrl.get(x.url);
    // 후기 썸네일은 해당 원문이 제공한 원본/허용 미리보기만 쓴다. 저해상도
    // 파비콘이나 캠핑장 대표사진으로 바꿔 끼우면 다른 후기처럼 보일 수 있으므로 쓰지 않는다.
    const thumb = (matchedPhoto && mediaFull(matchedPhoto)) || (canPreviewExternalMedia(x) && externalImage(x)) || apiThumb(x) || "";
    const media = `<div class="media-card-photo${thumb ? "" : " is-empty"}">${thumb ? thumbImg(thumb) : ""}<span class="media-fallback">${platIc(pk)}</span></div>`;
    const dateStr = formatKoreanDate(x.date);
    const relStr = formatRelativeDate(x.date);
    const dateHtml = dateStr ? `<span class="media-card-date"><span>${esc(dateStr)}</span>${relStr ? `<small class="date-rel">${esc(relStr)}</small>` : ""}</span>` : "";
    return `<article class="review-link-card media-card" data-pk="${pk}"><a href="${esc(x.url)}" target="_blank" rel="noopener" aria-label="${platformLabel} 후기 ${i + 1} 원문 열기">${media}<div class="media-card-body"><span class="media-card-source">${platIc(pk)}<span>${esc(platformLabel)}</span></span><b>${esc(serviceText(x.title, 54) || `방문 후기 ${i + 1}`)}</b>${summary ? `<em>${esc(summary)}</em>` : ""}${dateHtml}</div></a>${srcTip(fact, `${platformLabel} 후기 ${i + 1}`)}</article>`;
  }).join("");

  const counts = { all: allItems.length };
  for (const x of allItems) { const pk = sourcePlatformKey(x); counts[pk] = (counts[pk] ?? 0) + 1; }
  return `<section class="d-sec" id="sec-reviews"><div class="sec-head">${iconTitle("review-bubble", "후기")}</div>
    ${catChips(counts)}
    <p class="review-empty-note" data-rv-empty hidden></p>
    <div class="review-links" data-cgrid>${cards}</div>
  </section>`;
}
// 고캠핑 등록 부가값(c.gx)·공공 우수야영장(c.best). 값이 없으면 줄을 만들지 않는다(0·미입력은 "없음"이 아니다).
const BEST_LABEL = { ECO: "친환경", FAMILY: "가족친화", ACCESSIBLE: "교통약자 배려", PET: "반려견 친화" };
function registryRows(c) {
  const g = c.gx ?? {}, sf = g.sf ?? [];
  const safety = [["소화기", sf[0]], ["방화수", sf[1]], ["방화사", sf[2]], ["화재감지기", sf[3]]].filter(([, n]) => n > 0).map(([l, n]) => `${l} ${n}`);
  const manage = [g.staff ? `상주 ${g.staff}명` : null, g.org].filter(Boolean);
  const best = (c.best ?? []).map((b) => {
    if (Array.isArray(b)) return `${b[0]} ${BEST_LABEL[b[1]] ?? b[1]}`;
    if (b && typeof b === "object") return `${b.year ?? ""} ${BEST_LABEL[b.label ?? b.field] ?? b.label ?? b.field ?? ""}`.trim();
    return String(b);
  }).filter(Boolean);
  return [
    ["우수야영장", best.length ? `${esc(best.join(" · "))} <span class="muted">공공 선정</span>` : null],
    ["안전시설", safety.length ? esc(safety.join(" · ")) : null],
    ["보험", g.ins ? "영업배상책임보험 가입" : null],
    ["관리", manage.length ? esc(manage.join(" · ")) : null],
    ["사이트 간격", g.gap ? `${esc(g.gap)}m` : null],
    ["휴장", g.cl ? esc(`${g.cl[0] ?? ""} ~ ${g.cl[1] ?? ""}`) : null],
    ["인허가일", g.lic ? esc(g.lic) : null],
  ];
}
// 전화번호 표기: 앞뒤 하이픈·공백을 정리한다(“1522-1861-” → “1522-1861”).
/**
 * 전화번호 표시 정리(t39 #45 감사, 원본 44곳): 끝 ‘-’ 떼기 · 앞 0 빠진 안심번호(507-→0507-)·지역번호(55-→055-) 보정 ·
 * 붙어 쓴 휴대폰(010-72544579) 나누기. 자릿수가 모자라 걸 수 없는 번호(033-560-, 507-1494-419)는 null → 전화 버튼을 숨긴다.
 */
function telClean(raw) {
  let t = String(raw ?? "").trim().replace(/\s+/g, "").replace(/^-+|-+$/g, "").replace(/-{2,}/g, "-");
  if (!t) return null;
  if (/^0\d{1,3}-\d{3,4}-\d{4}~\d$/.test(t)) return t; // 033-671-4568~9(연속 번호)
  if (/-\d{1,3}$/.test(t)) return null; // 끝 자리가 4자리가 아니면 잘린 번호
  if (/^507-/.test(t)) t = `0${t}`;
  else if (/^[1-6]\d-\d{3,4}-\d{4}$/.test(t) && !/^1\d{3}/.test(t)) t = `0${t}`;
  const d = t.replace(/[^\d]/g, "");
  if (/^01\d{9}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
  if (/^1[5-9]\d{6}$/.test(d)) return `${d.slice(0, 4)}-${d.slice(4)}`; // 대표번호 8자리
  if (d.startsWith("050")) return /^050\d{8,9}$/.test(d) ? t : null; // 안심번호 11~12자리(적힌 모양 그대로)
  if (d.startsWith("01")) return null; // 휴대폰인데 11자리가 아님
  if (/^02\d{7,8}$/.test(d)) return `02-${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
  if (/^0\d{2}\d{7,8}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
  return null; // 걸 수 없는 번호
}
// t41u-1: 배포 단계(apply-fee-sanity)가 비현실 요금(민간 1박 2만원 미만)에 hidden 표시 → 화면에서만 숨김(원본은 fee_raw).
// 판정은 배포 단계 한 곳에서만 한다(목록용 가벼운 카탈로그와 상세가 같은 값을 보이게).
function cleanCampFee(c) {
  if (c?.fee?.hidden) { c.fee_raw = c.fee.fee_raw; c.fee = null; if (c.pf?.p) delete c.pf.p; }
}
function cleanCampTel(c) { if (!c?.tel) return; const t = telClean(c.tel); if (t !== c.tel) { c.tel_raw = c.tel; c.tel = t; } }
const telText = (t) => String(t ?? "").trim().replace(/^[-\s]+|[-\s]+$/g, "").replace(/\s*-\s*/g, "-").replace(/-{2,}/g, "-");
function infoHtml(c) {
  const name = encodeURIComponent(nameOf(c).name);
  const map = c.lat ? `https://map.kakao.com/link/map/${name},${c.lat},${c.lng}` : null;
  const to = c.lat ? `https://map.kakao.com/link/to/${name},${c.lat},${c.lng}` : null;
  const rv = c.lat ? `https://map.kakao.com/link/roadview/${c.lat},${c.lng}` : null;
  const addressActions = map ? `<span class="addr-actions"><a href="${map}" target="_blank" rel="noopener" title="지도" aria-label="지도">${ic("map")}</a><a href="${to}" target="_blank" rel="noopener" title="길찾기" aria-label="길찾기">${ic("directions")}</a><a href="${rv}" target="_blank" rel="noopener" title="로드뷰" aria-label="로드뷰">${ic("roadview")}</a>${vrUrl(c) ? `<a href="${esc(vrUrl(c))}" target="_blank" rel="noopener" class="vr-action-link" title="360° VR 현장 둘러보기" aria-label="360° VR">${ic("vr")}</a>` : ""}</span>` : "";
  const gcSrc = (field, quote) => ({ g: "c", src: { label: "한국관광공사 고캠핑 등록 현황", url: c.gc_url, quote: quote ? String(quote) : null } });
  const rows = [
    ["주소", c.addr ? `<span class="address-value"><span class="address-text">${esc(c.addr)}</span>${addressActions}</span>` : null, gcSrc("주소", c.addr)],
    // 고캠핑에 번호가 없어 카카오맵·네이버 플레이스 등록 번호로 채운 곳은 그렇다고 밝힌다(소유자 2026-10-31 X1, apply-platform-tel.mjs).
    ["전화", telText(c.tel) ? `<a href="tel:${esc(telText(c.tel).replace(/[^\d+]/g, ""))}">${esc(telText(c.tel))}</a>${c.tel_src ? ` <small class="tel-src">플랫폼 등록 번호</small>` : ""}` : null, c.tel_src ? { g: "m", src: { label: `${c.tel_src.by === "naver" ? "네이버" : "카카오맵"} 플레이스 등록 번호(업장 확인 전)`, url: c.tel_src.url, at: c.tel_src.at, quote: c.tel } } : gcSrc("전화", c.tel)],
    ["홈페이지", c.homepage && !c.dl?.includes(c.homepage) ? `<a href="${esc(c.homepage)}" target="_blank" rel="noopener">${esc(hostOf(c.homepage) || c.homepage)}</a>` : null, { g: "c", src: { label: "공식 홈페이지", url: c.homepage } }],
    // 운영 기간(계절)은 ‘이용 정보’에 있으므로 여기서는 운영 주체·요일만 둔다.
    ["운영", [OP[c.op], (c.days ?? [])[0]].filter(Boolean).map(esc).join(" · ") || null, gcSrc("운영 정보")],
    ...registryRows(c),
    c.gap ? ["사이트 간격", `${esc(c.gap)} 여유 간격 확보`, gcSrc("사이트 간격", c.gap)] : null,
    c.rental?.length ? ["장비 대여", esc(c.rental.join(" · ")), gcSrc("대여 가능 장비", c.rental.join(" · "))] : null,
    c.safety_info ? ["소방·안전시설", esc(c.safety_info), gcSrc("소방안전 시설 정량 현황", c.safety_info)] : null,
    c.floors_detail ? ["바닥 구성", esc(c.floors_detail), gcSrc("바닥재별 실측 면수", c.floors_detail)] : null,
    c.peak_season ? ["성수기 기간", esc(c.peak_season), gcSrc("공식 성수기 적용 기간", c.peak_season)] : null,
    c.dump ? ["덤프스테이션", `<span class="dump-badge-val">${ic("dump")} 오폐수 배출(블랙/그레이) 및 청수 공급 가능 (한국관광공사 공인 덤프스테이션)</span>`, { g: "c", src: { label: "고캠핑 전국 덤프스테이션 지정 현황", url: "https://gocamping.or.kr/camp/dump/list.do" } }] : null,
    c.best?.length ? ["공인 우수야영장", c.best.map((b) => `<span class="best-badge-val">${ic("award")} ${b.year}년 ${esc(b.label)} 우수야영장 선정${b.summary ? ` (${esc(b.summary)})` : ""}</span>`).join("<br>"), { g: "c", src: { label: "문체부·한국관광공사 공인 우수야영장", url: c.best[0].url || "https://gocamping.or.kr/camp/best/list.do" } }] : null,
  ].filter(Boolean).filter(([, v]) => v);
  const savedMapH = Number(store.get("mc-detail-map-h", 280));
  const detailMapHeight = Number.isFinite(savedMapH) && savedMapH >= 160 && savedMapH <= 800 ? savedMapH : 280;
  const dqNoteList = dqNotes(c);
    return `<section class="d-sec info-sec" id="sec-info">${dqNoteList.length ? `<div class="hr-notices" role="note"><h3>${ic("report")}정보 확인 안내</h3><ul>${dqNoteList.map((n) => `<li><span>${esc(n)}</span></li>`).join("")}</ul></div>` : ""}<div class="sec-head">${iconTitle("store-pin", "업체 정보")}${c.gc_url ? `<a class="link" href="${esc(c.gc_url)}" target="_blank" rel="noopener">고캠핑 ${ic("right")}</a>` : ""}</div>
    ${vrUrl(c) ? `
    <div class="detail-vr-banner">
      <a href="${esc(vrUrl(c))}" target="_blank" rel="noopener" class="detail-vr-link">
        <span class="vr-badge-icon">${ic("vr")}</span>
        <div class="vr-text-group">
          <strong>360° VR 파노라마 현장 둘러보기</strong>
          <small>예약 전 사이트별 시야각, 나무 그늘, 편의시설과의 거리, 경사도를 실측 파노라마로 확인하세요</small>
        </div>
        <span class="vr-arrow">${ic("right")}</span>
      </a>
    </div>` : ""}
    ${c.lat && c.lng ? `
    <div class="detail-map-box" id="detail-map-box">
      <div class="detail-map" id="detail-map" style="height:${detailMapHeight}px;" data-lat="${c.lat}" data-lng="${c.lng}"></div>
      <div class="detail-map-handle" id="detail-map-handle" role="separator" aria-orientation="horizontal" aria-label="지도 크기 조절" tabindex="0" title="드래그하여 지도 높이 조절">
        <span class="handle-bar"></span>
      </div>
    </div>` : ""}
    ${(c.fee?.min === 0 || c.fee?.max === 0 || /노지|차박/.test(c.name)) ? `
    <div class="clean-camp-notice">
      <div class="clean-camp-title">${ic("leaf")} 안심 클린캠핑 수칙 (LNT - Leave No Trace)</div>
      <ul class="clean-camp-rules">
        <li>${ic("check")} <strong>화장실 안내</strong>: 현장 또는 500m 이내 공중화장실을 이용해 주세요.</li>
        <li>${ic("check")} <strong>쓰레기 처리</strong>: 발생한 모든 쓰레기와 잔재물은 반드시 되가져가세요.</li>
        <li>${ic("check")} <strong>화기 주의</strong>: 맨바닥 불멍 금지! 반드시 받침대가 있는 화로대를 사용하세요.</li>
        <li>${ic("check")} <strong>진입로 확인</strong>: 일반 승용차 및 2WD 차량은 우천 시 지반 상태를 사전 확인하세요.</li>
      </ul>
    </div>` : ""}
    <dl class="uses info">${rows.map(([l, v, src]) => `<div class="use"><dt>${l}</dt><dd><span class="use-val">${v}</span>${src ? `<span class="use-meta">${dot(src.g)}${srcTip(src, l)}</span>` : ""}</dd></div>`).join("")}</dl>
  </section>`;
}
// 비회원 한마디(Supabase campground_comment). 비밀번호 열은 읽지 않는다 — 지우기는 이 브라우저에서 쓴 글만.
const SB = { url: document.querySelector('meta[name="supabase-url"]')?.content || "", key: document.querySelector('meta[name="supabase-anon-key"]')?.content || "" };
let sbConfigPromise = null;
async function ensureSupabaseConfig() {
  if (SB.url && SB.key) return true;
  if (sbConfigPromise) return sbConfigPromise;
  sbConfigPromise = (async () => {
    // Pages 빌드는 공개 키를 배포 단계에서 넣는다. 로컬 미리보기는 그 키를
    // 저장소에 복제하지 않고, 공개 배포본의 같은 설정만 읽어 찜/댓글을 검증한다.
    const targets = [new URL(APP_BASE, location.href).href];
    if (/^(localhost|127\.0\.0\.1)$/i.test(location.hostname)) targets.push("https://pyw31337.github.io/camp/");
    for (const target of [...new Set(targets)]) {
      try {
        const r = await fetch(target, { cache: "no-store" });
        if (!r.ok) continue;
        const doc = new DOMParser().parseFromString(await r.text(), "text/html");
        const url = doc.querySelector('meta[name="supabase-url"]')?.content?.trim();
        const key = doc.querySelector('meta[name="supabase-anon-key"]')?.content?.trim();
        if (!url || !key) continue;
        SB.url = url; SB.key = key;
        return true;
      } catch { /* 다음 공개 설정 후보를 확인 */ }
    }
    return false;
  })();
  const ready = await sbConfigPromise;
  if (!ready) sbConfigPromise = null;
  return ready;
}

// ── 카드 및 상세 공통 댓글 캐시 & 상태 관리 ────
const CMT_CACHE = new Map();         // campground_id -> Array of comments
const CMT_FETCHED_SET = new Set();   // campground_ids queried
const CMT_OPEN_SET = new Set();      // user explicitly opened
const CMT_CLOSED_SET = new Set();    // user explicitly closed
const CMT_EXPANDED_SET = new Set();  // user expanded to view up to 6 comments
const CMT_WRITE_OPEN_SET = new Set(); // user opened inline comment write form

function ytBadgeIcon() {
  return `<svg class="c-yt-badge-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#FF0000" d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8z"/><polygon fill="#FFFFFF" points="10,9 15.2,12 10,15"/></svg>`;
}

function formatCommentContent(content) {
  if (!content) return "";
  const ytMatch = String(content).match(/https?:\/\/(?:www\.)?(?:youtube\.com\/(?:shorts\/|watch\?v=)|youtu\.be\/)([\w-]{11})[^\s]*/i);
  if (!ytMatch) return `<p class="c-cmt-text">${esc(content)}</p>`;
  const ytUrl = ytMatch[0];
  const ytId = ytMatch[1];
  const isShorts = ytUrl.includes("/shorts/");
  const textWithoutUrl = content.replace(ytUrl, "").trim();
  const textHtml = textWithoutUrl ? `<p class="c-cmt-text">${esc(textWithoutUrl)}</p>` : "";
  const expandBtn = isShorts ? `<button type="button" class="c-yt-expand-btn" data-yt-expand="${esc(ytId)}" aria-label="YouTube Shorts 크게 보기" title="크게 보기"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg></button>` : "";
  const ytCardHtml = `<div class="c-yt-card">
    <div class="c-yt-thumb-box" data-yt-inline="${esc(ytId)}" role="button" tabindex="0" aria-label="${isShorts ? "YouTube Shorts" : "YouTube"} 영상 바로 재생">
      <img src="https://i.ytimg.com/vi/${esc(ytId)}/hqdefault.jpg" alt="YouTube thumbnail" loading="lazy" referrerpolicy="no-referrer">
      <div class="c-yt-play-btn"><svg viewBox="0 0 24 24" class="c-yt-play-icon" aria-hidden="true"><polygon points="8,5 19,12 8,19" fill="currentColor"/></svg></div>
    </div>
    <div class="c-yt-meta"><span class="c-yt-badge">${ytBadgeIcon()}<span>${isShorts ? "YouTube Shorts" : "YouTube"}</span></span>${expandBtn}</div>
  </div>`;
  return textHtml ? `${textHtml}${ytCardHtml}` : ytCardHtml;
}

function renderCardCmtInner(id, cmts = [], isOpen = false) {
  const count = cmts.length;
  const myNick = store.get("mc-cmt-nick", "");
  const myInitial = esc((myNick || "캠").trim().charAt(0) || "캠");
  const isExpanded = Boolean(CMT_EXPANDED_SET.has(String(id)));
  const isWriteOpen = Boolean(CMT_WRITE_OPEN_SET.has(String(id)));

  // 3개까지 바로 노출, 4개 이상부터 더보기 토글, 펼쳐도 최대 6개까지만 노출
  const visibleList = isExpanded ? cmts.slice(0, 6) : cmts.slice(0, 3);
  const cmtsHtml = visibleList.map((x) => {
    const initial = esc((x.nickname || "캠").trim().charAt(0) || "캠");
    return `<li class="c-cmt-item" data-cmt-id="${esc(x.id)}">
      <div class="c-cmt-avatar" style="--comment-color:${savedCommentColor(x.nickname)}">${initial}</div>
      <div class="c-cmt-main">
        <div class="c-cmt-meta">
          <div class="c-cmt-meta-left">
            <strong class="c-cmt-author">${esc(x.nickname)}</strong>
            <span class="c-cmt-date">${esc(formatKoreanDateTime(x.created_at))}</span>
          </div>
        </div>
        <div class="c-cmt-body">
          ${formatCommentContent(x.content)}${commentAttachmentHtml(x)}
        </div>
      </div>
    </li>`;
  }).join("");

  let moreBtnHtml = "";
  if (count > 3) {
    if (!isExpanded) {
      const moreCount = Math.min(count, 6) - 3;
      moreBtnHtml = `<button type="button" class="c-cmt-more-btn" data-cmt-more="${esc(id)}">+ 댓글 ${moreCount}개 더보기 ${ic("chevron-up", "c-cmt-more-chevron")}</button>`;
    } else {
      moreBtnHtml = `<button type="button" class="c-cmt-more-btn is-expanded" data-cmt-more="${esc(id)}">댓글 접기 ${ic("chevron-up", "c-cmt-more-chevron")}</button>`;
    }
  }

  // 6개 초과 시 상세페이지 댓글(#cmt) 앵커 링크 제공
  let anchorHtml = "";
  if (count > 6) {
    anchorHtml = `<a class="c-cmt-anchor-link" href="${APP_BASE}place/${encodeURIComponent(id)}#cmt">댓글 전체 ${count}개 모두 보기 ➔</a>`;
  }

  return `
    <div class="c-cmt-bar${isOpen ? " is-open" : ""}" data-cmt-toggle="${esc(id)}" role="button" tabindex="0" aria-label="댓글 ${isOpen ? "접기" : "열기"}">
      <div class="c-cmt-bar-left">
        ${ic("chat-bubble", "c-cmt-bubble-ic")}
        <span class="c-cmt-bar-title">댓글</span>
        ${count > 0 ? `<b class="c-cmt-count">${count}</b>` : ""}
      </div>
      <div class="c-cmt-bar-right">
        <button type="button" class="c-cmt-write-btn" data-cmt-write-toggle="${esc(id)}" aria-expanded="${isWriteOpen ? "true" : "false"}">댓글 남기기</button>
        <span class="c-cmt-bar-arrow">${ic("chevron-up")}</span>
      </div>
    </div>
    <div class="card-cmt-box" data-cmt-box="${esc(id)}"${isOpen ? "" : ' style="display:none;"'}>
      ${count > 0 ? `<ul class="c-cmt-list">${cmtsHtml}</ul>` : ""}
      ${moreBtnHtml}
      ${anchorHtml}
      <form class="c-cmt-form" data-card-cmt-form="${esc(id)}"${isWriteOpen ? "" : ' style="display:none;"'}>
        <div class="c-cmt-nick-row">
          <div class="c-cmt-avatar" data-cmt-form-avatar="${esc(id)}" style="--comment-color:${savedCommentColor(myNick)}">${myInitial}</div>
          <input type="text" name="nickname" class="c-cmt-nick-input lds-field" placeholder="닉네임" maxlength="20" value="${esc(myNick)}" required aria-label="닉네임">
        </div>
        <div class="comment-editor lds-field"><textarea name="content" class="c-cmt-textarea" placeholder="현장 팁이나 메모를 남겨보세요" maxlength="500" rows="1" required aria-label="댓글 내용"></textarea><div class="comment-image-preview" data-comment-image-preview hidden></div><div class="comment-image-tools"><button type="button" class="comment-image-trigger" data-comment-image-trigger>사진 붙이기</button><input type="file" accept="image/*" data-comment-image-input hidden><div class="comment-actions c-cmt-form-actions"><button type="button" class="c-cmt-btn c-cmt-btn-cancel" data-cmt-cancel="${esc(id)}">취소</button><button type="submit" class="c-cmt-btn c-cmt-btn-submit">저장</button></div></div></div>
      </form>
    </div>
  `;
}

function commentsCardHtml(c) {
  if (!c || !c.id || c.du === "park" || String(c.id).startsWith("osm-") || String(c.id).startsWith("hangang-")) return "";
  const id = String(c.id);
  const cmts = CMT_CACHE.get(id) || [];
  const hasCmts = cmts.length > 0;
  // 댓글이 있으면 기본 펼침(open), 없으면 기본 닫힘
  const isOpen = hasCmts ? !CMT_CLOSED_SET.has(id) : CMT_WRITE_OPEN_SET.has(id);
  return `<div class="card-group card-group-cmts" data-card-cmt="${esc(id)}">
    ${renderCardCmtInner(id, cmts, isOpen)}
  </div>`;
}

function updateSingleCardCommentDom(id) {
  const containers = $$(`[data-card-cmt="${id}"]`);
  if (!containers.length) return;
  const cmts = CMT_CACHE.get(String(id)) || [];
  const hasCmts = cmts.length > 0;
  const isOpen = hasCmts ? !CMT_CLOSED_SET.has(String(id)) : CMT_WRITE_OPEN_SET.has(String(id));
  for (const el of containers) {
    el.innerHTML = renderCardCmtInner(id, cmts, isOpen);
  }
}

let cmtSyncTimer = null;
function syncCardCommentsInDom() {
  clearTimeout(cmtSyncTimer);
  cmtSyncTimer = setTimeout(async () => {
    const els = $$("[data-card-cmt]");
    if (!els.length) return;
    const needFetch = [];
    for (const el of els) {
      const id = String(el.dataset.cardCmt);
      if (CMT_CACHE.has(id)) {
        const cmts = CMT_CACHE.get(id) || [];
        const hasCmts = cmts.length > 0;
        const isOpen = hasCmts ? !CMT_CLOSED_SET.has(id) : CMT_WRITE_OPEN_SET.has(id);
        if (!el.querySelector(".card-cmt-box") || (hasCmts && !el.querySelector(".c-cmt-list"))) {
          el.innerHTML = renderCardCmtInner(id, cmts, isOpen);
        }
      } else if (!CMT_FETCHED_SET.has(id)) {
        needFetch.push(id);
      }
    }
    if (needFetch.length && await ensureSupabaseConfig()) {
      const uniqueIds = [...new Set(needFetch)].slice(0, 50);
      uniqueIds.forEach((id) => CMT_FETCHED_SET.add(id));
      try {
        let r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,campground_id,nickname,content,image_url,image_alt,created_at&campground_id=in.(${uniqueIds.join(",")})&is_deleted=eq.false&order=created_at.desc`, {
          headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` }
        });
        if (!r.ok && uniqueIds.some((x) => !/^\d+$/.test(x))) {
          const numIds = uniqueIds.filter((x) => /^\d+$/.test(x));
          if (numIds.length) {
            r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,campground_id,nickname,content,image_url,image_alt,created_at&campground_id=in.(${numIds.join(",")})&is_deleted=eq.false&order=created_at.desc`, {
              headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` }
            });
          }
        }
        if (r.ok) {
          const list = await r.json();
          for (const uid of uniqueIds) {
            if (!CMT_CACHE.has(uid)) CMT_CACHE.set(uid, []);
          }
          for (const item of list) {
            const cid = String(item.campground_id);
            if (!CMT_CACHE.has(cid)) CMT_CACHE.set(cid, []);
            CMT_CACHE.get(cid).push(item);
          }
          for (const uid of uniqueIds) {
            updateSingleCardCommentDom(uid);
          }
        }
      } catch {}
    }
  }, 40);
}

async function initCommentsCache() {
  if (!await ensureSupabaseConfig()) return;
  try {
    const r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,campground_id,nickname,content,image_url,image_alt,created_at&is_deleted=eq.false&order=created_at.desc&limit=500`, {
      headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` }
    });
    if (!r.ok) return;
    const list = await r.json();
    for (const cmt of list) {
      const cid = String(cmt.campground_id);
      if (!CMT_CACHE.has(cid)) CMT_CACHE.set(cid, []);
      CMT_CACHE.get(cid).push(cmt);
      CMT_FETCHED_SET.add(cid);
    }
    const els = $$("[data-card-cmt]");
    for (const el of els) {
      const id = String(el.dataset.cardCmt);
      if (CMT_CACHE.has(id)) {
        updateSingleCardCommentDom(id);
      }
    }
  } catch {}
}

let cardCommentEventsBound = false;
function bindCardCommentEvents() {
  if (cardCommentEventsBound) return;
  cardCommentEventsBound = true;

  document.addEventListener("click", async (e) => {
    const writeBtn = e.target.closest("[data-cmt-write-toggle]");
    if (writeBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(writeBtn.dataset.cmtWriteToggle);
      CMT_CLOSED_SET.delete(id);
      CMT_OPEN_SET.add(id);
      if (CMT_WRITE_OPEN_SET.has(id)) {
        CMT_WRITE_OPEN_SET.delete(id);
      } else {
        CMT_WRITE_OPEN_SET.add(id);
      }
      updateSingleCardCommentDom(id);
      if (CMT_WRITE_OPEN_SET.has(id)) {
        const box = $(`[data-card-cmt="${id}"]`);
        if (box) {
          const ta = box.querySelector("textarea[name='content']");
          if (ta) ta.focus();
        }
      }
      return;
    }

    const toggleBtn = e.target.closest("[data-cmt-toggle]");
    if (toggleBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(toggleBtn.dataset.cmtToggle);
      const cmts = CMT_CACHE.get(id) || [];
      const hasCmts = cmts.length > 0;
      const currentlyOpen = hasCmts ? !CMT_CLOSED_SET.has(id) : CMT_OPEN_SET.has(id);
      if (currentlyOpen) {
        if (hasCmts) CMT_CLOSED_SET.add(id);
        CMT_OPEN_SET.delete(id);
      } else {
        if (hasCmts) CMT_CLOSED_SET.delete(id);
        CMT_OPEN_SET.add(id);
      }
      updateSingleCardCommentDom(id);
      return;
    }

    const moreBtn = e.target.closest("[data-cmt-more]");
    if (moreBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(moreBtn.dataset.cmtMore);
      if (CMT_EXPANDED_SET.has(id)) {
        CMT_EXPANDED_SET.delete(id);
      } else {
        CMT_EXPANDED_SET.add(id);
      }
      updateSingleCardCommentDom(id);
      return;
    }

    const cancelBtn = e.target.closest("[data-cmt-cancel]");
    if (cancelBtn) {
      e.preventDefault();
      e.stopPropagation();
      const id = String(cancelBtn.dataset.cmtCancel);
      CMT_WRITE_OPEN_SET.delete(id);
      const form = cancelBtn.closest("form");
      if (form) {
        const ta = form.querySelector("textarea[name='content']");
        if (ta) ta.value = "";
      }
      const cmts = CMT_CACHE.get(id) || [];
      if (!cmts.length) {
        CMT_OPEN_SET.delete(id);
      }
      updateSingleCardCommentDom(id);
      return;
    }

    const ytInline = e.target.closest("[data-yt-inline]");
    if (ytInline) {
      e.preventDefault();
      e.stopPropagation();
      const ytId = ytInline.dataset.ytInline;
      if (!ytId) return;
      const frame = document.createElement("iframe");
      frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&playsinline=1`;
      frame.title = "YouTube 영상";
      frame.allow = "autoplay; encrypted-media; picture-in-picture";
      frame.allowFullscreen = true;
      frame.className = "c-yt-frame";
      const card = ytInline.closest(".c-yt-card");
      ytInline.replaceWith(frame);
      if (card) card.classList.add("is-playing");
      return;
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      const ytInline = e.target.closest?.("[data-yt-inline]");
      if (ytInline) {
        e.preventDefault();
        ytInline.click();
      }
    }
  });

  document.addEventListener("submit", async (e) => {
    const form = e.target.closest("[data-card-cmt-form]");
    if (!form) return;
    e.preventDefault();
    e.stopPropagation();
    if (NO_REMOTE_WRITE) { toast("테스트 모드에서는 남기지 않아요"); return; }
    const id = String(form.dataset.cardCmtForm);
    const nickInput = form.querySelector("input[name='nickname']");
    const contentTa = form.querySelector("textarea[name='content']");
    const submitBtn = form.querySelector(".c-cmt-btn-submit");
    const nickname = nickInput ? nickInput.value.trim() : "";
    const content = contentTa ? contentTa.value.trim() : "";
    if (!nickname || !content) return;
    const media = commentImageState(form);
    if (media.busy) { toast("사진을 준비하고 있어요"); return; }
    if (submitBtn) submitBtn.disabled = true;
    try {
      if (!await ensureSupabaseConfig()) throw new Error("Config not ready");
      const imageUrl = media.file ? await uploadCommentImage(media.file, id) : "";
      const payload = { campground_id: /^\d+$/.test(id) ? Number(id) : id, nickname, content, tag: "general", password_hash: crypto.randomUUID() };
      if (imageUrl) { payload.image_url = imageUrl; payload.image_alt = "댓글 첨부 사진"; }
      const r = await fetch(`${SB.url}/rest/v1/campground_comment`, {
        method: "POST",
        headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify(payload)
      });
      if (!r.ok) {
        if (media.file) { toast("사진 저장 설정이 아직 준비되지 않았어요"); return; }
        // DB 컬럼이 아직 INT인 경우 또는 일시적 오류 시 로컬 보관 폴백
        const localRow = { id: `local-${Date.now()}`, campground_id: id, nickname, content, tag: "general", created_at: new Date().toISOString() };
        store.set("mc-my-comments", [...store.get("mc-my-comments", []), String(localRow.id)]);
        store.set("mc-cmt-nick", nickname);
        logComment(id);
        const cur = CMT_CACHE.get(id) || [];
        CMT_CACHE.set(id, [localRow, ...cur.filter((x) => x.id !== localRow.id)]);
        CMT_CLOSED_SET.delete(id);
        CMT_OPEN_SET.add(id);
        CMT_WRITE_OPEN_SET.delete(id);
        updateSingleCardCommentDom(id);
        toast("댓글을 남겼어요");
        return;
      }
      const row = (await r.json())[0];
      if (row?.id) {
        store.set("mc-my-comments", [...store.get("mc-my-comments", []), String(row.id)]);
        store.set("mc-cmt-nick", nickname);
        logComment(id);
        const cur = CMT_CACHE.get(id) || [];
        CMT_CACHE.set(id, [row, ...cur.filter((x) => x.id !== row.id)]);
        CMT_CLOSED_SET.delete(id);
        CMT_OPEN_SET.add(id);
        CMT_WRITE_OPEN_SET.delete(id);
        clearCommentImage(form);
        updateSingleCardCommentDom(id);
        if ($("[data-cmts]")) loadComments(id);
        toast("남겼어요");
      }
    } catch {
      toast("지금은 남기지 못했어요");
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  document.addEventListener("input", (e) => {
    const input = e.target.closest(".c-cmt-nick-input");
    if (!input) return;
    const form = input.closest("form");
    if (!form) return;
    const avatar = form.querySelector("[data-cmt-form-avatar]");
    if (avatar) {
      avatar.textContent = (input.value.trim().charAt(0) || "캠");
      avatar.style.setProperty("--comment-color", savedCommentColor(input.value));
    }
  });
}

// 홈 히어로 개수 — 매 동기화 뒤 배포되는 목록 카탈로그(campgrounds.lite.json)에서 바로 센다. 숙박(캠핑장)=du 없음, 당일 나들이=du.
// CI(hero-count-test)가 화면 숫자 == 카탈로그 개수를 검사한다.
// 첫 화면 요약(home.json)으로 먼저 그릴 때는 그 요약의 개수(같은 카탈로그에서 센 값)를 그대로 쓴다.
let HOME_COUNTS = null;
function heroCounts() {
  if (HOME_COUNTS) return HOME_COUNTS;
  const day = S.camps.reduce((n, c) => n + (c.du ? 1 : 0), 0);
  return { total: S.camps.length, stay: S.camps.length - day, day };
}
function commentsHtml(c) {
  if (!SB.url || !c?.id || c.du === "park" || String(c.id).startsWith("osm-") || String(c.id).startsWith("hangang-")) return "";
  const profile = typeof savedCommentProfile === "function" ? savedCommentProfile() : { nickname: store.get("mc-cmt-nick", "") };
  return `<section class="d-sec" id="cmt"><div class="sec-head">${iconTitle("chat-bubble", "댓글")}</div>
    <form class="cmt-form" data-cmt="${esc(c.id)}"><input class="lds-field" name="nickname" maxlength="20" value="${esc(profile.nickname || store.get("mc-cmt-nick", ""))}" placeholder="닉네임" required aria-label="닉네임" autocomplete="nickname"><div class="comment-editor lds-field"><textarea name="content" maxlength="500" rows="1" placeholder="다녀온 소식, 현장 팁" required aria-label="내용"></textarea><div class="comment-image-preview" data-comment-image-preview hidden></div><div class="comment-image-tools"><button type="button" class="comment-image-trigger" data-comment-image-trigger>사진 붙이기</button><input type="file" accept="image/*" data-comment-image-input hidden><div class="comment-actions"><button class="btn primary" type="submit">남기기</button></div></div></div></form>
    <ul class="cmts" data-cmts><li class="muted">불러오는 중…</li></ul></section>`;
}

// 댓글 본문 안의 링크는 단순 문자열로 남기지 않고, 재생 가능한 영상과 외부 링크를
// 구분해 보여준다. 원문 URL은 그대로 보존하고, 미리보기는 클릭할 때만 iframe을 붙인다.
const COMMENT_URL_RE = /https?:\/\/[^\s<>"']+/gi;
function commentUrlInfo(raw) {
  let url = String(raw || "").trim();
  let tail = "";
  while (/[),.!?;:]$/.test(url)) { tail = url.slice(-1) + tail; url = url.slice(0, -1); }
  let u;
  try { u = new URL(url); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  let provider = "기타 링크", embed = "", thumb = "", label = host;
  const yt = host === "youtu.be" ? u.pathname.split("/").filter(Boolean)[0] : (host.endsWith("youtube.com") ? (u.searchParams.get("v") || u.pathname.match(/\/(?:shorts|embed)\/([^/?#]+)/i)?.[1]) : "");
  if (yt) { provider = /\/shorts\//i.test(u.pathname) ? "YouTube Shorts" : "YouTube"; embed = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt)}`; thumb = `https://i.ytimg.com/vi/${encodeURIComponent(yt)}/hqdefault.jpg`; label = "youtube.com"; }
  else {
    const nv = host === "tv.naver.com" ? u.pathname.match(/\/(?:v|embed)\/(\d+)/i)?.[1] : "";
    const kk = host === "tv.kakao.com" ? (u.pathname.match(/\/(?:v|cliplink)\/(\d+)/i)?.[1] || u.pathname.match(/cliplink\/(\d+)/i)?.[1]) : "";
    if (nv) { provider = "네이버TV"; embed = `https://tv.naver.com/embed/${encodeURIComponent(nv)}`; label = "tv.naver.com"; }
    else if (kk) { provider = "카카오TV"; embed = `https://tv.kakao.com/embed/player/cliplink/${encodeURIComponent(kk)}`; label = "tv.kakao.com"; }
    else if (/instagram\.com$/.test(host)) { provider = "인스타그램 링크"; label = "instagram.com"; }
    else if (/facebook\.com$|fb\.watch$/.test(host)) { provider = "페이스북 링크"; label = "facebook.com"; }
    else if (/naver\.com$|naver\.me$/.test(host)) { provider = "네이버 링크"; label = host; }
    else if (/kakao\.com$|daum\.net$/.test(host)) { provider = "카카오 링크"; label = host; }
  }
  return { url, tail, provider, embed, thumb, label };
}
function commentLinkCard(raw) {
  const info = commentUrlInfo(raw);
  if (!info) return esc(raw);
  const title = esc(info.provider), domain = esc(info.label), href = esc(info.url);
  const isYt = info.provider.startsWith("YouTube");
  if (info.embed) {
    const visual = info.thumb ? `<img src="${esc(info.thumb)}" alt="${title} 미리보기" loading="lazy" referrerpolicy="no-referrer">` : `<span class="comment-video-placeholder">${esc(info.provider)}</span>`;
    return `<span class="comment-link-card comment-video-card"><button type="button" class="comment-video-trigger" data-comment-video="${esc(info.embed)}" aria-label="${title} 재생">${visual}<span class="comment-video-play" aria-hidden="true">▶</span></button><span class="comment-link-meta"><span class="comment-video-title">${isYt ? ytBadgeIcon() : platIc(info.provider.includes("네이버") ? "naver" : "kakao")}<b>${title}</b></span>${isYt ? "" : `<small>${domain}</small>`}</span></span>`;
  }
  return `<a class="comment-link-card comment-external-card" href="${href}" target="_blank" rel="noopener noreferrer"><span class="comment-link-icon">↗</span><span><b>${title}</b><small>${domain}</small></span><span class="comment-link-arrow">›</span></a>`;
}
function commentContentHtml(value) {
  const text = String(value || "");
  let out = "", last = 0, match;
  COMMENT_URL_RE.lastIndex = 0;
  while ((match = COMMENT_URL_RE.exec(text))) {
    out += esc(text.slice(last, match.index)).replace(/\n/g, "<br>");
    out += commentLinkCard(match[0]);
    const info = commentUrlInfo(match[0]);
    if (info?.tail) out += esc(info.tail);
    last = COMMENT_URL_RE.lastIndex;
  }
  return out + esc(text.slice(last)).replace(/\n/g, "<br>");
}
const COMMENT_IMAGE_MAX_SOURCE_BYTES = 12 * 1024 * 1024;
const COMMENT_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
const commentImageStates = new WeakMap();
function commentImageState(form) {
  let state = commentImageStates.get(form);
  if (!state) { state = { file: null, objectUrl: "", busy: false }; commentImageStates.set(form, state); }
  return state;
}
function commentImageBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}
async function compressCommentImage(file) {
  if (!file?.type?.startsWith("image/")) throw new Error("image-only");
  if (file.size > COMMENT_IMAGE_MAX_SOURCE_BYTES) throw new Error("too-large");
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("image-read"));
      img.src = sourceUrl;
    });
    const max = 1600;
    const scale = Math.min(1, max / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round((image.naturalWidth || image.width) * scale));
    canvas.height = Math.max(1, Math.round((image.naturalHeight || image.height) * scale));
    canvas.getContext("2d", { alpha: false })?.drawImage(image, 0, 0, canvas.width, canvas.height);
    let blob = await commentImageBlob(canvas, "image/webp", .82);
    if (!blob || !blob.type.startsWith("image/")) blob = await commentImageBlob(canvas, "image/jpeg", .82);
    for (const quality of [.72, .58]) {
      if (!blob || blob.size <= COMMENT_IMAGE_MAX_BYTES) break;
      blob = await commentImageBlob(canvas, blob.type === "image/webp" ? "image/webp" : "image/jpeg", quality);
    }
    if (!blob || blob.size > COMMENT_IMAGE_MAX_BYTES) throw new Error("compressed-too-large");
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    return new File([blob], `comment-${Date.now()}.${ext}`, { type: blob.type || "image/jpeg" });
  } finally { URL.revokeObjectURL(sourceUrl); }
}
function renderCommentImagePreview(form) {
  const preview = $(`[data-comment-image-preview]`, form);
  if (!preview) return;
  const state = commentImageState(form);
  preview.replaceChildren();
  preview.hidden = !state.objectUrl;
  if (!state.objectUrl) return;
  const img = document.createElement("img");
  img.src = state.objectUrl; img.alt = "붙여넣은 사진 미리보기";
  const remove = document.createElement("button");
  remove.type = "button"; remove.className = "comment-image-remove"; remove.dataset.commentImageRemove = ""; remove.setAttribute("aria-label", "첨부 사진 삭제"); remove.textContent = "×";
  preview.append(img, remove);
}
function clearCommentImage(form) {
  const state = commentImageState(form);
  if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
  state.file = null; state.objectUrl = ""; state.busy = false;
  renderCommentImagePreview(form);
  const input = $(`[data-comment-image-input]`, form);
  if (input) input.value = "";
}
async function setCommentImage(form, file) {
  const state = commentImageState(form);
  if (!file) return;
  state.busy = true;
  try {
    const prepared = await compressCommentImage(file);
    if (state.objectUrl) URL.revokeObjectURL(state.objectUrl);
    state.file = prepared; state.objectUrl = URL.createObjectURL(prepared);
    renderCommentImagePreview(form);
  } catch (err) {
    const message = err?.message === "too-large" || err?.message === "compressed-too-large" ? "사진은 2MB 이하로 줄여 주세요" : "이미지를 읽지 못했어요";
    toast(message);
  } finally { state.busy = false; }
}
async function uploadCommentImage(file, campgroundId) {
  if (!file || !SB.url || !SB.key) return "";
  const ext = file.type === "image/webp" ? "webp" : "jpg";
  const uuid = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const path = `${String(campgroundId).replace(/[^0-9]/g, "") || "unknown"}/${uuid}.${ext}`;
  const objectPath = path.split("/").map(encodeURIComponent).join("/");
  const r = await fetch(`${SB.url}/storage/v1/object/comment-media/${objectPath}`, {
    method: "POST",
    headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": file.type, "cache-control": "31536000", "x-upsert": "false" },
    body: file,
  });
  if (!r.ok) throw new Error("image-upload-failed");
  return `${SB.url}/storage/v1/object/public/comment-media/${objectPath}`;
}
function openImageLightbox(url, alt = "댓글 첨부 사진") {
  if (!url) return;
  const existing = $("#image-lightbox-modal");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "image-lightbox-modal";
  overlay.className = "image-lightbox-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", alt);
  overlay.innerHTML = `
    <div class="image-lightbox-dialog">
      <button type="button" class="image-lightbox-close" aria-label="닫기">×</button>
      <img src="${esc(url)}" alt="${esc(alt)}" class="image-lightbox-img" referrerpolicy="no-referrer">
    </div>
  `;
  const close = () => {
    overlay.classList.remove("is-active");
    setTimeout(() => overlay.remove(), 200);
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = "";
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
  };
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.closest(".image-lightbox-close")) {
      e.preventDefault(); close();
    }
  });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => overlay.classList.add("is-active"));
}

function openShortsModal(ytId, embedUrl) {
  if (!ytId && !embedUrl) return;
  const src = embedUrl || `https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&playsinline=1`;
  const existing = $("#shorts-lightbox-modal");
  if (existing) existing.remove();
  const overlay = document.createElement("div");
  overlay.id = "shorts-lightbox-modal";
  overlay.className = "shorts-modal-overlay";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "YouTube Shorts 크게 보기");
  overlay.innerHTML = `
    <div class="shorts-modal-dialog">
      <button type="button" class="shorts-modal-close" aria-label="닫기">×</button>
      <div class="shorts-modal-player">
        <iframe src="${esc(src)}" title="YouTube Shorts" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>
      </div>
    </div>
  `;
  const close = () => {
    overlay.classList.remove("is-active");
    setTimeout(() => overlay.remove(), 200);
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = "";
  };
  const onKey = (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); }
  };
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay || e.target.closest(".shorts-modal-close")) {
      e.preventDefault(); close();
    }
  });
  document.addEventListener("keydown", onKey);
  document.body.appendChild(overlay);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => overlay.classList.add("is-active"));
}

function commentAttachmentHtml(row) {
  const url = String(row?.image_url || "").trim();
  if (!/^https:\/\//i.test(url)) return "";
  const alt = esc(row?.image_alt || "댓글 첨부 사진");
  return `<div class="comment-attached-image" data-lightbox-src="${esc(url)}" role="button" tabindex="0" aria-label="${alt} 크게 보기"><img src="${esc(url)}" alt="${alt}" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div>`;
}
let commentImageEventsBound = false;
function bindCommentImageEvents() {
  if (commentImageEventsBound) return;
  commentImageEventsBound = true;
  const formFor = (target) => target?.closest?.("form[data-cmt], form[data-saved-comment-form], form[data-card-cmt-form]");
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      const form = formFor(e.target);
      if (form && e.target?.name === "content") {
        e.preventDefault();
        form.requestSubmit();
      }
    }
  });
  document.addEventListener("paste", (e) => {
    const form = formFor(e.target);
    if (!form || e.target?.name !== "content") return;
    const item = [...(e.clipboardData?.items || [])].find((x) => x.type?.startsWith("image/"));
    const file = item?.getAsFile?.() || [...(e.clipboardData?.files || [])].find((x) => x.type?.startsWith("image/"));
    if (!file) return;
    e.preventDefault();
    setCommentImage(form, file);
  });
  document.addEventListener("click", (e) => {
    const lightboxTrigger = e.target.closest?.("[data-lightbox-src]");
    if (lightboxTrigger) {
      e.preventDefault();
      openImageLightbox(lightboxTrigger.dataset.lightboxSrc, lightboxTrigger.getAttribute("aria-label"));
      return;
    }
    const shortsExpand = e.target.closest?.("[data-yt-expand]");
    if (shortsExpand) {
      e.preventDefault();
      openShortsModal(shortsExpand.dataset.ytExpand);
      return;
    }
    const trigger = e.target.closest?.("[data-comment-image-trigger]");
    if (trigger) {
      e.preventDefault();
      const form = formFor(trigger), input = $(`[data-comment-image-input]`, form);
      input?.click();
      return;
    }
    const remove = e.target.closest?.("[data-comment-image-remove]");
    if (remove) { e.preventDefault(); clearCommentImage(formFor(remove)); }
  });
  document.addEventListener("change", (e) => {
    if (!e.target.matches?.("[data-comment-image-input]")) return;
    const form = formFor(e.target);
    setCommentImage(form, e.target.files?.[0]);
  });
}
function bindCommentVideo(root) {
  root?.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-comment-video]");
    if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const src = String(b.dataset.commentVideo || "");
    if (!/^https:\/\//i.test(src)) return;
    const frame = document.createElement("iframe");
    frame.src = `${src}${src.includes("?") ? "&" : "?"}autoplay=1&playsinline=1`;
    frame.title = "댓글 영상"; frame.allow = "autoplay; encrypted-media; picture-in-picture"; frame.allowFullscreen = true;
    const card = b.closest(".comment-video-card");
    if (card) { b.replaceWith(frame); card.classList.add("is-playing"); }
  });
}

// 찜 메모 카드 댓글: 계정 없이 이름만 입력해도 남길 수 있도록 한다.
// 서버 댓글 테이블을 재사용하고, 연결이 안 될 때는 해당 브라우저의 임시 보관함으로 안전하게 대체한다.
const SAVED_COMMENT_NAME_KEY = "mc-saved-comment-name";
const SAVED_COMMENT_COLOR_KEY = "mc-saved-comment-color";
// 작성자 이름별 퍼스널컬러 — 이름으로 정해져 어느 화면(카드·찜·상세 댓글)에서나 같은 사람은 같은 색이다.
const SAVED_COMMENT_COLORS = ["#008f68", "#5d5bd6", "#e05252", "#087fa8", "#b47719", "#c2185b", "#6d4c41", "#2e7d32", "#7b1fa2", "#00838f", "#d84315", "#3949ab"];
function savedCommentProfile() {
  const nickname = String(store.get(SAVED_COMMENT_NAME_KEY, "") || "").trim();
  const color = String(store.get(SAVED_COMMENT_COLOR_KEY, "") || "");
  return { nickname, color: SAVED_COMMENT_COLORS.includes(color) ? color : SAVED_COMMENT_COLORS[0] };
}
function savedCommentColor(name) {
  const text = String(name || "").trim();
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return SAVED_COMMENT_COLORS[hash % SAVED_COMMENT_COLORS.length];
}
function savedCommentLocalKey(id) { return `mc-saved-comments-${String(id)}`; }
function savedCommentInitial(name) { return String(name || "?").trim().slice(0, 1).toUpperCase() || "?"; }
function savedCommentRow(x) {
  const color = savedCommentColor(x.nickname);
  return `<li class="saved-comment-row" data-saved-comment-row="${esc(x.id || "")}">
    <span class="saved-comment-avatar" style="--comment-color:${color}" aria-hidden="true">${esc(savedCommentInitial(x.nickname))}</span>
    <div class="saved-comment-copy"><div class="saved-comment-meta"><b>${esc(x.nickname || "캠퍼")}</b><time>${esc(formatKoreanDateTime(x.created_at || x.createdAt || Date.now()))}</time></div><p>${commentContentHtml(x.content || "")}</p>${commentAttachmentHtml(x)}</div>
  </li>`;
}
function savedCommentsHtml(c) {
  if (!c || !c.id || c.du === "park" || String(c.id).startsWith("osm-") || String(c.id).startsWith("hangang-")) return "";
  const p = savedCommentProfile();
  return `<div class="saved-card-comments" data-saved-comments data-saved-comment-id="${esc(c.id)}">
    <div class="saved-comments-head">
      <span class="saved-comments-label">${ic("chat-bubble")}<span>댓글</span><b data-saved-comment-count hidden>0</b></span>
      <button class="saved-comments-compose-toggle" type="button" data-saved-comments-toggle aria-expanded="false"><span>한마디 남기기</span>${ic("chevron-up", "saved-comments-chevron")}</button>
    </div>
    <div class="saved-comments-preview" data-saved-comments-preview hidden>
      <ul class="saved-comments-list" data-saved-comments-list></ul>
      <button class="saved-comments-more" type="button" data-saved-comments-more hidden aria-expanded="false"></button>
      <p class="saved-comments-cap" data-saved-comments-cap hidden>최근 6개 댓글만 보여요.</p>
    </div>
    <div class="saved-comments-panel" data-saved-comments-panel hidden>
      <form class="saved-comment-form" data-saved-comment-form>
        <div class="saved-comment-author"><span class="saved-comment-avatar" data-saved-comment-avatar style="--comment-color:${p.color}" aria-hidden="true">${esc(savedCommentInitial(p.nickname))}</span><input class="lds-field" name="nickname" maxlength="20" value="${esc(p.nickname)}" placeholder="작성자 이름" required aria-label="작성자 이름" autocomplete="nickname"></div>
        <div class="comment-editor lds-field"><textarea name="content" maxlength="500" rows="1" placeholder="현장 팁이나 메모를 남겨보세요" required aria-label="댓글"></textarea><div class="comment-image-preview" data-comment-image-preview hidden></div><div class="comment-image-tools"><button type="button" class="comment-image-trigger" data-comment-image-trigger>사진 붙이기</button><input type="file" accept="image/*" data-comment-image-input hidden><div class="comment-actions saved-comment-actions"><button type="button" class="btn ghost btn-sm" data-saved-comment-cancel>취소</button><button type="submit" class="btn primary btn-sm">저장</button></div></div></div>
      </form>
    </div>
  </div>`;
}
function renderSavedCommentList(root, list) {
  const box = $("[data-saved-comments-list]", root), count = $("[data-saved-comment-count]", root), preview = $("[data-saved-comments-preview]", root);
  const more = $("[data-saved-comments-more]", root), cap = $("[data-saved-comments-cap]", root);
  if (!box) return;
  const rows = Array.isArray(list) ? list : [];
  const expanded = root.dataset.savedCommentsExpanded === "true";
  const visible = rows.slice(0, expanded ? 6 : 3);
  box.innerHTML = visible.map(savedCommentRow).join("");
  if (preview) preview.hidden = !rows.length;
  if (count) { count.textContent = String(rows.length); count.hidden = !rows.length; }
  if (more) {
    const canExpand = rows.length > 3;
    more.hidden = !canExpand;
    more.setAttribute("aria-expanded", String(expanded));
    more.textContent = expanded ? "댓글 접기" : `댓글 ${Math.min(rows.length, 6) - 3}개 더 보기`;
  }
  if (cap) cap.hidden = !(expanded && rows.length > 6);
  root._savedComments = rows;
}
async function fetchSavedComments(root) {
  const id = root?.dataset.savedCommentId;
  if (!id) return;
  let list = [];
  try {
    if (!await ensureSupabaseConfig()) throw new Error("Supabase config unavailable");
    const r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,nickname,content,image_url,image_alt,created_at&campground_id=eq.${encodeURIComponent(id)}&is_deleted=eq.false&order=created_at.desc&limit=30`, { headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` } });
    if (!r.ok) throw new Error("comment request failed");
    list = await r.json();
    store.set(savedCommentLocalKey(id), list);
  } catch {
    list = store.get(savedCommentLocalKey(id), []);
  }
  renderSavedCommentList(root, Array.isArray(list) ? list : []);
}
async function fetchSavedCardComments() {
  const roots = $$('[data-saved-comments]');
  const ids = [...new Set(roots.map((root) => String(root.dataset.savedCommentId || "")).filter(Boolean))];
  if (!roots.length || !ids.length) return;
  const lists = new Map(ids.map((id) => [id, []]));
  try {
    if (!await ensureSupabaseConfig()) throw new Error("Supabase config unavailable");
    // 찜 목록은 카드마다 따로 요청하지 않고 한 번에 가져온다. 카드에는 최신 6개만
    // 쓰므로 넉넉히 600개까지만 받아 모바일에서도 목록을 가볍게 유지한다.
    const limit = Math.min(600, Math.max(60, ids.length * 6));
    const r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,campground_id,nickname,content,image_url,image_alt,created_at&campground_id=in.(${ids.join(",")})&is_deleted=eq.false&order=created_at.desc&limit=${limit}`, { headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` } });
    if (!r.ok) throw new Error("comment request failed");
    for (const row of await r.json()) {
      const id = String(row.campground_id);
      if (lists.has(id)) lists.get(id).push(row);
    }
    for (const [id, rows] of lists) store.set(savedCommentLocalKey(id), rows);
  } catch {
    for (const id of ids) lists.set(id, store.get(savedCommentLocalKey(id), []));
  }
  roots.forEach((root) => renderSavedCommentList(root, lists.get(String(root.dataset.savedCommentId)) || []));
}
function syncSavedCommentProfile(root, nickname) {
  const name = String(nickname || "").trim();
  const color = savedCommentColor(name);
  store.set(SAVED_COMMENT_NAME_KEY, name);
  store.set(SAVED_COMMENT_COLOR_KEY, color);
  $$('[data-saved-comment-form] input[name="nickname"], [data-cmt] input[name="nickname"]').forEach((input) => { if (input !== root) input.value = name; });
  $$('[data-saved-comment-avatar]').forEach((avatar) => { avatar.textContent = savedCommentInitial(name); avatar.style.setProperty("--comment-color", color); });
}
async function loadComments(id) {
  const box = $("[data-cmts]");
  if (!box) return;
  try {
    if (!await ensureSupabaseConfig()) throw new Error("Supabase config unavailable");
    const r = await fetch(`${SB.url}/rest/v1/campground_comment?select=id,nickname,content,image_url,image_alt,created_at&campground_id=eq.${encodeURIComponent(id)}&is_deleted=eq.false&order=created_at.desc&limit=30`, { headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}` } });
    const list = r.ok ? await r.json() : [];
    CMT_CACHE.set(String(id), list);
    updateSingleCardCommentDom(String(id));
    const formatFn = typeof formatKoreanDateTime === "function" ? formatKoreanDateTime : formatKoreanDate;
    const bodyFn = typeof commentContentHtml === "function" ? commentContentHtml : formatCommentContent;
    box.innerHTML = list.length ? list.map((x) => `<li><b style="--comment-color:${savedCommentColor(x.nickname)}">${esc(x.nickname)}</b><i>${esc(formatFn(x.created_at))}</i><div class="cmt-content-body">${bodyFn(x.content)}${commentAttachmentHtml(x)}</div></li>`).join("") : `<li class="muted">첫 한마디를 남겨 주세요.</li>`;
  } catch { box.innerHTML = `<li class="muted">지금은 불러오지 못했어요.</li>`; }
}
// ── 주간 날씨 예보 & 일자별 상세 모달 (모여라 캘린더 동일 구조) ──────
const WEATHER_CACHE = new Map();

function getWeatherDescription(code) {
  const c = Number(code);
  if (c === 0) return "맑음";
  if (c === 1) return "대체로 맑음";
  if (c === 2) return "구름 조금";
  if (c === 3) return "흐림";
  if ([45, 48].includes(c)) return "안개";
  if ([51, 53, 55].includes(c)) return "이슬비";
  if ([56, 57].includes(c)) return "어는 이슬비";
  if (c === 61) return "약한 비";
  if (c === 63) return "비";
  if (c === 65) return "강한 비";
  if ([66, 67].includes(c)) return "어는 비";
  if ([71, 73, 75].includes(c)) return "눈";
  if (c === 77) return "싸락눈";
  if ([80, 81, 82].includes(c)) return "소나기";
  if ([85, 86].includes(c)) return "눈보라/소낙눈";
  if (c === 95) return "뇌우";
  if ([96, 99].includes(c)) return "우박을 동반한 뇌우";
  return "맑음";
}

function weatherIconSvg(sky, pty, size = 26) {
  const isSnow = /눈/.test(pty ?? sky ?? "");
  const isRain = /비|소나기|빗방울/.test(pty ?? sky ?? "");
  const isThunder = /번개|뇌우/.test(pty ?? sky ?? "");
  const isFog = /안개/.test(pty ?? sky ?? "");
  const isCloudy = /흐림/.test(sky ?? "");
  const isPartlyCloudy = /구름/.test(sky ?? "");

  if (isThunder) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-lightning" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><polygon class="w-bolt" points="13 13 10 17 13 17 11 22 16 16 13 16 14 13" fill="currentColor" stroke="none"/></svg>`;
  }
  if (isSnow) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-snow" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><g class="w-snow-flakes"><circle class="w-flake f1" cx="8" cy="18" r="1.3" fill="currentColor"/><circle class="w-flake f2" cx="12" cy="19" r="1.3" fill="currentColor"/><circle class="w-flake f3" cx="16" cy="18" r="1.3" fill="currentColor"/></g></svg>`;
  }
  if (isRain) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-rain" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><g class="w-rain-drops"><line class="w-drop d1" x1="8" y1="16.5" x2="7" y2="19.5"/><line class="w-drop d2" x1="12" y1="16.5" x2="11" y2="19.5"/><line class="w-drop d3" x1="16" y1="16.5" x2="15" y2="19.5"/></g></svg>`;
  }
  if (isFog) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-mist" aria-hidden="true"><line class="w-mist-line m1" x1="4" y1="7" x2="20" y2="7"/><line class="w-mist-line m2" x1="6" y1="11" x2="18" y2="11"/><line class="w-mist-line m3" x1="3" y1="15" x2="21" y2="15"/><line class="w-mist-line m4" x1="7" y1="19" x2="17" y2="19"/></svg>`;
  }
  if (isCloudy) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-cloud" aria-hidden="true"><path class="w-cloud-body" d="M7 18a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/></svg>`;
  }
  if (isPartlyCloudy) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-sun-cloud" aria-hidden="true"><g class="w-sun-peeking"><circle cx="16.5" cy="7.5" r="3"/><line x1="16.5" y1="2.5" x2="16.5" y2="3.8"/><line x1="20.5" y1="5.5" x2="21.7" y2="5"/><line x1="20.5" y1="9.5" x2="21.7" y2="10"/><line x1="13.5" y1="3.5" x2="12.5" y2="2.7"/></g><path class="w-cloud-body" d="M6.5 19a4.5 4.5 0 0 1-.5-8.97A5.5 5.5 0 0 1 16.5 12a4 4 0 0 1 2 7.45H6.5z"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-sun" aria-hidden="true"><circle class="w-sun-core" cx="12" cy="12" r="4.2"/><g class="w-sun-rays"><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="19.07" y2="19.07"/><line x1="4.93" y1="19.07" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="19.07" y2="4.93"/></g></svg>`;
}

function getWeatherIconSvg(code, size = 24) {
  const c = Number(code);
  if (c === 0) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-sun" aria-hidden="true"><circle class="w-sun-core" cx="12" cy="12" r="4.2"/><g class="w-sun-rays"><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="19.07" y2="19.07"/><line x1="4.93" y1="19.07" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="19.07" y2="4.93"/></g></svg>`;
  }
  if ([1, 2].includes(c)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-sun-cloud" aria-hidden="true"><g class="w-sun-peeking"><circle cx="16.5" cy="7.5" r="3"/><line x1="16.5" y1="2.5" x2="16.5" y2="3.8"/><line x1="20.5" y1="5.5" x2="21.7" y2="5"/><line x1="20.5" y1="9.5" x2="21.7" y2="10"/><line x1="13.5" y1="3.5" x2="12.5" y2="2.7"/></g><path class="w-cloud-body" d="M6.5 19a4.5 4.5 0 0 1-.5-8.97A5.5 5.5 0 0 1 16.5 12a4 4 0 0 1 2 7.45H6.5z"/></svg>`;
  }
  if (c === 3) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-cloud" aria-hidden="true"><path class="w-cloud-body" d="M7 18a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/></svg>`;
  }
  if ([45, 48].includes(c)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-mist" aria-hidden="true"><line class="w-mist-line m1" x1="4" y1="7" x2="20" y2="7"/><line class="w-mist-line m2" x1="6" y1="11" x2="18" y2="11"/><line class="w-mist-line m3" x1="3" y1="15" x2="21" y2="15"/><line class="w-mist-line m4" x1="7" y1="19" x2="17" y2="19"/></svg>`;
  }
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(c)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-rain" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><g class="w-rain-drops"><line class="w-drop d1" x1="8" y1="16.5" x2="7" y2="19.5"/><line class="w-drop d2" x1="12" y1="16.5" x2="11" y2="19.5"/><line class="w-drop d3" x1="16" y1="16.5" x2="15" y2="19.5"/></g></svg>`;
  }
  if ([71, 73, 75, 77, 85, 86].includes(c)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-snow" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><g class="w-snow-flakes"><circle class="w-flake f1" cx="8" cy="18" r="1.3" fill="currentColor"/><circle class="w-flake f2" cx="12" cy="19" r="1.3" fill="currentColor"/><circle class="w-flake f3" cx="16" cy="18" r="1.3" fill="currentColor"/></g></svg>`;
  }
  if ([95, 96, 99].includes(c)) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-lightning" aria-hidden="true"><path class="w-cloud-body" d="M7 14a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12z"/><polygon class="w-bolt" points="13 13 10 17 13 17 11 22 16 16 13 16 14 13" fill="currentColor" stroke="none"/></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="w-icon w-sun" aria-hidden="true"><circle class="w-sun-core" cx="12" cy="12" r="4.2"/><g class="w-sun-rays"><line x1="12" y1="2" x2="12" y2="4.5"/><line x1="12" y1="19.5" x2="12" y2="22"/><line x1="2" y1="12" x2="4.5" y2="12"/><line x1="19.5" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="6.7" y2="6.7"/><line x1="17.3" y1="17.3" x2="19.07" y2="19.07"/><line x1="4.93" y1="19.07" x2="6.7" y2="17.3"/><line x1="17.3" y1="6.7" x2="19.07" y2="4.93"/></g></svg>`;
}

// 상세 ‘주간 날씨’ 칸(conditions/card.js)과 같은 기호를 쓴다(팝업·페이지 통일).
function weatherEmoji(code) {
  return getWeatherIconSvg(code, 26);
}
// 페이지 ‘주간 날씨’ 칸(기상청 단기·중기예보)의 날짜별 값. 팝업의 날짜 칸·하루 요약은 이 값을 먼저 쓴다(같은 날 숫자가 다르지 않게).
function pageForecast() {
  const out = {};
  for (const b of $$("[data-fc-date]")) {
    const n = (v) => (v === "" || v == null ? null : Number(v));
    out[b.dataset.fcDate] = { rel: b.dataset.fcRel, sky: b.dataset.fcSky, pty: b.dataset.fcPty, desc: b.dataset.fcDesc, tmin: n(b.dataset.fcTmin), tmax: n(b.dataset.fcTmax), pop: n(b.dataset.fcPop), src: b.dataset.fcSrc };
  }
  return out;
}
function getAirQualityGrade(type, val) {
  if (val == null || Number.isNaN(Number(val))) return { text: "보통", color: "#10B981" };
  const v = Number(val);
  if (type === "pm10") {
    if (v <= 30) return { text: "좋음", color: "#3B82F6" };
    if (v <= 80) return { text: "보통", color: "#10B981" };
    if (v <= 150) return { text: "나쁨", color: "#F59E0B" };
    return { text: "매우나쁨", color: "#EF4444" };
  }
  if (v <= 15) return { text: "좋음", color: "#3B82F6" };
  if (v <= 35) return { text: "보통", color: "#10B981" };
  if (v <= 75) return { text: "나쁨", color: "#F59E0B" };
  return { text: "매우나쁨", color: "#EF4444" };
}

function getUvText(uv) {
  if (uv == null) return "보통";
  const u = Number(uv);
  if (u <= 2) return `낮음 (${u})`;
  if (u <= 5) return `보통 (${u})`;
  if (u <= 7) return `높음 (${u})`;
  if (u <= 10) return `매우높음 (${u})`;
  return `위험 (${u})`;
}

async function fetchCampWeather(lat, lon) {
  const key = `${Number(lat).toFixed(3)}_${Number(lon).toFixed(3)}`;
  if (WEATHER_CACHE.has(key)) {
    const entry = WEATHER_CACHE.get(key);
    if (Date.now() - entry.time < 3600000) return entry.data;
  }
  const fUrl = `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(3)}&longitude=${Number(lon).toFixed(3)}&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max&hourly=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index&timezone=Asia%2FSeoul&past_days=1&forecast_days=10`;
  const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${Number(lat).toFixed(3)}&longitude=${Number(lon).toFixed(3)}&hourly=pm10,pm2_5,european_aqi&timezone=Asia%2FSeoul&past_days=1&forecast_days=7`;

  try {
    const [fRes, aRes] = await Promise.all([
      // 한 번 실패(일시 429·네트워크)하면 1.2초 뒤 한 번 더 받는다(QA 2026-10-20: 공원 상세에서 예보 실패).
      fetch(fUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((j) => j ?? new Promise((ok) => setTimeout(ok, 1200)).then(() => fetch(fUrl)).then((r) => (r.ok ? r.json() : null)).catch(() => null)),
      fetch(aUrl).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    if (!fRes || !fRes.daily) return null;

    const dailyMap = {};
    const daysList = [];
    (fRes.daily.time || []).forEach((t, i) => {
      const dayItem = {
        dateStr: t,
        code: fRes.daily.weather_code?.[i] ?? 0,
        max: Math.round(fRes.daily.temperature_2m_max?.[i] ?? 0),
        min: Math.round(fRes.daily.temperature_2m_min?.[i] ?? 0),
        apparentMax: Math.round(fRes.daily.apparent_temperature_max?.[i] ?? 0),
        apparentMin: Math.round(fRes.daily.apparent_temperature_min?.[i] ?? 0),
        precipSum: Math.round((fRes.daily.precipitation_sum?.[i] ?? 0) * 10) / 10,
        precipProb: Math.round(fRes.daily.precipitation_probability_max?.[i] ?? 0),
        windSpeed: Math.round(((fRes.daily.wind_speed_10m_max?.[i] ?? 0) / 3.6) * 10) / 10,
        uv: Math.round(fRes.daily.uv_index_max?.[i] ?? 0),
      };
      dailyMap[t] = dayItem;
      daysList.push(dayItem);
    });

    const hourlyMap = {};
    if (fRes.hourly && Array.isArray(fRes.hourly.time)) {
      fRes.hourly.time.forEach((iso, idx) => {
        const dStr = iso.slice(0, 10);
        if (!hourlyMap[dStr]) hourlyMap[dStr] = [];
        const rawWind = fRes.hourly.wind_speed_10m?.[idx];
        hourlyMap[dStr].push({
          time: iso.slice(11, 16),
          iso,
          temp: Math.round(fRes.hourly.temperature_2m?.[idx] ?? 0),
          apparent: Math.round(fRes.hourly.apparent_temperature?.[idx] ?? 0),
          humidity: Math.round(fRes.hourly.relative_humidity_2m?.[idx] ?? 0),
          precipProb: Math.round(fRes.hourly.precipitation_probability?.[idx] ?? 0),
          precip: Math.round((fRes.hourly.precipitation?.[idx] ?? 0) * 10) / 10,
          code: fRes.hourly.weather_code?.[idx] ?? 0,
          windSpeed: rawWind != null ? Math.round((rawWind / 3.6) * 10) / 10 : null,
          uv: fRes.hourly.uv_index?.[idx] != null ? Math.round(fRes.hourly.uv_index[idx]) : null,
          pm10: null,
          pm2_5: null,
        });
      });
    }

    const airMap = {};
    if (aRes?.hourly?.time) {
      const pm10ByDay = {}, pm25ByDay = {};
      const hourByIso = {};
      Object.values(hourlyMap).forEach((list) => list.forEach((h) => { hourByIso[h.iso] = h; }));

      aRes.hourly.time.forEach((iso, idx) => {
        const dStr = iso.slice(0, 10);
        if (!pm10ByDay[dStr]) pm10ByDay[dStr] = [];
        if (!pm25ByDay[dStr]) pm25ByDay[dStr] = [];
        const v10 = aRes.hourly.pm10?.[idx];
        const v25 = aRes.hourly.pm2_5?.[idx];
        if (v10 != null && !Number.isNaN(v10)) {
          pm10ByDay[dStr].push(v10);
          if (hourByIso[iso]) hourByIso[iso].pm10 = Math.round(v10);
        }
        if (v25 != null && !Number.isNaN(v25)) {
          pm25ByDay[dStr].push(v25);
          if (hourByIso[iso]) hourByIso[iso].pm2_5 = Math.round(v25);
        }
      });

      Object.keys(pm10ByDay).forEach((dStr) => {
        const v10 = pm10ByDay[dStr], v25 = pm25ByDay[dStr] || [];
        const avg10 = v10.length ? Math.round(v10.reduce((a, b) => a + b, 0) / v10.length) : null;
        const avg25 = v25.length ? Math.round(v25.reduce((a, b) => a + b, 0) / v25.length) : null;
        airMap[dStr] = {
          pm10: avg10,
          pm2_5: avg25,
          grade10: getAirQualityGrade("pm10", avg10),
          grade25: getAirQualityGrade("pm2_5", avg25),
        };
      });
    }

    const compiled = { daily: dailyMap, days: daysList, hourly: hourlyMap, air: airMap };
    WEATHER_CACHE.set(key, { time: Date.now(), data: compiled });
    return compiled;
  } catch (err) {
    console.warn("Weather fetch error", err);
    return null;
  }
}

function parseKstDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const diffTime = date.getTime() - new Date(todayStr).getTime();
  const diffDays = Math.round(diffTime / 86400000);
  const dayName = ["일", "월", "화", "수", "목", "금", "토"][date.getDay()];
  let rel = `${m}.${d}`;
  if (diffDays === -1) rel = "어제";
  else if (diffDays === 0) rel = "오늘";
  else if (diffDays === 1) rel = "내일";
  else if (diffDays === 2) rel = "모레";
  return { rel, dayName, diffDays, fullDate: `${String(y).slice(2)}.${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} (${dayName})`, tabLabel: diffDays === 0 ? `오늘 (${dayName})` : `${String(m).padStart(2, "0")}.${String(d).padStart(2, "0")} (${dayName})` };
}

function weatherSectionHtml(c) {
  if (!c.lat || !c.lng) return "";
  return `<section class="d-sec weather-sec" id="sec-weather">
    <div class="sec-head">
      ${iconTitle("weather", "주간 날씨 예보")}
      
    </div>
    <div class="weather-hero-card" id="weather-hero-card">
      <div class="weather-hero-head">
        <span>${ic("pin")} ${esc(c.name)} 현장 날씨</span>
        <span>Open-Meteo 실시간 연동</span>
      </div>
      <div class="weather-hero-days" id="weather-hero-days">
        <div style="padding: 10px 0; font-size: 0.85rem; opacity: 0.8;">날씨 정보를 실시간으로 불러오는 중…</div>
      </div>
    </div>
  </section>`;
}

async function initCampWeather(c) {
  const container = $("#weather-hero-days");
  if (!container || !c?.lat || !c?.lng) return;
  const data = await fetchCampWeather(c.lat, c.lng);
  if (!data || !data.days?.length) {
    container.innerHTML = `<div style="padding: 10px 0; font-size: 0.85rem; opacity: 0.8;">현재 날씨 정보를 불러올 수 없습니다.</div>`;
    return;
  }
  container.innerHTML = data.days.map((d) => {
    const meta = parseKstDate(d.dateStr);
    const isToday = meta.diffDays === 0;
    const isWeekend = meta.dayName === "토" || meta.dayName === "일";
    return `<button type="button" class="w-day-pill${isToday ? " is-today" : ""}${isWeekend ? " is-weekend" : ""}" data-wdate="${esc(d.dateStr)}" title="${meta.fullDate} 날씨 상세 보기">
      ${isWeekend ? '<span class="w-we-badge">주말</span>' : ""}
      <span class="w-rel">${meta.rel} (${meta.dayName})</span>
      <span class="w-icon-wrap">${getWeatherIconSvg(d.code, 20)}</span>
      <span class="w-temp">${d.max}°</span>
    </button>`;
  }).join("");

  // 날짜 상세는 페이지의 주간 날씨 카드에서 바로 펼친다. 별도 모달은 사용하지 않는다.
}

function renderHourlyTimeline(hourlyList, tab, isToday, nowHour) {
  const colWidth = 52, totalWidth = hourlyList.length * colWidth, chartHeight = 74;
  const config = {
    weather: { key: "temp", unit: "°", label: "기온", color: "#2b59ff" },
    precip: { key: "precip", unit: "mm", label: "강수량", color: "#0ea5e9", bars: true },
    wind: { key: "windSpeed", unit: "m/s", label: "풍속", color: "#8b5cf6" },
    humidity: { key: "humidity", unit: "%", label: "습도", color: "#00a879" },
    air: { key: "pm10", unit: "㎍", label: "미세먼지", color: "#f59e0b" },
    uv: { key: "uv", unit: "", label: "자외선", color: "#f97316" },
  }[tab] ?? { key: "temp", unit: "°", label: "기온", color: "#2b59ff" };
  const num = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;
  const values = hourlyList.map((h) => num(h[config.key]));
  const max = Math.max(1, ...values), min = config.bars ? 0 : Math.min(...values);
  const span = Math.max(config.key === "temp" ? 2 : 1, max - min);
  const points = values.map((value, idx) => ({ x: idx * colWidth + colWidth / 2, y: 13 + ((max - value) / span) * (chartHeight - 31), value }));
  const path = points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const label = (h, value) => {
    if (tab === "weather") return `${value}°`;
    if (tab === "precip") return `${value}mm · ${num(h.precipProb)}%`;
    if (tab === "air") return h.pm10 != null ? `${value}/${h.pm2_5 ?? "–"}` : "–";
    return `${value}${config.unit}`;
  };
  return `<div class="w-chart" style="--w-chart:${config.color}; min-width:${totalWidth}px;">
    <div class="w-chart-head"><span>${config.label}</span>${tab === "precip" ? "<small>막대: 강수량 · 숫자: 확률</small>" : ""}</div>
    <svg width="${totalWidth}" height="${chartHeight}" viewBox="0 0 ${totalWidth} ${chartHeight}" aria-label="시간별 ${config.label} 그래프" role="img">
      <path class="w-chart-grid" d="M0 ${chartHeight - 11}H${totalWidth}" />
      ${config.bars ? points.map((p) => `<rect x="${p.x - 9}" y="${p.y}" width="18" height="${chartHeight - 11 - p.y}" rx="4" class="w-chart-bar"/>`).join("") : `<path d="${path}" class="w-chart-line"/>${points.map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3" class="w-chart-dot"/>`).join("")}`}
      ${points.map((p, i) => `<text x="${p.x}" y="${Math.max(10, p.y - 7)}" text-anchor="middle" class="w-chart-label">${esc(label(hourlyList[i], p.value))}</text>`).join("")}
    </svg>
    <div class="w-hourly-bottom-row">${hourlyList.map((h) => { const hourNum = parseInt(h.time.split(":")[0], 10), isNow = isToday && hourNum === nowHour; return `<div class="w-hourly-col${isNow ? " is-now" : ""}">${tab === "weather" ? `<span class="w-hourly-icon">${weatherEmoji(h.code)}</span>` : `<span class="w-hourly-val">${esc(label(h, num(h[config.key])))}</span>`}<span class="w-hour-label">${hourNum}시</span></div>`; }).join("")}</div>
  </div>`;
}

function openWeatherModal(c, initialDate, data) {
  let selectedDate = initialDate;
  let currentTab = "weather";

  const dlg = document.createElement("dialog");
  dlg.className = "weather-modal";

  const kma = pageForecast();
  const stripDays = Object.keys(kma).length ? Object.keys(kma).sort() : data.days.map((d) => d.dateStr);
  function render() {
    const dayItem = data.daily[selectedDate] || data.days[0];
    const k = kma[selectedDate];
    const dateMeta = parseKstDate(selectedDate);
    const air = data.air[selectedDate];
    const hourlyList = data.hourly[selectedDate] || [];

    const nowHour = new Date().getHours();
    const isToday = dateMeta.diffDays === 0;

    dlg.innerHTML = `
      <div class="w-modal-drag"></div>
      <div class="w-modal-header">
        <div class="w-modal-date-badge">
          ${dateMeta.diffDays === 0 ? `<span class="w-badge-tag">오늘</span>` : dateMeta.diffDays === 1 ? `<span class="w-badge-tag">내일</span>` : ""}
          <span>${dateMeta.fullDate}</span>
        </div>
        <button type="button" class="w-modal-close" aria-label="닫기">${ic("close")}</button>
      </div>
      <div class="fc-strip w-modal-days-strip">
        ${stripDays.map((ds) => {
          const m = parseKstDate(ds), kd = kma[ds], od = data.daily[ds];
          const temp = kd?.tmax ?? od?.max;
          const icon = kd?.sky || kd?.pty ? weatherIconSvg(kd.sky, kd.pty, 24) : (od ? getWeatherIconSvg(od.code, 24) : "");
          return `<button type="button" class="fc-day${ds === selectedDate ? " is-active" : ""}" data-switch-date="${esc(ds)}"><span class="lbl">${esc(kd?.rel ?? m.tabLabel)}</span><span class="ic">${icon}</span><span class="t">${temp != null ? `${temp}°` : "–"}</span></button>`;
        }).join("")}
      </div>
      <div class="w-modal-body">
        <div class="w-highlight-card">
          <div class="w-highlight-top">
            <span class="w-highlight-desc">${esc(k?.desc || getWeatherDescription(dayItem.code))}</span>
            <div class="w-highlight-icon">${k?.sky || k?.pty ? weatherIconSvg(k.sky, k.pty, 56) : getWeatherIconSvg(dayItem.code, 56)}</div>
          </div>
          <div class="w-highlight-main">
            <span class="w-highlight-temp">${k?.tmax ?? dayItem.max}</span>
            <span class="w-highlight-unit">°</span>
          </div>
          <div class="w-highlight-sub">
            ${k ? `최고 ${k.tmax ?? "–"}° / 최저 ${k.tmin ?? "–"}°${k.pop != null ? ` · 강수확률 ${k.pop}%` : ""} · 기상청 ${k.src === "mid" ? "중기" : "단기"}예보` : `체감 ${dayItem.apparentMax}° · 최고 ${dayItem.max}° / 최저 ${dayItem.min}°`}
          </div>
          <div class="w-highlight-loc">
            ${ic("pin")}<span>${esc(c.sigungu || c.sido || "")} · ${esc(c.name)}</span>
          </div>
        </div>

        <div class="w-metrics-grid">
          <div class="w-metric-card">
            <div class="w-metric-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 18a4.6 4.4 0 0 1 0-9h.1a5 4.5 0 0 1 11 2h.9a4 3.5 0 0 1 0 7h-12M8 22l-.5-1.5M12 22l-.5-1.5M16 22l-.5-1.5"/></svg>
              <span>강수량 및 확률</span>
            </div>
            <div class="w-metric-val">
              <span>${dayItem.precipSum} mm</span>
              <span class="w-prob">(확률 ${k?.pop ?? dayItem.precipProb}%)</span>
            </div>
          </div>

          <div class="w-metric-card">
            <div class="w-metric-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V7l8-4v18M19 21v-8l-6-4M9 9h1M9 13h1M9 17h1"/></svg>
              <span>대기질 (미세먼지)</span>
            </div>
            ${air ? `
              <div style="display: flex; flex-direction: column; gap: 3px;">
                <div class="w-air-row">
                  <span style="color: #64748b;">미세 ${air.pm10 ?? "-"}µg</span>
                  <span class="w-badge-grade" style="color:${air.grade10.color}; background:${air.grade10.color}20;">${air.grade10.text}</span>
                </div>
                <div class="w-air-row">
                  <span style="color: #64748b;">초미세 ${air.pm2_5 ?? "-"}µg</span>
                  <span class="w-badge-grade" style="color:${air.grade25.color}; background:${air.grade25.color}20;">${air.grade25.text}</span>
                </div>
              </div>
            ` : `<div class="w-metric-val" style="font-size: 0.9rem; color: #10B981;">보통 / 쾌적</div>`}
          </div>

          <div class="w-metric-card">
            <div class="w-metric-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 8h8.5a2.5 2.5 0 1 0-2.34-3.24M3 12h15.5a2.5 2.5 0 1 1-2.34 3.24M4 16h5.5a2.5 2.5 0 1 1-2.34 3.24"/></svg>
              <span>최대 풍속</span>
            </div>
            <div class="w-metric-val">${dayItem.windSpeed ? `${dayItem.windSpeed} m/s` : "산들바람"}</div>
          </div>

          <div class="w-metric-card">
            <div class="w-metric-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
              <span>자외선 지수</span>
            </div>
            <div class="w-metric-val">${getUvText(dayItem.uv)}</div>
          </div>
        </div>

        ${hourlyList.length ? `
          <div class="w-hourly-sec">
            <div class="w-hourly-title">시간별 예보 <span>Open-Meteo 모델 · 참고용</span></div>
            <div class="w-hourly-tabs">
              ${[
                ["weather", "날씨"],
                ["precip", "강수"],
                ["wind", "바람"],
                ["humidity", "습도"],
                ["air", "대기"],
                ["uv", "자외선"]
              ].map(([k, lbl]) => `<button type="button" class="w-hourly-tab-btn${currentTab === k ? " is-active" : ""}" data-hourly-tab="${k}">${lbl}</button>`).join("")}
            </div>
            <div class="w-hourly-timeline">
              ${renderHourlyTimeline(hourlyList, currentTab, isToday, nowHour)}
            </div>
          </div>
        ` : ""}
      </div>
      <div class="w-modal-footer">
        <a class="w-btn-windy" href="https://www.windy.com/?${Number(c.lat).toFixed(4)},${Number(c.lng).toFixed(4)},9" target="_blank" rel="noopener">
          ${ic("map")}Windy 레이더
        </a>
        <button type="button" class="btn primary w-btn-close">닫기</button>
      </div>
    `;

    // 고른 날짜 칸이 보이게 가로 위치를 맞춘다(모바일에서 10/24가 화면 밖에 있던 문제).
    centerDay();
    // Event listeners
    $(".w-modal-close", dlg).onclick = () => dlg.close();
    $(".w-btn-close", dlg).onclick = () => dlg.close();
    $$("[data-switch-date]", dlg).forEach((btn) => {
      btn.onclick = () => {
        selectedDate = btn.dataset.switchDate;
        render();
      };
    });
    $$("[data-hourly-tab]", dlg).forEach((btn) => {
      btn.onclick = () => {
        currentTab = btn.dataset.hourlyTab;
        render();
      };
    });

    // Drag-to-scroll timeline
    const timeline = $(".w-hourly-timeline", dlg);
    if (timeline) {
      let isDown = false, startX = 0, scrollLeft = 0;
      timeline.addEventListener("pointerdown", (e) => {
        isDown = true;
        startX = e.pageX - timeline.offsetLeft;
        scrollLeft = timeline.scrollLeft;
        try { timeline.setPointerCapture?.(e.pointerId); } catch (_) {}
      });
      timeline.addEventListener("pointerleave", () => { isDown = false; });
      timeline.addEventListener("pointerup", (e) => {
        isDown = false;
        try { timeline.releasePointerCapture?.(e.pointerId); } catch (_) {}
      });
      timeline.addEventListener("pointermove", (e) => {
        if (!isDown) return;
        e.preventDefault();
        const x = e.pageX - timeline.offsetLeft;
        const walk = (x - startX) * 1.5;
        timeline.scrollLeft = scrollLeft - walk;
      });

      if (isToday) {
        requestAnimationFrame(() => {
          const nowCol = $(".w-hourly-col.is-now", dlg);
          if (nowCol) timeline.scrollLeft = Math.max(0, nowCol.offsetLeft - timeline.clientWidth / 2 + nowCol.clientWidth / 2);
        });
      }
    }

    const dayStrip = $(".w-modal-days-strip", dlg);
    if (dayStrip) {
      const activeBtn = $(".w-modal-day-btn.is-active", dlg);
      if (activeBtn) {
        requestAnimationFrame(() => {
          dayStrip.scrollLeft = Math.max(0, activeBtn.offsetLeft - dayStrip.clientWidth / 2 + activeBtn.clientWidth / 2);
        });
      }
    }
  }

  function centerDay() {
    const strip = $(".w-modal-days-strip", dlg), act = $(".fc-day.is-active", dlg);
    if (strip && act) strip.scrollLeft = act.offsetLeft - strip.offsetLeft - (strip.clientWidth - act.offsetWidth) / 2;
  }
  render();
  document.body.append(dlg);
  dlg.showModal();
  centerDay();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}

// 예약 버튼(공통): [예약하기 → 1순위 예약처][▾ → 모든 예약처·전화]. 상세 하단·카드·예약 칸·비교 표가 같은 버튼을 쓴다(영우 님 2026-10-21).
function reserveMenuItems(options) {
  return options.map((opt) => {
    if (opt.kind === "phone") {
      return `<button type="button" class="dock-menu-item is-tel" data-tel="${esc(opt.tel)}" data-tel-fmt="${esc(opt.telFmt)}">
        <span class="dock-menu-icon">${ic("phone")}</span>
        <span class="dock-menu-text"><b>${esc(opt.title)}</b></span>
        <span class="dock-menu-badge" data-tel-action>전화 걸기</span>
      </button>`;
    }
    const icon = /naver|네이버/i.test(`${opt.platform} ${opt.name}`) ? ic("naver") : opt.platform === "gocamping" ? ic("tent") : ic("booking");
    return `<a href="${esc(opt.url)}" target="_blank" rel="noopener" class="dock-menu-item">
      <span class="dock-menu-icon">${icon}</span>
      <span class="dock-menu-text"><b>${esc(opt.title)}</b></span>
      <svg class="ic dock-menu-ext"><use href="#i-external"/></svg>
    </a>`;
  }).join("");
}
// lazy: 목록 카드는 가벼운 카탈로그(고캠핑·홈페이지 주소 없음)로도 같은 화면이어야 하므로, 목록은 열 때 원본을 받아 채운다.
function reserveSplit(c, { inline = false, lazy = false } = {}) {
  // 운영 달이 겨울 제외로 확정된 업장은 겨울철(11~3월) 예약 버튼을
  // 오인 클릭시키지 않고 휴업 상태로 명확히 표시한다. 운영 중인 곳(win=1)은
  // 정상 예약 흐름을 유지한다.
  const month = new Date().getMonth();
  if (c?.win === 0 && [10, 11, 0, 1, 2].includes(month)) {
    return `<div class="dock-reserve-group rsv-closed${inline ? " rsv-inline" : ""}"><button type="button" class="btn dock-reserve-main" disabled aria-disabled="true"><span class="dock-reserve-label">동계기간 휴업</span></button></div>`;
  }
  const options = lazy ? [] : getAllBookingChannels(c);
  const lb = lazy ? bookingChannels(c)[0] : null;
  const main = lazy ? (lb ? { url: lb.url, kind: "online" } : null) : options[0] ?? (c.gc_url ? { url: c.gc_url, title: "고캠핑에서 예약하기", name: "고캠핑", kind: "online" } : null);
  const mainLabel = "예약하기"; // 영우 님 2026-10-21: 플랫폼 이름 대신 ‘예약하기’, 누르면 1순위 예약처
  const menuItems = reserveMenuItems(options);

  return `    <div class="dock-reserve-group${inline ? " rsv-inline" : ""}"${lazy ? ` data-rsv-lazy="${esc(c.id)}"` : ""}>
      ${main ? (main.kind === "phone" ? `
        <button type="button" class="btn primary dock-reserve-main is-tel" data-tel="${esc(main.tel)}" data-tel-fmt="${esc(main.telFmt)}">
          <span class="dock-reserve-label">${esc(mainLabel)}</span>
        </button>
      ` : `
        <a class="btn primary dock-reserve-main" href="${esc(main.url)}" target="_blank" rel="noopener">
          <span class="dock-reserve-label">${esc(mainLabel)}</span>
        </a>
      `) : `<button type="button" class="btn primary dock-reserve-main" disabled><span class="dock-reserve-label">예약 정보 없음</span></button>`}
      <button type="button" class="btn primary dock-reserve-toggle" aria-expanded="false" aria-label="다른 예약 방법 목록 열기">
        <svg class="ic dock-toggle-arrow"><use href="#i-chevron-up"/></svg>
      </button>
      <div class="dock-reserve-menu" hidden>
        <div class="dock-menu-header">
          <span class="dock-menu-title">예약 방법 선택</span>
          <button type="button" class="dock-menu-close" aria-label="닫기">${ic("close")}</button>
        </div>
        <div class="dock-menu-list">
          ${lazy ? "" : menuItems || `<div class="dock-menu-empty">등록된 예약 정보가 없습니다.</div>`}
        </div>
      </div>
    </div>`;
}
const closeReserveMenus = (except) => {
  for (const g of document.querySelectorAll(".dock-reserve-group.is-open")) {
    if (g === except) continue;
    g.classList.remove("is-open");
    const m = g._menu ?? g.querySelector(".dock-reserve-menu"); if (m) { m.hidden = true; if (m.parentNode !== g) g.appendChild(m); }
    g.querySelector(".dock-reserve-toggle")?.setAttribute("aria-expanded", "false");
  }
};
const IS_TOUCH = /iPhone|iPad|iPod|Android|webOS/i.test(navigator.userAgent) || (window.matchMedia && matchMedia("(pointer: coarse)").matches);
addEventListener("scroll", () => { if (document.querySelector(".rsv-inline.is-open")) closeReserveMenus(); }, { passive: true, capture: true });
document.addEventListener("click", async (e) => {
  const t = e.target.closest?.(".dock-reserve-toggle");
  if (t) {
    e.preventDefault(); e.stopPropagation();
    const g = t.closest(".dock-reserve-group"), m = g._menu ?? (g._menu = g.querySelector(".dock-reserve-menu"));
    closeReserveMenus(g);
    const open = m.hidden; m.hidden = !open; g.classList.toggle("is-open", open); t.setAttribute("aria-expanded", String(open));
    if (open && g.dataset.rsvLazy) {
      const id = g.dataset.rsvLazy; delete g.dataset.rsvLazy;
      try { await ensureFull([id]); } catch {}
      const list = m.querySelector(".dock-menu-list"), cc = S.byId.get(id);
      if (list && cc) list.innerHTML = reserveMenuItems(getAllBookingChannels(cc)) || `<div class="dock-menu-empty">등록된 예약 정보가 없습니다.</div>`;
    }
    if (open && g.classList.contains("rsv-inline")) {
      // 카드·표는 넘침을 자르므로 목록을 화면 좌표로 띄운다. 아래 자리가 모자라면 위로 연다.
      // 카드는 transform 이 있어 fixed 기준이 카드가 되므로, 열린 동안만 body 로 옮긴다(닫으면 제자리).
      document.body.appendChild(m); m.classList.add("rsv-float");
      const r = g.getBoundingClientRect(), W = Math.min(360, innerWidth - 24);
      const left = Math.max(12, Math.min(r.right - W, innerWidth - 12 - W));
      Object.assign(m.style, { left: `${left}px`, width: `${W}px`, right: "auto", top: "", bottom: "auto" });
      const h = m.offsetHeight;
      if (r.bottom + 8 + h > innerHeight - 72 && r.top - 8 - h > 8) m.style.top = `${r.top - 8 - h}px`; else m.style.top = `${r.bottom + 8}px`;
    }
    if (open) for (const el of m.querySelectorAll("[data-tel-action]")) el.textContent = IS_TOUCH ? "전화 걸기" : "번호 복사";
    return;
  }
  if (e.target.closest?.(".dock-menu-close")) { e.preventDefault(); closeReserveMenus(); return; }
  const tel = e.target.closest?.(".dock-reserve-group .is-tel, .rsv-float .is-tel");
  if (tel) {
    e.preventDefault(); e.stopPropagation();
    const n = tel.dataset.tel, f = tel.dataset.telFmt || n;
    if (n) { if (IS_TOUCH) location.href = `tel:${n}`; else { try { await navigator.clipboard.writeText(f); toast(`전화번호가 복사되었습니다: ${f}`); } catch { prompt("전화번호를 복사하세요:", f); } } }
    closeReserveMenus(); return;
  }
  if (e.target.closest?.(".dock-reserve-menu a") || !e.target.closest?.(".dock-reserve-group, .dock-reserve-menu")) closeReserveMenus();
});
function reserveDock(c) {
  const on = isSaved(c.id);
  return `<div class="d-dock-in">
    <button class="dock-act-btn dock-heart${on ? " on" : ""}" type="button" data-save="${esc(c.id)}" aria-pressed="${on}" aria-label="${on ? "찜 해제" : "찜하기"}">
      ${ic(on ? "heart" : "heart-o")}
      <span>찜</span>
    </button>
    ${reserveSplit(c)}
    <button class="dock-act-btn dock-share" type="button" data-dock-share aria-label="공유">
      <svg class="ic"><use href="#i-share"/></svg>
      <span>공유</span>
    </button>
  </div>`;
}
// 상세 보조 모듈(/conditions·/context·/operator)은 사이트 루트(/camp/)에 있다.
// 긴 글: 4줄까지 보이고 넘치면 ‘더보기’(누르면 전부). 문장 중간 말줄임(…) 대신.
const LONG_SEL = ".use-val, .tile-v, .operator-grid p, .feat, .d-line, .tips li, .hr-list li, .bo-lines";
function fitLongText(root) {
  for (const el of root.querySelectorAll(LONG_SEL)) {
    if (el.dataset.fit || (el.textContent ?? "").length < 90) continue;
    el.dataset.fit = "1"; el.classList.add("lt-clamp");
    if (el.scrollHeight <= el.clientHeight + 2) { el.classList.remove("lt-clamp"); continue; }
    const b = document.createElement("button"); b.type = "button"; b.className = "lt-more"; b.textContent = "더보기";
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); const open = el.classList.toggle("lt-open"); b.textContent = open ? "접기" : "더보기"; });
    el.after(b);
  }
}
// 다른 캠핑장 영상으로 판정된 항목: 데이터는 지우지 않고 화면에서만 숨긴다(t39 #36, 영우 님 2026-10-22). 원본: pipeline/registry/shorts-exclude.json
const HIDDEN_VIDEOS = { "100278": ["MwVOrtKjy9M"] }; // 태안 더빌리지 ← ‘진천 더빌리지’ 숏츠
// t39 #43 예약 오픈 → 캘린더(.ics). context/open-ics.js는 누를 때만 불러온다.
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-open-ics]");
  if (!b) return;
  const id = b.dataset.openIcs, c = S.byId.get(id), o = c && (openingOf(c) ?? S.openings.get(id));
  if (!o) return;
  try {
    const m = await import(`${APP_BASE}context/open-ics.js`);
    const t = m.openingIcs(o, nameOf(c).name, `${location.origin}${APP_BASE}place/${encodeURIComponent(id)}`);
    if (t) m.downloadIcs(t, `예약오픈-${nameOf(c).name}.ics`);
  } catch {}
});
// 상세의 보조 섹션(영상·주변·행사·후기 원문·업체 소개 등)은 길면 접어 둔다(소유자 2026-10-31: 상세 19개 섹션·화면 13장 분량).
// 결정에 필요한 사이트·요금·예약·이용 정보·편의·규칙은 그대로 펼친다. 버튼 한 번으로 전체가 보인다.
const FOLD_SECS = [".media-hub", ".nearby-hub", ".ev-sec", ".review-summary", ".operator-sec", ".intro-sec", ".layout-sec"];
const FOLD_H = 420;
function foldLongSections(root) {
  for (const sec of root.querySelectorAll(FOLD_SECS.join(","))) {
    if (sec.hidden || sec.dataset.fold || sec.scrollHeight <= FOLD_H + 120) continue;
    sec.dataset.fold = "1"; sec.classList.add("is-folded");
    const wrap = document.createElement("div"); wrap.className = "fold-more-wrap";
    wrap.innerHTML = `<button type="button" class="fold-more">${ic("down")}펼쳐 보기</button>`;
    wrap.firstChild.addEventListener("click", () => { sec.classList.remove("is-folded"); wrap.remove(); });
    sec.after(wrap);
  }
}
function bindDetail() {
  setTimeout(() => { const v = $("#view"); if (v) foldLongSections(v); }, 1200);
  hostTips($("#view"));
  requestAnimationFrame(() => fitLongText($("#view")));
  if ("MutationObserver" in window) { const mo = new MutationObserver(() => { if ($(".ib[data-tip]", $("#view"))) hostTips($("#view")); }); mo.observe($("#view"), { childList: true, subtree: true }); cleanup.push(() => mo.disconnect()); }
  initCarousels($("#view"));
  const back = $("[data-back]");
  back?.addEventListener("click", (e) => { if (history.length > 1 && S.cameFromApp) { e.preventDefault(); history.back(); } });
  const detailCamp = S.byId.get($(".detail").dataset.id);
  // [선택] 상세 진입을 계정 '최근 본'에 남긴다 — 마이페이지 최근 본 탭이 채워진다. 로그인 안 했으면 아무 일도 안 한다.
  if (detailCamp) ensureLetsSdk().then((A) => A?.recordView?.({ item: String(detailCamp.id), title: detailCamp.name, target_url: `${location.origin}${APP_BASE}#/place/${id}`, image_url: detailCamp.img || "" })).catch(() => {});
  $$(".gal-cell").forEach((b) => b.addEventListener("click", () => openLightbox(detailCamp, Number(b.dataset.gal))));
  // 모바일: 밀기는 사진 전환, 탭은 같은 순서에서 전체 화면 보기다.
  $$(".car-track").forEach((track) => {
    let startX = 0;
    track.addEventListener("pointerdown", (e) => { startX = e.clientX; }, { passive: true });
    track.addEventListener("click", (e) => {
      if (Math.abs(e.clientX - startX) > 8 || !detailCamp) return;
      openLightbox(detailCamp, Math.round(track.scrollLeft / Math.max(1, track.clientWidth)));
    });
  });
  // 영상: 누를 때만 YouTube(쿠키 없는 주소) 플레이어를 붙인다.
  $$("[data-yt]").forEach((b) => b.addEventListener("click", () => {
    const wrap = b.closest(".vid-wrap");
    b.outerHTML = `<div class="vid playing"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1" title="영상" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
    // 넓어진 쇼츠 칸이 줄 안에서 다 보이게(옆 칸은 밀려난다)
    if (wrap?.classList.contains("is-short")) setTimeout(() => wrap.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" }), 220);
  }));
  $$("[data-inline-video]").forEach((b) => b.addEventListener("click", () => {
    const wrap = b.closest(".vid-wrap");
    const src = b.dataset.inlineVideo;
    if (!src) return;
    b.outerHTML = `<div class="vid playing"><iframe src="${esc(src)}?autoplay=1" title="영상" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe></div>`;
    if (wrap?.classList.contains("is-short")) setTimeout(() => wrap.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" }), 220);
  }));
  const id = $(".detail")?.dataset.id;
  const currentCamp = S.byId.get(id);
  // 벤치마크(t39 #39): 후기 글에서 ‘명당’·‘사이트 추천’으로 나온 사이트 번호(context/site-picks.js). 없으면 칸을 숨긴 채 둔다.
  const spEl = $("[data-site-picks]");
  if (spEl && id) Promise.all([import(new URL(`${MOD_ROOT}context/site-picks.js`, import.meta.url).href), detailOf(id)]).then(([m, d]) => {
    const picks = m.sitePicks(d);
    if (!picks.length || !spEl.isConnected) return;
    spEl.innerHTML = `<div class="sec-head">${iconTitle("sitetype", "후기 추천 사이트")}</div><p class="layout-note">후기 글에 ‘명당’·‘사이트 추천’으로 나온 번호예요. 눌러서 원문을 확인하세요.</p>
      <div class="sp-list">${picks.map((x) => `<a class="sp-item" href="${esc(x.src[0].url)}" target="_blank" rel="noopener" title="${esc(x.src[0].title)}"><b>${esc(/^\d+$/.test(x.site) ? `${x.site}번` : x.site)}</b><span>${esc(x.tags.join(" · ") || "추천")}</span><i>후기 ${x.posts}곳 ${ic("external", "line")}</i></a>`).join("")}</div>`;
    spEl.hidden = false;
  }).catch(() => {});
  // 이번 주말 컨디션(날씨·일출일몰·달·미세먼지·산불·물때): /conditions/card.js가 있을 때만 붙인다. 실패하면 칸을 숨긴 채 둔다.
  const condEl = $("[data-cond]"), condCamp = S.byId.get(id);
  // 모듈 카드의 제목에도 다른 섹션과 같은 선 아이콘을 붙인다.
  const titleIcon = (el, icon) => { const t = el?.querySelector(".sec-title"); if (t && !t.querySelector("svg")) t.insertAdjacentHTML("afterbegin", ic(icon, "line")); };
  if (condEl && condCamp) import(new URL(`${MOD_ROOT}conditions/card.js`, import.meta.url).href).then((m) => m.mount(condEl, condCamp)).then(() => titleIcon(condEl, "moon")).catch(() => {});
  // 여행 참고 정보(고도·응급실·전기차 충전·주변 축제 등): /context/card.js가 있을 때만. 실패하면 칸을 숨긴 채 둔다.
  const exEl = $("[data-extras]");
  if (condCamp) import(new URL(`${MOD_ROOT}context/card.js`, import.meta.url).href).then((m) => {
    if (exEl) m.mount(exEl, condCamp).then(() => titleIcon(exEl, "route")).catch(() => {});
    m.evFor(id).then(mountNearbyEv).catch(() => {});
  }).catch(() => {});
  // 콘텐츠 카드 격자(후기·사진·영상): 태블릿부터 여러 단 + 더보기. 업장 기본 정보 칸에는 붙이지 않는다.
  import(new URL(`${MOD_ROOT}context/cgrid.js`, import.meta.url).href).then((m) => m.setupAll($(".detail") ?? document)).catch(() => {});
  // 주변 축제·행사 포스터 카드(CultureFlow + 관광공사 축제): /context/events.js가 있을 때만. 실패하면 칸을 숨긴 채 둔다.
  const evSec = $("[data-events]");
  if (evSec && condCamp) import(new URL(`${MOD_ROOT}context/events.js`, import.meta.url).href).then((m) => m.mount(evSec, condCamp)).catch(() => {});
  // t70: 주변 CCTV(반경 5km 렛츠뷰) — /context/cctv-near.js가 있을 때만. 5km 안에 없으면 칸을 숨긴 채 둔다.
  const cctvEl = $("[data-cctv-near]");
  if (cctvEl && condCamp) import(new URL(`${MOD_ROOT}context/cctv-near.js`, import.meta.url).href).then((m) => m.mount(cctvEl, condCamp)).catch(() => {});
  // 운영자 정보 바로잡기(로그인 없이, Supabase operator_submission에 넣기만): /operator/form.js
  const opEl = $("[data-opform-sec]");
  if (opEl && condCamp && SB.url && SB.key) import(new URL(`${MOD_ROOT}operator/form.js`, import.meta.url).href).then((m) => m.mount(opEl, condCamp, SB)).catch(() => {});
  // ── 시설배치도 라이트박스 열기 (단일/후보 다중) ──
  $$("[data-layout-open]").forEach((b) => b.addEventListener("click", async () => {
    const d = await detailOf(id);
    const allImages = (d?.layout?.images ?? [])
      .filter((x) => x && (x.img || x.thumb))
      .filter((x, i, arr) => arr.findIndex((y) => (y.img || y.thumb) === (x.img || x.thumb)) === i);
    const officialList = allImages.filter(isOfficialLayout);
    const ordered = officialList.length > 0
      ? [officialList[0], ...allImages.filter((x) => x !== officialList[0]).slice(0, 4)]
      : allImages.slice(0, 6);
    const idx = Math.max(0, Math.min(Number(b.dataset.layoutOpen) || 0, ordered.length - 1));
    const urls = ordered.map((x) => x.img || x.thumb);
    const caps = ordered.map((x, i) => {
      if (officialList.length > 0 && i === 0) return "시설 배치도: 고캠핑 등록 원본";
      return `시설 배치도 추정 후보 ${i + 1} (${sourceName(x.src, hostOf(x.url) || "후기 사진")})`;
    });
    if (urls.length) openLightboxUrls(urls, idx, caps);
  }));
  $$("img[data-fb]", $("#view")).forEach((im) => {
    const swap = () => { if (im.dataset.fb && im.src !== im.dataset.fb) { im.src = im.dataset.fb; delete im.dataset.fb; } };
    im.addEventListener("error", swap);
    if (im.complete && !im.naturalWidth) swap();
  });
  const jumpBar = $(".d-jump-bar");
  if (jumpBar) {
    const updateStuck = () => {
      const r = jumpBar.getBoundingClientRect();
      jumpBar.classList.toggle("is-stuck", r.top <= 1);
    };
    window.addEventListener("scroll", updateStuck, { passive: true });
    updateStuck();
    cleanup.push(() => window.removeEventListener("scroll", updateStuck));
  }
  // 상세 바로가기: 보이는 칸만 링크를 켜고(축제 칸처럼 늦게 열리는 칸은 열릴 때 켠다), 지금 읽는 칸을 표시한다.
  const jumps = $$("[data-jump]");
  const syncJumps = () => jumps.forEach((a) => { const t = document.getElementById(a.dataset.jump); a.hidden = !t || t.hidden; });
  syncJumps();
  const late = jumps.map((a) => document.getElementById(a.dataset.jump)).filter(Boolean);
  if (late.length) {
    const mo = new MutationObserver(syncJumps);
    late.forEach((t) => mo.observe(t, { attributes: true, attributeFilter: ["hidden"] }));
    cleanup.push(() => mo.disconnect());
    // 지금 읽는 칸 표시(소유자 2026-10-21, ux-proposals #8): 막대 바로 아래를 지난 마지막 칸을 켠다. 맨 끝이면 마지막 칸.
    // IntersectionObserver는 빠른 스크롤·긴 칸에서 표시가 멈춰 있어(라이브 점검: 2,500px 내려도 ‘요금’) 스크롤 위치로 계산한다.
    let raf = 0;
    const spy = () => {
      raf = 0;
      const vis = jumps.filter((a) => !a.hidden);
      if (!vis.length) return;
      const line = Math.max(jumpBar?.getBoundingClientRect().bottom ?? 0, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 16;
      let cur = vis[0];
      for (const a of vis) { const t = document.getElementById(a.dataset.jump); if (t && t.getBoundingClientRect().top <= line) cur = a; }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = vis[vis.length - 1];
      if (!cur.hasAttribute("aria-current")) {
        jumps.forEach((a) => a.toggleAttribute("aria-current", a === cur));
        const bar = cur.parentElement; if (bar) bar.scrollTo({ left: cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2, behavior: "auto" });
      }
    };
    const onSpy = () => { if (!raf) raf = requestAnimationFrame(spy); };
    window.addEventListener("scroll", onSpy, { passive: true });
    cleanup.push(() => { window.removeEventListener("scroll", onSpy); if (raf) cancelAnimationFrame(raf); });
    spy();
  }
  $(".d-jump-bar, .d-jump")?.addEventListener("click", (e) => {
    const a = e.target.closest("[data-jump]");
    if (!a) return;
    e.preventDefault();
    const t = document.getElementById(a.dataset.jump);
    t?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    t?.setAttribute("tabindex", "-1"); t?.focus({ preventScroll: true });
    jumps.forEach((x) => x.toggleAttribute("aria-current", x === a));
  });
  // 관련 영상 · SNS 탭: 이 자리 목록 전환(바깥 플랫폼 칩은 링크라 그대로 새 탭)
  $(".media-hub")?.addEventListener("click", (e) => {
    const t = e.target.closest("[data-mh-tab]");
    if (!t) return;
    // 탭은 눌러서만 전환한다. 같은 섹션의 영상 레일 스와이프가 탭 전환으로
    // 번지지 않도록 이벤트 경계를 명확히 둔다.
    e.preventDefault();
    e.stopPropagation();
    $$(".media-hub [data-mh-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === t)));
    $$(".media-hub [role='tabpanel']").forEach((p) => {
      const isTarget = p.id === t.getAttribute("aria-controls");
      p.hidden = !isTarget;
      if (isTarget) {
        const grid = p.querySelector("[data-cgrid]");
        if (grid) import(new URL(`${MOD_ROOT}context/cgrid.js`, import.meta.url).href).then((m) => m.apply(grid)).catch(() => {});
      }
    });
  });
  $(".media-hub .mh-tabs-bar")?.addEventListener("pointerdown", (e) => e.stopPropagation(), { passive: true });
  // 후기 채널 탭: 카드 격자(cgrid)에 채널 필터를 건다. 모은 글이 없으면 그 채널 검색을 새 창으로 연다.
  $("#sec-reviews")?.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rv-pk]");
    if (!t) return;
    const sec = t.closest("#sec-reviews"), grid = sec.querySelector(".review-links"), pk = t.dataset.rvPk, empty = sec.querySelector("[data-rv-empty]");
    const n = pk === "all" ? (grid?.children.length ?? 0) : (grid ? [...grid.children].filter((x) => x.dataset.pk === pk).length : 0);
    if (!n && pk !== "all") { window.open(t.dataset.rvHref, "_blank", "noopener"); return; }
    sec.querySelectorAll("[data-rv-pk]").forEach((b) => b.setAttribute("aria-pressed", String(b === t)));
    if (empty && grid) empty.hidden = true;
    if (grid) import(new URL(`${MOD_ROOT}context/cgrid.js`, import.meta.url).href).then((m) => m.setFilter(grid, pk === "all" ? null : (x) => x.dataset.pk === pk)).catch(() => {});
  });
  $(".nearby-hub")?.addEventListener("click", (e) => {
    const t = e.target.closest("[data-nb-tab]");
    if (!t) return;
    $$("[data-nb-tab]").forEach((b) => b.setAttribute("aria-selected", String(b === t)));
    $$(".nearby-hub [role='tabpanel']").forEach((p) => { p.hidden = p.id !== t.getAttribute("aria-controls"); });
  });
  $(".nearby-hub [role='tablist']")?.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const tabs = $$("[data-nb-tab]:not([hidden])"), i = tabs.indexOf(document.activeElement);
    const n = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    n?.focus(); n?.click();
  });
  $$("[data-media-lb]").forEach((b) => b.addEventListener("click", async () => {
    const d = await detailOf(id), kind = b.dataset.mediaLb;
    const list = kind === "layout" ? layoutImages(d) : snsImages(d);
    const label = kind === "layout" ? "시설 배치도" : "캠퍼 사진";
    openLightboxUrls(list.map((x) => ({ src: mediaFull(x), fb: mediaSmall(x), link: x.url, cap: `${label} · ${sourceName(x.src, hostOf(x.url) || "원문")}` })), Number(b.dataset.index) || 0, label);
  }));
  $$('[data-external-media="sns"]').forEach((b) => b.addEventListener("click", async () => {
    const d = await detailOf(id);
    const rows = (d?.sns_images ?? []).filter((x) => snsOk(x) && x?.url && canPreviewExternalMedia(x) && externalImage(x));
    const idx = Math.min(Number(b.dataset.index) || 0, Math.max(0, rows.length - 1));
    if (rows.length) openLightboxUrls(rows.map(externalImage), idx, "캠퍼 사진 · 원문 제공 이미지");
  }));

  // ── 업체 지도 및 드래그 높이 조절 핸들 ──
  const mapEl = $("#detail-map");
  if (mapEl && currentCamp?.lat && currentCamp?.lng) {
    try {
      const pinHtml = `<div class="detail-map-pin"><span class="pin-icon">${ic("pin")}</span><span class="pin-name">${esc(nameOf(currentCamp).name)}</span></div>`;
      // 카카오 지도만 사용한다(국내 지도). detailMap은 높이 조절 핸들이 부르는 invalidateSize()만 맞춘다.
      let detailMap = { invalidateSize() {} }, alive = true;
      cleanup.push(() => { alive = false; });
      const mapError = () => {
        if (!alive) return;
        mapEl.innerHTML = `<div class="empty">${ic("map")}<b>지도를 불러오지 못했어요</b><span>네트워크를 확인한 뒤 다시 시도해 주세요</span></div>`;
        mapEl.dataset.engine = "error";
      };
      loadKakao().then((kakao) => {
        if (!alive) return;
        const pos = new kakao.maps.LatLng(currentCamp.lat, currentCamp.lng);
        const km = new kakao.maps.Map(mapEl, { center: pos, level: 4 });
        mapEl.dataset.engine = "kakao";
        km.setZoomable(false); // 페이지 스크롤 중 휠로 확대되지 않게. 확대는 버튼으로.
        km.addControl(new kakao.maps.ZoomControl(), kakao.maps.ControlPosition.TOPRIGHT);
        kOverlay(kakao, km, currentCamp.lat, currentCamp.lng, pinHtml);
        detailMap = { invalidateSize() { km.relayout(); km.setCenter(pos); } };
        setTimeout(() => detailMap.invalidateSize(), 200);
      }).catch(mapError);

      const handle = $("#detail-map-handle");
      if (handle) {
        let isDragging = false;
        let startY = 0;
        let startH = 0;

        const onPointerDown = (e) => {
          isDragging = true;
          startY = e.clientY;
          startH = mapEl.offsetHeight;
          handle.setPointerCapture(e.pointerId);
          handle.classList.add("dragging");
          document.body.style.userSelect = "none";
          document.body.style.cursor = "ns-resize";
          e.preventDefault();
        };

        const onPointerMove = (e) => {
          if (!isDragging) return;
          const dy = e.clientY - startY;
          const newH = Math.max(160, Math.min(800, Math.round(startH + dy)));
          mapEl.style.height = `${newH}px`;
          detailMap.invalidateSize();
        };

        const onPointerUp = (e) => {
          if (!isDragging) return;
          isDragging = false;
          try { handle.releasePointerCapture(e.pointerId); } catch {}
          handle.classList.remove("dragging");
          document.body.style.userSelect = "";
          document.body.style.cursor = "";
          const finalH = mapEl.offsetHeight;
          store.set("mc-detail-map-h", finalH);
          detailMap.invalidateSize();
        };

        handle.addEventListener("pointerdown", onPointerDown);
        handle.addEventListener("pointermove", onPointerMove);
        handle.addEventListener("pointerup", onPointerUp);
        handle.addEventListener("pointercancel", onPointerUp);

        handle.addEventListener("keydown", (e) => {
          const curH = mapEl.offsetHeight;
          let nextH = curH;
          if (e.key === "ArrowDown") nextH = Math.min(800, curH + 40);
          else if (e.key === "ArrowUp") nextH = Math.max(160, curH - 40);
          else return;
          e.preventDefault();
          mapEl.style.height = `${nextH}px`;
          store.set("mc-detail-map-h", nextH);
          detailMap.invalidateSize();
        });
      }
    } catch (err) {
      console.warn("Detail map error", err);
    }
  }
  if (id && $("[data-cmts]")) loadComments(id);
  bindCommentVideo($("[data-cmts]"));
  const cmtForm = $("[data-cmt]");
  const cmtNick = cmtForm ? $("input[name='nickname']", cmtForm) : null;
  const cmtTa = cmtForm ? $("textarea[name='content']", cmtForm) : null;
  cmtNick?.addEventListener("input", () => syncSavedCommentProfile(cmtNick, cmtNick.value));
  if (cmtTa) {
    const syncShape = () => {
      const hasNewline = cmtTa.value.includes("\n");
      if (!cmtTa.dataset.resized) {
        if (hasNewline) {
          cmtTa.style.height = "auto";
          cmtTa.style.height = `${Math.max(44, Math.min(240, cmtTa.scrollHeight + 2))}px`;
        } else {
          cmtTa.style.height = "";
        }
      }
      const isExp = cmtTa.offsetHeight > 48 || hasNewline || cmtTa.scrollHeight > 48;
      cmtTa.classList.toggle("is-expanded", isExp);
    };
    cmtTa.addEventListener("input", syncShape);
    cmtTa.addEventListener("mousedown", (e) => {
      const r = cmtTa.getBoundingClientRect();
      if (e.clientX > r.right - 24 && e.clientY > r.bottom - 24) {
        cmtTa.dataset.resized = "true";
      }
    });
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => {
        const isExp = cmtTa.offsetHeight > 48 || cmtTa.value.includes("\n") || cmtTa.scrollHeight > 48;
        cmtTa.classList.toggle("is-expanded", isExp);
      });
      ro.observe(cmtTa);
      cleanup.push(() => ro.disconnect());
    }
  }
  cmtForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, btn = $("button[type='submit']", f);
    if (NO_REMOTE_WRITE) { toast("테스트 모드에서는 남기지 않아요"); return; }
    if (!f.nickname.value.trim() || !f.content.value.trim()) return;
    const media = commentImageState(f);
    if (media.busy) { toast("사진을 준비하고 있어요"); return; }
    syncSavedCommentProfile(f.nickname, f.nickname.value);
    btn.disabled = true;
    try {
      const imageUrl = media.file ? await uploadCommentImage(media.file, f.dataset.cmt) : "";
      const payload = { campground_id: f.dataset.cmt, nickname: f.nickname.value.trim(), content: f.content.value.trim(), tag: "general", password_hash: crypto.randomUUID() };
      if (imageUrl) { payload.image_url = imageUrl; payload.image_alt = "댓글 첨부 사진"; }
      const r = await fetch(`${SB.url}/rest/v1/campground_comment`, { method: "POST", headers: { apikey: SB.key, Authorization: `Bearer ${SB.key}`, "Content-Type": "application/json", Prefer: "return=representation" }, body: JSON.stringify(payload) });
      if (!r.ok) {
        if (media.file) { toast("사진 저장 설정이 아직 준비되지 않았어요"); btn.disabled = false; return; }
        const localRow = { id: `local-${Date.now()}`, campground_id: f.dataset.cmt, nickname: f.nickname.value.trim(), content: f.content.value.trim(), tag: "general", created_at: new Date().toISOString() };
        store.set("mc-my-comments", [...store.get("mc-my-comments", []), String(localRow.id)]);
        store.set("mc-cmt-nick", f.nickname.value.trim());
        logComment(String(f.dataset.cmt));
        f.content.value = "";
        clearCommentImage(f);
        toast("댓글을 남겼어요");
        const cur = CMT_CACHE.get(String(f.dataset.cmt)) || [];
        CMT_CACHE.set(String(f.dataset.cmt), [localRow, ...cur.filter((x) => x.id !== localRow.id)]);
        updateSingleCardCommentDom(String(f.dataset.cmt));
        btn.disabled = false;
        return;
      }
      const row = (await r.json())[0];
      if (row?.id) {
        store.set("mc-my-comments", [...store.get("mc-my-comments", []), String(row.id)]);
        store.set("mc-cmt-nick", f.nickname.value.trim());
        fetch("https://ntfy.sh/camp-alert-pyw31337",{method:"POST"});
      }
      logComment(String(f.dataset.cmt));
      f.content.value = "";
      delete f.content.dataset.resized;
      f.content.style.height = "";
      f.content.classList.remove("is-expanded");
      clearCommentImage(f);
      toast("남겼어요");
      if (row) {
        const cur = CMT_CACHE.get(String(f.dataset.cmt)) || [];
        CMT_CACHE.set(String(f.dataset.cmt), [row, ...cur.filter((x) => x.id !== row.id)]);
        updateSingleCardCommentDom(String(f.dataset.cmt));
      }
    } catch { toast("지금은 남기지 못했어요"); }
    btn.disabled = false;
    loadComments(f.dataset.cmt);
  });
  // ── 하단 고정바 (예약 드롭업 메뉴, 전화연결/클립보드, 공유) ──
  const isMobile = /iPhone|iPad|iPod|Android|webOS/i.test(navigator.userAgent) || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  $$("[data-tel-action]").forEach((el) => {
    el.textContent = isMobile ? "전화 걸기" : "번호 복사";
  });

  const closeReserveMenu = () => closeReserveMenus();

  // 예약 버튼 열기·닫기는 문서 전체 위임(reserveSplit 공통 처리)으로 옮겼다.

  // 모바일에서는 읽는 방향을 우선한다. 아래로 내릴 때는 고정 조작바를 접고,
  // 위로 조금이라도 되돌리면 즉시 다시 보여 준다. 예약 메뉴가 열린 상태는 숨기지 않는다.
  const dock = $(".d-dock");
  if (dock && matchMedia("(max-width: 759px)").matches) {
    // 라우트 전환이나 브라우저 복원 뒤에 남아 있을 수 있는 이전 상태를 먼저 지운다.
    // 사용자가 아래로 읽기 시작한 뒤에만 접혀야 한다.
    dock.classList.remove("is-retracted");
    let lastY = Math.max(0, window.scrollY);
    let pending = false;
    const syncDock = () => {
      pending = false;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      if (Math.abs(delta) < 8) return;
      const menuOpen = !!document.querySelector(".dock-reserve-group.is-open");
      dock.classList.toggle("is-retracted", delta > 0 && y > 120 && !menuOpen);
      lastY = y;
    };
    const onDockScroll = () => {
      if (!pending) { pending = true; requestAnimationFrame(syncDock); }
    };
    window.addEventListener("scroll", onDockScroll, { passive: true });
    cleanup.push(() => window.removeEventListener("scroll", onDockScroll));
  }

  $$("[data-share-place], [data-dock-share]").forEach((b) => b.addEventListener("click", () => sharePlace(S.byId.get(id), b)));
}
// 공유 주소는 언제나 정적 미리보기 페이지(place/{id}/) — 카카오톡 등이 Open Graph 메타(사진·이름·요약)를 읽는다.
const placeUrl = (id) => new URL(`${APP_BASE}place/${encodeURIComponent(id)}/`, location.origin).href;
async function sharePlace(c, btn) {
  if (!c) return;
  const url = placeUrl(c.id);
  const title = `${nameOf(c).name} · 렛츠 캠핑`;
  if (btn) whenMotion(m => m.setButtonLoading(btn, true));
  const stop = () => btn && whenMotion(m => m.setButtonLoading(btn, false));
  const done = () => btn && whenMotion(m => { m.setButtonLoading(btn, false); m.setButtonDone(btn, { resetAfter: 1600 }); });
  // 휴대폰(터치)에서는 시스템 공유 시트, 그 밖에서는 복사.
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title, url }); stop(); return; } catch (err) { if (err?.name === "AbortError") { stop(); return; } }
  }
  try { await navigator.clipboard.writeText(url); }
  catch {
    const t = document.createElement("textarea"); t.value = url; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0";
    document.body.append(t); t.select(); try { document.execCommand("copy"); } catch {} t.remove();
  }
  toast("링크를 복사했어요");
  done();
}
function openLightbox(c, start) {
  const base = photosOf(c), have = new Set(base.map(photoName));
  const extra = (S.detailCache.get(c.id)?.gcd?.photos ?? []).filter((u) => !have.has(photoName(u)));
  openLightboxUrls([...base.map(photoHiUrl), ...extra.map((u) => ({ src: u, fb: u.replace(/\/upload\/camp\/(\d+)\/([^/]+)$/, "/upload/camp/$1/thumb/thumb_1000_$2"), cap: "시설 사진: 고캠핑 등록" }))], start, "사진: 한국관광공사 고캠핑");
}
// urls: 주소 문자열 또는 { src, fb(못 불러오면 대신 보일 작은 그림), link(원문), cap(설명) }.
function openLightboxUrls(urls, start = 0, caption = "사진") {
  const ph = urls.filter(Boolean).map((u) => (typeof u === "string" ? { src: u } : u)).filter((u) => u.src || u.fb);
  if (!ph.length) return;
  const dlg = document.createElement("dialog");
  dlg.className = "lightbox";
  dlg.setAttribute("aria-label", caption);
  dlg.innerHTML = `<button class="icon-btn lb-x" aria-label="닫기">${ic("close")}</button>${ph.length > 1 ? `<button class="icon-btn lb-nav lb-prev" aria-label="이전 사진">${ic("left")}</button><button class="icon-btn lb-nav lb-next" aria-label="다음 사진">${ic("right")}</button>` : ""}<div class="lb-track">${ph.map((u, i) => `<img data-lds-blur src="${esc(u.src || u.fb)}"${u.fb && u.src ? ` data-fb="${esc(u.fb)}"` : ""} alt="${esc(u.cap || `${caption} ${i + 1}`)}" decoding="async" referrerpolicy="no-referrer">`).join("")}</div><p class="lb-cap" aria-live="polite"></p>`;
  document.body.append(dlg);
  $$(".lb-track img[data-fb]", dlg).forEach((im) => im.addEventListener("error", () => { if (im.dataset.fb && im.src !== im.dataset.fb) { im.src = im.dataset.fb; delete im.dataset.fb; } }));
  dlg.showModal();
  const tr = $(".lb-track", dlg), cap = $(".lb-cap", dlg);
  let active = Math.max(0, Math.min(start, ph.length - 1));
  const label = () => {
    const u = ph[active];
    cap.innerHTML = `${esc(u.cap || caption)}${ph.length > 1 ? ` · ${active + 1}/${ph.length}` : ""}${u.link ? ` · <a href="${esc(u.link)}" target="_blank" rel="noopener">원문 보기</a>` : ""}`;
  };
  const move = (n) => { active = (n + ph.length) % ph.length; tr.scrollTo({ left: active * tr.clientWidth, behavior: "smooth" }); label(); };
  requestAnimationFrame(() => (tr.scrollLeft = active * tr.clientWidth));
  label();
  $(".lb-x", dlg).onclick = () => dlg.close();
  $(".lb-prev", dlg)?.addEventListener("click", () => move(active - 1));
  $(".lb-next", dlg)?.addEventListener("click", () => move(active + 1));
  tr.addEventListener("scroll", () => { const n = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); if (n !== active) { active = n; label(); } }, { passive: true });
  dlg.addEventListener("keydown", (e) => { if (e.key === "ArrowLeft") move(active - 1); if (e.key === "ArrowRight") move(active + 1); });
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
}

// ── 화면: 비교 (최대 20곳, 모바일 최적화) ────
// 소유자 2026-10-31: 5곳 제한 → 20곳. 상세 자료(ensureFull)는 고른 곳만 받아 오므로 20곳이어도 부하가 크지 않다.
const CMP_MAX = 20;
let cmpMode = "table"; // "table" | "cards"

// ── 비교 검색: 이름·지역·조건으로 아무 캠핑장이나 찾아 비교에 넣는다 ────
// querySets/wordHit(홈·목록 검색과 같은 토큰화)를 재사용한다. 이미 고른 곳은 결과에서 뺀다.
let cmpQuery = "";
let cmpSearchTimer = null;
function cmpSearchResults(q) {
  const sets = querySets(q);
  if (!sets.length) return [];
  return S.camps.filter((c) => !S.pick.includes(String(c.id)) && sets.some((set) => set.every((w) => wordHit(c, w)))).slice(0, 8);
}
function cmpSearchHtml() {
  const q = cmpQuery;
  const hits = q.trim() ? cmpSearchResults(q) : [];
  const list = q.trim() ? (hits.length ? `<ul class="cmp-search-list">${hits.map((c) => `<li><button type="button" class="cmp-search-hit" data-pick="${esc(c.id)}">${campThumb(c, { sizes: "36px" })}<span><b>${esc(nameOf(c).name)}</b><i>${esc(region(c))}</i></span>${ic("plus")}<em>비교에 넣기</em></button></li>`).join("")}</ul>` : `<p class="cmp-search-empty">“${esc(q.trim())}”에 맞는 캠핑장이 없어요. 이름·지역을 다르게 입력해 보세요.</p>`) : "";
  return `<div class="cmp-search"><label class="cmp-search-box">${ic("search")}<input type="search" data-cmp-search value="${esc(q)}" placeholder="캠핑장 이름·지역으로 검색" aria-label="비교할 캠핑장 검색" autocomplete="off">${q ? `<button type="button" class="cmp-search-clear" data-cmp-search-clear aria-label="검색어 지우기">${ic("close")}</button>` : ""}</label><button type="button" class="cmp-search-go" data-cmp-search-go aria-label="검색">${ic("search")}</button>${list}</div>`;
}
// 다시 그린 뒤 검색 입력값·결과·포커스를 되돌린다(route()가 화면 전체를 다시 그리기 때문이다).
function restoreCmpSearch(focusBack) {
  const input = $("[data-cmp-search]");
  if (!input) return;
  if (input.value !== cmpQuery) input.value = cmpQuery;
  if (focusBack) { input.focus(); try { input.setSelectionRange(input.value.length, input.value.length); } catch {} }
}

async function compareView() {
  const picked = S.pick.filter((id) => S.byId.has(id));
  await ensureFull(picked.slice(0, CMP_MAX));
  const saved = S.saved.map((id) => S.byId.get(id)).filter(Boolean);
  const demo = !picked.length;
  const demoCamps = demo
    ? S.camps.filter((c) => photosOf(c).length && facts(c).power && facts(c).fire).sort((a, b) => rich(b) - rich(a)).slice(0, 2)
    : [];
  if (demo) await ensureFull(demoCamps.map((c) => String(c.id)));
  const camps = demo ? demoCamps : picked.map((id) => S.byId.get(id)).filter(Boolean);
  const picker = demo ? `<div class="cmp-demo-note" data-cmp-empty><span class="cmp-demo-txt">아직 고른 캠핑장이 없어 대표 정보가 있는 2곳을 예시로 보여드려요.</span><button type="button" class="btn ghost btn-sm" data-sample>대표 캠핑장으로 시작하기</button></div>` : `<div class="rail picks">${saved.map((c) => {
    const on = S.pick.includes(String(c.id));
    return `<span class="pick-wrap${on ? " on" : ""}"><button type="button" class="pick${on ? " on" : ""}" data-pick="${esc(c.id)}" aria-pressed="${on}" aria-label="${esc(nameOf(c).name)} ${on ? "비교에서 빼기" : "비교에 넣기"}">${campThumb(c, { sizes: "36px" })}<span>${esc(nameOf(c).name)}</span>${ic(on ? "check" : "plus")}</button>${heartBtn(c)}</span>`;
  }).join("")}</div>`;

  const ds = await Promise.all(camps.map((c) => detailOf(c.id)));
  // 행 제목은 짧게(소유자 2026-10-22: 현장·장작·규격·동물·면수·정보·매너·주변·편의·후기) — 모바일에서 제목 칸을 좁혀 업체 칸을 넓힌다.
  const rowsDef = [
    ["현장", [["주차", (c) => facts(c).park, "car"], ["전기", (c) => facts(c).power, "bolt"], ["장작", (c) => facts(c).fire, "flame"], ["규격", (c) => facts(c).size, "size"], ["바닥", (c) => facts(c).ground, "layers"], ["위생", (c) => facts(c).sanitary, "bath"], ["동물", (c) => normNo(facts(c).pet), "paw"]]],
    ["사이트", [["타입", (c) => (c.st?.length ? { v: typeLine2(c), g: "c", src: { label: "고캠핑 등록 현황", url: c.gc_url } } : null), "tent"], ["면수", (c, d) => profFact(PF(d, "TYPE")), "layers"]]],
    ["정보", [["입실", (c, d) => usage(c, d)[0][1], "clock-in"], ["퇴실", (c, d) => usage(c, d)[1][1], "clock-out"], ["매너", (c, d) => usage(c, d)[2][1], "bed"], ["요금", (c) => { const fm = feeMain(c); return fm?.text ? { v: fm.text, g: GR(c.fee?.grade) || "c", src: { label: c.fee?.basis || "요금 근거", url: c.fee?.url, at: c.fee?.checked_at, quote: c.fee?.quote ?? c.fee?.text } } : null; }, "won"], ["환불", (c, d) => usage(c, d)[3][1], "calc"]]],
    ["주변", [["시설", (c) => ((c.amenities ?? []).length ? { v: [...new Set(c.amenities.map(campAmenityLabel).filter(Boolean))].slice(0, 6).join(" · "), g: "c", src: { label: "고캠핑 편의시설", url: c.gc_url } } : null), "drop"], ["대여", (c) => ((c.rental ?? []).length ? { v: c.rental.join(" · "), g: "c", src: { label: "고캠핑 대여품목", url: c.gc_url } } : null), "cart"], ["편의", (c) => (c.nl?.c ? { v: km(c.nl.c), g: "c", src: { label: "카카오맵 검색", url: c.lat ? `https://map.kakao.com/link/search/${encodeURIComponent(nameOf(c).name)}+편의점` : null } } : null), "store"], ["마트", (c) => (c.nl?.m ? { v: km(c.nl.m), g: "c", src: { label: "카카오맵 검색", url: c.lat ? `https://map.kakao.com/link/search/${encodeURIComponent(nameOf(c).name)}+마트` : null } } : null), "cart"], ["후기", (c) => (c.rv?.p?.length ? { v: c.rv.p.slice(0, 2).map(([t]) => normTopic(t)).join(" · "), g: "m", src: { label: "방문자 후기 분석", url: c.gc_url } } : null), "thumb-up"]]],
  ];

  const head = camps.map((c, i) => `<th scope="col" data-col-idx="${i}"><a class="ch" href="${APP_BASE}place/${encodeURIComponent(c.id)}">${campThumb(c, { sizes: "64px" })}<span><b>${esc(nameOf(c).name)}</b><i>${esc(region(c))}</i></span></a><span class="ch-acts"><button class="icon-btn ch-x" type="button" data-pick="${esc(c.id)}" aria-label="비교에서 빼기" title="비교에서 빼기(찜은 그대로)">${ic("close")}</button></span></th>`).join("");
  const opens = camps.map((c) => { const o = openingOf(c); const ch = primaryBooking(c); return `<td class="${o ? "hot" : ""}">${o ? `<b>${esc(o.txt)}</b> · ` : ""}${esc(ch ? bookingLabel(ch) : "–")}</td>`; }).join("");

  const body = rowsDef.map(([g, rows]) => `<tr class="grp"><th scope="rowgroup" colspan="${camps.length + 1}">${g}</th></tr>${rows.map(([l, get, rIc]) => {
    const vals = camps.map((c, i) => get(c, ds[i]));
    const keys = vals.map((v) => v?.v ?? "");
    const diff = new Set(keys).size > 1;
    return `<tr class="${diff ? "diff" : "same"}"><th scope="row">${rIc ? ic(rIc) : ""}${l}</th>${vals.map((v) => `<td class="cmp-cell"><div class="cmp-cell-inner"><span class="cmp-val">${v ? `${esc(v.v)}${dot(v.g)}` : '<span class="none">–</span>'}</span>${v ? srcTip(v, l) : ""}</div></td>`).join("")}</tr>`;
  }).join("")}`).join("");

  const acts = camps.map((c) => { const ch = primaryBooking(c); return `<td>${ch ? reserveSplit(c, { inline: true }) : `<a class="btn ghost wide" href="${APP_BASE}place/${encodeURIComponent(c.id)}">자세히</a>`}</td>`; }).join("");

  // 모바일 특화: 세로 스펙별 모아보기 카드 뷰
  const cardsViewHtml = `<div class="cmp-cards-view diff-on${cmpMode === "cards" ? " is-active" : ""}">${rowsDef.map(([g, rows]) => `<div class="cmp-spec-card"><div class="cmp-spec-card-head">${g}</div>${rows.map(([l, get, rIc]) => {
    const vals = camps.map((c, i) => get(c, ds[i])), keys = vals.map((v) => v?.v ?? ""), diff = new Set(keys).size > 1;
    return `<div class="cmp-spec-row${diff ? " is-diff" : " is-same"}"><div class="cmp-spec-row-head"><span class="cmp-spec-label">${rIc ? ic(rIc) : ""}${l}</span>${diff ? '<span class="cmp-diff-tag">다름</span>' : ""}</div><div class="cmp-card-items">${camps.map((c, i) => `<div class="cmp-card-item${diff ? " is-diff" : ""}"><span class="cmp-card-camp-name"><b>${i + 1}</b> ${esc(nameOf(c).name)}</span><span class="cmp-card-val">${vals[i] ? `${esc(vals[i].v)}${dot(vals[i].g)}` : '<span class="none">–</span>'}</span></div>`).join("")}</div></div>`;
  }).join("")}</div>`).join("")}</div>`;

  // 모바일 가로 테이블 점프 칩
  const jumpChips = camps.length > 2 ? `<div class="cmp-jump-rail rail" aria-label="캠핑장 열로 바로가기"><span class="cmp-jump-label">열 바로가기:</span>${camps.map((c, i) => `<button type="button" class="cmp-jump-chip" data-jump-col="${i}"><b>${i + 1}</b> ${esc(nameOf(c).name)}</button>`).join("")}</div>` : "";
  const noticeLess2 = camps.length < 2 ? `<div class="cmp-guide-banner">${ic("compare")}<span>비교하려면 2곳 이상 선택해 주세요 (현재 <b>${camps.length}</b>곳 선택됨). 위 검색에서 추가할 캠핑장을 골라 주세요.</span></div>` : "";

  return `<section class="cmp-page"><div class="sec-head big"><div><h1>캠핑장 <em>비교</em></h1><p class="sec-sub">원하는 캠핑장을 골라 최대 20곳까지 나란히 비교해요.</p></div></div><p class="cmp-count"${demo ? "" : " hidden"} data-cmp-count>${demo ? "예시 비교 2곳" : `${camps.length}곳 비교 중`}</p>${cmpSearchHtml()}${picker}${demo ? "" : noticeLess2}<div class="cmp-view-switcher" role="tablist" aria-label="비교 보기 방식"><button type="button" class="cmp-tab${cmpMode === "table" ? " active" : ""}" data-cmp-mode="table" role="tab" aria-selected="${cmpMode === "table"}">표로 비교</button><button type="button" class="cmp-tab${cmpMode === "cards" ? " active" : ""}" data-cmp-mode="cards" role="tab" aria-selected="${cmpMode === "cards"}">스펙 비교</button></div>${jumpChips}<div class="cmp-scroll${cmpMode === "table" ? " is-active" : ""}" data-cmp-cols="${camps.length}"><table class="cmp-table diff-on" data-cols="${camps.length}"><thead><tr><th class="corner" scope="col"></th>${head}</tr></thead><tbody><tr class="hotrow"><th scope="row">예약</th>${opens}</tr>${body}<tr class="acts"><th></th>${acts}</tr></tbody></table></div>${cardsViewHtml}</section>`;
}

function bindCompare() {
  syncCompareBadge();
  $$("[data-cmp-mode]").forEach((btn) => btn.addEventListener("click", () => {
    cmpMode = btn.dataset.cmpMode;
    $$("[data-cmp-mode]").forEach((b) => {
      const on = b.dataset.cmpMode === cmpMode;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    $(".cmp-scroll")?.classList.toggle("is-active", cmpMode === "table");
    $(".cmp-cards-view")?.classList.toggle("is-active", cmpMode === "cards");
  }));
  hostTips($("#view")); // 비교표 칸도 (i) 대신 칸 전체를 눌러 출처·원문(소유자 2026-10-22)
  $$("[data-jump-col]").forEach((btn) => btn.addEventListener("click", () => {
    const idx = btn.dataset.jumpCol;
    const th = $(`.cmp-table th[data-col-idx="${idx}"]`);
    th?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }));
  // 예시로 시작하기: 비교 후보만 채운다 — 찜에는 넣지 않는다.
  $("[data-sample]")?.addEventListener("click", () => {
    S.pick = S.camps.filter((c) => facts(c).power && facts(c).fire && facts(c).park && photosOf(c).length).sort((a, b) => rich(b) - rich(a)).slice(0, 4).map((c) => String(c.id));
    store.set("mc-pick", S.pick); syncCompareBadge(); route();
  });
  $$("[data-pick]").forEach((b) => b.addEventListener("click", () => {
    const id = String(b.dataset.pick);
    if (S.pick.includes(id)) S.pick = S.pick.filter((x) => x !== id);
    else {
      if (S.pick.length >= CMP_MAX) { toast(`최대 ${CMP_MAX}곳까지 나란히 볼 수 있어요`); return; }
      S.pick.push(id);
    }
    store.set("mc-pick", S.pick); route();
  }));
  // 비교 검색: 입력하면 150ms 뒤 다시 그리고, 입력값·결과·포커스를 되돌린다. Enter는 첫 번째 결과를 바로 넣는다.
  const cmpInput = $("[data-cmp-search]");
  cmpInput?.addEventListener("input", () => {
    cmpQuery = cmpInput.value;
    clearTimeout(cmpSearchTimer);
    cmpSearchTimer = setTimeout(() => route().then(() => restoreCmpSearch(true)), 150);
  });
  cmpInput?.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const first = cmpSearchResults(cmpQuery)[0];
    if (!first) return;
    if (S.pick.length >= CMP_MAX) { toast(`최대 ${CMP_MAX}곳까지 나란히 볼 수 있어요`); return; }
    S.pick.push(String(first.id));
    store.set("mc-pick", S.pick);
    route().then(() => restoreCmpSearch(true));
  });
  $("[data-cmp-search-clear]")?.addEventListener("click", () => { cmpQuery = ""; route().then(() => restoreCmpSearch(true)); });
  $("[data-cmp-search-go]")?.addEventListener("click", () => { const i = $("[data-cmp-search]"); if (!i) return; cmpQuery = i.value; if (cmpQuery.trim()) { clearTimeout(cmpSearchTimer); route().then(() => restoreCmpSearch(true)); } else i.focus(); });
}

// ── 화면: 찜한 캠핑장 목록 (갯수 제한 없음) ────
// t39 #42 최근 본 캠핑장(이 기기에만, 12곳) + 오프라인 보관(sw.js: 네트워크 먼저, 끊기면 마지막 사본).
const RECENT_KEY = "mc-recent", RECENT_MAX = 12;
function pushRecent(id) { const r = store.get(RECENT_KEY, []).filter((x) => x !== String(id)); r.unshift(String(id)); store.set(RECENT_KEY, r.slice(0, RECENT_MAX)); }
// 찜·최근 본 곳 상세를 미리 받아 둔다(서비스 워커가 사본을 남김). 한 번에 20곳까지, 데이터 절약 모드면 건너뜀.
function warmOffline() {
  if (!navigator.serviceWorker?.controller || navigator.connection?.saveData) return;
  const ids = [...new Set([...S.saved, ...store.get(RECENT_KEY, [])])].slice(0, 20);
  for (const id of ids) fetch(`${DATA}camps/${encodeURIComponent(id)}.json`).catch(() => {});
}
if ("serviceWorker" in navigator && location.protocol === "https:") {
  navigator.serviceWorker.register(`${APP_BASE}sw.js`, { scope: APP_BASE }).then(() => setTimeout(warmOffline, 4000)).catch(() => {});
}
// 찜한 곳 예약 알림(소유자 2026-10-31). 캠핏·네이버 빈자리는 공식 제휴 없이는 받을 수 없어(로그인·약관),
// 우리가 합법적으로 아는 ‘예약 오픈 일시’(openings.json: 숲나들e·국립공원·공공·운영자 공지)로 알린다.
// 휴대폰 캘린더 일정(.ics, 10분 전·1시간 전 알림)으로 넣어 두면 사이트를 열지 않아도 알림이 온다.
const icsEsc = (t) => String(t ?? "").replace(/[\\,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
const icsTime = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
function icsFor(items) {
  const now = icsTime(new Date().toISOString());
  const ev = items.map(([c, o]) => ["BEGIN:VEVENT", `UID:letscamp-open-${c.id}-${icsTime(o.at)}@pyw31337.github.io`, `DTSTAMP:${now}`, `DTSTART:${icsTime(o.at)}`, `DTEND:${icsTime(new Date(Date.parse(o.at) + 30 * 6e4).toISOString())}`,
    `SUMMARY:${icsEsc(`[예약 오픈] ${nameOf(c).name}`)}`, `DESCRIPTION:${icsEsc(`${o.label ?? ""}${o.stay ? ` · ${o.stay}` : ""}\n예약: ${o.url ?? ""}\n렛츠 캠핑: ${location.origin}${APP_BASE}place/${c.id}`)}`, ...(o.url ? [`URL:${o.url}`] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT10M", `DESCRIPTION:${icsEsc(`${nameOf(c).name} 예약 10분 전`)}`, "END:VALARM",
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:-PT1H", `DESCRIPTION:${icsEsc(`${nameOf(c).name} 예약 1시간 전`)}`, "END:VALARM", "END:VEVENT"]);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//letscamp//open-alerts//KO", "CALSCALE:GREGORIAN", ...ev.flat(), "END:VCALENDAR"].join("\r\n");
}
function savedOpenings(saved) { return saved.map((c) => [c, S.openings.get(String(c.id))]).filter(([, o]) => o && o.kind !== "접수 마감" && Date.parse(o.at) > Date.now()).sort((a, b) => Date.parse(a[1].at) - Date.parse(b[1].at)); }
function openAlertsHtml(saved) {
  const list = savedOpenings(saved);
  const note = `<p class="oa-note">캠핏·네이버예약의 빈자리는 공식 제휴가 없어 알려 드릴 수 없어요. 대신 공개된 <b>예약 오픈 일시</b>를 휴대폰 캘린더에 넣어 10분 전·1시간 전에 알림을 받으세요.</p>`;
  if (!list.length) return "";
  const fmtAt = (iso) => ksDateTimeStr(iso);
  return `<section class="open-alerts"><h2>${ic("calendar")}예약 오픈 알림 <i>${fmt(list.length)}</i></h2>
    <ul>${list.map(([c, o]) => { const dd = Math.ceil((Date.parse(o.at) - Date.now()) / 864e5); return `<li><a href="${APP_BASE}place/${encodeURIComponent(c.id)}"><b>${esc(nameOf(c).name)}</b><span>${esc(fmtAt(o.at))} · ${esc(o.platform ?? o.kind ?? "")}${o.stay ? ` · ${esc(o.stay)}` : ""}</span></a><em class="${dd <= 3 ? "soon" : ""}">${dd <= 0 ? "오늘" : `D-${dd}`}</em><button type="button" class="chip" data-ics="${esc(c.id)}">${ic("calendar")}캘린더</button></li>`; }).join("")}</ul>
    <div class="oa-foot"><button type="button" class="btn primary btn-sm" data-ics="all">${ic("calendar")}모두 캘린더에 넣기</button></div>${note}</section>`;
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ics]"); if (!b) return;
  const saved = S.saved.map((id) => S.byId.get(id)).filter(Boolean);
  const items = savedOpenings(saved).filter(([c]) => b.dataset.ics === "all" || String(c.id) === b.dataset.ics);
  if (!items.length) return;
  const url = URL.createObjectURL(new Blob([icsFor(items)], { type: "text/calendar;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: items.length > 1 ? "letscamp-예약오픈.ics" : `letscamp-${nameOf(items[0][0]).name}-예약오픈.ics` });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  toast("캘린더 파일을 받았어요. 열면 일정과 알림이 추가돼요");
});
// 찜한 곳 예약 오픈이 3일 안이면 하루 한 번 알려 준다(사이트를 열었을 때).
function savedOpenNudge() {
  try {
    const key = `mc-open-nudge-${DAY_KEY}`; if (store.get(key, 0)) return;
    const soon = savedOpenings(S.saved.map((id) => S.byId.get(id)).filter(Boolean)).filter(([, o]) => Date.parse(o.at) - Date.now() < 3 * 864e5);
    if (!soon.length) return;
    store.set(key, 1);
    toast(`찜한 ${nameOf(soon[0][0]).name}${soon.length > 1 ? ` 외 ${soon.length - 1}곳` : ""} 예약이 곧 열려요 — 예약 오픈 알림 화면에서 캘린더에 넣으세요`);
  } catch {}
}
// ── 화면: 예약 오픈 알림 ────
// 옛 찜 페이지의 알림 부분만 따로 뺐다. 찜한 곳(계정 좋아요와 합친 S.saved)의 예약 오픈 일시를 보여주고,
// 캘린더(.ics)로 넣어 두면 사이트를 열지 않아도 알림이 온다. [data-ics] 다운로드는 문서 단위 핸들러가 처리한다.
async function alertsView() {
  await ensureFull(S.saved);
  const saved = S.saved.map((id) => S.byId.get(id)).filter(Boolean);
  const list = openAlertsHtml(saved);
  if (list) {
    return `<section class="cmp-page"><div class="sec-head big"><div><h1>예약 오픈 <em>알림</em></h1><p class="sec-sub">찜한 캠핑장의 예약 오픈 일시를 캘린더에 넣어 알려드려요.</p></div></div>${list}</section>`;
  }
  return `<section class="cmp-page"><div class="sec-head big"><div><h1>예약 오픈 <em>알림</em></h1><p class="sec-sub">찜한 캠핑장의 예약 오픈 일시를 캘린더에 넣어 알려드려요.</p></div></div>
    <div class="empty">${ic("calendar")}<b>예정된 예약 오픈이 없어요</b><p>찜한 캠핑장에 예약 오픈 일정이 생기면 여기에 보여드려요.</p><a class="btn primary" href="${APP_BASE}me.html">찜한 캠핑장 보기</a></div></section>`;
}
function bindAlerts() { /* [data-ics]는 문서 단위 핸들러가 처리한다 */ }

// ── 화면: 지도 ────
let MAP = null, selected = null;
function mapView() {
  return `<section class="map-page">
    <aside class="map-panel">
      <form class="search sm" role="search" data-msearch>${ic("search", "search-ic")}<input type="search" name="q" value="${esc(S.q)}" placeholder="지역 · 캠핑장" aria-label="검색어" autocomplete="off"><button type="button" class="msearch-cond${condActive() ? " on" : ""}" data-open-cond aria-label="조건으로 거르기">${ic("list")}${condActive() ? `<i data-mcond-n>${condActive()}</i>` : ""}</button></form>
      <div class="rail chips">${Object.entries(QUICK).map(([k, q]) => `<button type="button" class="chip qc-${q.cls}" data-mquick="${k}" aria-pressed="${S.quick.has(k)}">${ic(q.icon)}${q.label}</button>`).join("")}</div>
      <div class="map-list" data-mlist></div>
    </aside>
    <div class="map-canvas" id="map"></div>
    <div class="map-peek" data-peek hidden></div>
  </section>`;
}
// 지도 마커 글자(소유자 2026-10-23): 기본은 업장 이름. 전기·장작·반려견·주차 조건 칩을 누르면 그 조건 값으로
// (600W · 장작/숯만/화기 불가 · 반려견/반려견 불가 · 텐트 옆/공용 주차). 불가는 빨간 바탕 흰 글자(배지와 같은 규칙).
// 업장이 공지하지 않은 법령 기본값(g: "r")은 표시하지 않는다.
// 2026-10-23 추가: 글램핑·카라반·방갈로 칩도 마커에 그 숙박 종류(난방 여부·방갈로 세부 이름·동 수)를 보인다. 색은 칩·배지와 같다.
const MAP_STAY_KEYS = { glamp: "GLAMPING", caravan: "CARAVAN", house: "HOUSE" };
const MAP_LABEL_KEYS = ["power", "fire", "pet", "park", ...Object.keys(MAP_STAY_KEYS)];
function mapLabelValue(c, k) {
  if (MAP_STAY_KEYS[k]) {
    const st = STAYS.find(([sk]) => sk === MAP_STAY_KEYS[k]);
    if (!st || !stayKinds(c).includes(st[0])) return null;
    const n = Number(firmSt(c, st[0])?.[1]);
    return [`${st[4](c)}${n > 0 && n < 1000 ? ` ${fmt(n)}동` : ""}`, `pin-${st[1]}`];
  }
  const f = facts(c), x = f[k];
  if (!pos(x) || x.g === "r") return null;
  if (k === "power") return x.ok ? [x.w ? kw(x.w) : "전기", "pin-volt"] : ["전기 불가", "pin-no"];
  if (k === "fire") return x.kind === "FIREWOOD_OK" ? ["장작", "pin-flame"] : x.kind === "CHARCOAL_ONLY" ? ["숯만", "pin-flame"] : x.kind === "NO_FIRE" ? ["화기 불가", "pin-no"] : null;
  if (k === "pet") return x.ok ? [petAllowed(c) && (c.nr ?? []).includes("BIG_DOG") ? "반려견(소형)" : "반려견", "pin-ink"] : ["반려견 불가", "pin-no"];
  if (k === "park") {
    if (isMoveParking(c)) return ["이동주차", "pin-no"];
    if (isPartMoveParking(c)) return ["일부 이동주차", "pin-part"];
    return x.ok === true ? ["텐트 옆 주차", "pin-cobalt"] : x.ok === "part" ? ["일부 텐트 옆", "pin-cobalt"] : [x.short ?? "외부 주차", "pin-part"];
  }
  return null;
}
const mapLabelKey = () => (MAP_LABEL_KEYS.includes(S.mapLabel) && S.quick.has(S.mapLabel) ? S.mapLabel : [...S.quick].reverse().find((k) => MAP_LABEL_KEYS.includes(k)) ?? null);
// 지도 위쪽 개수(‘N곳 지도 안’)의 기준: 지금 지도 화면 안에 보이는 캠핑장 수.
// 당일 나들이·공원은 빼고 좌표가 있는 곳만 세며, 빠른 칩을 켜면 가능한 곳만 남는다.
const MAP_COUNT_INFO_HTML = `<b>이 숫자의 기준</b><span>지금 지도 화면 안에 보이는 캠핑장 수예요. 당일 나들이·공원은 빼고, 좌표가 있는 곳만 셉니다. 빠른 칩(전기·장작·반려견·주차)을 켜면 가능한 곳만 남습니다.</span>`;
function pinLabel(c) {
  const k = mapLabelKey();
  if (k) return mapLabelValue(c, k) ?? [null, ""];
  const name = nameOf(c).name;
  return [name.length > 10 ? `${name.slice(0, 10)}…` : name, openingOf(c) ? "pin-hot" : "pin-name"];
}
// 지도 속도(영우 님 2026-10-21, t39 #21): 조건 통과·사진 여부·정렬 값은 조건·사진 자료가 바뀔 때만 계산해 둔다.
// 예전에는 지도를 움직일 때마다 6천여 곳에 조건 검사를 다시 하고, 정렬 비교마다 사진 목록을 새로 만들어(photosAll) 한 번에 100~300ms 멈췄다.
let MAP_POOL = null;
function mapPool() {
  const ser = (v) => JSON.stringify(v instanceof Set ? [...v].sort() : v ?? null, (_, x) => (x instanceof Set ? [...x].sort() : x));
  const key = [S.q, S.quick, S.mapLabel, S.feeBand, S.find, S.has, S.stype, S.theme, S.cond].map(ser).concat([S.camps.length, DEAD.size]);
  const k = MAP_POOL;
  if (k && k.photos === S.photos && k.cards === S.cards && k.key.every((v, i) => v === key[i])) return k.rows;
  // 지도 빠른 칩은 홈·목록과 같은 기준으로 거른다: 전기·장작·반려견·주차 칩은
  // ‘가능한 곳만’ 남긴다(QUICK 판정). 예전에는 값이 알려진 곳(‘불가’ 포함)만 남겨
  // 개수만 줄고 목록·마커에는 불가 카드가 그대로 보였다(2026-12-11 사용성 검수).
  // 숙박 종류 칩(글램핑·카라반·방갈로·숙박동)은 마커에 값을 보이는 기준 그대로 둔다.
  const labelKeys = [...S.quick].filter((k) => MAP_LABEL_KEYS.includes(k)), quick = new Set([...S.quick].filter((k) => !MAP_LABEL_KEYS.includes(k)));
  const rows = S.camps.filter((c) => c.lat && c.lng && matches(c, { useArea: false, quick }) && labelKeys.every((k) => (MAP_STAY_KEYS[k] ? mapLabelValue(c, k) : QUICK[k].test(c))) && condEval(c) && mapBrowseEligible(c))
    .map((c) => ({ c, ph: hasPhoto(c), pl: photoLast(c), r: rich(c) }));
  MAP_POOL = { key, photos: S.photos, cards: S.cards, rows };
  return rows;
}
let mapListKey = "";
function drawMap() {
  if (!MAP) return;
  const inB = MAP.bounds(0.15), z = MAP.zoom();
  const rowsIn = mapPool().filter((x) => inB(x.c.lat, x.c.lng));
  const inView = rowsIn.map((x) => x.c);
  const strict = MAP.bounds();
  const visRows = rowsIn.filter((x) => strict(x.c.lat, x.c.lng)).sort((a, b2) => a.pl - b2.pl || b2.r - a.r);
  const visible = visRows.map((x) => x.c);
  const headerCount = $("[data-map-header-count]");
  if (headerCount) {
    if (!headerCount.querySelector("[data-mhc-n]")) headerCount.innerHTML = `<b data-lds-roll data-mhc-n>0</b><span>곳 지도 안 </span><span data-mhc-tip></span>`;
    const nEl = headerCount.querySelector("[data-mhc-n]"); if (nEl) nEl.textContent = fmt(visible.length);
    const tEl = headerCount.querySelector("[data-mhc-tip]"); if (tEl) tEl.innerHTML = tip(MAP_COUNT_INFO_HTML, "이 숫자의 기준");
    headerCount.hidden = false;
  }
  MAP.clear();
  const cell = z >= 12 ? 0 : z >= 10 ? 60 : 90, buckets = new Map();
  for (const c of inView) {
    const p = MAP.point(c.lat, c.lng);
    const k = cell ? `${Math.floor(p.x / cell)}:${Math.floor(p.y / cell)}` : c.id;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(c);
  }
  for (const arr of buckets.values()) {
    if (arr.length > 1) {
      const lat = arr.reduce((s, c) => s + c.lat, 0) / arr.length, lng = arr.reduce((s, c) => s + c.lng, 0) / arr.length;
      const n = arr.length, size = n > 99 ? 46 : n > 9 ? 40 : 34;
      MAP.add(lat, lng, `<span class="cl" style="--s:${size}px">${n}</span>`, { center: true, size, onClick: () => MAP.setView(lat, lng, Math.min(z + 2, 14)) });
    } else {
      const c = arr[0], [t, cls] = pinLabel(c), on = selected === String(c.id);
      const html = t || on ? `<span class="pin ${on && !mapLabelKey() ? "" : cls}${on ? " on" : ""}">${esc(on && !mapLabelKey() ? nameOf(c).name.slice(0, 14) : t)}</span>` : `<span class="pdot"></span>`;
      MAP.add(c.lat, c.lng, html, { z: on ? 1000 : t ? 100 : 0, onClick: () => selectPin(c) });
    }
  }
  const list = $("[data-mlist]");
  const top = visRows.filter((x) => x.ph).slice(0, 40).map((x) => x.c);
  // 같은 목록이면 다시 그리지 않는다(사진 넘김 상태 유지, 지도 끌 때 멈춤 없음).
  const lk = `${top.map((c) => c.id).join(",")}|${selected}|${visible.length}`;
  if (lk === mapListKey && list.childElementCount) return;
  mapListKey = lk;
  list.innerHTML = top.map(mapItem).join("") + (visible.length > 40 ? `<p class="map-more">지도를 확대하면 ${fmt(visible.length - 40)}곳 더</p>` : "");
  initCarousels(list);
}
function mapItem(c) {
  const on = selected === String(c.id);
  const f = facts(c), fm = feeMain(c);
  const specs = [
    siteSizeShort(c) ? `<span>${ic("size")}${esc(siteSizeShort(c))}</span>` : "",
    f.power?.v ? `<span>${ic("bolt")}${esc(f.power.v)}</span>` : "",
    fm?.text ? `<span>${ic("won")}${esc(fm.text)}</span>` : "",
  ].filter(Boolean).join("");
  // 지도 카드(영우 님 2026-10-21, t39 #23 #24): 카드를 누르면 지도가 그 캠핑장으로 확대·초점, 이름을 누르면 상세로.
  return `<article class="mi${on ? " on" : ""}" data-mid="${esc(c.id)}" tabindex="0" aria-label="${esc(nameOf(c).name)} 지도에서 보기">
    <div class="mi-ph">${carousel(c)}</div>
    <div class="mi-b"><p class="card-meta">${esc(region(c))}${!stayKinds(c).length && typeLine(c) ? ` · ${esc(typeLine(c))}` : ""}</p><h3><a class="mi-name" href="${APP_BASE}place/${encodeURIComponent(c.id)}" draggable="false">${esc(nameOf(c).name)}</a></h3><div class="mi-types">${typeRow(c).html}</div><span class="bdgs inline">${badges(c, 3)}</span>${specs ? `<div class="mi-specs">${specs}</div>` : ""}</div>
    ${heartBtn(c)}
  </article>`;
}
function selectPin(c) {
  selected = String(c.id);
  drawMap();
  const peek = $("[data-peek]");
  peek.hidden = false;
  peek.innerHTML = `<button class="icon-btn peek-x" type="button" data-peek-x aria-label="닫기">${ic("close")}</button>${mapItem(c)}`;
  initCarousels(peek);
  const it = $(`.map-list [data-mid="${CSS.escape(selected)}"]`);
  it?.scrollIntoView({ block: "nearest", behavior: "smooth" });
}
function bindMap() {
  document.body.classList.add("map-mode");
  cleanup.push(() => { document.body.classList.remove("map-mode"); const headerCount = $("[data-map-header-count]"); if (headerCount) headerCount.hidden = true; MAP?.remove(); MAP = null; mapListKey = ""; });
  const el = $("#map"), opts = { center: [36.2, 127.9], zoom: innerWidth < 760 ? 6 : 7 };
  if (el) "touchstart touchmove touchend touchcancel pointerdown pointermove pointerup".split(" ").forEach((evt) => el.addEventListener(evt, (ev) => ev.stopPropagation(), { passive: true }));
  let alive = true;
  cleanup.push(() => { alive = false; });
  const start = (adapter) => {
    MAP = adapter;
    el.dataset.engine = adapter.kind;
    if (regionKeys().length) { const pts = S.camps.filter((c) => regionMatches(c) && c.lat).map((c) => [c.lat, c.lng]); if (pts.length) MAP.fit(pts); }
    MAP.onMove(drawMap);
    MAP.onClick(() => { selected = null; $("[data-peek]").hidden = true; drawMap(); });
    drawMap();
  };
  const mapError = () => {
    if (!alive) return;
    MAP?.remove?.(); MAP = null;
    el.innerHTML = `<div class="empty">${ic("map")}<b>지도를 불러오지 못했어요</b><span>네트워크를 확인한 뒤 다시 시도해 주세요</span></div>`;
    el.dataset.engine = "error";
  };
  loadKakao().then((kakao) => {
    if (!alive) return;
    const a = kakaoAdapter(kakao, el, opts);
    start(a);
  }).catch(mapError);
  const v = $("#view");
  const onSubmit = (e) => {
    const f = e.target.closest("[data-msearch]"); if (!f) return; e.preventDefault(); S.q = f.q.value.trim();
    const hit = S.camps.filter((c) => c.lat && matches(c, { useArea: false }) && condEval(c) && mapBrowseEligible(c));
    if (!MAP) { toast("지도를 불러오지 못했어요. 네트워크를 확인한 뒤 다시 시도해 주세요"); return; }
    if (S.q && hit.length) MAP.fit(hit.map((c) => [c.lat, c.lng]), { padding: 40, maxZoom: 13 }); else drawMap();
  };
  const onClick = (e) => {
    const q = e.target.closest("[data-mquick]");
    if (q) { const k = q.dataset.mquick; if (S.quick.has(k)) S.quick.delete(k); else { S.quick.add(k); if (MAP_LABEL_KEYS.includes(k)) S.mapLabel = k; } q.setAttribute("aria-pressed", String(S.quick.has(k))); mapListKey = ""; drawMap(); return; }
    if (e.target.closest("[data-peek-x]")) { selected = null; $("[data-peek]").hidden = true; drawMap(); return; }
    const it = e.target.closest(".map-list .mi, .map-peek .mi");
    if (it && !e.target.closest("[data-save], a, .car-nav, button")) { const c = S.byId.get(it.dataset.mid); if (c && MAP) { MAP.setView(c.lat, c.lng, Math.max(MAP.zoom(), 14)); selectPin(c); } }
  };
  const onKey = (e) => { if (e.key === "Enter" && e.target.matches?.(".mi")) onClick(e); };
  v.addEventListener("submit", onSubmit); v.addEventListener("click", onClick); v.addEventListener("keydown", onKey);
  cleanup.push(() => { v.removeEventListener("submit", onSubmit); v.removeEventListener("click", onClick); v.removeEventListener("keydown", onKey); });
}

async function savesLogView() {
  if (!await ensureSupabaseConfig()) return `<section class="cmp-page"><div class="sec-head big"><h1>찜 <em>기록</em></h1></div><p class="muted">서버 연결을 준비하지 못했어요.</p><p class="muted">별도 페이지: <a href="${APP_BASE}admin/">/admin</a></p></section>`;
  let rows = [];
  try {
    rows = await readSaveLog(200);
  } catch {}
  const adds = rows.filter((x) => x.action === "add").length;
  const body = rows.length ? `<div class="slog-sum"><span>최근 <b>${fmt(rows.length)}</b>건</span><span>찜 <b>${fmt(adds)}</b></span><span>해제 <b>${fmt(rows.length - adds)}</b></span></div>
    <ul class="slog-list">${rows.map((x) => {
    const c = S.byId.get(String(x.campground_id));
    const name = c ? nameOf(c).name : x.campground_id;
    const add = x.action === "add";
    return `<li><span class="slog-act ${add ? "add" : "rm"}">${add ? "찜" : "해제"}</span>${c ? `<a class="slog-name" href="${APP_BASE}place/${esc(c.id)}">${esc(name)}</a>` : `<span class="slog-name">${esc(name)}</span>`}<time class="slog-time" datetime="${esc(x.created_at)}">${esc(formatKoreanDate(x.created_at) || x.created_at)} ${esc(new Date(x.created_at).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Seoul" }))}</time><span class="slog-env">${esc(x.platform || "기기 정보 없음")} ${esc(x.screen || "")}</span></li>`;
  }).join("")}</ul>` : `<p class="muted">아직 기록이 없습니다.</p>`;
  return `<section class="cmp-page"><div class="sec-head big"><h1>찜 <em>기록</em></h1></div><nav class="slog-links" aria-label="관련 화면"><a href="${APP_BASE}me.html">찜 목록 보기</a><a href="${APP_BASE}admin/">운영 대시보드(/admin)</a></nav>${body}</section>`;
}

// 모든 가로 스크롤 영역: 마우스로 끌어서 넘기기(터치는 원래 스와이프). .rail은 initDraggableRails가 따로 처리(영우 님 2026-10-21).
const hScrollOf = (el) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.matches?.(".rail, .car-multi, input, textarea, select")) return null;
    const ox = getComputedStyle(n).overflowX;
    if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth + 4) return n;
  }
  return null;
};
document.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "mouse" || e.button !== 0) return;
  const sc = hScrollOf(e.target);
  if (!sc) return;
  const x0 = e.clientX, l0 = sc.scrollLeft; let moved = false;
  const move = (ev) => { const dx = ev.clientX - x0; if (!moved && Math.abs(dx) > 5) { moved = true; sc.classList.add("is-dragging"); } if (moved) { ev.preventDefault(); sc.scrollLeft = l0 - dx; } };
  const up = () => {
    removeEventListener("pointermove", move, true); removeEventListener("pointerup", up, true);
    sc.classList.remove("is-dragging");
    if (moved) swallowNextClick();
  };
  addEventListener("pointermove", move, true); addEventListener("pointerup", up, true);
});
// 링크·이미지 기본 끌기가 시작되면 포인터 이벤트가 끊겨 스와이프·끌기가 안 된다 → 가로 스크롤·탭 칸 안에서는 막는다.
document.addEventListener("dragstart", (e) => { if (hScrollOf(e.target) || e.target.closest?.("[role='tabpanel']")) e.preventDefault(); });
// 탭으로 나뉜 칸(주변시설 마트→정육→약국…, SNS 플랫폼): 내용 칸을 좌우로 밀면 이웃 탭으로 바뀐다.
const swallowNextClick = () => { const f = (c) => { c.preventDefault(); c.stopPropagation(); }; addEventListener("click", f, { capture: true, once: true }); setTimeout(() => removeEventListener("click", f, { capture: true }), 450); };
let swipeStart = null;
const swipeBegin = (target, x, y) => {
  const panel = target.closest?.("[role='tabpanel']");
  if (!panel) { swipeStart = null; return; }
  // 영상 카드 레일은 영상 목록만 움직인다. 플랫폼 전환은 탭을 직접 눌러서만 한다.
  if (panel.closest?.(".media-hub")) { swipeStart = null; return; }
  const sc = hScrollerIn(target, panel); // 칸 안 가로 캐러셀(SNS 영상 레일·주변시설 목록 등)
  swipeStart = { panel, x, y, sc, l0: sc ? sc.scrollLeft : 0 };
};
// t42u: 칸 안에 가로 캐러셀이 있으면 캐러셀을 먼저 넘긴다. 이미 끝(또는 처음)에 닿은 상태에서 같은 방향으로 한 번 더 밀 때만 탭을 바꾼다.
const hScrollerIn = (el, stop) => {
  for (let n = el; n && n !== stop.parentElement && n !== document.body; n = n.parentElement) {
    if (n.matches?.("input, textarea, select")) return null;
    const ox = getComputedStyle(n).overflowX;
    if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth + 4) return n;
  }
  return null;
};
const atEdge = (sc, l, dir) => (dir > 0 ? l >= sc.scrollWidth - sc.clientWidth - 2 : l <= 2); // dir>0: 다음(오른쪽 끝)
const swipeEnd = (x, y) => {
  const st = swipeStart; swipeStart = null;
  if (!st) return;
  const dx = x - st.x, dy = y - st.y;
  if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  if (st.sc && !atEdge(st.sc, st.l0, dx < 0 ? 1 : -1)) return; // 캐러셀이 아직 넘어갈 수 있었음 → 캐러셀만
  const sec = st.panel.parentElement?.closest("section, .d-sec, .media-hub") ?? st.panel.parentElement; // 칸 자신이 section이라 한 단계 위에서 탭을 찾는다
  const tabs = [...sec.querySelectorAll("[role='tab']:not([hidden])")];
  const i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
  const n = tabs[i + (dx < 0 ? 1 : -1)];
  if (!n) return;
  n.click(); n.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  swallowNextClick();
};
addEventListener("touchstart", (e) => { const t = e.touches[0]; if (e.touches.length === 1) swipeBegin(e.target, t.clientX, t.clientY); }, { passive: true, capture: true });
addEventListener("touchend", (e) => { const t = e.changedTouches[0]; swipeEnd(t.clientX, t.clientY); }, { passive: true, capture: true });
// 다른 핸들러가 전파를 멈춰도 받도록 캡처 단계에서 듣는다.
addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) swipeBegin(e.target, e.clientX, e.clientY); }, true);
addEventListener("pointerup", (e) => { if (e.pointerType === "mouse") swipeEnd(e.clientX, e.clientY); }, true);
// ── 라우터 ────
const cleanup = [];
let lastRoute = "";
async function render() {
  while (cleanup.length) cleanup.pop()();
  TIPS.clear(); $("#pop").hidden = true;
  const h = curHash();
  // 찜 목록은 마이페이지로 이사했다 — 옛 #/saved 딥링크·북마크는 마이페이지로 보낸다.
  if (h.startsWith("#/saved")) { location.replace(`${APP_BASE}me.html`); return "saved"; }
  const v = $("#view");
  const name = h.startsWith("#/place/") ? "detail" : h.startsWith("#/map") ? "map" : h.startsWith("#/saves-log") ? "saves-log" : h.startsWith("#/compare") ? "compare" : h.startsWith("#/alerts") ? "alerts" : h.startsWith("#/taste") ? "taste" : h.startsWith("#/themes") ? "themes" : h.startsWith("#/region/") ? "region" : h.startsWith("#/theme/") ? "theme" : h.startsWith("#/list") ? "list" : "home";
  // 상단 내비·하단 탭바 활성 표시: 지역 페이지는 찾기(홈) 흐름이라 홈으로 묶는다.
  // 비교는 하단 탭바에 있고, 마이페이지는 별도 페이지(me.html)라 data-nav="me"가 없다.
  const navKey = name === "detail" || name === "list" || name === "region" ? "home" : name === "theme" ? "themes" : name;
  $$("[data-nav]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === navKey));
  document.body.dataset.view = name;
  if (name === "home") { v.innerHTML = homeView(); bindHome(); }
  else if (name === "themes") { v.innerHTML = themesView(); }
  else if (name === "region") {
    // GitHub Pages는 끝 ‘/’ 없는 주소를 301로 돌려보내며 Location에 한글을 원시 UTF-8로 넣는다 → 브라우저가 Latin-1로 읽어 “ê²½ê¸°”가 된다(t39 #45 감사). 되돌려 읽고 주소도 고친다.
    const [sd, sg] = h.slice(9).split("?")[0].split("/").filter(Boolean).map((x) => fixMojibake((() => { try { return decodeURIComponent(x); } catch { return x; } })()));
    const clean = `${APP_BASE}region/${encodeURIComponent(sd ?? "")}/${sg ? `${encodeURIComponent(sg)}/` : ""}`;
    if (sd && decodeURIComponent(location.pathname) !== decodeURIComponent(clean)) history.replaceState(history.state, "", clean + location.search);
    v.innerHTML = regionView(sd, sg); bindRegion(sd, sg);
  }
  else if (name === "theme") { const tk = decodeURIComponent(h.slice(8).split("?")[0]); v.innerHTML = themeView(tk); bindTheme(tk); }
  else if (name === "detail") { v.innerHTML = viewSkeleton(); v.innerHTML = await detailView(decodeURIComponent(h.slice(8).split("?")[0])); bindDetail(); }
  else if (name === "saves-log") { v.innerHTML = viewSkeleton(); v.innerHTML = await savesLogView(); }
  else if (name === "alerts") { v.innerHTML = await alertsView(); bindAlerts(); }
  else if (name === "compare") { v.innerHTML = await compareView(); bindCompare(); }
  // 내 취향 — 찜한 캠핑장으로 취향을 읽고 맞춤 추천 (taste.js 가 그림)
  else if (name === "taste") { v.innerHTML = window.CampTaste ? window.CampTaste.view() : `<div class="loading"></div>`; window.CampTaste?.bind(v); }
  else if (name === "list") { v.innerHTML = listView(); bindList(); }
  else { v.innerHTML = mapView(); bindMap(); }
  initDraggableRails(v);
  return name;
}
async function route() {
  // 첫 화면 요약(home.json)만 받은 상태에서 다른 화면(상세·목록·지도)으로 가면 목록을 기다린다(빈 화면 방지).
  if (S.partial) { $("#view").innerHTML = viewSkeleton(); await CATALOG_READY; }
  syncCompareBadge();
  const prev = lastRoute;
  if (prev === "home") S.homeScroll = scrollY;
  const ldsCardRect = _ldsCardRect; _ldsCardRect = null;
  const name = await render();
  lastRoute = name;
  if (name === "detail" && ldsCardRect && ldsCardRect.width) {
    const target = $("#view .detail");
    if (target) whenMotion(m => m.expandInPlace({ getBoundingClientRect: () => ldsCardRect }, () => {}, { target }));
  }
  S.cameFromApp = Boolean(prev);
  if (name === "home" && (prev === "detail" || prev === "theme" || prev === "themes")) scrollTo(0, S.homeScroll);
  else if (location.hash === "#cmt" || location.hash.startsWith("#cmt")) {
    setTimeout(() => {
      const el = $("#cmt");
      if (el) el.scrollIntoView({ behavior: "smooth" });
    }, 150);
  }
  else if (name !== prev || name === "detail" || name === "theme") scrollTo(0, 0);
  updateHeaderGlass();
  syncCardCommentsInDom();
}
addEventListener("popstate", route);
// 앱 안 링크(같은 APP_BASE의 화면 경로)는 새로고침 없이 pushState로 연다. 새 탭·수정 키·다른 페이지(/log/ 등)는 브라우저에 맡긴다.
const APP_ROUTE = /^(?:$|\?|list(?:[/?]|$)|map\/?$|themes\/?$|theme\/|region\/|compare\/?$|alerts\/?$|saves-log\/?$|taste\/?$|place\/)/;
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.("a[href]");
  if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(APP_BASE)) return;
  const rest = u.pathname.slice(APP_BASE.length) + u.search;
  if (!APP_ROUTE.test(rest)) return;
  e.preventDefault();
  nav(`#/${rest}${u.hash || ""}`);
});
// ── 바깥 링크를 기기에 맞는 화면으로(소유자 2026-10-20: 모바일에서 네이버 예약이 PC 화면으로 열려 잘림) ──────────
// 같은 글·장소라도 PC·모바일 주소가 다른 플랫폼(네이버 검색·블로그·카페·예약·지도·플레이스, 다음 카페·검색, 카카오 장소)은
// 누르는 순간 기기에 맞는 주소로 바꾼다. 고캠핑·관광공사·국립공원·캠핏·카카오맵 링크는 한 주소가 알아서 맞춰 열린다(확인 2026-10-20).
const IS_MOBILE = (() => { try { return /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (matchMedia("(pointer: coarse)").matches && matchMedia("(max-width: 1024px)").matches); } catch { return false; } })();
const MOBILE_HOST = { "search.naver.com": "m.search.naver.com", "blog.naver.com": "m.blog.naver.com", "cafe.naver.com": "m.cafe.naver.com", "booking.naver.com": "m.booking.naver.com", "cafe.daum.net": "m.cafe.daum.net", "search.daum.net": "m.search.daum.net", "www.youtube.com": "m.youtube.com" };
const PC_HOST = Object.fromEntries(Object.entries(MOBILE_HOST).map(([pc, m]) => [m, pc]));
function deviceUrl(href, mobile = IS_MOBILE) {
  let u; try { u = new URL(href); } catch { return href; }
  if (!/^https?:$/.test(u.protocol)) return href;
  const h = u.hostname.toLowerCase();
  if (mobile) {
    if (MOBILE_HOST[h]) { u.hostname = MOBILE_HOST[h]; return u.toString(); }
    // 네이버 지도: 장소 → 모바일 플레이스, 검색 → 모바일 지도 검색
    if (h === "map.naver.com") {
      const place = u.pathname.match(/\/(?:entry\/)?place\/(\d+)/);
      if (place) return `https://m.place.naver.com/place/${place[1]}/home`;
      const q = u.pathname.match(/\/p\/search\/([^/]+)/);
      if (q) return `https://m.map.naver.com/search2/search.naver?query=${q[1]}`;
      return `https://m.map.naver.com/`;
    }
    const kp = h === "place.map.kakao.com" && u.pathname.match(/^\/(\d+)/);
    if (kp) return `https://place.map.kakao.com/m/${kp[1]}`;
    return href;
  }
  if (PC_HOST[h]) { u.hostname = PC_HOST[h]; return u.toString(); }
  if (h === "m.place.naver.com" || h === "pcmap.place.naver.com") { const id = u.pathname.match(/\/(?:\w+\/)?(\d+)/); return id ? `https://map.naver.com/p/entry/place/${id[1]}` : href; }
  if (h === "m.map.naver.com") { const q = u.searchParams.get("query"); return q ? `https://map.naver.com/p/search/${encodeURIComponent(q)}` : "https://map.naver.com/"; }
  const km = h === "place.map.kakao.com" && u.pathname.match(/^\/m\/(\d+)/);
  if (km) return `https://place.map.kakao.com/${km[1]}`;
  return href;
}
// 모든 바깥 링크: 누르기(새 탭·가운데 클릭 포함) 직전에 주소를 바꾼다. 화면에 그린 HTML은 그대로 둔다.
const fitLink = (e) => {
  const a = e.target.closest?.("a[href^='http']");
  if (!a) return;
  const to = deviceUrl(a.href);
  if (to !== a.href) a.href = to;
};
addEventListener("click", fitLink, true);
addEventListener("auxclick", fitLink, true);
addEventListener("contextmenu", fitLink, true);
// 주변시설 사진을 누르면 원문 글을 연다(사진이 든 줄 자체는 지도 링크).
addEventListener("click", (e) => {
  const im = e.target.closest?.("img[data-open]");
  if (!im) return;
  e.preventDefault(); e.stopPropagation();
  window.open(deviceUrl(im.dataset.open), "_blank", "noopener");
}, true);
// 주변시설 ‘로드뷰’: 카카오 지도 JS SDK(도메인 제한 키, 무료 한도)의 로드뷰를 팝업으로. 키·SDK가 없으면 카카오맵 로드뷰 링크를 연다.
let kakaoSdk = null;
// 지도 공통: 카카오 지도 JS만 사용한다(국내 한정 콘텐츠는 국내 지도). SDK 로드 실패·시간 초과·키 없음이면
// 호출한 곳에서 지도 영역에 안내를 보여 주고, 다른 지도 엔진으로 바꾸지 않는다.
function loadKakao() {
  const key = document.querySelector('meta[name="kakao-js-key"]')?.content;
  if (!key) return Promise.reject(new Error("no key"));
  return (kakaoSdk ??= new Promise((ok, no) => {
    const fail = (why) => { clearTimeout(t); console.warn("[map] 카카오 지도 실패:", why); no(new Error(why)); };
    const t = setTimeout(() => fail("timeout"), 8000);
    const sc = document.createElement("script");
    sc.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=services`;
    sc.onload = () => window.kakao?.maps?.load ? window.kakao.maps.load(() => { clearTimeout(t); ok(window.kakao); }) : fail("sdk");
    sc.onerror = () => fail("sdk load error");
    document.head.append(sc);
  }));
}
// 마커 html(위치 기준점이 왼쪽 위)을 카카오 CustomOverlay로. center=true면 가운데 기준(묶음 원).
function kOverlay(kakao, map, lat, lng, html, { center = false, z = 0, onClick } = {}) {
  const el = document.createElement("div");
  el.className = "k-ov";
  if (!center) el.style.cssText = "position:relative;width:0;height:0";
  el.innerHTML = html;
  if (onClick) el.addEventListener("click", (e) => { e.stopPropagation(); onClick(); });
  const ov = new kakao.maps.CustomOverlay({ position: new kakao.maps.LatLng(lat, lng), content: el, xAnchor: center ? 0.5 : 0, yAnchor: center ? 0.5 : 0, zIndex: z, clickable: true });
  ov.setMap(map);
  return ov;
}
// 카카오 레벨(1 가까움~14 멀리) ↔ 지도 줌(대략 19-레벨)
const k2z = (lv) => 19 - lv, z2k = (z) => Math.max(1, Math.min(14, 19 - z));
/** 지도 탭 어댑터: drawMap 등은 이 공통 함수만 쓴다. */
function kakaoAdapter(kakao, el, opts) {
  const m = new kakao.maps.Map(el, { center: new kakao.maps.LatLng(...opts.center), level: z2k(opts.zoom) });
  m.setMinLevel?.(z2k(17)); m.setMaxLevel?.(z2k(6));
  m.setZoomable?.(true); // 확대·축소 버튼 없음(카드와 겹침, 소유자 2026-10-23) — 두 손가락·마우스 휠로
  let ovs = [];
  return {
    kind: "kakao", map: m,
    bounds(pad = 0) { const b = m.getBounds(), sw = b.getSouthWest(), ne = b.getNorthEast(); const dy = (ne.getLat() - sw.getLat()) * pad, dx = (ne.getLng() - sw.getLng()) * pad; return (lat, lng) => lat >= sw.getLat() - dy && lat <= ne.getLat() + dy && lng >= sw.getLng() - dx && lng <= ne.getLng() + dx; },
    zoom: () => k2z(m.getLevel()),
    point: (lat, lng) => m.getProjection().containerPointFromCoords(new kakao.maps.LatLng(lat, lng)),
    clear() { ovs.forEach((o) => o.setMap(null)); ovs = []; },
    add(lat, lng, html, { center, z, onClick } = {}) { ovs.push(kOverlay(kakao, m, lat, lng, html, { center, z, onClick })); },
    setView: (lat, lng, z) => { m.setLevel(z2k(z)); m.setCenter(new kakao.maps.LatLng(lat, lng)); },
    fit(pts, { maxZoom } = {}) { const b = new kakao.maps.LatLngBounds(); pts.forEach(([a, c]) => b.extend(new kakao.maps.LatLng(a, c))); m.setBounds(b, 30, 30, 30, 30); if (maxZoom && k2z(m.getLevel()) > maxZoom) m.setLevel(z2k(maxZoom)); },
    onMove: (f) => kakao.maps.event.addListener(m, "idle", f),
    onClick: (f) => kakao.maps.event.addListener(m, "click", f),
    remove() { this.clear(); el.innerHTML = ""; },
  };
}
async function openRoadview(lat, lng, name) {
  const link = `https://map.kakao.com/link/roadview/${lat},${lng}`;
  const dlg = document.createElement("dialog");
  dlg.className = "rv-modal";
  dlg.innerHTML = `<div class="rv-head"><b>${esc(name)}</b><span>로드뷰 · 실제 거리 모습(촬영 시점은 다를 수 있어요)</span><button type="button" class="w-modal-close" data-rv-close aria-label="닫기">${ic("close")}</button></div>
    <div class="rv-view" data-rv-view><p class="rv-msg">로드뷰를 불러오는 중…</p></div>
    <div class="rv-foot"><a class="w-btn-windy" href="${esc(link)}" target="_blank" rel="noopener">${ic("map")}카카오맵에서 크게 보기</a><button type="button" class="btn primary w-btn-close" data-rv-close>닫기</button></div>`;
  document.body.append(dlg);
  dlg.showModal();
  dlg.addEventListener("close", () => dlg.remove());
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-rv-close]")) dlg.close(); });
  const view = $("[data-rv-view]", dlg);
  try {
    const kakao = await loadKakao();
    const pos = new kakao.maps.LatLng(Number(lat), Number(lng));
    view.innerHTML = "";
    const rv = new kakao.maps.Roadview(view);
    new kakao.maps.RoadviewClient().getNearestPanoId(pos, 120, (panoId) => {
      if (panoId == null) { view.innerHTML = `<p class="rv-msg">이 장소 근처(120m)에는 로드뷰 사진이 없어요.</p>`; return; }
      rv.setPanoId(panoId, pos);
    });
  } catch {
    dlg.close();
    window.open(deviceUrl(link), "_blank", "noopener");
  }
}
addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-rv]");
  if (b) {
    e.preventDefault(); e.stopPropagation();
    const [lat, lng] = b.dataset.rv.split(",");
    openRoadview(lat, lng, b.dataset.rvName || "주변 장소");
    return;
  }
  const a = e.target.closest?.(".c-act-btn");
  if (a) {
    e.stopPropagation();
  }
}, true);
addEventListener("keydown", (e) => {
  const b = e.target.closest?.("[data-rv]");
  if (!b || (e.key !== "Enter" && e.key !== " ")) return;
  e.preventDefault(); b.click();
}, true);

// ── 시작 ────
// 상세 사진 묶음에서 깨진 사진: 그 칸을 빼고 남은 칸으로 격자를 다시 짠다(빈 회색 칸 금지).
addEventListener("error", (e) => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  // 메인 추천은 깨진 대표사진을 빈 칸이나 다른 장소의 사진으로 바꾸지 않는다.
  // 단일 사진 카드라면 해당 진열만 빼고, 검색 목록 자체는 계속 남긴다.
  if (im.closest(".car-single")) {
    const showcase = im.closest(".open-card, .review-pick, .tr-card");
    if (showcase) { showcase.remove(); return; }
  }
  // 후기 사진 원본이 막히면 검색 썸네일로 한 번 바꾼다
  const fb = PT_FB.get(im.getAttribute("src"));
  if (fb) { im.removeAttribute("srcset"); im.setAttribute("src", fb); return; }
  // 검색 썸네일이 사라졌으면 그 칸을 빼고, 후기 글 카드는 아이콘 자리로 둔다.
  const thumb = im.closest(".thumb-links a");
  if (thumb) { const box = thumb.parentElement; thumb.remove(); if (!box.children.length) { const sec = box.closest(".d-sec"); box.remove(); if (sec && !sec.querySelector(".thumb-links a, .visitor-sources a, .layout-links a, .visitor-gallery button, .layout-viewer")) sec.remove(); } return; }
  if (im.closest(".review-link-media")) { im.remove(); return; }
  if (im.parentElement?.classList.contains("nearby-place")) { im.parentElement.classList.remove("has-image"); im.outerHTML = `<span class="nearby-place-icon">${ic("pin")}</span>`; return; }
  const cell = im.closest(".gal-cell");
  if (!cell) return;
  DEAD.add(im.getAttribute("src"));
  const grid = cell.parentElement;
  cell.remove();
  const cells = $$(".gal-cell", grid);
  cells.forEach((x, i) => { x.dataset.gal = i; });
  grid.className = `gal-grid n${cells.length}`;
  if (!cells.length) grid.remove();
}, true);
// 첫 화면 필수 데이터: 시간 제한(15초)과 오류 화면. 실패하면 끝나지 않는 로딩 대신 안내와 다시 시도를 보여 준다.
const fetchJsonWithin = (url, ms = 15000) => {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  return fetch(url, { signal: ac.signal }).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).finally(() => clearTimeout(t));
};
function renderBootError() {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  $("#view").innerHTML = `<section class="boot-error" role="alert" style="box-sizing:border-box;max-width:440px;margin:15vh auto 0;padding:28px 20px;text-align:center;word-break:keep-all;line-height:1.6">
    <h2 style="margin:0 0 8px;font-size:1.15rem">캠핑장 정보를 불러오지 못했습니다</h2>
    <p style="margin:0 0 20px;opacity:.78">${offline ? "인터넷 연결이 끊겨 있습니다. 연결을 확인한 뒤 다시 시도해 주세요." : "일시적인 네트워크 문제일 수 있습니다. 잠시 후 다시 시도해 주세요."}</p>
    <button type="button" data-boot-retry style="min-height:44px;padding:0 22px;border-radius:12px;border:0;background:#0f8a5f;color:#fff;font:inherit;font-weight:700;cursor:pointer">다시 시도</button>
  </section>`;
  $("#view").querySelector("[data-boot-retry]")?.addEventListener("click", () => location.reload());
}
// ── 첫 화면 요약 → 전체 목록(지연) ────
// 홈 첫 진입에서 16MB 목록(campgrounds.lite.json)을 기다리지 않도록, 히어로 개수·오늘의 캠핑장·실시간 인기에
// 필요한 만큼만 담은 home.json(scripts/split-catalog.mjs가 배포 때 만든다)을 먼저 그린다. 목록은 첫 페인트 뒤에 받는다.
let CATALOG_PROMISE = null;
let markCatalogReady = null;
const CATALOG_READY = new Promise((r) => (markCatalogReady = r));
const isHomeHash = (h) => !/^#\/(place|map|saves-log|compare|alerts|taste|themes|region|theme|list)/.test(h) && !/[?&]p=/.test(h);
const nextPaint = () => new Promise((res) => { let done = false; const fin = () => { if (!done) { done = true; res(); } }; setTimeout(fin, 120); try { requestAnimationFrame(() => requestAnimationFrame(fin)); } catch { setTimeout(fin, 0); } });
function applyHomeFeed(feed) {
  const pool = Array.isArray(feed?.pool) ? feed.pool : [];
  if (!pool.length) return false;
  HOME_COUNTS = feed.counts ?? null;
  if (Number.isFinite(feed.floor)) showcaseFloor = feed.floor;
  S.camps = pool;
  S.photos = feed.photos ?? {};
  S.cards = {};
  S.byId = new Map(pool.map((c) => [String(c.id), c]));
  S.partial = true;
  return true;
}
function loadCatalog() {
  return Promise.all([
    // 가벼운 판(campgrounds.lite.json, scripts/split-catalog.mjs)이 있으면 그것을, 없으면 원본을 받는다.
    // 4G(1.5Mbps)에서 가벼운 판(gzip 2.5MB)이 15초를 넘나들어 목록 전체가 실패했었다 — 배경 요청으로 넉넉히 기다린다.
    fetchJsonWithin(`${DATA}campgrounds.lite.json`, 30000).catch(() => null).then((j) => (j?.camps ? (CATX.v = j.v, CATX.n = j.n, j.camps) : fetchJsonWithin(`${DATA}campgrounds.json`, 30000))).catch(() => null),
    fetch(`${DATA}photos.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    fetch(`${DATA}openings.json`).then((r) => (r.ok ? r.json() : { items: [] })).catch(() => ({ items: [] })),
    fetch(`${MEDIA}cards/index.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    fetch(new URL(`${MOD_ROOT}conditions/forecast.json`, import.meta.url).href, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`${DATA}entity-quality.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]).then(([camps, photos, openings, cards, fcast, entityQuality]) => ({ camps, photos, openings, cards, fcast, entityQuality }));
}
// 목록·캐시가 도착했을 때의 화면 상태를 한 곳에서 채운다(일반 부팅과 상세 직접 진입 뒤 갱신이 같은 결과를 쓰게).
function applyCatalogState({ camps, photos, openings, cards, fcast, entityQuality } = {}) {
  if (!Array.isArray(camps) || !camps.length) return false;
  // 목록이 왔으니 개수는 카탈로그에서 직접 센다(요약과 같은 값).
  HOME_COUNTS = null;
  S.partial = false;
  S.camps = camps.filter((c) => c.status !== "폐업");
  for (const c of S.camps) if (entityQuality?.[String(c.id)]) c.quality = { ...(c.quality ?? {}), ...entityQuality[String(c.id)] };
  for (const c of S.camps) { cleanCampTel(c); cleanCampFee(c); } // 표시층 정리(원본 파일은 그대로)
  S.fc = fcast;
  S.byId = new Map(S.camps.map((c) => [String(c.id), c]));
  // 중복 등록을 합친 곳(c.mg = 합쳐진 id): 예전 링크·찜도 남은 곳으로 이어 준다(QA 2026-10-21).
  for (const c of S.camps) for (const old of c.mg ?? []) if (!S.byId.has(String(old))) S.byId.set(String(old), c);
  { const fix = (a) => [...new Set(a.map((x) => String(S.byId.get(String(x))?.id ?? x)))]; S.saved = fix(S.saved); S.pick = fix(S.pick); }
  S.photos = photos;
  S.cards = cards?.camps ?? {};
  mergeOpenings(openings);
  S.saved = S.saved.filter((id) => S.byId.has(id));
  return true;
}
// 캠핑장마다 ‘가장 가까운 앞으로의’ 오픈 하나(t39 #45 감사: 뒤 항목이 덮어써 10.28 대신 11.4가 보이던 문제). 접수 마감은 다른 항목이 없을 때만.
function mergeOpenings(openings) {
  const now = Date.now(), better = (o, cur) => {
    if (!cur) return true;
    const fut = (x) => x.kind !== "접수 마감" && Date.parse(x.at) >= now;
    if (fut(o) !== fut(cur)) return fut(o);
    return fut(o) ? Date.parse(o.at) < Date.parse(cur.at) : false;
  };
  for (const o of openings?.items ?? []) { const id = String(o.id); if (better(o, S.openings.get(id))) S.openings.set(id, o); }
}
// ── 상세 직접 진입(place/{id}) ────
// 16MB 목록(campgrounds.lite.json)을 다 받은 뒤에야 그리던 상세 화면(4G 39초)을, 이 캠핑장 한 곳의
// 원본 행(catx/{샤드}.json)과 개별 상세(camps/{id}.json)만으로 먼저 그린다. 목록은 그린 뒤에 받아,
// 도착했을 때 같은 상세에 머물러 있으면 한 번 더 그려 주변 캠핑장·사진·예보를 채운다.
const detailHashId = (h) => { const m = /^#\/place\/([^/?#]+)/.exec(h); if (!m) return null; try { return decodeURIComponent(m[1]); } catch { return m[1]; } };
async function readCatalogHead() {
  // 샤드 수 n과 캐시 키 v는 목록 파일의 머리({"v":…,"n":64)에만 있다 — 그 앞부분만 읽고 스트림을 끊는다.
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), 6000);
  try {
    const r = await fetch(`${DATA}campgrounds.lite.json`, { signal: ac.signal });
    if (!r.ok || !r.body) return null;
    const rd = r.body.getReader(), dec = new TextDecoder(); let s = "";
    try {
      while (s.length < 512) {
        const { value, done } = await rd.read(); if (done) break;
        s += dec.decode(value, { stream: true });
        const m = /^\s*\{\s*"v"\s*:\s*"([^"]*)"\s*,\s*"n"\s*:\s*(\d+)/.exec(s);
        if (m) return { v: m[1], n: Number(m[2]) };
      }
      return null;
    } finally { rd.cancel().catch(() => {}); }
  } catch { return null; } finally { clearTimeout(t); ac.abort(); }
}
async function loadDirectCamp(id) {
  // 개별 상세 JSON(camps/{id}.json)과 상세 글 점검 자원은 id만 알면 바로 요청할 수 있다 — 샤드 머리를 기다리지 않고 함께 보낸다.
  PRE_DETAIL.id = String(id);
  PRE_DETAIL.p = fetch(`${DATA}camps/${encodeURIComponent(id)}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  textReview ??= import(new URL(`${MOD_ROOT}context/text-review.js`, import.meta.url).href).catch(() => null);
  textCommonP ??= fetch(new URL(`${MOD_ROOT}context/text-common.json`, import.meta.url)).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const head = await readCatalogHead();
  if (!head?.n) return null;
  CATX.v = head.v; CATX.n = head.n;
  const [shard, openings, eq] = await Promise.all([
    loadShard(shardOf(id)),
    fetch(`${DATA}openings.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch(`${DATA}entity-quality.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  const raw = shard?.[id];
  if (!raw) return null;
  const c = { ...raw }; // 샤드 원본은 캐시에 다시 쓰이므로 사본을 쓴다(화면 계산 캐시 c._…가 원본을 더럽히지 않게)
  if (eq?.[String(c.id)]) c.quality = { ...(c.quality ?? {}), ...eq[String(c.id)] };
  cleanCampTel(c); cleanCampFee(c);
  Object.defineProperty(c, "__full", { value: true, enumerable: false });
  return { c, openings };
}
// 전체 목록이 도착했을 때: 같은 상세에 머물러 있으면 그 자리에서 다시 그려 주변 캠핑장·사진을 채운다(스크롤 유지).
async function refreshDetailIfCurrent(id) {
  if (detailHashId(curHash()) !== String(id) || document.body.dataset.view !== "detail") return;
  if (document.querySelector("dialog[open]")) return; // 사용자가 띄운 창이 있으면 건드리지 않는다
  S.reviewCtx = null; // 상세 글 점검 문맥(동일 지역 다른 캠핑장 이름)은 전체 목록으로 다시 만든다
  S.detailCache.delete(String(id));
  await ensureFull([String(id)]);
  const v = $("#view"); if (!v || detailHashId(curHash()) !== String(id)) return;
  const y = scrollY;
  while (cleanup.length) cleanup.pop()();
  TIPS.clear(); $("#pop").hidden = true;
  v.innerHTML = await detailView(String(id));
  bindDetail();
  initDraggableRails(v);
  syncCardCommentsInDom();
  scrollTo(0, y);
}
function startWatchers() {
  // 카드가 새로 렌더링될 때 댓글을 감지해 동기화한다.
  new MutationObserver((mutations) => {
    let hasNewCards = false;
    for (const m of mutations) {
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && (n.dataset?.cardCmt || n.querySelector?.("[data-card-cmt]"))) {
          hasNewCards = true; break;
        }
      }
      if (hasNewCards) break;
    }
    if (hasNewCards) syncCardCommentsInDom();
  }).observe($("#view") || document.body, { childList: true, subtree: true });
  // 첫 화면을 그린 뒤 한가할 때(최대 2초 뒤) 보이는 카드 샤드 미리 받기를 켠다.
  onIdle(watchIdlePrefetch);
  /* §32-7 당기면 새로고침 (html 자체를 움직여 고정 도크·탭바가 어긋나지 않는다) */
  whenMotion(m => { const de = document.documentElement; if (de.__ldsPullBound) return; de.setAttribute("data-lds-pull", "64"); m.bindPull(de, { content: de, threshold: 64, onRefresh: () => location.reload() }); });
}
(async function boot() {
  $("#view").innerHTML = viewSkeleton();
  const configReady = ensureSupabaseConfig();
  // 홈으로 들어왔으면 요약(home.json)으로 히어로·오늘의 캠핑장·실시간 인기를 먼저 그린다. 다른 화면은 목록을 받은 뒤 한 번에 그린다.
  let previewed = false;
  const directId = detailHashId(curHash());
  if (directId) {
    const early = await loadDirectCamp(directId).catch(() => null);
    if (early) {
      // 이 캠핑장 한 곳만으로 먼저 그린다(요약 home.json과 같은 방식). 목록은 첫 화면 대역폭을 뺏지 않도록 그린 뒤에 받는다(S.partial).
      S.partial = true;
      S.camps = [early.c];
      S.byId = new Map([[String(early.c.id), early.c]]);
      S.photos = {}; S.cards = {}; S.fc = null;
      mergeOpenings(early.openings);
      // 권리자 요청으로 내린 사진·글(takedowns.json)과 운영자 확인 캠핑장(operator-verified.json) — export-operator-submissions.mjs. 늦게 와도 된다.
      fetch(`${DATA}takedowns.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { for (const it of j?.items ?? []) { TAKEN.add(it.url); DEAD.add(photoUrl(it.url)); } }).catch(() => {});
      fetch(`${DATA}operator-verified.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { for (const id of j?.cids ?? []) OP_VERIFIED.add(String(id)); }).catch(() => {});
      syncCompareBadge();
      // 계정 좋아요를 기다리지 않고 이 기기 찜으로 먼저 그린 뒤, 도착하는 대로 합친다.
      lastRoute = await render();
      scrollTo(0, 0);
      initCommentsCache();
      bindCardCommentEvents();
      bindCommentImageEvents();
      const likesLoad = mergeAccountLikes();
      likesLoad.then((ok) => { if (ok === "changed" && curHash().startsWith("#/compare")) route(); });
      flushPendingSaveLogs();
      startWatchers();
      CATALOG_PROMISE = loadCatalog().catch(() => null);
      CATALOG_PROMISE.then(async (full) => {
        if (!applyCatalogState(full)) { markCatalogReady(); return; }
        markCatalogReady();
        mergeAccountLikes(); // 나머지 캠핑장의 계정 좋아요도 이 기기 찜에 합친다
        await refreshDetailIfCurrent(early.c.id);
      });
      return;
    }
  }
  if (isHomeHash(curHash())) {
    const feed = await fetchJsonWithin(`${DATA}home.json`, 8000).catch(() => null);
    previewed = applyHomeFeed(feed);
    if (previewed) {
      $("#view").innerHTML = homePreview();
      document.body.dataset.view = "home";
      $$("[data-nav]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === "home"));
      bindHome({ preview: true });
      updateHeaderGlass();
      // 첫 화면을 실제로 그린 뒤에 목록을 받는다 — 다운로드·파싱이 첫 페인트를 막지 않는다.
      await nextPaint();
    }
  }
  CATALOG_PROMISE = loadCatalog().catch(() => null);
  const full = (await CATALOG_PROMISE) ?? {};
  // 권리자 요청으로 내린 사진·글(takedowns.json)과 운영자 확인 캠핑장(operator-verified.json) — export-operator-submissions.mjs. 늦게 와도 된다.
  fetch(`${DATA}takedowns.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { for (const it of j?.items ?? []) { TAKEN.add(it.url); DEAD.add(photoUrl(it.url)); } }).catch(() => {});
  fetch(`${DATA}operator-verified.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { for (const id of j?.cids ?? []) OP_VERIFIED.add(String(id)); }).catch(() => {});
  if (!applyCatalogState(full)) {
    markCatalogReady();
    // 요약을 먼저 그렸으면 그 화면은 남기고 아래에만 다시 시도 안내를 보인다.
    const wait = previewed ? $(".home-feed-wait") : null;
    if (wait) {
      wait.innerHTML = `<div style="padding:28px 20px;text-align:center;line-height:1.6"><b style="display:block;margin-bottom:6px">캠핑장 목록을 불러오지 못했습니다</b><span style="opacity:.75;font-size:.92em">잠시 후 다시 시도해 주세요.</span><div style="margin-top:14px"><button type="button" data-boot-retry style="min-height:44px;padding:0 22px;border-radius:12px;border:0;background:#0f8a5f;color:#fff;font:inherit;font-weight:700;cursor:pointer">다시 시도</button></div></div>`;
      wait.querySelector("[data-boot-retry]")?.addEventListener("click", () => location.reload());
      return;
    }
    renderBootError(); return;
  }
  await configReady;
  initCommentsCache();
  bindCardCommentEvents();
  bindCommentImageEvents();
  // 이 기기 찜으로 먼저 그리고, 계정 좋아요는 1.5초까지만 기다려 합친다. 늦으면 이 기기 찜으로 먼저 그리고,
  // 계정 좋아요가 오면 하트·비교 화면을 맞춘다.
  const likesLoad = mergeAccountLikes();
  await Promise.race([likesLoad, new Promise((r) => setTimeout(r, 1500))]);
  likesLoad.then((ok) => { if (ok === "changed" && curHash().startsWith("#/compare")) route(); });
  flushPendingSaveLogs();
  // 목록·댓글·찜 준비가 끝났다 — 요약 화면에서 다른 화면으로 먼저 들어온 요청을 이제 풀어 준다.
  markCatalogReady();
  // 이전 주소(#c=1554)도 새 상세 주소로 보정해 공유 링크를 깨지 않는다.
  syncCompareBadge(); updateHeaderGlass();
  // 요약 화면을 먼저 띄웠으면 보던 스크롤을 그대로 두고 목록 화면으로 다시 그린다.
  if (previewed) { S.homeScroll = scrollY; lastRoute = "home"; }
  route();
  startWatchers();
})();
