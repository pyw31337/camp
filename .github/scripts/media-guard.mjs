#!/usr/bin/env node
// media 브랜치 강제 푸시 전 검사: 직전 manifest보다 사진이 줄거나, 직전 브랜치에 있던 사진 파일이 사라지면 멈춘다.
// 매니페스트 밖 파일도 화면 데이터가 가리킬 수 있어 파일 목록도 본다(2026-10-24 매니페스트는 그대로인데 파일 7,274장 삭제).
// 권리자 요청 등 의도적 삭제는 MEDIA_ALLOW_SHRINK=1로만 허용한다.
//
// 2026-12-07: R2 자격 증명이 만료되면 사진을 받아 오지 못해(pull 건너뜀) 새 매니페스트에서 몇 곳의 사진 정보가
// 빠지고, 그 때문에 데이터 동기화 전체가 실패했다. 사진 파일 자체는 남아 있으므로, 아직 목록에 있는 캠핑장의
// 빠진 사진 정보는 직전 매니페스트 값으로 채워 넣는다(화면에 계속 보이게). 캠핑장이 통째로 사라졌거나 사진 파일이
// 실제로 없어졌으면 지금처럼 멈춘다. 되돌리고 싶으면 MEDIA_GUARD_RESTORE=0.
//
// 사용: media-guard.mjs <이전 manifest> <새 manifest> [이전 파일 목록 txt] [새 파일 목록 txt]
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const keys = (list) => new Set((list ?? []).map((e) => e?.large ?? e?.thumb ?? e?.src_url).filter(Boolean));

export function compareManifests(prev, next) {
  const lost = [];
  let prevTotal = 0, nextTotal = 0;
  for (const [id, list] of Object.entries(prev?.camps ?? {})) {
    const before = keys(list), after = keys(next?.camps?.[id]);
    prevTotal += before.size;
    const gone = [...before].filter((k) => !after.has(k));
    if (gone.length) lost.push({ id, gone: gone.length });
  }
  for (const list of Object.values(next?.camps ?? {})) nextTotal += keys(list).size;
  return { prevTotal, nextTotal, lostPhotos: lost.reduce((n, x) => n + x.gone, 0), lostCamps: lost.length, lost };
}

/** 직전에 있던 사진 파일(camps/…webp) 중 새 목록에 없는 것 */
export function lostFiles(prevFiles, nextFiles) {
  const next = new Set(nextFiles);
  return prevFiles.filter((f) => /^camps\/.+\.webp$/.test(f) && !next.has(f));
}

/**
 * 아직 목록에 남아 있는 캠핑장에서 빠진 사진 항목을 직전 매니페스트 값으로 되돌린다.
 * 새 매니페스트를 제자리에서 고치고, 되살린 장수를 돌려준다.
 */
export function restoreMissingPhotos(prev, next) {
  let restored = 0;
  for (const [id, list] of Object.entries(prev?.camps ?? {})) {
    if (!Array.isArray(next?.camps?.[id])) continue;        // 캠핑장 자체가 사라졌으면 되살리지 않는다
    const current = next.camps[id];
    const have = new Set(current.map((e) => e?.large ?? e?.thumb ?? e?.src_url));
    const missing = (list ?? []).filter((e) => {
      const k = e?.large ?? e?.thumb ?? e?.src_url;
      return k && !have.has(k);
    });
    if (missing.length) {
      next.camps[id] = [...missing, ...current];
      restored += missing.length;
    }
  }
  return restored;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [prevPath, nextPath, prevFilesPath, nextFilesPath] = process.argv.slice(2);
  const read = (p) => JSON.parse(readFileSync(p, "utf8"));
  const lines = (p) => readFileSync(p, "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
  const prev = read(prevPath);
  const next = read(nextPath);
  const r = compareManifests(prev, next);
  const gone = prevFilesPath && nextFilesPath ? lostFiles(lines(prevFilesPath), lines(nextFilesPath)) : [];
  console.log(`media guard: ${r.prevTotal} → ${r.nextTotal}장, 사라짐 ${r.lostPhotos}장(${r.lostCamps}곳) · 사라진 파일 ${gone.length}개`);

  if (r.lostPhotos > 0 && process.env.MEDIA_ALLOW_SHRINK !== "1" && process.env.MEDIA_GUARD_RESTORE !== "0") {
    const restored = restoreMissingPhotos(prev, next);
    if (restored > 0) {
      writeFileSync(nextPath, JSON.stringify(next));
      const after = compareManifests(prev, next);
      console.log(`media guard: 직전 사진 정보 ${restored}장을 되살렸습니다(파일은 남아 있음) → 사라짐 ${after.lostPhotos}장(${after.lostCamps}곳)`);
      if (r.lostCamps > 0) {
        const missingCamp = r.lost.filter((x) => !Array.isArray(next?.camps?.[x.id]));
        if (missingCamp.length) console.log(`::warning::목록에서 빠진 캠핑장 ${missingCamp.length}곳의 사진은 되살리지 않습니다(의도적 삭제는 MEDIA_ALLOW_SHRINK=1).`);
      }
      r.lostPhotos = after.lostPhotos;
      r.lostCamps = after.lostCamps;
    }
  }

  if ((r.lostPhotos > 0 || gone.length > 0) && process.env.MEDIA_ALLOW_SHRINK !== "1") {
    console.log(`::error::media 브랜치에서 사진 ${r.lostPhotos}장·파일 ${gone.length}개가 사라져 푸시하지 않습니다(MEDIA_ALLOW_SHRINK=1로만 허용). 예: ${gone.slice(0, 3).join(", ")}`);
    process.exit(1);
  }
}
