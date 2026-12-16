# Workflow handoff

- Canonical handoff: https://github.com/pyw31337/macmini-workflow-handoff
- Read the canonical repository `AGENTS.md` and latest `inventory/workflows.json` before changing automated jobs.
- Any change to `.github/workflows/`, collection cadence, deployment triggers, secrets names, or local scheduler replacements must update this file and the canonical handoff repository in the same change.
- Never commit secret values, `.env` files, tokens, cookies, or machine-specific paths.

The authoritative workflow files remain in this repository under `.github/workflows/`. GitHub-hosted Actions do not depend on the old Mac.

## Recent workflow changes
- **2026-12-17 (`fix/camp-recurrence`)**: `data-sync.yml` concurrency를 ref별로 분리하고 모든 단계에 `timeout-minutes`를 명시했으며, 병합 주체를 `LAND_MERGE_ACTOR=github-actions[bot]`로 고정해 `land-on-main.sh`가 다른 작성자의 PR을 자동 병합하지 않게 했다. `check-automation-governance.mjs`가 세 조건을 검사한다.
- **2026-11-27 (`fix/youtube-deep-collection`)**:
  - `.github/workflows/shorts-sync.yml`: Moved daily cron from `40 19 * * *` (04:40 KST) to `40 21 * * *` (06:40 KST) to avoid `letscamp-data-publish` queue eviction by `Data sync`, and added `sync-youtube-facts.mjs` to extract campground facts from YouTube descriptions and transcripts.
- **2026-11-26 (`fix/data-sync-timeout-and-monitoring`)**:
  - `.github/workflows/data-sync.yml`: Raised job `timeout-minutes` from `90` to `180` to prevent daily `Sync web mentions` cancellations, and capped `Fill review thumbnails` (`REVIEW_FILL_MAX=2500`, step `25m`) and `Sync web mentions` (`SEARCH_MINUTES=12`, `BODY_MINUTES=15`, step `35m`) so the full pipeline finishes and publishes daily.
  - `.github/workflows/quality-supervisor.yml`: Scheduled twice daily (`17 10 * * *`, `17 22 * * *` UTC), expanded detection from 24h `failure`-only to 72h + consecutive `failure|cancelled|timed_out` across non-PR runs, and added automatic GitHub Issue creation/comment/close on alerts.
  - `pipeline/scripts/daily-brief.mjs`: Included `cancelled` and `timed_out` in daily brief failure reporting.

## 2026-11-30 iMac 사진 판독

집 iMac의 `com.letscamp.imac-vision-preview`는 매일 03:30 KST에 공개 주변시설 사진을 최대 12장씩 Apple Vision으로 판독합니다. 공개 기준본을 읽고 사진 주소가 유지된 항목의 이전 검토를 이어 갑니다. 운영 GitHub 워크플로의 원격 원장과 별도로 결과를 보관합니다. iMac 예약 진입점에서 실제 사진 12장의 판독이 정상 종료했습니다. 중단할 때는 해당 iMac 로컬 라벨만 내려 검토 자료를 보존합니다. 실행 래퍼는 공통 인계 저장소의 `scripts/camp_local_preview.sh`입니다.
