#!/usr/bin/env bash
# 데이터 자동 커밋을 main에 '직접 push' 하지 않고 PR로 착지시킨다(main 룰셋: Lint and build·Rail swipe 필수).
# 사용: 커밋을 만든 뒤  bash "$GITHUB_WORKSPACE/.github/scripts/land-on-main.sh" <label>
#  - 같은 label은 브랜치 bot/data-<label> 하나와 열린 PR 하나로 모인다(하루 PR 수를 줄임).
#  - GITHUB_TOKEN으로 만든 PR은 워크플로를 깨우지 않으므로 web-quality.yml을 workflow_dispatch로 직접 돌리고,
#    **방금 요청한 실행**의 Lint and build·Rail swipe가 모두 성공하면 바로 병합(merge commit)한다.
#    커밋 상태 전체를 읽으면 과거/중복 실행의 실패 상태를 새 실행 실패로 오인할 수 있으므로 쓰지 않는다.
#    실패·시간초과면 PR을 열어둔 채 실패로 끝낸다.
# 필요 권한: contents: write, pull-requests: write, actions: write
set -euo pipefail
LABEL="${1:?label}"
BR="bot/data-${LABEL}"
REPO="${GITHUB_REPOSITORY:?}"
export GH_TOKEN="${GH_TOKEN:-${GITHUB_TOKEN:-}}"
REF="${GITHUB_REF_NAME:-main}"
# main이 아닌 브랜치에서 수동 실행한 경우는 예전처럼 그 브랜치에 바로 올린다.
if [ "$REF" != "main" ]; then
  git pull -q --rebase -X theirs origin "$REF" && git push -q origin "HEAD:$REF"; exit 0
fi
# 커밋 안 된 변경(추적·미추적 포함)은 잠시 치워 두었다가 끝나면 되돌린다(뒤 단계 충돌·rebase 중단 방지).
if [ -n "$(git status --porcelain)" ]; then
  git stash push -q -u -m "land-leftovers" && trap 'git stash pop -q || echo "::warning::land-leftovers stash 복원 실패"' EXIT
fi
# Runner checkouts can be shallow. Recover ancestry before rebasing generated results.
if [ "$(git rev-parse --is-shallow-repository)" = "true" ]; then
  git fetch -q --unshallow --no-tags origin main
fi

preserve_baseline_fields() {
  local FGB
  if [ -f pipeline/scripts/field-guard.mjs ]; then
    FGB="$(mktemp -d)"; git archive "$baseline_sha" camping-atlas/public/explore/data pipeline/registry | tar -x -C "$FGB"
    node pipeline/scripts/field-guard.mjs "$FGB" . --heal || true
    rm -rf "$FGB"
    git add -u camping-atlas/public/explore/data pipeline/registry 2>/dev/null || true
    git add camping-atlas/public/explore/data/camps camping-atlas/public/explore/data/campgrounds.json pipeline/registry/dayuse-osm.json pipeline/registry/merge-review.ndjson 2>/dev/null || true
    git diff --cached --quiet || git commit -q -m "fix(data): 최신 main 값 보존(field-guard 복원)"
  fi
}

# 캠핑장 카탈로그가 바뀌면 렛츠 원장 산출물(camping-atlas/public/ledger/*, data/missing-queue.json,
# data/nearby-cctv/*)도 같은 커밋 위에서 다시 만든다. 이 단계가 없으면 새로 발견된 캠핑장이
# 원장 인덱스·이름 샤드·CCTV 샤드에 빠져 Web quality의 t70-ledger(Lint and build)가 막힌다(2027-01-01 PR #1854).
refresh_camp_ledger() {
  local root
  root="$(git rev-parse --show-toplevel)"
  [ -f "$root/scripts/build-camp-ledger.mjs" ] || return 0
  if ! command -v node >/dev/null 2>&1; then
    echo "::warning::node가 없어 원장 산출물을 갱신하지 못했습니다."
    return 0
  fi
  if ! (cd "$root" && node scripts/build-camp-ledger.mjs); then
    echo "::warning::원장 산출물 재생성 실패 — 기존 원장을 유지합니다."
    git checkout -q HEAD -- camping-atlas/public/ledger camping-atlas/public/data/missing-queue.json camping-atlas/public/data/nearby-cctv 2>/dev/null || true
    return 0
  fi
  git add camping-atlas/public/ledger camping-atlas/public/data/missing-queue.json camping-atlas/public/data/nearby-cctv 2>/dev/null || true
  git diff --cached --quiet || git commit -q -m "chore(ledger): 캠핑장 원장 인덱스·이름 샤드·CCTV 샤드 갱신"
}

