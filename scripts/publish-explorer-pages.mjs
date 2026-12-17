// 전국 캠핑장 탐색 화면을 GitHub Pages(https://pyw31337.github.io/camp/)로 발행할 파일을 만든다.
// camping-atlas/public/ 및 camping-atlas/public/explore/ 아래에 index.html + data/*.json을 쓰면 Pages 빌드가 그대로 포함한다.
// 사용: (pipeline) npm run build:explore → node scripts/publish-explorer-pages.mjs
// KAKAO_JS_KEY: 브라우저에 노출되는 지도 키(카카오 개발자 콘솔의 도메인 제한으로 보호). 없으면 지도 없이 목록만.
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const dataDir = `${root}pipeline/out/explore`;

// --shell-only <dir>: 데이터는 그대로 두고 화면(index.html)만 최신 디자인으로 다시 쓴다(배포 때 화면 변경을 바로 반영).
const shellIdx = process.argv.indexOf("--shell-only");
const rawTarget = shellIdx > 0 ? (process.argv[shellIdx + 1] ?? `${root}camping-atlas/dist/client/explore/`).replace(/\/?$/, "/") : null;

// out: explore 디렉토리 (camping-atlas/dist/client/explore/ 또는 camping-atlas/public/explore/)
// rootOut: 루트 디렉토리 (camping-atlas/dist/client/ 또는 camping-atlas/public/)
let out, rootOut;
if (rawTarget) {
  if (rawTarget.endsWith("/explore/")) {
    out = rawTarget;
    rootOut = rawTarget.slice(0, -"/explore/".length + 1);
  } else {
    rootOut = rawTarget;
    out = `${rawTarget}explore/`;
  }
} else {
  rootOut = `${root}camping-atlas/public/`;
  out = `${root}camping-atlas/public/explore/`;
}

if (!rawTarget && !existsSync(`${dataDir}/campgrounds.json`)) {
  console.log("::warning title=탐색 화면 발행 건너뜀::pipeline/out/explore가 없습니다(npm run build:explore 먼저).");
  process.exit(0);
}
if (rawTarget && !existsSync(`${out}data/campgrounds.json`) && !existsSync(`${rootOut}explore/data/campgrounds.json`)) {
  console.log("::notice::탐색 데이터가 아직 없어 화면만 갱신하지 않습니다.");
  process.exit(0);
}

if (!rawTarget) {
  // explore/ 를 통째로 지우고 다시 만들되, **다른 작업이 만드는 파일은 보존**한다(docs/DATA_MERGE_POLICY.md: 지우지 않는다).
  // 2026-12-15~16 Data sync가 이 파일들을 지운 커밋을 만들어, 매일 갱신되는 drive/ 와 착지(rebase) 충돌로 연속 실패했다.
  //  - data/drive/                 내비 이동시간(drive-times.yml)
  //  - data/takedowns.json         승인된 내리기 요청(operator-submissions.yml)
  //  - data/operator-verified.json 운영자 확인 배지(operator-submissions.yml)
  //  - data/vacancy.json           빈자리(thankq.yml) — 아래에서 design/renewal 원본이 있으면 그것으로 덮어쓴다
  const KEEP = ["data/drive", "data/takedowns.json", "data/operator-verified.json", "data/vacancy.json"];
  const keepTmp = await mkdtemp(join(tmpdir(), "explore-keep-"));
  const kept = [];
  for (const k of KEEP) {
    if (existsSync(`${out}${k}`)) { await cp(`${out}${k}`, join(keepTmp, k), { recursive: true }); kept.push(k); }
  }
  await rm(out, { recursive: true, force: true });
  await mkdir(`${out}data`, { recursive: true });
  for (const k of kept) await cp(join(keepTmp, k), `${out}${k}`, { recursive: true });
  await rm(keepTmp, { recursive: true, force: true });
  if (kept.length) console.log(`다른 작업이 만든 파일 보존: ${kept.join(", ")}`);
}

const kakaoKey = (process.env.KAKAO_JS_KEY ?? "").replace(/[^A-Za-z0-9]/g, "");
const supabaseUrl = process.env.SUPABASE_URL || "https://zgnetdxqzsnmzdvoxzbw.supabase.co";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

