#!/usr/bin/env node
// GitHub Actions writer guard: each writer workflow must serialize its own runs
// without colliding with or cancelling unrelated scheduled workflows.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../../..");
const workflowDir = join(root, ".github", "workflows");
const expectedDataPrefix = "letscamp-data-";
const expectedMedia = "letscamp-media-publish";
const errors = [];

for (const name of readdirSync(workflowDir).filter((n) => n.endsWith(".yml") || n.endsWith(".yaml"))) {
  const file = join(workflowDir, name);
  const text = readFileSync(file, "utf8");
  const writesData = /land-on-main|publish-incremental|git\s+push/.test(text) && name !== "web-quality.yml" && name !== "quality-supervisor.yml";
  if (!writesData) continue;
  const group = text.match(/(?:^\s+group:|\{\s*group:)\s*([^,}\n#]+)/m)?.[1]?.trim() ?? "";
  if (name === "card-photos.yml") {
    if (group !== expectedMedia) errors.push(`${name}: concurrency group must be ${expectedMedia}, got ${group || "(missing)"}`);
  } else if (!group.startsWith(expectedDataPrefix) || group === "letscamp-data-publish") {
    errors.push(`${name}: concurrency group must be workflow-scoped (${expectedDataPrefix}\${{ github.workflow }}), got ${group || "(missing)"}`);
  }
  if (name === "data-sync.yml") {
    if (!text.includes("group: letscamp-data-${{ github.workflow }}-${{ github.ref }}")) errors.push(`${name}: concurrency group must be ref-scoped, got ${group || "(missing)"}`);
    const lines = text.split(String.fromCharCode(10)).map((l) => l.trimStart());
    const stepCount = lines.filter((l) => l.startsWith("- name:") || l.startsWith("- uses:") || l.startsWith("- run:")).length;
    const timeoutCount = lines.filter((l) => l.startsWith("timeout-minutes:")).length - 1;
    if (timeoutCount < stepCount) errors.push(`${name}: every step must set timeout-minutes (${timeoutCount}/${stepCount})`);
    if (!text.includes("LAND_MERGE_ACTOR: github-actions[bot]")) errors.push(`${name}: merge actor must be pinned to github-actions[bot]`);
  }
  if (/cancel-in-progress:\s*true/.test(text)) errors.push(`${name}: writer workflows must queue, not cancel an active publisher`);
}

if (errors.length) {
  console.error(`FAIL automation governance\n${errors.join("\n")}`);
  process.exit(1);
}
console.log("OK automation governance — all writer workflows use per-workflow queues without cross-cancellation");
