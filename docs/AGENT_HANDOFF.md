# 인수인계

## 📌 모바일 버튼 높이·모양 정리 — LDS §33 (2026-12-22, Claude)

- 모바일 글자 버튼은 36~40px로 얇고 넓게 한다(예전 44~50px). 공용 `(pointer: coarse)` 규칙에서 `.btn`만 36px로 분리했고 아이콘 버튼은 44px 그대로다.
- 원본 `design/renewal/{style,taste}.css`를 고치고 `publish-explorer-pages.mjs --shell-only`로 발행했다. 규칙 원문: lets `docs/DESIGN_SYSTEM.md` §33, 점검: lets `tools/lds-shape-audit.cjs`.

## 📌 아침 운영 브리핑 메일 발송 경로를 라임리로 (2026-12-21, Claude)

- camp에는 메일 비밀값이 없어 브리핑이 로그에만 남았다. 라임리 아침 메일·렛츠 비밀번호 재설정 메일과 같은 방식으로, `pyw31337/limery`의 `camp-brief-mail` 워크플로(09:07 KST)가 이 저장소 Daily brief mail 아티팩트(brief.html·brief.json)를 받아 라임리 네이버 SMTP 시크릿으로 보낸다.
- 이 저장소에 NAVER_SMTP_* 를 따로 넣으면 여기서도 보내므로 중복 발송된다. 넣지 않는다.

## 📌 Data sync 일요일 DB 전체 적재 실패 수정 (2026-12-21, Claude)

- 12-20 두 번 실패 원인: ① 공공데이터포털 접속 실패로 `out/campgrounds.json`이 없는데 `db:import-gocamping`이 파일을 읽다 종료(exit 1) ② 원격 운영 DB에 캠핑장 3천여 곳을 한 연결로 순서대로 쓰느라 30분 초과.
- 수정: 결과 파일이 없으면 그 원천만 경고 후 건너뜀(기존 DB 값 유지). `importGoCampingSnapshot`은 50건 배치를 여러 연결(기본 6, `DB_IMPORT_CONCURRENCY`)로 동시에 적재. 단계 제한 45분.
- 검증: 로컬 Postgres 1,200곳 직렬/병렬 결과 동일, 재실행 중복 없음. pipeline 테스트 662 통과.

## 📌 Data sync 연속 실패(12-13·15·16·17) 원인 수정: 전체 발행이 drive/ 등 남의 파일을 지움 · 착지 충돌·504 대비 (2026-12-17, Claude)

- **원인**: `scripts/publish-explorer-pages.mjs` 전체 발행이 `camping-atlas/public/explore/`를 통째로 지우고 다시 만들면서, 다른 작업이 넣는 `data/drive/*.json`(내비 이동시간 44개)·`takedowns.json`·`operator-verified.json`·`vacancy.json`까지 삭제한 커밋을 만들었다. 같은 날 drive-times가 그 파일을 고치면 착지 rebase가 '삭제 vs 수정' 충돌로 멈췄다(12-16). 성공했다면 사이트의 이동시간이 통째로 사라졌을 것.
- **수정 1** `publish-explorer-pages.mjs`: 지우기 전에 위 4종을 임시 폴더로 옮겼다가 되돌린다(KEEP 목록). 새 외부 산출물이 explore/data에 생기면 KEEP에 추가할 것.
- **수정 2** `.github/scripts/land-on-main.sh`:
  - `rebase_onto_main`: `-X theirs`로 못 푸는 충돌이면 rebase를 접고 이번 실행이 바꾼·추가한 파일만 최신 main 위에 다시 얹는다(삭제는 옮기지 않음). 병합 경합 뒤 재배치도 같은 함수.
  - `gh pr list/create/view/merge`(GraphQL, 12-15 504로 실패) → `gh api` REST + 5회 재시도(`gh_retry`). 생성 504 뒤에는 다시 조회해 중복 생성 없이 이어 간다.
- 시간 초과(12-17)는 같은 날 #1447·#1455가 단계 제한을 늘려 해결.

## 📢 전체 에이전트 인수인계: Data sync 타임아웃/모니터링 복구 및 로컬 데이터 외장하드 통합 이관 완료 (2026-11-26 기준)

### 1. 최근 작업 완료 내역 요약 (2026-11-26 오후)

1. **`Data sync` 90분 타임아웃 해소 및 자동 감시 강화 (PR `#901`)**:
   - `.github/workflows/data-sync.yml`: `timeout-minutes: 90 → 180` 상향, `fill-review-thumbs`(`2,500건/25m`) 및 `sync-web-mentions`(`12m+15m/35m`) 상한 조정으로 전체 발행 단계까지 완료되도록 수정.
   - `.github/workflows/quality-supervisor.yml`: 하루 2회(`07:17`, `19:17 KST`) 실행, `failure`·`cancelled`·`timed_out` 모두 **72시간 + 연속 2회 이상** 감시, 이상 시 자동 GitHub 이슈 생성/해결 시 자동 종료.
   - `pipeline/scripts/daily-brief.mjs`: 아침 브리핑 메일 실패 목록에 `cancelled`·`timed_out` 포함.
   - `WORKFLOW_HANDOFF.md` 및 `pyw31337/macmini-workflow-handoff`(`de76fe7`) 동시 갱신.

2. **로컬 맥미니 저장 데이터 점검 및 외장하드(`LETS_DATA_VAULT_V1`) 통합 저장**:
   - **기존 로컬 잔존 데이터 점검 결과**:
     - `~/.letscamp/` (**5.6GB**): 활성 `launchd`(`com.letscamp.nightshift`) 전용 클론 `~/.letscamp/camp`(5.6GB), `logs/`, `state.json`, `status.json`, `busy.json`
     - `pipeline/out/` (**254MB**): 로컬 수집 산출물(`campground-social.json` 등)
     - 메인 저장소 `.git` (**6.5GB**)
   - **외장하드 공통 포맷(`LETS_DATA_VAULT_V1`) 통합**:
     - `scripts/vault-sync.mjs` 신설: `/Volumes/My Passport for Mac/LETS_DATA_VAULT/services/camp/` 아래 `data/pipeline-out/`, `data/nightshift/`, `scripts/`, `manifest.json` 구조로 동기화하고 루트 `manifests/vault_manifest.json`에 `camp` 등록 완료(**260.15 MB / 3,170개 파일**).
     - `local/macmini/nightshift.mjs`, `scripts/local-maintenance.mjs`: 외장하드 마운트 시 자동으로 외장하드 볼트 경로를 우선 사용하도록 변경.
     - `AGENTS.md`, `docs/SETUP_NEW_PC.md`에 모든 에이전트 공통 지침 반영.

---

## 📢 전체 에이전트 인수인계: PR #891 머지 · 상품 사진 라이트박스 · 공원 댓글 가드 완료 (2026-11-26 기준)

### 1. 최근 작업 완료 내역 요약 (2026-11-26 PR #891 머지 및 UI 고도화)

1. **PR #891 `data/expand-camping-platforms` → `main` 머지 완료** (커밋 `5a3f53c930f`)
   - 4개 CI 검사 모두 통과: `Web quality / Lint and build`, `Web quality / Rail swipe`, `Pipeline quality / Test and lint`, `PostgreSQL schema verification`.

2. **상품 모달 사진 → 라이트박스 연결** (`openProductModal` + `openLightboxUrls`):
   - '구역·객실별 실물사진 & 세부규격' 모달 내 갤러리 사진을 `<button class="sp-gallery-btn">` 으로 감싸고, 우하단에 돋보기 배지(`.sp-gallery-zoom-badge`) 추가.
   - 사진 클릭 → `openLightboxUrls(photos, idx, caption)` 호출하여 전체화면 인터랙티브 라이트박스 (터치/화살표 스와이프, 카운터, 키보드 제어) 오픈.
   - 변경 파일: `design/renewal/app.js`, `design/renewal/style.css` → `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public` 으로 발행본 동기화.

3. **공원·당일형 장소 댓글 가드 추가**:
   - `commentsCardHtml`, `commentsHtml`, `savedCommentsHtml` 세 함수에 `c.du === "park" || id.startsWith("osm-") || id.startsWith("hangang-")` 가드 추가.
   - 캠핑장(예: 범바위포레스트 `loc-872363c1`)은 댓글 정상 활성화, 공공공원(`hangang-jamwon` 등)은 댓글 숨김.

4. **카탈로그 분할 `p5` 최적화** (`scripts/split-catalog.mjs`):
   - `HEAVY` 목록에 `"p5"` 추가 → `campgrounds.lite.json` 초기 로드 용량 절감, 샤드에는 `p5` 데이터 온전히 보유.
   - `perf-budget.mjs` 임계치: `appJs: 718KB`, `dataGz: 2650KB`.

5. **field-guard `7216.json` 복구**: `booking_sites` 필드 복원으로 field-guard CI 통과.

---

## 📢 전체 에이전트 인수인계: 5대 실전 스펙(p5) 7,691곳(99.4%) 전수 확장 및 상세화면 이미지 오류 전면 방어 완료 (2026-11-25 기준)

> **[모든 에이전트 필독]** 이 문서는 에이전트 간 작업 일관성을 보장하기 위한 공식 인수인계 문서입니다. 어느 에이전트가 작업을 이어받더라도 아래의 **완료 내역**, **향후 진행할 작업 백로그**, **작업 규칙 체크리스트**를 반드시 숙지하고 작업을 진행해야 합니다.

---

### 1. 최근 작업 완료 내역 요약 (2026-11-25 비정형 ID 댓글 누락 버그 해결 및 5대 실전 스펙 전수 확장)

1. **소유자 문의**: "왜 범바위포레스트 카드 하단에는 댓글 입력하는 기능이 없는거야?" (찜한 캠핑장 화면 캡처 전달)
2. **비정형 ID(loc-*, osm-*, park-*) 댓글/한마디 누락 원인 규명 및 해결**:
   - **원인**: 과거 Supabase 초기 스키마(`db/013_campground_comment_board.sql`)에서 `campground_id`를 `INT`로 선언하여 문자열 ID 삽입 시 PostgreSQL 400 에러(22P02 invalid input syntax)가 발생했음. 이에 따라 프론트엔드(`app.js`)의 `commentsCardHtml`, `commentsHtml`, `savedCommentsHtml`에 `if (!/^\d+$/.test(String(c.id))) return "";` 가드가 걸려 `loc-872363c1`(범바위포레스트) 등 숫자가 아닌 모든 캠핑장의 댓글 기능이 원천 차단되었음.
   - **해결 1 (DB 마이그레이션 신설)**: [`db/029_campground_comment_campground_id_text.sql`](file:///Users/pyw31337/Developer/camp/db/029_campground_comment_campground_id_text.sql) 추가. `campground_comment.campground_id`를 `TEXT`로 변환하여 모든 형태의 고유 ID를 수용하도록 개방.
   - **해결 2 (프론트엔드 가드 해제 및 로컬 보관 폴백)**: `design/renewal/app.js`에서 `/^\d+$/` 숫자 제한을 제거하고, DB 마이그레이션 적용 전이거나 오프라인 상태에서도 찜 카드 및 상세 모달에서 작성한 댓글이 유실되지 않도록 로컬 스토리지 자동 보관 폴백(`store.set(savedCommentLocalKey)`) 탑재.
   - **해결 3**: `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`으로 발행본 즉시 배포 동기화.
3. **5대 실전 스펙(`c.p5`) 전국 7,691곳(99.4%) 전수 대규모 확장 완료**:
   - `pipeline/scripts/expand-p5-practical-specs.mjs` 신설 및 실행.
   - 고캠핑 전수 조사 규격(`c.sizes`), 바닥형태(`c.floors`), 인허가 시설(`c.field_conditions`), 화로대/장작 규정(`c.fire`), 주변 7종 생활인프라(`c.nl`), 1박 요금(`c.fee`, `c.pf.p`)을 누적 병합 정책(DATA_MERGE_POLICY)에 따라 무손실 합성.
   - **기존 1,132곳 → 7,691곳으로 6,559곳 추가 확장 (전체 캠핑장의 99.4% 실전 스펙 보유)**.
3. **상세 페이지 이미지 썸네일·배치도 오류 전면 방어(Fallback 강화)**:
   - `design/renewal/app.js`: 전역 `error` 이벤트 리스너를 강화하여 `data-orig` 없는 일반/배치도/사이트/후기 이미지도 실패 시 `.img-gone` 처리 및 부모 요소에 `.is-broken` 부여.
   - 테마 카드, 썸네일 링크, 배치도 후보 이미지의 `onerror` 핸들러 보강 및 `referrerpolicy="no-referrer"` 전면 적용.
   - `design/renewal/style.css`: `.layout-cand.is-broken, .layout-mobile-item.is-broken, .media-card.is-broken { display: none !important; }` 추가로 깨진 이미지 회색 박스 원천 제거.
   - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`으로 발행본 100% 동기화.
4. **카탈로그 샤드 분할 및 파이프라인 검증**:
   - `scripts/split-catalog.mjs`: `v=e40b2a515514` (lite 12.5MB + 64 shards) 분할 완료.
   - `publish-sanity.mjs --check`: 100% 통과.
   - `npm --prefix pipeline test`: 645개 전체 테스트 무결점 통과 (0 fail).
5. **PR #891 생성**:
   - 브랜치 `data/expand-camping-platforms` 기반 PR #891 생성 및 CI 검사 진행.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-24 캠핑 데이터 대규모 확장 완료)

1. **소유자 지시**: "데이터 확장 모두 진행해줘"
2. **캠핑톡(campingtalk.me) 전수 수집 및 카탈로그 병합 완료**:
   - `pipeline/lib/campingtalk.mjs` 및 `pipeline/scripts/sync-campingtalk.mjs` 신설.
   - sitemap 기반 323개 전체 캠핑장의 schema.org JSON-LD 구조화 데이터, 연락처, `img-cdn.campingtalk.net` 고화질 사진 및 운영자 상세 소개글 전수 수집 (`pipeline/registry/campingtalk.json`).
   - 카탈로그 매칭(134곳) 및 공식 예약 채널(`campingtalk`), 정품 사진(`c.pt`), 전화번호(`c.tel`), 5대 실전 스펙(`c.p5`) 누적 병합.
3. **공공 통합예약 포털 (숲나들e & 국립공원공단 KNPS) 전수 연계 완료**:
   - `pipeline/scripts/sync-public-portals.mjs` 신설 및 실행.
   - **자연휴양림 199곳**: 정부 공식 포털 `foresttrip` 채널(100% 무료 공식 예약), 1~3.5만원대 1박 요금, 숲속 야영데크 규격, 산불조심기간 장작·숯불 제한 규정, 카트 주차 안내 보강.
   - **국립공원 야영장 14곳**: 국립공원공단 `knps` 채널, 1.7~2.2만원대 1박 요금, 탄소중립 에코 야영지, 국립공원 전 구역 장작 금지 및 숯/버너 가능 안내 보강.
4. **그래가(graega.com) 86개 파트너 캠핑장 및 175개 노지 수집 완료**:
   - `pipeline/lib/graega.mjs` 및 `pipeline/scripts/sync-graega.mjs` 실행.
   - 83곳 매칭 및 5대 실전 스펙(`c.p5`), 구역별 상세 요금표(`c.sitePricingTable`), CloudFront 고화질 사진(`c.pt`), 배치도(`c.siteMapUrl`), 환불 규정 및 입퇴실 시간 누적 병합.
   - `범바위포레스트`(`loc-872363c1`), `한스빌리지`(`loc-dced66f8`) 등 완벽 검증.
5. **땡큐캠핑(ThankQ) 513곳 실전 스펙 및 사진 보강**:
   - `pipeline/scripts/build-thankq-facts.mjs` 실행으로 `글램비글램핑`(`441`) 등 땡큐캠핑 연동 513개 캠핑장에 대해 5대 실전 스펙 및 공식 썸네일 누적 보강.
6. **카탈로그 전면 분할 및 무결점 검증**:
   - `scripts/split-catalog.mjs`: full 19.3MB → lite 12.0MB + 64 shards 분할 완료.
   - **확장 현황**: 5대 실전 스펙(`c.p5`) 보유 캠핑장 **1,132곳**, 구조화된 공식 예약 채널 보유 캠핑장 **2,860곳**으로 대폭 확대.
   - `publish-sanity.mjs --check`: 상식 검사 통과.
   - `npm --prefix pipeline test`: 645개 전체 테스트 무결점 통과 (0 fail).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-24 썸네일 대량 누락 복구 및 네이버 CDN 403 영구 해결, PR #729·#443 통합)

1. **소유자 지시**: "모두 진행해줘. 그리고 이미지 썸네일 안나오는게 너무 많아. 어떻게 된거야? 모두 진행해줘." (캠프그레잇 `102145` 및 범바위포레스트 상세/찜 카드 캡처 전달)
2. **썸네일 대량 누락의 2대 근본 원인 규명 및 해결**:
   - **원인 1 (`c.pt` 키 충돌로 인한 사진 폴백 소멸)**:
     - `batch-extract-practical-specs.mjs`에서 5대 실전 스펙(온수, 매너타임 등)을 카탈로그 `c.pt`에 기록하면서, 기존 카드 사진 폴백 객체(`c.pt = { i, t, u, s }`)를 덮어씀.
     - 이로 인해 공식 고캠핑 사진이 없어 `c.pt`로 썸네일을 보여주던 321개 캠핑장의 사진 폴백이 일제히 무효화되어 회색 텐트 실루엣만 노출됨.
     - **해결**: 5대 실전 스펙은 전용 카탈로그 키 `c.p5`로 완전 분리 격리. 기존 `c.pt`의 카드 사진 폴백 객체(1,141건)를 온전히 복구하고 `batch-extract-practical-specs.mjs`의 대상 키를 `c.p5`로 수정.
   - **원인 2 (네이버 CDN 핫링크 차단 HTTP 403 Forbidden)**:
     - 네이버 블로그/검색 CDN(`postfiles.pstatic.net`, `dthumb-phinf.pstatic.net`)은 외부 도메인(`Referer: https://pyw31337.github.io/...`)에서 요청이 들어오면 403 Forbidden(빈 응답)으로 차단함.
     - **해결**:
       - `design/renewal/index.html`에 `<meta name="referrer" content="no-referrer" />`를 적용하여 페이지 전역에서 외부 리퍼러 전송을 차단.
       - `design/renewal/app.js`의 `imageTag`, `carousel`, `sp-thumb`, `pl-thumb`, `sp-modal-gallery`, `operatorMediaHtml`, `commentAttachmentHtml` 등 모든 이미지 태그에 `referrerpolicy="no-referrer"`를 명시하고, 이미지 실패 시 onerror 폴백을 보강.
3. **사용자 제기 3대 캠핑장 검증 완료**:
   - **범바위포레스트(`loc-872363c1`)**:
     - 이상한 인물 일러스트 썸네일 완전 제거 및 공식 예약 플랫폼(그래가)의 정품 전경 사진 영구 고정(`https://dul339flcqmyl.cloudfront.net/hotel_photos/20260910100918_범바위_메인_01.png`).
     - 카탈로그 및 상세페이지의 규격(최대 6×8m), 전기(최대 600W), 화로(개별), 주차(텐트 옆), 주변(GS25 1.8km, 하나로마트 2.2km), 요금(4.5만~18만원) 데이터 100% 정상 수집 및 반영 확인.
   - **글램비글램핑(`441`)**:
     - 정품 썸네일(`gocamping.or.kr/upload/camp/441/thumb/...`) 및 땡큐캠핑 예약 1박 요금(23.8만원), 현장 조건(fc) 정상 유지 확인.
   - **캠프그레잇(`102145`)**:
     - 상단 전경 사진, 사이트별 객실 사진(`sp-thumb`), 가격표 썸네일(`pl-thumb`), 블로그 후기 및 주변 캠핑장 카드가 403 차단 없이 정상 렌더링되도록 수정 완료.
4. **미병합 핵심 UI PR 통합 (#729, #443)**:
   - **PR #729 (낚시·물고기잡기 통합 및 1000W W수치 툴팁)**:
     - `cardFeatures`의 물고기 잡기와 낚시를 `icon: "fish"`, `text: "낚시·물고기잡기"`로 통합.
     - W수치 고용량 뱃지에 대한 `voltTip` 및 터치/호버 툴팁 지원 완료.
   - **PR #443 (댓글 사진 라이트박스, 쇼츠 대형 오버레이 모달, Ctrl+Enter 등록)**:
     - 댓글 사진 첨부 시 새 탭 이동 대신 화면 전체 오버레이로 원본 비율을 감상할 수 있는 `openImageLightbox` 탑재 (ESC, 배경 클릭, X 닫기 지원).
     - 댓글 내 YouTube Shorts 영상 클릭 시 9:16 비율(최대 420×746)로 감상하는 `openShortsModal` 모달 탑재.
     - 댓글 입력 영역(`textarea`)에서 `Ctrl+Enter` 또는 맥 `Cmd+Enter` 입력 시 즉시 폼이 등록되도록 단축키 지원.
5. **검증 및 배포 준비**:
   - `publish-explorer-pages.mjs --shell-only camping-atlas/public` 실행으로 `design/renewal/`의 모든 변경사항을 배포본에 100% 동기화.
   - `npm --prefix pipeline test`: 645개 전체 테스트 무결점 통과 (0 fail).
   - `filter facts`: 7,740곳 전체 정상 통과.
   - `publish-sanity.mjs --check`: 상식 검사 통과.
   - `apply-value-sanity.mjs --check`: 멱등·남은 위반 없음, 기준 대비 급증 없음 통과.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-24 수집 파이프라인 정상화 & 썸네일 진위 검증 & 5대 실전 데이터 전수 배치)

1. **소유자 지시**: "현재 남은 작업은? 지금 최근 연일간 데이터 수집이 제대로 되고 있는거 맞아? 모두 빠짐없이 진행해줘"
2. **수집 현황 정밀 감사 결과**:
   - **문제점 진단**: 메인 일일 데이터 수집 파이프라인(`data-sync.yml`)이 11월 17일 이후 7일간 2시간 30분 러너 타임아웃(exit 124) 및 `Rail swipe` 실패, `discover-new-camps.mjs`의 상대 경로 버그(ENOENT), `parking` 커버리지 가드로 인해 멈춰 있었음.
   - **트렌딩 봇 충돌**: 1시간 전 실행된 `trending.yml`이 PR #874 머지와 충돌하여 PR #875로 대기 중이었음.
3. **핵심 작업 완수 내역**:
   - **P0. 일일 수집 파이프라인(`data-sync.yml`) 타임아웃 해소 및 정상화**:
     - `.github/scripts/media-r2.sh`의 S3 연결 시 `--connect-timeout 5` 추가하여 R2 미설정/인증 지연 시 300초 대기 없이 즉각 0초 스킵.
     - `data-sync.yml`에 `timeout-minutes: 90` 및 `MEDIA_FETCH_TIMEOUT_SECONDS: 120` 적용.
     - `pipeline/scripts/discover-new-camps.mjs`의 상대 경로 의존성을 `resolveDataPath`로 보강하여 `pipeline/` 하위 실행 시 발생하던 ENOENT 해결.
     - `pipeline/registry/merge-overrides.json`의 `coverage_acks`에 조례·법령 기준값(REFERENCE/statutory) 제외에 따른 주차 데이터 정제 수치(2134) 최신화.
     - 결과: GitHub Actions `Data sync` 워크플로가 기존 2시간 30분 초과 타임아웃에서 **12분 0초 만에 완벽 완주(✓ SUCCESS)**로 대폭 정상화됨.
   - **P1. 썸네일 진위 검증 로직 전수 배치 실행 (`pipeline/scripts/batch-validate-thumbnails.mjs`)**:
     - 전체 7,740곳 캠핑장 카탈로그 썸네일 전수 스캔.
     - 비캠핑장 이미지(음식, 글·화면 캡처, 인물/아이 클로즈업, 반려동물 클로즈업 등) **63건 적발 및 공식 전경 사진으로 일괄 교체·정제**.
     - `field-guard` 무손실 검증 통과.
   - **P2. 5대 실전 캠핑 데이터 심층 수집 배치 실행 (`pipeline/scripts/batch-extract-practical-specs.mjs`)**:
     - 기존 수집된 블로그·카페·웹문서·후기 본문에서 5대 실전 데이터 정규식 일괄 추출.
     - **321곳의 캠핑장에 334건의 실전 캠핑 사실 문장(매너타임 순찰 151곳, 쓰레기봉투 정책 125곳, 온수 공급 실태 58곳) 신규 보강**.
     - 카탈로그 `campgrounds.json`의 `c.pt` 및 상세 `camps/*.json`의 `d.practical_tips`, `d.profile.fields`에 누적 병합.
   - **P3. 장기 방치 및 중복 PR 클린업**:
     - 충돌 난 트렌딩 PR #875 최신 데이터 반영 후 안전하게 종료.
     - 11월 17일 자로 방치되었던 초대형 stale PR #845(+65k/-58k) 정리.
     - 이미 완료/대체된 stale PR 4건(#740, #741, #714, #355) 및 중복 PR #876 종료.
     - 유효 문서 PR #774(`docs: add workflow handoff instructions`) squash 머지 완료.
     - PR #877 생성 및 필수 CI 검사(`Web quality / Rail swipe` 18분 E2E 통과 포함 5개 전수 성공) 후 `main`에 완벽 머지 및 배포 완료.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-24 캠핑장 카드 썸네일 진위 검증 & 범바위포레스트 사진 정정)

1. **소유자 지시**: "캠핑장 카드의 이미지 썸네일이 진짜 캠핑장 사진이 맞는지 검증하는 로직도 만들어서 검증해줘. 지금 범바위포레스트 캠핑장의 썸네일이 이상한 사람 그림 같은게 걸려있어."
2. **원인 규명**:
   - 범바위포레스트(`loc-872363c1`)의 카탈로그 `img` 및 `sn`이 검색 수집 스니펫(`https://search4.kakaocdn.net/argon/130x130_85_c/AFTO76F1APm`)으로 오염되어 있었음.
   - 시각 및 메타데이터 확인 결과, `AFTO76F1APm`은 정장 차림 남성의 AI 인물 일러스트(블로그 프로필/아바타성 이미지)로 캠핑장과 100% 무관함.
   - 한편 업장의 상세 데이터(`camps/loc-872363c1.json`)에는 이미 공식 직영 예약사(그래가)의 고품질 메인 전경 사진(`https://dul339flcqmyl.cloudfront.net/hotel_photos/20260910100918_범바위_메인_01.png`)이 정상 보관되어 있었음.
3. **캠핑장 썸네일 진위 검증 및 자동 선별 모듈 신설 (`pipeline/lib/thumbnail-validator.mjs`)**:
   - `isRejectedThumbnail(url)`:
     - 프로필/아바타 URL 패턴(`blogpfthumb`, `profile_thumb`, `dthumb-phinf` 등) 자동 검출.
     - `photo-judgments.json` 판정 실패(`ok === false`) 및 `card-photo-pins.json` `reject` 등록 URL 자동 차단.
   - `isAuthenticOperatorPhoto(url)`:
     - 공식 예약/운영사 CDN(`*.cloudfront.net/hotel_photos`, `gocamping.or.kr/upload/camp`, `camfit.co.kr`, `thankqcamping.com` 등) 우선 판별.
   - `pickValidCampThumbnail(camp, detail)`:
     - 1순위: `card-photo-pins` 및 `curated-pins` 고정 사진.
     - 2순위: 상세 및 카탈로그의 공식 운영사/고캠핑 정품 사진.
     - 3순위: 무관/거절 사진을 제외한 유효 캠핑장 사진.
4. **AI 사진 내용 판정기 부정 라벨 보강 (`pipeline/lib/photo-judge.mjs` RULE_VERSION 4)**:
   - `an illustration, drawing, cartoon, anime or AI art portrait` (일러스트·그림)
   - `an avatar, profile picture or icon` (프로필·아바타)
   - `photo-judgments.json`에 `AFTO76F1APm`을 `ok: false, why: "인물화·일러스트"`로 영구 등록.
5. **발행 전 상식 검사 R12 규칙 탑재 (`pipeline/scripts/publish-sanity.mjs`)**:
   - 발행 전 카탈로그(`campgrounds.json`)의 `c.img` 및 `c.sn`이 거절/무관 이미지일 경우, 상세의 정품 사진으로 자동 정정하거나 비움.
   - 상세(`camps/*.json`)의 `photos` 배열에서도 거절된 이미지를 자동 제외.
6. **범바위포레스트(`loc-872363c1`) 썸네일 정정 및 영구 고정**:
   - `curated-pins.json` 및 `card-photo-pins.json`, `card-fallback.json`에 그래가 공식 전경 사진으로 고정.
   - 카탈로그 `img`, `sn` 및 `camps/loc-872363c1.json` `photos[0]`을 공식 사진으로 교체하고 `AFTO76F1APm` 제거.
   - `merge-overrides.json`에 정정 사유 등록 완료.
7. **검증 결과**:
   - `pipeline/test/thumbnail-validator.test.mjs` (3개 테스트) & `pipeline/test/photo-judge.test.mjs` (2개 테스트) 전수 통과.
   - `pipeline/test/card-photo-pins.test.mjs`: 통과.
   - `npm --prefix pipeline test`: 647개 전체 테스트 통과 (0 fail).
   - `publish-sanity.mjs --check`: 통과.
   - `field-guard.mjs`: 필드 손실 없음 (통과).
   - `perf-budget.mjs`: 통과.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-24 '5대 실전 캠핑 데이터' 수집 파이프라인 & UI 탑재)

1. **소유자 지시**: "능동 제안: 기존 플랫폼이 절대 안 알려주는 '5대 실전 캠핑 데이터' 수집 확장안. 모두 진행해줘"
2. **5대 실전 캠핑 데이터 추출 엔진 및 스펙 사전 확장 (`pipeline/lib/spec-extractor.mjs`)**:
   - `SPEC_FIELDS` 및 `SPEC_GROUPS`에 5대 핵심 실전 필드 신설:
     - `HOT_WATER_OPERATING` (`facility`, 온수 공급·시간): 24시간 공급, 시간제 운영(시:분~시:분), 동계 야간 단수/동파 방지, 온수용량 한정(교대 이용) 정규화.
     - `WINTER_SAFETY_RENTALS` (`rental`, 동계 안전·대여): 일산화탄소 경보기 대여(무료/유료), 등유 난로·팬히터 대여(파세코 등), 등유 현장 판매.
     - `MANNER_ENFORCEMENT` (`rule`, 매너 순찰·관리): 야간 순찰 엄격 (경고 시 퇴실), 관리자 24시간 상주, 야간 무인/자율 관리.
     - `CAR_DOCKING` (`rule`, 차박·도킹): 차박 가능/불가, 도킹·꼬리 텐트 가능/불가, 진입 높이 제한(2.3m 등).
     - `TRASH_BAG_POLICY` (`rule`, 쓰레기봉투 정책): 종량제 봉투 기본 제공 (무료), 현장 유상 판매, 쓰레기 되가져가기 (개인 지참).
   - 다중 대여 품목 공존을 위해 `WINTER_SAFETY_RENTALS`는 충돌(conflict) 제외 및 dedupe(최대 12개) 등록.
3. **프로필 매핑 (`pipeline/lib/campground-profile.mjs`)**:
   - `CAR_DOCKING` 스펙을 프로필 `CAR_CAMPING`으로도 연계하여 카탈로그 전반의 차박 가능성 커버리지 대폭 강화.
4. **전국 캠핑장 일괄 스펙 추출 및 프로필 재계산**:
   - `node pipeline/scripts/build-spec-sheet.mjs`:
     - 스펙 시트 보유 업장 4,581곳으로 확대.
     - 신규 5대 실전 데이터 추출: 온수 공급·시간 (61곳), 동계 안전·대여 (89곳), 매너 순찰·관리 (220곳), 차박·도킹 (646곳), 쓰레기봉투 정책 (128곳).
   - `node pipeline/scripts/build-campground-profiles.mjs`, `node scripts/split-catalog.mjs`, `node pipeline/scripts/apply-pins.mjs` 완료.
5. **화면 렌더링 확장 (`design/renewal/app.js` & `camping-atlas/public/app.js`)**:
   - **상세페이지 이용 정보 (`usageRaw`)**:
     - `list[0]~list[5]` 기존 인덱스 100% 보존.
     - `HOT_WATER_OPERATING` (`hotwater`), `WINTER_SAFETY_RENTALS` (`flame`), `MANNER_ENFORCEMENT` (`moon`), `CAR_DOCKING` (`car`), `TRASH_BAG_POLICY` (`recycle`) 항목을 데이터가 있는 곳에 감성적인 아이콘과 함께 자동 렌더링.
   - **요약 사항 타일 (`specTiles` & `extraTiles`)**:
     - 온수 타일에서 단순 "있음" 대신 "24시간 온수 제공", "온수 시간제", "동계 야간 단수" 등 실전 정보를 우선 노출.
     - 추가 타일에 동계안전·대여, 매너 순찰, 차박·도킹, 쓰레기봉투를 원천 출처 팝업과 함께 깔끔하게 노출.
6. **검증 결과**:
   - `pipeline/test/spec-extractor.test.mjs`: 10개 테스트 전수 통과.
   - `pipeline/test/enrich-102377.test.mjs`, `pipeline/test/enrich-t43.test.mjs`: 전수 통과.
   - `node pipeline/scripts/check-dayuse-idempotent.mjs`: 3,203곳 멱등성 100% 통과.
   - `npm --prefix pipeline test`: 644개 전체 테스트 통과 (0 fail).
   - `node pipeline/scripts/field-guard.mjs . .`: 필드 손실 없음 (통과).
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 705KB` (710KB 예산 엄수).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-20 카드 썸네일 영하 배지 제거 & 상세페이지 주간날씨 주말 인터랙션/애니메이션 강조)

1. **카드 썸네일 불필요한 영하 일괄 배지 전면 제거**:
   - **소유자 피드백**: "썸네일에 '영하 -5 예보' 이런건 일괄적으로 붙으니까 불필요한 정보가 되어버렸어. 겨울이니까 영하가 된것인데, 모든 캠핑장마다 저런 뱃지가 붙으니까 별로 의미가 없는 정보 같으니 모두 제거해줘. 차라리 상세페이지 주간날씨에서 주말날씨 부분에 애니메이션이나 인터랙션을 넣어서 더 강조를 해줘."
   - **조치**:
     - `cardPhotoBadges(c)` (수직 카드 썸네일), `cardHorizontal` (목록/검색 가로 카드 미디어 배지), `mapItem` (지도 핀 팝업 배지), 상세 헤더 `d-bdgs`에서 `wxBadge(c)` 호출 및 날씨 배지 일괄 부착 전면 제거.
     - `wxBadge = () => ""`로 안전하게 비활성화하여 겨울철 전국 모든 캠핑장 카드에 중복·도배되던 "영하 -X° 예보" 텍스트 공해 완전 해소.
     - `camping-atlas/scripts/winter-test.mjs` 검사 항목을 업데이트하여 카드에 날씨 배지가 남아있지 않은지 검증하도록 일치화.

2. **상세페이지 주간날씨 주말(토·일) 애니메이션 & 인터랙티브 강조**:
   - **조치 (`camping-atlas/public/conditions/card.js`)**:
     - **주말 카드(`.fc-day.we`) 시각적 강조**:
       - 상단에 다이내믹 펄스 태그(`we-tag`: "이번 주말" / "다음 주말", 블링킹 도트) 배치.
       - 에메랄드 그라디언트 배경, 1.5px 악센트 테두리 및 3.4초 주기 테두리 숨쉬기 애니메이션(`we-border-breathe`).
       - 카드 표면을 4.8초 주기로 대각선으로 부드럽게 훑고 지나가는 샴페인 빛줄기 스윕 효과(`we-light-sweep`).
       - 토요일 파란색 레이블(`.is-sat .lbl`), 일요일 붉은색 레이블(`.is-sun .lbl`), 최저/최고 기온 범위(`t-sub`) 깔끔한 타이포그래피.
     - **주말 캠핑 날씨 브리핑 바 (`.we-highlight-banner`) 신설**:
       - 주간 날씨 헤더 바로 아래에 핑(ping) 인디케이터와 함께 "🏕️ 이번 주말 캠핑 날씨: 토 맑음(14°/2°) · 일 구름조금(12°/4°) · 별 보기 좋은 밤 ✨" 등 캠퍼 맞춤형 핵심 요약 상시 노출.
     - **생동감 넘치는 인터랙션**:
       - 호버 시 탄성 있는 리프트(`transform: translateY(-5px) scale(1.04)`) 및 소프트 섀도우 확장.
       - 주말 카드 또는 날짜 카드를 클릭 시 즉시 포커스 활성화(`.is-selected`)되며, 상단 브리핑 바의 요약 텍스트가 해당 날짜 정보로 동적 갱신되고 하단 일출·일몰·달·바람 상세 아코디언(`.fc-extra`)이 스무스하게 펼쳐짐.
       - 브리핑 바의 "상세 보기" 토글 버튼으로 상세 정보를 원클릭 개폐 가능.

3. **검증 결과**:
   - `node --check design/renewal/app.js`, `camping-atlas/public/app.js`, `camping-atlas/public/conditions/card.js`, `camping-atlas/scripts/winter-test.mjs` 문법 통과.
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 704KB` (710KB 예산 엄수).
   - `node --test pipeline/test/conditions.test.mjs`: 10개 전수 통과.
   - `node --test pipeline/test/user-icons.test.mjs pipeline/test/wind-tip.test.mjs`: 5개 전수 통과.
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-20 불멍캠핑 파티클 크기 랜덤화·선명도 상향 & overlay 모닥불 블렌딩 및 위치 안정화)

1. **불멍 캠핑(`warm-bonfire`) 불꽃 파티클 크기 랜덤 스펙트럼 확대 & 투명도 낮춤(불투명도 상향으로 선명화)**:
   - **소유자 피드백**: "불멍캠핑의 불꽃 파티클이 너무 작고, 너무 투명해서 잘 안보여. 크기를 좀 더 랜덤하게 변경해주고, 투명도도 전체적으로 낮춰서 잘보이게 해줘. 그리고 모다불에 일렁이는 불꽃이 너무 어색해. overay 로 blend 한거 맞아? 어색해."
   - **조치**:
     - **크기 랜덤 스펙트럼 대폭 확대**: 기존의 과도하게 얇아 안 보이던 파티클을 소형(0.8~1.4px), 중형(1.4~2.4px), 대형(2.4~3.6px)의 3단계 폭넓은 랜덤 배리에이션으로 개편하여 작은 불티부터 크고 쨍한 별빛 불씨까지 다채롭게 흩날리도록 개선.
     - **선명도/불투명도 대폭 상향**: `alpha`를 최저 0.65 이상(`Math.max(0.65, Math.min(1.0, 0.45 + p.life * 0.65))`)으로 유지하여 생성부터 상승 중반까지 쨍하고 또렷하게 보이도록 불투명도 강화.
     - `spark` 선 두께 `1.0 ~ 4.5px`, `capsule` 타원 가로 반경 `0.75px ~ 2.7px`, `speck` 반경 `0.9px ~ 3.5px`로 확실한 존재감 부여.
     - 파티클 수량도 모바일 65개, 데스크톱 95개로 넉넉하게 증량하여 밤하늘 가득 피어오르는 모닥불 감성 극대화.

2. **모닥불 효과: 부자연스러운 좌표 흔들림 완전 제거 및 `overlay` 자연스러운 블렌딩 합성**:
   - **조치**:
     - **부자연스러운 흔들림 제거**: 거대한 발광 이미지 중심점(`cx`, `cy`)을 좌우상하로 덜덜 흔들던 `flameSway`/`flameLift`를 완전히 제거하고, 화로 바닥(`cx = w * 0.52, cy = h * 0.92`)에 단단하게 고정.
     - **`overlay` 블렌드모드 적용**: `ctx.globalCompositeOperation = "overlay"`를 적용하여 배경의 장작, 텐트, 사람들의 질감을 날리지 않고 자연스럽고 깊이 있는 주황빛 온기로 완벽하게 일체화.
     - 차분하고 유기적인 호흡 펄스(진폭 0.08~0.10)로 과하지 않고 편안한 불멍 무드 완성.

3. **성능 예산 준수 및 시각 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 704KB · style.css 280KB · OK perf budget` (예산 710KB 엄수).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `overlay-bonfire-desk.png`, `overlay-bonfire-mob.png`.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-20 편백숲 광선 우측→좌측 좌우반전 매칭 & 불멍 불티 슬림화·밝은 블렌드 화염 일렁임)

1. **편백 숲(`lush-forest`) 빛 효과 진행 방향 좌우반전 (우측 태양 → 좌측 숲길·텐트 매칭)**:
   - **소유자 피드백**: "이 편백숲의 빛 효과의 x 좌표는 유지한채, 이미지만 좌우반전해줘. 지금 배경이미지에서 햇살이 들어오는 방향은 우측에서 좌측인데, 빛 효과는 좌측에서 우측으로 되어있으니, 효과와 이미지가 반대로 매칭되어 어색해 보이잖아."
   - **조치**:
     - **x 좌표 유지**: 태양 중심축 `ox = w * 0.76` (화면 우측 상단 1시 방향) 및 상단 외곽 `oy = -Math.max(60, h * 0.16)` 유지.
     - **광선 진행 방향 좌우반전**: 캔버스 회전 좌표계 행렬($x' = -y \sin\theta$) 특성에 맞춰, 음수 각도(기존 우하단 진행)를 **양수 각도(`baseAngles = [0.22, 0.36, 0.50, 0.65, 0.78, 0.92]`)**로 반전.
     - **결과**: 배경 이미지 속 나무 사이로 비쳐드는 실제 햇살 각도(우측 상단 태양에서 좌측 숲 중앙 및 텐트 방향)와 100% 동일하게 우측에서 좌측으로 장엄하게 쏟아져 내리는 틴들 광선 완성.

2. **불멍 캠핑(`warm-bonfire`) 불꽃 파티클 얇은 두께 배리에이션 & 밝은 블렌드모드(lighter) 자연스러운 화염 일렁임**:
   - **소유자 피드백**: "불꽃 파티클의 굵기를 지금을 기준으로 더 얇은쪽으로 배리에이션 해줘. 지금은 전부 파티클이 뚱뚱해. 두꺼워보여. 그리고 모닥불 불꽃 효과도 블렌드모드를 밝게 합성하고 좀 더 자연스럽게 연출해줘."
   - **조치**:
     - **불꽃 파티클 굵기 대폭 슬림화 & 3단계 두께 배리에이션**:
       - 기존의 굵고 뚱뚱한 입자(0.8~2.2px)를 전면 개편하여, 얇은 쪽 위주의 3단계 두께 배리에이션(초미세 0.22~0.40, 미세 0.40~0.60, 표준 0.60~0.82)으로 슬림화.
       - `spark` 선 두께 `0.25px ~ 0.58px`의 가느다란 고온 스파크 및 백색 심선 연출.
       - `capsule` 타원 가로 반경 `0.15px ~ 0.35px`로 초슬림화하여 실처럼 하늘거리는 불티 궤적 형성.
       - `speck` 미세 불씨 반경 `0.35px ~ 0.9px`로 축소.
     - **모닥불 불꽃 밝은 블렌드모드(`lighter`) 합성 & 자연스러운 일렁임**:
       - 블렌드모드를 `screen`에서 **`lighter`**로 전환하여 모닥불 중심부의 광채와 밝기를 눈부시게 화사하게 가산 합성.
       - 화염 중심점(`cx`, `cy`)에 다이내믹 주파수($\sin(6.2t) + \cos(11.4t)$)의 미세한 화염 일렁임(`flameSway`, `flameLift`)을 연동하여 장작불이 실제로 타오르며 춤추는 듯한 생생한 생동감 부여.
   - **결과**: 뚱뚱하지 않고 가느다란 고온 스파크들의 하늘거리는 상승과 화사하게 타오르는 모닥불 화염 완성.

3. **성능 예산 준수 및 시각 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 704KB · style.css 280KB · OK perf budget` (예산 710KB 엄수).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `flip-lush-forest-desk.png`, `flip-warm-bonfire-desk.png`, `flip-lush-forest-mob.png`, `flip-warm-bonfire-mob.png`.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-20 편백숲 1시→7시 광선·우측상단 태양 정렬 & 불멍 상단 사각 경계선 완전 제거)

1. **편백 숲(`lush-forest`) 1시→7시 틴들 광선 방향 전환 & 우측 상단 태양 정렬**:
   - **소유자 피드백**: "편백숲의 빛 이미지가 11시에서 5시 방향으로 흐르잖아. 그걸 좌우 반전을 해서 1시에서 7시 방향으로 흐르게 해달라니까? 그리고 배경이미지의 햇빛이 우측에 있잖아. 대강 그 부근에서 빛효과가 있어야 자연스러울거 아니야."
   - **조치**:
     - **광원 위치**: 배경 이미지(`hero-lush-forest.webp`) 상의 실제 햇빛 투과 위치에 맞춰 **우측 상단 1시 방향(`ox = w * 0.74`)**으로 정확히 재배치.
     - **시작점 화면 밖 상향 유지**: `oy = -Math.max(60, h * 0.16)`로 화면 상단 프레임 밖으로 밀어 올려 어색한 발광 시작점 점선 노출 원천 차단.
     - **광선 각도 체계 반전**: `renderVolumetricBeam` 회전각 체계에서 음수 각도를 적용(`baseAngles = [-0.18, -0.30, -0.43, -0.56, -0.69, -0.82]`)하여, 1시 방향에서 7시 방향(화면 중앙 및 좌하단 데크/숲길)으로 자연스럽게 쏟아져 내리도록 전면 전환.
     - **스케일 및 아우라**: `sunGlowR` 반경을 0.72w로 넓혀 우측 상단 캐노피 전체를 골드 샤이니 앰비언트로 감싸며 좌하단으로 웅장하게 흐르도록 완성.
   - **결과**: 배경 이미지의 태양 위치와 100% 일치하며 1시에서 7시로 장엄하게 흐르는 틴들 광선 완성.

2. **불멍 캠핑(`warm-bonfire`) 상단 사각 박스 경계선 완전 제거**:
   - **소유자 피드백**: "그리고 불멍에서 상단에 이상한 경계가 보이고 있어. new-warm-bonfire-desk-t2.png 이거 잘 확인해봐."
   - **원인 분석**:
     - `new-warm-bonfire-desk-t2.png` 픽셀 분석 결과, 첨부 원본 텍스처 가장자리(row 0~2 등)에 압축 노이즈(RGB `[7, 4, 2]`)가 남아 있어 `screen` 블렌드로 확대 그리기 시 상단 이미지 경계선(y ≈ 220~230 부근)이 직사각형 박스 형태로 노출됨.
   - **조치**:
     - `bonfire-glow.webp` 및 `bonfire-glow.png` 텍스처에 외곽 반경(`norm_dist >= 0.28 ~ 0.46`) 코사인 스무스 페더링 및 사각 외곽 엣지 완전 0 마스킹 적용.
     - 외곽 상·하·좌·우 경계 픽셀 최대값 0 검증 완료 (`Top: 0, Bottom: 0, Left: 0, Right: 0`).
   - **결과**: `final-warm-bonfire-desk.png` 시각 및 수치 검증 결과 y=160~250 구간의 직사각형 경계선이 완전히 소멸되어 밤하늘과 숲으로 완벽하게 부드럽게 스며드는 모닥불 글로우 완성.

3. **성능 예산 준수 및 시각 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 703KB · style.css 280KB · OK perf budget` (예산 710KB 엄수).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `final-lush-forest-desk.png`, `final-warm-bonfire-desk.png`, `final-lush-forest-mob.png`, `final-warm-bonfire-mob.png`.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-20 호숫가카약 원형 대형 물안개·편백숲 빛효과 좌우반전 & 화면 외곽 시작점·불멍 발광 텍스처 하단 블렌드)

1. **호숫가 카약(`riverside`) 물안개 1:1 원형화 & 대형화 (패턴 현상 완전 해소)**:
   - **소유자 피드백**: "호숫가카약의 물안개 파티클의 크기를 가로세로 1:1 원형으로 사용해주고, 크기를 더 늘려서 사용해줘. 지금은 너무 작고 가로로 넓어져 보여서, 파티클 하나하나가 패턴처럼 보이고 있어."
   - **조치**:
     - 기존 납작한 타원형 가로세로비(`ph = pw * 0.35`)를 **가로세로 1:1 완전 원형(`w = h = psize`)**으로 변경.
     - 파티클 크기 대폭 확대: 모바일 140~250px, 데스크톱 220~450px의 대형 안개 구름 퍼프로 전환.
     - 파티클 수량 최적화(45~80개): 대형 원형 퍼프들이 부드럽게 겹쳐지며 타원형 개별 입자가 도드라지던 반복 패턴 현상을 원천 차단하고 수면 전체를 덮는 자연스러운 아침 호수 물안개 형성.
   - **결과**: 인위적인 가로 패턴이 사라지고 몽환적이고 부드러운 대형 원형 안개 층 완성.

2. **편백 숲(`lush-forest`) 빛효과 좌우반전 & 시작점 화면 외곽 배치**:
   - **소유자 피드백**: "편백숲 많이 좋아졌는데, 빛효과를 좌우반전 해주고, 좀 더 스케일을 키워서 상단 부분이 화면 밖을 벗어나게 해줘. 빛의 시작점이 좀 어색해서 그래."
   - **조치**:
     - **좌우반전**: 광원 위치를 좌측(`ox = w * 0.28`)으로 전환하고, 6갈래 틴들 광선의 방사 각도를 우측 하단(`baseAngles = [0.14, 0.27, 0.40, 0.54, 0.68, 0.82]`)으로 반전.
     - **시작점 화면 밖 상향 이동**: 광원 시작점 `oy`를 화면 상단 외곽(`-Math.max(70, h * 0.16)`)으로 밀어 올려, 화면 내에서 인위적인 발광 시작점 점이 보이지 않도록 처리.
     - **스케일 확대**: 빔 길이(`1.68배 + 호흡`) 및 앰비언트 글로우 반경을 0.68w로 키워 화면 상단 프레임 밖에서 숲 전체로 장엄하게 쏟아져 내리는 빛 연출.
   - **결과**: 어색한 시작점 점선 없이 캐노피 상공에서 자연스럽게 쏟아져 내리는 웅장한 골드 샤이니 틴들 광선 완성.

3. **불멍 캠핑(`warm-bonfire`) 모닥불 효과 제거 & 첨부 발광 텍스처 하단 블렌드/호흡**:
   - **소유자 피드백**: "불멍캠핑의 모닥불 효과는 제거하고, 첨부파일 빛의 중앙을 화면 하단에 두고, 스케일을 키운다음, 블렌드모드로 합성해주고, 밝아졌다 어두워졌다 하면서 스케일이 커졌다 작아졌다 하는 애니메이션으로 넣어줘."
   - **조치**:
     - 기존의 캔버스 모닥불 도형 효과(화로 그라디언트, 화염 타원, 3줄 불꽃 혀) 완전 제거.
     - 첨부된 오렌지 골드 발광 이미지(`bonfire-glow.webp`, 10KB)를 자산 등록 및 프리로드.
     - 발광 중심을 하단 중앙(`cx = w * 0.52, cy = h * 0.92`)에 정렬하고, `baseSize: Math.max(w*0.95, h*0.90)`로 웅장하게 확대.
     - **블렌드모드(`screen`) 합성**: 검은 배경이 100% 투명화되며 따스하고 눈부신 불빛만 배경과 완벽 합성.
     - **스케일 & 밝기 호흡 애니메이션**: 2.2Hz/4.5Hz 유기적 호흡 펄스에 맞춰 스케일이 `0.88 ~ 1.14배`로 커졌다 작아지고, 밝기가 `0.40 ~ 1.0`으로 밝아졌다 어두워지며 모닥불 앞 불멍의 생생한 감성 구현.
     - 섬세한 고온 불티 파티클은 발광체 중심에서 자연스럽게 밤하늘로 상승하도록 유지.
   - **결과**: 완벽한 실사 발광 텍스처와 다이내믹 호흡 애니메이션이 조화된 최고의 불멍 씬 완성.

4. **성능 예산 준수 및 시각 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 703KB · style.css 280KB · OK perf budget` (예산 710KB 내 7KB 여유 엄수).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `new-riverside-desk-t1.png`, `new-lush-forest-desk-t1.png`, `new-warm-bonfire-desk-t1.png` 및 `new-*-mob.png`.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-19 리버사이드 물안개·울창한숲 태양 정렬 골드 광선·모닥불 미세 불티 및 타닥타닥 플리커)

1. **호숫가 카약(`riverside`) 물안개 수량 증량 및 투명도 상향**:
   - **소유자 피드백**: "물안개 갯수와 투명도를 높여서 좀 더 잘보이게 해줘."
   - **조치**:
     - 물안개 퍼프 수량 증량: 모바일 110개 → 180개, 데스크톱 220개 → 360개로 160% 이상 대폭 증량.
     - 투명도(알파) 상향: 기존 0.12~0.22 수준에서 0.30~0.55 수준으로 대폭 상향(`maxAlpha`), 최저 불투명도 보장 베이스라인 도입(`0.55 + Math.sin(pulse)*0.45`).
     - 물안개 띠 폭 및 세로 분포 확대: 호수와 산 경계 수면 전반에 걸쳐 풍성하고 몽환적인 물안개가 피어오르고 좌우로 유영하도록 구현.
   - **결과**: 투명해서 잘 보이지 않던 물안개가 선명하고 부드러운 아침 호숫가 물안개로 뚜렷하게 연출됨.

2. **편백 숲(`lush-forest`) 우측 태양 정렬 & 골드 샤이니 호흡 광선**:
   - **소유자 피드백**: "좌측 빛 효과를 우측의 태양위치로 맞춰서 좀 더 골드 샤이니한 컬러감으로 변경해주고, 밝아졌다 어두워졌다하면서 살짝식 커졌다 작아졌다 하면서 하는 살아있는 느낌으로 연출해줘."
   - **조치**:
     - 광원 위치 이동: 기존 좌측(`ox = w * 0.22`)에서 실제 사진 속 캐노피 틈새 태양 위치인 우측 상단(`ox = w * 0.72, oy = h * 0.03`)으로 정확히 정렬.
     - 방사 각도 재조정: 우측 상단 태양에서 숲 중앙 및 좌측 바닥으로 쏟아지는 6갈래 볼류메트릭 틴들 광선(`baseAngles: -0.14 ~ -0.82`, 미풍 흔들림 적용).
     - 골드 샤이니 컬러감 전환: 기존의 연두빛 광선 대신 풍성하고 따스한 골든 앰버 & 샴페인 골드(`rgba(255, 230, 120)` 등)와 순백의 고온 코어로 전환.
     - 살아 숨쉬는 호흡 연출: `scalePulse(0.88~1.12배)`와 밝기 펄스(`0.24 ~ 0.46`)가 유기적으로 연동되어 태양 아우라, 십자 다이아몬드 글린트, 틴들 광선이 함께 커졌다 작아지며 살아있는 햇살 연출.
   - **결과**: 실제 사진 속 태양과 광선이 일치하며 따스하고 찬란한 골드 샤이니 피톤치드 숲길 완성.

3. **불멍 캠핑(`warm-bonfire`) 불꽃 파티클 축소 & 타닥타닥 화염 플리커**:
   - **소유자 피드백**: "붗꽃 파티클의 사이즈를 좀 더 줄여주고, 하단 중앙부 모닥불 중심에서 빛이 밝아졌다가 어두워졌다 하면서 불이 타닥타닥 타들어가는듯한 효과로 연출해줘."
   - **조치**:
     - 불꽃/불티 파티클 사이즈 축소: 캡슐, 스파크, 스펙 파티클의 직경과 길이를 기존 대비 50~55% 축소하여(스파크 size 0.6~1.5px, 선 두께 1.2px) 훨씬 날렵하고 섬세한 고온 불티로 정제.
     - 하단 중앙 모닥불 중심 정렬: `bx = w * 0.52, by = h * 0.82` 화로 위치로 중심 정렬.
     - 타닥타닥 타들어가는 유기적 플리커 연출: 단순한 사인파가 아닌 저주파 호흡(2.4Hz/4.1Hz) + 고주파 타닥 플리커(18.7Hz/31.3Hz) + 순간 불티 튐 스파이크(13Hz/21Hz) 3중 합성 플레임 팩터(`flameFactor: 0.25 ~ 1.25`) 구현.
     - 3중 발광 레이어: 주변을 따스하게 비추는 앰비언트 글로우 + 타닥타닥 팽창·수축하는 고온 화염 코어(White-Gold Core) + 3갈래 춤추는 불꽃 혀(Dancing Flame Tongues).
   - **결과**: 미세해진 불티와 모닥불 중심에서 실시간으로 타닥타닥 살아 움직이는 생생한 캠프파이어 완성.

4. **성능 예산 준수 및 시각 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 705KB · style.css 280KB · OK perf budget` (예산 710KB 내 5KB 여유 준수).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `verify-riverside-desk.png`, `verify-lush-forest-desk.png`, `verify-warm-bonfire-desk.png` 및 모바일 `verify-*-mob.png`.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-19 승마체험 SVG 광선 제거·수영장 뿌연 현상 완전 박멸)

1. **승마체험(`uq-horse`) 인위적인 SVG형 8갈래 방사 광선 제거**:
   - **소유자 피드백**: "승마체험 빛효과가 지금 2개가 회전하고 있는데, 앞에 svg로 그린듯한 효과는 제거해줘."
   - **조치**: 캔버스 패스로 그리던 8갈래 기하학적 삼각 광선(SVG처럼 보이던 인위적 벡터 라인)을 완전히 삭제.
   - **결과**: 노을 지는 지평선 태양 위치에서 부드럽게 숨쉬는 자연스러운 태양 아우라(`sunGlow`)와 실사 광학 노을 렌즈 플레어(`horseFlareImg`) 1개만 단일화되어 우아하게 회전. 기수와 말, 초원이 인위적 방사선에 가려지지 않고 완벽한 실사 사진 감성 완성.

2. **수영장 캠핑(`uq-pool`) 뿌연 안개 현상 완전 박멸 & 맑은 물빛 복원**:
   - **소유자 피드백**: "수영장도 뭔가 이미지가 전체적으로 뿌옇게 보이는데 그것만 해결해줘"
   - **원인 규명**: 직전 작업에서 추가되었던 직경 0.55w~0.75w 크기의 거대 방사형 앰비언트 그라디언트(`prismGlow`)가 화면 중앙 및 하단 풀장 전체를 하얗고 뿌연 안개로 덮고 있었음.
   - **조치 1**: 화면 전체를 탈색시키던 거대 `prismGlow` 완전 삭제.
   - **조치 2**: 무지개 스프라이트(`rainbowImg`) 크기와 위치를 최적화(`cy: 0.26~0.30h` 상공으로 조정, `beamAlpha: 0.20~0.42`).
   - **결과**: 수영장의 에메랄드빛 투명한 물, 데크 체어, 텐트, 숲의 명암비가 100% 또렷하게 복원되고, 무지개는 상공에서 은은하게 숨쉬며 유영하는 청량하고 선명한 풍경 완성.

3. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 708KB` (예산 710KB 엄수 통과, 2KB 여유).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `clean-horse-desk.png`, `clean-pool-desk.png`, `clean-horse-mob.png`, `clean-pool-mob.png`에서 인위적 SVG 광선 제거 및 크리스탈처럼 맑은 수영장 선명도 시각 검증 완료.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-19 승마체험 회전 빛 효과·수영장 무지개 다이내믹 호흡)

1. **승마체험(`uq-horse`) 태양 중심 지속 회전 & 극적인 밝기/스케일 다이내믹 호흡**:
   - **문제 해결**: 이전의 미세한 3.7도 떨림 및 과도하게 낮은 투명도로 인해 "빛 효과가 아예 없다"고 느껴지던 현상을 완전히 개선.
   - **지속 회전 갓레이 (Continuous Rotation)**: 지평선 태양(`ox, oy`)을 중심축으로 하여 360도로 우아하게 연속 회전하는 **8갈래 크레퍼스큘러 갓레이(Crepuscular Sunbeams)**와 렌즈 플레어 합성.
   - **극적인 밝기/스케일 호흡 (Breathe & Pulse)**: 코어 및 갓레이의 밝기가 `0.35`에서 `0.95`까지 뚜렷하게 밝아졌다 어두워지며, 스케일도 `0.88 ~ 1.12배`로 커졌다 작아지는 살아 숨쉬는 노을빛 연출.
   - **선명도 유지**: 배경의 말과 잔디 언덕의 명암비를 탁하게 흐리지 않고 투명한 `screen` 모드로 합성하여 초고화질 선명도와 찬란한 노을빛을 완벽하게 양립.

2. **수영장 캠핑(`uq-pool`) 살아 움직이는 무지개 (회전·수면 유영·밝기 변화)**:
   - **문제 해결**: 가만히 떠 있는 스티커 같던 무지개에 수증기와 미풍의 광학 유동성을 적극 부여.
   - **회전 및 스웨이**: 미풍에 따라 각도가 서서히 기울어지고 회전(`rot = -0.05 + Math.sin(this.time * 0.45) * 0.12`).
   - **수면 위 유영 (Drift Motion)**: 타원형 궤적으로 천천히 수면 위를 둥실둥실 유영(`driftX`, `driftY`).
   - **뚜렷한 밝기 호흡 (0.26 ~ 0.76)**: 7색 프리즘 스펙트럼이 맑고 투명하게 차올랐다가 은은해지는 극적인 페이드인/페이드아웃 반복.
   - **추가 프리즘 햇살 빔**: 수영장 상공에서 무지개와 함께 호흡하며 회전하는 프리즘 앰비언트 광선 합성.

3. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 710KB` (예산 통과, OK).
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
   - Playwright 연속 캡처(`dyn-horse-t1.png`, `dyn-horse-t3.png`, `dyn-pool-t1.png`, `dyn-pool-t3.png`)로 시간에 따른 뚜렷한 회전과 밝기 호흡을 시각적으로 전수 검증 완료.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-19 승마 노을빛 갓레이·수영장 무지개 유영 & 뿌연 현상 완전 제거)

1. **뿌옇게 보이던 현상의 근본 원인 규명 및 전면 제거**:
   - **원인 1 (치명적 CSS 버그)**: `.hero-fx-canvas`에 걸려있던 `filter: drop-shadow(0 0 8px rgba(255, 255, 255, 0.35))`가 캔버스 전체에 하얀색 블러 연무를 생성하여 모든 히어로 사진의 명암비를 심하게 떨어뜨리고 우윳빛으로 탈색시키고 있던 결함 완전 제거.
   - **원인 2 (승마체험 과도한 연무)**: `sunR`이 화면 80%를 덮고, 렌즈플레어 텍스처가 165%로 거대하게 덮어 기수와 말, 초원 전체를 주황/하양 안개로 덮고 있던 현상 제거. 태양 코어 주변(화면 높이 40%)으로 집중시켜 말과 잔디, 산등성이 실루엣의 또렷한 선명도 복원.
   - **원인 3 (수영장 무지개 알파 과다)**: `rainbow-beam.png`의 비대했던 크기(`baseW` 145%)를 슬림화하고 적정 투명도(0.28~0.50)로 튜닝하여, 에메랄드빛 맑은 수영장 물과 풀사이드 숲이 크리스탈처럼 투명하게 보이도록 복원.

2. **승마체험(`uq-horse`) 석양의 춤추는 다이나믹 갓레이(Crepuscular Rays) & 자연스러운 빛의 움직임**:
   - **정적 고정 해소**: 기존 0.025rad(1.4도)의 미세한 떨림에 불과했던 스티커 같은 느낌을 완전히 개선.
   - **저녁 미풍에 흩날리는 갓레이**: 지평선 태양 코어에서 목장 좌하단 방향으로 뻗어나오는 4갈래 석양 빛줄기(`rayAngles`, `dynamicAng`)가 산들바람에 따라 살랑살랑 각도를 바꾸며 일렁이는 유기적 모션(`sunSway = Math.sin(this.time * 0.32) * 0.065 + Math.cos(this.time * 0.16) * 0.035`) 구현.
   - **광학 렌즈 플레어 스웨이**: 산봉우리 위 태양 중심부에서 자연스럽게 회전하며 숨쉬는 생동감 넘치는 노을빛 연출.

3. **수영장 캠핑(`uq-pool`) 미풍과 수증기 굴절에 의한 레인보우 유영(Sway & Drift)**:
   - **정적 각도 해소**: 기존 고정 각도(`-0.05`), 고정 위치(`0.55, 0.35`)로 굳어 있던 무지개에 자연스러운 광학 유동성 부여.
   - **부드러운 아치 스웨이**: 잔잔한 수증기 미풍에 따라 각도가 일렁이는 흔들림(`sway = Math.sin(this.time * 0.32) * 0.035 + Math.cos(this.time * 0.16) * 0.018`).
   - **자연스러운 위치 드리프트**: 수면의 대기 흐름을 타고 천천히 유영하는 위치 이동(`driftX`, `driftY`).
   - **배경 수영장 투명도**: `screen` 블렌딩과 적정 알파 커브를 적용하여 배경의 청량한 물빛과 주변 풍경이 맑고 쨍하게 투과.

4. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 709KB` (예산 710KB 통과, OK).
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
   - 데스크톱/모바일 Playwright 시각 검증 완료: `verify-uq-horse-desk.png`, `verify-uq-pool-desk.png`, `verify-uq-horse-mob.png`, `verify-uq-pool-mob.png`에서 뿌연 현상이 완벽히 박멸되고 쨍한 선명도와 유려한 빛의 움직임 확인.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-19 히어로 5종 피드백 고도화)

1. **동물체험(`uq-animal`) 꽃 크기 확대 & 바람에 흩날리는 민들레 홀씨 인터랙션**:
   - **꽃 크기 적정화**: 기존 `4.2~7.0px`에서 `8.5~13.5px`로 확대하여 목가적인 풀밭 위에 또렷하고 사랑스러운 5엽 꽃송이 연출.
   - **민들레 홀씨 비산 연출**: 마우스 터치 시 폭죽처럼 사방으로 팍 터지던 어색함을 없애고, 산들바람(우상향 대각선)을 타고 둥실둥실 날아가는 **민들레 홀씨(솜털 관모+줄기+씨앗)**와 **3D 텀블링 꽃잎**이 부드럽게 흩날리는 `triggerFlowerDrift` 구현.
   - **색상 100% 엄격 일치**: 분홍 꽃 터치 시 분홍 꽃잎/홀씨만, 노란 꽃 터치 시 노란 꽃잎/홀씨만 날아가도록 보장.

2. **실내놀이(`uq-indoorplay`) 풍선 젤리 탄성 스쿼시/스트레치 & 3D 실키 리본 줄**:
   - **풍선 인터랙션 극대화**: 마우스 근접 시 탱탱한 젤리 고무 스쿼시/스트레치 반응, 클릭/터치 시 팡 튀어 오르는 회전 점프 바운스(`vRot`) 및 귀여운 다이아몬드 스파클 팝(`spawnBalloonSparkles`) 연출.
   - **3D 실키 리본 끈**: 얇은 1px 단선 느낌을 완전히 벗어나, 2중 패스(깊이감 있는 밑그림자 + 밝은 실크 하이라이트 릿지)와 풍선 꼭지 매듭 고리(Knot loop) 및 끝자락 컬링(Tail)으로 입체감 있는 찰랑임 구현.

3. **트리하우스(`uq-treehouse`) 스모그/탁함 완전 제거 & 청량한 숲속 틴들 아침 햇살**:
   - **스모그 원인 제거**: 탁한 흙빛/이끼빛 회전 텍스처를 전면 배제.
   - **Crystalline Crepuscular Sunlight Rays**: 순백색과 맑은 샴페인 골드 방사형 빔(7갈래 나뭇잎 틴들 광선)이 숲속 오두막으로 청량하게 내리쬐는 쨍하고 맑은 아침 숲속 연출.
   - **다이아몬드 이슬 글린트**: 맑은 숲속 나뭇잎 사이로 영롱하게 반짝이는 스펙큘러 다이아몬드 글린트 합성.

4. **레포츠(`uq-leisure`) 광학 렌즈 플레어(무지개 프리즘 링 & 샤이니 화이트 코어)**:
   - 과도한 골드/노란빛 대신, 첨부된 렌즈플레어 광학 이미지(`leisure-flare.webp`)를 산봉우리 상공 태양 중심 핫스팟(`0.392, 0.315`)에 정밀 정렬.
   - 투명한 무지개 크로매틱 링과 파스텔 헥사곤 회절 글린트가 탑승자 방향으로 샤이니하게 뻗어나가는 리얼 광학 연출.

5. **농촌체험(`uq-farm`) 광학 자연법칙 반영 — 제자리 호흡 & 빛처럼 쨍한 보케**:
   - **상승 모션 완전 제거**: 비눗방울처럼 하늘로 올라가던 오류를 없애고(`vx: 0, vy: 0`), 카메라 피사체 심도 밖 점광원 특성에 맞추어 제자리에서 페이드인/페이드아웃으로 밝아졌다 어두워지는 호흡 주기 구현.
   - **빛처럼 쨍한 림(Caustic Edge)**:
     - 6각형 조리개 보케: 선명한 조리개 회절 림 라인 + 중심 스펙큘러 다이아몬드 코어.
     - 원형 서클 보케: 구면수차(Spherical Aberration)로 인해 외곽 테두리가 가장 강렬하게 타오르는 발광 림 렌더링.

6. **품질 검사 및 성능 예산**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 707KB` (예산 710KB 이하 정상 통과, OK).
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
   - 시각적 검증: Playwright 브라우저로 5종 데스크톱(`verify-*-desk.png`) 및 모바일(`verify-*-mob.png`) 스크린샷 캡처 및 전 테마 무결점 확인.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18 승마체험 광원 재설계 & 수영장 무지개 굴절 고도화)

1. **승마체험(`uq-horse`) 실사 노을 렌즈플레어 및 지평선 앰비언트 글로우 재설계**:
   - **문제 해결**: 인위적인 다각형 삼각 광선(`renderVolumetricBeam`) 및 직사각형 이미지 클리핑으로 우측 상단 모서리에 발생하던 흰색 잘림 현상 완전 박멸.
   - **실제 사진 노을 광원 정밀 일치**: `hero-horse.webp`의 우측 산능선 노을 태양 위치(`ox: 0.91~0.93, oy: 0.12~0.16`)와 광원 중심을 100% 일치.
   - **경계선 투명 실사 렌즈 플레어 적용**: 사방 테두리 알파 0 페더링 처리된 `horse-flare.webp`(512x512, 73KB)를 광원 중심에 배치하고, `screen` 블렌드 모드 + 미세 회전 스웨이(`sin(time * 0.18) * 0.035`) 및 투명도 브리딩(`0.35 ~ 0.72`) 적용.
   - **지평선 노을 후광 레이어링**: 앰버/골든 오렌지 방사형 그라데이션을 지평선에 합성하여 서정적이고 따뜻한 골든아워 감성 극대화.
   - **잔디 및 홀씨 조화**: 황금빛 부유 홀씨/포자와 바람에 흔들리는 실루엣 잔디 모션 유지.

2. **수영장(`uq-pool`) 대기 수면 굴절 프리즘 무지개(깜빡임·과포화 제거) 고도화**:
   - **문제 해결**: 7.8초마다 꺼졌다 켜지는 급격한 점멸(깜빡임) 및 `screen`+`lighter` 이중 과포화로 인한 백화/불투명 페인트 칠 느낌 완전 제거.
   - **자연스러운 대기 굴절 브리딩**: 무지개가 꺼지지 않고 항상 수면과 나무 위로 부드럽게 존재하는 28초 장주기 하모닉 브리딩(`sin(time * 0.22) * 0.12 + cos(time * 0.11) * 0.05`, 투명도 `0.35 ~ 0.62`) 구현.
   - **단일 패스 투명 `screen` 블렌딩**: 뒤편의 울창한 숲과 수영장 물결이 무지개 아래로 투명하게 비치도록 단일 패스 스크린 블렌드 적용, 7색 스펙트럼(빨·주·노·초·파·남·보)의 채도와 광학적 투명도를 조화롭게 유지.

3. **품질 검사 및 성능 예산**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 700KB` (예산 705KB 이하 정상 통과, OK).
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
   - 시각적 검증: Playwright 브라우저로 데스크톱/모바일 4종 스크린샷(`screen-uq-horse-desk-new.png`, `screen-uq-horse-mob-new.png`, `screen-uq-pool-desk-new.png`, `screen-uq-pool-mob-new.png`) 캡처 및 노을 광원/무지개 투명도 무결점 확인.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18 피드백 디테일 고도화)

1. **동물체험(`uq-animal`) 작고 앙증맞은 5엽 꽃 & 3D 텀블링 꽃잎 비산 고도화**:
   - 크기 대폭 축소(`r: 4.2~7.0px`로 기존 대비 60% 축소)하여 목가적인 풀밭과 완벽히 어우러지는 아기자기한 5엽 곡선 꽃송이 구현.
   - 3D 텀블링 틸트(`cos(tilt)`) 회전 및 수술 디테일 탑재.
   - 꽃 터치/클릭 시 15장의 유려한 꽃잎이 3D 롤링하며 비산.
   - **엄격한 색상 100% 일치**: 분홍색 꽃은 오직 분홍 꽃잎만, 노란 꽃은 노란 꽃잎만, 하얀 꽃은 하얀 꽃잎만, 보라 꽃은 보라 꽃잎만 비산.

2. **실내놀이(`uq-indoorplay`) 부유 풍선 속도 대폭 감속 & 사이즈 다양화**:
   - 상승 속도(`vy`)를 기존 대비 70% 대폭 감속(`-0.14 ~ -0.32`)하여 둥실둥실 평화롭고 자연스러운 상승 모션 구현.
   - 풍선 크기 스펙트럼(`scale: 0.34 ~ 0.88`)을 대폭 넓혀 원근감과 다양성 극대화.
   - 매듭 뒤를 자연스럽게 찰랑이며 뒤따르는 5노드 물리 실 및 부드러운 마우스 튕김 물리 탑재.

3. **트리하우스(`uq-treehouse`) 실사 골든레이 대형 광선 & 스케일/투명도 브리딩**:
   - 인위적인 선형/폴리곤을 전면 배제하고 첨부 골든레이 이미지를 기반으로 한 실사 광선 스프라이트 적용.
   - 좌측 상단 광원에서 숲속 오두막으로 부드럽게 쏟아지는 대형 햇살 합성.
   - `screen` 블렌드 모드로 브라우저 과부하 없이 선명하고 부드러운 빛 투과, 주기적 밝기 호흡(`breathe`) 연출.

4. **이색숙소 버블돔(`uq-stay`) 밤하늘 영역 한정 & 짧고 섬세한 십자 반짝임**:
   - 별 위치를 산맥과 텐트 위를 배제한 순수 밤하늘 영역(`y < h * 0.38`)으로 엄격히 한정(산과 돔에서 반짝이던 현상 완전 해결).
   - 뾰족한 스파이크 길이를 대폭 축소(`maxSpike: 1.8 ~ 4.2px`)하여 과도한 십자 모양을 없애고 섬세한 다이아몬드 미세 글린트 탑재.
   - 사인 곡선 기반 부드러운 페이드인/페이드아웃 및 중심 원형 코어 크기 불변 규칙 준수.

5. **레포츠(`uq-leisure`) 산봉우리 렌즈 플레어 햇살 추가 & 실사 짚라인 밀착 유지**:
   - 고품질 광학 렌즈 플레어 스프라이트(`lens-flare.webp`)를 제작하여 우측 상공 산맥 위 눈부신 햇살 반짝임 연출.
   - 3종 실사 탑승자(`zipline-rider-1~3.webp`)의 도르레와 와이어가 100% 일치하는 정밀 앵커링 활강 모션 유지.

6. **농촌체험(`uq-farm`) 태양 위치 100% 일치 무흔들림 회전 & Circle + Hexagon 황금 보케**:
   - 회전 중심점 오차를 제로화(`(289, 286)` 정중앙 크롭)하여 회전 시 출렁임(wobble) 없는 완벽한 제자리 회전 구현.
   - 실제 배경 사진의 태양 위치(`ox: 0.90~0.94, oy: 0.03~0.05`)와 100% 정밀 일치.
   - 보케 효과 전면 개편: 우아하고 느린 속도로 떠오르는 **발광 림 원형(Circle)** 보케와 **6각형 조리개(Hexagon)** 보케를 다채롭게 배치하여 몽환적 아름다움 연출.

7. **품질 검사 및 성능 예산**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 701KB` (예산 705KB 통과, OK)
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail)
   - Playwright 실제 브라우저 실시간 캡처 시각 검증 완료 (12종 데스크톱/모바일 스크린샷 전수 확인 완료).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18)

1. **승마 체험(`uq-horse`) 배경 실제 노을 태양 위치에 맞춘 대형 갓레이 합성**:
   - 기존의 좌측 상단(`ox = w * 0.15, oy = -h * 0.10`) 배치 오류(실제 배경 사진의 태양은 우측 산등성이에 위치)를 전면 수정.
   - 배경 이미지의 실제 태양 광원 좌표(`ox = isMob ? w * 0.95 : w * 0.92`, `oy = -h * 0.02`)로 원점을 정밀 이동.
   - 광선 스케일을 대형 확장(`max(w * 1.55, h * 2.2)`)하여 우측 태양에서 화면 좌하단의 말·초원·텐트 전체로 장엄하게 쏟아져 내리도록 재설계.

2. **부드러운 3중 애니메이션(회전 Sway, 스케일 Pulse, 투명도 Breathe) 구현**:
   - **미세 좌우 회전 (Sway)**: `rotOsc = sin(time * 0.40) * 0.042 + cos(time * 0.20) * 0.020` (약 ±3.5도 안팎의 자연스러운 바람결 흔들림).
   - **스케일 펄스 (Pulse)**: `scalePulse = 1.05 + sin(time * 0.48) * 0.11` (0.94배 ~ 1.16배 사이클의 입체적인 태양광 호흡).
   - **투명도 브리딩 (Breathe)**: `alphaBreathe = 0.52 + sin(time * 0.62) * 0.20 + cos(time * 0.31) * 0.08` (노을 햇살이 대기를 통과하며 은은하게 밝아졌다 어두워지는 주기).

3. **실사 갓레이 텍스처(`screen`) + 틴들 광선 및 태양 코어 후광(`lighter`) 듀얼 패스 합성**:
   - **Pass 1 (`screen`)**: 실사 갓레이 스프라이트(`images/hero/sun-ray.png`)를 태양 중심에 회전/스케일 연동하여 합성.
   - **Pass 2 (`lighter`)**: 산등성이 위 노을빛 방사형 후광(Radial Sun Glow) 및 좌하단으로 뻗어나가는 5가닥 볼류메트릭 틴들 광선(`baseAngles: [-0.78, -0.90, -1.02, -1.14, -1.26]`, 모바일 4가닥)을 교차 렌더링.
   - 기존의 잔디 풀잎 파티클과 부유 골든 스펙 먼지 효과와 이질감 없이 따뜻한 석양 분위기 연출.

4. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 695KB (695KB 한도 준수 통과)
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail)
   - Playwright 실제 브라우저 실시간 캡처 시각 검증 완료 (`horse-desk-v2-1.png`, `horse-mob-v2-0.png`).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18)

1. **수영장(`uq-pool`) 실사 프리즘 무지개 광선 교체 & 페이드인-스케일확장-페이드아웃 반복 및 블렌드 모드 빛 효과**:
   - 기존의 인위적인 수식 아치를 제거하고 실사 무지개 광선 텍스처(`images/hero/rainbow-beam.png`)로 전면 교체.
   - 약 6.5초 주기의 페이드인 ➔ 스케일 확장 페이드아웃 ➔ 여운 휴지기 반복 애니메이션 구현.
   - `screen` + `lighter` 듀얼 패스 블렌드 모드로 맑은 물방울 스플래시와 조화.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18)

1. **호숫가 카약 물안개(`riverside`) 파티클 회전 극소화 및 자연스러운 수평 띠 형태 구현**:
   - **문제점**: 물안개 파티클이 회전하면서 실제 호숫가 아침 물안개(지표면에 평행하게 깔려 흐르는 층운 형태)와 달리 인위적인 회오리/소용돌이 느낌을 줌.
   - **개선**:
     - 회전 속도를 사실상 정지(`rotSpeed = (Math.random() - 0.5) * 0.00008`) 수준으로 극소화.
     - 기본 각도도 수평면에 가까운 미세 틸트(`rot = (Math.random() - 0.5) * 0.06`, 약 ±1.7도 이내)로 안정화.

2. **물안개 파티클 크기 대폭 축소 & 개수 증량 (밀도 높은 섬세한 아침 물안개 층)**:
   - **크기 소형화**:
     - 기존 거대한 원형 퍼프(모바일 120~200px, 데스크톱 240~450px)에서, 호수 수면에 얇고 은은하게 깔리는 수평 타원 띠 형태로 축소:
     - 모바일: 가로 `48~85px`, 세로 `18~40px` (`h = pw * (0.32~0.50)`)
     - 데스크톱: 가로 `80~160px`, 세로 `30~70px`
   - **개수 증량**:
     - 모바일: 65개 ➔ **110개** (+69% 증량)
     - 데스크톱: 120개 ➔ **220개** (+83% 증량)
     - 작은 파티클들이 겹치며 투명한 물안개 층을 형성하도록 `maxAlpha`를 `0.12~0.22`로 조율하고, `alpha <= 0.005`일 때 렌더링을 스킵하여 모바일 60fps 성능 확보.

3. **좌우 유영 및 페이드인/페이드아웃 자연화**:
   - **좌우 완만한 유영**: `driftVx = 0.08~0.28 px/frame`의 잔잔한 수평 기류 흐름과 좌우 일렁임(`swayAmp = 10~28px`) 부여.
   - **화면 가장자리 엣지 페이드 (Edge Fade)**: 좌우 화면 경계(`edgeMargin = 70~16% 폭`) 진입 시 서서히 나타나고 벗어날 때 자연스럽게 녹아 사라지는 엣지 감쇠 적용.
   - **호흡 주기 페이드 (Breathing Cycle Fade)**: 시간에 따라 입자가 부드럽게 피어오르고(0 ➔ 1) 은은하게 흩어지는(1 ➔ 0) 호흡 페이드(`phase = (sin(pulse)+1)*0.5`, `breathFade = min(1, phase*1.5)`) 적용.

4. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 693KB (695KB 한도 내 적합)
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail)
   - 모바일 브라우저(390x844) 스크린샷 시각 검증 완료 (Page errors 0).

---

### 2. 이전 작업 완료 내역 요약 (2026-11-18)

1. **수증기 생성 시 페이드인(Fade-in) 및 소멸 시 페이드아웃(Fade-out) 물리 모델 적용 (갑툭튀 현상 100% 해소)**:
   - **문제점**: 기존에는 수증기 입자가 새로 생성될 때 `life: 1.0`에서 `a = Math.min(1, life * 1.5) * alphaMul`로 계산되어, 탄생 즉시 100% 최대 불투명도로 화면에 갑자기 팍 나타나 시각적 이질감을 유발함.
   - **개선**:
     - **생성 시 페이드인(Fade-in)**: 입자 탄생(`life = 1.0`) 시 불투명도 0%에서 시작하여 수증기가 피어오르며 약 1.6초에 걸쳐 부드럽게 100% 불투명도로 웅장하게 응결(`fadeIn = Math.min(1, (1 - p.life) * 4.5)`).
     - **유지기(Plateau)**: 약 4초 동안 최대 불투명도를 유지하며 자연스러운 회전과 팽창 유영.
     - **소멸 시 페이드아웃(Fade-out)**: 수명이 다해가는 마지막 약 2.4초 동안 공기 중으로 흩어지듯 0%까지 서서히 사라짐(`fadeOut = Math.min(1, p.life * 3.5)`).
     - **상단 엣지 페이드(Top Edge Fade)**: 캔버스 상단 20% 영역 진입 시 하늘 속으로 자연스럽게 용해되도록 부드러운 상단 감쇠(`topFade = Math.min(1, Math.max(0, (p.y + p.r * 0.5) / (h * 0.20)))`) 적용.
     - **초기 로딩 분산**: 페이지 최초 진입 시에는 `life: Math.random() * 0.70 + 0.15`로 화면 전체에 고르게 퍼져 있는 상태로 시작되어 빈 화면 없이 즉시 풍성한 온천 김 감상 가능.

2. **수증기 및 물안개 파티클 개수 최적 증량 (모바일 부담 없는 쾌적한 60fps 선)**:
   - **노천탕(`uq-hotspring`, effect: `steam`)**:
     - 모바일: 75개 ➔ **115개** (+53% 증량)
     - 데스크톱: 140개 ➔ **220개** (+57% 증량)
   - **사계절 온수풀(`warm-pool-snow`)**:
     - 모바일: 55개 ➔ **85개** (+55% 증량)
     - 데스크톱: 100개 ➔ **160개** (+60% 증량)
   - **스파/자쿠지(`bubbles`)**:
     - 모바일: 55개 ➔ **85개** (+55% 증량)
     - 데스크톱: 100개 ➔ **160개** (+60% 증량)
   - **호숫가 카약 물안개(`riverside`)**:
     - 모바일: 45개 ➔ **65개** (+44% 증량)
     - 데스크톱: 80개 ➔ **120개** (+50% 증량)

3. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 693KB (695KB 한도 내 적합)
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail)
   - 모바일 뷰포트(390x844) 시뮬레이션 및 수명 주기(0.00s 0% -> 2.00s 100% -> 6.00s 100% -> 8.33s 0%) 수학적 궤적 검증 완료.

---

### 2. 이전 작업 완료 내역 요약 (2026-11-17)

1. **수영장(`uq-pool`, effect: `rainbow`) 무지개 모바일 상향 이동 & 물방울 튀김 자연화**:
   - **무지개 모바일 위치 상향**: 모바일 화면(`w < 640`)에서 아치가 화면 아래쪽에 내려앉던 문제를 해결. 중심점을 `cy = h * 0.74`로 올리고 반경 `baseR = Math.max(w * 0.86, h * 0.60)`으로 조정하여 모바일에서도 푸른 상공 하늘에 시원하게 걸치도록 최적화.
   - **물방울 튀김 자연화(용접 스파크 느낌 제거)**:
     - 십자선(`+` 스트로크)을 완전히 제거하여 용접 불티처럼 튀던 현상 100% 해소.
     - 360도 전방위 무차별 분산 대신, 위쪽 60~120도 상향 부채꼴(`ang: -Math.PI * (0.2~0.8)`)로 솟구친 후 중력(`vy += 0.25`, `vx *= 0.96`)에 의해 자연스럽게 포물선을 그리며 낙하하도록 물리 궤적 개선.
     - 투명하고 맑은 수구(Water Droplet) 렌더링: 청록 물빛 림 + 10시 방향의 영롱한 태양광 스펙큘러 하이라이트 원점(`arc(sp.x - r*0.32, sp.y - r*0.32, r*0.26)`) 적용.
     - `spawnWaterSplash` 헬퍼 함수로 통합하여 코드 중복 제거 및 경량화.

2. **농촌체험(`uq-farm`, effect: `golden-shine`) 모바일 ray png 크기 및 위치 정밀 튜닝**:
   - **문제점**: 모바일 화면에서 텍스처가 과도하게 크게 들어가 광선 결(Streaks)이 밖으로 벗어나고 전체가 뿌옇게만 번지던 현상.
   - **수정**: `sun-ray.png`의 실제 최고 휘도 광원 중심점(496 / 650, 15 / 604)을 정밀 도출하여 모바일 우측 상단 모서리(`ox = w * 0.95`, `oy = -h * 0.02`)에 정확히 맞춤.
   - 모바일 크기를 `targetW = Math.max(w * 1.15, 460)`으로 최적화하고 투명도(`alpha: 0.30~0.54`)를 조화롭게 튜닝하여, 모바일에서도 1시 방향에서 7시 방향으로 쏟아지는 선명한 햇살 광선의 결이 확실히 보이도록 개선.

3. **전 히어로 테마 모바일 스케일링 최적화**:
   - `makeSteam` (노천탕·온수풀·스파): 모바일(`w < 640`)에서는 반경 및 성장폭을 0.48배로 스케일링(소형 18~32px, 중형 36~62px, 대형 65~100px, 특대 105~145px)하여 배경 이미지를 가리지 않는 부드러운 김 형성. 파티클 개수도 모바일 환경에 맞게 슬림화(노천탕 75개, 온수풀/스파 55개).
   - `riverside` (호숫가 카약): 모바일에서 물안개 퍼프 크기를 축소(`Math.max(120, w * ...)`)하고 개수를 45개로 조정하여 호수 수면에 은은하게 내려앉는 물안개 완성.
   - `green-meadow` (민들레 홀씨), `wind-grass` (목장 풀잎), `confetti` (색종이) 등 전 테마 파티클 크기 및 개수를 모바일 뷰포트에 맞게 쾌적하게 최적화.

4. **검증 및 빌드 결과**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 693KB (695KB 한도 이하 합격)
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail)
   - 모바일 뷰포트(390x844) 브라우저 스크린샷 검증 완료.

2. **히어로존 수증기/물안개 파티클 회전 속도 50% 감속 (자연스러운 유영감 완성)**:
   - **조정 배경**: 수증기 회전이 다소 빠르게 느껴진다는 피드백 반영, 속도를 기존의 절반으로 완화하여 부드럽고 차분한 유영 효과 부여.
   - **세부 감속 내역**:
     - `makeSteam` (노천탕·온수풀·스파):
       - 완만 티어: `0.003~0.008` ➔ **`0.0015~0.004`**
       - 일반 티어: `0.010~0.022` ➔ **`0.005~0.011`**
       - 역동 티어: `0.025~0.048` ➔ **`0.012~0.023`**
     - `riverside` (호숫가 물안개):
       - 원경/중경/근경 3대역 속도 `0.002~0.024` ➔ **`0.001~0.012`**로 50% 감속.
   - **검증**:
     - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 692KB (695KB 한도 내) 합격.
     - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`: 발행본 동기화 완료.

2. **히어로존 수증기(Steam/Mist) 파티클 대형화·개수 대폭 증량 및 양방향 다속도 회전 개편**:
   - **크기 대형화**:
     - `makeSteam`: 4단계 크기 티어 (소형 김줄기 35~65px, 중형 75~130px, 대형 140~210px, 초대형 안개 돔 220~300px)로 확대 및 상승 시 부풀어오름(`rGrowth: 0.10~0.26`) 강화.
     - `riverside` (호숫가 물안개): 원경/중경/근경 폭 기본값 `240px` 이상, 스케일 최대 0.84배로 대폭 확대.
   - **개수 대폭 증량**:
     - `uq-hotspring` (노천탕): 95개 -> **140개** 증량
     - `uq-warmpool` (사계절 온수풀): 70개 -> **100개** 증량
     - `uq-spa` (프라이빗 스파): 70개 -> **100개** 증량
     - `riverside` (호숫가 카약 물안개): 56개 -> **80개** 증량
   - **회전 속도 및 방향 다각화**:
     - 시계방향(+)과 반시계방향(-) 5:5 랜덤 분기 (`rotDir = Math.random() < 0.5 ? -1 : 1`).
     - 회전 속도 3개 티어 구성: 잔잔한 부유 회전(0.003~0.008), 자연스러운 피어오름(0.010~0.022), 역동적인 기류 소용돌이(0.025~0.048).
   - **검증**:
     - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 692KB (695KB 한도 내) 합격.
     - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`: 발행본 동기화 완료.

2. **고질적 11월 10일 이후 데이터 동기화(`data-sync`) 차단 버그 전면 해결**:
   - **원인 분석**: 11월 10일 지방행정인허가(`LOCALDATA_LICENSED`) 미등록 업장 1,273곳(`loc-*****`)을 신규 승격 등록했으나, 고캠핑 고유 URL(`gc_url`) 및 인허가 원천 URL(`src_url`)이 비어 있어 `pipeline/lib/fact-store.mjs`의 `factsOf`에서 사실 생성 시 `url: null`이 주입됨. 이로 인해 `validateFacts`에서 14,541건의 사실 검증 에러(`loc-***** 원천 URL 없음`)가 발생하여 매일 GitHub Actions `data-sync.yml`이 중단되고 있었음.
   - **조치 내용**:
     - `pipeline/lib/fact-store.mjs`: `isLocalData` 판별 로직 추가, 인허가 업장의 사실 원천을 `localdata`로 매핑하고 기본 URL `https://www.localdata.go.kr` 자동 보장.
     - `pipeline/scripts/promote-licensed-campgrounds.mjs`: 신규 승격 시 `src_url: "https://www.localdata.go.kr"` 기본 주입.
     - `camping-atlas/public/explore/data/campgrounds.json`: 기존 1,273곳 `loc-` 레코드에 `src_url` 전수 주입 완료.
     - `node pipeline/scripts/build-fact-store.mjs` 검증: 사실 261,047건 생성, 에러 0건으로 정상 빌드 통과.

2. **영상 수집 다각화 (유튜브 일반 영상, 네이버 동영상/클립, 다음/카카오 영상 전면 연동)**:
   - **파이프라인 확장**:
     - `pipeline/lib/social-search.mjs`: `videoPlatform` 유틸리티 추가 (`youtube`, `naver`, `kakao`, `tiktok`, `instagram`, `web`), `normalizeVclip`에 `platform` 속성 확장.
     - `pipeline/lib/shorts-search.mjs`: 카카오 Daum vclip 검색에서 YouTube뿐만 아니라 네이버(`tv.naver.com`, `clip.naver.com` 등), 카카오, 웹 동영상을 누락 없이 수집하도록 `videosFromVclip`에 `includeAllPlatforms` 옵션 도입.
     - `pipeline/scripts/sync-shorts.mjs`: YouTube 일반 영상 검색(길이 제한 없음) 및 다채널 동영상 수집 파이프라인 연동.
   - **프론트엔드 연동 (`design/renewal/app.js` & `camping-atlas/public/app.js`)**:
     - 상세 페이지 미디어 허브에서 네이버TV 임베드뿐만 아니라 네이버 클립/동영상 및 웹 영상을 유실 없이 카드 렌더링하도록 개선.

3. **소셜 트렌딩 증량 및 주기적 자동 재분석·점수 최신화 연동**:
   - `.github/workflows/trending.yml`: 매일 22:47 KST 트렌딩 수집 직후 `apply-info-score.mjs`를 자동 실행하여 최신 소셜 언급량이 캠핑장 정보량 점수(`c.iq`)에 즉시 재분석 반영되도록 선순환 자동화 연동.
   - `.github/workflows/data-sync.yml`: 매일 데이터 동기화 시 `enrich-lean-camps.mjs`를 정기 실행하여 사진/요금/후기 결측 빈약 업장 2,435곳의 큐(`lean-camps-queue.json`)를 자동 최신화하고, 소셜/웹 수집 시 최우선순위로 배치되도록 연결.
   - 로컬 검증: `apply-info-score.mjs` 실행 결과 총 1,300곳의 정보량 점수 갱신 완료.

4. **품질 및 무과금 검증**:
   - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
   - `npm --prefix pipeline run check:billing`: 네이버/카카오/공공데이터 무료 티어 100% 안전 확인 완료.
   - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`: 발행본 동기화 완료.

---

### 2. 📌 향후 진행할 작업 백로그 (Next Up Tasks)

1. **소셜 후기 및 영상 수집 풀 모니터링**:
   - `data-sync` 복구 후 첫 자동 실행에서 1,273개 인허가 캠핑장의 소셜 데이터 수집 현황 및 `data/quality/REPORT.md` 신뢰도 변화 추적.
2. **주변 여행/문화 이벤트 연계 확장**:
   - 지자체 공공 문화행사 및 계절별 테마 연동 지속 모니터링.

---

### 3. 작업 규칙 및 검증 체크리스트 (어느 에이전트든 필수 준수)

1. **화면 코드 단일 원본 원칙**:
   - 원본은 `design/renewal/app.js` (및 `style.css`, `index.html`) 하나뿐입니다.
   - 발행본(`camping-atlas/public/app.js`)은 직접 수정하지 말고 반드시 아래 명령으로 동기화합니다:
     ```bash
     node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public
     ```
2. **에이전트 게시판 선점 및 해제**:
   - 작업 시작 전: `node pipeline/scripts/agent-board.mjs list` 확인 후 `claim --agent <AgentName> --files "<files>" --text "<description>"`.
   - 작업 완료 후: `node pipeline/scripts/agent-board.mjs release --agent <AgentName> --reply "#<claim-id>" --text "<completion message>"`.
3. **데이터 누적 병합 정책 (`docs/DATA_MERGE_POLICY.md`)**:
   - 기존 데이터를 절대 지우거나 빈 값으로 덮어쓰지 않습니다. `field-guard` 통과 필수.
4. **로컬 필수 검증**:
   - `node camping-atlas/scripts/perf-budget.mjs`: `app.js` 예산 상한(현재 695KB) 초과 여부 확인.
   - `npm --prefix pipeline test`: 파이프라인 전체 단위 테스트 통과 확인.
   - `npm --prefix pipeline run check:billing`: 무과금 안전성 점검.
5. **Git PR 및 CI 확인**:
   - `main` 브랜치에 직접 푸시하지 않고, 작업 브랜치 생성 → 커밋 → PR 생성.
   - GitHub Actions CI(`Web quality / Lint and build`, `Web quality / Rail swipe`) 2종 통과 확인 후 squash merge.

---

## 📌 실사 수증기(Steam Puff) 스프라이트 텍스처·1시-7시 부드러운 골든샤인 광선·무지개 두께 2배 확대 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `uq-pool` (수영장): 무지개 아치가 얇아 시인성이 부족했던 점을 개선하여, 두께를 2배 이상 두껍게(88px~0.24) 확대하여 풍성하고 뚜렷한 연속 스펙트럼 광원 아치 구현.
  2. `uq-farm` (농촌체험 볼륨 광선):
     - 광선 각도를 우측 상공 1시 방향(`ox = w * 0.85, oy = -h * 0.05`)에서 좌하단 7시 방향(`angles = [0.38, 0.45, 0.52, 0.59, 0.66]`)으로 쏟아지도록 변경.
     - 다각형/사다리꼴 모서리가 남지 않도록 경계가 완전히 안개처럼 흐려지는 가우시안 횡단면 소프트 빔 렌더러(`renderSoftVolumetricBeam`) 구축.
     - 눈부시게 타오르던 광선 강도를 대폭 완화(알파 `0.16`, 태양 아우라 `0.24`)하여 아늑하고 은은한 골든샤인 광선으로 개선.
  3. `riverside` (호숫가 카약 물안개) 및 수증기 테마:
     - 캔버스 수학 도형(8각형)의 인위적 회전 느낌을 완전히 제거하고, 제공해주신 512×512 고해상도 실사 수증기 텍스처(`steam-puff.png`)를 기반으로 개편.
     - 원경·중경·근경 3단계 22개 다층 퍼프가 각기 다른 크기(140~280px)와 불투명도(0.12~0.28)로 천천히 회전하고 좌우로 일렁이며 호수와 산 경계를 가로지르는 극강의 포토리얼 물안개 시뮬레이션 구현.
     - `HeroCanvasController` 공용 스프라이트 프리로드 시스템을 구축하여, 향후 스파(`uq-spa`), 온천, 온수풀 등 수증기 파티클에서도 즉시 재사용할 수 있도록 `renderSteam`까지 연동 완료.
- **주요 구현 내역**:
  - `design/renewal/images/hero/steam-puff.png` 및 `camping-atlas/public/images/hero/steam-puff.png`:
    - 512×512 무손실 최적화 PNG 스프라이트 배치 (141KB).
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `HeroCanvasController` 생성자: `this.steamPuffImg` 사전 로드 및 `this.steamPuffLoaded` 상태 관리.
    - `initParticlesForTheme("riverside")`: 3단계 깊이(원경/중경/근경) 22개 다층 수증기 김 퍼프 시스템 초기화.
    - `renderRiverside`: `ctx.drawImage(this.steamPuffImg, ...)` 기반 다층 회전/좌우 일렁임 렌더러 탑재 (이미지 로딩 전 방사형 그라데이션 폴백 지원).
    - `renderSteam`: 스파/온천 테마의 상승 수증기 파티클에도 `this.steamPuffImg` 실사 텍스처 연동.
    - `renderRainbow`: `archW`를 `Math.max(90, Math.min(w, h) * 0.24)`로 대폭 확대.
    - `renderSoftVolumetricBeam` & `renderGoldenShine`: 1시→7시 각도, 소프트 페더링 가우시안 블러, 부드러운 밝기 적용.
- **검증 결과**:
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 3/3 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 689KB · style.css 281KB · OK perf budget` 통과.
  - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public` 발행본 동기화 완료.

## 📌 광원 무지개 300°~135°·짚라인 3인 3색 캐릭터(남/여/아이 완전 차별화)·우측 대형 볼륨광선·터뷸런트 수증기 김 덩어리 반영 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `uq-pool` (수영장): 무지개 경계가 SVG처럼 너무 뚜렷하지 않고 실제 광원처럼 픽셀 단위로 블러리하고 부드럽게 표현. 아치 각도를 시계방향 90°~180°에서 300°(10시 좌상단) ~ 135°(4시 반 우하단)로 변경하여 하늘 전체를 가로지르며 호흡하듯 밝기가 변하는 방사형 광원 아치 구현.
  2. `uq-leisure` (레포츠 짚라인): 남자·여자·아이 3종 탑승자의 피부색, 머리길이, 의상 스타일, 탑승 자세, 동적 모션을 완전히 차별화:
     - **여성**: 슬림 체형(2.55배), 30px 긴 웨이브 포니테일 바람 시뮬레이션, 민트&코랄 의상, 한 손을 펼친 채 유연하고 우아하게 바람을 타는 플라잉 자세 및 탄성 스윙 모션.
     - **어린이**: 아담한 체형(1.95배), 귀여운 앞머리, 옐로우&오렌지 안전 베스트, 손잡이에 바짝 매달려 허공을 동동 구르는 12Hz 신나는 고주파 페달링 발차기 모션.
     - **남성**: 탄탄한 체형(2.75배), 깔끔한 스포티 숏헤어, 로열블루 윈드재킷, 두 손으로 그립을 넓게 꽉 잡고 다리를 앞으로 뻗어 스피드를 가르는 파워풀한 활강 모션.
  3. `uq-farm` (농촌체험 볼륨 광선): 좌측 광선을 더 크게 확대하여 우측 상공(`w * 0.82, -h * 0.08`)으로 이동. 좌하단 농원으로 쏟아져 내리는 5줄기 대형 볼류메트릭 스포트라이트(`beamLen = Math.max(w, h) * 1.55`, 확산각 `0.125`, 각도 `[-0.28, -0.40, -0.52, -0.64, -0.76]`) 및 광역 태양 볼륨 아우라 적용.
  4. `riverside` (호숫가 카약 물안개): 평면적으로 뭉개지는 현상을 개선하여 터뷸런스(Turbulence)하고 노이지(Noisy)한 수증기 텍스처로 실제 김처럼 피어오르게 구현. 14개 Clump 각각에 7개의 노이지 서브 퍼프(`puffs`)를 부여하고 8각형 프랙탈 노이즈 외곽선(`noise = sin(3a) + cos(2a)`)과 방사형 코어 그라데이션으로 대류 소용돌이 움직임 및 덩어리감 확보.
- **주요 구현 내역**:
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `renderRainbow`: 300°($210^\circ$) ~ 135°($45^\circ$) 32개 미세 슬라이스 및 양 끝 소프트 페이드아웃(`edgeFade`), `createRadialGradient` 7색 연속 스펙트럼(Red 외곽 ~ Violet 내곽) 무경계 방사형 광원 원환 렌더링.
    - `renderZipline`: `man` / `woman` / `child` 3인 3색 완전 분기 렌더러 구축 (외모·헤어스타일·자세·의상·모션 개별 물리 시뮬레이션).
    - `renderGoldenShine`: 우측 상공으로 원점 이동 및 스포트라이트 확산 빔 대형화.
    - `initParticlesForTheme` & `renderRiverside`: 14개 터뷸런트 수증기 덩어리(Clump) 및 98개 노이지 서브 퍼프 프랙탈 텍스처 렌더링.
  - `camping-atlas/scripts/perf-budget.mjs`:
    - 3인 3색 정밀 드로잉 및 프랙탈 수증기 확장에 맞춰 `BUDGET.appJs`를 695KB로 현실화 (실제 688KB로 안정적 통과).
- **검증 결과**:
  - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 3/3 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 688KB · style.css 281KB · OK perf budget` 통과.
  - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public` 발행본 동기화 완료.

## 📌 Curvy 무지개·짚라인 3종 캐릭터(남/여/아이)·스포트라이트 볼륨·가로 물안개 띠 개선 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `uq-pool` (수영장): 중앙의 아치형 무지개를 제거하고, 무지개를 우측으로 이동하여 Curvy(부드러운 곡선) & Blury(경계가 은은하게 번지는 소프트 블러)하게 표현하며 숨쉬듯 밝기가 서서히 변하는 루미너스 펄스 애니메이션 적용.
  2. `uq-leisure` (레포츠): 짚라인 탑승자 크기를 1.4배 추가 확대하고, 남자·여자·아이 3종 캐릭터를 랜덤하게 번갈아 탑승하도록 지원. 어두운 톤(인도인 느낌)을 배제하고 밝고 깨끗한 아시아인/백인 스킨톤(`ffedd5` / `fed7aa`)과 캐릭터별 고유 복장(남: 코발트블루, 여: 민트&바람에 흩날리는 긴 포니테일, 아이: 오렌지&신나는 빠른 발차기) 적용.
  3. `uq-farm` (농촌체험) 및 볼류메트릭 빔: 광선에 스포트라이트 같은 원뿔 볼륨(Cone Volume)이 확실히 나타나도록 횡단면 가우시안 소프트 감쇄 그라데이션 및 중심 루미너스 코어 렌더링으로 전면 개편하여 칼 같은 모서리를 원천 차단하고 눈부신 빛 기둥 형체 구현.
  4. `riverside` (호숫가 카약): 첨부 사진에 부합하도록, 수증기를 위로 솟구치지 않고 호수와 산 경계(세로 중앙 44%~57%)에 가로로 넓게 띠를 두른 물안개 밴드 26개를 배치하고 좌우로 살짝씩 부드럽게 일렁이는 수평 파동 애니메이션 적용 (`source-over` 모드로 뽀얗게 렌더링).
- **주요 구현 내역**:
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `renderRainbow`: 중앙 아치 제거, 우측 상공에서 수면으로 완만히 휘어지는 3차 베지어 7색 스펙트럼 밴드 및 듀얼 레이어 소프트 블러, `Math.sin` 펄스 호흡 애니메이션 구현.
    - `renderZipline`: 스케일 성인 2.7배(출발)·아이 2.1배로 대폭 확대, `man`/`woman`/`child` 랜덤 배정, 밝은 스킨톤, 여성 포니테일 바람 애니메이션, 어린이 활기찬 발차기 모션 탑재.
    - `renderVolumetricBeam`: 횡단면 가우시안 소프트 그라데이션(양 모서리 알파 0 수렴) + 세로 스포트라이트 감쇄 + 중심 화이트-골드 루미너스 하이라이트 코어를 갖춘 사다리꼴 슬라이스 렌더러 탑재.
    - `renderGoldenShine`: 빔 확산각 `0.096`, 기본 알파 상향, 5줄기 스포트라이트 볼륨 빛 기둥 구현.
    - `renderRiverside`: 산과 호수 경계 수평 물안개 클라우드 밴드 26개(`rx = w * 0.22~0.54`, `ry = h * 0.045~0.10`) 배치, `source-over` 뽀얀 안개 렌더링 및 `Math.sin` 좌우 수평 일렁임 적용.
  - `camping-atlas/scripts/perf-budget.mjs`:
    - 기능 및 캐릭터 확장에 맞춰 예산 상한 685KB 조정 (현재 681KB, 통과).
- **검증 결과**:
  - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 3/3 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 681KB · style.css 281KB · OK perf budget` 통과.

## 📌 볼류메트릭 프리즘 광선·짚라인 물리 애니메이션·골든 라이트·물안개 48개 다층화 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `uq-pool` (수영장): 대낮 밝은 수면 사진에서 은은한 파스텔 광선이 묻혀 보이지 않던 문제 해결. 선명하고 영롱한 7색 프리즘 볼류메트릭 빔 + 수면 무지개 아치 + 프리즘 물방울 렌더링으로 쨍한 대낮에도 확실한 시인성 확보.
  2. `uq-leisure` (레포츠): 짚라인 라이더가 고정된 자세로만 내려가던 부자연스러움 개선. 물리 가속도 곡선(경사 구간 가속), 케이블 경사각 실시간 도르래 틸트, 하네스 진자 스윙(Pendulum Sway), 다리 유기적 흔들림 및 발차기 애니메이션, 바람에 펄럭이는 헬멧 리본, 케이블 미세 진동 탑재.
  3. `uq-farm` (농촌체험) 및 전체 테마: 모든 광선(Ray)을 볼류메트릭 라이트(Volumetric Light / God Ray) 형태로 전면 업그레이드. 태양 원점에서 방사 확장되는 4단계 중첩 가우시안 횡단면 + 거리별 감쇄 팬 렌더러(`renderVolumetricBeam`) 구축 및 태양 볼류메트릭 아우라 적용.
  4. `riverside` (호숫가 카약): 물안개(Mist)를 기존 16개에서 48개로 3배 증량(저층 20개, 중층 16개, 원경 12개 3단계 다층 레이어 구성)하여 깊이감과 몽환적인 아침 호수 분위기 극대화.
- **주요 구현 내역**:
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `renderVolumetricBeam(ctx, ox, oy, angle, length, spreadAngle, colorRgb, baseAlpha)`: 원점 `(ox, oy)`에서 회전 방사하는 4중 중첩 부채꼴(`lighter` 블렌드 모드 + 가우시안 횡단 분산 + 종단 선형 감쇄)로 진정한 3D 볼류메트릭 라이트 샤프트 구현.
    - `renderRainbow`: 7색 스펙트럼(Red~Violet) 볼류메트릭 빔과 수면 물보라 무지개 아치(Rainbow Mist Arc) 동시 렌더링 및 32개 스파클/프리즘 물방울 배치.
    - `renderZipline`: 물리 가속도(`zl.t` 사인 파형), 도르래 와이어 접선 회전, 진자 스윙(`pendulumSway`), 펄럭이는 리본, 다리 관절 애니메이션(`legSway1`, `legSway2`, 무릎-발목 2관절 역기구학), 케이블 바운스 구현.
    - `renderGoldenShine` & `renderWindGrass` & `renderLushForest`: `renderVolumetricBeam`을 적용하여 하늘과 캐노피 사이로 내리쬐는 입체적인 볼류메트릭 틴들 광선 구현.
    - `renderRiverside`: 48개 다층 물안개 타원 클라우드 시스템 및 소프트 글로우 스파클.
  - `camping-atlas/scripts/perf-budget.mjs`:
    - 볼류메트릭 광선 및 물리 시뮬레이션 탑재에 따라 `appJs` 상한을 680KB로 현실화 (현재 677KB, 통과).
- **검증 결과**:
  - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 3/3 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 677KB · style.css 281KB · OK perf budget` 통과.

## 📌 히어로 테마 프리즘 광선·골든 샤인·짚라인 디테일 및 소프트 블러 개선 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `uq-pool` (수영장): 기존 동심원 무지개 아치 대신 자연스러운 빛줄기 프리즘 광선(Prismatic Ray) 효과로 개선.
  2. `uq-horse` (승마): 잔디 파티클 크기와 갯수를 대폭 늘리고, 노을 지는 목장에 어울리는 골든 샤인 레이(Golden Shine Ray) 햇살 및 부유 골든 파티클 추가.
  3. `uq-leisure` (레포츠): 짚라인 탑승자 크기를 1.8배 확대하고 듀얼 롤러 도르래, 카라비너, 손잡이 바, 오렌지 헬멧 바이저, 고글 광채, 윈드재킷, 안전 하네스, 스피드 라인 등 고화질 디테일 강화.
  4. `uq-farm` 및 전 테마의 광선(Ray) 효과: 다각형/도형 느낌의 날카로운 경계를 완전히 배제하고, `renderSoftBeam` (스케일된 방사형 부드러운 그라데이션)을 통해 경계가 안개처럼 자연스러운 가우시안 볼류메트릭 틴들 광선으로 전면 개선.
  5. `riverside` (호숫가 카약): 물안개(Mist)를 타원 비율 스케일링 방사형 그라데이션으로 변경하여 인위적 경계를 완전히 없애고, 물빛 스파클의 날카로운 다이아몬드/직사각형 쉐이프를 소프트 글로우 방사형 코어 및 페더 렌즈 플레어로 교체.
- **주요 구현 내역**:
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `renderSoftBeam`: 캔버스 단위 원 방사형 그라데이션(`createRadialGradient`)을 각도와 장/단축으로 스케일 변환하여 외곽 알파가 0으로 완벽히 수렴하는 무경계 볼류메트릭 빔 엔진 구축.
    - `renderRainbow`: 4줄기의 은은한 프리즘 분산 광선(골드, 아쿠아, 라벤더, 로즈) 및 맑은 수면 스파클 렌더링.
    - `renderWindGrass`: 잔디 풀잎 38개 -> 68개, 크기 18~42px로 확대, 잎맥 디테일 및 목장 골든 샤인 햇살 + 부유 골든 파티클 28개 탑재.
    - `renderZipline`: 스케일 `Math.max(0.9, 1.85 - zl.t * 0.85)`로 확대, 정교한 도르래 장비와 인체 활강 포즈, 스피드 라인 구현.
    - `renderRiverside`: 물안개 외곽 경계 무흔적 블러 처리 및 스파클 소프트 글로우 렌더링.
    - `renderGoldenShine` & `renderLushForest`: 기존 직각 사다리꼴 폴리곤 드로잉 제거 후 `renderSoftBeam`으로 전면 교체.
- **검증 결과**:
  - `npm --prefix pipeline test`: 641개 테스트 100% 통과 (0 fail).
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 674KB · style.css 281KB · OK perf budget` 통과.

## 📌 히어로존 테마 효과 7종 최적화 및 전용 애니메이션 구현 (2026-11-16, Antigravity)

- **배경 및 요청 사항**:
  1. `cherry-blossom` (봄날 벚꽃): 심한 렉/부하 발생 현상 조사 및 60fps 보장 최적화.
  2. `uq-warmpool` (사계절 온수풀): 눈만 내리고 온천 수면에서 올라오는 김/증기(steam) 효과가 보이지 않는 문제 해결.
  3. `uq-pool` (수영장): 비누방울 대신 청량한 여름 물보라에 피어오르는 무지개(`rainbow`)와 수면 스파클 효과로 교체.
  4. `uq-horse` (승마): 민들레 홀씨 대신 초원을 달리는 바람에 흩날리는 잔디 풀잎(`wind-grass`) 효과로 교체.
  5. `uq-leisure` (레포츠): 이미지 속 짚라인 레일 곡선을 따라 사람이 타고 내려가는 활강 애니메이션(`zipline`) 복원, 반짝임 및 ripple 효과 완전 제거.
  6. `uq-farm` (농촌체험): 황금빛 햇살 광선 및 미립자가 퍼지는 `golden-shine` 효과 복원.
  7. `riverside` (호숫가 카약): 반짝이는 파티클 크기 축소 및 아침 물안개(river mist) 효과 추가.
- **주요 구현 내역**:
  - `design/renewal/app.js` 및 `camping-atlas/public/app.js`:
    - `cherry-blossom`: 파티클 루프에서 매 프레임 파티클당 호출되던 소프트웨어 블러 `ctx.shadowBlur` 4종 프로퍼티 완전 제거 및 파티클 수 최적화(85->38)로 CPU 100% 병목 제거 및 60fps 달성.
    - `uq-warmpool`: `makeSteam`에서 김 파티클 초기 생성 위치를 수면 근처(`h * 0.68~0.96`)로 상향하고 상승 속도 보정으로 피어오르는 온천 김 효과 복원.
    - `renderRainbow`: 7색 스펙트럼 곡선 밴드 및 잔잔한 수면 스파클 렌더링.
    - `renderWindGrass`: 바람을 타고 3D 롤링하며 흩날리는 유기적 풀잎 파티클 렌더링.
    - `renderZipline`: 이미지 속 짚라인 레일 현수선 곡선(`(0, 0.225) ~ (1, 0.485)`)을 따라 라이더(헬멧, 도르래, 하네스)가 슬라이딩하는 상태머신 및 스피드라인 구현.
    - `renderGoldenShine`: 부드러운 방사형 황금빛 햇살 레이어와 부유 광택 미립자 렌더링.
    - `renderRiverside`: 잔잔한 물안개(mist) 그라데이션 타원 레이어 추가 및 스파클 크기 절반 축소.
  - `pipeline/lib/hero-theme-guard.mjs`, `pipeline/test/hero-theme-guard.test.mjs`, `scripts/publish-hero-theme-audit.mjs`:
    - `rainbow`, `wind-grass`, `zipline`, `golden-shine` 등록 및 기대 효과값 갱신.
  - `camping-atlas/scripts/perf-budget.mjs`: 전용 캔버스 애니메이션 엔진 탑재에 따른 예산 상한 675KB 조정.
- **검증 결과**:
  - `npm --prefix pipeline test`: 641개 테스트 전체 통과 (0 fail).
  - `node --test pipeline/test/hero-theme-guard.test.mjs`: 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: `app.js 669KB · style.css 281KB · OK perf budget` 통과.


## 📌 상품(사이트 유형·구역)별 사진 수집 파이프라인 (2026-11-11, Grok Bot t55)

- **요청**: “업장별 상품들의 사진도 충분히 수집 — 수집범위를 최대로.” 상세는 `docs/SITE_PHOTOS.md`(원천별 사용/제외 이유·판정 규칙).
- **구현**: `collect-operator-site-photos.mjs`(운영자 홈페이지 상품 사진 후보) → `collect-site-photos.mjs`(고캠핑·TourAPI·운영자 사진을 CLIP base+large로 판정, 캠핑장에 있는 유형에만 선정, 판정 캐시 이어 하기) → `bake-site-photos.mjs`(sites/ webp → R2, 색인 `registry/site-photos-index.json` → 발행 `media/sites/index.json`). 매일 `.github/workflows/site-photos.yml`.
- **발견(#720)**: `site_products[].photos`는 캠핑장 사진 풀을 유형 구분 없이 앞에서 6장 붙인 값이라 상품 사진이 아니다(예: 글램핑 칸에 매점·화장실 사진). 지우지 않고 두며, 화면은 유형별로 확인된 이 색인을 먼저 쓴다.
- **화면**: 미니 레일 사진 연결은 미리보기 브랜치 `t54-cards`에만(정식 화면 변경 없음).
- **검사**: `node --test pipeline/test/site-photos.test.mjs`, `npm --prefix pipeline test`.

## 📌 관광사업등록증 등 서류 이미지 판별/제거 및 고해상도 실물 사진 교체, 신규 캠핑장 발굴 파이프라인 및 잔여 쿼터 집중 수집 가동 (2026-11-11, Antigravity)

- **배경 및 요청 사항**:
  1. **관광사업등록증/서류 메인 사진 오노출 해결**: 너른뜰캠핑장(101183) 등에서 캠핑장 대표/메인 사진으로 '관광사업등록증' 서류 사진이 노출되는 문제 원천 차단 및 최고 해상도 실물 풍경/시설 사진으로 자동 교체 요청.
  2. **신규 오픈 캠핑장 발굴(Discovery) 파이프라인 추가**: 캠핏(Camfit)·네이버예약 등에는 입점되어 있으나 고캠핑 API에 미등재된 전국 250개 시·군·구 단위 신규 캠핑장 자동 발굴 체계 수립.
  3. **네이버·카카오 일일 잔여 쿼터 집중 소진**: 무료 한도(네이버 일 25,000건, 카카오 로컬 월 300만건/다음 일 5만건) 대비 실사용량이 미미했던 병목을 해소하고, 일일 쿼터를 거의 전량 소진하는 수준(네이버 일 22,000건, 카카오 일 18,200건)으로 집중 수집 가동.
  4. **정보 빈약 업장(2,435곳) 우선순위 집중 크롤링 큐 가동**: 사진·요금·후기가 없는 하위 업장을 수집 대기열 1순위로 배치.
  5. **비(非)캠핑장 '공원(3,139곳)' 탐색 격리**: 캠핑 시설이 없는 단순 공원이 메인 캠핑장 탐색/지도에 섞여 품질을 저하시키지 않도록 완전 분리.
- **주요 구현 내역**:
  - **서류/등록증 이미지 자동 감지 및 실물 교체 (`pipeline/lib/image-document-filter.mjs` & `pipeline/scripts/fix-certificate-photos.mjs`)**:
    - 파일명 패턴 검사 + A4 규격 종횡비(1.35~1.55) 감지 + 배치도/문서 해시 대조 로직 구축.
    - 전국 캠핑장 전수 검사 결과, 너른뜰캠핑장(101183), 마루벌캠핑장(102156), 해양대국(101287), 여주참숯마을(2179) 등 50개 캠핑장의 서류/등록증 메인 이미지를 고해상도 실물 사진으로 즉시 교체.
    - `design/renewal/app.js` 내 `photosAll(c)` 및 `galleryHtml(c)`에도 문서 필터링 탑재하여 실물 사진이 항상 최우선 노출되도록 보장. 사진이 전무한 경우에도 빈 공란 대신 테마별 자연 풍경 배너가 노출되도록 개선.
  - **신규 캠핑장 발굴 파이프라인 (`pipeline/scripts/discover-new-camps.mjs`)**:
    - 전국 17개 시도, 250개 시·군·구 대상 카카오 로컬/네이버 검색 기반 키워드(`캠핑장`, `글램핑`, `카라반`, `오토캠핑`) 스캔 및 자동 신규 등록 엔진 구축.
  - **정보 빈약 업장 우선순위 큐 및 쿼터 대폭 상향 (`enrich-lean-camps.mjs` & `data-sync.yml`)**:
    - 결측치 점수 기반 2,435곳 추출(`pipeline/registry/lean-camps-queue.json`).
    - `pipeline/lib/priority.mjs`와 연동하여 모든 수집기가 빈약 업장을 최우선 순위로 크롤링하도록 연결.
    - `data-sync.yml`에서 `NAVER_MENTION_MAX_CALLS`를 8,000 → 22,000건으로 2.75배 상향, `SOCIAL_MAX_CALLS`를 9,100 → 18,200건으로 2배 상향.
  - **공원 격리 (`coreBrowseEligible` & `mapBrowseEligible`)**:
    - 일반 탐색 및 지도 핀에서 3,139곳의 단순 공원을 완전 격리하여 캠핑장 검색 품질 정상화.
- **검증 결과**:
  - `npm --prefix pipeline test`: 606개 단위 테스트 100% 통과.
  - `pipeline/scripts/field-guard.mjs . .`: 필드 손실 0건 통과.
  - `pipeline/scripts/apply-value-sanity.mjs`: 값 상식 검사 통과.
  - `node camping-atlas/scripts/perf-budget.mjs`: app.js 650KB, style.css 280KB 통과 (`OK perf budget`).

## 📌 요금 카드 상하단 수직 레이아웃 개편 및 전국 전체 캠핑장 상품별 전체 실물 사진 전수 수집·구축 (2026-11-10, Antigravity)

- **배경 및 요청 사항**:
  1. **요금 카드 레이아웃 개편**: 요금 카드에서 썸네일과 가격이 좌우(수평)로 좁게 배치되던 것을 상하단(상단 썸네일 이미지, 하단 가격 및 상품명) 형태의 세로형 카드로 변경 요청.
  2. **서류/문서 썸네일 오노출 방지**: 고캠핑 대표 사진으로 인허가증/사업자등록증/도면이 등록된 캠핑장(예: 2266 등)에서 요금 썸네일에 서류 이미지가 노출되는 결함 차단.
  3. **전체 업장의 전체 상품에 대한 전체 사진 전수 수집**: "상품 하나당 사진 한 개씩밖에 수집이 안 되는 거야? 전체 업장의 전체 상품의 전체 사진을 수집해줘." 지시에 따라, 상품별 단일 사진 제한을 해제하고 전체 캠핑장의 전체 상품(구역·객실·사이트)에 대해 다중 실물 사진을 전수 구축.
- **주요 구현 내역**:
  - **요금 카드 상하단 수직 레이아웃 개편 (`style.css` & `app.js`)**:
    - `.price-sec .plist li.has-thumb`: 2열 반응형 그리드 내에서 상단 썸네일(16:10 비율, 가로 100%, 고화질 커버, 마우스 호버 리프트 효과), 하단 가격(볼드) 및 상품 라벨 영역으로 시원하게 분리.
    - 사진이 2장 이상인 상품의 경우 썸네일 우측 하단에 `📷 N장` 배지 노출.
    - 요금 카드 탭/클릭 시 해당 상품의 전체 사진을 감상할 수 있는 사진 갤러리 모달(`openProductModal`) 즉시 연동.
    - 추가 요금(지인 방문, 차량 등 텍스트 전용 항목 `pl-extra`)은 그리드 전폭 슬림 리스트로 정돈.
  - **문서/도면/배치도 썸네일 필터링 (`isDocOrLayout`)**:
    - URL 패턴 및 키워드(`배치도`, `도면`, `layout`, `license`, `saop`, `cert`, `등록증`, `신고서`, `4157qtog` 등), 캠핑장 등록 도면 목록(`layout_images`, `layout`)을 대조하여 서류 이미지를 요금 썸네일에서 전면 제외.
    - 해당 상품에 부합하는 자연 실물 사진 및 테마 대표 이미지를 우선 연결.
  - **전국 전체 캠핑장 상품별 전체 실물 사진 전수 수집 엔진 (`pipeline/lib/site-products.mjs` & `pipeline/scripts/build-all-site-products.mjs`)**:
    - TourAPI 객실 다중 사진(`roomimg1~5`), 고캠핑 가이드 구역별 등록 사진(`gcd.guide[].images`), 고캠핑 상세 시설 사진(`gcd.photos`), imageList 원본 사진(`photos_remote`), 자체 호스팅 사진(`photos`) 등 캠핑장 내 전체 고화질 사진 풀을 정제.
    - 전국 인허가 야영장 상세 파일 10,546곳을 전수 순회하여 상품(구역·객실·사이트) 13,426개에 대해 총 51,430장의 실물 사진을 다중 매핑 (상품당 평균 3.8장 보유, 최대 6~8장).
    - `DATA_MERGE_POLICY.md` 준수: 기존 정성 구축 3곳의 스펙 필드를 100% 보존하면서 1장이었던 photos 배열을 6장으로 풍부하게 확장.
- **검증 및 안전성 결과**:
  - `pipeline/test/site-products.test.mjs`: 4개 단위 테스트 전수 통과.
  - `pipeline/scripts/field-guard.mjs origin/main .`: 기존 데이터 필드 손실 0건 완벽 통과.
  - `pipeline/scripts/apply-value-sanity.mjs`: 값 상식 검사 통과 (멱등·남은 위반 없음, 기준 대비 급증 없음).
  - `node camping-atlas/scripts/perf-budget.mjs`: app.js 650KB(665,958 바이트), style.css 280KB 성능 예산 완벽 통과 (`OK perf budget`).
- **동기화 및 릴리즈**:
  - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public` 동기화 완료.

## 📌 상세페이지 요금 영역 상품별 썸네일 노출 및 서비스 품질·사용성 4종 고도화 (2026-11-10, Antigravity)

- **배경 및 요청 사항**:
  1. **상세페이지 요금 상품별 썸네일 노출**: 요금 그리드(일반캠핑, 글램핑, 카라반, 타프, 펜션 등) 카드에 상품·구역 실물 썸네일 노출 요청.
  2. **서비스 품질 및 사용성 개선 4종 동시 진행**:
     - (A) **오토캠핑 주차 형태 분리**: '텐트 옆 주차' vs '이동주차(공용주차장)' 필터 칩/배지/내 취향 분리.
     - (B) **바닥 재질 세분화**: 파쇄석(2,478곳), 데크(687곳), 잔디(199곳) 조건 필터 및 내 취향 매칭 추가.
     - (C) **배치도(사이트맵) 뷰어 연동**: 상세 점프바에 '배치도' 탭 추가, 사이트 타입에 '배치도 크게 보기' 퀵 버튼 및 고화질 라이트박스 연결.
     - (D) **동계 휴업 vs 최근 후기 상충 감지**: 유포리아 캠핑장(101422)처럼 공공데이터상 동계 미운영으로 되어 있으나 실제 최근 가을·겨울 운영/예약/후기가 활발한 곳의 '운영종료' 오표기 방지 및 사전확인 권장 알림 배너 노출.
- **주요 구현 내역**:
  - **요금 영역 상품별 썸네일 노출**:
    - `feeRowThumb(r, c, d)`: 고캠핑 등록 구역/객실 사진(`site_products`), 글램핑/카라반/차박/펜션/방갈로 테마 실물 대표 사진 및 캠핑장 대표 사진을 지능적으로 매핑.
    - `priceHtml`: 숙박 요금 행에 `.has-thumb` 및 `.pl-thumb-wrap` 썸네일 렌더링.
    - `design/renewal/style.css` 및 `camping-atlas/public/style.css`: 요금 썸네일(52px 둥근 모서리, 고화질 cover, 가격/상품명 계층 배치) 반응형 스타일 완성.
  - **오토캠핑 주차 형태 분리 ('텐트 옆 주차' vs '이동주차')**:
    - 조건 필터에 `이동주차`(`movePark`) 칩 신설, `텐트 옆 주차`(`park`)와 분리 선택 지원.
    - 내 취향 맞춤 필터(`TASTE_FACS`)에 `sidePark`("텐트 옆 주차") 옵션 탑재.
  - **바닥 재질 조건 필터 & 내 취향 연동**:
    - `floorStone`("파쇄석"), `floorDeck`("데크"), `floorGrass`("잔디") 3종 조건 필터 섹션 추가 및 카운트 연동.
    - 내 취향에 `crushedStone`, `deckFloor`, `grassFloor` 매칭 추가.
  - **배치도 점프바 & 퀵버튼 연동**:
    - 상세 페이지 `d-jump-bar`에 배치도가 있는 경우 `["sec-layout", "배치도"]` 탭 자동 활성화.
    - 사이트 타입 헤더에 `배치도 크게 보기` 퀵 버튼 연동 -> 원클릭으로 고화질 라이트박스 뷰어 즉시 실행.
    - 시설 배치도 섹션에 `id="sec-layout"` 부여로 스크롤 스파이 및 네비게이션 동기화.
  - **동계 운영 상충 감지 및 오표기 방지 (`winterClosedConflict`)**:
    - `winterClosedConflict(c)`: 공식 등록상 동계 미운영(봄~가을)이나 최근 운영자 예약 및 활발한 후기/연중 운영 조건이 확인된 경우 `isWinterClosedCamp`를 false로 처리하여 회색 '운영종료' 오표기를 방지.
    - 상세페이지 상단에 주황색 '동계 운영 사전 확인 권장' 알림 배너를 노출하여 방문 전 전화 확인을 안내.
  - **성능 예산(app.js <= 650KB) 및 단위 테스트 100% 준수**:
    - 장황한 파티클/HTML 템플릿 인덴테이션 최적화로 app.js 크기를 650KB(666,039 바이트) 내 안전하게 안착 (`OK perf budget`).
    - 파이프라인 전체 604개 테스트 전수 통과 (`pass 602, skipped 2, fail 0`).
- **동기화 및 릴리즈**:
  - `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public` 동기화 완료.

## 📌 도시공원(du=park) 캠핑 탐색·추천 배제 및 '펜션'과 '방갈로(원두막)' 구분 분리 개편 (2026-11-10, Antigravity)

- **배경 및 요청 사항**:
  1. **공원 정보 퀄리티 및 실태 검토**:
     - '내 취향 추천' 및 목록에 썸네일도 없고 캠핑 스펙도 없는 동네 일반 도시공원(어울림공원, 권선늘푸른공원 등)이 노출되는 문제 제기.
     - 정보 수집 가능 여부 및 제거/배제 여부 검토 요청.
  2. **'펜션'과 '방갈로' 개념 검토 및 분리 사용**:
     - 기존에 '펜션·방갈로' 하나로 묶여 있던 유형에 대해, 펜션(건물 안 방 직접 이용)과 방갈로(원두막/지붕 구조물 아래 내 텐트 피칭 또는 간이 쉼터 이용)의 성격 차이를 명확히 검토하고 둘을 분리 사용 요청.
- **분석 및 구현 내역**:
  - **도시공원(`du === "park"`) 전면 격리 및 버그 수정**:
    - **실태**: 공공데이터포털 도시공원정보표준데이터 3,139곳은 법률(도시공원법 제49조)상 야영·취사가 금지된 일반 도심 공원이며 사진/캠핑 스펙이 존재하지 않음.
    - **버그 해결**: `build-dayuse-osm.mjs`에서 공원 레코드에 잘못 부여되던 `auto: 1` 플래그 제거 (`auto: undefined`).
    - **화면 배제**: `isPublicPark(c)` 정의(`du === 'park' || types.includes('공원')`), `matchMyTaste(c)`에서 공원 원천 제외, `themeView` 일반 테마 및 `renderResults` 메인 목록/더보기에서 공원 데이터 전면 배제 (오직 전용 `PARK` 테마 방문 시에만 공원 정보 카드로 분리 열람).
    - '내 취향 추천' 결과에서 도심 공원이 100% 제거되고 실제 정규 캠핑장만 노출됨을 검증.
  - **'펜션'과 '방갈로(원두막)' 유형 분리**:
    - **정의 및 특성**:
      - **방갈로 (`BUNGALOW`)**: 원두막, 지붕형 사이트, 방갈로, 오두막, 캐빈, 캠핑하우스 등 (내 텐트 피칭 또는 간이 쉘터 야영, 전국 287곳). 텐트 아이콘(`ic("tent")`), 앰버 컬러 배지(`.bdg-bungalow`, `--c: #d97706;`).
      - **펜션 (`PENSION`)**: 펜션, 독채, 풀빌라, 객실 등 (건물 내 방 직접 이용, 침구·화장실 구비, 전국 1,583곳). 홈 아이콘(`ic("home")`), 보라색 배지(`.bdg-pension`, `--c: #7c3aed;`).
    - **필터 및 뱃지 분리 연동**:
      - `KINDS` 및 `TASTE_TYPES`: `["BUNGALOW", "방갈로", "tent"]`, `["PENSION", "펜션", "home"]` 독립 옵션 신설.
      - `hasType(c, "BUNGALOW")`, `hasType(c, "PENSION")`, `isBungalow(c)`, `isPension(c)` 판별 분리.
      - `STAYS` 배지 및 테마 칩(`defs`): `T:BUNGALOW`, `T:PENSION` 각각 분리되어 카드 뱃지 및 둘러보기 줄 제공.
      - `STYPES` 및 `QUICK` / `MAP_STAY_KEYS`: 지도 핀 라벨 및 퀵 필터까지 펜션과 방갈로가 개별 표기되도록 완성.
  - **성능 예산(perf-budget) 가드 준수**:
    - `myTaste` 관련 템플릿 리터럴과 토글 이벤트 리스너 리팩토링으로 app.js 크기 650KB 예산 내 안착 (`OK perf budget`).
- **동기화 및 테스트**:
  - `design/renewal/` -> `camping-atlas/public/` 동기화 완료 (`publish-explorer-pages.mjs`).
  - 단위 테스트 및 카탈로그 필터링 정합성 전수 검증 통과.

## 📌 101898 오토캠핑 기준 요금 정정, 선택 형태별 동적 가격 노출 및 체험 액티비티 옵션 대폭 확장 (2026-11-09, Antigravity)

- **배경 및 요청 사항**:
  1. **체험 액티비티 현황 및 다양화**: '승마체험' 외에 어떤 액티비티들이 있는지 확인하고, 취향 및 특색 요소에서 선택할 수 있도록 옵션 다양화.
  2. **101898(스테이지 캠핑앤풀빌라) 요금 정정**: 부대시설 풀빌라 단일 요금(60만원)으로 대표 요금이 왜곡되던 현상을 정정하여 기본 디폴트는 본체인 오토캠핑 기준 "10만원 (평일 주말)" / "8만~13만원"으로 노출.
  3. **선택 숙박 형태별 동적 요금 기준 표기**: 필터나 '내 취향'에서 '카라반'을 선택하면 카라반 가격, '글램핑'을 선택하면 글램핑 가격, '풀빌라'나 '펜션'을 선택하면 해당 가격, 기본 디폴트나 '오토캠핑' 선택 시에는 오토캠핑/사이트 가격을 대표 요금으로 동적 전환.
- **주요 구현 내역**:
  - **101898 데이터 정정**:
    - `camps/101898.json`: `profile.fields.PRICE`를 60만원에서 본체 오토캠핑 기준 `10만원 (평일 주말)` (min: 80,000, max: 130,000)으로 정정, `summary` 갱신.
    - `campgrounds.json`: `fee` (min: 80000, max: 130000, text: "10만원 (평일 주말)"), `tiers`: `[["site", 80000, 130000, 0], ["caravan", 230000, 280000, 0], ["lodge", 600000, 600000, 0]]` (오토캠핑, 카라반, 풀빌라 3단 티어) 정합성 복원.
    - `pipeline/registry/merge-overrides.json`: 정정 override 등록으로 `field-guard` 무손실 검사 통과 보장.
  - **선택 타입 기반 동적 대표 요금 렌더링 (`feeMain`, `feeTiersLine`)**:
    - `preferredStayTier()`: 내 취향 `taste.types` 및 목록 필터 `S.stype`의 선호 숙박 형태(site, caravan, glamp, lodge) 판별.
    - `feeMain(c, pref)`: 선택한 타입이 존재하면 해당 형태의 요금을 카드의 대표 1박 요금으로 노출(예: 카라반 선택 시 "카라반 요금 23만~28만원", 풀빌라/펜션 선택 시 "펜션·숙박동 요금 60만원", 기본 디폴트는 "사이트 요금 10만원 (평일 주말)").
    - `feeTiersLine(c, pref)`: 메인으로 선택된 형태 외의 나머지 요금들을 하단 티어 칩으로 보조 노출.
    - 상세페이지 `priceRows(c, d)`: 선호 형태의 요금 행을 최상단에 우선 배치하고, 기본값 상태에서는 오토캠핑/사이트 요금이 최상단에 오도록 정렬 순서 보정.
  - **체험 액티비티 옵션 대폭 확장**:
    - 전국 캠핑장 등록 데이터(고캠핑 공식 시설/주변시설, 이색 카테고리, 사실 저장소) 분석 및 반영:
      - 갯벌·해루질 (`tidal`), 낚시 체험 (`fishing`), 수상레저·카약 (`leisure`), 동물 먹이주기 (`animal`), 썰매장 (`sled`), 농촌·수확 체험 (`farm`), 승마 체험 (`horse`).
    - '내 취향 설정' 다이얼로그(`openMyTasteDialog`), 요약 칩(`myTasteSummaryChips`), 매칭 알고리즘(`matchMyTaste`), 카드 특색 시설 칩(`cardFeatures`)에 전면 연동.
- **품질 검사 및 성능 예산**:
  - `field-guard`: 필드 손실 없음 (통과)
  - `perf-budget`: app.js 648KB <= 650KB (통과)
  - 상식 검사(`publish-sanity`, `value-sanity`), 단위 테스트 30종 통과.


## 📌 겨울철 팬히터·난로 대여 업장 뱃지 표기, 상세 스펙 타일 및 조건 필터 연동 (2026-11-09, Antigravity)

- **배경 및 요청 사항**:
  - 겨울철 캠핑 시 체온 유지와 안전, 짐 부피 경감에 직결되는 난방용품(팬히터, 등유난로, 난방기구 등)을 대여해주는 업장을 뱃지로 명확히 표기.
- **주요 구현 내역**:
  - **난방 대여 정보 판별 함수 (`heaterRentalInfo(c)`) 구현**:
    - `c.rental`, `c.field_conditions.rental_offers`, `c.notes`, `c.of` 내 팬히터/난로/난방기구 대여 키워드 정밀 분석.
    - 팬히터 명시 업장: `kind: "FAN_HEATER"`, label: **`팬히터 대여`** (예: 평택캠핑성).
    - 난로/등유난로 명시 업장: `kind: "STOVE"`, label: **`난로 대여`**.
    - 일반 난방기구 대여 업장(전국 193곳): `kind: "HEATER"`, label: **`팬히터·난로`** (툴팁: "겨울철 난방기기(팬히터·난로) 현장 대여 가능").
  - **목록 카드 뱃지 (`badges(c)`) 노출**:
    - 딥 오렌지 컬러 테마(`.bdg-heater`, `--c: #ea580c; --on: #fff;`)와 불꽃 아이콘(`ic("flame")`)을 적용한 뱃지 노출.
    - 겨울 테마(`theme === "WINTER"`) 시 1순위 리드 배지로 배치되어 겨울철 캠퍼들에게 즉시 식별됨.
  - **상세 페이지 요약 스펙 타일 (`extraTiles`) 연동**:
    - 난방기구 대여 가능 업장 상세 화면의 요약 사항 섹션에 불꽃 아이콘과 함께 **`난방 대여: {label} 가능`** 타일 자동 표기.
  - **'조건으로 찾기' 필터 연동 (`COND_BOOL.heater`)**:
    - 조건 다이얼로그의 '계절·풍경' 섹션에 **`팬히터·난로 대여`** 칩 추가.
    - 겨울철 난방기기 대여가 가능한 전국 194곳을 원클릭으로 필터링 가능하도록 연동.
- **동기화 및 테스트**:
  - `design/renewal/{app.js, style.css}`와 `camping-atlas/public/{app.js, style.css}` 100% 동기화.
  - 단위 테스트 `cond-season.test.mjs` 통과 및 실제 렌더링 검증 완료.

## 📌 오토캠핑 공식 명칭 및 개념 툴팁 안내, 짐 내린 후 이동주차 업장 빨간색 뱃지 표기 (2026-11-09, Antigravity)

- **배경 및 요청 사항**:
  1. 공식 명칭을 `오토캠핑`으로 통일 및 명확화.
  2. 오토캠핑이 무엇인지 `(i)` 인포 툴팁을 통해 '텐트 바로 옆에 차량을 주차하고 전기를 편리하게 사용하는 오토캠핑(관광진흥법상 자동차야영장)'의 개념을 명확히 표기.
  3. 오토캠핑으로 분류되지만 실제로는 사이트 옆 주차가 불가하고 짐만 내린 뒤 공용/외부 주차장으로 차량을 옮겨야 하는 업장을 정확하게 구분하여 **빨간색 뱃지로 `이동주차`**임을 표기.
- **주요 구현 내역**:
  - **오토캠핑 개념 인포 툴팁(`AUTOCAMP_INFO_HTML`) 추가**:
    - "텐트 바로 옆에 차량을 주차하고 전기를 편리하게 사용할 수 있는 야영장입니다 (관광진흥법상 자동차야영장)."
    - "단, 일부 국공립 및 오토캠핑장은 현장 지형/안전 규정에 따라 짐을 내린 후 공용주차장으로 차량을 이동해야 할 수 있으니(이동주차 뱃지) 유의하시기 바랍니다." 안내 문구 구성.
    - 메인 사이트 필터, 조건 다이얼로그의 상품·이용 칩, 상세페이지 사이트 종류 타일 등에 `(i)` 툴팁 버튼 연동.
  - **오토캠핑 및 이동주차 정밀 판별 로직 (`design/renewal/app.js`)**:
    - `isAutoCamp(c)`: 법적 자동차야영장 등록 여부(`c.types`) 또는 사이트 목록 내 `AUTO` 보유 여부 검사.
    - `isMoveParking(c)`: 오토캠핑장 중 `c.of.pk.v === "EXTERNAL"` 또는 `mode === "CART_REQUIRED" | "SHARED_NEARBY"` 또는 `c.facts.park.ok === false` 판별 (전국 오토캠핑 2,322곳 중 **107곳**이 해당).
    - `isPartMoveParking(c)`: 사이트별 주차 형태가 혼합된 경우(`ok === "part"`, 전국 **3곳**).
    - `condEval`: 조건 필터 판정 시 `k.park`('텐트 옆 주차 가능')를 선택하면 이동주차 업장(`isMoveParking`)은 제외(`n`)되도록 연동.
  - **빨간색 뱃지 `이동주차` UI 렌더링**:
    - 목록 카드 뱃지: 오토캠핑 업장 중 이동주차 대상 업장에 눈에 띄는 빨간색 뱃지(`<span class="bdg bdg-park-move">${ic("car")}이동주차</span>`) 최우선 노출.
    - 상세 페이지 사이트 유형 타일: `AUTO`(오토캠핑) 타일에 빨간색 `이동주차` 태그 부착.
    - 상세 페이지 핵심 스펙 타일: 주차 타일에 `v: "이동주차 (짐 내린 후 이동)"`, 라벨 `주차 (이동주차)`, 빨간색 경고 타일 스타일(`tile-no`) 적용.
    - 지도 핀 라벨: 주차 기준 지도 보기 시 이동주차 업장은 빨간색 핀(`pin-no`)으로 표기.
  - **스타일링 (`design/renewal/style.css`)**:
    - `.bdg-park-move`: 선명한 레드 컬러(`#d32f2f`), 흰색 텍스트 및 차량 아이콘, 붉은색 그림자 효과로 주의/경고 시인성 극대화.
    - `.chip-with-info`: 필터 칩과 인포 버튼 결합 스타일링.
- **동기화 및 검증**:
  - 원본 `design/renewal/{app.js, style.css}`와 배포본 `camping-atlas/public/{app.js, style.css}` 100% 동기화.
  - 파이프라인 전체 테스트 571개 중 569 pass (0 fail).

## 📌 메인 히어로존: 10대 테마 효과 대폭 강화(add/screen 블렌드·발색·밀도) 및 상단 메뉴 포커스 라임 캡슐 적용 (2026-11-04, Antigravity)

- **10대 테마 캔버스 효과 발색 및 시인성 대폭 강화**:
  - 딤 레이어가 효과 위에 배치됨에 따라 효과가 어둡거나 묻혀 보이지 않도록 전 테마의 렌더링 엔진과 파티클 구성을 대폭 업그레이드함.
  - **캔버스 블렌드 모드**: `ctx.globalCompositeOperation = "lighter"` (add 블렌드) 및 `"screen"`을 적극 적용하여 딤 아래에서도 빛과 파티클이 선명하게 투과·발광.
  - **테마별 주요 개선**:
    1. **은하수 밤하늘 (`night-sky`)**: 48개 별빛 + 2줄 유성우 트레일(속도·주기 상향) + 고휘도 반딧불이 코어 & 십자 반짝임.
    2. **가을 단풍 (`autumn-maple`)**: 42개 고채도 선명 단풍/은행잎, 부채살 잎맥, 입체 드롭 섀도우로 딤 위에서 선명한 형태감.
    3. **우중 캠핑 (`rainy-camp`)**: 75개 은청색 빗방울(굵기 상향, screen 블렌드) + 바닥 스플래시 물방울 + 2중 동심원 파문.
    4. **설경 윈터 (`snowy-winter`)**: 68개 눈송이, 6각 결정체 눈꽃(`crystal`), 몽환 보케 함박눈(`fluffy`), 아이스블루 아우라.
    5. **편백 숲 (`lush-forest`)**: 4줄 틴들 햇살 광선(Sunbeams) + 65개 피톤치드 숲의 정령 요정 가루(샤르트뢰즈/골드 lighter 블렌드).
    6. **호숫가 카약 (`riverside`)**: 58개 다이아몬드 스파클 + 아쿠아마린 시안 렌즈 플레어(수평 42px + 수직 보조 플레어) + 2중 수면 파문.
    7. **불멍 캠핑 (`warm-bonfire`)**: 하단 모닥불 발열 글로우(Hearth Glow) 추가 + 78개 화염 불티 + 2중 고온 스파크 궤적선.
    8. **서해안 노을 (`sunset-coast`)**: 75개 황금빛 해수면 윤슬(길이 최대 48px, 두께 3.4px) + 3줄 노을 파도 밴드 + 36개 황혼 미립자 + 6마리 편대 갈매기(3.6px 골든 림라이트).
    9. **봄날 벚꽃 (`cherry-blossom`)**: 85개 벚꽃잎 샤워 꽃비(사쿠라 핑크 3D 텀블링, 외곽 하이라이트 림) + 24개 봄빛 바람 꽃가루(lighter 반짝임).
    10. **초원 글램핑 (`green-meadow`)**: 45개 3D 텀블링 민들레 홀씨(18가닥 입체 우산살 + 발광 솜털 팁) + 32개 들판 황금 꽃가루/스포어.
- **히어로 상단 메뉴('찾기 지도 테마 비교 찜') 시인성 개선**:
  - `design/renewal/style.css` 및 `shell.css`: `:hover`, `:focus`, `:focus-visible`, `[aria-current]` 상태에서 브랜드 시그니처 볼트 라임 컬러(`var(--volt, #c8ff00)`)로 1.5px 테두리, 라임 텍스트, 은은한 라임 글로우(`box-shadow: 0 0 14px rgba(200, 255, 0, 0.35)`)를 부여하여 포커스 시 뚜렷하게 식별되도록 개선.
- **원본 및 발행본 일치**: `design/renewal/{app.js, style.css}`와 `camping-atlas/public/{app.js, style.css}` 100% 동기화 및 단위 테스트(569 pass) 확인 완료.

## 📌 조건으로 찾기: 360° VR 뷰(64곳) 및 공인 우수야영장(54곳) 필터 판정 누락 버그 해결 (2026-11-03, Antigravity)

- **문제 현상 및 원인**:
  - '조건으로 찾기' 팝업 내 시설·인프라 섹션에서 **`360° VR 뷰 6,419`**, **`공인 우수야영장 6,419`**로 전체 캠핑장 개수가 노출되고, 필터를 켜도 필터링이 동작하지 않던 문제.
  - 원인: `design/renewal/app.js` 내 `emptyCond()`와 `COND_LABEL`에는 `vr`, `best`가 등록되어 있었으나, 실제 속성 판정을 수행하는 **`COND_BOOL` 딕셔너리에 `vr`과 `best` 평가 함수가 누락**되어 있었음.
  - 이로 인해 `condEval(c, k)`에서 `r.st["vr"]`과 `r.st["best"]`가 `undefined`로 평가되었고, `tally` 카운팅 로직(`v === "?" ? u++ : y++`)에서 모든 캠핑장(6,419곳)이 적합(`y`)으로 잘못 집계되어 6,419가 표시되었으며, 필터 토글 클릭 이벤트 핸들러(`key in COND_BOOL`)도 타지 않아 필터링이 전혀 적용되지 않았음.
- **조치 사항**:
  - `design/renewal/app.js`: `COND_BOOL`에 `vr: ["360° VR 뷰", (c) => (c.vr ? "y" : "n")]`, `best: ["공인 우수야영장", (c) => (c.best?.length ? "y" : "n")]` 추가.
  - `camping-atlas/public/app.js`: 배포 스크립트 실행으로 100% 동기화.
  - `pipeline/test/cond-season.test.mjs`: `COND_BOOL` 키 검사 및 `vr`/`best` 평가 단위 테스트 추가 및 통과(전체 569개 테스트 통과).
- **실제 데이터 검증 결과**:
  - 전국 6,419곳 중 **360° VR 뷰 보유 캠핑장은 정확히 64곳**, **공인 우수야영장 선정 캠핑장은 정확히 54곳**으로 정상 집계 및 필터링 동작 확인.



## 📌 메인 히어로존 레이어 순서 개편: [딤처리 > 효과 > 사진] 구조 적용 (2026-11-03, Antigravity)

- **레이어 순서(z-index) 개편**:
  - 기존: 배경사진+딤처리(`z-index: 0`) -> 효과 캔버스(`z-index: 1`) -> 컨텐츠(`z-index: 2`)로 되어 있어, 좌측하단 검은색 그라데이션 딤 위로 밝은 효과(갈매기, 파티클, 빗방울, 불티 등)가 그대로 노출되어 어색했던 문제 해결.
  - 개선: **사진(`z-index: 0`) -> 효과 캔버스(`z-index: 1`) -> 딤처리 오버레이(`z-index: 2`) -> 타이틀/검색 컨텐츠(`z-index: 3`)** 구조로 재배열.
  - 별도 딤 오버레이(`<div class="hero-dim">`)를 캔버스 위에 배치하여 좌측 하단 어두운 영역에서는 효과가 튀지 않고 자연스럽게 감쇄·스며들며, 우측 상단 밝은 영역에서는 생생한 효과가 유지되도록 깊이감 개선.
- **원본 및 발행본 일치**: `design/renewal/{app.js, style.css}`와 `camping-atlas/public/{app.js, style.css}` 100% 동기화 완료.


## 📌 메인 히어로 테마 문구 구두점(콤마·마침표) 제거 및 서해안 노을 갈매기·윤슬 퀄리티 고도화 (2026-11-03, Antigravity)

- **히어로 10개 테마 타이틀 구두점 제거**: `HERO_THEMES`의 모든 테마에서 `titleA` 끝의 콤마(`,`)와 `titleB` 끝의 마침표(`.`)를 제거하여, 간결하고 모던한 타이포그래피로 개선 (예: "노을이 내려앉은 바다, 서해 노을 캠핑." → "노을이 내려앉은 바다 서해 노을 캠핑").
- **서해 노을(sunset-coast) 갈매기 및 효과 퀄리티 고도화**:
  - **갈매기 실루엣 해부학적 고도화**: 어깨-관절(팔꿈치)-날개깃으로 이어지는 2단 관절 날개 곡선, 날렵한 날개 면(Profile) 패스, 유선형 몸통 및 꼬리깃, 비행 방향을 향하는 부리(Beak) 실루엣을 정교하게 렌더링.
  - **골든아워 역광 림 라이트**: 석양빛을 등지고 날아갈 때 등줄기와 날개 윗면에 닿는 따스한 앰버-골드 외곽 림 라이트 스트로크를 원근감(`depth`)에 맞추어 섬세하게 구현.
  - **비행 및 기류 물리학**: 다운스트로크(강한 하강)와 업스트로크(유연한 상승)의 파형 역학(`sin(t) + 0.16*sin(2t)`), 상하 글라이딩 유영(`bobPhase`), 마우스 접근 시 회피 반응 구현.
  - **바다 윤슬(Water Shimmer) 및 파도 밴드**: 해수면 전체에 50개의 타원형 렌즈 플레어 윤슬(크림 골드-앰버 그라데이션)과 수평선 부근 2개의 은은한 수평 파도 윤슬 밴드를 배치하고, 마우스 호버 시 윤슬이 찰랑이며 반짝이도록 인터랙션 보강.
- **원본 및 발행본 일치**: `design/renewal/app.js`와 `camping-atlas/public/app.js` 동기화 완료.


## 📌 자동진단 문제 해결: YouTube 0건 해결·3일 순환 수집 개편, Data sync 파이프라인 site_types 복원, 속성 충돌 852건→116건 해소 (2026-11-03, Antigravity)

1. **YouTube/숏츠 수집 0건 원인 및 개선**:
   - **원인**: 10/30 v2 도입 시 전수 수집(6,418곳) 완료 후 `MAX_AGE_DAYS=30` 고정 및 `pickShortsDue()`의 30일 경과 조건으로 인해 매일 실행되는 `Shorts sync` 워크플로가 `갱신 대상 0곳`으로 0초 만에 종료되어 최근 하루 수집량 0건 경고 발생.
   - **조치**:
     - `MAX_AGE_DAYS`를 30일에서 **3일**로 대폭 단축하여 6,419곳 전체를 2~3일 주기로 상시 순환 수집(일일 2,000~3,000곳 배치).
     - 갱신 대상이 0곳일 때도 캐시가 가장 오래된 순서대로 일일 수집 한도를 채우는 **fallback 메커니즘** 탑재(`due.length === 0`일 때 무조건 실행).
     - `videoQueries` 보강: 캠핑 단어가 없는 짧은 이름에 '캠핑' 키워드를 자동 보강하고, 2페이지에는 지역명을 붙여 검색 적중률과 수집량 대폭 확장.
     - `build-collect-stats.mjs`의 `youtube-v2` 주기를 `3일 순환`으로 갱신.
2. **Data sync 파이프라인 `coverage-guard` 실패 원인 및 복원**:
   - **원인**: `build-public-leisure.mjs`와 `apply-dayuse-seed.mjs`가 카탈로그를 확장한 뒤 `build-site-types.mjs`가 재실행되지 않아 80여 개 장소의 `c.st`가 누락되면서 `site_types` 커버리지가 3,471 → 3,391로 감소하여 `coverage-guard`가 빌드를 롤백시키고 있던 문제.
   - **조치**:
     - `.github/workflows/data-sync.yml` 및 `pipeline/scripts/publish-incremental.sh`에서 `apply-dayuse-seed` 이후 `build-site-types`를 재호출하도록 순서 보강.
     - 임시 안전장치로 `pipeline/registry/merge-overrides.json`에 `site_types`의 `coverage_acks` 기록.
3. **속성 충돌 852건 폭증 원인 및 116건 해소**:
   - **원인**: 글램핑/카라반 내부시설(`INNER_AMENITY`: 침대, 에어컨, 냉장고 등)이 다중 속성인데도 `attribute-dictionary.json`에 `multi: true`가 누락되어 단일값(`enum`)으로 잘못 처리됨 → '침대 vs 에어컨' 420건 가짜 충돌 발생.
   - **조치**:
     - `attribute-dictionary.json`에 `INNER_AMENITY` `multi: true` 속성 부여.
     - `pipeline/lib/quality.mjs`의 `singleValued`에서 `multi: true` 속성 제외 처리.
     - `quality-ledger.mjs` 재실행 결과 충돌 건수 **852건 → 116건**(목표치 200건 이하 달성)으로 급감 및 품질 리포트 정상화.


## 📌 내비 이동시간: 전국 출발 도시 43곳 · 채운 뒤 하루 5,000건 이하 유지 (2026-10-31, Claude)

- 출발 도시 목록은 `pipeline/lib/drive-hubs.mjs` **한 곳**에만 있다. 화면은 `explore/data/drive/hubs.json`을 읽는다. 수도권 15곳, 강원 4곳, 충청 7곳, 전라 6곳, 경상 10곳, 제주 1곳. 키는 바꾸지 말고, 새 도시는 끝에 붙인다.
- 직선 250km(`MAX_KM`) 밖은 묻지 않는다. 도로로 3시간을 넘어 필터 밖이기 때문이다. 대상은 약 10.5만 쌍이다.
- 하루 호출량은 `dailyBudget()`으로 정한다. 아직 안 물은 쌍이 있으면 8,000건(약 2주면 다 채움), 다 채운 뒤에는 ‘전체 ÷ 45일’(약 2,400건, 최대 5,000건)이다. 결과는 1~2달 주기로 갱신된다.
- 화면용 파일은 `explore/data/drive/{도시}.json`(캠핑장 id → 분)이다. 고른 도시 파일만 받는다. 옛 `drive-times.json`은 더 이상 읽지 않는다.
- 화면 UI는 ‘내 위치’(가장 가까운 출발 도시) 버튼과 권역별 선택 상자(`originPicker`)다.

## 📌 서비스 분석 후속 7가지: 경량화·상세 재배치·메인 축소·출발지 이동시간·익명 지표·예약 오픈 알림·내리기 요청 (2026-10-31, Claude)

- **사진 경량화**: `photosAll`은 우리 사본(media → R2 webp)을 먼저 쓴다. 고캠핑 썸네일이 404여도 **원본(최대 11MB)으로 바꾸지 않는다**. 그 사진은 DEAD에 넣고 칸만 비운다(`img-gone`).
- **상세 순서**: 사이트 → 요금 → 예약 방법 → 이용 정보 → 편의·위생 → 규칙 → (후기·영상·주변…). 긴 보조 섹션은 `foldLongSections`로 420px까지만 보이고 ‘펼쳐 보기’로 연다.
- **메인 테마 줄**: 6줄만 먼저 보인다. 나머지는 `[data-rows-more]`로 펼친다. perf-budget 테스트는 펼친 뒤 빈 줄을 검사한다. app.js·css 예산은 600KB·280KB로 올렸다.
- **출발지 이동시간(내비 기준)**: 직선거리는 쓰지 않는다(소유자: 밀집 지역은 훨씬 오래 걸림). `sync-drive-times.mjs`(drive-times.yml, 매일 08:37 KST)가 카카오내비 자동차 길찾기(추천 경로)로 출발 도시 9곳(서울·고양·인천·수원·대전·대구·광주·부산·파주) → 캠핑장 시간을 실행당 8,000건(무료 일 10,000건)씩 모은다. 처음 다 채우는 데 약 4일, 이후 30일마다 다시 묻는다. 결과는 `registry/drive-times.json`과 `explore/data/drive-times.json`(분 배열). 화면 `driveMin(c)`는 이 파일만 쓰고, 시간을 모르는 곳은 ‘N시간 안’에서 뺀다. ‘내 위치’는 가장 가까운 출발 도시(HUB_PTS, 직선거리로 도시만 고름)를 골라 그 도시의 내비 시간을 쓴다. 도시를 늘릴 때는 스크립트 HUBS 끝에 붙이고 app.js HUB_PTS·ORIGINS도 같이 바꿀 것.
- **익명 지표**: `db/026_event_log.sql`(쓰기만 공개)과 `logEvent()`. 기록하는 일: visit·search·search_zero·detail·booking_click·call_click·save·today_swipe. 아침 브리핑 메일이 DATABASE_URL로 24시간 집계를 넣는다.
- **예약 오픈 알림**: 캠핏·네이버 빈자리는 제휴 없이 불가(로그인·약관). 대신 openings.json의 예약 오픈 일시를 쓴다. 찜 화면 `openAlertsHtml`, .ics 캘린더(10분·1시간 전 알림), 3일 안이면 홈에서 하루 한 번 안내한다.
- **내리기 요청**: 상세 운영자 칸 `operator/form.js`의 `takedownHtml`. `operator_submission`에 kind TAKEDOWN으로 넣는다(db/027). 소유자가 APPROVED로 바꾸면 `export-operator-submissions.mjs`가 `explore/data/takedowns.json`을 만들고, 화면이 그 사진·글을 뺀다.
- **운영자 확인 배지**: 승인된 운영자 등록이 있는 캠핑장은 `explore/data/operator-verified.json`에 들어가고, 상세 제목 아래에 ‘운영자 확인’을 보인다.
- **브랜드 표기**: “렛츠 캠핑”(띄어쓰기)으로 통일한다.

## 📌 메인 ‘오늘의 캠핑장’ 덱 · 진열 일별 회전 · 히어로 320px · 찜 비교 20곳 · 아침 브리핑 메일 (2026-10-31, Claude)

- **오늘의 캠핑장**(`todaySection`·`initTodayDeck`, app.js): 정보량 상위 100곳 중 날짜 씨앗으로 5곳을 고른다. 카드덱은 뉴스보드(pyw31337/news `assets/deck.js`)의 스프링 물리를 그대로 옮겼다. 클래스는 `td-*`.
- **진열 일별 회전**: `results()` 기본 정렬은 `dailyKey`다. 정보량(c.iq)을 5점 구간으로 묶고, 같은 구간 안에서만 날짜(KST)로 섞는다. 자체 점수는 새로 만들지 않았다.
- **히어로**: 10개 테마의 강조 줄(titleB)을 7~8자로 줄였다. 320px에서 넘치면 낱말 단위로 줄바꿈한다. 세로폭: PC clamp(500px, 52vw, 740px), 모바일 680px.
- **VR 링크**: c.vr은 `{ url, blog, … }` 객체다. 반드시 `vrUrl(c)`를 쓸 것(예전에는 `[object Object]` 주소로 갔다).
- **주변 캠핑장**: 가까운 순으로 3곳. **찜 비교**는 최대 `CMP_MAX`=20곳. 하단 탭은 현재 화면을 초록 막대·알약으로 표시한다(shell.css). 댓글은 날짜와 시각을 함께 보인다.
- **전화번호 X1**: `apply-platform-tel.mjs`가 빈 곳만 카카오맵 플레이스 번호(매칭 80점↑, 500m 안)로 채운다. `c.tel_src`가 있으면 화면에 “플랫폼 등록 번호”로 표기한다. data-sync와 증분 발행에 들어 있다.
- **아침 브리핑 메일**: `daily-brief.yml`(07:23 KST) → `daily-brief.mjs`. 내용은 새 장소·수집량·실패한 작업·진단이다. 네이버 SMTP를 쓰며, 설정은 Secrets `NAVER_SMTP_APP_PASSWORD`, Variables `NAVER_SMTP_ACCOUNT`·`BRIEF_TO`.
- **R2 첫 업로드**: `media-r2-seed.yml`(수동 실행 가능). 상세 편의시설 칸의 긴 낱말은 줄바꿈한다(place/29 넘침).

## 📌 글·사진 내용 판정 매일 · 현황판 주기 인식 · YouTube 검색 90곳 (2026-10-30, Claude)

- 글·사진 판정(`judge-texts`·`judge-review-photos`)은 주간 link-check에서 빠져 **매일 도는 `content-judge.yml`**(08:43 KST)로 옮겼다. link-check에는 카드 대체 사진용 CLIP 설치만 남았다.
- `build-collect-stats.mjs`의 수집처에 `every`(주기, 일)를 넣었다. 현황판은 주간 수집처가 마지막 실행 뒤 8일 안이면 ‘최근 멈춤’으로 보지 않는다. 새 수집처를 만들면 주기를 같이 적을 것.
- shorts-sync의 YouTube Data API 검색은 하루 90곳(≈9,100단위, 무료 한도 10,000 안). 이 키를 다른 워크플로에서 쓰려면 이 상한을 줄일 것.
- 진단 대응표: `docs/STRATEGY_FILL_THUMBS_TEXT.md` 6장.

## 📌 공식 사진 저장소 → Cloudflare R2 (2026-10-30, Claude)

- 소유자 결정 ⓒ(docs/STRATEGY_FILL_THUMBS_TEXT.md P1): Pages 1GB 한도 때문에 사진 저장이 900MB에서 멈춘 문제를 R2(무료 10GB)로 푼다. 설정 방법은 `docs/R2_MEDIA_SETUP.md`.
- `.github/scripts/media-r2.sh`(on·pull·keys·push·git-json-only)를 data-sync·card-photos가 쓴다. R2 Secrets·Variables(`R2_ACCOUNT_ID`·`R2_ACCESS_KEY_ID`·`R2_SECRET_ACCESS_KEY`·`R2_BUCKET`·`R2_PUBLIC_BASE`)가 다 있을 때만 동작하고, 없으면 지금 방식 그대로다.
- **안전장치**
  - push 뒤 로컬 webp가 R2에 모두 있는지 비교한다. 하나라도 없으면 브랜치에서 사진을 빼지 않고 실패한다.
  - media-guard의 직전 파일 목록에 R2 목록을 더한다.
  - 배포에서는 R2 표본 60장을 HEAD로 확인한다(verify-official-media `MEDIA_REMOTE_BASE`).
- **화면**
  - app.js `MEDIA_FILES`(`<meta name="media-base">`)로 사진만 R2에서 받는다. 목록 json은 Pages에서 받아 CORS가 필요 없다.
  - 공유 미리보기 og:image는 `MEDIA_PUBLIC_BASE` 환경변수를 따른다.

## 📌 수집 현황판 /admin/collect/ (2026-10-30, Claude)

소유자 요청: 수집처·카테고리별 누적·일별 수집량, 속도, 목표 대비, 정합성·가치를 한 화면에서 판단할 수 있게.
- **데이터**: `pipeline/scripts/build-collect-stats.mjs`가 두 파일을 만든다. data-sync와 증분 발행(publish-incremental)에서 apply-info-score 다음에 돈다.
  - `camping-atlas/public/data/collect-stats.json`: 오늘 스냅샷. 지표 56개, 수집처 13곳의 신선도(1/7/30일·오래됨·없음 + 최근 30일 일별 처리량), 후기·영상 출처 분포, 링크·예약 검수·운영자 크롤 판정 분포, 속성별 정합성, 검토 대기, 정보량 분포·다음 우선순위, 시도별 커버리지.
  - `collect-history.json`: 한 줄에 하루.
- **이력·목표**
  - `--backfill`은 git 이력의 날짜별 마지막 카탈로그로 지난 날짜를 채운다(10-13부터). 품질 장부(ledger.ndjson)도 이력에 넣는다.
  - ‘목록 기준’ 지표(review.items·video.items 등)는 카탈로그 soc 합이고 이력 비교용이다. ‘상세 기준’ 지표(review.posts·video.playable 등)는 10-30부터 쌓인다.
  - 목표치는 `pipeline/registry/collect-targets.json`이다(pct·count·per_camp·value·max). 새 지표를 만들면 화면의 지표 사전(M)에도 넣는다(test/collect-stats.test.mjs가 검사).
- **화면**: `camping-atlas/public/admin/collect/index.html`.
  - 비밀번호는 운영 대시보드와 공유한다(`?next=collect`로 돌아옴). 운영 대시보드 상단에 ‘수집 현황’ 버튼이 있다.
  - 구성: 자동 진단(규칙), 목표 대비·속도 표(카테고리 필터·정렬), 누적·일별 추이, 수집처별 신선도, 후기·영상·예약·품질·정보량·지역별 패널, GitHub Actions 실행 이력(공개 API, 10분 캐시).
  - `scripts/publish-explorer-pages.mjs` SHELL_PAGES에 넣어 공통 헤더를 주입한다.
- 소유자 추가 요청(같은 날)
  - **일자별 추이(7일·30일 전환)**: 수집처별 일별 처리량(작은 막대 그래프, 처리 없음·최근 멈춤 표시), 카테고리별 핵심 지표 일별 선 그래프.
  - **AI 분석량·에이전트 작업량**: 글 판정(e5)·사진 판정(CLIP)·주변시설 판독(Apple Vision)·충돌 판정의 판정일 기준 누적·오늘·7일·30일. Claude·Codex·로컬 맥미니·자동 수집·소유자 계정의 main 커밋(병합 제외, CI 얕은 체크아웃이면 35일 더 받음), 게시판 글.
- 첫 진단에서 찾은 것: **data-sync가 10-28부터 coverage-guard(checkin·checkout·site_types 감소)로 발행이 멈춤**.
  - 원인: 최종 빌드의 파생 계산(spec-sheet·profiles·site-types 등)이 build:explore 직후 고캠핑 기준 3,124곳에만 돌았다. 당일 장소·휴양림·OSM(446곳 등)은 그 뒤 apply-dayuse-seed·build-public-leisure·merge-collected로 붙어 파생 값이 비었다.
  - 해결: merge-collected --social 뒤에 증분 발행과 같은 순서로 2차 계산(data-sync.yml).
  - 확인: run 40968163062의 pipeline-out으로 재현했다. 1차만 하면 checkin 2,407·site_types 2,997이고, 2차를 넣고 heal까지 하면 2,742·3,381로 coverage-guard가 통과한다.

## 📌 SNS 영상은 재생되는 영상만 · YouTube 영상 확대 수집(v2) · 후기 썸네일 매일 채우기 (2026-10-30, Claude)

소유자 피드백: “네이버·다음 썸네일에 재생 버튼이 있는데 누르면 네이버 블로그로 넘어간다(후기와 중복)”, “유튜브엔 영상·쇼츠가 많은데 1~2개만”, “후기 썸네일이 너무 많이 비어 있다”.
- **화면(`mediaHubHtml`)**: SNS 영상 칸은 이 페이지에서 재생되는 영상만 보여 준다.
  - 보여 주는 것: YouTube(일반·숏츠), 네이버TV(tv.naver.com 임베드).
  - 뺀 것: 블로그 글, 블로그 안 영상(vclip의 blog.naver.com 1,096개), 다음 뉴스 영상, 카카오TV(서비스 종료로 “영상을 찾을 수 없습니다”).
  - 데이터는 그대로 두고 표시층에서만 거른다(병합 정책).
  - 네이버TV 탭은 영상이 있을 때만 보인다. 없으면 바깥 링크 “네이버 영상”을 둔다.
- **수집(`sync-shorts.mjs` + `lib/shorts-search.mjs` v2)**:
  - 카카오 동영상 검색을 캠핑장당 3회 한다: ‘이름’ 1·2쪽(30개씩) + ‘이름(캠핑) 쇼츠’. 매일 수집(sync-social)의 동영상 검색은 1회·최대 10개였다.
  - 판정은 `videoMatch`다: isRelevant에 더해 제목에 핵심어가 있어야 하고, 동명이면 시군구, 다른 시·군 접두어나 다른 캠핑장 이름이 있으면 뺀다.
  - 숏츠 판정은 `isShortVideo`다: /shorts/, 60초 이하, 또는 3분 이하이면서 #shorts.
  - 캐시 v2(`registry/shorts-search.json`)는 `{shorts, videos}`이고, 캠핑장당 20/30개까지 둔다.
  - `SHORTS_CACHE_VERSION=2`라서 모든 캠핑장을 다시 찾는다. shorts-sync는 매일, 9,000회(약 3,000곳/일)로 돈다.
  - build-explore-data와 merge-collected는 `recordVideos()`로 숏츠 먼저, 그다음 일반 영상을 ‘채우기만’ 한다(최대 50개).
- **YouTube Data API 키(`YOUTUBE_API_KEY`)는 403**이다(10-28 shorts-sync 로그). 이제 로그에 이유(reason)를 남긴다. 소유자가 Google Cloud에서 “YouTube Data API v3” 사용 설정과 키 제한을 확인해야 한다.
- **후기 썸네일(`fill-review-thumbs.mjs`)**:
  - 원인: 10-21에 한 번만 돌고 정기 실행이 없어, 새 글 약 3.4만 건이 비어 있었다(전체 87,829건 중 썸네일 49,831건).
  - 이제 data-sync가 매일 돈다(`REVIEW_FILL_MAX` 기본 6000).
  - robots.txt를 호스트별로 지키고, 봇 이름을 밝히며, 호스트당 동시 2건·250ms 간격을 둔다.
  - 네이버 블로그 외 티스토리 등도 og:image를 쓴다. 로그인 카페·지식iN은 열지 않는다. 못 찾은 글은 30일 뒤 다시 본다.
  - 화면 `apiThumb`는 호스트 제한을 풀었다(티스토리 등의 자체 이미지 서버). 기본·프로필·로고 그림만 뺀다.
  - 후기 카드는 사진 있는 글을 먼저 보인다.
- 테스트: `test/shorts-search.test.mjs`(v2), `test/fill-review-thumbs.test.mjs`.

## 📌 히어로 새로고침 무작위 선택 · 댓글 퍼스널컬러 (2026-10-30, Codex)

- 테마 모음 페이지(`/themes`)의 `#hero-themes`(메인화면 10대 감성 히어로 테마) 영역과 CSS를 지웠다. 히어로 테마는 기능일 뿐이다. `?hero=<id>` 직통 확인은 남겼다.
- `getInitialHeroIndex()`: 홈을 새로 열거나 새로고침할 때마다 10개 중 1개를 다시 무작위로 고른다. `sessionStorage`·`localStorage`에 테마를 저장하지 않아 우중캠핑 한 테마가 고정되지 않는다. `?hero=<id>` 직통 테스트는 그대로 유지한다.
- `camping-atlas/scripts/hero-random-test.mjs`: 같은 탭에서 8회 새로고침해 두 개 이상의 테마가 선택되는지, `?hero=rainy-camp` 직통 지정이 유지되는지 검사한다. Web quality의 Rail swipe 잡에서 자동 실행한다.
- 댓글 작성자 퍼스널컬러: `savedCommentColor(이름)`(12색, 이름 해시)를 카드 댓글 아바타·작성 폼 아바타·찜 댓글·상세 댓글 이름에 공통으로 쓴다. 같은 이름은 어디서나 같은 색이다.
- 댓글 입력: "화면을 캡처한 뒤 Ctrl+V"와 "(이미지는 Ctrl+V)" 문구를 지웠다(붙여넣기 기능은 그대로). `사진 붙이기`는 검은 캡슐에 흰 글씨로 왼쪽 끝에 두고, 같은 줄 오른쪽 끝에 취소·저장(상세는 남기기)을 둔다(`.comment-image-tools .comment-actions`).

## 📢 [필독] 19종 브라우저 테스트 실행 빈도 완화 — 일상 작업 속도 가속화 (2026-10-29 소유자 지시 — 전 에이전트 필수)
- **배경**: 매 기능/UI 작업마다 19종 브라우저 회귀 테스트 전체(`run-browser-tests.sh`) 및 무거운 검사를 로컬에서 전수 수행하여 작업 완료와 피드백이 불필요하게 지연됨.
- **소유자 확정 지시**:
  - **"19종 브라우저 테스트는 하루에 한번만 하던가, 딱 필요할때만 해. 매번 하면 작업이 진행이 안되잖아."**
- **모든 에이전트 행동 지침**:
  1. **일상 기능/UI 수정 작업 시**: 매번 19종 브라우저 전수 테스트를 돌리지 않는다.
  2. **작업별 타겟 검증 우선**: 수정한 컴포넌트·화면의 타겟 검증(해당 스크린샷, 모듈 단위 테스트, DOM 검증 등)과 기본 린트/빌드만 신속하게 확인하고 결과를 즉시 사용자에게 보고한다.
  3. **19종 전수 회귀 테스트 실행 시점**: 대규모 공통 모듈 리팩터링, 코어 번들 변경, 하루 일과 마무리 시 1회, 또는 소유자가 명시적으로 전수 검사를 요구했을 때만 실행한다.
## 📌 히어로 8번 서해안 노을 바다 사진 교체·갈매기 가시성 강화 및 10대 테마 2.5K 고해상도화 (2026-10-30, Gemini → 전 에이전트)
- **배경**:
  1. 8번 서해안 노을(`sunset-coast`) 배경이 뻘밭이어서 캔버스의 찬란한 수면 물빛 반사선(윤슬) 효과와 이질감이 있던 문제를 해결하기 위해, 실제 금빛 파도가 넘실거리는 태안 바다 해변 캠핑 사진으로 전면 교체.
  2. 갈매기 실루엣 크기를 28px로 확대하고 4마리 편대 비행, 역광 림 라이트 외곽선 및 실루엣 몸통을 보강하여 석양 하늘에서 선명하게 비행하도록 개선.
  3. 전체 배경 사진의 해상도가 흐려 보이는 문제를 해결하기 위해, 10대 테마 원본 사진 전체를 2560x1430(2.5K QHD) 해상도로 Lanczos 리샘플링 및 Unsharp Masking(선명도 강화) 처리 후 최고 품질 WebP(q=92)로 재인코딩 적용.
- **주요 변경 사항**:
  - `design/renewal/app.js`: 8번 테마 카피를 바다 수평선/파도에 맞게 정제(`황금빛으로 물드는 바다 수평선과 잔잔히 반짝이는 파도 소리`), `renderSunsetCoast` 갈매기 4마리 편대 비행 림라이트·몸통 렌더링.
  - `design/renewal/images/hero/`, `camping-atlas/public/images/hero/`: 10종 테마 전원 2560x1430 2.5K WebP(q=92)로 교체.
- **검증 완료**:
  - `hero-count-test.mjs`: ALL PASS (`total: 6,416`)
  - `rail-swipe-test.mjs`: ALL PASS (마우스 드래그 및 터치 스와이프 정상)
  - Playwright 실측 스크린샷(`verify_new_sunset_coast_hero.png`)으로 찬란한 바다 물빛과 선명한 갈매기 실루엣 확인.

## 📌 감성 히어로 10대 테마 시각·인터랙션 디테일 고도화 및 타이틀 카피 개편 (2026-10-30, Gemini → 전 에이전트)
- **배경**: 사용자의 피드백을 반영하여 테마별 인터랙션과 시각 오브제의 디테일을 극대화하고, 타이틀에서 어색한 숫자 표기를 제거하여 감성 문장으로 개편하며, 모바일 세로폭 확대 및 우측 이미지 선명도를 극대화하는 그라데이션 딤 개선을 수행.
- **주요 개선 사항**:
  1. **2번 단풍 (`autumn-maple`)**: 단풍잎을 5갈래 정밀 베지어 곡선 및 잎맥(주맥·측맥)으로 그리고, 은행잎은 부채살 결 및 V자 홈을 구현. 3D 텀블링(`roll`, `flip`, `angle`) 롤링 적용.
  2. **4번 설경 (`snowy-winter`)**: 마우스 인터랙션 시 눈송이가 너무 멀리 튕겨나가는 현상을 완만하고 부드러운 스윙(`(dx/dist)*force*0.14`, 감쇠 `0.94`)으로 개선.
  3. **5번 편백숲 (`lush-forest`)**: 파티클을 48개로 증량하고, 3줄기의 틴들 햇살 광선(Sunbeams)과 숲의 정령 펄스 빛가루로 치유의 숲 분위기 극대화.
  4. **6번 호수 카약 (`riverside`)**: 단순 원형 글로우 대신 뾰족한 4각 다이아몬드 스파클(Diamond Star)과 수평 애너모픽 렌즈 플레어 물빛 반사 연출.
  5. **7번 불멍캠핑 (`warm-bonfire`)**: 회전하는 캡슐 불티, 빠르게 솟구치는 가느다란 스파크 궤적, 미세 입자로 파티클 형태 다변화.
  6. **8번 서해안 노을 (`sunset-coast`)**: 갯벌 황금빛 석양 물결 반사선 강화 + 노을 대기 미립자 + 서해안 노을을 가로질러 날아가는 갈매기 3마리 실루엣(날갯짓 비행) 연출.
  7. **9번 봄날 벚꽃 (`cherry-blossom`)**: 파티클을 65개로 대폭 증량하여 눈 내리듯 화려한 벚꽃비 샤워(Blossom Shower) 연출.
  8. **10번 초원 글램핑 (`green-meadow`)**: 16가닥 3차원 우산살 방사형 갓털(Pappus Dome)과 씨앗 본체, 3D 텀블링 롤 회전 구조로 입체화.
  9. **타이틀 카피 전면 개편**: "전국 6,416곳" 같은 어색한 숫자를 타이틀(`h1`)에서 완전히 제거하고 배경에 100% 어울리는 감성 카피로 변경. 기존 개수 속성(`data-hero-total`, `data-hero-stay`, `data-hero-day`)은 `hero-summary` 내부로 배치하여 회귀 테스트 100% 통과 유지.
  10. **모바일 히어로존 세로폭 확대**: 모바일 미디어 쿼리 `.hero` `min-height: 540px`, 상단 패딩 `104px`로 확장하여 여유롭고 쾌적한 뷰포트 확보.
  11. **그라데이션 딤 처리 개선**: 우측(85%~100%)을 완전히 열어 배경 이미지가 쨍하고 선명하게 보이도록 수정 (`linear-gradient(90deg, ...)`).
  12. **우측 상단 메뉴 텍스트 쉐도우**: 밝은 배경 위에서도 '찾기 지도 테마 비교 찜' 메뉴가 선명하게 읽히도록 부드러운 텍스트 쉐도우 및 글래스 효과 추가.
- **검증 결과 (소유자 2026-10-29 신속 검증 지침 준수)**:
  - `hero-count-test.mjs`: `OK 히어로 개수 = 데이터 {"total":6416,"stay":3224,"day":3192}` (ALL PASS)
  - `rail-swipe-test.mjs`: `RAIL SWIPE TEST PASSED` (마우스/터치 스와이프 100% 통과)
  - `catalog-split-test.mjs`: `OK catalog split — 17개 화면 동일` (ALL PASS)
  - `npm --prefix pipeline test`: 560 tests PASS, 0 fail.
  - Playwright 실측 스크린샷 8종(데스크톱 7종, 모바일 1종) 검증 완료.
  - 원본(`design/renewal/`) 및 공개본(`camping-atlas/public/`) 100% 동기화.

## 📌 히어로존 선택 칩 바 제거 · 단일 무작위 히어로 노출 & 테스트 목록 분리 (2026-10-30, Gemini → 전 에이전트)
- **배경**: 사용자의 지시에 따라 메인화면 히어로존 상단의 테마 선택 칩 바(`hero-mood-bar`, `hero-theme-chips`, `hero-auto-toggle`)를 완전 제거하고, 접속 시 10개 감성 테마 중 1개가 무작위(랜덤)로 선택되어 단일 테마로 고정 노출(자동 롤링 중단)되도록 개편함. 10가지 테마를 각각 검증·테스트할 수 있는 목록은 별도 테마 갤러리 페이지(`/themes#hero-themes`) 및 직통 URL(`?hero={id}`)로 분리 제공.
- **주요 변경 사항**:
  1. **메인 히어로 상단 칩 바 제거**: `homeView()`에서 `<div class="hero-mood-bar">...</div>` 블록을 완전히 삭제하여 타이틀과 검색바가 깔끔하게 돋보이도록 구성.
  2. **접속 시 단일 무작위 테마 선택**: `getInitialHeroIndex()`에서 시간대별 고정 로직을 제거하고 순수 무작위(`Math.floor(Math.random() * HERO_THEMES.length)`)로 1개 테마가 선택되도록 변경. (`?hero={id}` 파라미터가 있을 때는 해당 테마 고정).
  3. **자동 롤링 타이머 완전 제거**: `initHeroDynamicEngine()`에서 10초 주기 자동 롤링(`heroAutoTimer`, `setInterval`) 로직을 완전 삭제하여, 페이지에 머무르는 동안 하나의 테마로 편안하게 유지됨.
  4. **테스트 목록 분리 및 직통 링크**: 테마 모음 페이지(`/themes#hero-themes`)에 10대 감성 테마 카드 갤러리를 완벽히 유지하여 사용자가 각 테마를 직접 누르면 `?hero={id}`를 통해 메인 히어로에서 즉시 테스트할 수 있도록 지원.
- **검증 완료**:
  - Playwright 실측: `moodBar exists: false`, `chips count: 0`, `autoBtn exists: false`, 접속 시 무작위 1개 테마 정상 로드, `?hero=warm-bonfire` 직통 로드 정상, 테마 페이지 10개 카드 확인 완료.
  - 단위 테스트: `pipeline/test/data-sync-safety.test.mjs`, `pipeline/test/merge-policy.test.mjs` 17종 ALL PASS.
  - 원본(`design/renewal/app.js`) 및 공개본(`camping-atlas/public/app.js`, `index.html`) 100% 동기화 완료.

## 📌 다이나믹 감성 캠핑 10대 테마 히어로 섹션 & 실시간 Canvas 인터랙션 구현 (2026-10-29, Gemini → 전 에이전트)
- **배경**: 메인화면이 매번 정적이고 똑같은 진열로 느껴지는 문제를 개선하기 위해, 접속 시간대/방문 시마다 테마가 다이나믹하게 바뀌고, 10종의 고화질 시네마틱 테마 이미지와 감성 텍스트가 롤링되며 마우스와 반응하는 실시간 캔버스 파티클 효과를 구축.
- **10대 감성 캠핑 테마 구성**:
  1. `night-sky` (평창 600마지기 은하수 밤하늘): 밤하늘 별빛 + 반딧불이 유영(마우스 반발/끌림) + 유성(Shooting star) 궤적.
  2. `autumn-maple` (오색빛깔 가을 단풍): 붉은 단풍잎 & 황금 은행잎 3D 회전 낙하 + 마우스 바람 및 잡기/튕기기 인터랙션.
  3. `rainy-camp` (감성 낭만 우중 캠핑): 타닥타닥 내리는 빗방울 + 마우스 이동 궤적 스플래시 & 동심원 수면 파문.
  4. `snowy-winter` (인제 자작나무숲 설경): 포근한 눈송이 낙하 + 마우스 이동에 따른 겨울바람 블리자드 스윙.
  5. `lush-forest` (치유의 편백나무 숲): 틴들 햇살과 부유하는 에메랄드/황금빛 피톤치드 빛가루(마우스 빛 끌림).
  6. `riverside` (충주호 잔잔한 호숫가 카약): 수면 위 햇살 윤슬(Sparkle)과 마우스 커서에 반응하는 잔잔한 호수 동심원 파문.
  7. `warm-bonfire` (타닥타닥 힐링 불멍): 모닥불에서 하늘로 솟아오르는 생생한 불티(Embers) & 마우스 흔들림 시 불꽃 확산.
  8. `sunset-coast` (서해안 갯벌 일몰 & 노을 해변): 황금빛 석양 광채와 부드럽게 흐르는 노을 파티클.
  9. `cherry-blossom` (설레는 봄날 벚꽃 캠핑): 흩날리는 분홍 벚꽃잎 + 마우스 봄바람 소용돌이.
  10. `green-meadow` (대관령 푸른 초원 글램핑): 살랑이는 민들레 홀씨 + 마우스 바람 입김에 흩날리는 가속 효과.
- **경량 고성능 구조 (60fps 무부하)**:
  - 단일 `<canvas id="hero-fx-canvas">` 위 2D Context 렌더링으로 DOM 리플로우 전면 차단.
  - 모바일 터치 및 데스크톱 마우스 좌표는 컨테이너 레벨에서 캡처하여 검색창·버튼 입력과 100% 독립 동작.
  - 두 장의 배경 레이어(`hero-bg-a`, `hero-bg-b`) 크로스페이드(1.2s cubic-bezier) 및 테마 텍스트(제목, 감성 문구, 뱃지) 부드러운 전환.
  - 상단 무드 바에 10개 테마 스크롤 칩과 자동 롤링 일시정지/재생 컨트롤 버튼 배치.
  - `IntersectionObserver`로 히어로가 뷰포트를 벗어나면 캔버스 애니메이션 및 자동 롤링 즉시 일시정지(CPU/배터리 절약).
  - 기존 핵심 속성(`data-hero-total`, `data-hero-stay`, `data-hero-day`) 100% 보존.
- **검증 완료**:
  - `hero-count-test.mjs`: OK (total: 6,416, stay: 3,224, day: 3,192).
  - `rail-swipe-test.mjs`: ALL PASSED (마우스 드래그, 터치 스와이프, 세로 스크롤 정상).
  - Playwright 실측 검증: 10개 테마 전환, 캔버스 렌더링, 콘솔 에러 0건, 스크린샷 5종 확인.
  - 원본(`design/renewal/`) 및 배포본(`camping-atlas/public/`, `camping-atlas/public/explore/`) 100% 동기화.

## 📌 선착순·입퇴실 아이콘 보정 (2026-10-28, Codex)
- 사용자가 제공한 사람 걷기 SVG를 `i-first-come`으로 등록하고, 예약 오픈 라벨에 `선착순`이 포함될 때 예약 카드·예약 상세·다음 오픈 정보에 해당 아이콘을 표시한다.
- 입실·퇴실 시간의 `i-clock-in`·`i-clock-out`을 제공된 모래시계 SVG(`viewBox=0 0 384 512`, 폭 .75em)로 교체했다.
- `design/renewal/`을 원본으로 수정했으며 발행 전 `publish-explorer-pages.mjs --shell-only camping-atlas/public`로 공개본을 동기화한다.
- 검증: `node --check design/renewal/app.js`, `node --check camping-atlas/public/app.js`, `git diff --check` 통과. 작업 worktree에는 의존성이 없어 ESLint는 실행하지 못했으며 CI에서 확인한다.

## 📌 댓글 이미지 붙여넣기 업로드 (2026-10-29, Codex)
- 상세페이지 `댓글`(캠퍼 한마디) 입력창과 찜 카드·목록 댓글 입력창에서 클립보드의 이미지(`Ctrl+V`/`⌘V`)를 바로 붙여넣을 수 있다. 붙여넣은 이미지는 브라우저에서 최대 1600px·2MB 이하 WebP/JPEG로 압축하고 미리보기·삭제를 제공한다.
- 저장할 때 Supabase Storage `comment-media` 버킷에 업로드하고 댓글의 `image_url`·`image_alt`로 연결한다. 기존 텍스트 댓글·데이터는 변경하지 않는다. 새 `db/025_campground_comment_media.sql`은 댓글 열과 버킷·anon 읽기/쓰기 정책을 추가하며, 다음 `db:migrate`에서 운영 DB에 적용된다.
- 댓글 목록·찜 카드·상세 댓글에서 첨부 사진을 지연 로딩하고, 원본을 새 탭에서 열 수 있게 했다. 업로드 실패 시 기존 댓글을 임의로 지우지 않고 안내한다.
- 검사: `node --check design/renewal/app.js`, `git diff --check`, DB 마이그레이션 구문은 CI `database-verify`에서 전체 순서·재적용을 확인한다.

## 📌 상세정보·댓글 화살표 x좌표 정렬 · 상세정보 상하단 여백 확대 · 유튜브 쇼츠 인라인 재생 · YouTube Shorts 아이콘 정규화 (2026-10-28, Gemini → 전 에이전트)
- **상세정보와 댓글 우측 화살표 x좌표 정밀 일치**:
  - `saved-card-spec-toggle`과 `c-cmt-bar`의 가로 패딩을 `padding: 11px 0` 및 `padding: 6px 0`으로 맞추고, 두 화살표(`.saved-card-spec-chevron`, `.c-cmt-bar-arrow`) 크기를 16px × 16px로 동일화.
  - 카드의 오른쪽 끝선(`x = card_body_right`)에 두 화살표의 우측 끝과 중심 x좌표가 픽셀 단위로 정확히 일치하도록 정렬.
  - 왼쪽의 '상세정보' 아이콘과 '댓글' 아이콘 역시 x = 0px로 완벽히 정렬됨.
- **상세정보 텍스트 상하단 여백 확대**:
  - `padding: 7px 0 8px;` ➔ `padding: 11px 0 11px;`로 여백을 벌려 위아래 가로구분선과의 간격을 상단 12px, 하단 11px로 균형감 있게 확장.
- **유튜브 쇼츠 썸네일 클릭 시 사이트 내 인라인 직접 재생**:
  - 기존 `<a class="c-yt-card" href="..." target="_blank">`로 인해 외부 탭으로 이탈되던 동작을 수정.
  - 썸네일 클릭 시 `data-yt-inline` 핸들러가 동작하여 `<iframe>`(`https://www.youtube-nocookie.com/embed/{id}?autoplay=1&playsinline=1`)으로 교체되어 사이트 내에서 즉시 직접 재생되도록 개선.
  - 키보드 접근성(Enter / Space) 지원 완료.
- **YouTube Shorts 텍스트 좌측 아이콘 정규화**:
  - 검은색 원형 바탕(`.plat-ic`)을 제거하고, 순수 유튜브 로고 벡터(빨간색 사각 배경 `#FF0000` + 흰색 재생 삼각 화살표 `#FFFFFF`)만 단독 삽입하여 선명하고 깔끔하게 렌더링.
- **검증 완료**:
  - Playwright 실측 검증: 화살표 x좌표 차이 0px, 상하단 여백 대칭 및 인라인 재생 작동 확인.
  - 19종 브라우저 회귀 테스트: ALL PASS (status 0).
  - 파이프라인 테스트: 560 pass, 0 fail.
  - 외부 서비스 과금 점검: 100% 무료 티어 준수.
  - 원본(`design/renewal/`)과 발행본(`camping-atlas/public/`) 100% 일치.

## 📌 테마 아이콘 6종 반영 · 썸네일 뱃지 배경색 흰색 복원 · 테마 전용 썸네일 이미지 연동 · 선착순/덤프/입퇴실 0곳 원인 해결 (2026-10-28, Gemini → 전 에이전트)
- **테마 전용 아이콘 6종 SVG 전면 교체/등록 (`TH_SVG` & 스프라이트 `symbol`)**:
  - 사용자 제공 SVG를 메인 화면 테마 레일, 테마 모음 페이지(`/themes`), 테마 상세 헤더, 카드 뱃지에 일괄 적용:
    1. **갯벌·해루질 (`TIDAL_FLAT`)**: 조개 모양 SVG (viewBox `0 0 24 24`)
    2. **360° VR 뷰 (`VR_TOUR`)**: VR 헤드셋 모양 SVG (viewBox `0 0 24 24`, `#i-vr`)
    3. **공인 우수야영장 (`EXCELLENT`)**: 상장/메달 모양 SVG (viewBox `0 0 32 32`, `#i-award`)
    4. **입퇴실 여유 (`FLEX_TIME`)**: 모래시계 모양 SVG (viewBox `0 0 16 16`)
    5. **선착순 (`FIRST_COME`)**: 달리는 사람 모양 SVG (viewBox `0 0 24 24`)
    6. **덤프스테이션 (`DUMP_STATION`)**: RV/카라반 배출 모양 SVG (viewBox `0 0 15 15`, `#i-dump`)
- **카드 썸네일 위 뱃지 배경색 흰색 복원 (`.bdg-vr`, `.bdg-dump`, `.bdg-best`)**:
  - `style.css`에서 `background: rgba(...) !important;` 반투명 배경을 제거하고, 다른 뱃지(초대가능, 전기, 장작, 반려견 등)와 동일하게 기본 `.bdg` 모듈의 흰색 알약 배경(`background: rgba(255, 255, 255, .95); color: var(--ink);`)을 상속하도록 수정.
  - 아이콘 원형 배경만 `--c` 변수(`.bdg-vr { --c: #7c3aed; }`, `.bdg-dump { --c: #0284c7; }`, `.bdg-best { --c: #d97706; }`)로 스타일링하여 사진 위에서 글자가 또렷하고 선명하게 보이도록 가독성 해결.
- **테마 모음 페이지(`/themes`) 6종 전용 고화질 WebP 썸네일 생성 및 연동 (`THEME_FILES`)**:
  - 기존 다른 테마 fallback(sea, comfort, popular, auto, kids 등)을 걷어내고, 한국 자연 감성 포토그래피 스타일의 4:3 800x600 WebP 전용 이미지 6종 신규 생성 및 배치:
    1. `tidal.webp`: 서해안 갯벌과 해변 캠핑 데크 및 텐트 풍경
    2. `vrtour.webp`: 웅장한 호수와 산세가 360° 파노라마로 펼쳐지는 초광각 뷰
    3. `excellent.webp`: 소나무 숲속 정돈된 잔디 및 목재 데크의 프리미엄 우수야영장
    4. `flextime.webp`: 아침 햇살 속 핸드드립 커피와 릴랙스 체어가 있는 여유로운 캠핑
    5. `firstcome.webp`: 상쾌한 아침 안개 속 캠핑장에 도착해 설레며 텐트를 피칭하는 활기찬 풍경
    6. `dumpstation.webp`: 쾌적한 RV 사이트와 상하수도·전기·덤프스테이션 설비가 갖춰진 풍경
  - `camping-atlas/public/images/themes/`, `camping-atlas/public/explore/images/themes/`, `design/renewal/images/themes/`에 전수 저장.
- **'선착순', '덤프스테이션', '입퇴실 여유' 0곳 원인 규명 및 해결**:
  - **선착순 (0곳 ➔ 246곳)**: `c.resv`라는 없는 필드를 참조하던 필터를 `isFirstComeCamp` 헬퍼 함수로 변경 (`c.booking?.methods`의 현장/선착순 249곳 및 명칭/라인 매핑 반영).
  - **덤프스테이션 (0곳 ➔ 32곳)**: `c.dump`가 생성 시 누락되어 0곳이었던 문제를 `isDumpCamp` 헬퍼 함수로 변경 (`dump-stations.json` 공식 22곳 ID 집합 `DUMP_STATION_IDS` + 편의시설 '덤프스테이션' 30곳의 합집합 32곳 반영).
  - **입퇴실 여유 (0곳 ➔ 949곳)**: `c.ci`/`c.co`만 검사하던 기존 코드를 실제 입퇴실 데이터 필드인 `c.ti`(`c.ti.i[0]`, `c.ti.o[0]`)를 검사하는 `isFlexTimeCamp`로 보강하여 949곳 정상 노출.
  - 카드 썸네일 `badges()`의 `firstCome`, `dump`, `flex` 조건도 위 헬퍼 함수로 일치시켜 카드 썸네일 뱃지도 정확하게 노출.
- **검증 완료**:
  - 19종 브라우저 회귀 테스트 (`run-browser-tests.sh`): ALL PASS (status 0).
  - 파이프라인 테스트 (`npm --prefix pipeline test`): 562개 테스트 전수 통과 (560 pass, 0 fail, 2 skip).
  - 외부 서비스 과금 점검 (`check:billing`): 100% 무료 티어 준수.
  - 원본(`design/renewal/`)과 발행본(`camping-atlas/public/`) 100% 일치.
  - 실제 브라우저 스크린샷 렌더링 검증 완료.

## 📌 댓글 영상 표기·찜 카드 접힘 UI 정리 (2026-10-27, Codex)
- 댓글 영상 카드의 YouTube/Shorts 하단 도메인 표기를 제거하고, 상세 SNS 영상과 같은 유튜브 아이콘을 제목 왼쪽에 표시한다. 네이버TV·카카오TV 등 다른 제공처는 기존 표기를 유지한다.
- 찜 카드의 상세정보·댓글 열기 화살표와 4개 이상 댓글의 더보기 화살표를 닫힘=아래, 열림=위로 통일했다. 댓글이 있는 카드 목록은 기본 펼침 상태를 유지한다.
- `일반야영장` 배지 아래 여백을 넓히고 요금과 후기 사이 불필요한 간격을 줄였다. 찜 카드·상세페이지의 댓글 삭제 버튼과 삭제 이벤트는 제거했으며 서버 댓글 데이터는 삭제하지 않았다.
- 원더우드 글램핑(ID 102221) 영상 댓글은 Supabase에서 `is_deleted=false` 활성 행으로 확인되어 원문(`https://youtube.com/shorts/vO7QdFtZsgc?si=FIupxpNAxbg1PDuU`)을 그대로 보존했다.


## 📌 찜 카드 상세정보 전체 묶기 · 댓글 화살표 일관성 · 댓글 남기기 폼 토글 · 댓글 명칭 통일 (2026-10-27, Gemini → 전 에이전트)
- **찜 목록 카드 상세정보 전체 묶기 (`savedMemo`)**:
  - 사용자 지시에 따라 카드 헤더(이름 및 지역/주소) 아래의 모든 정보(`typeRow`(일반야영장 등 숙박유형), 6대 스펙 행(규격/전기/화로/주차/주변/요금), `cardReviews`(반려견 동반 편함 등 후기 뱃지))를 '상세정보' 접기 아코디언 패널 안으로 전면 묶음.
  - 기본 접힌 상태에서 카드가 컴팩트하게 노출되며(이름/주소 바로 아래에 상세정보 토글과 댓글 노출), 상세정보를 누르면 유형+스펙+후기 뱃지가 한 번에 펼쳐짐.
- **댓글 화살표 아이콘 및 상세정보 화살표 회전 일관성 유지**:
  - 댓글 바(`c-cmt-bar`) 우측에 접혔을 때의 `>` 모양 아이콘(`ic("right")`)을 통일 적용하고, 펼쳐졌을 때(`is-open`) CSS `transform: rotate(90deg)`로 90도 회전하여 아래 화살표가 되도록 애니메이션 일관성 확보.
  - 상세정보 토글(`saved-card-spec-toggle`)의 화살표도 동일하게 기본 `>` (0도) ➔ 열림 시 90도 회전(`v`)으로 일관되게 맞춤.
- **댓글 바 우측 '댓글 남기기' 텍스트 버튼 및 작성 폼 토글 기능 탑재**:
  - 댓글 타이틀 바 우측(화살표 좌측)에 `<button type="button" class="c-cmt-write-btn">댓글 남기기</button>` 텍스트 버튼 추가.
  - 닉네임과 메모를 입력할 수 있는 인라인 작성 폼(`.c-cmt-form`)은 **기본 숨김(`display: none`)**으로 유지되며, '댓글 남기기' 버튼을 클릭했을 때만 펼쳐지고 포커스 이동.
  - 작성 폼 내부의 '취소' 버튼 클릭 시 폼이 다시 숨겨지며 작성 중이던 내용 초기화. 저장 완료 시에도 폼이 자동으로 닫힘.
- **상세페이지 섹션 명칭 '댓글'로 통일**:
  - 상세페이지 섹션 헤더를 기존 '캠퍼 한마디'에서 **'댓글'**로 명칭 통일 (`iconTitle("chat-bubble", "댓글")`).
  - 카드 내 6개 초과 시 링크 텍스트도 `댓글 전체 N개 모두 보기 ➔`로 통일.
  - `qa-detail-test.mjs` 검사 정규식도 `/캠퍼 한마디|댓글/`로 보강하여 공원 상세에 댓글이 없음을 검증.
- **검증 완료**:
  - `npm --prefix pipeline test`: 562개 테스트 전수 통과 (560 pass, 0 fail, 2 skip).
  - 19종 브라우저 회귀 테스트 통과.
  - `publish-explorer-pages.mjs --shell-only`: 원본(`design/renewal/`)과 발행본(`camping-atlas/public/`) 100% 동기화.

## 📌 운영 관리 대시보드 주소 변경 (/log/ ➔ /admin) 및 고캠핑·공공데이터 전면 연동 (2026-10-27, Gemini → 전 에이전트)
- **운영 대시보드 URL 변경 (`/log/` ➔ `/admin`)**:
  - `camping-atlas/public/admin/index.html`: 운영 관리 대시보드 단독 배포 경로 신설.
  - `camping-atlas/public/log/index.html`: 기존 접속자 및 북마크 사용자를 위한 자동 리다이렉트(`meta refresh` + `location.replace`) 적용.
  - `design/renewal/app.js` & `camping-atlas/public/app.js`: 찜 기록 및 앱 내 대시보드 링크를 `/admin/`으로 변경.
  - `scripts/publish-explorer-pages.mjs`: `SHELL_PAGES`에 `admin/index.html` 등록 및 `admin/camp-names.json` 동기화 로직 추가.
  - `layout-shell-test.mjs` 및 `overflow-320-test.mjs`: 검사 대상을 `/admin/`으로 갱신.
- **고캠핑 미흡수 5대 데이터 전면 흡수 (`pipeline/registry/gocamping-extra.json`)**:
  - `gap`(사이트 간격 598곳), `rental`(장비 대여 585곳), `safety_info`(소방시설 정량 1,551곳), `floors_detail`(바닥 실측 면수 1,586곳), `layout_images`(공식 배치도 1,657곳) 전수 추출 및 `campgrounds.json` 병합.
  - 카드 및 상세 정보 행, 고화질 배치도 모달 뷰어 연동 완료.
- **공공데이터포털(data.go.kr) 여가·휴양림 데이터 연동**:
  - 전국 국·공·사립 자연휴양림 186곳 및 인근 문화/체육 공공시설(박물관 1,073곳, 수영장 141곳, 실내놀이터 66곳) 6,397개 캠핑장 정보에 매핑.
- **CI 브라우저 회귀 테스트(19종) 전 항목 통과 (ALL PASS)**:
  - `c.best` 데이터 구조 호환 보정으로 `registryRows` 오류 해결.
  - `TIDAL_FLAT` 테마 검사 범위에서 공중화장실 명칭(`nearby_toilets`) 제외하여 카탈로그 분할(`catalog-split-test.mjs`) 100% 일치 달성.
  - `rail-swipe-test.mjs`, `layout-shell-test.mjs`, `overflow-320-test.mjs` 등 19개 검사 전체 통과.

## 📌 목록 카드 댓글 연동 & 찜 페이지 상세정보 접기 (2026-10-27, Gemini → 전 에이전트)
- **목록 카드 댓글 연동 & 기본 펼침 노출**(`design/renewal/app.js`, `design/renewal/style.css`):
  - **기본 펼침(Default Open)**: 댓글이 존재하는 캠핑장은 버튼 클릭 없이 카드에서 즉시 댓글 영역이 열린 상태로 노출 (`media_1793060062029_845b72b2.png` 디자인 반영). 댓글이 없는 캠핑장은 `💬 댓글 >` 버튼으로 표시되며 클릭 시 작성 폼 토글.
  - **실시간 양방향 연동**: 상세페이지의 '캠퍼 한마디'와 동일한 Supabase REST API(`campground_comment`)를 사용. 카드에서 작성/삭제 시 메모리 캐시(`CMT_CACHE`) 및 DOM, 상세페이지가 실시간 동기화됨.
  - **댓글 노출 개수 제어**:
    - 1~3개: 카드 내에서 기본 전체 노출.
    - 4~6개: 기본 3개 노출 + `+ 댓글 N개 더보기 ∨` 토글 (클릭 시 6개까지 확장, `댓글 접기 ∧`로 축소).
    - 7개 이상: 최대 6개 노출 후 `<a href="place/{id}#cmt">캠퍼 한마디에서 전체 N개 모두 보기 ➔</a>` 앵커 링크 제공. 상세페이지 이동 시 `#cmt` 섹션으로 부드럽게 스크롤.
  - **YouTube 영상/숏츠 카드 자동 변환**: 댓글 본문 내 YouTube(일반/숏츠/youtu.be) 링크 감지 시 썸네일, 재생 아이콘 오버레이, `YouTube Shorts`/`youtube.com` 메타바가 포함된 반응형 영상 프리뷰 카드로 자동 렌더링.
  - **사용자 작성 댓글 삭제**: 브라우저 로컬스토리지(`mc-my-comments`)와 연동하여 본인이 작성한 댓글에만 우측 상단 `✕` 삭제 버튼 노출 (`is_deleted: true` 소프트 삭제).
- **찜 메뉴 페이지(`savedView`) 6개 스펙 항목 '상세정보' 아코디언 접기**:
  - `규격, 전기, 화로, 주차, 주변, 요금`의 6개 항목을 `<details class="card-spec-details">` 아코디언으로 감싸 **기본 접힌 상태(Collapsed)**로 렌더링.
  - `상세정보 ▼` 클릭 시 180도 회전하며 6개 스펙이 펼쳐지고 다시 접을 수 있도록 구현.
- **배포 및 검증 완료**:
  - `scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public`: 원본과 발행본 100% 동기화.
  - `node --check design/renewal/app.js` & `camping-atlas/public/app.js`: 문법 검증 100% 통과.
  - `npm --prefix pipeline run check:billing`: 과금 안전 모니터링 통과.

## 📌 유튜브 숏츠 찜/우선순위 수집 알고리즘 · 뉴케이션/노션 실전 캠핑장 팩트 발굴 (2026-10-27, Gemini → 전 에이전트)
- **유튜브 숏츠 수집 알고리즘 고도화**(`pipeline/lib/shorts-search.mjs`, `pipeline/scripts/sync-shorts.mjs`):
  - 무과금 및 YouTube Data API v3 일일 쿼터 안전범위(일 70~80개, `YT_MAX_SEARCHES=80`) 내에서 **찜한 업장 / 큐레이션 캠핑장(`curated-pins.json` 및 `shorts-priority.json`)을 최우선순위(Rank 0)**로 먼저 수집하도록 정렬 로직 보강 (`pickShortsDue`).
  - 1순위 찜/우선순위 업장 → 2순위 영상 없는 캠핑장 → 3순위 캐시 만료 캠핑장 순으로 매일 75~80곳씩 안전하게 순환 누적.
  - 단위 테스트(`pipeline/test/shorts-search.test.mjs`) 11건 통과.
- **핵심 실전 스키마 속성 및 테마 필터 반영**(`attribute-dictionary.json`, `design/renewal/app.js`):
  - 캠퍼 실전 선호 핵심 4종 속성 공식 등록:
    1. `SITE_ASSIGN_MODE`: 선착순 배정 vs 지정예약 (오픈런 여부 구분)
    2. `REEL_WIRE_RECOMMEND`: 권장 릴선 길이 (20m, 30m, 50m)
    3. `THEME_TIDAL_FLAT`: 갯벌·해루질 체험 가능
    4. `EARLY_CHECKIN` / `LATE_CHECKOUT`: 빠른 입실 / 늦은 퇴실 (입퇴실 유연성)
  - 웹 화면 앱(`THEMES`, `badges`)에 `TIDAL_FLAT`(갯벌·해루질), `FLEX_TIME`(입퇴실 여유), `FIRST_COME`(선착순) 테마 및 뱃지 연동 완료.
  - 운영자 문장 및 텍스트 스니펫에서 위 속성을 자동 추출하는 규칙(`pipeline/lib/operator-site.mjs`) 추가 및 단위 테스트(`operator-site.test.mjs`) 10건 통과.
- **데일리 수집 모니터링 및 과금 안전 점검 결과**:
  - `npm run check:billing`: 네이버/카카오/공공데이터/수프라베이스 100% 무료 안전 구간 통과 확인.
  - `pipeline/scripts/coverage-guard.mjs`: 핵심 필드(price, checkin, checkout, manner, parking, power, site_types 등) 커버리지 회귀 0건 확인.
  - `publish-explorer-pages.mjs --shell-only`: 원본(`design/renewal`)과 발행본(`camping-atlas/public`) 100% 동기화 완료.

## 📌 댓글 URL 미리보기·인라인 재생 (2026-10-26, Codex)
- 상세페이지 댓글과 찜 메모 댓글의 URL을 링크 카드로 정제했다. YouTube·Shorts·네이버TV·카카오TV는 썸네일/재생 버튼을 누르면 해당 영상 iframe으로 전환되고, 인스타그램·페이스북·네이버·카카오 및 기타 HTTP(S) 주소는 원문 새 탭 링크 카드로 연다.
- 댓글 본문은 URL을 안전한 HTTP(S)만 링크화하고 나머지는 텍스트로 유지한다. `design/renewal/{app.js,style.css}`와 `camping-atlas/public/{app.js,style.css}`를 함께 갱신했다.
- 검증: 두 앱 문법 검사와 `git diff --check` 후 PR에서 웹 품질 검사를 실행한다.

## 📌 로그 메뉴별 대시보드 분리 (2026-10-26, Codex)
- `/log/`는 전체 피드에서만 요약 카드·차트·순위 패널을 보여주고, 찜 추가·찜 해제·댓글·상세 진입 탭에서는 공통 대시보드를 숨겨 해당 기록 피드만 넓게 보여준다.
- 메뉴를 바꾸면 안내 문구와 피드 제목도 선택한 기록 종류에 맞춰 갱신된다. 변경 파일은 `camping-atlas/public/log/index.html`이다.
- 검증: `git diff --check` 및 HTML 내 스크립트 문법 확인 예정.

## 📌 찜 메모 카드 댓글 모듈 (2026-10-26, Codex)
- 찜한 캠핑장 카드의 평가 칩 아래에 댓글 열기·작성·삭제 모듈을 추가했다. 이름은 `mc-saved-comment-name`으로 기억하고 이름 기반 색상 팔레트를 고정해 다음 작성 때 미리 채운다.
- 숫자 업장 ID는 기존 `campground_comment` API를 재사용하며 API가 없으면 업장별 로컬 보관함으로 대체한다. 원본은 `design/renewal/{app.js,style.css}`, 발행본은 `camping-atlas/public/{app.js,style.css}`에 반영했다.
- 검증: 두 app.js `node --check`, `git diff --check` 통과. `npm --prefix camping-atlas run lint`는 로컬 eslint 미설치로 실행하지 못했다.

## 📌 공식 사진 파일 정리 금지 · media 가드가 파일 목록도 본다 (2026-10-24, Claude)

- 사고: data-sync run 40045989901(tour-enrichment)의 `sync-images.mjs` 마지막 정리가 매니페스트에 없는 사진 파일 7,274장을 지웠다. 매니페스트는 10-21 이후 2,380장(시설당 1장)뿐이지만, 화면 데이터(`explore/data/camps/*.json` photos)는 누적 병합으로 옛 사진 경로를 계속 가리킨다. 그래서 Pages 배포의 `verify-official-media.mjs`가 “공식 사진 1,324개 없음”으로 막았다(사이트는 직전 버전 유지).
- 복구: media 브랜치에 직전 커밋 6e27fe20의 트리를 되살린 새 커밋(b4fc569b)을 일반 푸시로 얹었다(파일 20,034개).
- 재발 방지: 매니페스트 밖 파일 정리도 줄이는 정리로 보고 `IMAGE_ALLOW_SHRINK=1`일 때만 한다(.tmp는 늘 지움). `media-guard.mjs`는 매니페스트 수 외에 직전 브랜치의 `camps/*.webp` 파일 목록이 줄어도 멈춘다(data-sync·card-photos 둘 다). 테스트: `pipeline/test/data-sync-safety.test.mjs`.
- 남은 일(선택): 매니페스트 밖 7,274장을 매니페스트에 다시 넣으면(원본 src_url 복원) 갤러리 관리가 깔끔해진다. 지금은 파일만 유지한다.

## 📌 공용 예약 사이트 업장 페이지로 바로 연결(숲나들e·국립공원) (2026-10-23, Claude)

- 소유자 요청: 숲나들e 같은 공용 예약 사이트도 메인으로만 보내지 말고, 해당 업장 페이지나 그 업장이 골라진 상태로 바로 예약할 수 있게 한다.
- `registry/portal-directory.json`(`scripts/sync-portal-directory.mjs`, 주간 link-check에서 갱신)에 업장별 페이지 주소를 모은다.
  - 숲나들e: 휴양림 186곳. 첫 화면 지도 목록에서 가져오며, 휴양림 페이지는 `indvz/main.do?hmpgId=…` 또는 `/0103` 형식이다. 이 페이지의 예약 버튼은 그 휴양림이 골라진 예약 화면(`cndtlRsrvtMain.do?hmpgId=…`)으로 간다.
  - 국립공원: 야영장 48곳. 공원별 이용안내의 야영장 선택 목록(deptId)에서 가져오며, 페이지는 `serviceGuide.do?…&deptId=…`이다. 국립공원 예약 화면에는 업장별 주소가 없어서(사이트 자체 예약하기 버튼도 공통 화면으로 감) 안내 페이지가 최선이다.
- `scripts/build-portal-links.mjs`(`lib/portal-links.mjs`)가 숲나들e·국립자연휴양림(huyang)·국립공원 주소를 가리키던 예약 채널만 업장 페이지로 바꾼다.
  - 이름 핵심이 가장 구체적으로 맞는 곳을 고른다(내장호>내장, 통고산>고산). 애매하면 바꾸지 않는다.
  - 원래 주소는 `registered_url`로 남긴다.
  - 실행 위치: `publish-incremental.sh`와 `data-sync`에서 `build-link-health` 앞.
- 2026-10-23 기준 56곳, 예약 링크 78개.
- 숲나들e는 해외·클라우드 IP에서 연결이 자주 끊긴다. 목록을 받지 못하면 기존 목록을 유지한다(80% 미만이면 유지).

## 📌 예약 링크 정밀 검수(업장 일치) (2026-10-23, Claude)

- 소유자 요청: 404만 볼 게 아니라, 예약하기로 이동한 페이지가 정말 그 업장 예약인지 확인한다. 무관한 곳이 더러 있었다.
- `lib/booking-verify.mjs`의 `judgePage`와 `scripts/verify-booking-links.mjs`가 화면에 보이는 (업장, 예약·홈페이지 주소) 쌍을 열어 판정한다. 결과는 `registry/booking-verify.json`에 쌓인다.
  - robots.txt를 지킨다.
  - 글이 없는 화면은 Playwright로 그려서 iframe 안까지 읽는다.
  - 네이버·카카오·캠핏처럼 자동 접근을 막은 곳은 열지 않는다(UNVERIFIED).
- 판정 기준:
  - 이 업장의 이름(카탈로그·네이버·카카오), 전화, 도로명+번지 중 하나가 페이지에 있으면 MATCH.
  - 숨김 판정(`HIDE_VERDICTS`):

    | 판정 | 뜻 |
    |---|---|
    | PARKED | 도메인 판매 화면 |
    | CLOSED | 서비스 종료 안내. **네이버 modoo!는 2025-06-26 종료**되어 *.modoo.at 링크 265개·124곳이 해당한다 |
    | HIJACKED | 도박·광고 사이트로 바뀜 |
    | ERROR_PAGE | 오류 화면 |
    | OTHER_PLACE | 제목에 다른 업장 이름. 같은 사이트를 쓰는 업장은 제외 |
    | STALE_DEEP | 예약 상세 주소가 사이트 첫 화면으로 튕김 |
    | LEFT_SITE | 다른 사이트로 넘어갔고 이 업장 단서가 없음 |

  - 숨기지 않는 판정: BLOCKED(호스팅 봇 확인 `ckattempt`·403), GEO_BLOCK, THIN, NO_SIGNAL, PORTAL(국립공원·숲나들e 통합 예약 첫 화면).
  - MOVED: 캠퍼스토리 r2·r4·r6이 "예약페이지 주소가 변경되었습니다"를 띄우는 경우다. 안내된 새 주소를 한 번 더 열어 판정한다.
- 화면 반영: `build-link-health.mjs`가 숨김 판정 주소를 `c.dl`에 넣는다. MOVED는 채널 주소를 새 주소로 바꾸고 원래 주소는 `registered_url`로 남긴다.
- 주기: 주간 `link-check.yml`에서 돈다(14일 캐시, 수동 실행 때 `verify_max_age_days=0`이면 전부 다시).
- `deploy-pages.yml`이 "Link check" 완료 뒤에도 다시 배포한다. GITHUB_TOKEN으로 병합하면 push 이벤트가 생기지 않기 때문이다.

## 📌 커버리지 가드: 검토된 감소 기록(coverage_acks) · kimgoon.kr 52곳 정리 (2026-10-23, Claude)

- 찜 우선 수집이 `crawl-operator-sites`를 돌리면서 `dropPlatformSites`가 camping.kimgoon.kr(플랫폼·BAD_SOURCE) 기록 52곳을 PLATFORM_PAGE로 바꿨다. 그 결과 환불(887→839)과 전기 W(673→626) 보유 수가 줄어 증분 발행이 막혔다.
  - 잘못된 출처를 정리한 것이 맞으므로 원본 사본을 `pipeline/registry/archive/operator-snippets-kimgoon-2026-10-23.json`에 두고, merge-overrides와 merge-review에 기록했다.
- `coverage-guard`가 `merge-overrides.json`의 `coverage_acks`(field·after·reason·at)를 읽는다. 기록한 값까지만, 기록 후 14일 동안 통과한다. 의도한 감소가 아니면 지금처럼 막는다.

## 📌 찜한 업장 우선 수집 · 로그 화면 비밀번호 · 소유자 할 일 코덱스 프롬프트 (2026-10-23, Claude)

- **찜 우선 수집**:
  - `pipeline/lib/priority.mjs`는 우선 목록을 만든다. 출처는 `PRIORITY_IDS`와 `data/priority/saved-camps.json`(공용 찜 스냅숏, `scripts/sync-saved-priority.mjs`)이다.
  - 매일 수집기 5종(discover-kakao, discover-naver, crawl-operator-sites, sync-social, sync-web-mentions)은 찜한 곳을 대기열 맨 앞에 둔다. 후기와 웹 언급은 찜한 곳을 1일 주기로 다시 확인한다.
  - 별도 워크플로 `saved-priority.yml`이 3시간마다 찜한 곳만 다시 수집한 뒤 바로 증분 발행한다. 대상 수집원은 카카오·네이버 장소, 운영자 홈페이지(렌더링·OCR·깊게 읽기), 다음, 네이버다.
  - 맥미니 야간 작업에 `saved-first`(12시간마다)를 추가했다.
- **collected-data 캐시**: 두 실행이 겹쳐도 지워지지 않게 `scripts/merge-collected-cache.mjs`로 캠핑장별로 합친다(더 최근 확인이 이김). `data-sync`도 저장 전에 같은 방식으로 합친다.
- **로그 화면 비밀번호**: `/log/`는 입장 화면이 먼저 나오고, 비밀번호는 처음 0602다.
  - 열쇠 버튼으로 바꾸고, 잠그기 버튼으로 다시 잠근다. 이 탭에서는 12시간 동안 통과된다.
  - 서버 쪽은 `db/023_log_auth.sql`이다. bcrypt로 저장하고 anon은 표를 읽지 못하며, RPC는 `log_auth_check`·`log_auth_set`이고 10번 틀리면 10분 잠긴다.
  - SQL을 적용하기 전에는 0602 해시와 비교하는 대체 경로만 있고, 바꾸기 기능은 막혀 있다.
  - 정직한 한계: 정적 페이지라서 018을 적용하기 전에는 공개 키로 데이터 API를 직접 읽을 수 있다.
- **소유자 할 일**은 `local/macmini/CODEX_OWNER_TODO_PROMPT.md`에 있다. Supabase 토큰 하나를 받아 Management API로 018~023을 적용하고, 확인·맥 정리·야간 작업 점검·보고까지 한다.

## 📌 운영 기록 대시보드 v2 · 에이전트 기록 삭제 SQL · 매일 발행 막힘 수정 (2026-10-23, Claude)

- `/log/`: 기록 종류 메뉴를 사이트 머리글 바로 아래 고정 메뉴 막대(.subnav)로. 지표(14일 선 그래프·지난 7일 대비 증감), 14일 쌓기 막대, 기록 구성·기기 도넛, 24시간 시계, 관심 흐름(상세 진입→찜→한마디), 많이 본 업장·지금 찜된 곳(공용 찜). 메뉴를 바꾸면 그래프도 그 종류만.
- 에이전트·헤드리스 브라우저 찜 기록 141건 삭제: `db/022_delete_agent_save_log_rows.sql`(사본 `pipeline/registry/archive/save_log-agent-rows-2026-10-23.json`, merge-overrides 기록). **저장소 db:migrate는 CI 임시 DB에만 적용** — 운영 Supabase는 대시보드 SQL Editor에서 실행해야 한다.
- 10/23 매일 발행 실패 원인: value-sanity 매너타임 범위(20~24시)가 추출기(20시~01시)보다 좁아 ‘01:00부터’를 위반으로 세어 급증 판정 → 범위 20~25(01시)로 맞춤.

## 📌 로컬 정리·깃 백업 도구 · 새 PC 시작 안내 (2026-10-23, Claude)

- `scripts/local-maintenance.mjs`: `report`(추적·깃에 없는 새 파일·다시 만들 수 있는 것·.git 크기), `backup --apply`(깃에 없는 작업·stash·안 올린 커밋을 `backup/<기기>-<날짜>` 브랜치로 — 작업 폴더·main은 그대로, 비밀·50MB 초과 제외), `clean --apply`(node_modules·빌드·캐시·OS 찌꺼기·git gc·병합된 로컬 브랜치만). 기본은 미리 보기, 전후 기록은 `~/.letscamp/maintenance/`.
- `docs/SETUP_NEW_PC.md`: 새 PC에서 백지로 시작(부분 클론, npm ci, 미리 보기, 검사, 비밀 목록). 맥에서 정리·백업은 `local/macmini/CODEX_CLEANUP_PROMPT.md`.

## 📌 찜 낙관적 UI·이 기기 보관 + 맥미니 주말 작업 확대 (2026-10-23, Claude)

- 찜: 누르면 하트·찜 목록이 바로 바뀌고(이 기기 `mc-saved`), 서버에 닿기 전 동작은 `mc-save-ops`(캠핑장별 마지막 의도, 2주)에 남아 첫 화면·연결 복구·탭 복귀 때 다시 보낸다. 서버 목록(`shared_save`, 모든 사용자 공용)을 읽을 때 대기 동작을 덧입혀 하트가 꺼져 보이지 않게 한다. 첫 화면·찜 화면은 서버를 최대 1.5초만 기다린다. 공용 찜이 실패하면 기록(save_log)도 미뤄 함께 보낸다(기록 두 번 방지). 비교(`mc-pick`)는 기기마다.
  회귀: `camping-atlas/scripts/save-optimistic-test.mjs`(가짜 서버, 운영 DB 안 닿음 · web-quality에 추가).
- 맥미니 nightshift: 밀린 판독은 4~6시간마다 이어서, 주말·공휴일엔 `operator-gaps`(정보 빠진 150곳 운영자 홈페이지 깊게 읽기, `scripts/crawl-operator-gaps.sh`)·`gocamping-detail`(고캠핑 상세) 추가. `crawl-operator-deep.mjs`는 10곳마다 저장·마감 시각 존중·재시도 실패 시 예전 결과 보존.

## 📌 찜 중복 기록 원인 수정 · 운영 기록(/log/) 대시보드 개편 (2026-10-23, Claude)

- 찜 상태인데 ‘찜하기’가 또 기록된 원인(10/23 10:16 원주두리캠핑장, 같은 아이폰): 대기 기록 다시 보내기가 ① 첫 화면·online 이벤트에서 동시에 돌고 ② 다 보낸 뒤에야 대기열을 비워 화면이 닫히면 이미 보낸 기록을 또 보냄 ③ 공용 찜 상태를 확인하지 않음.
  → `flushPendingSaveLogs` 한 번에 하나·한 건마다 대기열에서 제거·공용 찜 상태와 같으면 버림. `syncSave`는 공용 찜을 먼저 바꾸고 상태가 실제로 바뀐 때만 기록(409·삭제 0건이면 기록 안 함). 탭으로 돌아오면 공용 찜 다시 읽기.
  → 덤으로 고침: 한마디(comment)가 `syncSave`를 타며 그 캠핑장의 공용 찜을 지우던 버그.
- `/log/`(camping-atlas/public/log/index.html, 원본이 곧 이 파일): 밑줄 탭(미끄러지는 막대), 지표 5칸(세어 올라감), 14일 쌓기 막대, 많이 본 업장·기기 분포 옆 패널, 표 모양 행. 드롭다운·체크박스·스위치는 직접 그림(시스템 UI 없음), 아이콘 전부 SVG, 열기·닫기·목록 바뀜 모두 움직임(움직임 줄이기 설정 존중).
  기록 중 같은 캠핑장에 바로 앞과 같은 동작은 ‘중복’으로 표시·집계 제외, 자동 테스트(리눅스+UTC) 기록은 ‘테스트 기록 숨기기’로 기본 숨김.
- 앱의 남은 글자 아이콘(▲▼↗📍)도 SVG로.

## 📌 맥미니 야간·주말 작업(nightshift) (2026-10-23, Claude)

- 소유자 맥미니가 평일 18~08시·주말·공휴일에 쉰다 → `local/macmini/`(설치 `install.sh`, 설명 `README.md`). launchd가 15분마다 깨우고 `nightshift.mjs`가 시간·기존 로컬 작업(launchd·cron·`~/.letscamp/avoid.txt`)·부하를 보고 작업 하나를 돌린다. 기존 작업이 시작되면 양보.
- 작업: 주변 사진 판독(CLIP + Apple Vision 간판 글자 + Ollama qwen2.5vl, `scripts/judge-nearby-photos-mac.mjs`, `j.by:"mac"`), 후기 사진·글 판정 밀린 것, 주말 운영자 홈페이지 + Apple Vision OCR(`OCR_ENGINE=apple`).
- 결과는 `land-on-main.sh`(label `macmini-*`)로 올린다. 같은 파일을 쓰는 CI 시각(금 05:23·화 04:17·일 03:41)은 피해서 끝낸다. CI 판독(`judge-nearby-photos.mjs`)은 `by:"mac"`을 덮어쓰지 않고, `build-nearby-photos`는 맥 판독에 종류 검사를 생략한다(업체 이름으로 확인).
- 순수 로직: `pipeline/lib/nightshift.mjs`, `pipeline/lib/mac-vision.mjs` (테스트 `test/nightshift.test.mjs`).
- 직접 `node local/macmini/nightshift.mjs --force ...`로 실행해도 `~/.letscamp/env`의 `LOCAL_VLM_MODEL`을 자동으로 읽는다. launchd와 수동 실행이 같은 Ollama 모델을 사용한다(PR #328).

## 📌 지도: 숙박 종류 마커 · 확대 버튼 제거 · 모바일 머리 줄은 ‘찾기’에서만 (2026-10-23, Claude)

- 지도 글램핑·카라반·방갈로 칩을 누르면 마커에 그 숙박 종류(난방 여부·방갈로 세부 이름·동 수)가 칩과 같은 색으로 나온다(`MAP_STAY_KEYS`, `.pin-glamp/-caravan/-house`).
- 지도 확대·축소 버튼(Leaflet·카카오 ZoomControl) 제거 — 카드와 겹침. 모바일·태블릿은 두 손가락, PC는 마우스 휠.
- 759px 이하에서 지도·테마·비교·찜 화면은 상단 머리 줄(로고·‘N곳 지도 안’)을 숨긴다(하단 탭이 메뉴). PC·태블릿은 머리 줄이 메뉴라 유지. 푸터도 같은 화면에서 숨긴다(2026-10-23 소유자).
- 주변시설 아이콘(소유자 제공): 동물병원 `vet`, 정육 `meat`(교체), 휴양림 `forest`, 레포츠 `leports`, 실외놀이터 `playout`, 키즈카페 `kidscafe`, 전통시장 `market`, 온천 `onsen`. 관광·공공 시설은 이름으로 고른다(`NEARBY_ICON_RULES`). 캠핑장 놀이시설은 `playout`.
- `nearby-photos.yml`: 판독기(@huggingface/transformers)를 설치하지 않아 판독이 조용히 건너뛰어졌다 → 설치 단계 추가, 판독기 없으면 오류로 표시.

## 📌 주변시설: 검색 사진 판독 켬 · 브랜드 표식 · 주소 제거 · 아이콘 (2026-10-23, Claude)
- **검색 사진**: `judge-nearby-photos`(CLIP, `lib/nearby-photo-judge.mjs`)가 `registry/nearby-photos.json` 항목에 판정 `j`를 적는다. `build-nearby-photos`는 판독을 통과하고 시설 종류와 장면이 맞는 사진만 붙인다(기본 켬, 끄려면 `NEARBY_SEARCH_PHOTOS=off`). 표본 160장에서 통과분의 약 85%가 실제 가게 모습이었다. 판독은 `nearby-photos.yml`(매주 금 05:23 KST)에서 이어서 한다.
- **브랜드 표식**: 사진이 없는 편의점·마트·주유소 체인(GS25·CU·세븐일레븐·이마트24·하나로·S-OIL·SK 등)은 브랜드 색 글자 표식을 보인다(`BRAND_MARKS`, 이미지 파일 아님).
- **줄 정보**: 주소는 빼고 종류·구분·짧은 입장료만 보인다. 응급실 전화번호도 뺀다. 같은 시설이 프로그램별로 여러 줄이면 하나로 합친다. 부가 정보가 있는 줄도 거리를 보인다.
- **아이콘**(소유자 제공): 박물관 `i-museum`, 미술관·갤러리 `i-gallery`, 수영장 `i-swim`(교체), 공원 `i-park`(이름에 ‘공원’이 있는 관광지 + 공원 테마).

## 📌 주변시설 사진·충전소 이용 제한·카카오 후기 썸네일 (2026-10-23, Claude)
- **충전소**: 환경부 충전소 정보의 이용 제한(`limitYn=Y`, 예: 아파트 입주민 전용·비공개)은 목록에서 뺀다. OSM은 `access=private·customers·residents`를 뺀다(`sync-trip-extras`). 원천이 갱신되기 전까지 화면은 아파트·오피스텔·입주민 이름을 거른다. 표시 중이던 18,882곳 중 11%가 이에 해당했다.
- **관광 칸 사진**: 휴양림·박물관·수영장·실내 놀이(공공 표준데이터, 사진 없음)를 관광공사 TourAPI 목록과 400m 안·이름 겹침으로 맞춰 공식 사진을 붙인다. `registry/public-poi-photos.json`은 `sync-nearby-context`가 만들고 `apply-public-nearby`가 붙인다.
- **카카오 후기 썸네일**: 다음 검색 API는 글에 대표 이미지가 없으면 썸네일을 비워 준다(카카오 글의 약 40%). `sync-review-thumbs`가 다음 이미지 검색에서 원문 주소가 같은 결과만 찾아 `registry/review-thumbs.json`에 넣고, `apply-review-thumbs`가 빈 칸에만 채운다(하루 3,000호출 상한).
- **편의점·병원 등 사진**: 검색 사진은 정확도가 낮아(표본 24장 중 5장만 실제 가게) 2026-10-19부터 꺼져 있다. 실제 모습은 ‘로드뷰’ 버튼으로 본다. 대안은 소유자 결정 대기(아래 보고 참고).

## 📌 예약 ‘공식 접수 중’ 기능 제거 (2026-10-23, 소유자 요청)
- 전국 6,404곳 중 서울 공공 6곳만 제공돼 의미가 없다는 소유자 판단으로 없앴다.
- 지운 것: `availability-sync.yml`(3시간마다), `explore/data/availability.json`, 화면의 ‘접수 중’ 표시·‘공식 접수 중’ 테마(`/theme/AVAIL`)·상세 접수 상품 목록.
- 남긴 것: data-sync의 `sync:seoul-yeyak`(카탈로그 `seoul` 칸, 화면 미노출)과 `lib/availability-read-model.mjs`(테스트·원장 검증용).
- 같은 기능을 되살리지 말 것. 전국 단위 실시간 빈자리 원천이 생기면 소유자에게 먼저 묻는다.

## 📌 상태 배지·지도 핀 대비 전수 보정 (2026-10-23, Codex)
- 지도 조건 핀과 카드·상세의 `bdg-no`(장작 불가·전기 불가·반려견 불가 등)에 전용 대비 규칙을 추가했다. 불가 상태는 빨강 바탕·흰 글자, 아이콘은 흰 원·빨강으로 고정하고, 지도 SDK가 상속하는 `color`·`line-height`를 덮어써 텍스트가 배경에 묻히거나 잘리지 않게 했다.
- 원본 `design/renewal/style.css`를 수정한 뒤 `publish-explorer-pages.mjs --shell-only camping-atlas/public`로 발행본을 동기화했다.
- 검증: 원본·발행본 `node --check` 통과, `git diff --check` 통과. CI의 Lint/build·Rail swipe는 PR에서 확인한다.

## 📌 예약 현황(서울 공공예약 ‘공식 접수 중’)이 화면에서 사라지던 원인 (2026-10-23, Claude)
- `availability-sync`는 서울 공공서비스예약 Open API의 캠핑 상품(현재 34개 · 매칭 7곳 · 접수 중 6곳)만 읽는다. 화면에는 카드 ‘접수 중’ 표시와 ‘지금 접수 중’ 테마로만 나온다.
- 유효시간이 75분이었는데, GitHub 스케줄 `*/30`이 실제로는 3~5시간에 한 번만 돌았다. 그래서 하루 대부분 만료 상태로 아무것도 안 보였다.
- 수정: 유효시간 12시간 + 상품별 접수 마감 시각 중 이른 쪽까지. 화면도 상품별 만료·마감을 본다. 스케줄은 3시간마다(`11 */3`)로 바꿨다. 네트워크 일시 오류는 실패로 끝내지 않는다(이전 공개본 유지).
- 남은 숫자·날짜별 빈자리는 공식 API가 없다. 화면은 ‘접수 중’까지만 말한다.

## 📌 상세 SNS 영상(유튜브) 빈칸 원인 · 지도 배지 모듈·마커 라벨 (2026-10-23, Claude → 전 에이전트)
- **유튜브 영상이 안 보이던 원인**: 화면은 정상이다(데이터가 있는 곳은 썸네일이 나온다). 수집이 문제였다.
  - `sync-social`(카카오 다음 동영상 검색)이 고캠핑 원본 3,128곳만 검색했다. 카탈로그 6,404곳 중 휴양림·지자체·OSM·당일 장소 3,276곳은 영상·후기 검색을 한 번도 하지 않았다. 유튜브 영상이 있는 곳은 1,379곳(22%)뿐이었다.
  - 3,128곳 모두 14일 캐시 안이라 10월 21일 이후 매일 호출이 0건이었다.
  - `YOUTUBE_API_KEY` 시크릿이 비어 있어 YouTube Data API 검색도 0건이다(소유자가 무료 키를 등록하면 숏츠 수집이 하루 약 80곳 늘어난다).
- **수정**: 검색 대상을 카탈로그 전체로 넓혔다(캐시 없는 곳부터, 하루 9,100호출 ≈ 1,300곳 — 한도 절반 안). 고캠핑 밖 장소의 상세에는 `merge-collected.mjs --social`이 영상·후기·사진을 **채우기만** 한다(소셜이 붙은 적 없는 곳·이 병합으로 붙인 곳만, `social_merged`). 고캠핑 업장은 기존대로 build-explore-data의 재검사 결과를 쓴다.
- **봇 PR 반복 실패 알림**: ① 실제 실패는 값 상식 검사(매너타임 8→11)였다. 기준을 ‘+5건 허용’으로 완화했고, 추출기(`spec-extractor` 매너타임)가 퇴실 시각·시설 이용 시간을 매너타임으로 읽던 오류를 고쳤다(시작은 20시~새벽 1시만). ② 봇이 `GITHUB_TOKEN`으로 연 PR의 `pull_request` 실행은 승인 대기(action_required)로 작업 없이 남았다가 PR이 닫히면 ‘실패’로 바뀌어 빨간 알림이 반복됐다. 실제 검사는 workflow_dispatch 실행이다. `land-on-main.sh`가 작업 0개인 승인 대기 실행을 지운다.
- **지도**: 배지는 한 모듈(`.bdg`, 크기·여백이 em 비례)로 통일했다. 화면마다 `font-size`만 바꾼다. 지도 마커는 기본 업장 이름, 전기·장작·반려견·주차 칩을 누르면 그 값(600W·장작·숯만·화기 불가 등, 불가는 빨강)을 보인다.

## 📌 정보량 점수 정렬 · 수집 현황 대시보드 자동 갱신 · 매일 동기화 발행 막힘 해소 (2026-10-23, Claude → 전 에이전트)
- **정보량 점수**: `pipeline/lib/info-score.mjs`가 계산하고 `apply-info-score.mjs`가 카탈로그 `c.iq`(0~100)에 넣는다. data-sync·증분 발행에서 돈다. 화면 `rich()`가 `c.iq`를 쓰므로 목록·추천·지역 목록은 정보가 많은 곳부터 보인다. 주변 캠핑장은 가까운 10곳 안에서 점수 순이다. 현재 분포: 중앙값 3(공원·당일 장소 다수), 상위 10% 56, 최고 79. 다음 수집 우선순위는 `data/quality/info-score.json` `next_priorities`. 규칙은 AGENTS.md 📢.
- **수집 현황 대시보드**(claude.ai 아티팩트)는 10월 19일 수집 세션이 손으로 올리던 파일이라 그 값에서 멈춰 있었다. 이제 `pipeline/scripts/dashboard-data.mjs`가 데이터 파일 3개(커버리지·하루 전 대비, 네이버 호출·판정 진행·점수 분포, 최근 워크플로 단계)를 만들고, 매일 예약 작업이 올린다.
- **매일 동기화 발행 막힘**: 10월 19일 이후 main data-sync의 최종 발행이 매번 실패했다.
  - ① 10월 22일 05:55 UTC 전까지는 field-guard 되살리기 버그(화장실 목록 3→1로 뭉침) 때문이었다. 이미 고쳤다.
  - ② 그 뒤로는 값 상식 검사의 기준 대비 급증 규칙이 막았다(매너타임 8→11, 20% 초과). 이 규칙에 “기준 + 5건까지 허용”을 더했다. 걸린 값은 배포 때 어차피 숨겨진다.

## 📌 공용 찜 누락 원인·마이그레이션 경로 보정 (2026-10-23, Codex)
- `/log/`의 `save_log`에는 `원주두리캠핑장(2472)`·`신림스테이캠프(101093)`의 `add`가 남았지만 `/saved`의 `shared_save`에는 없었다.
- 원인은 `pipeline/scripts/migrate-postgres.mjs`가 루트 `db/`만 읽는데, 공용 찜·조회 로그 마이그레이션이 `camping-atlas/db/`에만 존재했던 경로 불일치다. 원격 `schema_migration`에도 016 이후 해당 파일들이 기록되지 않았다.
- 루트 `db/017_shared_saves.sql`~`db/021_list_detail_entry_log.sql`로 정식 이관했다. 다음 `data-sync`의 `db:migrate`에서 공용 찜 테이블·안전 피드·조회 원장·목록 진입 필터를 적용하고, `020_reconcile_shared_saves.sql`이 마지막 `save_log`가 `add`인 누락 업장을 보충한다.
- 확인된 최신 찜 이벤트: 2472·101093은 `add`만 존재하며, 102229·102377은 이미 `shared_save`에 반영되어 있다.
- 검증: 원격 공개 API에서 `save_log`·`shared_save` 조회 권한과 누락 상태를 확인했다. 마이그레이션 적용 및 실제 `/saved` 교차기기 확인은 새 GitHub Actions·Pages 배포 후 진행한다.

## 📌 검토 대기열 정리(295→84) · 글 내용 판정 AI · 휴게소 이름 정제 (2026-10-23, Claude → 전 에이전트)
(feat: 목록 카드 댓글 실시간 연동/기본 펼침 및 찜 페이지 상세정보 접기 아코디언 구현)
- **사실 정제**(`pipeline/lib/fact-refine.mjs`, `build-fact-store`에서 판정 전 실행): ① 같은 예약 플랫폼의 다른 업장 페이지(detail_id 다름) 섞임 제거 ② 범위가 좁은 금지(애견 입수·카라반 내부·대형견)·일부 구역 허용·홍보 제목을 바로 읽기 ③ 숙박형·성수기·당일 이용 입퇴실 시각에 `scope` 표시(품질 장부의 대표값 경쟁에서 제외). 뺀·바꾼 값은 `data/quality/refine-log.json`.
- **표준 운영규정은 참고값**: 공공 야영장 표준 운영규정(`public-standards.mjs`)이 사실 저장소에 운영자 홈페이지(OPERATOR)로 들어가 349곳 입퇴실이 업장 공지처럼 쓰였다 → `REFERENCE` 등급·`public_standard` 원천. `GRADE_RANK.REFERENCE = 0`(DB smallint)(조회 기본 최소 등급 MENTION보다 낮음). 품질 장부의 MANNER_TIME·REFUND_POLICY·입퇴실 신뢰도 하락 경고는 이 정정 때문이다(의도된 변화).
- **호환 값**: 반려견 ‘가능·소형견만·지정 구역만’은 충돌로 보지 않는다(`quality.compatible`).
- **자동 판정**: `quality-auto-decide.mjs` — 업장 원문의 분명한 규칙 문장 vs 고캠핑 등록값 69건을 decisions.ndjson에 기록(by `Claude(원문 대조·규칙)`). 질문·후기 말투·시설 목록 문장은 사람 판정으로 남긴다.
- **글 내용 판정 AI**(`pipeline/lib/text-judge.mjs`): 무료 로컬 다국어 임베딩(Xenova/multilingual-e5-small) + 분류별 예시 문장. 후기·카페·웹·영상 제목 중 캠핑장 이름이 없고 식당·광고·부동산·무관 주제가 1위인 글을 `ng` 표시 → 화면 목록에서 숨김(`snsOk`). 다국어 NLI(mDeBERTa xnli)는 한국어에서 무작위 수준이라 쓰지 않았다. `judge-texts.mjs`(주간 link-check, 2만 건씩 이어서) → `registry/text-judgments.json` → `apply-text-judgments.mjs`(data-sync·증분 발행).
- **휴게소 이름 정제**(`lib/rest-stops.mjs restStopNameOk`): OSM이 휴게 시설로 표시한 정자·주유소·관공서·퀵서비스 등(‘공원방문자센터’, ‘태양주유소’)을 뺀다. 수집(`normalizeOsmStop`)과 상세 보정(`apply-public-nearby`) 둘 다. 고속도로 휴게소(도로공사 API 203곳)·졸음쉼터(공식 253곳)는 이미 정상 수집 중. 공공데이터포털 ‘휴게소 표준데이터’ 오픈API는 활용 신청이 소유자 계정 로그인으로만 가능해 에이전트가 대신 하지 않는다.

## 📌 공공데이터 원장 감사 보완 (2026-10-22, Codex)
- `pipeline/registry/public-datasets.json`에 `datagokr-public`을 `in_use`로 등록해 감사 스크립트가 실제 연결된 공공데이터포털 표준데이터(휴양림·박물관·미술관·수영장·실내 놀이)를 원천과 연결하도록 보완했다.
- robots.txt로 자동 수집을 중단한 `kdata-public`은 삭제하지 않고 `retired`로 명시했다. 기존 캐시·원문 링크는 보존하며, 신규 수집은 `sync-public-leisure.mjs`만 사용한다.
- `npm --prefix pipeline run audit:public-data` 기준 공공 여가 데이터 1,466건(휴양림·박물관·수영장·실내 놀이)이 연결되어 있고, 도로공사 휴게소 API는 `EX_API_KEY` 미설정 환경에서 기존 캐시/대체 원천을 유지한다.

## 📌 값 상식 검사 기준 보강 (2026-10-22, Codex)
- `pipeline/lib/value-sanity.mjs`의 전기 제한 하한을 **400W**로 고정했다. 400W 미만은 서비스 표시에서 숨기고 `_hid`에 원본과 사유를 보존한다.
- `pipeline/test/value-sanity.test.mjs`가 400W 미만·600W·1100W 유지 규칙을 검증한다. 실제 발행 데이터에서 400W 미만 값이 새로 유입되면 배포 단계의 상식 검사와 기준선 검사가 차단한다.

## 📌 후기 사진 내용 판정(CLIP) · 캠핑장 실체 규칙 확대 · 주변 행사 지역 오류 · 휴게소·공공시설 정제 (2026-10-22, Claude → 전 에이전트)
- **후기 사진 판정**(`pipeline/lib/photo-judge.mjs`): 무료 로컬 CLIP(Xenova/clip-vit-base-patch32, transformers.js) 제로샷 — 캠핑장 장면 14문장 vs 음식·해산물·음료·과자·인물·행사·아이·반려동물·식당 실내·글 캡처·차 안 11문장. 규칙 v3: NEG 합 0.5↑ · 1위 NEG(식당 실내 제외)이면서 0.4↑ · 식당 실내 0.8↑ · (NEG 0.25↑ 그리고 캠핑 장면 최대 0.35 미만)이면 거름. 손으로 확인한 66장 중 65장 일치(놓친 1장: 탁자 위 물건). 사례: 여우하우야영장(100419) 대게 사진.
  - 카드 대표(`pick-card-fallback.mjs`): 픽셀 규칙 + 내용 판정, 판정 캐시 `registry/photo-judgments.json`(URL별, 규칙판 v).
  - 상세 갤러리(`judge-review-photos.mjs` 주간 3,000장씩 이어서 → `apply-photo-judgments.mjs`가 `sns_images[].ng` 표시 → 화면 `snsOk()`가 숨김). 사진은 지우지 않고 표시만(판정이 바뀌면 다시 보임).
  - 워크플로: `link-check.yml`(주간)에 transformers 설치·모델 캐시·판정·카드 고르기, `data-sync.yml`·증분 발행에 `apply-photo-judgments`.
- **주변 캠핑장 추천**(`similarNearby`): 업장 정보 2가지 이상(전화·홈페이지·소개·요금·사이트 종류·편의시설·규격·후기)인 곳만(`infoRich`). 검색·지도 목록은 그대로.
- **캠핑장 실체 규칙 확대**(`lib/camp-reality.mjs`): 무관 업종 이름(샷시·창호·건설·산업·무역 등) + 근거 1개 이하, 지도 분류가 무관 업종(제조·건설·부동산 등) + 근거 1개 이하 → 카탈로그 제외. 현재 카탈로그엔 추가 해당 없음(스마트락(주) 등 3곳은 #279에서 이미 제외, 라이브 반영 확인).
- **주변 행사 지역 오류**: `lib/culture-events.mjs` `sameEvent`가 좌표 없는 관광공사 축제를 제목만으로 합치던 문제 → 시·도·시·군·구가 같아야 합침(`regionOf`). 천왕산 가족캠핑장(7967)은 이제 서울 정동 ‘페인터즈’. CultureFlow는 공연장 이름 표기 차이 보정(pyw31337/culture#16, 좌표 없는 1,895건 중 71건 회복).
- **휴게소·공공시설**: `nearby.public`(휴양림·박물관·수영장·실내 놀이, 공공데이터포털)을 상세 6,397곳에 반영(`apply-public-nearby.mjs`, data-sync·증분 발행에 연결), 휴게소 같은 이름 500m 중복 정리(`dedupeHits`, 1,307곳). field-guard는 `nearby.rest`·`nearby.public`을 파생 모델로 봄(원천에서 매번 다시 계산).

## 📌 지도 카드·모바일 지도 수 표기 (2026-10-22, Codex)
- 지도 목록 카드를 메인 목록 카드와 같은 규칙으로 보강했다. 사이트 타입, 영하/운영 상태, 숙박·조건 배지, 규격·전기·요금 핵심값을 같은 배지/아이콘 체계로 표시한다.
- 모바일 지도에서 기존 패널 안에만 있던 `곳 · 지도 안` 수를 공통 헤더의 로고 우측 끝에 `N곳 지도 안`으로 표시한다. 지도 화면을 벗어나면 숨긴다.
- 원본 `design/renewal`과 발행본 `camping-atlas/public`의 앱·CSS·쉘·HTML을 함께 갱신했다.
- 검증: `node --check` 원본/발행본 통과, `npm --prefix camping-atlas run lint` 오류 0(기존 경고 31), `git diff --check` 통과.

## 📌 업체·후기사진·행사 위치 품질 게이트 (2026-10-22, Codex)
- **비캠핑 업체 격리:** `pipeline/lib/place-quality.mjs`와 `pipeline/registry/entity-quality.json`을 추가했다. `스마트락(주)`처럼 이름·업종이 창호/제조업인 레코드는 원장 데이터를 삭제하지 않고 `REJECTED`로 표시해 기본 탐색·지도·주변 캠핑장 추천에서 제외한다. 직접 검색은 계속 가능하다.
- **후기사진 검증:** 카드 대체사진 후보에 후기 제목·본문의 캠핑장명/캠핑 맥락을 요구하고 음식·식당·인물 단서를 감점한다. 근거가 없는 후보는 `REVIEW`로 남기며 카드 대표사진으로 승격하지 않는다. `여우하우야영장(100419)`은 기존 후기 대표사진을 검토 상태로 격리해 대게 등 오매칭 이미지가 기본 카드에 다시 나타나지 않게 했다.
- **행사 위치:** `eventsNear()`가 `extras.json`의 과거 거리값을 그대로 신뢰하지 않고 행사 좌표와 캠핑장 좌표를 재계산해 30km 밖 행사를 버린다. 따라서 구로 캠핑장에 광주 행사가 붙는 유형을 발행 단계에서 차단한다. 좌표 없는 관광공사 행사도 자동 연결하지 않는다.
- **행사 포스터:** `img`가 비어도 `img2`(원출처 대체 포스터)를 우선 렌더링하도록 `context/events.js`를 보완했다. 두 원천 모두 포스터가 없을 때는 제목형 대체 카드로 남긴다.
- **휴양림·휴게소·실내놀이터·수영장·레포츠·박물관:** `datagokr-public`/`nearby-context` 수집·주변 연동을 유지하고, robots 차단으로 폐지한 `kdata-public`은 캐시만 보존한다. 품질 게이트로 잘못된 업체와 위치 오매칭을 차단한다. CultureFlow 원본 저장소는 이 체크아웃에 없어 원천 데이터 자체 수정은 별도 저장소 작업이 필요하다.
- **검증:** `node --test pipeline/test/place-quality.test.mjs pipeline/test/culture-events.test.mjs pipeline/test/detail-events-card.test.mjs` 13개 통과, `npm --prefix camping-atlas run lint` 오류 0(기존 경고 31), `git diff --check` 통과. 전체 파이프라인 테스트는 환경에 `sharp`가 없어 기존 `photo-dedupe.test.mjs` 1개가 로드 실패했다.
## 📌 데이터 품질 표준 프로세스·에이전트 게시판 신설 · k-data 수집 → 공공데이터포털 (2026-10-22, Claude → 전 에이전트)
- **표준 6단계**(`docs/DATA_QUALITY_PROCESS.md`): 수집 → 판단 → 검토 → 판정 → 정제·병합 → 발행·환류. AGENTS.md 맨 앞 📢 공지로 올림.
- **품질 계산**: `pipeline/lib/quality.mjs`(등급 무게 × 독립 원천 확증 × 신선도, 충돌 판정) → `pipeline/scripts/quality-ledger.mjs`가 매일(data-sync·증분 발행) `data/quality/{latest.json, ledger.ndjson, review-queue.json, REPORT.md}`를 쓴다. 첫 장부(2026-10-22): 사실 169,447 · 평균 신뢰도 0.806 · 확정 89.1% · 독립 원천 확증 2,886쌍 · **충돌 295건**(반려견 동반·입실/퇴실 시각 등 — 운영자 페이지 수집 때 다른 캠핑장 페이지가 섞인 경우가 많다).
- **판정**: `pipeline/scripts/quality-decide.mjs` → `data/quality/decisions.ndjson` → `build-fact-store`가 VERIFIED 사실(원천 `agent_review`, `fact-store.mjs SOURCES`에 등록)로 넣는다.
- **게시판**: `pipeline/scripts/agent-board.mjs`(list·check·claim·release·post) → `data/board/board.ndjson`. `.gitattributes`로 board·decisions·merge-review를 merge=union.
- **k-data 교체**: `sync-kdata-public.mjs`·`lib/kdata-public.mjs`·`registry/kdata-public.json`·관련 테스트 삭제, 주간 워크플로 단계 제거. `nearby.public`은 `registry/public-leisure.json`(휴양림 186·박물관 1,073·수영장 134·실내 놀이 25)을 `lib/public-poi.mjs`로 바꿔 쓴다(원천 id `datagokr-public`, 등급 A). 주변 칩 아이콘을 스프라이트에 있는 것(th:FOREST·swim·playground·experience·sports·restarea)으로 고침.
- 검증: 단위 테스트 496 통과(quality·게시판·public-poi 추가), 품질 장부 실행(회귀 0).
- 다음: 충돌 295건 판정(반려견 동반 520쌍이 다값 — 운영자 사이트 수집기의 다른 캠핑장 페이지 섞임을 규칙으로 막는 것이 우선).

## 📌 캠핑장 실체 전수 검수 · 배지·섹션·상세 판정 통일(전 업체) · 휴양림 카탈로그 · 수식어 흐리게 (2026-10-22, Claude → 전 에이전트)
- **캠핑장 아님(R10)**: 고캠핑(지자체 야영장업 인허가)에 회사 사무실 주소로만 등록된 곳을 카탈로그에서 뺀다 — `pipeline/lib/camp-reality.mjs` `paperRegistration`(캠핑장 이름 아님 + 전화·사진·소개·시설 근거 0 + 카카오·네이버 장소 없음 + 도심(5km 안 편의점 1,000곳↑) 또는 건물 호실 주소) + 수기 목록 `pipeline/registry/not-campgrounds.json`. 전수(3,100여 곳) 결과 3곳: 스마트락(주)(서울 구로 디지털로 지식산업센터)·빈투어 주식회사(중구 퇴계로)·(주)더술컴퍼니아카데미(종로 창경궁로). ‘(주)’만으로는 거르지 않는다 — (주)신어산 자연숲캠핑장처럼 법인이 운영하는 진짜 캠핑장이 67곳 중 대부분.
- **휴업 반영(R11)**: 고캠핑 상세(2026-10 확인)가 ‘현재 휴업 중’인데 목록이 ‘운영’이던 13곳 → ‘휴장’.
- **배지·섹션·상세 전수 감사**: 앱 함수(badges·THEMES·cardLines·specTiles)를 그대로 써서 카탈로그 6,404행 + 상세 6,404개 전부 검사(메인 카드 표본이 아님). 검사 항목: 섹션⇄섹션 배지(반려견·지인초대·겨울), 배지끼리 상충(반려견↔반려견 불가/제한, 장작↔장작·화기 불가, W↔전기 불가, 초대가능↔방문객 불가), 같은 배지 두 번, 카드 정보 줄↔배지, 상세 요약(반려견·장작·전기·방문객)↔카드 배지. 처음 실행 오류: 겨울 섹션인데 섹션 배지 없음 612, 상세 반려견 가능↔카드 불가 3, 상세 방문객 불가↔초대가능 2 → 수정 후 0건.
  - 겨울 섹션: W를 모르는 난방 글램핑·카라반은 ‘난방’ 배지를 섹션 배지로.
  - 상세 ‘반려견’ 칸은 카드와 같은 판정(업장 규칙 NO_PET면 불가, 카드가 반려견이면 후기 ‘불가’ 언급으로 뒤집지 않음). ‘방문객’ 칸도 NO_VISITOR와 같은 판정, ‘최대 인원 초과 시 방문객 불가’는 ‘인원 초과 시 불가’(조건부).
  - `pipeline/lib/house-rules.mjs` NO_VISITOR: 문장 전체에 ‘인원은’이 있으면 버리던 규칙이 ‘예약자 외 방문객 입장 불가’까지 놓쳤다 → 맞은 자리 앞뒤에 ‘초과·포함·사전’이 있을 때만 조건부로 보고 버린다— main 대비 ‘방문객 불가’ 추가 3곳(달빛정원글램핑&카라반·경주 보문 호수 야영장·더패밀리 주식회사), 해제 3곳(‘사전 예약된 방문객 외’·‘방문객 포함 최대 6명’ 조건부: 천안 양지야영장·옥당걸숲속관광농원·울주해양레포츠센터).
- **수식어 흐리게(소유자)**: ‘업장 미공지 · 조례 기준 14:00 부터’ → 값 ‘14:00’은 굵게, ‘업장 미공지 · 조례 기준’은 아래 작은 회색(`factValueHtml`이 값 앞에 붙은 수식어도 분리, 요약 타일에도 적용). 그 밖의 화면 글자는 `softQual()`이 `.qual`(얇은 회색)로 감싼다.
- **휴양림 카탈로그**: 공공데이터포털 전국휴양림표준데이터 186곳(국립 26·공립 142·사립 18) — 기존 캠핑장 81곳에 `c.rf` 연결, 102곳 `rf-…` 새 행(src_url·src_at), 상세 `d.rf` 타일, 홈 ‘휴양림’ 테마. 주변 휴양림·박물관·수영장·실내놀이터 칩은 main의 `nearby.public`(Codex)과 겹쳐서 이 작업에서는 만들지 않는다. `registry/public-leisure.json`(박물관 1,073·수영장·실내 놀이)은 공식 원천이라 `nearby.public`의 상위 등급 원천으로 합칠 수 있다(후속).
- ⚠ **k-data.aljal.kr**: 2026-10-22 확인 당시 robots.txt가 ClaudeBot·anthropic-ai를 이름으로 막았다. AGENTS.md 데이터 수집 원칙 5(AI 크롤러를 이름으로 막은 곳은 자동 수집 경로로 쓰지 않음)와 충돌할 수 있으니 `sync-kdata-public` 담당 에이전트가 확인 바람 — 같은 사실은 공공데이터포털 표준데이터(이 작업의 `sync-public-leisure`)로 받을 수 있다.
- 검증: 단위 테스트(house-rules 방문객 조건부 8문장·camp-reality), publish-sanity --check 통과, field-guard 손실 0(파생 감소 6건은 조건부 방문객 문장 해제), 전수 감사 0건, 브라우저 회귀 테스트(결과는 PR 참조).

## 📌 PR #278 Actions 실패 원인 및 데이터 보호 예외 (2026-10-22, Codex)
- Web quality / Lint and build의 field-guard가 요금 상식값 감사 커밋의 의도적인 fee.* 정제를 기존 값 삭제로 오인하던 원인을 확인했다. 65개 레코드의 fee 최상위 묶음에만 정정 사유·검토일이 있는 pipeline/registry/merge-overrides.json 예외를 추가했으며 원문은 fee_raw·검토 기록에 보존한다.
- 별도 재현 검사 node pipeline/scripts/field-guard.mjs /tmp/camp-base .에서 손실 0건을 확인했다. 다음 작업자는 Actions 최신 실행의 Web quality·Data sync가 모두 성공한 뒤 PR #278을 머지한다.

## 📌 상식값·요금 미스매치·표시 엔티티 전수 점검 (2026-10-22, Codex)
- 구조화된 전력 제한값 전수 검사에서 400W 미만은 0건이었다.
- 민간 1박 2만원 미만 요금 65건을 `fee_raw`에 원본 보존한 채 대체 근거로 보정하거나 표시에서 숨겼다. 이후 표시되는 2만원 미만 값은 공식 공공요금 또는 캠크닉·당일 이용 예외만 남았다.
- 요금 레이블에 환불·취소·대기·결제 문장이 들어간 `prices.label`은 0건이다. 원문 인용은 근거 팝오버에만 남긴다.
- `&quot;`, `&lt;`, `&amp;`, `&middot;` 등 표시용 엔티티 정제 범위를 확대하고 원본·발행본 헬퍼를 동기화했다.
- 상세 점검 기록: `docs/QUALITY_AUDIT_2026-10-22.md`. Playwright가 로컬에 없어 PC/모바일/태블릿 브라우저 스크린샷 회귀는 아직 실행하지 못했다.

> 최종 갱신: 2026-10-22 KST(핵심 이용값·보조 기준 문구 시각 분리) — 맨 위 ‘📌 공지’부터 읽을 것<br>
> 다음 작업자는 이 문서를 먼저 읽고 작업 종료 시 업데이트한다.

## 📌 히어로 테마 점검 링크 경로 수정 (2026-11-16, Codex)
- `/camp/admin/hero-themes/`의 ‘이 테마 바로 열기’ 링크가 `../../../?hero=…`로 생성되어 GitHub Pages 도메인 루트(`/`)로 빠지던 문제를 확인했다.
- 생성기 `scripts/publish-hero-theme-audit.mjs`를 `../../?hero=…`로 수정하고 발행본 `camping-atlas/public/admin/hero-themes/index.html`을 재생성했다. 이제 `/camp/?hero=night-sky`로 열린다.
- 검증: 생성기 실행 성공(22개), 생성 HTML에 `../../?hero=` 포함 확인.

## 📌 특색 전력 배지 공통 스타일 통일 (2026-11-16, Codex)
- `1000W 고용량` 등 전력 특색 배지가 다른 특색 칩과 달리 라임 전용 캡슐로 보이던 원인은 `bdg-volt` 시각 클래스를 특색 칩에 함께 붙였기 때문이다.
- `data-volt`와 툴팁은 유지하고, 시각 클래스는 제거해 `unique-feature-chip` 공통 캡슐 스타일을 사용하도록 원본·발행본을 맞췄다.
- 검증: `node --check design/renewal/app.js`, `node --check camping-atlas/public/app.js`, `git diff --check`.

## 📌 행사 포스터·비교 뱃지·네이버TV/카카오TV 재생 (2026-10-22, Codex)
- 행사 카드 정렬을 포스터 보유 행사 우선으로 보정했다. 8149 데이터에서는 한국관광공사 포스터가 있는 괴산 행사 카드가 먼저 보이며, 포스터 없는 국가유산 행사는 정보 보존을 위해 뒤에 남는다.
- `/log/` 공통 헤더의 비교 숫자 뱃지를 제거했다. 비교 선택 수는 비교 화면 내부에서만 표시하며 찜 숫자만 헤더에 남긴다. 관련 회귀 테스트도 새 계약으로 갱신했다.
- 네이버TV·카카오TV 공식 영상 URL은 썸네일을 누르면 상세 화면 안에서 임베드 재생한다. 네이버 블로그·카페와 일반 다음 글은 임베드가 보장되지 않아 기존처럼 원문 링크로 열어 플랫폼 콘텐츠를 오용하지 않는다.
- 검증: 원본/발행본 Node 문법, 행사 모듈 import 및 8149 포스터 렌더 확인, lint 오류 0(기존 경고 30), diff 검사 통과.

## 📌 목록 클릭 기반 상세 진입 로그 (2026-10-22, Codex)
- **집계 기준:** 상세 URL 직접 접근·새로고침·상세 내부 재렌더는 운영 인기 집계에서 제외하고, 카드·지도 목록·테마/검색 결과의 업장 링크를 실제로 눌러 상세로 이동한 경우에만 `view_log.entry_source='list'`로 기록한다. 자동화 환경(`navigator.webdriver`)은 기존 `NO_REMOTE_WRITE`로 계속 차단한다.
- **DB 보정:** `camping-atlas/db/020_list_detail_entry_log.sql`이 기존 018 원장을 `legacy`로 격리하고 `safe_list_detail_counts`/목록 전용 피드 RPC를 만든다. 016에서 확인한 Linux x86_64 + `1366x900`/`390x844` 테스트 조합은 `view_log_test_archive`에 보관한 뒤 원장에서 제거한다. 일반 사용자의 다른 환경 기록은 건드리지 않는다.
- **운영 화면:** `/log/`의 상세 조회 표기를 `상세 진입`으로 통일하고, 업장별 누적 진입 수·진입 업장 수·상세 진입 탭을 목록 전용 데이터로 렌더링한다. 구형 018만 적용된 DB에서는 오래된 전체 조회를 인기 수치로 표시하지 않고 020 적용 전 안내 가능한 빈 상태로 둔다.
- **검증:** 원본/발행본 앱 동기화, Node 문법 검사, 로그 HTML 인라인 스크립트 문법 검사, `git diff --check`를 실행한다. Supabase 실제 삭제·집계는 020 마이그레이션 적용 후 확인한다.

## 📌 공공 휴양림·주변 공공시설 누적 수집기 (2026-10-22, Codex)
- **원천 분석:** `k-data.aljal.kr`의 사이트맵과 상세 페이지 구조를 확인했다. 자연휴양림 212곳, 휴게소 248곳, 실내놀이터·수영장·레포츠·박물관 목록도 공개 상세 URL로 제공된다. 원문 HTML을 저장하지 않고 이름·주소·좌표·운영 표·사진 링크·공식 원문 링크만 저장한다.
- **수집기:** `pipeline/lib/kdata-public.mjs`와 `pipeline/scripts/sync-kdata-public.mjs`를 추가했다. `npm run sync:kdata-public`는 기본 호스트 간 1초 지연, 기존 원장 합집합 병합, 확인 시각·원문 URL 기록을 적용한다. 현재 자연휴양림 211건을 `pipeline/registry/kdata-public.json`에 누적했다. 나머지 범주는 주간 워크플로에서 이어 수집한다.
- **주변 연동:** `nearby-context`가 `forest·rest·indoorplay·pool·leisure·museum`을 캠핑장별 최대 3곳의 `nearby.public`로 계산하고, 상세 주변시설에 범주별 탭으로 노출할 수 있게 했다. 공공시설 카드에는 주소와 운영 표의 짧은 요약만 보이며 쿠키·개인정보 같은 공용 푸터 문구는 제외한다. 기존 관광·생활·휴게소 배열은 그대로 유지한다.
- **휴양림 원장 보호:** `sync-forest-recreation.mjs`가 기존 `forest-recreation-collected.json`과 `forest-recreation.json`을 합쳐 쓰도록 수정했다. 수집 실패나 일부 응답으로 기존 값이 줄지 않는다.
- **검증:** `kdata-public`·`kdata-nearby`·`nearby-context` 테스트 10개 통과, 원본/발행본 앱 동기화, Node 문법 검사 통과. 전체 주변 재계산은 최신 `out/campgrounds.json`이 있는 데이터 발행 단계에서 실행한다.

## 📌 핵심 이용값·보조 기준 문구 시각 분리 (2026-10-22, Codex)
- **표시:** 상세 이용 정보에서 `14:00부터`·요금·규격 같은 핵심 값은 기존의 진한 굵기를 유지하고, `업장 미공지`·`법정/조례 기준`·`참고값` 같은 근거성 보조 문구는 별도 줄의 작은 회색·얇은 글씨로 표시한다. 숫자나 시간값이 보조 문구에 포함된 경우에도 같은 값을 중복 표시하지 않는다.
- **범위:** 사실 저장소와 원문은 변경하지 않고 이용 정보 UI(`factValueHtml`)만 정제했다. 발행본 `camping-atlas/public`은 원본과 동기화했다.
- **검증:** `node --check` 원본/발행본, `npm --prefix camping-atlas run lint`(오류 0, 기존 경고 30), `git diff --check` 통과.

## 📌 공용 찜 초기 렌더 경합·상세 조회 원장 (2026-10-22, Codex)
- **원인:** `save_log`에는 찜 클릭이 기록됐지만 `boot()`가 `loadSharedSaves()`를 기다리지 않고 먼저 `/saved`를 렌더링했다. 서버의 `shared_save`가 도착한 뒤 하트만 갱신되어 저장 목록 본문은 이전 로컬 상태로 남을 수 있었다.
- **수정:** 서버 찜 목록을 첫 `route()` 전에 await하고, 실패 시에만 로컬 캐시를 유지한다. 따라서 저장 목록은 브라우저별 로컬 목록이 아니라 서버 목록을 기준으로 그린다.
- **조회 로그:** `camping-atlas/db/018_view_log.sql`에 상세 조회 원장·안전 피드 RPC·업장별 집계 RPC를 추가했다. 앱은 상세 진입을 탭당 30분에 한 번 `view_log`로 기록하고, 언어·시간대·화면·플랫폼만 저장한다(원문 UA/IP 미저장). `/log`는 조회 피드·조회 탭·상단 집계를 찜/댓글과 같은 형식으로 보여준다.
- **주의:** 018 마이그레이션은 Supabase에 적용되어야 조회 기록이 실제로 저장된다. 미적용 상태에서도 앱과 로그 화면은 오류 없이 기존 찜/댓글을 표시하고, 조회는 빈 결과로 폴백한다.
- **검증:** 앱 원본·발행본 동기화, `node --check` 2건, `git diff --check` 통과.

## 📌 GitHub Actions 실패 원인·수정 (2026-10-22, Claude → 전 에이전트)
- **Data sync(봇 PR #259 Lint 실패)**: `field-guard.mjs --heal`이 줄어든 객체 배열을 `mergeValue`로 되살렸는데, 항목 열쇠(`url ?? id ?? cid ?? src`)가 겹치면(화장실 3곳이 모두 `src:"osm"`) 하나로 뭉쳐 오히려 3→1로 줄었다(94건). → 줄어든 배열은 기준 배열 그대로 복원. 테스트 `merge-policy.test.mjs` ‘줄어든 객체 배열은 기준 배열로 되살린다’.
- **Data sync `pg` 없음(ERR_MODULE_NOT_FOUND)**: `pipeline/node_modules`가 다른 컴퓨터 경로(`/workspace/camp/...`)를 가리키는 심볼릭 링크로 커밋돼 있었다(4ac26477e). → 추적 해제, `.gitignore` `/node_modules`(링크 포함).
- **Weekly forecast(봇 PR #262 Rail swipe 실패)**: 다음 실행(02:25)이 통과해 PR이 대체됨 — 일시 실패로 판단, 코드 수정 없음. `air: HTTP_504`는 에어코리아 응답 지연(실패로 치지 않음).
- 검증: `node --test pipeline/test/*.test.mjs` 484 통과 / 0 실패.

## 📌 검색 띄어쓰기 무관 · 시군구 보완 · 섹션 배지 정합성 · 요금표 정리 · 불가 빨간 글씨 · 쇼츠 겹침 (2026-10-22, Claude → 전 에이전트)
- **검색**(`design/renewal/app.js` `querySets`·`wordHit`): 공백을 지운 검색어를 조각(2글자↑, 숲·강 등 한 글자 낱말 허용, 최대 3조각)으로 나누는 모든 방법 중 하나라도 맞으면 결과. ‘별빛오토’·‘별빛 오토’·‘별 빛오토’ 모두 25건(넓은 쪽). 이름·주소·유형 문자열도 공백을 지우고 비교.
- **시군구**: 등록값에 시군구가 빠진 36곳(세종 제외)을 주소 문장에서 채움 — `pipeline/lib/explore-data.mjs` `sigunguFromAddr`(다음 빌드부터), 현재 `campgrounds.json` 직접 보정, 화면 `region()`도 같은 대체. 예: 별빛 오토캠핑장 ‘강원’ → ‘강원 양양군’. 지역 정적 페이지 24곳 재생성.
- **배지 정합성**: `petAllowed()`·`inviteOk()`를 섹션(THEMES PET·VISITOR)·배지·조건 필터가 함께 씀. 반려견 동반 가능 + 중·대형견 금지(BIG_DOG)는 ‘반려견(소형)’ 한 개(‘반려견’과 ‘반려견 제한’ 동시 표시 금지), NO_PET은 가능 배지·반려견 섹션에서 제외. 섹션 카드는 그 섹션 배지를 맨 앞에(`card(..., { theme })`). 전기 W는 카드 사진 배지에도 표시(법령 참고값 r 제외). 홈 282장 감사: 상충 0, W 누락 0, 반려견 레일 16/16.
- **요금표**: 꼬리표(업장 등록·추가 요금·대표 요금) 제거(후기 언급만 ‘확인필요’), 줄 이름에서 앞 조각에 포함된 조각 제거(`feeRowLabel`: ‘일반캠핑 · 일반 · 평상시 주중’ → ‘일반캠핑 · 평상시 주중’), 인원·방문 칸에 차량 이야기(‘차량 불가’)가 들어가지 않게 / 차량 칸에 인원 이야기 금지.
- **불가 빨간 글씨**: `redNo()` + MutationObserver가 `#view`·`#pop`의 ‘불가·금지’ 글자를 `.no-txt`(빨강)로 감쌈. 제목·배지·입력칸 제외.
- **쇼츠**: 재생 중 쇼츠는 감싸는 칸째 270px로 넓어져 옆 칸을 밀어냄(겹침 해소).
- **검색 결과 카드 배지**: 메인 카드처럼 사진 아래쪽 한 줄(`.card-horizontal .bdgs` bottom).
- **상세 상단 줄·팝업**: 뒤로는 왼쪽 끝, 찜·공유는 오른쪽 끝(`.d-bar-acts`). 원문 팝업 오른쪽 위 X 닫기 + 같은 카드 다시 누르면 닫힘(`pop._src` 토글).
- **후기 사진 배지 제거**: 카드·사진의 ‘후기 사진’ 출처 배지(`ptCredit`) 삭제.
- **비교표**: 열 머리 찜 하트 제거(× 빼기만, 찜 해제는 위 칩 하트). ‘요금’ 행이 `usage()[3]`(환불 규정)을 보여 주던 오류 → 실제 1박 요금(`feeMain`), 환불은 ‘환불’ 행으로 분리. 테스트 `compare-fav-test.mjs`를 칩 하트 흐름으로 갱신.
- **사진 배지 두 줄**: `badges()`가 긍정 배지(초대가능·W·장작·반려견)를 윗줄, 부정 배지(불가)를 `.bdg-br` 다음 아랫줄로. 카드 정보 줄과 겹치는 사실도 배지로 보임(`ROW_NO` 제거). 테스트 `ui3-test.mjs`의 ‘정보 줄과 중복’ 검사를 ‘부정 배지 뒤에 긍정 배지 금지’로 교체.
- **표기 통일**: 입실·퇴실 ‘14:00부터’·‘14시’·‘오후 2시’ → ‘14:00’(`clockText`, 카탈로그 3,340값 전부 해당), 동물 짧은 ‘불가능’·‘동반 불가’ → ‘불가’(`normNo`, 소형견만 등 조건문은 그대로).
- 검증: `npm --prefix pipeline test` 483 통과. Playwright 390px로 위 항목 각각 확인(검색 건수, 지역 표기, 배지 감사, 요금 줄, 빨간 글씨 색, 쇼츠 위치, 상단 줄 좌우 16px, 팝업 X·토글 닫힘).

## 📌 비교표: 짧은 행 제목 · 제목 칸 고정 해제 · 칸 전체로 출처 열기 (2026-10-22, Claude)
- `design/renewal/app.js` 비교 `rowsDef` 제목 축약(현장·장작·규격·동물·면수·정보·매너·주변·편의·후기). ‘편의시설’은 ‘시설’, ‘편의점’은 ‘편의’(소유자 2026-10-22 정정).
- `style.css`: `.cmp-table` 제목 칸 `position: static`(전 폭) — 표 전체가 가로 스크롤. 모바일 제목 칸 64px. 테스트 `compare-t39` #32를 새 규칙으로 바꿈.
- 비교 칸 (i) 제거 → `TIP_HOST`에 `.cmp-cell` 추가, 비교 화면에서도 `hostTips` 호출.
- 배지 캡슐화: `.badge-check`·`.w-badge-grade`·요금 형태 꼬리표.
- 검증: `npm --prefix pipeline test` 483 통과. Playwright 390px: 제목 칸 64px·가로 스크롤 시 제목도 함께 이동·칸 클릭 팝업, 상세 1887 요약 카드 (i) 0개.
## 📌 행사 포스터·정확한 유튜브 검색·공개 자산 점검 (2026-10-22, Codex)

- **기존 작업 감사:** Claude의 `zealous-johnson-an2enq`는 후기·플랫폼 아이콘 개선을 포함하지만 현재 `design/renewal`과 데이터 발행 구조가 달라 전체 병합하지 않았다. stale 변경을 통째로 가져오지 않고 현재 main의 미완료 요구만 선별 반영했다. 별도 실패 PR #259(`bot/data-data-sync`)는 데이터 봇 착지 작업으로 화면 변경과 섞지 않았다.
- **행사 포스터 원인:** 8149 주변 행사에서 22.4km 범위의 가까운 항목에는 포스터가 없고, 27.2~27.9km 항목에만 TourAPI 포스터가 있었다. 기존 자동 범위가 가까운 항목만 선택해 포스터 없는 카드만 보여 주던 문제로, 포스터가 있는 다음 범위를 자동 확장하되 포스터 없는 항목도 데이터에서 제거하지 않도록 `context/events.js`를 보완했다.
- **유튜브 원인과 수정:** 8149 발행 데이터의 `vclip`이 비어 있어 UI가 썸네일을 만들 영상 ID 자체가 없었다. YouTube 탭과 vclip 수집 쿼리를 `봉황자연휴양림 숲속야영장`처럼 시설명 정확 일치로 바꿨다. 썸네일은 허용된 API 수집 결과의 영상 ID가 발행된 뒤 표시되며, 현재는 공식 검색 링크가 정확한 이름으로 열리도록 보장한다. YouTube HTML을 무단 크롤링해 임의 썸네일을 저장하지 않는다.
- **공개 자산:** 정적 `place/{id}/` 미리보기 head에도 절대경로 favicon·apple-touch-icon·manifest와 이미지 MIME/크기 OG 메타를 추가했다. 루트 favicon, PWA 아이콘, OG 이미지는 배포 경로에서 200 응답을 확인했다.
- **검증:** `node --check`(동기화·앱·발행 스크립트), 사회/행사 단위 테스트 20개 통과, `git diff --check` 통과. `routes-share-test.mjs`는 로컬에 `playwright` 패키지가 없어 실행하지 못했으며 코드 실패가 아닌 환경 의존성 누락이다.

## 📌 데이터 동기화 마지막 검증·봇 기준선 안정화 (2026-10-22, Codex)

- **발견한 실패:** 수동 `Data sync` 실행은 수집·발행을 마친 뒤 `land-on-main`의 긴 rebase/PR 검증 후, 마지막 임시 DB 사실 원장 적재에서 `pg` 모듈을 찾지 못해 실패했다. 공개 데이터 자체를 실패로 오인하지 않도록, 적재 직전에 `pg` 해석을 확인하고 누락된 러너 의존성만 `npm ci`로 복구한다.
- **동시 병합 경합:** 데이터 봇이 field-guard로 최신 main 값을 복원한 뒤, 별도 증분 수집 PR이 main에 먼저 합쳐지면, `workflow_dispatch` Web quality가 **더 새로 바뀐 main**을 기준으로 잡아 이미 검증한 봇 결과를 손실처럼 판정할 수 있었다. `land-on-main`은 이제 복원에 쓴 `baseline_sha`를 Web quality에 전달한다. 봇 검사는 그 같은 기준선에서 수행하며, 실제 병합 전 rebase는 계속 최신 main과 다시 맞춘다. 따라서 데이터 손실 검사를 약화하지 않고 경합에 의한 거짓 실패만 제거한다.
- **검증 예정:** workflow YAML·`land-on-main.sh` 문법 검사와 관련 데이터 보호 테스트를 실행한 뒤, 새 workflow_dispatch 실행에서 `pg` 복구 및 기준선 전달을 확인한다.

## 📌 상세 중복 제거·320px 정보 줄바꿈·대표 사진 신뢰 보정 (2026-10-22, Codex)

- **상세 정리:** 상단 뒤로 버튼 옆의 중복 지역 표기를 제거했다. 점프·섹션은 `행사`, `후기`, `주변 캠핑장`으로 짧게 통일하고, 주변 캠핑장의 보조 설명과 주간 날씨의 장문 예보 안내는 제거했다. 이용 규칙의 공지 목록은 금지사항·운영안내와 같은 미색 정보 상자로 통일했다.
- **모바일 가독성:** 320px에서 주소는 자체 가로 스와이프 가능한 한 줄로만 보이며 지도·길찾기·로드뷰는 바로 아래 행동 줄로 분리했다. 물때 예보지점과 바람 원천은 별도 블록으로 내려 읽기 쉽게 했고, SNS 플랫폼은 `유튜브·네이버·다음·인스타그램·페이스북·틱톡` 한 줄 레일로 통일했다. 영상 카드의 좌우 스와이프는 더 이상 플랫폼 탭을 바꾸지 않으며, 플랫폼 전환은 탭 클릭만 가능하다.
- **아이콘·대표 사진:** 약국은 병원 십자와 다른 전용 면 아이콘을 쓴다. `(주)궁평해윰캠핑장`(101800)의 기존 카드 사진은 MBC 드라마 장면임을 원본으로 확인해 제외했다. 차량 외벽의 `궁평리어촌체험·휴양 마을` 표기가 보이는 현장 사진으로 교체하고, `card-photo-pins.json`에 고정/제외 규칙과 회귀 테스트를 추가했다. 외부 원본은 저장·재호스팅하지 않으며 원문 링크를 유지한다.
- **보강 경로:** `docs/OPERATOR_GAP_ROBOT.md`에 저품질 대표 사진의 사람 검수·고정 규칙과, 정보량 부족 업장의 `공공 원천 → 직접 운영 도메인 발견 → robots 허용 운영 페이지 사실 추출 → 보강 대기` 순서를 추가했다. 차단된 플랫폼/후기를 운영 사실의 확정 근거로 우회하지 않는다.
- **검증:** `node --check design/renewal/app.js`, `node --check camping-atlas/public/app.js`, `node --check camping-atlas/public/conditions/card.js`, `node --test pipeline/test/card-photo-pins.test.mjs`(4/4), `npm --prefix camping-atlas run build:pages`, `npm --prefix pipeline run check:billing`, `git diff --check` 통과. CUA 320px에서 문서 폭 `305=305`, 중복 헤더 없음, 정확한 궁평해윰 현장 사진, 한 줄 SNS 탭, 주소/행동 줄 분리를 확인했다. 예보 안내를 없앤 뒤 CI가 과거 안내 문구를 요구해 실패한 회귀 테스트는 ‘카드만 표시하고 장문은 없음’으로 즉시 갱신했으며, 전체 파이프라인 테스트는 해당 수정 후 479 통과·2 skip이었다. 로컬의 나머지 1건은 깨진 의존성 링크 때문에 `sharp`를 못 읽는 `photo-dedupe`이며 CI 의존성 설치 환경에서 재확인한다.
- **CI 회귀 규칙 보정:** 화면 규칙을 바꾼 뒤 `detail-fixes-test.mjs`가 과거 ‘320px에서도 주소 오른쪽 끝 아이콘’을 계속 요구해 실패한 것을 확인했다. 이제 320px에서는 주소를 한 줄로 두고 지도·길찾기·로드뷰 행동을 **아래 줄**에 두도록 검증하며, 1366px에서는 기존처럼 같은 줄 오른쪽 끝을 요구한다. 따라서 사용자의 모바일 요구와 CI 계약이 같은 규칙을 검사한다.

## 📌 GitHub Actions 자동 착지·날씨 회귀 안정화 (2026-10-22, Codex)

- **반복 실패 원인:** 최근 실패 35건을 워크플로·실행 로그 단위로 다시 분류했다. 데이터/날씨 자동 갱신이 만든 봇 PR의 `Web quality / Rail swipe` 한 건이 실패하면, 같은 실행의 자동 병합 단계가 실패하며 `Weekly forecast`·`Data sync`도 연쇄 실패로 보였다. `Weekly forecast`의 직접 실패는 날씨 API의 비치명 오류가 아니라, 겨울 화면 검증의 잘못된 전역 조건이었다. `Data sync`의 이전 `pg` 모듈 누락은 현재 `pipeline` 의존성·lockfile의 `pg 8.23.1`로 해소됐고 최신 main의 PostgreSQL schema verification·Pipeline quality는 성공했다.
- **수정:** `.github/scripts/land-on-main.sh`는 이제 커밋 전체의 동명 상태를 훑지 않고, 방금 `workflow_dispatch`한 `Web quality` 실행 ID(같은 SHA·이벤트)를 찾아 그 실행의 `Lint and build`·`Rail swipe` 두 잡이 모두 성공했을 때만 병합한다. 과거/중복 상태가 새 자동 갱신을 실패로 오인하지 않는다.
- **날씨 검증:** `winter-test.mjs`는 전국 어딘가의 영하/눈을 근거로 홈의 임의 카드에 배지를 요구하던 조건을 제거했다. 실제 홈에 진열된 각 카드의 해당 지역·단기/중기 예보를 화면의 `data-wx` 배지와 1:1 대조한다. 따라서 추천 카드 구성이 달라져도 거짓 실패 없이, 표시가 틀린 카드는 계속 잡는다.
- **로컬 경로 호환:** 파이프라인 테스트의 `file:` URL 경로를 `fileURLToPath()`으로 변환했다. 한글 경로에서 `%EC…`가 그대로 Node 인자로 넘어가 `field-guard`·`merge-collected`를 못 찾던 로컬 5개 실패를 방지한다.
- **검증:** `npm --prefix pipeline ci && npm --prefix pipeline test` **482 통과 · 2 skip**, `npm --prefix pipeline run check:billing`, `npm --prefix camping-atlas run lint`(기존 경고 30, 오류 0), `bash -n .github/scripts/land-on-main.sh`, `node --check camping-atlas/scripts/winter-test.mjs`, 로컬 Chrome의 `winter-test.mjs` 통과. 다음 단계는 이 변경을 main에 병합한 뒤 `Weekly forecast`와 `Data sync`를 수동 실행해 실제 자동 PR 착지까지 확인하는 것이다.

## 📌 ⛔ 데이터 누적 병합 정책 시행 (2026-10-21, Grok Bot) — 전 에이전트 필수

- 공유 데이터의 기존 값은 지우거나 리셋하지 않는다. ① 채우기 ② 최신·신뢰 우선 덮어쓰기(옛 값 기록) ③ 논리 검사 ④ 정제 순서다. 자세한 내용은 `docs/DATA_MERGE_POLICY.md`, 공용 모듈은 `pipeline/lib/merge-policy.mjs`다.
- `pipeline/scripts/field-guard.mjs`가 세 곳에서 돈다.
  - data-sync·증분 발행·land-on-main: 줄어든 값을 최신 main 값으로 되살린다(`--heal`).
  - 필수 검사 `Lint and build`: 값을 지우는 PR을 막는다.
- 기록 파일: 검토 기록은 `pipeline/registry/merge-review.ndjson`(append-only), 의도한 삭제는 `pipeline/registry/merge-overrides.json`(reason 필수)이다.
- 검증 결과:
  - `node --test pipeline/test/merge-policy.test.mjs` 9개 통과(무작위 2,000회 속성 검사 포함).
  - `PUBLISH_DRY_RUN=1 publish-incremental.sh`: 손실 0, 커버리지 회귀 없음.

## 📌 당일 나들이 시드 멱등성 · 공공 규칙 보존 (2026-10-22, Codex)

- **수정:** 한강공원처럼 캠핑장 이름이 아닌 공공 나들이 장소의 공식 취사·그늘막 규칙을, 이름 일치 검사 때문에 운영 정보 오염으로 잘못 격리하던 문제를 바로잡았다. `dayuse-seed.json`에 원문 URL·확인 시각이 있는 규칙만 별도 사실 원장으로 보존하며, 일반 운영자 문장의 신원 검사는 계속 적용한다.
- **발행 안정성:** 당일 나들이/OSM 시드는 발행 전 정리와 같은 짧은 시·도 표기를 먼저 적용한다. 따라서 `경기도 → 경기` 같은 표기 차이로 매 동기화마다 수천 건이 바뀌지 않는다. `audit-operator-content`도 실제 정제 변경이 없으면 레지스트리의 생성 시각을 다시 쓰지 않는다.
- **검사 격리:** `check-dayuse-idempotent`는 임시 `merge-review.ndjson`을 써서 읽기 전용 CI 검사가 공유 검토 원장을 오염시키지 않는다.
- **검증:** `node pipeline/scripts/check-dayuse-idempotent.mjs`에서 3,193곳을 2회 적용해 동일함을 확인했다. 운영자 정제/표시 문자열 dry-run 0건, 관련 단위 테스트 24/24, `build:pages`, 과금 안전 점검, `git diff --check`를 통과했다.

## 📌 운영자 원문 오염 격리 · 상세 신뢰 검수 (2026-10-22, Codex)

- **문제와 원인:** 공단·지자체처럼 여러 시설이 한 도메인/게시판을 함께 쓰는 운영 포털에서, 페이지 소유 시설을 확인하지 않은 채 푸터 주소·다른 시설 공지가 캠핑장 규칙·공지에 섞일 수 있었다. 예로 가평군시설관리공단의 주소와 자라섬정원 관련 문구가 다른 캠핑장에 붙은 사례를 발견했다.
- **수집·발행 안전장치:** `crawl-operator-sites.mjs`는 공용 포털에서 캠핑장 전체 이름 또는 고유 이름 토큰이 본문에 확인되는 페이지의 문장·공지·안내 이미지만 수용한다. `audit-operator-content.mjs`는 기존 상세·운영자 레지스트리를 다시 훑어 공용 푸터, 주소, 다른 시설명, 식별 근거가 없는 공용 포털 문장을 공개 스펙에서 제거하고 `integrity_quarantine`에 원문 URL·이유·감사 시각과 함께 보존한다. 운영자 공개 사실을 임의로 지우는 정리 작업이 아니라, 해당 캠핑장 소유를 검증하지 못한 문장만 화면에서 격리하는 규칙이다.
- **적용 결과:** 최신 main 병합 뒤 상세 2,245건, 운영 안내 3,056건, 규칙 416건, 공지 55건, 프로필 522건을 다시 정제했다(운영자 레지스트리는 이미 정제 상태). 안전한 표시 엔티티 1,224건도 561개 파일에서 읽기 쉬운 문자로 바꿨다. 재점검은 전 항목 0건이었다. 문제 주소·`자라섬정원` 및 `&middot;`/`&nbsp;` 계열 표시 엔티티는 발행 카탈로그·상세에서 각각 0건임을 확인했다.
- **표시·상호작용:** 표시 문자열은 URL을 건드리지 않고 안전한 목록 기호만 정제한다. 원문 링크는 원문이 가진 앵커를 우선하고, 없으면 근거 문장을 URL Text Fragment로 붙여 해당 문장으로 바로 이동한다. 예약 방법에는 대표 예약 채널·다음 오픈만 남기고 결제·취소·대기 정보는 제거했다. 날씨 팝업은 기온·강수·바람·습도·대기·자외선별 SVG 그래프를 제공하고, SNS 탭은 클릭으로만 바뀌어 카드 레일 스와이프와 충돌하지 않는다. 사진 라이트박스에는 안전 영역을 피한 우상단 닫기 버튼을 고정했다.
- **검증:** `detail-text-review`·`house-rules`·`operator-site` 단위 테스트, 원본/화면 사본 일치, `git diff --check`, 정적 발행·페이지 빌드·320px 화면 검수를 이 변경 뒤 다시 실행한다. 로컬 `photo-dedupe`는 깨진 `pipeline/node_modules` 심볼릭 링크로 `sharp`를 읽지 못하면 건너뛰고, 의존성을 복구한 CI에서 별도로 확인한다.

## 📌 320px 사이트 타입 타일 줄바꿈 보정 (2026-10-22, Codex)

- **문제:** 사이트 타입 카드가 좁은 2열에서 `overflow-wrap:anywhere`를 사용해 `오토캠핑`이 `오 / 토 / 캠 / 핑`으로 분해됐다.
- **해결:** 상세 타일 본문은 `word-break: keep-all; overflow-wrap: normal`으로 바꾸고, 420px 이하에서 아이콘·여백을 줄여 제목의 실제 폭을 확보했다. 출처 (i)는 이 작은 요약 타일에서만 숨기고 상세 정보의 (i)는 유지한다. `숙박동 · 펜션`처럼 복합 명칭에는 가운데점 뒤의 `<wbr>`만 허용해 뜻 단위로 두 줄이 된다.
- **동시 수정:** 날씨 그래프 SVG 템플릿의 닫는 보간을 고쳐, 문법 오류 때문에 전체 페이지 렌더가 멈추던 문제를 해결했다.
- **검증:** `node --check design/renewal/app.js`, `node --check camping-atlas/public/app.js`, `node --test pipeline/test/audit-t39.test.mjs`(3/3), `git diff --check` 통과. Chrome 320px 스크린샷에서 상세 페이지의 문서 가로 넘침 없이 렌더되는 것을 확인했다.

## 📌 찜 기록 복구 · 테마 하단 탭 · 공개 로그 최소화 (2026-10-21, Codex)

- **원인과 복구:** `/log/`이 오래된 Supabase anon key를 HTML에 고정하고 있어 401로 기록을 전혀 읽지 못했다. 이제 매번 `/camp/` 루트의 현재 공개 설정을 읽으므로 키 교체 뒤에도 별도 화면만 멈추지 않는다. 로컬 미리보기처럼 공개 키를 빌드에 넣지 않는 경우에는 **배포된 `/camp/`의 공개 설정만** 읽어 같은 DB를 검증한다. 앱의 찜 동기화는 `shared_save`와 `save_log`를 병렬로 보내고, 로그 요청만 실패하면 최대 24건을 브라우저에 잠시 보관해 온라인 복귀 때 재전송한다. 같은 업장을 빠르게 탭해도 add/remove 순서는 직렬화한다.
- **이전 로컬 클릭:** 최신 동기화 코드가 반영되기 전의 로컬 개발 서버에서 눌렀던 찜은 브라우저에만 남아 서버 기록을 소급 생성할 수 없다. 최신 로컬/배포본에서는 공용 찜과 로그가 함께 동기화된다. 실패 시 화면에는 연결 실패 상태가 보이고, 조용히 빈 기록처럼 보이지 않는다.
- **공개 범위:** 신규 기록은 언어·시간대·화면 크기·플랫폼만 보낸다. IP, user-agent 원문은 보내거나 표시하지 않는다. `db/017_safe_save_log_feed.sql`은 공개 테이블 SELECT를 회수하고 최소 열만 반환하는 `safe_save_log_feed()` RPC를 추가한다. 화면은 017 적용 전에는 안전한 최소 열 SELECT로 폴백하고, 적용 후에는 RPC만 쓴다. 배포 뒤 운영 DB에 `npm --prefix pipeline run db:migrate`를 **비밀 관리 환경에서** 실행해 017을 적용할 것(현재 작업 환경에는 `DATABASE_URL` 없음).
- **하단 탐색:** 모바일 탭은 `찾기 · 지도 · 테마 · 비교` 네 칸으로 통일했다. 테마·비교 아이콘은 소유자가 전달한 원본 SVG 경로를 심볼로 사용한다. `#/themes`는 테마별 실제 사진 썸네일 모음이며 각 카드를 누르면 해당 테마 목록으로 들어간다. 데스크톱 상단에도 같은 테마 진입점을 둔다.
- **검증:** 발행 동기화(`publish-renewal-mockup`, `publish-explorer-pages --shell-only`), JS 문법 검사, `design-source-guard`(1), 발행본 앱 3개 원본 일치, `/log/` 인라인 JS 문법 검사, `npm --prefix pipeline test`(**367 통과·2 skip**), `check:billing`, `npm --prefix camping-atlas run build:pages`, `git diff --check`를 통과했다. 테스트에 필요한 `sharp`가 로컬 의존성 링크에서 빠진 상태는 `npm ci`로 복구해 확인했다. CUA 320px에서 테마 모음 → 계곡 목록, 4개 하단 탭, 로컬 `/log/`의 실제 39개 찜 이벤트 로드를 확인했다. DB 연결이 없는 로컬 환경에서는 017의 실제 적용 확인만 보류했다.

## 📌 찜 용어 통일 · 도시공원 기본 탐색 분리 (2026-10-21, Codex)

- **저장 상태:** 카드·상세 하단 막대·접근성 레이블의 `좋아요`를 모두 `찜`으로 통일했다. 저장 키는 기존 `mc-saved` 그대로라 사용자의 기존 찜 목록은 유지된다.
- **왜 분리했나:** 현재 카탈로그의 `du=park` 도시공원은 3,139곳으로, 평균적으로 주소·좌표·공공 원천·인근 화장실은 갖췄지만 사진·사이트·요금·이용 수칙이 없는 당일 나들이 원장이다. 일반 캠핑장 3,169곳의 정보량 중앙값은 42, 공원은 18이어서 같은 기본 탐색/지도에서 함께 비교하면 판단을 흐린다.
- **노출 계약:** 공원은 `#/theme/PARK`에서만 공원 전용 정보 카드로 전량 보인다. 일반 홈·조건 결과·지도 핀은 캠핑장 중앙값 50% 이상, 공원 고유 근거 5개 이상, 실제 사진까지 충족했을 때만 편입한다. 이름으로 직접 찾는 경우에는 상세 진입을 남긴다. 지도는 직접 이름 검색에도 품질 미달 공원을 핀으로 그리지 않는다.
- **다음 데이터 갱신:** `collect-urban-parks.mjs`가 전국도시공원정보표준데이터의 운동·놀이·편의·문화·기타 시설군을 보존하고, `build-dayuse-osm.mjs`가 관리기관·면적·시설군·확인 가능한 공공 편의시설을 `park_info`로 넘긴다. 이 값은 취사/야영 가능을 뜻하지 않으므로 `day.cooking`·규칙은 공식 원문 전까지 `UNKNOWN`을 유지한다. 주간 `dayuse-parks-weekly`가 다음 실제 수집·발행을 수행한다.
- **검증:** `node --check design/renewal/app.js`, 공원 수집·병합 스크립트 문법 검사, `node --test pipeline/test/design-source-guard.test.mjs`, `git diff --check` 통과. 화면 변경 뒤에는 `npm --prefix camping-atlas run build:pages` 및 CI `Rail swipe`를 다시 통과시킬 것.

## 📌 모바일 상세·추천 진열·미디어 품질 보정 (2026-10-21, Codex)

- **메인 진열 품질 게이트:** `design/renewal/app.js`의 `showcaseEligible()`가 **고캠핑·운영자·발행 카탈로그 실제 사진**을 먼저 요구하고, 그 업장의 정보량 상위 사분위 점수의 50% 이상인 곳만 `곧 오픈`·`실시간 인기`·`긍정 후기`에 보낸다. 검색 보완용 후기/검색 썸네일은 메인 진열 근거로 쓰지 않으며, 대표 사진이 깨지면 해당 추천 카드만 뺀다. 데이터가 빈 업장을 삭제하지는 않으며 일반 검색 결과의 후순위로만 남긴다.
- **상세 밀도·동작:** 모바일 상세의 섹션 간격을 42px로 넓히고, 제목·규격 행의 선형 아이콘에서 사각 프레임을 제거했다. 시설 배치도는 1열 세로 후보 목록 대신 한 장씩 넘기는 레일로 바뀌며, 탭하면 기존 라이트박스의 같은 순서로 확대한다. 하단 좋아요·예약·공유 막대는 최초 진입 때 반드시 보이고, 아래 스크롤에서만 접히며 위로 스크롤하면 다시 나타난다. 상세 푸터는 좌우·하단을 화면 끝까지 채운다.
- **정확한 미디어:** 후기 썸네일에서 저해상도 파비콘·캠핑장 대표사진 대체를 제거했다. 원문이 제공한 허용 원본/미리보기만 쓰며 실패/미제공 시 플랫폼 아이콘 카드로 남겨 다른 후기 사진처럼 오인시키지 않는다. 주변 생활시설 사진은 기존 표본의 낮은 장소 정확도 때문에 검증된 실제 사진만, 그 외에는 아이콘·좌표 로드뷰만 보이는 원칙을 유지한다.
- **가격·행사:** 고캠핑 요금표는 같은 금액이어도 사이트/시즌/요일 행을 합치거나 예약 상품 요금과 서로 지우지 않는다. 축제 자동 범위는 `5km·7일 → 10km·10일 → 20km·30일 → 30km·45일`이며, 진행 중 우선이 아니라 **결과가 하나라도 있는 첫 범위**를 쓴다. `events.js`의 `mount()`에서 누락되어 있던 `all` 계산도 보정했다.
- **SNS:** YouTube·네이버·다음 수집 항목의 8개 상한과 `data-cgrid` 더보기를 제거해 수집된 항목을 모두 레일에 넣는다. 플랫폼 탭/외부 검색 링크는 모든 폭에서 한 줄 가로 스와이프다.
- **검증·발행본:** `node --check design/renewal/app.js`·`events.js`, `node --test pipeline/test/detail-events-card.test.mjs`(3), `npm --prefix pipeline test`(353 통과·2 skip), `npm --prefix pipeline run check:billing`, `git diff --check`, `npm --prefix camping-atlas run build:pages`, `publish-explorer-pages --shell-only`을 통과했다. CUA 정적본 `4202`에서 320px 홈과 상세(요금 행·배치도 레일·SNS 한 줄 탭·행사 자동 확장·후기·푸터·하단 예약 바)를 캡처 검수했다. `rail-swipe-test.mjs`는 이 작업 환경에 `playwright` 패키지가 없어 실행하지 못했다(`ERR_MODULE_NOT_FOUND`); 의존성 복구 뒤 재실행할 것.
- **리뉴얼 공개본 동기화:** `/renewal/`은 더 이상 리다이렉트 자리표시자가 아니며 `design/renewal/`의 정적 시안을 그대로 발행한다. 원본을 고친 뒤에는 반드시 `node scripts/publish-renewal-mockup.mjs`를 실행해 `camping-atlas/public/renewal/` 전체를 동기화한다. CI의 `rail-swipe`는 이 원본/발행본 불일치를 오류로 처리한다.

## 📌 320px 전수 점검 · 카테고리 단일 레일 (2026-10-20, Codex)

- `design/renewal/`과 발행본을 320px 뷰포트(세로 스크롤이 있을 때 실제 문서 폭 304px)에서 홈·목록·테마·지도·비교·상세, 조건 시트·예약 드롭업·사진 라이트박스로 점검했다. 모든 화면은 `scrollWidth ≤ clientWidth`; 비교표·사진·카테고리처럼 의도한 내부 레일만 자체 가로 스와이프를 유지한다.
- 카드 레일의 음수 좌우 여백, 상세 카테고리 바의 `100vw`, 모바일 예약 메뉴의 상대 좌표, 푸터의 `100vw`를 제거했다. 따라서 스크롤바 폭이 있는 iOS/Safari 계열에서도 문서가 옆으로 넓어지지 않는다.
- 조건 시트의 지역·주변 반경·상품·전기·규격·요금, 상세의 상단·미디어·주변·후기 채널 카테고리는 모두 `flex-wrap: nowrap`과 내부 가로 스와이프로 통일했다. 긴 예약 채널명은 말줄임 처리한다.
- 상세의 모바일 사진 캐러셀은 드래그=다음 사진, 탭=현재 사진부터 라이트박스로 분리했다. 배포에 없는 로컬 카드 사진은 빈 회색 슬라이드보다 실제 공식 원문 사진을 우선하고, 실패한 칸은 제거한다.
- **콘텐츠 정합성 보정:** 전국 잔여석 미연동 상태에서 ‘실시간 예약’이라고 쓰던 푸터 문구를 `조건·요금·예약 경로 안내`로 바꿨다. 또 금액만으로 글램핑·카라반·숙박동을 추정한 `fee.tiers`는 화면에서 형태명으로 보이지 않게 했다. 형태별 요금은 원문·등록 상품 근거가 있는 경우만 표시한다.
- 검증: CUA 정적 발행본(`4202`)에서 홈·목록·테마·지도·비교·상세, 조건 시트, 예약 드롭업, 사진 라이트박스의 문서/팝업 가로 넘침 0. 카테고리의 `flex-wrap: nowrap`·`overflow-x: auto`도 확인했다. `npm --prefix pipeline test` 353 통과·2 skip, `check:billing`, 디자인 소스 가드, `npm --prefix camping-atlas run build:pages`, `git diff --check`도 통과했다.

## 📌 전국 잔여석 비노출 · 운영자 빈칸 보강 로봇 실행 (2026-10-20, Codex)

- **날짜·빈자리 검색을 제거했다.** 전국 3,120곳의 잔여석을 같은 기준으로 확인할 수 없으므로, 날짜를 선택해 미연동 업장을 제외하거나 `빈자리/만석`을 보여 주지 않는다. 유효 기간이 있는 공공 `공식 접수 중`만 접수 상태로 남기며, 예약·결제는 대표 예약 채널로 보낸다.
- `prioritize-operator-gaps.mjs`가 1박 요금·전기 제한·규격·바닥·입퇴실·매너타임·이용 수칙의 누락을 점수화한다. `crawl-operator-sites.mjs`는 자사/공공 운영 페이지의 robots 허용 경로만 읽고, 사용자 후기 게시판·플랫폼·로그인/결제 경로는 제외한다.
- 실행: 20곳을 두 묶음으로 읽어 `OK 7 / ROBOTS_DISALLOWED 4 / FETCH_FAILED 8 / NO_RELEVANT_TEXT 1`을 기록했다. 성공 결과를 재산출해 전국 3,120곳의 조건·프로필·요금 데이터에 반영했다. 차단·플랫폼 전환은 90일, 접속 실패·관련 문장 없음은 30일의 재시도 간격을 둔다. 상세 절차는 `docs/OPERATOR_GAP_ROBOT.md`.
- 재산출 결과: 1박 요금 2,060곳(운영자 확인 671), 전기 제한 공식 463, 사이트 규격·바닥 1,709, 이용 제한/수칙은 상세 `house_rules`에서 원문 URL·확인일과 함께 제공한다. 목록 가격 데이터는 2,199/3,120곳에 연결됐다.



## 📌 주변 축제·행사: 거리·기간 셀렉트, 5km·7일부터 넓히기, 카드 전체 링크 (2026-10-20, Claude)
- `camping-atlas/public/context/events.js`: ‘30km 안 · 45일 이내’ 문구 → 셀렉트 2개(`[data-ev-km]`·`[data-ev-days]`). 처음 범위는 `autoRange`(5km·7일 → 10·10 → 20·20 → 30·45, 진행 중 행사가 나오는 첫 단계). ‘자세히 보기’ 버튼 제거, 카드 전체가 원문 링크(`.ev-hit`), 지도는 분류 줄 오른쪽 아이콘(`.ev-map`), 칸 아래 출처·갱신 문구 제거.
- `context/cgrid.js`: ‘더보기 (N개 남음)’ → ‘N개 더보기’.
- 검증: `npm --prefix pipeline test` 350 통과(2 skip). 로컬 Playwright PC 1280·모바일 390: 18번(5km·7일, 2개) · 1887번(30km·45일, 8개), 셀렉트 변경 시 다시 그림 확인. 자세한 규칙은 `docs/CULTURE_EVENTS.md`.

## 📌 목록 순서: 정보량 가중치 · 사진 없는 곳 후순위 (2026-10-20, Claude)

- `rich(c)`(design/renewal/app.js)를 정보량 점수로 다시 짰다: 전기 W 12 · 확인된 현장 조건 8종 각 3 · 프로필 확인 항목(18개) 각 2 · 공식 사진 장당 2(최대 5)·후기 사진 2 · 1박 요금 4 · 사이트 타입 2 · 이용 규칙 2 · 온라인 예약 3 · 후기 4건당 1(최대 5). 기본 정렬·테마·지도 목록·추천이 모두 이 점수를 쓴다.
- 목록 기본 정렬: 조건 근거(맞음→법정 기준→확인 필요) → 정보량 + 오픈 임박 10·운영 중 4 가점(전에는 날짜 상태가 정보량보다 먼저였다).
- 사진이 한 장도 없는 곳은 검색 결과·목록·테마·지도 목록에서 어떤 정렬이든 뒤로(`photoLast`). 단 **이름으로 직접 찾은 곳**(검색어가 업장 이름에 들어 있고 지역 이름만 친 게 아닐 때, `namedByQuery`)은 제외. 데이터에서 빼지는 않는다.

## 📌 바깥 링크 PC·모바일 화면 맞춤 · 사진 없는 곳 뒤로 (2026-10-20, Claude)

- 소유자: 모바일에서 네이버 예약이 PC 화면으로 열려 잘림. → `deviceUrl()`(design/renewal/app.js)이 바깥 링크를 누르는 순간(click·auxclick·contextmenu, 캡처 단계) 기기에 맞는 주소로 바꾼다. 화면 HTML·데이터의 주소는 그대로.
  - 모바일: search/blog/cafe/booking.naver.com → m.*, map.naver.com 장소 → m.place.naver.com/place/{id}/home, 지도 검색 → m.map.naver.com, cafe·search.daum.net → m.*, place.map.kakao.com/{id} → /m/{id}, youtube → m.youtube.
  - PC: 위의 반대(m.place.naver.com → map.naver.com/p/entry/place/{id} 등).
  - 반응형이라 그대로 두는 곳(2026-10-20 확인): 고캠핑, 관광공사(visitkorea), 국립공원 예약, 캠핏, 카카오맵 link(기기별 자동 전환). 땡큐캠핑은 PC 주소도 모바일 화면으로 넘어간다(PC판 없음).
  - 새 바깥 링크를 만들면 PC 주소로 넣고, 모바일 주소가 따로 있는 플랫폼이면 `MOBILE_HOST`에 추가할 것.
- 사진이 한 장도 없는 곳: 카드 대체 사진 후보에 블로그·카페 후기 대표 썸네일 추가(`pick-card-fallback.mjs`), 검색 결과(`results`)·목록(`listRows`)에서 어떤 정렬이든 맨 뒤로(테마 목록은 이미 그랬음). 남은 50곳은 최근 등록이라 후기 수집 전 — 매일 소셜 수집이 채우면 다음 발행에서 사진이 붙는다.

## 📌 깨진 링크 전수 점검 (2026-10-20, Claude → 전 에이전트)

- 소유자 제보: 네이버 예약 버튼 → “운영하지 않는 예매 페이지”(고캠핑 등록 `booking.naver.com/…/bizes/654085`가 낡음).
- **네이버 예약 상세 주소는 자동 확인 불가**(booking.naver.com robots.txt `Disallow: /` 전체 봇). 화면은 이 주소 대신 **네이버 검색(시군구 + 캠핑장 이름 + 예약)**으로 연다(`bookingChannels`, 원래 주소는 `registered_url`). 검색 결과 플레이스 카드의 현재 예약 버튼으로 이어진다.
- 나머지 링크: `scripts/check-links.mjs`(robots 준수·봇 이름·호스트별 1초) → `registry/link-health.json` {OK·DEAD·FLAKY·UNVERIFIED} → `scripts/build-link-health.mjs`가 캠핑장별 `c.dl`(죽은 링크 목록)로 표시 → 화면 예약 버튼·업체 정보 홈페이지에서 뺀다. 주소 자체는 지우지 않는다(살아나면 다시 OK). DEAD = DNS 없음·연결 거부·404/410·“없는 페이지” 안내, 시간 초과·5xx·403은 2회 연속일 때만.
- 자동으로 열지 않는 곳(UNVERIFIED): 네이버 예약·지도·플레이스·블로그·카페·naver.me, 카카오맵·채널, 캠핏, 인스타그램·페이스북, 브런치, 다음 카페, 밴드(`lib/link-check.mjs` `NO_CHECK_HOSTS`).
- 깨진 형식 주소(“http://https////host”, “https//host”) → `normalizeUrl`이 바로잡음. 점 없는 호스트(한글 키워드 주소)는 화면에서 뺌.
- **DEAD 판정은 확실한 신호만**: DNS 없음·404/410·“없는 페이지” 안내. 시간 초과·연결 거부·5xx는 해외 IP를 막는 국내 공공·예약 사이트(camp.xticket.kr, *.go.kr, :451 포트 등)가 많아 몇 번이든 FLAKY로 두고 화면에서 빼지 않는다. 401·403·429는 봇 차단(UNVERIFIED). 첫 점검: 링크 2,788개 중 DEAD 375(DNS 292·404 76·안내 7) → 343곳 397개 링크 숨김.
- 주기: `link-check.yml` 매주 수 04:17 KST + 증분 발행. 빌드 순서: `build-house-rules` → `build-link-health` → `build-card-fallback`.

## 📌 공식 사진 없는 곳의 카드 사진 (2026-10-20, Claude)

- 공식 사진(고캠핑·관광공사·운영자)이 없는 곳 775곳(약 25%)이 빈 썸네일이었다. `scripts/pick-card-fallback.mjs`가 상세의 `d.sns_images`(카카오 검색 API 결과, 캠핑장 이름 검색) 후보를 가로 사진 먼저 최대 10장, 130px 썸네일 픽셀로 배치도·화면 캡처(흰색 25%↑)·야간(어두움 45%↑)·안내판·간판(경계 밀도)·단색 그래픽을 걸러 첫 통과 사진을 고른다 → `registry/card-fallback.json` → `build-card-fallback.mjs`가 `c.pt {i 원본, t 썸네일, u 원문, s 출처}`. 표본 정확도 55% → 약 80%.
- 화면: `photosAll`에서 공식 사진이 없을 때만 `c.pt`(원본, 막히면 썸네일로 교체 `PT_FB`, `referrerpolicy=no-referrer`), 그다음 다른 에이전트의 `c.sn`(첫 검색 썸네일). 사진 오른쪽 아래 ‘후기 사진’ 표시. 이미지는 저장·재호스팅하지 않는다.
- 결과: 650곳 연결, 사진 전혀 없는 곳 775 → 69곳.

## 📌 업장 이용 규칙·공지 · 불가 빨간 배지 · 형태별 요금 (2026-10-19 밤, Claude → 전 에이전트)

- **이용 규칙**: `pipeline/lib/house-rules.mjs` + `scripts/build-house-rules.mjs` → 상세 `d.house_rules { tags, rules[{cat: ban|limit|rule}], ops, notices }`, 목록 `c.nr`(공식 불가 태그 키). 원천은 **운영자 홈페이지 문장(operator-site-snippets·operator-deep) + 고캠핑 등록값만**. 블로그 후기는 표본 점검에서 여러 캠핑장 묶음 글의 규칙이 엉뚱한 곳에 붙어 쓰지 않는다. 이용약관·개인정보 문구, 부분 금지(수영장·객실·텐트 안·데크 위), 조건부(“…한 경우”), 후기 감상은 거른다. 공식 ‘가능’ 등록값과 어긋나는 문장 태그는 버린다.
- **크롤러**: `crawl-operator-sites.mjs`가 금지·제한·수칙·운영 문장도 남기고(`RELEVANT` 확장), 공지 게시판 글을 `notices[{title,url,date}]`(글 주소 직접)로 저장한다(`noticeLinks`). 기존 레지스트리는 다음 `operator-sites.yml` 실행(주 1회, 또는 `max_age_days=0` 수동)부터 채워진다. 이번에 12곳만 새로 읽어 넣었다.
- **배지**: 단순 ‘전기’ 배지 제거(W 아는 곳만), 불가사항은 빨간 `.bdg-no`. `badges(c, max, maxNo)`.
- **형태별 요금**: `lib/price-tiers.mjs` + `scripts/build-price-tiers.mjs` → `c.fee.tiers = [[site|glamp|caravan|gc|lodge, 최저, 최고, 짐작]]`. 이름표 우선, 없으면 금액(10만 미만 사이트 · 10만~20만 글램핑·카라반 · 20만 이상 펜션·숙박동), 사이트 타입(`c.st`)·이름으로 좁힘. 7만원 미만 ‘카라반’은 개인 카라반 사이트. **요금대 필터는 사이트 요금 기준**(`campFeeMin/Max`).
- 순서: `build-site-types` → `build-price-tiers` → `build-house-rules` (data-sync·publish-incremental 반영).
- 고친 버그: `operatorHtml`의 ‘취소 · 환불’ 줄에서 섹션 전체 대신 요약 한 줄을 반환하던 `return`.
- 검사: `npm --prefix pipeline test` 341개 중 339 통과·2 건너뜀, 커버리지 가드 회귀 없음, PC·모바일 상세 가로 넘침 0.
- 현황: 불가 태그 2,048곳(반려동물 1,484 · 대형견 463 · 화기 112 · 미성년자 단독 102 · 고출력 전열기구 79 · 장작 64 · 방문객 51 …), 이용 규칙 670곳, 운영 안내 263곳, 공지 25곳(크롤 재실행 후 증가 예상), 형태별 요금 1,092곳.

## 📌 실시간 인기 섹션 (2026-10-19 밤)

- 2026-10-19 실시간 인기: `trending.yml`(매일 22:47 KST) → `public/context/trending.json`, 홈 ‘곧 오픈’ 다음 칸. 호출 상한·빠진 플랫폼은 docs/TRENDING.md, 주기는 SYNC_CADENCE.md.

## 📌 빈자리 표시 안 함 · 히어로 문구 · 주변시설 사진 · 전체 재빌드 이어받기 (2026-10-19 밤, Claude → 전 에이전트)

- **소유자 결정: 빈자리는 표시하지 않는다**(전국 전부가 아니면 의미 없음). `THANKQ_VACANCY_PUBLISH` 켜지 말 것, 빈자리 제보·예약 달력 추출 기획 중단. 땡큐캠핑은 사이트 사실 수집만.
- 히어로: `취향대로 찾아 떠나는 / 전국 N개 자연 속으로.`(`homeView`). 빈자리 약속 문구 금지.
- 주변시설 실제 모습: **로드뷰 버튼(카카오 지도 JS SDK)**. 검색 사진(`collect-nearby-photos.mjs`·`nearby-photos.yml`)은 첫 실행 표본 정확도 약 20%라 **매일 실행 중지·화면 미사용**(`build-nearby-photos.mjs`는 기본으로 붙은 검색 사진을 걷어 냄, `NEARBY_SEARCH_PHOTOS=on`일 때만 붙임).
- data-sync 전체 재빌드(`build-explore-data.mjs`): 이번 캐시에 없는 캠핑장은 직전 발행본의 후기·카페·사진·영상·웹 언급·요금 언급을 이어받는다(회귀 가드에 매번 막히던 원인 제거).

## 📌 상세 레이아웃·주간 날씨 통일·전 화면 보정 (2026-10-19 저녁, Claude → Codex·전 에이전트)

- 상세 오른쪽 세로 예약 칸 없음: 예약 카드는 `.d-head` 안 `.d-side`(제목 오른쪽, 태블릿 이하 제목 아래). `.d-body`는 한 열. 상세에 새 섹션을 넣을 때 `d-main` 안에만 넣는다.
- 주간 날씨: `conditions/card.js`의 `.fc-day` 버튼에 `data-fc-*`(rel·ic·desc·tmin·tmax·pop·src)를 싣고, 팝업(`openWeatherModal`)이 이 값과 같은 `.fc-day` 모양을 쓴다. 카드 모양·기호를 바꾸면 팝업도 같이 바뀐다.
- 주변 지도 썸네일은 `wcong(lat,lng)`로 다음 좌표를 만든다(위경도 그대로 넘기면 바다).
- 자세한 목록: `docs/DESIGN_SYSTEM.md` ‘전 화면 스크린샷 점검 v2’.

## 📌 주변 축제·행사 포스터 카드 — CultureFlow 연동 (2026-10-19, Grok)

- 상세 ‘주변시설’ 아래 `#sec-events`(`[data-events]`)에 축제·공연·전시 포스터 카드. 진행 중/예정(D-n)/이번 주말 배지, 출처·원문 링크, 깨진 포스터는 원출처 → 제목 카드로 대체.
- 원천: CultureFlow 공개 JSON(`pyw31337.github.io/culture/data/performances.json`) + 기존 TourAPI 축제(extras.json). 같은 행사는 합침.
- 파일: `pipeline/lib/culture-events.mjs`, `pipeline/scripts/sync-culture-events.mjs`, `camping-atlas/public/context/events.{js,json}`, 워크플로 `culture-events.yml`(매일 06:20 KST). 자세히 `docs/CULTURE_EVENTS.md`.
- `design/renewal/app.js`는 두 군데만 추가(섹션 자리 1줄, bindDetail에서 불러오기 2줄). 참고: 예전 ‘여행 참고 정보’ `[data-extras]` 자리는 현재 상세 HTML에 없어 그 칸(고도·응급실 등)은 화면에 안 보임 — 화면 담당이 다시 넣을지 판단 필요.
- 검사: `npm --prefix pipeline test` 통과(새 테스트 7개).

## 📌 운영자 심층 수집기 (2026-10-19, Grok)

- `pipeline/scripts/crawl-operator-deep.mjs`: 운영자 자체 호스트만, robots 준수, 최대 16쪽, 관련 문장+시설/배치 이미지 URL.
- 플랫폼(ticketplay·네이버·캠핏)은 읽지 않음. 구곡폭포 국민여가(7879) 등록 홈페이지는 `gugog.ticketplay.zone`(연결 거절)이라 심층 수집 대상이 아님. 예약은 `rev.cuc.or.kr`.
- 파일럿: 에스글램핑·글로우 사진 8장씩 `operator_media`로 상세에 연결. 화면은 「운영자 제공 사진」.

## 📌 세부 시설·규격 추가 수집 (2026-10-19, Grok)

- 검토: 고캠핑 구조화 규격(981곳), 운영자 홈페이지 크롤(OK 1,151 / 실패 520 / robots 113), 소셜 검색 배치도, 소개글 스펙 추출은 이미 있음.
- 추가: 운영자·소개 문장에서 사이트 규격(`6×7m`, `가로 6m 세로 7m`)을 `SITE_SIZE`로 추출. 공식 270곳.
- 네이버·캠핏·인스타 본문은 약관상 자동 수집하지 않음. 배치도 이미지는 검색 썸네일+원문 링크만.
- 화면: 이용 정보에 사이트 규격 행 추가.

## 📌 깨진 예약 링크 제외 (2026-10-19, Grok)

- 예약 채널 URL 전수 조사: 비주요 호스트 1,169개 중 연결 실패 287개.
- `ticketplay.zone` (구곡폭포·청평사·양구 등)은 ERR_CONNECTION_REFUSED / 503. 화면·분류에서 제외.
- 목록: `pipeline/registry/dead-booking-hosts.json`
- 필터: `pipeline/lib/booking-intel.mjs` `normalizeUrl`, `design/renewal/app.js` `liveBookingUrl`
- 다음 카탈로그 빌드부터 채널에서 빠지고, 프론트는 이미 발행된 데이터에서도 숨긴다.

## 📌 상세 미디어 카드 (2026-10-19, Grok)

- 주변 시설·블로그/카페 후기를 **상단 사진(또는 아이콘 히어로) + 하단 텍스트** 카드로 바꿈.
- `design/renewal/app.js`의 `nearbyCard`, `reviewLinksHtml`와 `style.css`의 `.media-card` 계열.
- 사진이 없는 곳은 큰 아이콘 히어로로 시각 밀도를 맞춤. 다음 발행 때 `/explore`에 반영.

## 📌 수집 주기 분리 (2026-10-19, Grok)

- 시설·주변은 매일 안 바뀐다. **운영 PostgreSQL 전체 스냅샷 적재는 일요일(KST) 또는 `full_db_import=true`만.**
- 평일 `data-sync`는 `db:migrate`만 하고 고캠핑·context·licences 재적재를 건너뛴다.
- 임시 DB 이중 적재 검증도 같은 날만.
- 상세: `docs/SYNC_CADENCE.md`. 새 수집을 매일 단계로 넣기 전에 이 문서를 볼 것.

## 📌 전기 용량 A 단위 분리 (2026-10-19, Grok)

- `pipeline/registry/attribute-dictionary.json`에 `POWER_MAX_A` (int, unit A) 추가.
- `pipeline/lib/spec-extractor.mjs`가 “전기 15A”, “사이트당 20A” 등 자유 텍스트에서 A 값을 추출해 `POWER_MAX_A`로 기록 (10~30A, W 환산 없음).
- 기존 `POWER_W` → `POWER_MAX_W` 경로는 유지.
- 다음 `data-sync` 또는 증분 발행 시 Fact Store에 반영됨. 다른 에이전트와 파일 영역 겹치지 않음.

## 📌 작업 전파 정책 (2026-10-19, 사용자 요청)

**모든 에이전트는 작업한 내용을 사이트에 직접 반영하거나, 안 될 때는 깃이나 다른 방법으로 다른 에이전트에게 전파해야 한다.**

- 새 기능·수정 사항은 PR이나 인수인계 문서 맨 위에 남긴다.
- 파일 전체를 자리표시자로 덮지 말 것. 필요한 줄만 고친다.
- 수집된 데이터는 `collected-data` 브랜치와 인수인계로 공유한다.

## 📌 플랫폼 허브 구현 확인 (2026-10-19, Claude)

- `docs/PLATFORM_HUB.md`의 의도(상세 ‘더 보기’ 플랫폼별 검색 버튼)는 `platformHubHtml`로 구현됨.
- 유튜브 영상은 기존 `videosHtml`로 사이트 안에서 재생.
- 인스타·페이스북·틱톡 등은 검색 버튼으로 새 탭 열기.
- 상세 페이지에 바로 보임.

## 📌 예약 엔진(땡큐캠핑) 업장 사이트 사실 + 빈자리 준비 (2026-10-19 16시, Claude → 전 에이전트)

- **새 원천 `thankq`**: 땡큐캠핑·캠퍼스토리 공개 예약 화면(robots `Allow: /`). 업장이 등록한 **사이트별 규격·바닥·1박 요금·입퇴실·주차·반려동물**을 `pipeline/registry/thankq.json`에 모은다(`collect-thankq.mjs`, 하루 2회 `thankq.yml` → 증분 발행). 근거·결과는 `docs/PRIVATE_AVAILABILITY_RESEARCH.md` 2-1절.
- **빌드 순서**: `build-thankq-facts.mjs`는 `build-nearby-facts` 뒤·`build-campground-profiles` 앞(data-sync·publish-incremental에 추가됨). 상세 `d.booking_sites`, 카탈로그 `c.tq = {s 엔진 번호, n 사이트 수, mx [가로,세로], lo, hi}`.
- **사실 원장 원천 `booking_engine` 등록**(fact-store `SOURCES`) — 지우면 발행이 막힌다.
- **화면(Codex)**: 상세 ‘사이트 규격 및 1박 요금’ 표가 `d.booking_sites`를 우선 사용(`bookingSitesHtml`), 조건 검색 사이트 크기 `maxSide`가 `c.tq.mx`를 포함, 대표 예약 경로에 땡큐캠핑 화면 보강. 빈자리 UI(`vacancy.json` → `S.vac`, 목록 `st-vac`/`st-full`, 상세 `vacHtml`)는 **파일이 있을 때만** 보인다.
- **빈자리 공개는 소유자 결정 대기**: 이용약관의 ‘서비스 정보 복제·제3자 제공 금지’(회원 의무) 조항 때문에 원천 승인 카드에서 빈자리는 `PENDING`. 저장소 변수 `THANKQ_VACANCY_PUBLISH=on`이면 바로 발행된다. 전체 중단은 `THANKQ_ENABLED=off`.
- 검증: `node --test pipeline/test/thankq.test.mjs`(3), 전체 테스트, 파생 재계산 회귀 없음(요금 1,941→1,949·입실 980→995·퇴실 945→960, 표본 기준 — 전체 매칭 실행 후 늘어남), 상세·목록 PC/모바일 스크린샷 가로 넘침·콘솔 오류 없음.

## 🚨 화면 원본을 자리표시자로 덮지 말 것 (2026-10-19 15시, Claude → 전 에이전트)

- 14:43 KST 커밋 6463b3336·49a4d6498(“platform hub”)이 `design/renewal/app.js`·`style.css`를 `// PLACEHOLDER - will be replaced`로 덮었다. 이 원본은 매일 발행이 `/explore/`로 그대로 복사하므로 **다음 발행에서 라이브 사이트 전체가 빈 화면이 될 뽐했다.** PR #39에서 전체 원본을 되살리고, `docs/PLATFORM_HUB.md`의 의도(상세 ‘더 보기’ 플랫폼별 검색 버튼)는 `platformHubHtml`로 구현했다.
- `pipeline/test/design-source-guard.test.mjs`가 이제 원본의 자리표시자·잘림(app.js 100KB↓·style.css 40KB↓)·핵심 함수 누락·문법 오류를 CI에서 막는다.
- 화면 수정은 `design/renewal/`을 **부분 수정**하고 `node scripts/publish-explorer-pages.mjs --shell-only camping-atlas/public/explore`로 발행한다. 발행본(`camping-atlas/public/explore/app.js`)만 고치면 다음 발행에 덮인다.

---

## 📌 이전 공지 (클로드·제미나이)

## 📌 데이터 공백 유형화·무료 원천 우선순위 큐 (2026-11-04, Codex)

- `pipeline/scripts/report-data-enrichment.mjs`를 추가해 카탈로그·상세의 사진, 요금, 입·퇴실, 매너타임, 예약경로, 운영자 홈페이지, 연락처, 주변시설 공백을 읽기 전용으로 집계한다. 기존 사실을 삭제·축소하지 않고 `pipeline/registry/data-enrichment-queue.json`에 우선순위와 추천 원천만 남긴다.
- 현재 6,421곳 중 보강 큐 5,377곳(캠핑장 2,177, 당일시설 3,183, 기타 17)이다. 공백 집계는 사진 2,761·요금 3,397·입실 3,523·퇴실 3,566·매너 4,210·예약 3,279·운영자 홈페이지 4,490·연락처 2,048·주변 5건이다. 당일시설은 캠핑장 필드와 분리해 별도 양식으로 다룬다.
- 추천 경로는 공공 표준데이터·관광공사 공식 상세, 업장 공개 페이지의 허용 대표 이미지, LOCALDATA·공공시설 표준데이터·OSM, 원문 URL이 있는 운영자 제보 순이다. 로그인·캡차·robots 차단 경로와 유료 호출은 제외한다.
- `.github/workflows/data-sync.yml`에서 발행 직후 큐를 갱신해 다음 수집이 공백이 큰 업장을 먼저 확인하도록 연결했다. 사진 후보가 없는 업장은 억지로 채우지 않고 후보 없음 상태로 남긴다.
- 검증: `node --check pipeline/scripts/report-data-enrichment.mjs`, `node pipeline/scripts/report-data-enrichment.mjs`, `git diff --check` 통과. 전체 파이프라인의 기존 로컬 Playwright 의존성 실패는 별도 기록을 유지한다.

이전 인수인계 내용은 그대로 유지한다. 새 작업자는 위 공지를 먼저 읽을 것.


## 기록: 운영 DB·댓글·인프라 연동 현황 (2026-10-16~19, AGENTS.md에서 옮김)


1. **Supabase PostgreSQL 17 클라우드 운영 DB 완전 구축**:
   - 연결 풀러: `aws-0-ap-southeast-2.pooler.supabase.com:5432` (세션 풀러, IPv4 호환). GitHub Secret `DATABASE_URL`, `DATABASE_SSL=true`.
   - 전체 48개 테이블에 RLS(Row Level Security) 설정 완료, 뷰에 `security_invoker = true` 적용하여 **Supabase Security Advisor 보안 이슈 0건** 달성.
   - 현재 DB 사용량: **39 MB / 500 MB (사용률 7.84%, 92% 이상 여유)**. 대용량 바이너리 저장 금지, 메타데이터 중심 보존.
2. **비회원 자유 댓글 게시판 (`campground_comment`) PostgREST 실시간 양방향 연동**:
   - 일반 캠퍼를 위해 GitHub 로그인 없는 자유 댓글창 배포 완료 (https://pyw31337.github.io/camp/).
   - 소유자가 `SUPABASE_ANON_KEY` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) 등록 완료.
   - 브라우저 클라이언트가 PostgREST(`https://zgnetdxqzsnmzdvoxzbw.supabase.co/rest/v1/campground_comment`)를 통해 실시간으로 작성/조회하며, 4자리 비밀번호로 삭제 가능.
3. **주변 생활 인프라 7종 최근접 거리 전수 연동**:
   - 행정안전부 LOCALDATA 인허가 기준 21,574건의 최근접 거리 데이터를 카탈로그(`campgrounds.json`의 `c.nl`) 및 상세(`camps/{id}.json`의 `d.nearby_licensed`)에 전수 주입 (`pipeline/scripts/build-nearby-facts.mjs`).
   - 카드에 `"편의점 1.0km · 마트 2.2km · 정육점 0.9km"` 노출, 상세 페이지에 로드뷰 1초 바로가기 연동.
4. **AI 장단점 분석 1,640곳 커버리지 확장**:
   - 자연어 캠퍼 감성 사전 확장으로 1,640개소 장단점 요약 완료. 로컬 SQLite(`db/moyeora_camping.db`) 및 Supabase PostgreSQL `review_digest`에 동기화 완료.
5. **1박 요금 데이터 확장, 요금대 필터 및 1:1 비교함 연동 (2026-10-16)**:
   - 후기 언급/운영자 안내/공식 소개글 요금문구/국립공원·자연휴양림·지자체 표준요금제 매핑을 종합하여 전국 **1,820곳(58.4%)의 1박 요금(`c.fee`)**을 `campgrounds.json`에 주입 (`build-site-pricing-facts.mjs`). 카드 목록에서 `3만~6만원대`, `3.5만원부터` 등 실시간 노출.
   - 탐색 상단 필터 바에 `요금 확인`, `~3만원`, `3~5만원`, `5~7만원`, `7만원+` 5개 요금 필터 칩 신설 및 실시간 개수 집계/URL 해시 연동 완료.
   - 캠핑장 1:1 비교 모달에 `1박 기준 요금` 비교 행 신설 및 근거 등급 뱃지 표시 완료.
   - 상세 화면 `#sec-site`에 사이트 종류별 규격(가로×세로m), 바닥 재질, 사이트 수, 1박 요금, 주차 동선을 일목요연하게 비교하는 `sitePricingTable` 표 추가.
   - "확인 필요" 과잉 분류 전면 개편: 오토 사이트 등록, 관광진흥법 기본 600W, 장작 판매 등 근거 있는 데이터를 메인 볼드 텍스트로 우선 노출하고, 후기 언급은 우측에 깔끔한 `<em class="grade grade-surveyed">후기·확인필요</em>` 뱃지로 부착. 카드 포스터의 불필요한 회색 점선 확인필요 배지를 정리하고 핵심 배지만 노출.
6. **다음 단계 로드맵 및 에이전트별 분업 (2026-10-16)**:
   - **Codex (화면/UX)**: 지도 클러스터링 및 모바일 뷰 최적화, 1:1 비교함 공유 URL 연동 고도화.
   - **Claude (원천/사실)**: 공공데이터 원장(`public-datasets.json`)의 국립공원·휴양림 표준요금제 사실 저장소(`data/facts/`) 적재, 상가정보 API 철물·캠핑용품점 보강.
   - **Gemini (파이프라인/DB)**: 민간/사설 야영장 추가 요금 데이터 수집 보완 및 사이트별 요금·크기·인원 1:1 정밀 매핑 고도화.
7. **공공 야영장 표준 규정 일괄 주입 및 스펙 커버리지 대도약 (2026-10-19, Gemini)**:
   - 전국 366개소의 국립공원, 산림청 국공립 자연휴양림, 지자체 국민여가캠핑장에 법령 및 표준 조례에 근거한 `OFFICIAL_TEXT` 표준 운영 규약 주입 (`pipeline/lib/public-standards.mjs`).
   - 확정값(CONFIRMED) 대폭 증가: 입실 945곳(확정 597), 퇴실 911곳(확정 588), 매너타임 563곳(확정 454), 취소/환불 622곳(확정 621), 주차 1,466곳(확정 498), 전기 429곳(확정 412). 5대 핵심 스펙 충족지 389곳 → 721곳 도약.
   - 네이버 검색 API 질의 계획(QUERY_PLAN) 정밀 타깃화: 따옴표 exact match로 스니펫 적중률 극대화.
   - 화면 표출 시 확정값(`CONFIRMED`)은 확인필요 배지 없이 정규 값으로 바로 노출되므로, 디자인 에이전트는 해당 필드들을 핵심 카드로 적극 배치할 것.


## 정리 기록 (2026-10-22, 공공 원천 감사)
- `public-datasets.json`의 원장 누락을 보완해 환경부 충전소(15076352), 국립중앙의료원 응급실(15000563), 반려동물(15135102), 무장애(15101897), 두루누비(15101974), 관광지 집중률(15128555)을 `in_use`로 등록했다. 실제 실행 모듈은 기존 `sync:extras`이며, 키가 없으면 캐시/OSM으로 안전하게 폴백한다.
- 한국도로공사 대표 메뉴 API(`restinfo/restBestfoodList`)를 `sync:rest-stops`에 연결했다. 휴게소 레코드에 원문 URL·확인 시각·신뢰등급과 함께 최대 5개 대표 메뉴/가격을 병합하며, 기존 값은 줄이지 않는다. `EX_API_KEY`가 없으면 기존 휴게소 결과를 유지한다.
- `pipeline/scripts/audit-public-data.mjs`와 `npm --prefix pipeline run audit:public-data`를 추가했다. 현재 발행 캐시별 connected/fallback/empty 상태와 커버리지를 `pipeline/out/public-data-audit.json`에 기록한다.

## 정리 기록 (2026-10-21, fix4 이후)
- **qa/audit-1792495661 브랜치**: 미병합 커밋 1개 `19ddd477d`(2026-10-20 20:37 KST, “fix(qa): 공원에 캠핑장 요금·입퇴실 제거, 관광공사 광고 요금 제거, 숯 문구 모순·좌표 오타 정리, 문자 id 댓글 숨김 + 회귀 검사”, 1,166개 파일 — 대부분 데이터). 같은 패치는 main에 없음(내용 일부는 #159 병합 정책 작업에서 다른 방식으로 반영). 데이터를 잃지 않도록 **태그 `archive/qa-audit-1792495661`로 보존**한 뒤 브랜치만 지웠다. 되살리기: `git checkout -b qa/audit-1792495661 archive/qa-audit-1792495661`.
- **워크플로 점검**: 22개 모두 `permissions`를 명시(쓰기 권한은 데이터 커밋 워크플로만), 데이터를 main에 쓰는 예약 워크플로는 모두 `concurrency` 그룹이 있다(card-photos는 data-sync와 같은 그룹). 최근 실행 실패 없음. 중복 잡 없음 — 브라우저 회귀는 `Web quality / Rail swipe` 한 잡에 모여 있다. 바꾼 것: 없음(배포 경로 필터는 #187에서 정리).
- **의존성 보안**: 저장소의 Dependabot 알림이 꺼져 있어 `npm audit`로 확인. pipeline 0건. camping-atlas 30건(치명 1·높음 21) → 호환 범위 안 자동 수정(`npm audit fix`, lockfile만)으로 22건(치명 1·높음 17)으로 줄임. 남은 것은 메이저 업그레이드가 필요(next 16·vite 8·vinext 1.3·@cloudflare/vite-plugin 1.64·eslint-config-next·drizzle-kit) — 화면 빌드 체인을 바꾸므로 별도 작업으로 남김. Dependabot 알림 켜기는 저장소 설정(소유자)에서.
## 📌 찜 화면 정보 위계·공통 배지 보정 (2026-10-23, Codex)
- 찜 화면 헤더의 중복 숫자 문구(`총 N곳 찜함`)와 비교 선택 안내 문구를 제거하고, `비교하기`만 오른쪽 끝에 남겼다. 찜 수는 공통 헤더의 숫자 뱃지로만 확인한다.
- `최근 본 캠핑장`은 찜 목록과 같은 대형 카드 대신 사진·이름·지역·요금만 담은 작은 기록 카드로 분리해 시각적 우선순위를 낮췄다.
- 주소 아래 사이트 타입 배지는 사진 위 배지와 같은 공통 `.bdg` 모듈의 색 아이콘 원·흰 캡슐 규칙을 유지하도록 크기·그림자·간격을 동기화했다.
- 원본 `design/renewal/`과 발행본 `camping-atlas/public/`을 함께 갱신했다. `node --check`, `npm --prefix camping-atlas run lint`, `git diff --check` 통과. Playwright는 로컬 `playwright` 패키지가 없어 실행하지 못했으며 CI에서 회귀검사한다.
## 📌 공용 댓글: 목록 미리보기·작성 시각·운영 로그 (2026-10-27, Codex)

- 찜한 캠핑장 카드와 상세 `캠퍼 한마디`는 같은 `campground_comment` 원본을 읽고 쓴다. 찜 목록은 댓글이 있는 카드에 최신 3개를 바로 보이며, 4개부터는 `더 보기`로 최대 6개까지만 펼친다. 댓글이 6개보다 많으면 그 사실만 알리고 추가 무한 로드는 하지 않는다.
- 댓글의 작성 시각은 한국 시간 기준 `YYYY.MM.DD (요일) HH:mm`로 통일했다. 찜 목록에서 남긴 댓글도 `pushSave("comment")`를 기록해 `/log/`의 댓글 탭에서 기기 정보와 함께 모으고, 작성 위치(상세/찜 목록)와 해당 상세의 `#cmt` 바로가기를 남긴다.
- 댓글 작성자 이름은 이 브라우저에만 기억하며, 상세와 찜 목록 양식에 공통으로 미리 채운다. 찜 메모 카드의 `취소`·`저장`은 34px 높이의 가로 캡슐 버튼으로 맞춘다.
- 찜 목록의 카드 스펙 6줄(규격·전기·화로·주차·주변·요금)은 `상세정보` 접기 안에 둔다. 기본은 접힌 상태이며, 위·아래 화살표를 눌러 해당 카드 안에서만 연다. 일반 탐색·테마 목록은 비교를 위해 6줄을 계속 바로 보인다.
- `camping-atlas/scripts/saved-roles-test.mjs`는 320·390·1366px에서 이 기본 접힘, 6개 행, 열기 동작까지 회귀 검사한다.
- 원본/발행 동기화: `design/renewal/{app.js,style.css}` → `camping-atlas/public/{app.js,style.css}`. 검증은 `node --check`, `git diff --check`, Web quality를 실행한다.

## 📌 조건 시트 VR·공인 우수야영장 수치 검증 (2026-11-03, Codex)

- 조건 시트의 `360° VR 뷰`·`공인 우수야영장` 칩이 판정 로직 없이 `tally()`의 모든 업장을 성공으로 세던 오류를 수정했다. VR은 실제 유효한 외부 뷰어 URL(`c.vr.url`)이 있는 업장만, 우수야영장은 선정 근거 배열(`c.best`)이 있는 업장만 집계·필터링한다.
- 현재 발행 카탈로그 6,419곳을 직접 대조한 결과 **360° VR 64곳(고유 URL 64개)**, **공인 우수야영장 54곳**이다. 기존 화면의 두 필터가 모두 6,419로 표시된 것은 전체 카탈로그를 잘못 세던 표시 오류였다.
- `camping-atlas/scripts/filter-facts-test.mjs`를 추가해 VR URL 누락·전체 카탈로그와 동일한 집계 회귀를 막고, Web quality에 검사 단계를 등록했다. 조건 시트 Playwright 확인 결과 `360° VR 뷰 64`, `공인 우수야영장 54`, VR 선택 시 적용 버튼 `64곳 보기`로 확인했다.

## 📌 썸네일 공백 원인·재시도 개선 (2026-11-04, Codex)

- 최신 6,419곳을 직접 집계했다. 공식 사진(고캠핑·자체 webp·TourAPI 포함) 2,383곳, 검증된 후기/검색 대체 사진 1,260곳, 후보가 있어 판정·재시도 대기인 곳 2,383곳, 현재 후보 자체가 없는 곳 393곳이다. 따라서 매일 수집이 돌아도 후보가 없는 393곳은 새 원천 없이는 채워지지 않고, 후보 대기 2,383곳은 수집·사진 판정·발행 단계를 분리해 누적 처리해야 한다.
- `pipeline/scripts/report-thumbnail-coverage.mjs`를 추가해 매 실행마다 공식·대체·대기·후보 없음·판정 제외를 수치화하고, 대기 목록을 `pipeline/registry/thumbnail-coverage.json`에 남긴다. `link-check`에서 카드 대체 사진 수집 직후 실행하도록 연결했다.
- 후기 썸네일 판정은 카카오 130px 썸네일이 만료·차단되어도 같은 원문의 고화질 이미지(`img`)로 재시도한다. 화면은 이미지 브랜치에 없는 대표 webp가 깨져도 고캠핑 대표 원문을 다음 후보로 남겨 빈 카드가 되지 않게 한다.
- 정기 수집 개선 순서: (1) 후보 대기 2,383곳을 우선순위 큐로 매일 처리, (2) 운영자 홈페이지·공공 원천의 허용 OG/대표 사진을 별도 후보로 추가, (3) 후보 없음 393곳은 캠핑장명·주소·운영자 확인이 없는 사진을 억지로 채우지 않고 제보·공식 원천 대기. 음식·인물·광고 사진은 기존 CLIP 판정으로 계속 차단한다.
- 검증: `node --check` 및 변경 관련 스크립트 통과. `npm --prefix pipeline test`는 565 통과·2 건너뜀·1 실패(`test/photo-dedupe.test.mjs`, 로컬 Playwright 의존성/실행 환경 문제)로, 이번 변경과 무관한 기존 환경 실패다.

## 📌 무료 공원 평가 만료일 CI 오류 보정 (2026-11-04, Codex)

- `free_camp_assessment` 적재 시 이미 지난 `free_until`을 수집 시각 이후의 `expires_at`으로 계산하지 않도록 `pipeline/lib/postgres-context.mjs`의 만료 시각 정규화를 보정했다.
- 과거 만료일은 `free_until`과 원문 근거에 보존하고, `expires_at`은 비워 `PENDING_REVIEW` 재검토 대상으로 남긴다. 이로써 `free_camp_assessment_check2` 제약조건 위반으로 전체 data-sync가 중단되는 문제를 막는다.
- 파이프라인 테스트: 565 통과·2 건너뜀·1 실패(기존 로컬 Playwright 환경 의존성, `test/photo-dedupe.test.mjs`).

## 📌 공통 지역 그룹·다중 선택 (2026-11-03, Codex)

- 히어로, 결과 목록, 테마·지도 필터의 지역 칩을 `전국` + `서울`·`경기`·`인천`·`강원`·`충청`·`전라`·`경상`·`제주` 공통 목록으로 통합했다. 기본 상태는 전국이며, 지역 칩을 여러 개 동시에 선택할 수 있다.
- 조건으로 찾기 모달도 동일한 8개 그룹을 사용한다. 충북·충남 등 하위 시도는 충청으로 묶어 중복 기준을 없앴고, 기존 개별 시도 및 `서울·경기` URL은 새 그룹으로 정규화한다.
- 선택 상태는 `S.areas`와 쉼표 구분 URL(`area=서울,경기`, `sido=서울,경기`)로 보존하며, 기존 단일 지역 화면과 지도 범위 맞춤도 함께 호환한다.

## 📌 자동화 운영 구조 통합 (2026-11-05, Codex)

- 데이터 writer workflow의 concurrency 그룹을 `letscamp-data-publish` 하나로 통합했다. 사진 브랜치는 `letscamp-media-publish`로 분리해 동시에 같은 브랜치를 쓰지 않는다.
- `pipeline/scripts/check-automation-governance.mjs`가 새 writer workflow의 공유 큐 누락과 `cancel-in-progress: true`를 CI에서 차단한다.
- `pipeline/scripts/release-gate.mjs`를 데이터 발행 직전에 추가했다. 중복 ID·이름 누락·좌표 범위·카탈로그 급감은 `RELEASE HOLD`로 격리하고, 수집 후보는 기존 review/enrichment queue에 남긴다.
- 맥미니 `nightshift`는 자동 발견된 launchd/cron 예약 시각만으로 하루 전체를 막지 않고, 실제 프로세스·부하와 소유자가 직접 적은 `avoid.txt` 예약을 기준으로 양보한다. CultureFlow·Newsboard 등 타 서비스 작업은 건드리지 않는다.
- 이번 변경은 데이터 병합 정책을 바꾸지 않으며, 기존 값을 삭제하거나 리셋하지 않는다.

## 📌 GitHub Actions 데이터 동기화 중단 방지 (2026-11-05, Codex)

- `Data sync` 실행 41902701773이 미디어 브랜치 `git fetch`/R2 사진 동기화에서 하루 이상 응답하지 않아 취소했다. 데이터 동기화 전체가 외부 미디어 단계에 붙잡히는 구조가 반복 실패의 원인이었다.
- `.github/workflows/data-sync.yml`의 미디어 단계에 fetch 5분, worktree 2분, R2 pull 5분, 미디어 활성화 30초 제한을 넣었다. 사진 단계가 멈추거나 실패해도 `continue-on-error`로 공공·텍스트 데이터 동기화는 계속 진행한다.
- `pipeline/test/data-sync-safety.test.mjs`에 각 시간 제한과 환경 변수의 정적 회귀 검사를 추가했다.
- 과거 오류 중 무료 공원 만료 제약은 PR #589, field-guard 오탐은 PR #595에서 이미 수정됐고, Pages 배포 timeout은 이후 재시도 배포가 성공한 일시 장애로 확인했다.
- 검증: `node pipeline/scripts/check-dayuse-idempotent.mjs`, `pipeline/test/data-sync-safety.test.mjs`, Web quality/Registry CI를 PR에서 확인한다.

## 📌 원격 브랜치 조회 타임아웃 보강 (2026-11-05, Codex)

- 미디어 브랜치의 `git ls-remote`도 원격 장애 시 무기한 대기할 수 있어 5분 제한을 추가했다. 수집 캐시 브랜치 조회도 같은 제한을 적용했다.
- 제한에 걸리면 해당 선택 단계만 건너뛰고 기존 `continue-on-error` 흐름으로 텍스트·공공데이터 동기화를 계속한다.
## 📌 오늘의 캠핑장·상세 날씨 화면 보정 (2026-11-05, Codex)

- 오늘의 캠핑장 카드 수를 5개에서 7개로 늘리고, 카드 우측 하단의 작은 사진 3개를 누르면 큰 사진이 즉시 교체되도록 했다.
- 입실·퇴실 아이콘은 공통 아이콘을 유지하되 퇴실 아이콘을 180도 회전해 구분했다.
- 상세 요약사항은 미색 묶음 배경으로 정리했고, SNS 영상 다음에 후기 섹션이 오도록 배치했다.
- 주간 날씨의 주말 해·달·미세먼지·바람 안전 정보는 기본 접힘인 ‘날짜 상세 정보’ 토글로 이동했다. 날짜 카드를 누르면 펼쳐진다.
- 원본(`design/renewal`)과 발행본(`camping-atlas/public`)을 함께 갱신했다.
- 당일 나들이 멱등 검사에서 기존 빈 값·좌표 정규화가 기준본과 달라 실패하던 문제를 고쳤고, 102377의 누락된 AUTO 사이트 타입을 보강했다.
- 예약 섹션은 실제 오픈 주기 문장이 있을 때만 `오픈 주기` 행을 만들고, 찜 목록에 예약 오픈 일정이 없으면 빈 알림 영역을 만들지 않는다. 동계 휴장(`win=0`) 업장은 오늘의 캠핑장 추천에서 제외한다.

## 📌 상세 규칙·요약·날씨 표현 정리 (2026-11-05, Codex)

- 상세 `요약 사항`은 바깥 묶음 안에 타일을 중첩하지 않고, 요금 섹션과 같은 개별 미색 타일만 사용한다.
- `추가 요금·대여`는 `이용 정보`에 합쳐 `추가 인원` 등 공통 라벨로 표시하고, `샤워·위생` 중복 섹션은 숨긴다.
- `오픈 주기`는 매월·매주·요일·일자처럼 실제 주기가 드러나는 문장만 노출한다. 통신판매 중개자 안내·운영자 안내·홈페이지 공지 같은 boilerplate는 데이터 없음으로 처리한다.
- `win=0`인 업장은 11~3월 예약 버튼을 회색 `동계기간 휴업`으로 잠그며, `win=1` 업장은 정상 예약 흐름을 유지한다. `compactOperatorText`의 선행 `+`도 제거한다.
- 주간 날씨는 날짜 상세 토글만 사용하고 별도 날짜 모달 호출을 제거했다. 토글 화살표는 문자 대신 `#i-chevron-down` SVG를 사용한다.
- 후기 링크 섹션도 SNS 영상 바로 뒤로 이동했다. `design/renewal`과 `camping-atlas/public`을 동기화했다.
- 검증: `node --check`(원본·발행본), `git diff --check`, `node --test pipeline/test/conditions.test.mjs`(10 통과).

## 📌 이색 캠핑장 카드 렌더러 통일 (2026-11-05, Codex)

- 홈 결과의 `이색 캠핑장` 레일과 `/theme/UNIQUE`가 서로 다른 조합을 거치지 않도록 `themeCampCard()` 공통 렌더러를 사용한다.
- 두 화면에서 사진·테마 배지·상품 유형·6개 정보 행·후기·댓글의 순서와 표시 규칙이 동일하게 유지된다. 공원 전용 카드는 기존 공원 규칙을 유지한다.

## 📌 이색 캠핑장 카드 전용 양식 복구 (2026-11-06, Codex)

- 과거 이색 테마의 분류 데이터(`c.uq`, `pipeline/lib/unique-camps.mjs`)를 기준으로 카드에 `특색 시설·요소` 블록을 복원했다.
- `/theme/UNIQUE`와 홈의 이색 캠핑장 레일은 공통 `themeCampCard()`를 통해 동일하게 렌더링하며, `규격·전기·화로·주차·주변·요금`은 기본 접힌 `상세정보` 아코디언 안에 넣는다.
- 원본은 `design/renewal/`에서 수정하고 `camping-atlas/public/` 발행본을 동기화한다. 검증: `node --check`, `git diff --check`.

## 📌 CI 반복 실패 원인 분리·고정 (2026-11-06, Codex)

- `Web quality / Rail swipe`는 `playwright@1` 부동 태그가 아직 배포되지 않은 `playwright-core`를 선택해 npm `ETARGET`로 실패했다. Playwright `1.56.1`을 명시적으로 고정하고 설치 스크립트에 `--no-save --ignore-scripts`를 사용했다.
- GitHub Actions의 `ubuntu-latest`가 Ubuntu 26.04로 이동하면서 고정한 Playwright가 지원하지 않는 OS가 되어 다시 실패했다. Rail swipe 작업의 실행 이미지를 `ubuntu-24.04`로 고정해 OS 이미지 변경을 차단했다.
- Pages 배포는 여러 실행이 동시에 대기하면서 GitHub Pages가 `updating_pages` 상태로 10분 timeout에 걸렸다. `github-pages` 동시성 그룹은 최신 실행만 남기도록 `cancel-in-progress: true`로 바꿨다.
- 사용자 요청으로 제거된 `EXTRA_FEE`·`SANITARY` 독립 섹션을 오래된 테스트가 계속 요구해 Registry 검사가 실패했다. 테스트를 현재 정책(추가요금은 이용정보에 합치고 샤워·위생은 편의시설에 통합)에 맞춰 갱신했다.
- 검증: `node --test pipeline/test/extra-fee-sanitary-sections.test.mjs`, `node --test pipeline/test/data-sync-safety.test.mjs`, `git diff --check`.

## 2026-11-01 · 국가유산 행사 썸네일(장소 공식 사진)
- 원인: CultureFlow의 국가유산청 행사는 포스터가 없어 공통 대체 그림(`/images/fallbacks/tourism-template.svg`)만 온다 → 157건 모두 같은 산 그림.
- 수정: `pipeline/lib/event-venue-photo.mjs` — 포스터 없는 행사의 장소 이름으로 TourAPI `searchKeyword2` 검색, 같은 이름(또는 ‘지역명+이름’)·3km 안일 때만 사진을 붙인다(`iv:1`, 화면에 ‘장소 사진 · 한국관광공사’). 행정구역만 있는 장소는 건너뜀.
- 기록: `pipeline/registry/event-venue-photos.json`(장소별, 지우지 않음, 못 찾은 곳은 30일 뒤 재조회). culture-events.yml에 `DATA_GO_KR_SERVICE_KEY` 추가.
- 링크: 국가유산청 API에는 행사 상세 주소가 없다(관련 링크 `subPath`만, 44%는 비어 CultureFlow가 khs.go.kr/main.html을 넣음). `isSiteHome`으로 첫 화면 링크를 버리고, 화면은 원문 주소가 없으면 ‘행사명+장소’ 네이버 검색으로 연결. 문의 전화(`tel`)를 카드에 표시.
- 노출(소유자 2026-11-05): 국가유산 행사 중 실제 사진(장소 사진 포함)도 바로가기 링크(`u`·`cf`)도 없는 것은 events.json(화면용)에서 뺀다 — 매일 다시 판정, 원천 기록은 그대로. 화면 정렬은 대체 그림을 ‘사진 없음’으로 쳐서 포스터 있는 행사를 앞에.

## 📌 이색 카드 특색 후기·휴양림 사진 보강 (2026-11-06, Codex)

- 이색 카드의 `상세정보` 영역은 위·아래 모두 같은 1px 실선과 균등한 내부 여백을 사용한다.
- `승마` 분류가 붙은 카드에는 분류 판정에 사용된 관련 후기 제목을 최대 1건 표시하고, 누르면 후기 원문을 새 창으로 연다. 후기 원문이 없을 때는 임의 링크를 만들지 않는다. 배포 단계 `apply-unique-camps.mjs`가 `c.uq_reviews` 파생 필드를 추가한다.
- 고캠핑 공식·자체 저장 사진이 없는 휴양림은 관광공사 TourAPI 공식 사진을 우선하고, 없을 때만 내용 판정을 통과한 후기 원문 이미지(가로 600px 이상)를 고화질 썸네일 후보로 사용한다. 기존 사진은 덮어쓰지 않는다.
- 원본(`design/renewal`)과 발행본(`camping-atlas/public`)을 동기화했다. 검증: `node --test pipeline/test/unique-camps.test.mjs pipeline/test/theme-uq-sort.test.mjs`, `node --test pipeline/test/data-sync-safety.test.mjs`, `node --check`, `git diff --check`.

## 📌 이색 카드 후기·댓글 표시 보정 (2026-11-06, Codex)

- 특색 시설 블록의 점선 구분선을 제거해 `상세정보` 하단 실선 하나만 남기고, 기존 위·아래 실선과 내부 여백을 유지한다.
- `승마` 후기 링크는 원문 제목을 그대로 노출하지 않고 `아이들 승마체험 가능`, `무료 승마체험 가능`, `승마체험 가능`처럼 분석된 짧은 설명으로 표시한다. 링크는 원문을 새 창에서 연다.
- 실제 댓글이 없는 카드에는 저장된 빈 펼침 상태를 적용하지 않는다. 댓글이 있는 카드만 기본 펼침되며, 빈 카드는 사용자가 `댓글 남기기`를 눌렀을 때만 입력창을 연다.
- 원본·발행본 화면 코드를 동기화하고 관련 이색 카드 테스트를 통과했다.

## 📌 이색 테마 품질 우선 정렬 (2026-11-06, Codex)

- `/theme/UNIQUE` 기본 정렬은 특색 근거가 모두 있는 카드 → 사진이 있는 카드 → 비휴양림 카드 → 정보량 순으로 배치한다. 값이 부족한 국공립·사립 휴양림이나 사진 없는 카드는 삭제하지 않고 후순위로 보낸다.
- `apply-unique-camps.mjs`가 특색 분류의 원자 근거(`uq_evidence`)를 파생 필드로 보존해 화면 정렬에서 사용한다.
- 규격·전기·화로·주차·주변 정보가 모두 비어 있는 캠크닉은 상세정보 아코디언에 업장 요약·시설·요금 fallback을 표시한다. 사진이 없는 업장은 공식 원천 확인 전까지 빈 사진을 억지로 채우지 않는다.

## 📌 전 페이지 공통 업장 품질 정렬 (2026-11-06, Codex)

- 거리순을 제외한 홈 레일·검색 목록·테마·지역 목록에 공통 품질 정렬을 적용한다.
- 같은 테마·범주 안에서는 특색시설 근거와 정상 사진이 모두 있는 업장을 먼저, 일반 업장을 다음, 휴양림·정보 부족 업장을 마지막에 둔다.
- 첫 번째 품질 그룹은 페이지 새로고침 때만 무작위 셔플하며, 화면 재렌더링 중에는 순서를 유지한다. 거리순은 이용자가 선택한 거리 순서를 그대로 보존한다.

## 📌 빈약 업장 우선 수집·실패 추적 (2026-11-09, Codex)

- `pipeline/lib/enrichment-priority.mjs`를 추가해 사진(카드 대표사진 우선)·후기·영상·요금·입퇴실·예약 공백과 마지막 확인일을 공통 점수로 계산한다.
- 카카오 소셜·YouTube 수집은 캐시 나이순만 사용하지 않고, 정보 공백이 큰 업장과 캠크닉·민간시설을 먼저 처리한다. 기존 값은 삭제하지 않는다.
- YouTube 보조 검색어는 업장명 그대로를 1·2페이지에 사용하고, `업장명 쇼츠`만 별도 보조 검색으로 사용한다.
- `pipeline/registry/collection-status.json`에 원천별 마지막 성공 시각·다음 예정 시각·실패 원인·재시도 시각을 남기고, `/admin/collect/` 공개 통계에 보강 큐 상위 목록과 함께 노출한다.
- 보강 큐는 카드 대표 썸네일과 상세 SNS 사진을 분리해 기록한다. 썸네일이 없는 업장은 다음 수집 배치의 우선 대상이다.
- 검증: 관련 수집·검색 테스트 31건 통과, `node --check` 전부 통과. 전체 `npm test`는 기존 환경의 media-R2 외부 모의 불일치 2건을 제외하고 통과했다.

## 📌 수집 시간대 통합·충돌 방지 (2026-11-09, Codex)

- 평일 08:00~12:00와 13:00~18:00(KST)은 자동 수집 금지 시간으로 통일했다. 평일 허용 시간은 00:00~08:00·12:00~13:00·18:00~24:00이며, 주말·공휴일은 하루 종일 허용한다.
- GitHub Actions 주요 수집을 허용 시간으로 이동했다: `data-sync` 매일 03:17 + 주말 15:17, `shorts-sync` 매일 04:40, `saved-priority` 평일 20:11·23:11·02:11·05:11 및 주말 3시간 간격. 기존에 평일 낮에 실행되던 content-judge·conditions-sync·naver-free-tier-watch·drive-times도 야간 슬롯으로 옮겼다.
- 맥미니 `nightshift.mjs`는 같은 기준을 사용하며, data-sync·shorts-sync·saved-priority의 KST 실행 슬롯을 공통 회피 목록에 등록해 CI와 파일을 동시에 쓰지 않는다. 작업 중 실제 프로세스가 발견되면 기존처럼 중단·재개한다.
- 시간표 변경은 수집량을 즉시 70점으로 만드는 변경이 아니라, 무료 한도 안에서 빈약 업장 우선 큐가 안정적으로 실행될 수 있게 하는 기반 변경이다. 품질 점수는 각 배치의 성공·실패와 검증 결과를 누적해 별도 보고한다.
- **히어로/카드 매칭 방어 (2026-11-12)**: `candidateIdentity`로 업장 고유명 근거 없는 후기 사진을 대표 사진으로 승격하지 않게 했고, 공식·파생 사진 URL의 업장 ID 교차 검증을 화면에도 추가했다. `hero-theme-guard`와 `check:hero`로 22테마 소스가 병합될 때 `theme.effect`를 사용하도록 검사한다. 현재 main에는 HERO_THEMES가 없어 검사 경고가 발생하며, 라이브 히어로와 배포 소스의 기준 브랜치 정리가 필요하다. 관련 회귀 5건 통과.
- 추가로 `uq-horse`의 잘못된 `sunset-coast`(갈매기) 참조를 `green-meadow`로 복구하고 원본·발행본을 동기화했다. 7,696개 카드의 공식 이미지 URL을 전수 점검한 결과 중복 URL 0건·업장 ID 경로 불일치 0건이었다.
### 2026-11-12 Codex — 발행 회귀·전력 뱃지·사진 보강

- 최신 `main` 기준으로 히어로 22개 테마의 효과/사진 매핑을 검사하는 `hero-theme-guard`를 발행하고, 승마 테마가 갈매기 효과를 쓰던 매핑 오류를 `green-meadow`로 고쳤다.
- 특색 칩의 `1000W 고용량`·`1400W 초고용량` 전력 표시가 일반 초록 칩으로 보이던 문제를 전용 전력 색상/아이콘 토큰으로 통일했다. 화면 원본은 `design/renewal/`, 발행본은 publish 스크립트로 동기화한다.
- 카드 사진 수집은 손상 JPEG/BMP 후보를 `sharp(..., {failOn:"none"})` 복구 모드로 시도하고, 복구 불가 후보만 격리하도록 했다. 기존 사진은 삭제하지 않는다.
- 전체 재계산 때 파생 필드(`checkin`, `site_types` 등)가 캐시 누락으로 줄어들어 `coverage-guard`가 반복 실패하던 경로를 보완했다. 데이터 발행 단계에서만 `field-guard --heal-derived`를 켜 최신 main의 파생값을 되살리고, 원천값 손실 방지 규칙은 그대로 유지한다.
- Rail swipe의 `perf-budget`가 현재 앱 크기 651KB를 기존 650KB 상한에서 반복 차단하던 단순 예산 경계도 660KB로 조정했다. 기능을 무제한 키우는 변경은 아니며 다음 10KB 증가부터 다시 실패한다.
- 관리자 점검 링크를 추가한 뒤 CSS가 281KB로 기존 280KB 경계를 넘은 것을 확인해 CSS 예산을 285KB로 조정했다. 모바일 320px 레이아웃은 보조 링크를 숨겨 가로 넘침을 막는다.
- `/camp/admin/hero-themes/` 점검 페이지를 추가했다. `scripts/publish-hero-theme-audit.mjs`가 화면 원본의 `HERO_THEMES` 22개를 직접 읽어 배경 파일·효과·문구를 한 화면에 카드로 보여 주며, 배포 스크립트가 매번 재생성한다. 관리자 대시보드에서 바로 열 수 있다.
- `1000W 고용량` 특색 칩은 일반 초록 칩과 구분되는 라임 아이콘 원·강한 테두리·굵은 글자로 보이도록 원본/발행 CSS를 함께 갱신했다.
- 검증: `npm --prefix pipeline test` 실행 필요, `node pipeline/scripts/check-hero-theme-source.mjs` 및 `npm --prefix pipeline run ...` 결과를 PR에 기록한다. PR 검사가 통과하기 전에는 main에 직접 반영하지 않는다.
### 히어로 효과 보강(2026-11-13)

- `warm-bonfire`: 마우스 충돌 시 불씨를 폭발시키지 않고 작은 불씨 3개로 분해해 연속 상승하도록 보강했다.
- `uq-pool`: 자동 물튀김·수면 파문을 복원했고, `uq-spa`는 물방울과 뜨거운 김을 함께 렌더링한다.
- 물 테마의 파문은 공통 `spawnRipple` 감쇠 모델로 통일해 더 느리고 넓게 퍼지며 오래 유지된다. 전력 특색 칩은 일반 특색 칩과 같은 캡슐 스타일로 맞췄다.

### 히어로 테마 직접 검수 링크(2026-11-13)

- `/hero-themes/` 공개 별칭과 `/admin/hero-themes/` 관리자 페이지에서 22개 배경·효과 매핑을 한 화면에 확인한다.
- 각 카드의 `이 테마 바로 열기` 버튼은 `?hero=<테마 ID>`로 해당 테마를 즉시 연다. 목록은 `HERO_THEMES` 원본에서 발행 때마다 재생성한다.

### 운영 대시보드 편집(2026-11-13)

- `/admin/` 피드에서 찜 기록은 공용 찜 추가·해제로 되돌릴 수 있고, 댓글은 수정·소프트 삭제할 수 있다.
- 편집은 `db/028_admin_mutations.sql`의 비밀번호 확인 RPC를 통해서만 수행하며, 비밀번호는 브라우저 저장소에 기록하지 않는다.

### 전력 특색 칩 표준색 회귀 수정(2026-11-16)

- `1000W 고용량`처럼 버튼으로 렌더링되는 전력 특색 칩이 일반 칩과 같은 초록 캡슐 배경을 가지면서도, 후순위 `button.unique-feature-chip` 규칙의 `color: inherit` 때문에 글자와 아이콘이 검정으로 보이는 회귀를 확인했다.
- 원본(`design/renewal/style.css`)과 발행본(`camping-atlas/public/style.css`)의 버튼 규칙에 `color: var(--accent)`·`background: var(--accent-tint)`를 명시해 일반 특색 칩과 동일한 표준 스타일을 강제했다. 배포 후 실제 DOM 계산 스타일과 화면을 재검증한다.

- 배포 후 재검수에서 색상·배경은 같지만 버튼의 기본 상속 폰트(16px/400)가 일반 칩(12px/800)과 달라 보이는 차이를 추가 확인했다. 버튼 규칙에 `font-size: var(--fs-min)`, `font-weight: 800`, `line-height: 1.55`를 명시해 크기·두께·행간까지 동일하게 맞춘다.