# rebase가 '-X theirs'로도 못 푸는 충돌(한쪽 삭제·한쪽 수정 등)이면 스크립트가 통째로 멈췄다(2026-12-16 Data sync).
# 그때는 rebase를 접고, 이번 실행이 바꾼·추가한 파일만 최신 main 위에 다시 얹는다. 삭제는 옮기지 않는다(지우지 않는다 원칙).
rebase_onto_main() {
  if git rebase -q -X theirs origin/main; then return 0; fi
  git rebase --abort >/dev/null 2>&1 || true
  local tip base files
  tip="$(git rev-parse HEAD)"; base="$(git merge-base "$tip" origin/main)"
  files="$(git diff --name-only --no-renames --diff-filter=d "$base" "$tip")"
  echo "::warning::rebase 충돌 — 이번 결과(바뀐·추가 파일 $(printf '%s\n' "$files" | grep -c . || true)개)를 최신 main 위에 다시 얹습니다(삭제 제외)."
  git reset -q --hard origin/main
  if [ -n "$files" ]; then
    printf '%s\n' "$files" | git checkout "$tip" --pathspec-from-file=-
    git diff --cached --quiet || git commit -q -m "chore(data): ${LABEL} 결과를 최신 main 위에 재적용(rebase 충돌, 삭제 제외)"
  fi
}
# GitHub GraphQL(gh pr …)은 가끔 504를 낸다(2026-12-15 PR 생성 실패). REST(gh api)로 부르고 일시 오류는 다시 시도한다.
OWNER="${REPO%%/*}"
gh_retry() {
  local out n
  for n in 1 2 3 4 5; do
    if out="$(gh api "$@")"; then printf '%s' "$out"; return 0; fi
    echo "::warning::gh api 실패(${n}/5): $*" >&2; sleep $((n * 10))
  done
  return 1
}
open_pr_number() { gh_retry "repos/${REPO}/pulls?head=${OWNER}:${BR}&base=main&state=open&per_page=1" -q '.[0].number // empty'; }

pushed=""
baseline_sha=""
for i in 1 2 3 4 5; do
  git fetch -q origin main
  # field-guard 복원과 뒤따르는 workflow_dispatch 검증은 같은 main 스냅샷을 기준으로 한다.
  # 수집 중 다른 봇이 main을 전진시켜도 이미 검증한 값을 거짓 손실로 판단하지 않는다.
  baseline_sha="$(git rev-parse origin/main)"
  git fetch -q origin "+refs/heads/${BR}:refs/remotes/origin/${BR}" 2>/dev/null || true
  # 새 결과(이 실행의 커밋)를 최신 main 위로 옮긴다. 충돌은 새 결과 우선.
  rebase_onto_main
  # 아직 병합 안 된 이전 봇 커밋이 있으면 합친다(겹치면 이번 결과 우선).
  if git rev-parse -q --verify "refs/remotes/origin/${BR}" >/dev/null && ! git merge-base --is-ancestor "origin/${BR}" origin/main; then
    git merge -q --no-edit -X ours "origin/${BR}" -m "merge previous ${BR}" || { git merge --abort || true; git push -q --force origin "HEAD:refs/heads/${BR}" && { pushed=1; break; }; }
  fi
  # 충돌을 '새 결과 우선'으로 풀면 그사이 main에 들어온 다른 에이전트의 값이 지워질 수 있다.
  # 최신 main에 있던 값이 줄어든 곳은 되살려 한 커밋 더 얹는다(docs/DATA_MERGE_POLICY.md).
  preserve_baseline_fields
  refresh_camp_ledger
  if git push -q origin "HEAD:refs/heads/${BR}" 2>/dev/null || git push -q --force-with-lease="${BR}" origin "HEAD:refs/heads/${BR}"; then pushed=1; break; fi
  sleep $((i * 7))
