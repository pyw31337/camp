/* 렛츠 캠핑 — 내 취향 & 맞춤 추천 (taste.js)
   ────────────────────────────────────────────────────────────────
   찜한(♥) 캠핑장의 공통점을 겹쳐 취향을 읽고, 그 결에 맞는 캠핑장을 골라 보여준다.
     · 재료: 지형(산·숲·강·바다) · 사이트 유형 · 반려견 · 1박 요금대 · 계절 · 시설 · 테마 · 지역 · 분위기
     · 찜은 이 기기(mc-saved)에 즉시 저장되고, 로그인했다면 렛츠 계정에도 좋아요로 남는다
       → 다른 기기에서도 같은 취향으로 이어진다
   계산은 브라우저에서 한다(서버는 좋아요만). 찜이 없으면 인기 캠핑장과 안내를 먼저 보여준다. */
(function () {
  "use strict";
  if (window.CampTaste) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (n) => (n == null ? "" : Number(n).toLocaleString("ko-KR"));

  const W = { env: 1.0, kind: 0.85, theme: 0.8, fee: 0.65, sido: 0.55, pets: 0.6, mood: 0.6, season: 0.45, amenity: 0.4, op: 0.35 };
  const KIND_LABEL = {
    PITCH: "일반 야영", AUTO_PITCH: "오토캠핑", GLAMPING: "글램핑", CARAVAN: "카라반", BUNGALOW: "방갈로",
    PENSION: "펜션", CAR_CAMP: "차박", DECK: "데크", SOLO: "백패킹", AUTO: "오토캠핑",
  };
  const OP_LABEL = { PUBLIC: "공영", PRIVATE: "민간", NATURAL_RECREATION_FOREST: "자연휴양림", NATIONAL_PARK: "국립공원", PUBLIC_CORP: "공공기관" };
  const FEE_BANDS = [[30000, "3만원 이하"], [50000, "3~5만원"], [70000, "5~7만원"], [Infinity, "7만원 이상"]];

  const S = { camps: [], byId: new Map(), loaded: false, taste: null, sort: "fit" };

  /* ---------------------------------------------------------- 데이터 */
  function dataBase() {
    const p = location.pathname;
    const base = p.indexOf("/camp/") === 0 ? "/camp/" : "/";
    return base + "explore/data/";
  }
  async function load() {
    if (S.loaded) return S;
    const base = dataBase();
    let j = null;
    try {
      const r = await fetch(base + "campgrounds.lite.json", { cache: "force-cache" });
      if (r.ok) j = await r.json();
    } catch (e) { /* 아래에서 기다린다 */ }
    if (!j || !j.camps) {
      // 앱이 이미 받아 둔 파일을 브라우저 캐시에서 다시 쓴다
      try {
        const r2 = await fetch(base + "campgrounds.json", { cache: "force-cache" });
        const d2 = await r2.json();
        j = { camps: d2.camps || [] };
      } catch (e) { j = { camps: [] }; }
    }
    S.camps = (j.camps || []).filter((c) => c.status !== "폐업");
    S.byId = new Map(S.camps.map((c) => [String(c.id), c]));
    S.loaded = true;
    return S;
  }

  function savedIds() {
    try { const v = JSON.parse(localStorage.getItem("mc-saved") || "[]"); return Array.isArray(v) ? v.map(String) : []; }
    catch (e) { return []; }
  }

  /* ---------------------------------------------------------- 취향 요소 */
  function feeBand(min) {
    if (!min) return 3;
    for (let i = 0; i < FEE_BANDS.length; i++) if (min <= FEE_BANDS[i][0]) return i;
    return 3;
  }
  function facetsOf(c) {
    const out = [];
    (c.env || []).forEach((e) => out.push("env:" + e));
    (c.kinds || []).forEach((k) => { if (k[1]) out.push("kind:" + k[0]); });
    (c.themes || []).forEach((t) => out.push("theme:" + t));
    (c.seasons || []).forEach((t) => out.push("season:" + t));
    (c.amenities || []).forEach((a) => out.push("am:" + a));
    if (c.pets) out.push("pets:" + c.pets);
    if (c.sido) out.push("sido:" + c.sido);
    if (c.op) out.push("op:" + (OP_LABEL[c.op] || c.op));
    if (c.fee && c.fee.min) out.push("fee:" + feeBand(c.fee.min));
    ((c.rv && c.rv.p) || []).forEach((p) => out.push("mood:" + p[0]));
    return out;
  }
  function labelOf(key) {
    const i = key.indexOf(":");
    const k = key.slice(0, i), v = key.slice(i + 1);
    if (k === "kind") return KIND_LABEL[v] || v;
    if (k === "fee") return FEE_BANDS[+v] ? FEE_BANDS[+v][1] : v;
    if (k === "pets") return v === "가능" || v === "POSSIBLE" ? "반려견 동반" : "반려견 불가";
    if (k === "am") return v;
    if (k === "op") return v;
    return v;
  }

  /* ---------------------------------------------------------- 계산 */
  function compute(saved) {
    const counts = new Map();
    const bump = (f) => {
      const c = counts.get(f) || { like: 0 };
      c.like += 1;
      counts.set(f, c);
    };
    const liked = saved.map((id) => S.byId.get(String(id))).filter(Boolean);
    liked.forEach((c) => facetsOf(c).forEach(bump));
    const n = liked.length || 1;
    const weights = [];
    counts.forEach((c, f) => {
      const lr = c.like / n;
      const w = lr * (W[f.slice(0, f.indexOf(":"))] || 0.4);
      if (w > 0.004) weights.push({ f, w, like: c.like, lr, label: labelOf(f) });
    });
    weights.sort((a, b) => b.w - a.w);
    const wmap = {};
    weights.forEach((x) => (wmap[x.f] = x.w));

    const likedIds = new Set(liked.map((c) => String(c.id)));
    const scored = S.camps.map((c) => {
      if (likedIds.has(String(c.id))) return null;
      const fs = facetsOf(c);
      let score = 0, matched = 0;
      const reasons = [], seen = new Set();
      fs.forEach((f) => {
        const w = wmap[f];
        if (!w) return;
        score += w;
        matched++;
        const lb = labelOf(f);
        if (w > 0.05 && !seen.has(lb)) { seen.add(lb); reasons.push({ f, w, label: lb }); }
      });
      if (score <= 0) return null;
      score = score / (1 + 0.1 * matched);                       // 조건이 많은 곳이 무조건 이기지 않게
      const reviews = (c.rv && c.rv.n) || 0;
      score += Math.min(0.35, Math.log10(1 + reviews) * 0.12);     // 후기가 많은 곳을 조금 앞으로
      if (c.iq) score += (c.iq / 100) * 0.08;
      reasons.sort((a, b) => b.w - a.w);
      return { c, score, reasons: reasons.slice(0, 3) };
    }).filter(Boolean);
    scored.sort((a, b) => b.score - a.score);
    const recs = [];
    const perSido = {}, perName = {};
    for (const x of scored) {
      const sd = x.c.sido || "";
      const nm = (x.c.name || "").replace(/\s+/g, "");
      if (perName[nm]) continue;
      if (perSido[sd] >= 3) continue;                            // 한 지역이 목록을 독차지하지 않게
      perName[nm] = 1;
      perSido[sd] = (perSido[sd] || 0) + 1;
      recs.push(x);
      if (recs.length >= 24) break;
    }
    return { liked, weights, wmap, recs };
  }

  /* ---------------------------------------------------------- 그리기 */
  function heartBtn(id, on) {
    return `<button class="heart${on ? " on" : ""}" type="button" data-save="${esc(id)}" aria-pressed="${on}" aria-label="${on ? "찜 해제" : "찜하기"}">
      <svg class="ic" aria-hidden="true"><use href="#i-${on ? "heart" : "heart-o"}"/></svg></button>`;
  }
  function bars(items, opts) {
    if (!items.length) return "";
    const max = Math.max.apply(null, items.map((x) => x.w).concat([0.001]));
    return items.map((x) => `<div class="ct-bar">
      <span class="ct-bl">${esc(x.label)}</span>
      <span class="ct-bt"><i style="width:${Math.max(5, (x.w / max) * 100).toFixed(1)}%"></i></span>
      <b class="ct-bv">${Math.round(x.lr * 100)}%</b>
    </div>`).join("");
  }
  function group(kind, n) {
    return (S.taste ? S.taste.weights : []).filter((x) => x.f.startsWith(kind + ":")).slice(0, n);
  }
  function sentence() {
    const picks = [];
    ["env", "kind", "theme", "fee", "pets", "mood"].forEach((k) => {
      const top = group(k, 1)[0];
      if (top && picks.length < 4 && !picks.includes(top.label)) picks.push(top.label);
    });
    return picks.join(" · ");
  }
  function feeText(c) { return (c.fee && (c.fee.text || (c.fee.min ? `1박 ${Math.round(c.fee.min / 10000 * 10) / 10}만원~` : ""))) || ""; }
  function kindsText(c) {
    const ks = (c.kinds || []).filter((k) => k[1]).map((k) => KIND_LABEL[k[0]] || k[0]);
    return [...new Set(ks)].slice(0, 3).join(" · ") || (c.types || []).join(" · ");
  }
  function recRow(x) {
    const c = x.c;
    const why = (x.reasons || []).map((r) => `<span class="ct-why">${esc(r.label)}</span>`).join("");
    const img = c.img || (c.ph ? `https://pub-46b84a5cb8044697938f82dc0a10abb4.r2.dev/${c.ph}` : "");
    return `<article class="ct-row" data-id="${esc(c.id)}">
      <a class="ct-thumb" href="./place/${encodeURIComponent(c.id)}" aria-label="${esc(c.name)} 보기">
        ${img ? `<img src="${esc(img)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
      </a>
      <div class="ct-meta">
        <a class="ct-name" href="./place/${encodeURIComponent(c.id)}">${esc(c.name)}</a>
        <p class="ct-sub">${esc([c.sido, c.sigungu].filter(Boolean).join(" "))}${kindsText(c) ? " · " + esc(kindsText(c)) : ""}${feeText(c) ? " · " + esc(feeText(c)) : ""}</p>
        ${why ? `<p class="ct-whys">${why}</p>` : ""}
      </div>
      <div class="ct-acts">${heartBtn(c.id, false)}</div>
    </article>`;
  }

  function view() {
    return `<section class="ct-wrap">
      <header class="ct-head">
        <p class="ct-ey">My Taste</p>
        <h1>내 취향</h1>
        <p class="ct-lead">찜한 캠핑장의 지형 · 사이트 유형 · 요금대 · 계절 · 시설을 겹쳐 보여줍니다.
        찜이 쌓일수록 추천이 정확해지고, 마음에 드는 곳은 바로 찜할 수 있습니다.</p>
        <div id="ctBody"><p class="ct-skel"><span class="loading"></span></p></div>
      </header>
    </section>`;
  }

  async function render() {
    const box = $("#ctBody");
    if (!box) return;
    await load();
    const saved = savedIds();
    const liked = saved.map((id) => S.byId.get(String(id))).filter(Boolean);
    // 서버(렛츠 계정) 좋아요도 함께 본다 — 다른 기기에서 찜한 곳
    const A = window.LetsAuth;
    if (A && A.token) {
      Object.keys(A.reactions || {}).forEach((k) => {
        if (!k.startsWith("camp:")) return;
        const id = k.slice(5);
        if (!saved.includes(id) && S.byId.has(id)) saved.push(id);
      });
    }
    const savedNow = new Set(saved);

    if (!liked.length) {
      const popular = S.camps.slice().sort((a, b) => ((b.rv && b.rv.n) || 0) - ((a.rv && a.rv.n) || 0)).slice(0, 12);
      box.innerHTML = `
        <div class="ct-empty">
          <h2>아직 찜한 캠핑장이 없습니다</h2>
          <p>마음에 드는 캠핑장의 <b>♥</b>를 누르면, 그 캠핑장들의 공통점(지형·유형·요금대·계절·시설)을 모아
          취향을 읽고 <b>취향 맞춤 추천</b>을 만들어 드립니다. 찜은 이 기기에 바로 저장되고,
          로그인하면 렛츠 계정에도 남아 다른 기기에서 이어집니다.</p>
          <div class="ct-btns"><a class="ct-btn" href="./">캠핑장 찾기</a><a class="ct-btn ghost" href="./themes">테마로 보기</a></div>
        </div>
        <section class="ct-sec">
          <h2>지금 많이 찜하는 캠핑장</h2>
          <p class="ct-sub2">후기가 많은 순 — 하나만 찜해도 취향 분석이 시작됩니다.</p>
          <div class="ct-list">${popular.map((c) => recRow({ c, reasons: [] })).join("")}</div>
        </section>`;
    } else {
      S.taste = compute(saved);
      const s = sentence();
      const cheap = group("fee", 4);
      box.innerHTML = `
        <div class="ct-prof">
          <h2>${s ? esc(s) : "취향을 모으는 중"}</h2>
          <p class="ct-sub2">찜한 캠핑장 <b>${num(liked.length)}</b>곳의 공통점에서 뽑았습니다.</p>
          <div class="ct-cloud">${group("theme", 10).map((x) => `<span class="ct-kw">${esc(x.label)}</span>`).join("")}</div>
          ${liked.length < 3 ? `<p class="ct-hint">3곳만 더 찜하면 취향이 더 또렷해집니다.</p>` : ""}
        </div>
        <div class="ct-grid2">
          <div class="ct-col"><h3>지형</h3>${bars(group("env", 5)) || `<p class="ct-mut">—</p>`}</div>
          <div class="ct-col"><h3>사이트 유형</h3>${bars(group("kind", 5)) || `<p class="ct-mut">—</p>`}</div>
          <div class="ct-col"><h3>1박 요금대</h3>${bars(cheap) || `<p class="ct-mut">—</p>`}</div>
          <div class="ct-col"><h3>계절</h3>${bars(group("season", 4)) || `<p class="ct-mut">—</p>`}</div>
          <div class="ct-col"><h3>시설</h3>${bars(group("am", 6)) || `<p class="ct-mut">—</p>`}</div>
          <div class="ct-col"><h3>지역 · 분위기</h3>${bars(group("sido", 3).concat(group("mood", 2))) || `<p class="ct-mut">—</p>`}</div>
        </div>
        <section class="ct-sec">
          <div class="ct-sec-h">
            <h2>취향 맞춤 추천</h2>
            <p>찜한 캠핑장의 결에 가까운 <b>${S.taste.recs.length}곳</b>입니다. 왜 골랐는지 함께 붙였습니다.</p>
          </div>
          <div class="ct-list">${S.taste.recs.map(recRow).join("") || `<p class="ct-mut">추천할 캠핑장을 찾지 못했습니다.</p>`}</div>
        </section>
        <section class="ct-sec">
          <div class="ct-sec-h"><h2>찜한 캠핑장 <small>${num(liked.length)}</small></h2></div>
          <div class="ct-chips">${liked.slice(0, 40).map((c) => `<a class="ct-chip" href="./place/${encodeURIComponent(c.id)}">${esc(c.name)}<b>${esc(c.sido || "")}</b></a>`).join("")}</div>
        </section>`;
    }
    // 찜 상태 반영
    $$("#ctBody [data-save]").forEach((b) => {
      const on = savedNow.has(String(b.dataset.save));
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", String(on));
      b.querySelector("use")?.setAttribute("href", `#i-${on ? "heart" : "heart-o"}`);
    });
  }

  /** 렛츠 통합 계정 SDK — 취향 화면을 열 때만 받는다 (첫 화면·레일 동작에 손대지 않게) */
  function ensureSdk() {
    if (window.LetsAuth) return Promise.resolve(window.LetsAuth);
    if (sdkPromise) return sdkPromise;
    sdkPromise = new Promise((res) => {
      const s = document.createElement("script");
      s.src = "https://pyw31337.github.io/lets-sdk/sdk/lets-auth.js?v=20261211d";
      s.defer = true;
      s.onload = () => res(window.LetsAuth || null);
      s.onerror = () => res(null);
      document.head.appendChild(s);
      setTimeout(() => res(window.LetsAuth || null), 6000);
    });
    return sdkPromise;
  }
  let sdkPromise = null;

  /** 이 기기의 찜을 계정 좋아요로 올린다 (로그인했을 때만, 한 번에 60곳까지) */
  async function syncSavedToAccount(A) {
    if (!A || !A.token) return;
    const ids = savedIds().filter((id) => A.value(id) !== 1).slice(0, 60);
    for (const id of ids) {
      const c = S.byId.get(id);
      await A.setReaction(id, 1, {
        title: c ? c.name : "캠핑장",
        subtitle: c ? `${c.sido || ""} ${c.sigungu || ""}`.trim() : "",
        target_url: location.origin + location.pathname + "#/place/" + id,
        image_url: (c && c.img) || "",
      }).catch(() => null);
    }
  }

  function bind(root) {
    render();
    ensureSdk().then((A) => {
      if (!A || !location.hash.startsWith("#/taste")) return;
      if (!A.__campTasteOn) {
        A.__campTasteOn = true;
        A.on("reactions", () => { if (location.hash.startsWith("#/taste")) render(); });
        A.on("auth", () => { if (location.hash.startsWith("#/taste")) { render(); } });
      }
      A.init().then(() => syncSavedToAccount(A)).then(() => { if (location.hash.startsWith("#/taste")) render(); }).catch(() => {});
    });
    // 찜을 누르면 취향·추천을 다시 계산 (앱이 저장한 뒤에 읽는다)
    if (window.__campTasteBound) return;
    window.__campTasteBound = true;
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-save]");
      if (!b) return;
      const id = String(b.dataset.save);
      setTimeout(() => {
        syncServerLike(id);
        if (location.hash.startsWith("#/taste")) render();
      }, 60);
    }, true);
  }

  /** 찜 ↔ 렛츠 계정 좋아요 동기화 (로그인했을 때만) */
  function syncServerLike(id) {
    const A = window.LetsAuth;
    if (!A || !A.token) return;
    const on = savedIds().includes(id);
    const has = A.value(id) === 1;
    if (on && !has) {
      const c = S.byId.get(id);
      A.setReaction(id, 1, { title: c ? c.name : "캠핑장", subtitle: c ? `${c.sido || ""} ${c.sigungu || ""}`.trim() : "", target_url: location.origin + location.pathname + "#/place/" + id, image_url: (c && c.img) || "" });
    } else if (!on && has) {
      A.setReaction(id, 0);
    }
  }

  window.CampTaste = { view, bind, render };
})();