// 원본(HTML·CSS·JS)은 design/renewal 하나만 관리하며, 여기서는 경로별 산출물만 만든다.
const [renewalIndex, shellCss, renewalCss, renewalApp, tasteCss, tasteJs] = await Promise.all([
  readFile(`${root}design/renewal/index.html`, "utf8"),
  readFile(`${root}design/renewal/shell.css`, "utf8"),
  readFile(`${root}design/renewal/style.css`, "utf8"),
  readFile(`${root}design/renewal/app.js`, "utf8"),
  // 내 취향 화면(찜한 캠핑장 분석·추천) — app.js 라우터가 window.CampTaste 를 부른다
  readFile(`${root}design/renewal/taste.css`, "utf8"),
  readFile(`${root}design/renewal/taste.js`, "utf8"),
]);
// Pages CDN/PWA가 이전 CSS·JS를 계속 잡고 있어 루트에 구 UI가 남는 일을 막는다.
// 내용이 바뀔 때만 URL이 바뀌므로 캐시 효율도 유지한다.
const shellVersion = createHash("sha256").update(shellCss).update(renewalCss).update(renewalApp).update(tasteCss).update(tasteJs).digest("hex").slice(0, 12);
const versionedShell = (html) => html
  .replace('href="./shell.css"', `href="./shell.css?v=${shellVersion}"`)
  .replace('href="./style.css"', `href="./style.css?v=${shellVersion}"`)
  .replace('href="./taste.css"', `href="./taste.css?v=${shellVersion}"`)
  .replace('src="./taste.js"', `src="./taste.js?v=${shellVersion}"`)
  .replace('src="./app.js"', `src="./app.js?v=${shellVersion}"`);

// 1. 루트 메인 화면(https://pyw31337.github.io/camp/): 어떤 리다이렉트도 없이 즉시 열리는 메인 앱 셸
// 성능(2026-12-13): 첫 화면은 요약(explore/data/home.json, scripts/split-catalog.mjs 생성)만 app.js가 받는다.
// 16MB 목록(campgrounds.lite.json)·사진(photos.json)은 첫 페인트 뒤 필요할 때 받으므로 미리 받지 않는다(첫 진입 병목 제거).
// 고캠핑 사진 호스트만 미리 연결해 둔다.
const rootPreload = `<link rel="preconnect" href="https://gocamping.or.kr">`;
const rootIndex = versionedShell(renewalIndex).replace(
  "</head>",
  `${rootPreload}<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="kakao-js-key" content="${kakaoKey}"><meta name="supabase-url" content="${supabaseUrl}"><meta name="supabase-anon-key" content="${supabaseAnonKey}"></head>`
);
const rootCss = renewalCss.replaceAll('url("../images/', 'url("./images/');
await mkdir(rootOut, { recursive: true });
await writeFile(`${rootOut}index.html`, rootIndex);
await writeFile(`${rootOut}style.css`, rootCss);
await writeFile(`${rootOut}shell.css`, shellCss);
await writeFile(`${rootOut}app.js`, renewalApp);
await writeFile(`${rootOut}taste.css`, tasteCss);
await writeFile(`${rootOut}taste.js`, tasteJs);