done
[ -n "$pushed" ] || { echo "::error::${BR} push 실패"; exit 1; }
SHA="$(git rev-parse HEAD)"
# GITHUB_TOKEN으로 연 봇 PR의 pull_request 실행은 승인 대기(action_required)로 작업 없이 멈춰 있다가 PR이 닫히면 '실패'로 바뀌어
# 매번 빨간 알림을 보낸다(2026-10-23 소유자: “왜 반복적으로 에러가 나는거야?”). 실제 검사는 아래 workflow_dispatch 실행이다.
# 승인 대기 실행은 이미 ‘completed’라 취소가 안 되므로(409) 작업이 0개인 것만 지운다(빈 기록).
clear_pending_pr_runs() {
  gh api "repos/${REPO}/actions/runs?event=pull_request&branch=${BR}&status=action_required&per_page=100" -q '.workflow_runs[].id' 2>/dev/null \
    | while read -r id; do
        [ "$(gh api "repos/${REPO}/actions/runs/${id}/jobs" -q '.total_count' 2>/dev/null)" = "0" ] && gh api -X DELETE "repos/${REPO}/actions/runs/${id}" >/dev/null 2>&1 || true
      done
}
PR="$(open_pr_number)"
if [ -z "$PR" ]; then
  # 504 뒤에 실제로는 만들어졌을 수 있으므로 생성 실패는 무시하고 다시 조회한다.
  gh_retry -X POST "repos/${REPO}/pulls" -f head="$BR" -f base=main -f title="chore(data): ${LABEL} 자동 갱신" \
    -f body="자동 데이터 갱신(${GITHUB_WORKFLOW:-}) — 필수 검사 통과 시 봇이 바로 병합합니다. run: ${GITHUB_SERVER_URL:-}/${REPO}/actions/runs/${GITHUB_RUN_ID:-}" -q .number >/dev/null || true
  PR="$(open_pr_number)"
fi
[ -n "$PR" ] || { echo "::error::${BR} PR을 만들거나 찾지 못했습니다"; exit 1; }
echo "PR #${PR} ← ${BR} @ ${SHA:0:9}"
# 병합 주체 고정: 지정한 봇이 만든 PR만 병합한다(사람이 같은 브랜치로 연 PR을 자동 병합하지 않음).
EXPECTED_MERGE_ACTOR="${LAND_MERGE_ACTOR:-github-actions[bot]}"
PR_AUTHOR="$(gh_retry "repos/${REPO}/pulls/${PR}" -q '.user.login')"
[ "$PR_AUTHOR" = "app/github-actions" ] && PR_AUTHOR="github-actions[bot]"
if [ "$PR_AUTHOR" != "$EXPECTED_MERGE_ACTOR" ]; then
  echo "::error::병합 주체 불일치 — 기대: ${EXPECTED_MERGE_ACTOR}, PR 작성자: ${PR_AUTHOR:-unknown}"
  exit 1
fi
echo "병합 주체 확인: ${PR_AUTHOR}"
# PR 생성·브랜치 갱신(GITHUB_TOKEN)은 승인 대기(action_required, 작업 0개) pull_request 실행을 만든다.
# 실제 검사는 아래 workflow_dispatch 실행이므로, 이 빈 실행은 생긴 직후 지워 Actions 목록에 남지 않게 한다.
clear_pending_pr_runs
gh workflow run web-quality.yml -R "$REPO" --ref "$BR" -f baseline_sha="$baseline_sha"
sleep 10
clear_pending_pr_runs
deadline=$(( $(date +%s) + ${LAND_TIMEOUT_SEC:-1800} ))
poll="${LAND_POLL_SEC:-15}"
run_id=""
while :; do
  # workflow_dispatch는 실행 ID를 돌려주지 않는다. 같은 SHA·이벤트인 가장 최근 실행만 잡는다.
  # PR 체크/상태 API는 과거에 남은 같은 이름의 결과까지 섞일 수 있으므로 여기서는 사용하지 않는다.
  if [ -z "$run_id" ]; then
    run_id="$(gh api "repos/${REPO}/actions/workflows/web-quality.yml/runs?event=workflow_dispatch&branch=${BR}&per_page=100" 2>/dev/null \
      | jq -r --arg sha "$SHA" '[.workflow_runs[] | select(.head_sha == $sha)] | sort_by(.created_at) | last | .id // empty')"
    if [ -n "$run_id" ]; then echo "Web quality 실행 #${run_id} 확인"; fi
  fi
  if [ -n "$run_id" ]; then
    run="$(gh api "repos/${REPO}/actions/runs/${run_id}")"
    status="$(echo "$run" | jq -r '.status')"
    conclusion="$(echo "$run" | jq -r '.conclusion // empty')"
    if [ "$status" = "completed" ]; then
      jobs="$(gh api "repos/${REPO}/actions/runs/${run_id}/jobs?per_page=100" -q '[.jobs[] | select(.name=="Lint and build" or .name=="Rail swipe") | {n:.name,s:.status,c:.conclusion}]')"
      ok=$(echo "$jobs" | jq '[.[] | select(.s=="completed" and .c=="success") | .n] | unique | length')
      if [ "$conclusion" = "success" ] && [ "$ok" = 2 ]; then break; fi
      # 실행은 ‘성공’인데 작업 목록이 아직 진행 중으로 보이는 순간이 있다(API 지연, 2026-10-22 날씨 예보 PR #289가 이걸로 실패 처리됨).
      # 작업 중 실패가 없으면 잠시 뒤 다시 읽는다.
      if [ "$conclusion" = "success" ] && [ "$(echo "$jobs" | jq '[.[] | select(.c=="failure" or .c=="cancelled")] | length')" = 0 ] && [ "${jobs_retry:-0}" -lt 8 ]; then
        jobs_retry=$(( ${jobs_retry:-0} + 1 )); sleep "$poll"; continue
      fi
      clear_pending_pr_runs
      echo "::error::방금 요청한 Web quality 실행이 실패했습니다 — PR #${PR}를 열어둡니다 (run #${run_id}, workflow=${conclusion}): ${jobs}"
      exit 1
    fi
  fi
  [ "$(date +%s)" -lt "$deadline" ] || { clear_pending_pr_runs; echo "::error::필수 검사 시간초과 — PR #${PR}"; exit 1; }
  poll_n=$(( ${poll_n:-0} + 1 ))
  [ $((poll_n % 4)) -eq 0 ] && clear_pending_pr_runs
  sleep "$poll"
