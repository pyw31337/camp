/**
 * YouTube 영상 설명(shortDescription) 및 자막(captionTracks) 수집·사실 추출 모듈.
 * - youtube.com/robots.txt 는 /results 를 막지만 /watch 는 허용한다.
 * - 추출한 사실은 원문 URL(https://www.youtube.com/watch?v=ID), 근거 문장(evidence), 확인 시각(checked_at), MENTION 등급으로만 저장한다.
 */
import { hhmm } from "./fact-store.mjs";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const ANDROID_UA = "com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip";

export function decodeHtmlEntities(s) {
  return String(s ?? "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

export function extractPlayerMeta(html) {
  const s = String(html ?? "");
  let description = "";
  const descMatch = s.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
  if (descMatch) {
    try {
      description = JSON.parse(`"${descMatch[1]}"`);
    } catch {
      description = descMatch[1];
    }
  }
  let captionUrl = null;
  const capMatch = s.match(/"captionTracks":(\[.*?\])/);
  if (capMatch) {
    try {
      const tracks = JSON.parse(capMatch[1]);
      const ko = tracks.find((t) => /^ko/i.test(t?.languageCode)) || tracks[0];
      if (ko?.baseUrl) captionUrl = ko.baseUrl;
    } catch { /* ignore malformed captionTracks */ }
  }
  return { description: String(description ?? "").trim(), captionUrl };
}

export function parseTranscriptXml(xml) {
  const texts = [];
  const src = String(xml ?? "");
  for (const m of src.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)) {
    const clean = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "));
    if (clean) texts.push(clean);
  }
  if (!texts.length) {
    for (const m of src.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)) {
      const clean = decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " "))
        .replace(/\[(?:음악|박수|Music|Musik|Applaus|Applause)\]/gi, "")
        .trim();
      if (clean) texts.push(clean);
    }
  }
  return texts.join(" ").replace(/\s+/g, " ").trim();
}

