#!/usr/bin/env node
// 증분 발행 직전 안전망: 내용은 그대로이고 generated_at만 다른 JSON 파일은 HEAD 상태로 되돌린다.
// 빌더(build-spec-sheet·build-campground-profiles 등)가 새 generated_at으로 다시 쓴 파일이
// 커밋되어 새 blob으로 저장소 히스토리가 불어나는 것을 막는다(2026-12-29 진단: +314MB/일).
// 사용: node pipeline/scripts/revert-timestamp-only.mjs [저장소 루트] [pathspec ...]
//   기본 pathspec: camping-atlas/public/explore, camping-atlas/public/data, data, pipeline/registry
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { sameIgnoringGeneratedAt } from "../lib/generated-at.mjs";

const args = process.argv.slice(2);
const repoRoot = resolve(args[0] ?? process.cwd());
const specs = args.length > 1 ? args.slice(1) : ["camping-atlas/public/explore", "camping-atlas/public/data", "data", "pipeline/registry"];
const git = (argv) => execFileSync("git", argv, { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

const changed = git(["diff", "--name-only", "-z", "--diff-filter=M", "HEAD", "--", ...specs]).split("\0").filter(Boolean);
const reverted = [];
for (const rel of changed) {
  if (!rel.endsWith(".json")) continue;
  const abs = join(repoRoot, rel);
  if (!existsSync(abs)) continue;
  try {
    const headText = git(["show", `HEAD:${rel}`]);
    const workText = readFileSync(abs, "utf8");
    if (headText === workText) continue;
    if (!sameIgnoringGeneratedAt(JSON.parse(headText), JSON.parse(workText))) continue;
    git(["checkout", "HEAD", "--", rel]);
    reverted.push(rel);
  } catch {
    // JSON이 아니거나 HEAD에 없는 파일은 건드리지 않는다.
  }
}
console.log(`generated_at만 다른 변경 ${reverted.length}개를 HEAD로 되돌림${reverted.length ? ` (${reverted.slice(0, 5).join(", ")}${reverted.length > 5 ? " …" : ""})` : ""}`);
