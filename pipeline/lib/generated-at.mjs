// "generated_at"는 내용이 아니라 생성 시각 표시일 뿐이다.
// 증분 발행(publish-incremental.sh)이 매번 build-spec-sheet·build-campground-profiles를 다시 돌릴 때
// 내용이 그대로인 camps/{id}.json 1만여 개가 새 generated_at만 달고 다시 커밋되어
// 저장소 히스토리가 하루 수백 MB씩 불어났다(2026-12-29 진단).
// 내용(generated_at 제외)이 이전과 같으면 이전 시각을 그대로 유지해 파일을 다시 쓰지 않게 한다.
import { isDeepStrictEqual } from "node:util";

export const GENERATED_AT_KEY = "generated_at";

// generated_at 키를 뺀 깊은 복사본(원본은 그대로).
export function withoutGeneratedAt(value) {
  if (Array.isArray(value)) return value.map(withoutGeneratedAt);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === GENERATED_AT_KEY) continue;
      out[k] = withoutGeneratedAt(v);
    }
    return out;
  }
  return value;
}

// generated_at만 무시하면 두 값이 완전히 같은가.
export function sameIgnoringGeneratedAt(a, b) {
  return isDeepStrictEqual(withoutGeneratedAt(a), withoutGeneratedAt(b));
}

// 이전 값이 있고(generated_at 포함) 새 값이 generated_at 말고는 같으면,
// 새 값의 generated_at을 이전 값으로 되돌리고 true(=다시 쓸 필요 없음)를 돌려준다.
// 다르거나 이전 값이 없으면 아무것도 하지 않고 false.
export function keepGeneratedAtIfUnchanged(prev, next) {
  if (!prev || !next || typeof prev !== "object" || typeof next !== "object") return false;
  if (typeof prev[GENERATED_AT_KEY] !== "string" || typeof next[GENERATED_AT_KEY] !== "string") return false;
  if (!sameIgnoringGeneratedAt(prev, next)) return false;
  next[GENERATED_AT_KEY] = prev[GENERATED_AT_KEY];
  return true;
}