done
clear_pending_pr_runs
for attempt in 1 2; do
  for i in 1 2 3; do
    if gh api -X PUT "repos/${REPO}/pulls/${PR}/merge" -f merge_method=merge -f sha="$SHA" >/dev/null; then echo "병합 완료: PR #${PR}"; exit 0; fi
    sleep $((i * 8))
  done
  if [ "$attempt" -eq 2 ]; then break; fi
  echo "PR #${PR} 병합 경합 감지 — 최신 main 위로 자동 재배치 후 재검증합니다."
  git fetch -q origin main
  baseline_sha="$(git rev-parse origin/main)"
  rebase_onto_main
  preserve_baseline_fields
  refresh_camp_ledger
  git push -q --force-with-lease="${BR}" origin "HEAD:refs/heads/${BR}"
  SHA="$(git rev-parse HEAD)"
  gh workflow run web-quality.yml -R "$REPO" --ref "$BR" -f baseline_sha="$baseline_sha"
  sleep 10
  clear_pending_pr_runs
  run_id=""
  deadline=$(( $(date +%s) + ${LAND_TIMEOUT_SEC:-1800} ))
  while :; do
    if [ -z "$run_id" ]; then
      run_id="$(gh api "repos/${REPO}/actions/workflows/web-quality.yml/runs?event=workflow_dispatch&branch=${BR}&per_page=100" 2>/dev/null \
        | jq -r --arg sha "$SHA" '[.workflow_runs[] | select(.head_sha == $sha)] | sort_by(.created_at) | last | .id // empty')"
    fi
    if [ -n "$run_id" ]; then
      run="$(gh api "repos/${REPO}/actions/runs/${run_id}")"
      status="$(echo "$run" | jq -r '.status')"; conclusion="$(echo "$run" | jq -r '.conclusion // empty')"
      if [ "$status" = "completed" ]; then
        jobs="$(gh api "repos/${REPO}/actions/runs/${run_id}/jobs?per_page=100" -q '[.jobs[] | select(.name=="Lint and build" or .name=="Rail swipe") | {n:.name,s:.status,c:.conclusion}]')"
        ok=$(echo "$jobs" | jq '[.[] | select(.s=="completed" and .c=="success") | .n] | unique | length')
        [ "$conclusion" = "success" ] && [ "$ok" = 2 ] && break
        clear_pending_pr_runs
        echo "::error::재배치 후 Web quality 실행 실패 — PR #${PR} (run #${run_id}): ${jobs}"; exit 1
      fi
    fi
    [ "$(date +%s)" -lt "$deadline" ] || { clear_pending_pr_runs; echo "::error::재검증 시간초과 — PR #${PR}"; exit 1; }
    poll_n=$(( ${poll_n:-0} + 1 ))
    [ $((poll_n % 4)) -eq 0 ] && clear_pending_pr_runs
    sleep "$poll"
  done
  clear_pending_pr_runs
done
echo "::error::PR #${PR} 병합 실패(충돌?)"; exit 1
