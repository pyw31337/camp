/**
 * GitHub Actions 워크플로우 전수 감시·자동복구 판정 모듈 (순수 로직, unit-testable)
 * - 실패(failure/timed_out)뿐 아니라 예약 취소(event=schedule & conclusion=cancelled),
 *   일일/주간 스케줄 누락(stale), collection-status.json 무음 API 중단까지 모두 감지한다.
 */

const NON_DISPATCHABLE = new Set([
  "Quality supervisor",
  "Web quality",
  "Pipeline quality",
  "Deploy site to Pages",
  "pages-build-deployment",
]);

export function parseScheduleKind(yamlText) {
  const crons = [...String(yamlText ?? "").matchAll(/cron:\s*['"]([^'"]+)['"]/g)].map((m) => m[1].trim());
  if (!crons.length) return { scheduled: false, crons: [], staleAfterHours: null };
  // 일일 이하 주기면 38시간, 주간/기타 주기면 192시간(8일) 초과 시 지연 판정
  const isWeekly = crons.every((c) => {
    const parts = c.split(/\s+/);
    return parts.length >= 5 && parts[4] !== "*";
  });
  return { scheduled: true, crons, staleAfterHours: isWeekly ? 192 : 38 };
}

export function evaluateWorkflows({
  workflows = [],
  runs = [],
  scheduleMetaByPath = {},
  collectionStatus = null,
  nowMs = Date.now(),
  cooldownHours = 4,
  maxRemediations = 6,
}) {
  const byWfName = new Map();
  for (const r of runs) {
    const k = r.name || String(r.workflow_id || "");
    if (!k) continue;
    if (!byWfName.has(k)) byWfName.set(k, []);
    byWfName.get(k).push(r);
  }
  for (const list of byWfName.values()) {
    list.sort((a, b) => Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0));
  }

  const incidents = [];
  const actions = [];
  const persistent = [];
  const silentErrors = [];

  // collection-status.json 내 무음 중단(예: YouTube 429) 점검
  const yt = collectionStatus?.sources?.youtube;
  if (yt?.yt_stopped_reason) {
    silentErrors.push({
      source: "youtube",
      reason: yt.yt_stopped_reason,
      last_run_at: yt.last_run_at ?? null,
    });
  }

  for (const wf of workflows) {
    if (wf.state !== "active") continue;
    const name = wf.name;
    if (!name || NON_DISPATCHABLE.has(name)) continue;
    const pathBase = String(wf.path || "").split("/").pop();
    const sched = scheduleMetaByPath[pathBase] ?? { scheduled: false, staleAfterHours: null };
    if (!sched.scheduled) continue;

    const list = byWfName.get(name) ?? [];
    const activeRun = list.find((r) => r.status === "in_progress" || r.status === "queued" || r.status === "waiting");
    const completed = list.filter((r) => r.status === "completed");
    const latest = completed[0] ?? null;

    let reason = null;
    if (!latest) {
      reason = "no_recent_run";
    } else if (["failure", "timed_out", "startup_failure"].includes(latest.conclusion)) {
      reason = latest.conclusion;
    } else if (latest.conclusion === "cancelled" && latest.event === "schedule") {
      reason = "schedule_cancelled";
    } else if (latest.conclusion === "success" && sched.staleAfterHours) {
      const ageH = (nowMs - Date.parse(latest.updated_at || latest.created_at || 0)) / 36e5;
      if (Number.isFinite(ageH) && ageH > sched.staleAfterHours) {
        reason = `stale_${Math.round(ageH)}h`;
      }
    }

    if (!reason) continue;

    let consecutiveBad = 0;
    for (const r of completed) {
      const bad = ["failure", "timed_out", "startup_failure"].includes(r.conclusion)
        || (r.conclusion === "cancelled" && r.event === "schedule");
      if (bad) consecutiveBad++;
      else break;
    }

    const incident = {
      workflow_id: wf.id,
      name,
      path: pathBase,
      reason,
      consecutive_bad: consecutiveBad,
      latest_run_id: latest?.id ?? null,
      latest_url: latest?.html_url ?? null,
      latest_at: latest?.created_at ?? null,
      latest_event: latest?.event ?? null,
      active_now: Boolean(activeRun),
    };
    incidents.push(incident);

    if (consecutiveBad >= 2 && ["failure", "timed_out", "startup_failure"].includes(latest?.conclusion)) {
      persistent.push(incident);
    }

    // 쿨다운 이내 재시도·실행 중 여부 확인
    const recentManualOrRetry = list.some((r) => {
      const ageH = (nowMs - Date.parse(r.updated_at || r.created_at || 0)) / 36e5;
      return Number.isFinite(ageH) && ageH < cooldownHours && (r.event === "workflow_dispatch" || (r.run_attempt ?? 1) > 1);
    });

    if (activeRun || recentManualOrRetry || actions.length >= maxRemediations) continue;

    if (latest && ["failure", "timed_out"].includes(latest.conclusion) && (latest.run_attempt ?? 1) < 2) {
      const runAgeH = (nowMs - Date.parse(latest.created_at || 0)) / 36e5;
      if (Number.isFinite(runAgeH) && runAgeH <= 24) {
        actions.push({
          type: "rerun_failed_jobs",
          workflow_id: wf.id,
          name,
          run_id: latest.id,
          reason,
        });
        continue;
      }
    }
    actions.push({
      type: "workflow_dispatch",
      workflow_id: wf.id,
      name,
      reason,
    });
  }

  return {
    checked_at: new Date(nowMs).toISOString(),
    incident_count: incidents.length,
    persistent_count: persistent.length,
    silent_error_count: silentErrors.length,
    all_healthy: incidents.length === 0 && silentErrors.length === 0,
    incidents,
    persistent,
    silent_errors: silentErrors,
    actions,
  };
}
