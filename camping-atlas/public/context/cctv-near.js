// t70: 캠핑장 상세 ‘주변 CCTV’ — 반경 5km 안 렛츠뷰 CCTV(lets 원장 실측 camp↔cctv 5km와 같은 기준).
// 데이터: /camp/data/nearby-cctv/index.json · cameras.json · {shard}.json (scripts/build-camp-ledger.mjs 생성).
// 링크는 렛츠뷰 캐노니컬 주소 cctv/?cctv={id}, 새 창(rel=noopener).
const DATA_ROOT = new URL("../data/nearby-cctv/", import.meta.url);
const LETSVIEW = "https://pyw31337.github.io/cctv/?cctv=";
const STEP = 12;
const SOURCE_LABELS = {
  UTIC: "경찰청 도시교통", NTIC: "국가교통정보센터", GITS: "경기도", TOPIS: "서울 TOPIS", SPATIC: "자치경찰",
  BUSAN_ITS: "부산", DAEGU: "대구", DAEJEON_ITS: "대전", GWANGJU: "광주", INCHEON_ITS: "인천", SEJONG: "세종",
  ULSAN: "울산", GIGAEYES: "KT 기가아이즈", KBS: "KBS", NOWJEJU: "제주", ULLEUNG: "울릉", TRENDWORLD: "세계", YT_CUSTOM: "유튜브",
};
const cache = new Map();
const loadJson = (name) => {
  if (!cache.has(name)) cache.set(name, fetch(new URL(name, DATA_ROOT).href).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }));
  return cache.get(name);
};
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const searchText = (v) => { const s = String(v ?? "").normalize("NFKC").toLowerCase().trim(); return s === "" ? "" : s.replace(/\s+/g, " "); };
function hashShard(v) { let h = 0; for (const ch of searchText(v)) h = (h * 31 + ch.codePointAt(0)) % 256; return h.toString(16).padStart(2, "0"); }
export function campShard(id) { const s = String(id); return /^\d+$/.test(s) ? s.slice(-2).padStart(2, "0") : hashShard(s); }
const dist = (m) => (m < 1000 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`);
// 썸네일: 렛츠뷰는 공개 정지영상 주소를 제공하지 않아, 빈 칸 대신 채운 영상 아이콘 타일을 항상 보여 준다.
const thumb = () => `<span class="cctv-thumb" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24"><use href="#i-video"/></svg><span class="cctv-thumb-label">렛츠뷰</span></span>`;

const CSS = `
.cctv-sec[hidden] { display: none !important; }
.cctv-sec .cctv-sub { margin: 2px 0 12px; font-size: 14px; font-weight: 700; color: var(--ink-2, #4b5563); }
.cctv-rail { display: flex; gap: 12px; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity; padding: 2px 2px 10px; -webkit-overflow-scrolling: touch; scrollbar-width: thin; cursor: grab; touch-action: pan-x pan-y; }
.cctv-rail.is-drag { cursor: grabbing; scroll-snap-type: none; user-select: none; }
.cctv-card { flex: 0 0 168px; width: 168px; scroll-snap-align: start; display: flex; flex-direction: column; gap: 8px; padding: 8px; border-radius: 16px; background: var(--soft, #f3f5f4); color: inherit; text-decoration: none; min-width: 0; box-sizing: border-box; }
.cctv-thumb { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; width: 100%; aspect-ratio: 16 / 10; border-radius: 12px; background: linear-gradient(135deg, #1f3b57, #2f6f8f); color: #fff; }
.cctv-thumb .ic { width: 30px; height: 30px; fill: currentColor; stroke: none; }
.cctv-thumb-label { font-size: 12px; font-weight: 800; letter-spacing: .02em; }
.cctv-name { font-size: 14px; font-weight: 800; line-height: 1.35; overflow-wrap: anywhere; word-break: break-word; }
.cctv-meta { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; font-size: 13px; color: var(--ink-2, #4b5563); }
.cctv-dist { font-weight: 800; color: var(--ink, #111827); }
.cctv-src { overflow-wrap: anywhere; font-size: 12px; }
.cctv-more-wrap { display: flex; justify-content: center; margin-top: 6px; }
.cctv-more { min-height: 44px; padding: 0 20px; border: 0; border-radius: 12px; background: var(--soft, #f3f5f4); color: inherit; font: inherit; font-size: 14px; font-weight: 800; cursor: pointer; }
@media (max-width: 480px) { .cctv-card { flex-basis: 148px; width: 148px; } }
@media (hover: hover) { .cctv-card:hover { background: var(--line, #e5e7eb); } }
`;
function ensureCss() {
  if (document.getElementById("cctv-near-css")) return;
  const s = document.createElement("style");
  s.id = "cctv-near-css";
  s.textContent = CSS;
  document.head.appendChild(s);
}
function enableDrag(rail) {
  let down = false, startX = 0, startLeft = 0, moved = false, pid = null;
  rail.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    down = true; moved = false; pid = e.pointerId; startX = e.clientX; startLeft = rail.scrollLeft;
  });
  rail.addEventListener("pointermove", (e) => {
    if (!down || e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) > 4) { moved = true; rail.classList.add("is-drag"); try { rail.setPointerCapture(pid); } catch {} }
    if (moved) { rail.scrollLeft = startLeft - dx; e.preventDefault(); }
  });
  const end = (e) => { if (!down || (pid != null && e.pointerId !== pid)) return; down = false; rail.classList.remove("is-drag"); };
  rail.addEventListener("pointerup", end);
  rail.addEventListener("pointercancel", end);
  rail.addEventListener("dragstart", (e) => e.preventDefault());
  rail.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

