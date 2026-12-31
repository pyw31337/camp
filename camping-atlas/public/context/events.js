/* LDS §30 공통 컨트롤(시스템 select·alert/confirm/prompt 대체) 로드 */
(function(){try{var b="https://pyw31337.github.io/lets-sdk/",v="?v=20261218c";if(!document.querySelector('link[href*="/lets-sdk/css/lds-controls.css"]')){var l=document.createElement("link");l.rel="stylesheet";l.href=b+"css/lds-controls.css"+v;document.head.appendChild(l);}if(!document.querySelector('script[src*="/lets-sdk/js/lds-controls.js"]')){var s=document.createElement("script");s.src=b+"js/lds-controls.js"+v;s.defer=true;document.head.appendChild(s);}}catch(e){}})();
// 상세 화면 ‘주변 축제·행사’ 포스터 카드 — ./events.json(파이프라인 sync-culture-events.mjs)을 읽어 그린다.
// 원천: CultureFlow(공연·전시·축제 모음) + 한국관광공사 TourAPI 축제. 포스터는 원래 주소를 그대로 쓰고(저장하지 않음)
// 카드마다 캠핑장에서의 거리를 붙이고 카드 전체가 원문 링크다. 자료가 없거나 실패하면 칸을 숨긴 채 둔다.
// 2026-10-21 소유자: 거리·기간을 셀렉트 2개로 고르고, 기본은 5km·7일에서 결과가 없으면 10km·10일 → 20km·30일 → 30km·45일로 넓힌다.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DOW = ["일", "월", "화", "수", "목", "금", "토"];
const md = (iso) => { const [, m, d] = String(iso).split("-"); const w = DOW[new Date(`${iso}T00:00:00Z`).getUTCDay()]; return `${Number(m)}/${Number(d)}(${w})`; };
const km = (v) => (v < 1 ? `${Math.round(v * 100) * 10}m` : `${Number(v).toFixed(1).replace(/\.0$/, "")}km`);
const kstToday = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dday = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
let cache = null;
const load = () => (cache ??= fetch(new URL("./events.json", import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null));

/** 다가오는 토·일(오늘이 토·일이면 이번 주) */
export function weekendOf(today) {
  const w = new Date(`${today}T00:00:00Z`).getUTCDay();
  const sat = w === 0 ? addDays(today, -1) : addDays(today, (6 - w + 7) % 7);
  return { sat, sun: addDays(sat, 1) };
}
/** 한 캠핑장의 카드 자료 [{id, km, e, state, weekend}] — 끝난 행사는 뺀다 */
export function eventsFor(data, id, today = kstToday()) {
  const rows = data?.camps?.[id] ?? [];
  const wk = weekendOf(today);
  return rows.map(([eid, d]) => ({ id: eid, km: d, e: data.ev?.[eid] })).filter((x) => x.e && x.e.e >= today)
    .map((x) => ({ ...x, state: x.e.s <= today ? "ongoing" : "upcoming", weekend: x.e.s <= wk.sun && x.e.e >= wk.sat }));
}
/** 거리·기간 단계(자동 확장 순서) */
export const RANGES = [[5, 7], [10, 10], [20, 30], [30, 45]];
export const KM_OPTS = [5, 10, 20, 30];
export const DAY_OPTS = [7, 10, 20, 30, 45];
/** km 안·오늘부터 days일 안에 시작(또는 진행 중)인 행사만 */
export const inRange = (list, kmMax, days, today = kstToday()) => list.filter((x) => x.km <= kmMax && x.e.s <= addDays(today, days));
/** 결과가 하나 이상 나오는 가장 좁은 단계. 기본 범위가 비어 있을 때만 자동으로 넓힌다. */
export function autoRange(list, today = kstToday()) {
  const hits = RANGES.map(([k, d]) => [k, d, inRange(list, k, d, today)]);
  const first = hits.find(([, , rows]) => rows.length);
  if (!first) return RANGES.at(-1);
  // 가장 가까운 범위에 포스터 없는 행사만 있으면, 포스터가 있는 다음
  // 범위까지 자동 확장한다. 행사 자체는 보존하되 상세에서 포스터를
  // 우선 보여 주기 위한 표시 규칙이다.
  if (!first[2].some((x) => x.e?.img || x.e?.img2)) {
    const posterRange = hits.find(([, , rows]) => rows.some((x) => x.e?.img || x.e?.img2));
    if (posterRange) return posterRange.slice(0, 2);
  }
  return first.slice(0, 2);
}
const MAP_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true"><path d="M0 0h16v16H0z" fill="none"/><path fill="currentColor" d="M6 2.09c.133.008.266.042.388.103L9.598 3.8a1 1 0 0 0 .402.104V13.91a1 1 0 0 1-.388-.102L6.402 12.2A1 1 0 0 0 6 12.096zm7.629.459A1 1 0 0 1 15 3.477v7.98a1 1 0 0 1-.653.938L11 13.63V3.6zM5 12.4l-2.629 1.05A1 1 0 0 1 1 12.523v-7.98a1 1 0 0 1 .653-.939L5 2.37z"/></svg>`;
const STYLE = `.ev-sec .ev-tabs{display:flex;align-items:center;gap:16px;margin:0 0 16px;padding:0;background:transparent;border:none;border-bottom:1px solid var(--line,#e2e8f0);border-radius:0;width:100%}
.ev-sec .ev-tabs button{height:40px;padding:0 4px;border-radius:0;border:none;border-bottom:3px solid transparent;margin-bottom:-1px;background:transparent;color:var(--ink-2,#64748b);font:inherit;font-size:.9rem;font-weight:700;cursor:pointer;transition:color var(--dur-fast,.18s) var(--ease-smooth,ease),border-color var(--dur-fast,.18s) var(--ease-smooth,ease)}
.ev-sec .ev-tabs button:hover{color:var(--ink,#101414);background:transparent}
.ev-sec .ev-tabs button[aria-pressed="true"],.ev-sec .ev-tabs button:focus-visible{background:transparent;color:var(--ink,#101414);font-weight:850;border-bottom-color:var(--ink,#101414);box-shadow:none;outline:none}
.ev-sec .ev-tabs i{font-style:normal;opacity:.75;margin-left:3px}
.ev-rail{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:14px}
.ev-card{position:relative;display:flex;flex-direction:column;min-width:0;overflow:hidden;border:1px solid var(--line,#e5e5e5);border-radius:16px;background:var(--paper,#fff);transition:transform .2s,box-shadow .2s}
.ev-card:hover{transform:translateY(-2px);box-shadow:var(--shadow,0 6px 20px rgba(0,0,0,.08))}
.ev-card[hidden]{display:none}
.ev-poster{position:relative;display:block;aspect-ratio:3/4;overflow:hidden;background:var(--soft,#f2f2f2)}
.ev-poster img{width:100%;height:100%;object-fit:cover;display:block}
.ev-poster.noimg{display:grid;place-items:center;background:linear-gradient(160deg,var(--soft,#f2f2f2),var(--paper,#fff))}
.ev-poster.noimg span{padding:14px;text-align:center;font-weight:850;font-size:1rem;line-height:1.35;color:var(--ink-2,#333);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.ev-badges{position:absolute;left:8px;top:8px;right:8px;display:flex;gap:4px;flex-wrap:wrap;pointer-events:none}
.ev-badges b{padding:3px 8px;border-radius:999px;font-size:max(12px, .75rem);font-weight:850;line-height:1.3;background:rgba(17,17,17,.72);color:#fff;backdrop-filter:blur(4px)}
.ev-badges b.on{background:#12a150}.ev-badges b.wk{background:var(--accent,#e8590c)}
.ev-dist{position:absolute;right:8px;bottom:8px;padding:3px 8px;border-radius:999px;font-size:max(12px, .75rem);font-weight:800;background:rgba(255,255,255,.92);color:#222}
.ev-body{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;gap:2px;padding:10px 12px 12px;min-width:0;flex:1}
.ev-kind{color:var(--accent,#e8590c);font-size:max(12px, .75rem);font-weight:850;line-height:1.2}
.ev-body h3{margin:2px 0 0;font-size:.92rem;line-height:1.3;font-weight:850;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:0}
.ev-meta{margin:2px 0 0;color:var(--ink-3,#666);font-size:max(12px, .75rem);line-height:1.35}
.ev-desc{margin:3px 0 0;color:var(--ink-2,#333);font-size:max(12px, .76rem);line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.ev-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto;padding-top:8px}
.ev-acts a{display:inline-flex;align-items:center;height:28px;padding:0 10px;border-radius:999px;background:var(--soft,#f2f2f2);color:var(--ink-2,#333);font-size:max(12px, .75rem);font-weight:800;text-decoration:none}
.ev-acts a.main{background:var(--ink,#111);color:var(--paper,#fff)}
.ev-more{margin:12px auto 0;display:block;height:36px;padding:0 16px;border-radius:999px;border:1px solid var(--line,#e5e5e5);background:var(--paper,#fff);font:inherit;font-size:.8rem;font-weight:800;cursor:pointer}
.ev-hit{position:absolute;inset:0;z-index:1;border-radius:inherit}
.ev-hit:focus-visible{outline:2px solid var(--accent,#e8590c);outline-offset:2px}
.ev-kindrow{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:0;line-height:1}
.ev-map{position:relative;z-index:2;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:999px;background:var(--soft,#f2f2f2);color:var(--ink-2,#333);font-size:12px;text-decoration:none}
.ev-map:hover{background:var(--ink,#111);color:var(--paper,#fff)}
.ev-filters{display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:100%}
.ev-filters .lds-pick{max-width:100%!important;min-width:0}
.ev-filters .lds-pick__v{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ev-filters select{height:32px;padding:0 28px 0 12px;border:1px solid var(--line,#e5e5e5);border-radius:999px;background:var(--paper,#fff) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23666' stroke-width='1.6'/%3E%3C/svg%3E") no-repeat right 11px center;appearance:none;color:var(--ink,#111);font:inherit;font-size:.8rem;font-weight:800;cursor:pointer}
.ev-credit{position:absolute;left:8px;bottom:8px;max-width:calc(100% - 78px);padding:3px 7px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font-size:max(12px, .66rem);font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.ev-empty{margin:4px 0 0;padding:18px;border-radius:14px;background:var(--soft,#f2f2f2);color:var(--ink-3,#666);font-size:.84rem;text-align:center}
@media (max-width:720px){.ev-rail{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:12px;margin:0;padding:2px 2px 10px;scrollbar-width:none;overscroll-behavior-x:contain}
.ev-rail::-webkit-scrollbar{display:none}.ev-card{flex:0 0 min(64vw,240px);scroll-snap-align:start}.ev-card:hover{transform:none}.ev-more{display:none}}`;

/** 실제 포스터·사진이 있는지(CultureFlow 공통 대체 그림은 없는 것으로 친다) — 있는 행사를 앞에 */
const poster0 = (e) => [e.img, e.img2].some((u) => u && !/\/images\/fallbacks\//.test(u));
function poster(x, i = 0) {
  const e = x.e;
  const fallback = `<span>${esc(e.t)}</span>`;
  // 포스터가 깨지면 원출처 이미지(img2)로 한 번, 그래도 안 되면 제목 카드로 바꾼다.
  const onerr = `if(this.dataset.alt){this.src=this.dataset.alt;this.removeAttribute('data-alt')}else{const p=this.parentNode;p.classList.add('noimg');p.insertAdjacentHTML('afterbegin',this.dataset.fb);this.remove()}`;
  const src = e.img || e.img2;
  const img = src
    ? `<img src="${esc(src)}" alt="${esc(e.iv ? `${e.v || e.t} 장소 사진` : `${e.t} 포스터`)}" loading="${i < 8 ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer"${e.img && e.img2 && e.img2 !== e.img ? ` data-alt="${esc(e.img2)}"` : ""} data-fb="${esc(fallback)}" onerror="${esc(onerr)}">`
    : fallback;
  return img;
}
function card(x, today, i) {
  const e = x.e;
  // 원문 주소가 없으면(국가유산청 행사 일부 — API에 상세 주소가 없다) ‘행사명 + 장소’ 검색으로 연결한다.
  const href = e.cf || (/^https?:\/\/(www\.)?(khs|cha)\.go\.kr\/?(main\.html?)?$/i.test(e.u || "") ? "" : e.u) || `https://search.naver.com/search.naver?query=${encodeURIComponent(`${e.t} ${e.v || ""}`.trim())}`;
  const badges = [x.state === "ongoing" ? `<b class="on">진행 중</b>` : `<b>예정 · D-${dday(today, e.s)}</b>`, x.weekend ? `<b class="wk">이번 주말</b>` : ""].join("");
  const period = e.e && e.e !== e.s ? `${md(e.s)} ~ ${md(e.e)}` : md(e.s);
  const place = e.v || (e.a ? e.a.split(/\s+/).slice(0, 3).join(" ") : "");
  // 카드 전체가 원문 링크(CultureFlow 우선, 없으면 원출처). ‘자세히 보기’ 버튼은 두지 않는다. 지도는 종류 줄 오른쪽 끝 아이콘.
  const map = e.a || e.v ? `<a class="ev-map" href="https://map.kakao.com/link/search/${encodeURIComponent(e.v || e.a)}" target="_blank" rel="noopener" aria-label="${esc(e.t)} 지도" title="지도">${MAP_SVG}</a>` : "";
  return `<article class="ev-card" data-state="${x.state}" data-kind="${esc(e.k)}">
  ${href ? `<a class="ev-hit" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(e.t)} ${/search\.naver\.com/.test(href) ? "검색해서 보기" : "원문 보기"}"></a>` : ""}
  <div class="ev-poster${e.img || e.img2 ? "" : " noimg"}">${poster(x, i)}<div class="ev-badges">${badges}</div><span class="ev-dist">${esc(km(x.km))}</span>${e.iv ? `<span class="ev-credit" title="포스터가 없어 행사 장소의 관광공사 사진을 보여 줍니다">장소 사진 · 한국관광공사</span>` : ""}</div>
  <div class="ev-body"><div class="ev-kindrow"><span class="ev-kind">${esc(e.k)}</span>${map}</div><h3>${esc(e.t)}</h3>
  <span class="ev-meta">${esc(period)}${place ? `<br>${esc(place)}` : ""} · 캠핑장에서 ${esc(km(x.km))}${e.p ? ` · ${esc(e.p)}` : ""}${e.tel ? `<br>문의 ${esc(e.tel)}` : ""}</span>
  ${e.d ? `<p class="ev-desc">${esc(e.d)}</p>` : ""}</div></article>`;
}
/** opt: { km, days } — 없으면 자료 전체(30km·45일) — 가장 가까운 거리(최단 거리) 오름차순 정렬 */
export function render(data, id, today = kstToday(), opt = null) {
  const all = eventsFor(data, id, today);
  if (!all.length) return "";
  const list = (opt ? inRange(all, opt.km, opt.days, today) : [...all])
    // 포스터가 있는 행사를 먼저 보여 주고, 같은 상태에서는 거리순을 유지한다.
    // 포스터 없는 행사를 숨기지는 않아 행사 정보 자체가 사라지지 않는다.
    .sort((a, b) => Number(!poster0(a.e)) - Number(!poster0(b.e)) || a.km - b.km || (a.state === "ongoing" ? 0 : 1) - (b.state === "ongoing" ? 0 : 1) || a.e.s.localeCompare(b.e.s));
  if (!list.length) return `<p class="ev-empty">${opt.km}km 안·${opt.days}일 이내에는 행사가 없어요. 거리나 기간을 넓혀 보세요.</p>`;
  const on = list.filter((x) => x.state === "ongoing").length;
  const tabs = [["all", "전체", list.length], ["ongoing", "진행 중", on], ["upcoming", "예정", list.length - on]].filter(([, , n]) => n);
  return `${tabs.length > 2 ? `<div class="ev-tabs" role="group" aria-label="행사 상태">${tabs.map(([k, l, n], i) => `<button type="button" data-ev-tab="${k}" aria-pressed="${i === 0}">${l}<i>${n}</i></button>`).join("")}</div>` : ""}
<div class="ev-rail">${list.map((x, i) => card(x, today, i)).join("")}</div>`;
}
// 카드 수는 context/cgrid.js 규칙(태블릿부터 여러 단 · 줄이 꽉 차는 개수 · 더보기)을 따른다.
async function bind(el) {
  const grid = el.querySelector(".ev-rail");
  if (!grid) return;
  const cg = await import("./cgrid.js");
  let filter = "all";
  const hit = (c) => filter === "all" || c.dataset.state === filter;
  cg.setup(grid, { filter: hit });
  // 사파리(iOS 포함)는 가로로 넘기는 칸 안의 loading="lazy" 사진을 끝내 받지 않는 경우가 있다.
  // 앞 8장은 바로 받고, 나머지는 칸이 화면 가까이 오면 바로 받도록 바꾼다.
  const lazy = [...grid.querySelectorAll('img[loading="lazy"]')];
  if (lazy.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.loading = "eager"; io.unobserve(x.target); } }), { rootMargin: "400px" });
    lazy.forEach((im) => io.observe(im));
  }
  el.querySelectorAll("[data-ev-tab]").forEach((b) => b.addEventListener("click", () => {
    filter = b.dataset.evTab;
    el.querySelectorAll("[data-ev-tab]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    cg.setFilter(grid, hit);
  }));
}
/** el: <section data-events> (안에 [data-events-body]가 있으면 거기에 그린다). 제목 줄의 .sec-note 자리에 거리·기간 셀렉트를 둔다. */
export async function mount(el, camp) {
  const data = await load();
  const id = String(camp?.id ?? "");
  const today = kstToday();
  const all = eventsFor(data, id, today);
  if (!all.length) {
    el.hidden = false;
    const body = el.querySelector("[data-events-body]") ?? el;
    body.innerHTML = '<p class="muted" style="padding: 24px 0; color: var(--ink-3); text-align: center; font-size: .88rem;">가까운 30km 안에 예정된 축제·행사가 없습니다.</p>';
    return;
  }
  el.hidden = false;
  if (!document.getElementById("ev-style")) { const s = document.createElement("style"); s.id = "ev-style"; s.textContent = STYLE; document.head.append(s); }
  let [kmMax, days] = autoRange(all, today);
  const body = el.querySelector("[data-events-body]") ?? el;
  const note = el.querySelector(".sec-head .sec-note");
  const opts = (vals, cur, unit) => vals.map((v) => `<option value="${v}"${v === cur ? " selected" : ""}>${v}${unit}</option>`).join("");
  const filters = document.createElement("span");
  filters.className = "ev-filters";
  const paint = () => {
    filters.innerHTML = `<select data-ev-km aria-label="거리">${opts(KM_OPTS, kmMax, "km 안")}</select><select data-ev-days aria-label="기간">${opts(DAY_OPTS, days, "일 이내")}</select>`;
  };
  paint();
  if (note) note.replaceWith(filters); else el.querySelector(".sec-head")?.append(filters);
  const draw = async () => { body.innerHTML = render(data, id, today, { km: kmMax, days }); await bind(body); };
  filters.addEventListener("change", (e) => {
    if (e.target.matches("[data-ev-km]")) kmMax = Number(e.target.value);
    if (e.target.matches("[data-ev-days]")) days = Number(e.target.value);
    draw();
  });
  await draw();
  el.hidden = false;
}