export async function fetchYoutubeVideoContent(videoId, { fetchImpl = fetch } = {}) {
  const id = String(videoId ?? "").trim();
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
  const watchUrl = `https://www.youtube.com/watch?v=${id}`;
  const r = await fetchImpl(watchUrl, {
    headers: { "user-agent": UA, "accept-language": "ko-KR,ko;q=0.9" },
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 429 || r.status === 403) {
    const err = new Error(`YouTube ${r.status}`);
    err.code = "RATE_LIMIT";
    throw err;
  }
  if (!r.ok) return null;
  const cookies = (r.headers?.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const html = await r.text();
  let { description, captionUrl } = extractPlayerMeta(html);

  const apiKey = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/)?.[1];
  if (apiKey) {
    try {
      const pr = await fetchImpl(`https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(apiKey)}&prettyPrint=false`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "user-agent": ANDROID_UA,
          ...(cookies ? { cookie: cookies } : {}),
        },
        body: JSON.stringify({
          context: { client: { clientName: "ANDROID", clientVersion: "20.10.38", hl: "ko", gl: "KR" } },
          videoId: id,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (pr.ok) {
        const pj = await pr.json();
        const apiDesc = String(pj?.videoDetails?.shortDescription ?? "").trim();
        if (apiDesc.length > description.length) description = apiDesc;
        const tracks = pj?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
        const ko = tracks.find((t) => /^ko/i.test(t?.languageCode)) || tracks[0];
        if (ko?.baseUrl) captionUrl = ko.baseUrl;
      }
    } catch { /* fallback to HTML extracted captionUrl */ }
  }

  let transcript = "";
  if (captionUrl) {
    try {
      const cr = await fetchImpl(captionUrl, {
        headers: { "user-agent": UA, "accept-language": "ko-KR,ko;q=0.9", ...(cookies ? { cookie: cookies } : {}) },
        signal: AbortSignal.timeout(10000),
      });
      if (cr.ok) {
        transcript = parseTranscriptXml(await cr.text());
      }
    } catch { /* transcript optional */ }
  }
  return {
    id,
    url: watchUrl,
    description: description.slice(0, 4000),
    transcript: transcript.slice(0, 12000),
  };
}

function snippetAround(text, idx, len = 90) {
  const start = Math.max(0, idx - 25);
  const end = Math.min(text.length, idx + len);
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}

/**
 * 유튜브 영상 설명 + 자막 본문에서 캠핑장 실전 스펙 및 현장 단서를 추출한다.
 */
export function extractFactsFromYoutubeText(text, url, checkedAt) {
  const src = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!src) return [];
  const facts = [];
  const seen = new Set();
  const push = (attr, value, idx) => {
    const key = `${attr}:${value}`;
    if (seen.has(key)) return;
    seen.add(key);
    facts.push({
      attr,
      value,
      grade: "MENTION",
      source: "youtube_mention",
      url,
      checked_at: checkedAt,
      evidence: snippetAround(src, idx),
    });
  };

  // 1) 전력(W / kW / A) — 개인 가전(난로·히터·드라이기 등) 소비전력 언급은 제외
  const wm = src.match(/(?<![a-zA-Z\d,.])(\d{1,2},\d{3}|\d{3,4})\s*(?:[wW]|와트)(?![a-zA-Z])|(?<![a-zA-Z\d.])(1|2|3)\s*(?:[kK][wW]|킬로와트)/);
  if (wm) {
    const aroundW = snippetAround(src, wm.index ?? 0, 40);
    const w = wm[1] ? Number(wm[1].replace(/,/g, "")) : Number(wm[2]) * 1000;
    if (w >= 300 && w <= 5000 && !/(?:난로|히터|팬히터|드라이|고데기|인덕션|밥솥|커피포트|전자레인지)\s*(?:이|가|은|는|도)?\s*\d/.test(aroundW)) {
      push("POWER_MAX_W", w, wm.index ?? 0);
    }
  }
  const am = src.match(/(?<![\d.])(\d{1,2})\s*(?:A|암페어)\b/i);
  if (am && /전기|차단기|전력|암페어|사이트당|팀당|용량|한도/.test(snippetAround(src, am.index ?? 0, 45))) {
    const a = Number(am[1]);
    if (a >= 10 && a <= 30) push("POWER_MAX_A", a, am.index ?? 0);
  }

  // 2) 입실·퇴실 시각
  const cin = src.match(/(?:입실|체크인)[^0-9오]{0,12}((?:오전|오후)?\s*\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분|\s*반)?))/);
  if (cin) {
    const t = hhmm(cin[1]);
    if (t && t >= "11:00" && t <= "18:00") push("CHECKIN_TIME", t, cin.index ?? 0);
  }
  const cout = src.match(/(?:퇴실|체크아웃)[^0-9오]{0,12}((?:오전|오후)?\s*\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분|\s*반)?))/);
  if (cout) {
    const t = hhmm(cout[1]);
    if (t && t >= "09:00" && t <= "15:00") push("CHECKOUT_TIME", t, cout.index ?? 0);
  }

  // 3) 반려견 동반 (주변 관광지·식당·함상공원 등의 동반 불가 언급은 제외)
  const petNoM = src.match(/반려견\s*(?:동반\s*)?(?:불가|금지)|애견\s*(?:동반\s*)?(?:불가|금지)/);
  if (petNoM && !/(?:군함|함상|박물관|전시관|미술관|식당|카페|매장|슈퍼|마트)(?:은|는|에|안)?\s*(?:반려견|애견)/.test(snippetAround(src, petNoM.index ?? 0, 50))) {
    push("PET_POLICY", "NOT_ALLOWED", petNoM.index ?? 0);
  } else if (/소형견만|소형견\s*가능/.test(src)) {
    const m = src.match(/소형견만|소형견\s*가능/);
    push("PET_POLICY", "SMALL_ONLY", m?.index ?? 0);
  } else if (/반려견\s*동반|애견\s*동반|강아지\s*동반|애견\s*캠핑/.test(src)) {
    const m = src.match(/반려견\s*동반|애견\s*동반|강아지\s*동반|애견\s*캠핑/);
    push("PET_POLICY", "ALLOWED", m?.index ?? 0);
  }

  // 4) 사이트 규격 (예: 6x8m, 7*9m)
  const sm = src.match(/(\d{1,2}(?:\.\d)?)\s*[xX×*]\s*(\d{1,2}(?:\.\d)?)\s*(?:m|미터)?/);
  if (sm) {
    const w = Number(sm[1]), l = Number(sm[2]);
    if (w >= 2 && w <= 30 && l >= 2 && l <= 30) {
      push("SITE_SIZE", `${w}×${l}m`, sm.index ?? 0);
    }
  }

  // 5) 바닥 재질
  const surfMap = [
    ["DECK", /데크\s*사이트|나무\s*데크|우드\s*데크/],
    ["GRAVEL", /파쇄석\s*(?:사이트|바닥)?/],
    ["GRASS", /잔디\s*(?:사이트|바닥)/],
    ["SAND", /모래\s*(?:사이트|바닥)|마사토/],
  ];
  for (const [code, re] of surfMap) {
    const m = src.match(re);
    if (m) push("SITE_SURFACE", code, m.index ?? 0);
  }

  // 6) 주차 동선
  if (/텐트\s*옆\s*주차|사이트\s*옆\s*주차|차량\s*진입\s*가능/.test(src)) {
    const m = src.match(/텐트\s*옆\s*주차|사이트\s*옆\s*주차|차량\s*진입\s*가능/);
    push("PARKING_MODE", "SITE_ADJACENT", m?.index ?? 0);
  } else if (/손수레|짐수레|카트로\s*짐|리어카/.test(src)) {
    const m = src.match(/손수레|짐수레|카트로\s*짐|리어카/);
    push("PARKING_MODE", "CART_REQUIRED", m?.index ?? 0);
  }

  // 7) 1박 요금 언급
  const pm = src.match(/(?:1박|이용료|요금|평일|주말)[^0-9]{0,10}(\d{1,2})\s*만\s*원|(\d{2,3},\d{3})\s*원/);
  if (pm) {
    const won = pm[1] ? Number(pm[1]) * 10000 : Number(pm[2].replace(/,/g, ""));
    if (won >= 15000 && won <= 500000) push("PRICE_MENTION", won, pm.index ?? 0);
  }

  // 8) 매너타임 · 온수 · 도킹 · 쓰레기봉투
  const mm = src.match(/매너\s*타임[^0-9오]{0,12}((?:오후|저녁|밤)?\s*\d{1,2}\s*(?::\s*\d{2}|시(?:\s*\d{1,2}\s*분|\s*반)?))/);
  if (mm) {
    let t = hhmm(mm[1]);
    if (t) {
      const hr = Number(t.slice(0, 2));
      if (hr >= 8 && hr <= 11) t = `${String(hr + 12).padStart(2, "0")}${t.slice(2)}`;
      if (t >= "20:00" && t <= "24:00") push("MANNER_TIME", t, mm.index ?? 0);
    }
  }
  const hw = src.match(/24\s*시간\s*온수|온수\s*(?:24시간|잘\s*나오|빵빵|상시)|뜨거운\s*물\s*잘/);
  if (hw) push("HOT_WATER_OPERATING", "24시간 · 상시 온수", hw.index ?? 0);
  const dk = src.match(/도킹\s*(?:가능|완벽|편하)|차박\s*도킹/);
  if (dk) push("CAR_DOCKING", "도킹 가능", dk.index ?? 0);
  const tr = src.match(/종량제\s*봉투\s*(?:지급|제공|무료|구매|필요)|쓰레기\s*봉투\s*(?:지급|제공)/);
  if (tr) push("TRASH_BAG_POLICY", tr[0].trim(), tr.index ?? 0);

  return facts;
}

