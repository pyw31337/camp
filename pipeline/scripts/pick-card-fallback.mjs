#!/usr/bin/env node
// 공식 사진이 없는 캠핑장의 카드 대표 사진을 고른다 → registry/card-fallback.json
// 후보: 상세의 d.sns_images(카카오 검색 API 결과 — 썸네일 URL·원문 링크). 썸네일(130px)만 잠깐 받아 픽셀로 거르고, 저장하지 않는다.
// 결과는 URL·원문 링크·출처뿐(이미지 재호스팅 없음). 화면은 ‘블로그 사진’ 출처와 원문 링크를 붙인다. build-card-fallback.mjs가 목록에 반영.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { candidateIdentity, looksLikePlace, orderCandidates, pixelStats } from "../lib/card-fallback.mjs";
import { RULE_VERSION, photoJudge } from "../lib/photo-judge.mjs";
import { photoContextScore } from "../lib/place-quality.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../../..");
const dataDir = join(root, "camping-atlas/public/explore/data");
const outPath = join(root, "pipeline/registry/card-fallback.json");
const camps = JSON.parse(readFileSync(join(dataDir, "campgrounds.json"), "utf8"));
const official = existsSync(join(dataDir, "photos.json")) ? JSON.parse(readFileSync(join(dataDir, "photos.json"), "utf8")) : {};
const prev = existsSync(outPath) ? JSON.parse(readFileSync(outPath, "utf8")).camps ?? {} : {};
const MAX_TRY = 10;
const pinsPath = join(root, "pipeline/registry/card-photo-pins.json");
const pins = existsSync(pinsPath) ? JSON.parse(readFileSync(pinsPath, "utf8")).camps ?? {} : {};
const qualityPath = join(root, "pipeline/registry/entity-quality.json");
const quality = existsSync(qualityPath) ? JSON.parse(readFileSync(qualityPath, "utf8")).camps ?? {} : {};