function cardHtml([ci, m], cameras) {
  const cam = cameras[ci];
  if (!cam) return "";
  const [id, name, , , src] = cam;
  const label = name || "이름 없는 CCTV";
  const srcLabel = SOURCE_LABELS[src] || src || "";
  return `<a class="cctv-card" role="listitem" href="${esc(LETSVIEW + encodeURIComponent(id))}" target="_blank" rel="noopener" draggable="false" data-cctv-id="${esc(id)}" aria-label="${esc(label)} · 캠핑장에서 ${esc(dist(m))} · 렛츠뷰에서 새 창으로 보기">${thumb()}<span class="cctv-name">${esc(label)}</span><span class="cctv-meta"><span class="cctv-dist">${esc(dist(m))}</span>${srcLabel ? `<span class="cctv-src">${esc(srcLabel)}</span>` : ""}</span></a>`;
}

export async function mount(sec, camp) {
  if (!sec || !camp) return;
  const id = String(camp.id);
  const [meta, shard, cameras] = await Promise.all([loadJson("index.json"), loadJson(`${campShard(id)}.json`).catch(() => null), loadJson("cameras.json")]);
  const list = shard?.camps?.[id] || [];
  if (!list.length) { sec.setAttribute("hidden", ""); sec.innerHTML = ""; return; }
  ensureCss();
  let shown = Math.min(STEP, list.length);
  const render = () => {
    const keep = sec.querySelector(".cctv-rail")?.scrollLeft ?? 0;
    sec.innerHTML = `<div class="sec-head"><div class="sec-title"><svg class="ic line" aria-hidden="true"><use href="#i-video"/></svg><h2>주변 CCTV</h2></div></div>
      <p class="cctv-sub">반경 ${meta.radius_km ?? 5}km 안 ${list.length.toLocaleString("ko-KR")}곳 · 가까운 순</p>
      <div class="cctv-rail" role="list" aria-label="반경 5km 안 렛츠뷰 CCTV">${list.slice(0, shown).map((x) => cardHtml(x, cameras)).join("")}</div>
      ${shown < list.length ? `<div class="cctv-more-wrap"><button type="button" class="cctv-more" data-cctv-more>더보기 (${(list.length - shown).toLocaleString("ko-KR")}곳 더)</button></div>` : ""}`;
    const rail = sec.querySelector(".cctv-rail");
    rail.scrollLeft = keep;
    enableDrag(rail);
    sec.querySelector("[data-cctv-more]")?.addEventListener("click", () => { shown = Math.min(list.length, shown + STEP); render(); sec.querySelector("[data-cctv-more]")?.focus({ preventScroll: true }); });
  };
  render();
  sec.removeAttribute("hidden");
  sec.dataset.cctvCount = String(list.length);
}