const YT_SPEC_MAP = {
  POWER_MAX_W: ["POWER_W", (v) => `${v}W`],
  POWER_MAX_A: ["POWER_MAX_A", (v) => { const n = Number(String(v).replace(/[^\d.]/g, "")); return Number.isFinite(n) && n >= 10 && n <= 30 ? n : null; }],
  CHECKIN_TIME: ["CHECKIN_TIME", (v) => String(v)],
  CHECKOUT_TIME: ["CHECKOUT_TIME", (v) => String(v)],
  MANNER_TIME: ["MANNER_TIME", (v) => String(v)],
  PET_POLICY: ["PET_POLICY", (v) => (v === "ALLOWED" ? "동반 가능" : v === "SMALL_ONLY" ? "소형견 동반 가능" : "불가")],
  PARKING_MODE: ["PARKING", (v) => (v === "SITE_ADJACENT" ? "텐트 옆 주차" : "카트·손수레 이동")],
  SITE_SIZE: ["SITE_SIZE", (v) => String(v)],
  HOT_WATER_OPERATING: ["HOT_WATER_OPERATING", (v) => String(v)],
  CAR_DOCKING: ["CAR_DOCKING", (v) => String(v)],
  TRASH_BAG_POLICY: ["TRASH_BAG_POLICY", (v) => String(v)],
};

/** 유튜브 설명·자막 추출 사실(youtube_facts)을 스펙 시트 mentions에 MENTION 등급으로 반영한다(공식 값 덮어쓰기 없음). */
export function injectYoutubeSpecMentions(spec, ytFacts = []) {
  if (!spec || !Array.isArray(ytFacts) || !ytFacts.length) return spec;
  spec.fields ??= {};
  for (const f of ytFacts) {
    const mapped = YT_SPEC_MAP[f?.attr];
    if (!mapped || f.value == null) continue;
    const [code, fmtVal] = mapped;
    const display = fmtVal(f.value);
    if (display == null || display === "") continue;
    const field = (spec.fields[code] ??= { grade: "MENTION", values: [], mentions: [], conflict: false });
    field.mentions ??= [];
    const dateStr = f.checked_at ? String(f.checked_at).slice(0, 10) : null;
    const existing = field.mentions.find((m) => String(m.value) === String(display));
    const sample = { quote: f.evidence || display, url: f.url, label: "유튜브 영상·자막", date: dateStr };
    if (existing) {
      if (!(existing.samples ?? []).some((s) => s.url === f.url)) {
        existing.count = (existing.count ?? 1) + 1;
        if (dateStr && (!existing.latest || dateStr > existing.latest)) existing.latest = dateStr;
        existing.samples = [...(existing.samples ?? []), sample].slice(0, 3);
      }
    } else {
      field.mentions.push({ value: display, count: 1, latest: dateStr, samples: [sample] });
      field.mentions = field.mentions.slice(0, 4);
    }
    if (field.mentions.length > 1) field.conflict = true;
  }
  return spec;
}