// 사진 내용 판정(CLIP, lib/photo-judge.mjs): 음식·인물·차 안·글 캡처는 대표 사진으로 쓰지 않는다(2026-10-22 여우하우 대게 사진).
// 판정은 registry/photo-judgments.json에 URL별로 남겨 다시 받지 않는다. 판정기가 없으면(모듈 미설치) 픽셀 규칙만 쓴다.
const judgPath = join(root, "pipeline/registry/photo-judgments.json");
const judg = existsSync(judgPath) ? JSON.parse(readFileSync(judgPath, "utf8")).photos ?? {} : {};
const judge = await photoJudge({ cacheDir: process.env.HF_CACHE || join(root, "pipeline/.cache/hf") });
if (!judge) console.log("::warning::사진 내용 판정기(@huggingface/transformers) 없음 — 픽셀 규칙만 적용");
let judged = 0, refused = 0;
async function contentOk(url) {
  if (!judge || !url) return true;
  if (judg[url]?.v === RULE_VERSION) return judg[url].ok;
  try { const v = await judge(url); judg[url] = { ...v, at: new Date().toISOString().slice(0, 10) }; judged++; if (!v.ok) refused++; return v.ok; }
  catch { return true; } // 받지 못한 사진은 판정하지 않는다(픽셀 단계에서 이미 걸러짐)
}
async function stats(url) {
  if (!url) return null;
  const ctl = AbortSignal.timeout(10000);
  const r = await fetch(url, { signal: ctl, headers: { "user-agent": "MoyeoraCampBot/1.0 (+https://github.com/pyw31337/camp)" } });
  if (!r.ok) return null;
  const b = Buffer.from(await r.arrayBuffer());
  const { data } = await sharp(b).resize(64, 64, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return pixelStats(data);
}
async function statsCandidate(x) {
  // 카카오 130px 썸네일은 만료·차단되는 경우가 있어, 같은 글의 원문 이미지도
  // 판정 후보로 시도한다. 원문은 저장하지 않고 내용 판정에만 잠깐 사용한다.
  for (const url of [x.img, x.thumb]) {
    const st = await stats(url).catch(() => null);
    if (st) return st;
  }
  return null;
}
const need = camps.filter((c) => !c.img && !c.ph && !(official[c.id]?.length));
const out = {};
let picked = 0, none = 0, kept = 0;
// Keep human-reviewed pins in the fallback ledger even when a camp already has
// a primary image. A primary image excludes the camp from `need`, but must not
// erase the verified fallback source from the canonical registry.
for (const [id, entry] of Object.entries(pins)) {
  if (!entry?.pin) continue;
  out[id] = { ...entry.pin, at: entry.at ?? null, pinned: true };
  kept++;
}
const queue = [...need];
async function worker() {
  while (queue.length) {
    const c = queue.shift();
    if (pins[c.id]?.pin) continue;
    const path = join(dataDir, "camps", `${c.id}.json`);
    if (!existsSync(path)) continue;
    let d; try { d = JSON.parse(readFileSync(path, "utf8")); } catch { continue; }
    // 후보: 이미지 검색(sns_images) → 없으면 블로그·카페 후기 글의 대표 썸네일(소유자 2026-10-20: 사진이 전혀 없으면 후기에서라도)
    const posts = [...(d.reviews ?? []), ...(d.cafe ?? []), ...(d.web ?? [])]
      .filter((x) => x?.thumb && x?.url)
      .map((x) => ({ thumb: x.thumb, img: null, url: x.url, src: x.src ?? "블로그 후기", date: x.date ?? null, title: x.title ?? "", snippet: x.snippet ?? "" }));
    const pin = pins[c.id];
    const rejected = new Set(pin?.reject ?? []);
    const contextual = [...(d.sns_images ?? []), ...posts].map((x) => {
      const identity = candidateIdentity({ campName: c.name, title: x.title, snippet: x.snippet, source: x.src });
      const context = photoContextScore({ title: x.title, snippet: x.snippet, source: x.src, campName: c.name });
      return { ...x, identity, ...context };
    });
    // 텍스트 근거가 없는 검색 이미지는 대표 카드로 승격하지 않는다. 원문 후기의 캠핑장 맥락이 있는 사진만 사용한다.
    // 다른 업장명이 제목·본문에 들어간 후보는 픽셀상 캠핑장 사진이어도 제외한다.
    // 이중 안전망으로 identity와 기존 문맥 점수를 모두 통과해야 한다.
    const cands = orderCandidates(contextual.filter((x) => x.status === "ACCEPTED" && x.identity?.ok))
      .filter((x) => !rejected.has(x.thumb) && !rejected.has(x.img)).slice(0, MAX_TRY + 4);
    // 지난번에 고른 사진이 아직 후보에 있으면 그대로(다시 받지 않음)
    const old = prev[c.id];
    if (old && cands.some((x) => x.thumb === old.t) && (await contentOk(old.i || old.t))) { out[c.id] = old; kept++; continue; }
    let hit = null;
    for (const x of cands) {
      const st = await statsCandidate(x);
      const judgeUrl = x.img || x.thumb;
      if (looksLikePlace(st) && (await contentOk(judgeUrl))) { hit = x; break; }
    }
    if (hit) { out[c.id] = { i: hit.img ?? null, t: hit.thumb, u: hit.url, s: hit.src ?? null, d: hit.date ?? null, quality: "context_verified", at: new Date().toISOString() }; picked++; }
    else none++;
  }
}
await Promise.all(Array.from({ length: judge ? 2 : 8 }, worker));
writeFileSync(judgPath, `${JSON.stringify({ updated_at: new Date().toISOString(), model: "Xenova/clip-vit-base-patch32", rule: "lib/photo-judge.mjs decide() — NEG(음식·인물·차 안·글 캡처 등) 확률 합 0.5↑ 또는 1위 NEG·0.4↑이면 대표 사진에서 제외", photos: judg }, null, 0)}\n`);
console.log(`사진 내용 판정: 새로 ${judged}장 · 걸러냄 ${refused}장 (누적 ${Object.keys(judg).length}장)`);
writeFileSync(outPath, `${JSON.stringify({ updated_at: new Date().toISOString(), policy: "공식 사진이 없는 곳만. 카카오 검색 API 결과의 썸네일·원문 링크만 저장(이미지 재호스팅 없음). 픽셀 규칙으로 배치도·안내판·야간 사진을 거름.", camps: out }, null, 1)}\n`);
console.log(`카드 대체 사진: 대상 ${need.length}곳 · 새로 고름 ${picked} · 유지 ${kept} · 맞는 사진 없음 ${none}`);
