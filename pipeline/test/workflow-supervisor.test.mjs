import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateWorkflows, parseScheduleKind } from "../lib/workflow-supervisor.mjs";

test("parseScheduleKind: 일일과 주간 cron을 구분한다", () => {
  assert.deepEqual(parseScheduleKind("schedule:\n  - cron: '40 21 * * *'"), {
    scheduled: true,
    crons: ["40 21 * * *"],
    staleAfterHours: 38,
  });
  assert.deepEqual(parseScheduleKind("schedule:\n  - cron: '17 20 * * 1'"), {
    scheduled: true,
    crons: ["17 20 * * 1"],
    staleAfterHours: 192,
  });
  assert.equal(parseScheduleKind("on: [workflow_dispatch]").scheduled, false);
});

test("evaluateWorkflows: schedule 취소·실패·지연을 감지하고 쿨다운 내 중복 재시도는 건너뛴다", () => {
  const now = Date.parse("2026-12-02T01:00:00Z");
  const workflows = [
    { id: 1, name: "Shorts sync", path: ".github/workflows/shorts-sync.yml", state: "active" },
    { id: 2, name: "Content judge", path: ".github/workflows/content-judge.yml", state: "active" },
    { id: 3, name: "Drive times", path: ".github/workflows/drive-times.yml", state: "active" },
    { id: 4, name: "Quality supervisor", path: ".github/workflows/quality-supervisor.yml", state: "active" },
  ];
  const scheduleMetaByPath = {
    "shorts-sync.yml": { scheduled: true, staleAfterHours: 38 },
    "content-judge.yml": { scheduled: true, staleAfterHours: 38 },
    "drive-times.yml": { scheduled: true, staleAfterHours: 38 },
    "quality-supervisor.yml": { scheduled: true, staleAfterHours: 38 },
  };
  const runs = [
    // Shorts sync: schedule에서 큐 밀림으로 취소됨 -> workflow_dispatch 대상
    { id: 101, name: "Shorts sync", status: "completed", conclusion: "cancelled", event: "schedule", run_attempt: 1, created_at: "2026-12-01T21:40:00Z", updated_at: "2026-12-01T21:41:00Z" },
    // Content judge: 연속 2회 실패 -> persistent + rerun_failed_jobs
    { id: 102, name: "Content judge", status: "completed", conclusion: "failure", event: "schedule", run_attempt: 1, created_at: "2026-12-01T21:43:00Z", updated_at: "2026-12-01T22:33:00Z" },
    { id: 103, name: "Content judge", status: "completed", conclusion: "failure", event: "schedule", run_attempt: 1, created_at: "2026-11-30T21:43:00Z", updated_at: "2026-11-30T22:33:00Z" },
    // Drive times: 1시간 전 이미 수동 재실행(workflow_dispatch)되어 쿨다운 중 -> actions에서 제외
    { id: 104, name: "Drive times", status: "completed", conclusion: "cancelled", event: "schedule", run_attempt: 1, created_at: "2026-12-01T21:37:00Z", updated_at: "2026-12-01T21:38:00Z" },
    { id: 105, name: "Drive times", status: "completed", conclusion: "failure", event: "workflow_dispatch", run_attempt: 1, created_at: "2026-12-02T00:10:00Z", updated_at: "2026-12-02T00:12:00Z" },
  ];

  const plan = evaluateWorkflows({
    workflows,
    runs,
    scheduleMetaByPath,
    collectionStatus: { sources: { youtube: { yt_stopped_reason: "YouTube 429 rateLimitExceeded", last_run_at: "2026-12-01T00:00:00+09:00" } } },
    nowMs: now,
  });

  assert.equal(plan.incident_count, 3);
  assert.equal(plan.persistent_count, 2);
  assert.equal(plan.silent_error_count, 1);
  assert.deepEqual(plan.persistent.map((p) => p.name), ["Content judge", "Drive times"]);
  assert.deepEqual(
    plan.actions.map((a) => [a.name, a.type]),
    [["Shorts sync", "workflow_dispatch"], ["Content judge", "rerun_failed_jobs"]],
  );
});
