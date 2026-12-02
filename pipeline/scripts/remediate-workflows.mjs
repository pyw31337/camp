#!/usr/bin/env node
/**
 * 렛츠캠핑 GitHub Actions 전수 감시 & 자동복구 실행기
 * - 실패/타임아웃/예약취소(schedule-cancelled)/장기미실행 워크플로우를 탐지한다.
 * - 쿨다운(4시간)과 상한(6건/회) 안에서 rerun-failed-jobs 또는 workflow_dispatch를 자동 실행한다.
 * - 이슈([자동감시])를 최신 상태로 갱신하고, 모든 워크플로우가 복구되면 이슈를 자동 종료한다.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateWorkflows, parseScheduleKind } from "../lib/workflow-supervisor.mjs";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const WF_DIR = join(ROOT, ".github/workflows");
const STATUS_PATH = join(ROOT, "pipeline/registry/collection-status.json");
const argVal = (prefix) => process.argv.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? null;
const REPORT_PATH = argVal("--report=") || join(process.env.RUNNER_TEMP || tmpdir(), "camp-supervisor-remediation.json");

const REPO = process.env.GITHUB_REPOSITORY || "pyw31337/camp";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const APPLY = process.argv.includes("--apply");
const ISSUE_TITLE_QUERY = "[자동감시]";

async function ghApi(path, { method = "GET", body } = {}) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "letscamp-quality-supervisor",
  };
  if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`https://api.github.com${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`GitHub API ${method} ${path} -> ${res.status}: ${text.slice(0, 200)}`);
  }
  return text ? JSON.parse(text) : null;
}

function loadScheduleMeta() {
  const meta = {};
  if (!existsSync(WF_DIR)) return meta;
  for (const file of readdirSync(WF_DIR).filter((n) => n.endsWith(".yml") || n.endsWith(".yaml"))) {
    meta[file] = parseScheduleKind(readFileSync(join(WF_DIR, file), "utf8"));
  }
  return meta;
}

function loadCollectionStatus() {
  try {
    return JSON.parse(readFileSync(STATUS_PATH, "utf8"));
  } catch {
    return null;
  }
}

function formatIssueBody(plan, executed) {
  const lines = [
    "## 렛츠캠핑 자동감시 · 무인 복구 리포트",
    "",
    `- 점검 시각(UTC): \`${plan.checked_at}\``,
    `- 이상 감지 워크플로우: **${plan.incident_count}건** (지속 실패 ${plan.persistent_count}건)`,
    `- 무음 수집 중단(API 한도 등): **${plan.silent_error_count}건**`,
    "",
  ];
  if (plan.incidents.length) {
    lines.push("### 감지된 이상 항목", "");
    for (const inc of plan.incidents) {
      lines.push(`- **${inc.name}** (\`${inc.reason}\`, 연속 ${inc.consecutive_bad}회) — ${inc.latest_url || inc.path}`);
    }
    lines.push("");
  }
  if (plan.silent_errors.length) {
    lines.push("### 무음 중단 / API 경고", "");
    for (const s of plan.silent_errors) {
      lines.push(`- **${s.source}**: \`${s.reason}\` (마지막 실행: ${s.last_run_at || "미확인"})`);
    }
    lines.push("");
  }
  if (executed.length) {
    lines.push("### 이번 회차 자동 복구 실행", "");
    for (const ex of executed) {
      lines.push(`- **${ex.name}**: \`${ex.type}\` → ${ex.status}${ex.error ? ` (${ex.error})` : ""}`);
    }
    lines.push("");
  }
  lines.push("이 이슈는 모든 스케줄 워크플로우가 정상 복구되면 자동 감시기에 의해 닫힙니다.");
  return lines.join("\n");
}

async function syncGitHubIssue(plan, executed) {
  if (!TOKEN) return { synced: false, reason: "missing_token" };
  const openIssues = await ghApi(`/repos/${REPO}/issues?state=open&per_page=30`);
  const existing = (openIssues || []).find((i) => !i.pull_request && String(i.title || "").includes(ISSUE_TITLE_QUERY));

  if (plan.all_healthy) {
    if (existing) {
      await ghApi(`/repos/${REPO}/issues/${existing.number}/comments`, {
        method: "POST",
        body: { body: `모든 예약 워크플로우가 정상 상태로 복구되어 자동 감시 이슈를 닫습니다. (\`${plan.checked_at}\`)` },
      });
      await ghApi(`/repos/${REPO}/issues/${existing.number}`, {
        method: "PATCH",
        body: { state: "closed" },
      });
      return { synced: true, action: "closed", issue_number: existing.number };
    }
    return { synced: true, action: "none" };
  }

  // 지속 실패가 있거나 1건 이상의 미복구 이상이 있을 때만 이슈 유지
  const body = formatIssueBody(plan, executed);
  if (existing) {
    await ghApi(`/repos/${REPO}/issues/${existing.number}`, {
      method: "PATCH",
      body: { body },
    });
    return { synced: true, action: "updated", issue_number: existing.number };
  }
  if (plan.persistent_count > 0 || plan.silent_error_count > 0 || plan.incident_count >= 2) {
    const created = await ghApi(`/repos/${REPO}/issues`, {
      method: "POST",
      body: {
        title: "[자동감시] 데이터 파이프라인 실패·취소 감지 및 복구 추적",
        body,
      },
    });
    return { synced: true, action: "created", issue_number: created?.number };
  }
  return { synced: true, action: "deferred_single_transient" };
}

async function main() {
  const wfRes = await ghApi(`/repos/${REPO}/actions/workflows?per_page=100`);
  const workflows = wfRes?.workflows ?? [];
  const since = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
  const runRes = await ghApi(`/repos/${REPO}/actions/runs?per_page=100&created=>=${since}`);
  const runs = [...(runRes?.workflow_runs ?? [])];
  const schedMeta = loadScheduleMeta();
  const seenNames = new Set(runs.map((r) => r.name));
  // 주간 워크플로우 등 최근 100건에서 빠진 스케줄 워크플로우는 개별 이력을 조회한다.
  for (const wf of workflows) {
    if (wf.state !== "active") continue;
    const base = String(wf.path || "").split("/").pop();
    if (!schedMeta[base]?.scheduled || seenNames.has(wf.name)) continue;
    try {
      const perWf = await ghApi(`/repos/${REPO}/actions/workflows/${wf.id}/runs?per_page=5`);
      if (perWf?.workflow_runs?.length) runs.push(...perWf.workflow_runs);
    } catch { /* ignore individual fallback fetch error */ }
  }
  const plan = evaluateWorkflows({
    workflows,
    runs,
    scheduleMetaByPath: schedMeta,
    collectionStatus: loadCollectionStatus(),
  });

  const executed = [];
  if (APPLY && TOKEN) {
    let mainSha = null;
    try { mainSha = (await ghApi(`/repos/${REPO}/git/ref/heads/main`))?.object?.sha ?? null; } catch {}
    const headShaByRunId = new Map(runs.map((r) => [r.id, r.head_sha]));
    for (const act of plan.actions) {
      try {
        const sameMain = !mainSha || headShaByRunId.get(act.run_id) === mainSha;
        if (act.type === "rerun_failed_jobs" && act.run_id && sameMain) {
          try {
            await ghApi(`/repos/${REPO}/actions/runs/${act.run_id}/rerun-failed-jobs`, { method: "POST" });
            executed.push({ ...act, status: "triggered" });
            continue;
          } catch {
            // 실패 잡 재시도가 불가능한 상태면 workflow_dispatch로 안전 전환
          }
        }
        await ghApi(`/repos/${REPO}/actions/workflows/${act.workflow_id}/dispatches`, {
          method: "POST",
          body: { ref: "main" },
        });
        executed.push({ ...act, type: "workflow_dispatch", status: "triggered" });
      } catch (e) {
        executed.push({ ...act, status: "failed", error: e.message });
      }
    }
  } else {
    for (const act of plan.actions) executed.push({ ...act, status: APPLY ? "skipped_no_token" : "dry_run" });
  }

  let issueSync = { synced: false };
  if (APPLY) {
    try {
      issueSync = await syncGitHubIssue(plan, executed);
    } catch (e) {
      issueSync = { synced: false, error: e.message };
    }
  }

  const report = { ...plan, apply: APPLY, executed, issue_sync: issueSync };
  if (APPLY && TOKEN) {
    try {
      const prs = await ghApi(`/repos/${REPO}/pulls?state=open&per_page=50`);
      const closedPrs = [];
      for (const pr of prs || []) {
        const branch = pr.head?.ref || "";
        if (!branch.startsWith("bot/data-")) continue;
        const ageH = (Date.now() - Date.parse(pr.updated_at || pr.created_at || 0)) / 36e5;
        let detail = null;
        if (ageH >= 2) {
          try { detail = await ghApi(`/repos/${REPO}/pulls/${pr.number}`); } catch { detail = pr; }
        }
        const mergeable = detail?.mergeable_state;
        const isConflicting = mergeable === "dirty" || detail?.mergeable === false;
        const shouldClose = ageH >= 36 || (ageH >= 2 && isConflicting);
        if (shouldClose) {
          await ghApi(`/repos/${REPO}/issues/${pr.number}/comments`, {
            method: "POST",
            body: { body: `오래되거나 최신 \`main\`과 충돌(${mergeable || "stale"})된 자동 데이터 PR을 정리하고, 다음 실행에서 최신 \`main\` 기준으로 재수집합니다.` },
          });
          await ghApi(`/repos/${REPO}/pulls/${pr.number}`, {
            method: "PATCH",
            body: { state: "closed" },
          });
          closedPrs.push(pr.number);
        }
      }
      if (closedPrs.length) report.closed_stale_prs = closedPrs;
    } catch (e) {
      report.pr_cleanup_error = e.message;
    }
  }
  writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, `${formatIssueBody(plan, executed)}\n`, { flag: "a" });
  }
  console.log(JSON.stringify({
    incidents: plan.incident_count,
    persistent: plan.persistent_count,
    silent_errors: plan.silent_error_count,
    actions_executed: executed.length,
    issue_sync: issueSync,
  }));

  if (plan.persistent_count > 0) {
    console.error(`지속 실패 워크플로우 ${plan.persistent_count}건 발견 — 코드 또는 API 점검 필요`);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