// 1-1. 공통 틀(헤더·푸터·하단 탭)을 앱 밖 쪽(/log/)에도 그대로 넣는다. 원본은 design/renewal/index.html의 shell:* 표시 사이 하나뿐.
const shellPart = (name) => {
  const m = renewalIndex.match(new RegExp(`<!-- ${name}[^>]*-->([\\s\\S]*?)<!-- /${name} -->`));
  if (!m) throw new Error(`design/renewal/index.html에 ${name} 표시가 없습니다`);
  return m[1].trim();
};
const shellIcons = () => {
  const ids = ["i-tent", "i-search", "i-map", "i-themes", "i-compare", "i-heart"];
  const syms = ids.map((id) => renewalIndex.match(new RegExp(`<symbol id="${id}"[\\s\\S]*?</symbol>`))?.[0] ?? "").join("");
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${syms.replaceAll('id="', 'id="shell-')}</defs></svg>`;
};
const SHELL_PAGES = [["admin/index.html", "../"], ["admin/collect/index.html", "../../"], ["log/index.html", "../"]];
for (const [rel, up] of SHELL_PAGES) {
  const f = `${rootOut}${rel}`;
  if (!existsSync(f)) continue;
  const fix = (h) => h.replaceAll('href="./', `href="${up}`).replaceAll('href="#i-', 'href="#shell-i-');
  let html = await readFile(f, "utf8");
  for (const name of ["shell:header", "shell:footer", "shell:tabbar"]) {
    html = html.replace(new RegExp(`<!-- ${name} -->[\\s\\S]*?<!-- /${name} -->`), `<!-- ${name} -->\n${fix(shellPart(name))}\n<!-- /${name} -->`);
  }
  html = html.replace(/<!-- shell:icons -->[\s\S]*?<!-- \/shell:icons -->/, `<!-- shell:icons -->\n${shellIcons()}\n<!-- /shell:icons -->`);
  html = html.replace(/href="((?:\.\.\/)+)shell\.css(\?v=[^"]*)?"/, (_, ups) => `href="${ups}shell.css?v=${shellVersion}"`);
  await writeFile(f, html);
}

// 2. 앱 밖 정적 페이지는 모두 같은 ‘경로 넘김’ 페이지다(2026-10-21 해시 주소 제거).
// 자기 경로(/camp/map, /camp/explore/c/1 …)를 ?p= 로 앱 루트에 넘기면 app.js가 원래 경로로 되돌리고(legacyRoute로 옛 주소 보정) 화면을 그린다.
// GitHub Pages는 서버 리라이트가 없어서 이 방식(404.html 포함)을 쓴다. 검색·공유 미리보기용 메타는 place/{id}/ 페이지에 따로 넣는다.
const STUB_JS = `<script>(function(){var B=location.pathname.indexOf("/camp/")===0?"/camp/":"/";var p=location.pathname.slice(B.length).replace(/index\\.html$/,"").replace(/\\/+$/,"");location.replace(B+"?p="+encodeURIComponent(p)+(location.search?"&q="+encodeURIComponent(location.search.slice(1)):"")+location.hash);})();</script>`;
const stubPage = (title, extraHead = "") => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${title}</title><meta name="robots" content="noindex">${extraHead}${STUB_JS}</head><body><p><a href="/camp/">렛츠 캠핑으로 가기</a></p></body></html>`;
const exploreIndex = stubPage("렛츠 캠핑");
await mkdir(out, { recursive: true });
await writeFile(`${out}index.html`, exploreIndex);
// 앱 복사본(explore/app.js·style.css, renewal/)은 더 쓰지 않는다 — 앱은 루트 하나뿐.
await rm(`${out}app.js`, { force: true }); await rm(`${out}style.css`, { force: true });
await cp(`${root}design/renewal/data/photos.json`, `${rootOut}data/photos.json`);
if (existsSync(`${root}design/renewal/data/vacancy.json`)) {
  await cp(`${root}design/renewal/data/vacancy.json`, `${rootOut}data/vacancy.json`);
}
await mkdir(`${out}data`, { recursive: true });
await cp(`${root}design/renewal/data/photos.json`, `${out}data/photos.json`);
if (existsSync(`${root}design/renewal/data/vacancy.json`)) {
  await cp(`${root}design/renewal/data/vacancy.json`, `${out}data/vacancy.json`);
}

// 중복 제거된 공식 카드 사진 색인이 있으면 대상 경로에 동기화
const dedupedCards = `${root}pipeline/registry/cards-deduped.json`;
if (existsSync(dedupedCards)) {
  for (const dir of [rootOut, out]) {
    const dst = `${dir}media/cards/index.json`;
    await mkdir(dirname(dst), { recursive: true });
    await cp(dedupedCards, dst);
  }
}

// 상품(사이트 유형)별 사진 색인(pipeline/scripts/bake-site-photos.mjs) — 카드 미니 레일·사이트 칸이 media/sites/index.json으로 읽는다.
const siteIndex = `${root}pipeline/registry/site-photos-index.json`;
if (existsSync(siteIndex)) {
  for (const dir of [rootOut, out]) {
    const dst = `${dir}media/sites/index.json`;
    await mkdir(dirname(dst), { recursive: true });
    await cp(siteIndex, dst);
  }
}

// 브랜드 자산(파비콘, PWA 아이콘, 오픈그래프 배너 이미지, 테마/히어로 사진)을 대상 디렉토리에 동기화
const copyBrandImages = async (destDir) => {
  const imgDest = `${destDir}images/`;
  await mkdir(imgDest, { recursive: true });
  const srcImages = `${root}camping-atlas/public/images`;
  if (existsSync(srcImages) && resolve(srcImages) !== resolve(imgDest.replace(/\/$/, ""))) {
    await cp(srcImages, imgDest, { recursive: true });
  }
  for (const f of ["favicon.svg", "favicon.png", "manifest.webmanifest", "robots.txt"]) {
    const src = existsSync(`${root}design/renewal/${f}`) ? `${root}design/renewal/${f}` : `${root}camping-atlas/public/${f}`;
    const dst = `${destDir}${f}`;
    if (existsSync(src) && resolve(src) !== resolve(dst)) await cp(src, dst);
  }
};
await copyBrandImages(rootOut);
await copyBrandImages(out);

// 히어로 22개 테마의 배경·효과 매핑을 운영자가 한 화면에서 검수할 수 있는 페이지.
// design/renewal/app.js의 HERO_THEMES를 직접 읽어 생성하므로 수동 복사본이 생기지 않는다.
// shell-only 대상이 dist/client여도 점검 페이지가 같은 발행 루트에 생성되도록 전달한다.
process.env.HERO_AUDIT_DIR = `${rootOut}admin/hero-themes`;
await import(new URL("./publish-hero-theme-audit.mjs", import.meta.url));
// 운영 경로를 모르는 이용자도 바로 열 수 있도록 /hero-themes/ 공개 별칭을 함께 발행한다.
// 관리 점검판의 상대 경로를 공개 별칭 위치에 맞춰 조정하되, 테마 데이터는 같은 생성 결과를 쓴다.
const heroAuditAdmin = `${rootOut}admin/hero-themes/index.html`;
const heroAuditPublic = `${rootOut}hero-themes/index.html`;
if (existsSync(heroAuditAdmin)) {
  await mkdir(`${rootOut}hero-themes`, { recursive: true });
  const auditHtml = await readFile(heroAuditAdmin, "utf8");
  await writeFile(heroAuditPublic, auditHtml.replaceAll("../../images/hero/", "../images/hero/").replaceAll("../../?hero=", "../?hero=").replaceAll("../../../?hero=", "../?hero="));
}

// 화면 경로(새로고침·북마크용)와 옛 보조 주소(guide·openings·vision·passport·collections·renewal)는 모두 같은 넘김 페이지.
// 넘김 뒤 앱이 옛 주소를 새 화면으로 보정한다(openings → theme/OPEN 등). 404.html도 같은 페이지라 모르는 경로·옛 공유 링크(/explore/c/1)도 살아난다.
const themesBlock = renewalApp.slice(renewalApp.indexOf("const THEMES = ["), renewalApp.indexOf("];", renewalApp.indexOf("const THEMES = [")));
const THEME_KEYS = [...themesBlock.matchAll(/^  \["([A-Z_]+)", /gm)].map((m) => m[1]);
const ROUTE_STUBS = ["list", "map", "themes", "compare", "saved", "saves-log", "taste", "alerts", ...["ALL", "OPEN", "REVIEWS", ...THEME_KEYS].map((k) => `theme/${k}`),
  "guide", "openings", "vision", "passport", "collections", "renewal"];
const writeUtilityPages = async (baseDir) => {
  for (const r of ROUTE_STUBS) {
    await rm(`${baseDir}${r}`, { recursive: true, force: true });
    await mkdir(`${baseDir}${r}`, { recursive: true });
    await writeFile(`${baseDir}${r}/index.html`, stubPage("렛츠 캠핑"));
  }
  await writeFile(`${baseDir}404.html`, stubPage("렛츠 캠핑"));
};
await writeUtilityPages(rootOut);
// 예전 explore/ 아래 보조 주소·공유 페이지(explore/c/)는 지운다. 404.html이 explore/c/{id} → place/{id}로 보낸다.
for (const d of ["c", "themes", "openings", "guide", "vision", "passport", "collections"]) await rm(`${out}${d}`, { recursive: true, force: true });

// 3. 공유 미리보기(카카오톡·페이스북·X 등): 캠핑장마다 place/{id}/index.html 에 Open Graph·트위터 카드·canonical을 넣는다.
// 크롤러는 JS를 돌리지 않으므로 이 정적 메타를 읽고, 사람은 넘김 스크립트로 앱의 같은 주소(/camp/place/{id})를 본다(meta refresh는 쓰지 않음).
const SITE = (process.env.SITE_URL ?? "https://pyw31337.github.io/camp/").replace(/\/?$/, "/");
const OG_IMAGE = `${SITE}images/og-image.jpg?v=20261023`;
const attr = (v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const placeSource = [`${rootOut}explore/data/campgrounds.json`, `${dataDir}/campgrounds.json`].find((f) => existsSync(f));
if (placeSource) {
  const raw = JSON.parse(await readFile(placeSource, "utf8"));
  const list = Array.isArray(raw) ? raw : raw.camps ?? [];
  const photoFile = [`${rootOut}data/photos.json`, `${root}design/renewal/data/photos.json`].find((f) => existsSync(f));
  const photos = photoFile ? JSON.parse(await readFile(photoFile, "utf8")) : {};
  const https = (u) => String(u ?? "").replace(/^http:\/\//, "https://");
  const imageOf = (c) => {
    const p = photos[c.id] ?? [];
    // 고캠핑 720px 대표 사진(jpg·약 100KB)을 먼저 — 카카오 스크래퍼가 webp·수 MB 원본을 놓칠 수 있어서.
    if (/gocamping\.or\.kr\/upload/.test(c.img ?? "")) return https(c.img);
    const full = p.find((u) => /^https?:\/\/gocamping\.or\.kr\/upload\/camp\/\d+\/[^/]+\.(jpe?g|png)$/i.test(u));
    if (full) return https(full);
    const media = p.find((u) => String(u).startsWith("media/")) ?? (c.ph ? `media/${c.ph}` : "");
    // 사진 파일 저장소(R2, MEDIA_PUBLIC_BASE)가 있으면 그 주소로 — 없으면 Pages의 /media/
    if (media) return (process.env.MEDIA_PUBLIC_BASE ? process.env.MEDIA_PUBLIC_BASE.replace(/\/?$/, "/") + media.slice(6) : SITE + media).replace(/-t\.webp$/, "-l.webp");
    return OG_IMAGE;
  };
  const typesOf = (c) => (Array.isArray(c.types) ? c.types : String(c.types ?? "").match(/[가-힣A-Za-z]+/g) ?? []).map((t) => t.replace(/야영장$/, "").replace(/^자동차$/, "오토").replace(/^카라반$/, "카라반").replace(/^글램핑$/, "글램핑")).filter(Boolean);
  const feeOf = (c) => (typeof c.fee === "object" ? c.fee?.text : String(c.fee ?? "").match(/'text': '([^']+)'/)?.[1]) ?? "";
  await rm(`${rootOut}place`, { recursive: true, force: true });
  let n = 0;
  for (const c of list) {
    if (!c.id || !c.name) continue;
    const id = String(c.id);
    const where = [c.sido, c.sigungu].filter(Boolean).join(" ");
    const kinds = typesOf(c).join("·");
    const fee = feeOf(c);
    const title = `${c.name} · 렛츠 캠핑`;
    const description = [`${where}${kinds ? ` ${kinds}` : ""}${c.du ? " 당일 나들이" : " 캠핑장"}`, fee ? (/^\s*(1박|당일|무료|\d+박)/.test(fee) ? fee : `1박 ${fee}`) : "", "사이트 규격·전기·화로·주차·주변 정보와 공식 예약처를 한눈에"].filter(Boolean).join(" · ").slice(0, 150);
    const url = `${SITE}place/${encodeURIComponent(id)}/`;
    const image = imageOf(c);
    const imageType = /\.png(?:\?|$)/i.test(image) ? "image/png" : /\.webp(?:\?|$)/i.test(image) ? "image/webp" : "image/jpeg";
    const head = `<meta name="description" content="${attr(description)}"><link rel="canonical" href="${attr(url)}"><link rel="icon" type="image/png" href="${attr(`${SITE}favicon.png`)}"><link rel="apple-touch-icon" sizes="180x180" href="${attr(`${SITE}images/apple-touch-icon.png`)}"><link rel="manifest" href="${attr(`${SITE}manifest.webmanifest`)}">`
      + `<meta property="og:type" content="website"><meta property="og:site_name" content="렛츠 캠핑"><meta property="og:locale" content="ko_KR">`
      + `<meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${attr(url)}">`
      + `<meta property="og:image" content="${attr(image)}"><meta property="og:image:secure_url" content="${attr(image)}"><meta property="og:image:type" content="${imageType}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${attr(c.name)}">`
      + `<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${attr(title)}"><meta name="twitter:description" content="${attr(description)}"><meta name="twitter:image" content="${attr(image)}">`;
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${attr(title)}</title>${head}${STUB_JS}</head><body><h1>${attr(c.name)}</h1><p>${attr(description)}</p><p><a href="${attr(url)}">렛츠 캠핑에서 보기</a></p></body></html>`;
    // 중복 등록을 합친 옛 id(c.mg)도 같은 미리보기(canonical은 남은 곳) — 예전에 공유된 링크 보호.
    for (const pid of [id, ...(c.mg ?? []).map(String)]) {
      if (pid !== id && list.some((x) => String(x.id) === pid)) continue;
      await mkdir(`${rootOut}place/${pid}`, { recursive: true });
      await writeFile(`${rootOut}place/${pid}/index.html`, html);
      n++;
    }
  }
  console.log(`공유 미리보기 페이지 place/{id}/ ${n}개`);
  // 시·도 / 시·군·구 랜딩(t39 #40): region/{시도}/ · region/{시도}/{시군구}/ 에 제목·설명·canonical을 넣는다(검색·공유용). 사람은 앱의 같은 주소를 본다.
  await rm(`${rootOut}region`, { recursive: true, force: true });
  const groups = new Map();
  for (const c of list) {
    if (!c.id || !c.name || !c.sido || c.du || /^park-/.test(String(c.id))) continue; // 당일 나들이·공원 원장은 앱 지역 화면과 같이 뺀다
    for (const k of [c.sido, c.sigungu ? `${c.sido}/${c.sigungu}` : null].filter(Boolean)) groups.set(k, (groups.get(k) ?? 0) + 1);
  }
  let rn = 0;
  for (const [k, count] of groups) {
    const [sd, sg] = k.split("/");
    const where = sg ? `${sd} ${sg}` : sd;
    const title = `${where} 캠핑장 ${count.toLocaleString("ko-KR")}곳 · 렛츠 캠핑`;
    const description = `${where} 캠핑장 ${count.toLocaleString("ko-KR")}곳을 한눈에 — 사이트 규격·전기·화로·주차·주변 정보와 공식 예약처`;
    const rel = `region/${encodeURIComponent(sd)}/${sg ? `${encodeURIComponent(sg)}/` : ""}`;
    const url = `${SITE}${rel}`;
    const head = `<meta name="description" content="${attr(description)}"><link rel="canonical" href="${attr(url)}">`
      + `<meta property="og:type" content="website"><meta property="og:site_name" content="렛츠 캠핑"><meta property="og:locale" content="ko_KR">`
      + `<meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:url" content="${attr(url)}">`
      + `<meta property="og:image" content="${attr(OG_IMAGE)}"><meta name="twitter:card" content="summary_large_image">`;
    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${attr(title)}</title>${head}${STUB_JS}</head><body><h1>${attr(where)} 캠핑장</h1><p>${attr(description)}</p></body></html>`;
    await mkdir(`${rootOut}region/${sd}${sg ? `/${sg}` : ""}`, { recursive: true });
    await writeFile(`${rootOut}region/${sd}${sg ? `/${sg}` : ""}/index.html`, html);
    rn++;
  }
  console.log(`지역 랜딩 페이지 region/ ${rn}개`);
}

// 운영 기록(/log/) 및 탐색 화면을 위한 경량 캠핑장 ID-이름 사전 생성 (28MB campgrounds.json 대체)
const campJsonSource = existsSync(`${dataDir}/campgrounds.json`) ? `${dataDir}/campgrounds.json`
  : existsSync(`${rootOut}explore/data/campgrounds.json`) ? `${rootOut}explore/data/campgrounds.json`
  : existsSync(`${out}data/campgrounds.json`) ? `${out}data/campgrounds.json` : null;

if (campJsonSource) {
  try {
    const rawCamps = JSON.parse(await readFile(campJsonSource, "utf8"));
    const campNames = Object.fromEntries(rawCamps.filter((c) => c.id && c.name).map((c) => [c.id, c.name]));
    const campNamesJson = JSON.stringify(campNames);
    await mkdir(`${rootOut}admin`, { recursive: true });
    await writeFile(`${rootOut}admin/camp-names.json`, campNamesJson);
    await mkdir(`${rootOut}log`, { recursive: true });
    await writeFile(`${rootOut}log/camp-names.json`, campNamesJson);
    await mkdir(`${out}data`, { recursive: true });
    await writeFile(`${out}data/camp-names.json`, campNamesJson);
    console.log(`경량 캠핑장 사전(camp-names.json) 발행 완료 (${Object.keys(campNames).length}개 · ${Math.round(campNamesJson.length / 1024)}KB)`);
  } catch (err) {
    console.warn("camp-names.json 생성 중 오류:", err.message);
  }
}

if (rawTarget) {
  console.log(`메인 화면 및 탐색 화면 갱신: ${rootOut}index.html & ${out}index.html${kakaoKey ? " · 지도 키 있음" : " · 지도 키 없음"}`);
  process.exit(0);
}

await cp(`${dataDir}/campgrounds.json`, `${out}data/campgrounds.json`);
if (existsSync(`${dataDir}/entity-quality.json`)) await cp(`${dataDir}/entity-quality.json`, `${out}data/entity-quality.json`);
await cp(`${dataDir}/meta.json`, `${out}data/meta.json`);
if (existsSync(`${dataDir}/featured.json`)) await cp(`${dataDir}/featured.json`, `${out}data/featured.json`);
if (existsSync(`${dataDir}/openings.json`)) await cp(`${dataDir}/openings.json`, `${out}data/openings.json`);
const galleryReg = `${root}pipeline/registry/photo-gallery.json`;
if (existsSync(galleryReg)) await cp(galleryReg, `${out}data/photo-gallery.json`);
if (existsSync(`${dataDir}/camps`)) await cp(`${dataDir}/camps`, `${out}data/camps`, { recursive: true });

const camps = JSON.parse(await readFile(`${dataDir}/campgrounds.json`, "utf8"));
// (예전 c/{id}/ 공유 페이지는 place/{id}/ 로 바뀌었다 — 위 3번)

// 운영 기록(/log/) 및 탐색 화면을 위한 경량 캠핑장 ID-이름 사전 생성 (28MB campgrounds.json 대체)
const campNames = Object.fromEntries(camps.filter((c) => c.id && c.name).map((c) => [c.id, c.name]));
const campNamesJson = JSON.stringify(campNames);
await mkdir(`${rootOut}admin`, { recursive: true });
await writeFile(`${rootOut}admin/camp-names.json`, campNamesJson);
await mkdir(`${rootOut}log`, { recursive: true });
await writeFile(`${rootOut}log/camp-names.json`, campNamesJson);
await writeFile(`${out}data/camp-names.json`, campNamesJson);
console.log(`경량 캠핑장 사전(camp-names.json) 발행 완료 (${Object.keys(campNames).length}개 · ${Math.round(campNamesJson.length / 1024)}KB)`);

console.log(`camping-atlas 루트 및 explore 발행 준비 완료${kakaoKey ? " · 지도 키 있음" : " · 지도 키 없음"}`);
