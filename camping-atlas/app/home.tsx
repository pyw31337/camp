"use client";

/* eslint-disable @next/next/no-img-element */

import {
  ArrowRight, BadgeCheck, Bell, CalendarClock, CalendarDays, Car, ChevronRight,
  CircleHelp, Database, ExternalLink, Heart, ImageIcon, Info, MapPin,
  Search, TentTree, Trees, UsersRound, X,
  ThumbsDown, ThumbsUp,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "../components/ui/chart";
import { SITE_HEADER_HTML, SITE_HEADER_JS, SITE_TABBAR_HTML } from "./site-header.generated";
import { FormEvent, memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type CampType = "오토캠핑" | "카라반";
type Camp = {
  id: string; campground: string; product: string; region: string; type: CampType;
  capacity: string; size: string; price: string; image: string; imageAlt: string;
  imagePageUrl: string; reservationUrl: string; noticeUrl: string;
  officialUpdate: string; officialUpdateDate: string; observedAt: string;
};
// 캠핑장별 예약 오픈(pipeline build:explore → explore/data/openings.json)
type Opening = { at: string; tk: boolean; id: string; name: string; where: string; ph: string | null; kind: string; label: string; stay: string | null; platform: string | null; url: string | null; src: string | null; unv: boolean };
// rv: 후기 요약 n건에서 센 장점·단점 [주제, 건수][], bd: 출처 있는 포스터 배지 [종류, 글자][] (pipeline/scripts/build-review-digest.mjs)
type FeaturedCamp = { id: string; name: string; where: string; line: string | null; ph: string; rt: boolean; rv?: { n: number; p: [string, number][]; c: [string, number][] }; bd?: [string, string][] };
type FeaturedTheme = { id: string; label: string; desc: string; count: number; camps: FeaturedCamp[] };
type Featured = { total: number; photo_count: number; themes: FeaturedTheme[] };
const largeOfficialPhoto = (path: string) => path.replace(/-t\.webp(?=$|[?#])/, "-l.webp");
type Catalog = {
  generated_at: string;
  counts: { opening_events: number; gocamping_records: number | null; official_pilot_products: number };
  sources: { gocamping: { state: "PUBLISHED" | "PENDING_PERSISTENCE_REVIEW" | "AWAITING_API_SYNC"; source_url: string; fetched_at: string | null } };
};

const FACILITY_URL = "https://www.gpfmc.or.kr/page/selectPage.do?muNo=649";
const RESERVATION_URL = "https://www.gpfmc.or.kr/page/selectPage.do?muNo=707";
const NOTICE_URL = "https://www.gpfmc.or.kr/board/facList.do?muGpNo=424&muNo=648&stNo=11";
const FORESTTRIP_URL = "https://www.foresttrip.go.kr/";
const KNPS_URL = "https://reservation.knps.or.kr/";
const SEOUL_YEYAK_URL = "https://yeyak.seoul.go.kr/";

const officialProducts: Camp[] = [
  { id: "jarasum-site-a", campground: "자라섬캠핑장", product: "사이트 A", region: "경기 가평", type: "오토캠핑", capacity: "공식 예약 화면에서 확인", size: "데크 4m × 4m 안내", price: "공식 예약 화면에서 확인", image: "https://www.gpfmc.or.kr/file/ckeditor/ckImgSubmit.do?uid=f82a26b9-1ffa-49f0-bb23-a9f128a738b6&fileName=ckImgSubmit.jpg", imageAlt: "자라섬캠핑장 사이트 A 데크", imagePageUrl: FACILITY_URL, reservationUrl: RESERVATION_URL, noticeUrl: NOTICE_URL, officialUpdate: "11월 예약 일정 및 이용안내사항", officialUpdateDate: "2026.10.06", observedAt: "2026.10.13" },
  { id: "jarasum-site-b", campground: "자라섬캠핑장", product: "사이트 B", region: "경기 가평", type: "오토캠핑", capacity: "공식 예약 화면에서 확인", size: "데크 4m × 4m 안내", price: "공식 예약 화면에서 확인", image: "https://www.gpfmc.or.kr/file/ckeditor/ckImgSubmit.do?uid=ef2aa11f-0dda-4662-80aa-5140c0c23f40&fileName=ckImgSubmit.jpg", imageAlt: "자라섬캠핑장 사이트 B 데크", imagePageUrl: FACILITY_URL, reservationUrl: RESERVATION_URL, noticeUrl: NOTICE_URL, officialUpdate: "11월 예약 일정 및 이용안내사항", officialUpdateDate: "2026.10.06", observedAt: "2026.10.13" },
  { id: "jarasum-caravan-c", campground: "자라섬캠핑장", product: "카라반 C", region: "경기 가평", type: "카라반", capacity: "객실별 정원 확인", size: "공식 시설 안내 참고", price: "공식 예약 화면에서 확인", image: "https://www.gpfmc.or.kr/file/ckeditor/ckImgSubmit.do?uid=140050b6-09a9-4416-ab12-ac71dc28f202&fileName=tour4_04_02_02_02_01.jpg", imageAlt: "자라섬캠핑장 카라반 C 외부 전경", imagePageUrl: FACILITY_URL, reservationUrl: RESERVATION_URL, noticeUrl: NOTICE_URL, officialUpdate: "11월 예약 일정 및 이용안내사항", officialUpdateDate: "2026.10.06", observedAt: "2026.10.13" },
  { id: "jarasum-caravan-b", campground: "자라섬캠핑장", product: "카라반 B", region: "경기 가평", type: "카라반", capacity: "객실별 정원 확인", size: "공식 시설 안내 참고", price: "공식 예약 화면에서 확인", image: "https://www.gpfmc.or.kr/file/ckeditor/ckImgSubmit.do?uid=68cfcb78-3961-408b-8fb2-d809c07c98a4&fileName=05.jpg", imageAlt: "자라섬캠핑장 카라반 B 내부", imagePageUrl: FACILITY_URL, reservationUrl: RESERVATION_URL, noticeUrl: NOTICE_URL, officialUpdate: "11월 예약 일정 및 이용안내사항", officialUpdateDate: "2026.10.06", observedAt: "2026.10.13" },
];

const fallbackCatalog: Catalog = {
  generated_at: "2026-10-13T02:29:30.771Z",
  counts: { opening_events: 23, gocamping_records: null, official_pilot_products: 4 },
  sources: { gocamping: { state: "AWAITING_API_SYNC", source_url: "https://www.data.go.kr/data/15101933/openapi.do", fetched_at: null } },
};
const categories = ["무료", "오토캠핑", "캠핑", "타프존", "쉘터존", "카라반", "글램핑", "캠프닉"];
const scrollTo = (id: string) => document.querySelector(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

function kstDate() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "01";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

// 공통 헤더·하단 탭: 한 번만 그린다(다시 그리면 스크립트가 채운 이름 뱃지·메뉴가 지워진다).
// 출처·기준 문구는 화면에 늘어놓지 않고 (i)를 눌렀을 때만 말풍선으로 보인다(소유자 요청 2026-10-16).
// (i) 말풍선: hover(마우스)·click·touch(탭) 세 가지로 모두 열린다.
// hover는 실제 마우스 포인터에만 반응한다(터치 탭 뒤의 에뮬레이션
// mouseenter가 click 토글과 겹쳐 바로 닫히는 것을 막는다). 닫힐 때는
// 150ms 지연을 두어 버튼-말풍선 사이 틈에서 깜빡이지 않게 한다.
// 열린 뒤에는 바깥 클릭·Esc로 닫힌다.
function InfoTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);
  const openNow = () => { if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; } setOpen(true); };
  const closeSoon = () => { if (closeTimer.current) clearTimeout(closeTimer.current); closeTimer.current = setTimeout(() => setOpen(false), 150); };
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open ]);
  const toggle = () => { if (closeTimer.current) { clearTimeout(closeTimer.current); closeTimer.current = null; } setOpen((v) => !v); };
  return <span className="may-tip" ref={ref} onPointerEnter={(event) => { if (event.pointerType === 'mouse') openNow(); }} onPointerLeave={(event) => { if (event.pointerType === 'mouse') closeSoon(); }}><button type="button" aria-label={label} aria-expanded={open} onClick={toggle}><Info size={14} /></button>{open && <span className="may-tip-pop" role="tooltip">{children}</span>}</span>;
}
const SiteChrome = memo(function SiteChrome({ html }: { html: string }) { return <div className="sh-host" dangerouslySetInnerHTML={{ __html: html }} suppressHydrationWarning />; });

/* 예약 오픈 추이 차트: 앞으로 2주 날짜별 오픈 수 (recharts BarChart).
   ChartTooltip이 호버·터치 툴팁을, Bar 애니메이션이 막대 자라기를 맡는다. */
type TrendDay = { day: string; label: string; full: string; count: number; names: string[] };
function OpeningTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: TrendDay }> }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="may-chart-tip">
      <b>{d.full}</b>
      <span>예약 오픈 {d.count}곳</span>
      {d.names.slice(0, 3).map((n) => <span key={n}>· {n}</span>)}
      {d.names.length > 3 && <span>외 {d.names.length - 3}곳</span>}
    </div>
  );
}

export default function Home() {
  const [mode] = useState<"camp" | "open">("camp");
  const [keyword, setKeyword] = useState("");
  const [region] = useState("전국");
  const [tripDate, setTripDate] = useState("");
  const [guests, setGuests] = useState("성인 2 · 차 1");
  const [gear, setGear] = useState("선택 안 함");
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [saved, setSaved] = useState<string[]>([]);
  const [selectedCamp, setSelectedCamp] = useState<Camp | null>(null);
  const [catalog, setCatalog] = useState<Catalog>(fallbackCatalog);
  const [featured, setFeatured] = useState<Featured | null>(null);
  // 공통 헤더(이름 뱃지·설정)는 모든 페이지와 같은 스크립트로 움직인다.
  useEffect(() => { if (!(window as unknown as { moyeoraUser?: unknown }).moyeoraUser) { const el = document.createElement("script"); el.textContent = SITE_HEADER_JS; document.body.appendChild(el); } }, []);
  const [openings, setOpenings] = useState<Opening[] | null>(null);
  const [weekCount, setWeekCount] = useState<number | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch("./explore/data/openings.json", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)).then((raw) => { const d = raw as { items?: Opening[] } | null; if (!Array.isArray(d?.items)) return; const now = Date.now(); const items = d.items.filter((o) => Date.parse(o.at) >= now - 3_600_000); setOpenings(items); setWeekCount(new Set(items.filter((o) => Date.parse(o.at) <= now + 7 * 86_400_000).map((o) => o.id)).size); }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  // 전국 탐색 데이터에서 뽑은 테마별 사진 캠핑장(매일 Data sync가 갱신)
  useEffect(() => {
    const controller = new AbortController();
    fetch("./explore/data/featured.json", { signal: controller.signal }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.themes?.length) setFeatured(d as Featured); }).catch(() => undefined);
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try { setSaved(JSON.parse(window.localStorage.getItem("moyeora-camping-saved") ?? "[]")); }
      catch { setSaved([]); }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetch("./data/catalog.json", { signal: controller.signal }).then((response) => response.ok ? response.json() : null).then((nextCatalog) => {
      if (nextCatalog?.counts && nextCatalog?.sources?.gocamping) setCatalog(nextCatalog as Catalog);
    }).catch(() => undefined);
    return () => controller.abort();
  }, []);

  const results = useMemo(() => {
    const query = keyword.trim().toLowerCase();
    return officialProducts.filter((camp) => (selectedCategory === "전체" || camp.type === selectedCategory) && (region === "전국" || camp.region.includes(region)) && (!query || [camp.campground, camp.product, camp.region, camp.type].some((value) => value.toLowerCase().includes(query))));
  }, [keyword, region, selectedCategory]);

  const featuredCards = useMemo(() => {
    if (!featured?.themes?.length) return [];
    const set = new Set<string>();
    const list: FeaturedCamp[] = [];
    for (const theme of featured.themes) {
      for (const camp of theme.camps) {
        if (!set.has(camp.id)) {
          set.add(camp.id);
          list.push(camp);
          if (list.length >= 8) return list;
        }
      }
    }
    return list;
  }, [featured]);
  const toggleSaved = (id: string) => setSaved((current) => { const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]; window.localStorage.setItem("moyeora-camping-saved", JSON.stringify(next)); return next; });
  // 캠핑장 찾기는 전국 캠핑장 탐색 화면(explore/)의 검색 결과 페이지로 보낸다. 시범 상품 몇 건만 거르지 않는다.
  const runSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode !== "camp") return scrollTo("#calendar");
    const params = new URLSearchParams();
    if (keyword.trim() && keyword.trim() !== "전국") params.set("q", keyword.trim());
    const gearKind: Record<string, string> = { 카라반: "t=trailer", 차박: "k=AUTO_PITCH" };
    // 탐색은 별도 정적 앱이라 클라이언트 라우터 상태를 넘기지 않고 전체 주소로 연다.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`explore/#${[params.toString(), gearKind[gear]].filter(Boolean).join("&")}`);
  };
  const selectCamp = (camp: Camp) => { setSelectedCamp(camp); window.requestAnimationFrame(() => scrollTo("#camp-detail")); };
  const CATEGORY_KIND: Record<string, string> = { 오토캠핑: "AUTO_PITCH", 캠핑: "PITCH", 타프존: "TARP_ZONE", 쉘터존: "SHELTER_ZONE", 카라반: "CARAVAN_RENTAL", 글램핑: "GLAMPING", 캠프닉: "CAMPNIC_DAY" };
  const selectCategory = (category: string) => {
    if (CATEGORY_KIND[category]) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`explore/#k=${CATEGORY_KIND[category]}`);
      return;
    }
    setSelectedCategory(category === selectedCategory ? "전체" : category); scrollTo("#search");
  };
  /* 날짜별 예약 오픈 수: openings(실시간 fetch)를 KST 날짜별로 묶어 앞으로 2주를 만든다. */
  const openingTrend = useMemo(() => {
    const out: TrendDay[] = [];
    const [ty, tm, td] = kstDate().split("-").map(Number);
    const base = Date.UTC(ty, tm - 1, td);
    const byDay = new Map<string, Opening[]>();
    for (const o of openings ?? []) {
      const k = o.at.slice(0, 10);
      if (!byDay.has(k)) byDay.set(k, []);
      byDay.get(k)!.push(o);
    }
    const wd = ["일", "월", "화", "수", "목", "금", "토"];
    for (let i = 0; i < 14; i++) {
      const d = new Date(base + i * 86400000);
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
      const items = byDay.get(key) ?? [];
      out.push({
        day: key,
        label: `${d.getUTCMonth() + 1}.${d.getUTCDate()}`,
        full: `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${wd[d.getUTCDay()]})`,
        count: items.length,
        names: items.map((o) => o.name),
      });
    }
    return out;
  }, [openings]);
  const reducedMotion = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  const dataState = catalog.sources.gocamping.state === "PUBLISHED" ? `고캠핑 ${catalog.counts.gocamping_records?.toLocaleString("ko-KR")}곳 동기화` : catalog.sources.gocamping.state === "PENDING_PERSISTENCE_REVIEW" ? "고캠핑 수집 완료 · 공개 전 권리 검토" : "고캠핑 API 동기화 대기";

  return <main className="may-app" id="home">
    <SiteChrome html={SITE_HEADER_HTML} />

    <div className="may-shell">
      <section className="may-hero" aria-label="캠핑 탐색">
        <picture><source media="(max-width: 760px)" srcSet="images/hero-home-m.webp" /><img src="images/hero-home.webp" alt="해 질 녘 산골짜기 캠핑장에 불 켜진 텐트들" /></picture><div className="may-hero-overlay" /><span className="may-hero-tip"><InfoTip label="사진 출처 보기">사진: 일곱식구 캠핑장(전북 정읍) · 한국관광공사 고캠핑 공식 등록 사진</InfoTip></span>
        <div className="may-hero-copy"><h1><span>이번 주말,</span><span>빈자리부터.</span></h1><p>전국 {featured ? featured.total.toLocaleString("ko-KR") : "3,116"}곳 · 사진 · 요금 · 예약 채널</p></div>
        <div className="may-hero-stats" aria-label="예약 오픈"><a href="explore/openings/"><small><CalendarClock size={14} />이번 주 예약 오픈</small><strong>{weekCount ?? "–"}<i>곳</i></strong></a></div>
        <form className="may-searchbox" onSubmit={runSearch}>
          
          <div className="may-search-card">{mode === "camp" ? <div className="may-search-grid">
            <label className="may-search-field may-destination"><MapPin size={19} /><span><small>어디로</small><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="전국 또는 캠핑장명" aria-label="캠핑장 또는 지역 검색" /></span></label>
            <label className="may-search-field"><CalendarDays size={18} /><span><small>언제</small><input type="date" value={tripDate} onChange={(event) => setTripDate(event.target.value)} aria-label="입실일" /></span></label>
            <label className="may-search-field"><UsersRound size={18} /><span><small>누구와</small><select value={guests} onChange={(event) => setGuests(event.target.value)} aria-label="인원과 차량"><option>성인 2 · 차 1</option><option>성인 1 · 차 1</option><option>성인 3 · 차 1</option><option>성인 4 · 차 1</option></select></span></label>
            <label className="may-search-field"><TentTree size={18} /><span><small>내 장비</small><select value={gear} onChange={(event) => setGear(event.target.value)} aria-label="캠핑 장비"><option>선택 안 함</option><option>텐트</option><option>카라반</option><option>차박</option></select></span></label>
            <button className="may-search-go" type="submit"><Search size={19} /><span>찾기</span></button>
          </div> : <div className="may-open-search"><div><Bell size={20} /><span><small>예약 오픈 캘린더</small><b>출처와 확인일이 있는 일정만 표시합니다</b></span></div><button className="may-search-go" type="submit"><CalendarClock size={18} /><span>일정 보기</span></button></div>}</div>
        </form>
      </section>

      <section className="may-explore-ways" aria-label="캠핑장 탐색 방식">
        <a href="explore/"><span><Search size={21} /></span><b>키워드</b><small>이름 · 지역 · 조건</small></a>
        <a href="explore/themes/"><span><TentTree size={21} /></span><b>테마</b><small>계곡 · 반려견 · 키즈</small></a>
        <a href="explore/?view=map"><span><MapPin size={21} /></span><b>지도</b><small>내 주변 · 행정구역</small></a>
      </section>

      <section className="may-categories" aria-label="캠핑 형태">{categories.map((category) => <button key={category} type="button" className={selectedCategory === category ? "selected" : ""} onClick={() => selectCategory(category)}>{category === "무료" ? <span className="may-free-icon">₩</span> : category === "오토캠핑" || category === "카라반" ? <Car size={17} /> : <TentTree size={17} />}<span>{category}</span></button>)}</section>

      {featured && <section className="may-section may-featured" aria-label="테마별 캠핑장">
        {featured.themes.map((theme) => <div className="may-theme-row" key={theme.id}>
          <div className="may-section-head"><div><h2>{theme.label}</h2><p>{theme.desc} · 전국 {theme.count.toLocaleString("ko-KR")}곳</p></div><a href={`explore/#t=${theme.id}`}>전체 보기 <ChevronRight size={16} /></a></div>
          <div className="may-photo-rail">{theme.camps.map((camp) => <a className="may-photo-card" key={camp.id} href={`explore/#c=${camp.id}`}>
            <span className="may-photo-img"><img src={`media/${largeOfficialPhoto(camp.ph)}`} alt={`${camp.name} 공식 사진`} loading="lazy" decoding="async" />{camp.rt && <em>실시간 예약</em>}{camp.bd && <span className="may-badges">{camp.bd.map(([k, l]) => <i key={l} className={`pb pb-${k}`}>{l}</i>)}</span>}</span>
            <b>{camp.name}</b><small><MapPin size={12} />{camp.where}</small>{camp.line && <span className="may-photo-line">{camp.line}</span>}
            {camp.rv && <span className="may-rv" title={`블로그·카페 후기 요약 ${camp.rv.n}건에서 센 주제예요`}><span className="pro"><ThumbsUp size={13} />{camp.rv.p.length ? camp.rv.p.map(([t, n]) => `${t} ${n}`).join(" · ") : "장점 언급 없음"}</span><span className="con"><ThumbsDown size={13} />{camp.rv.c.length ? camp.rv.c.map(([t, n]) => `${t} ${n}`).join(" · ") : "단점 언급 없음"} <em>· 후기 {camp.rv.n}건</em></span></span>}
          </a>)}</div>
        </div>)}
        <InfoTip label="사진 출처 보기">사진: 한국관광공사 고캠핑(공식 등록 사진). 예약 가능 여부와 요금은 각 예약처에서 확인하세요.</InfoTip>
      </section>}

      <section className="may-section" id="calendar">
        <div className="may-section-head"><div><h2>곧 열리는 예약</h2><p>캠핑장별 · 오픈이 빠른 순서</p></div><a href="explore/openings/">전체 일정 <ChevronRight size={16} /></a></div>
        {openingTrend.some((d) => d.count > 0) && (
          <div className="may-open-chart" role="img" aria-label="날짜별 예약 오픈 수 막대 차트">
            <h3>날짜별 예약 오픈</h3>
            <p className="may-open-chart-sub">앞으로 2주 · 막대에 마우스를 올리거나 터치하면 날짜별 오픈 캠핑장을 볼 수 있어요</p>
            <ChartContainer config={{ count: { label: "예약 오픈", color: "#15803d" } }} className="h-[220px] w-full">
              <BarChart data={openingTrend} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<OpeningTooltip />} cursor={{ fill: "rgba(21,128,61,0.08)" }} />
                <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} isAnimationActive={!reducedMotion} />
              </BarChart>
            </ChartContainer>
          </div>
        )}
        {openings && openings.length > 0 ? <div className="may-open-list">{openings.filter((o, i, all) => all.findIndex((x) => x.id === o.id) === i).slice(0, 16).map((o) => { const d = new Date(Date.parse(o.at) + 9 * 3_600_000); const days = Math.round((Date.parse(o.at.slice(0, 10) + "T00:00:00+09:00") - Date.parse(`${kstDate()}T00:00:00+09:00`)) / 86_400_000); return <article className="may-open-card" key={`${o.id}-${o.at}-${o.kind}`}><div className="may-open-date"><div><strong className={days <= 1 ? "urgent" : ""}>{days <= 0 ? "오늘" : `D-${days}`}</strong><span className={o.unv ? "review" : ""}>{o.kind}</span></div><time>{`${d.getUTCMonth() + 1}.${String(d.getUTCDate()).padStart(2, "0")}(${"일월화수목금토"[d.getUTCDay()]}) · ${o.tk ? `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}` : "시각 미정"}`}</time></div><div className="may-open-title"><span><Trees size={19} /></span><div><h3><a href={`explore/#c=${o.id}`}>{o.name}</a></h3><p>{[o.where, o.stay].filter(Boolean).join(" · ")}</p></div></div><div className="may-open-bottom"><span className="may-open-platform">{o.platform ?? "캠핑장 직접 예약"}</span><a href={o.src ?? o.url ?? "explore/openings/"} target="_blank" rel="noreferrer" className={o.unv ? "checking" : "verified"} title={o.unv ? undefined : "공식 원문 보기"}>{o.unv ? <CircleHelp size={14} /> : <BadgeCheck size={14} />}{o.unv ? "확인 필요" : <span className="sr-only">공식 원문</span>}</a></div></article>; })}</div>
          : <div className="may-empty"><CalendarClock size={27} /><b>{openings ? "앞으로 45일 안에 확인된 캠핑장별 오픈 일정이 없습니다." : "예약 오픈 일정을 불러오는 중입니다."}</b><span>예약처 공통 규칙은 각 캠핑장 상세의 ‘예약’에서 볼 수 있어요.</span></div>}
        <InfoTip label="일정 기준 보기">캠핑장별 예약 규칙과 서울시 공공예약 접수 기간으로 계산한 일정입니다. 최종 잔여 자리는 각 예약처에서 확인하세요.</InfoTip>
      </section>

      <section className="may-section" id="search">
        <div className="may-section-head">
          <div>
            <h2>AI 분석 추천 캠핑장</h2>
          </div>
          <a className="may-all-link" href="explore/">전국 캠핑장 전체 보기 <ArrowRight size={14} /></a>
        </div>
        {featuredCards.length > 0 ? (
          <div className="may-camp-grid">
            {featuredCards.map((camp) => (
              <article className="may-camp-card" key={camp.id}>
                <a className="may-card-image" href={`explore/#c=${camp.id}`} aria-label={`${camp.name} 상세 보기`}>
                  <img src={`media/${largeOfficialPhoto(camp.ph)}`} alt={`${camp.name} 공식 사진`} loading="lazy" />
                  {camp.bd && <span className="may-badges">{camp.bd.map(([k, l]) => <i key={l} className={`pb pb-${k}`}>{l}</i>)}</span>}
                </a>
                <div className="may-card-body">
                  <span className="may-provider-tag">{camp.where}</span>
                  <a className="may-card-title" href={`explore/#c=${camp.id}`}>
                    <b>{camp.name}</b>
                  </a>
                  {camp.line && <p><MapPin size={13} />{camp.line}</p>}
                  {camp.rv && (
                    <div className="may-rv" style={{ marginTop: "6px" }}>
                      <span className="pro"><ThumbsUp size={12} />{camp.rv.p.length ? camp.rv.p.map(([t, n]) => `${t} ${n}`).join(" · ") : "장점 추천"}</span>
                      {camp.rv.c.length > 0 && <span className="con" style={{ marginLeft: "4px" }}><ThumbsDown size={12} />{camp.rv.c.map(([t, n]) => `${t} ${n}`).join(" · ")}</span>}
                    </div>
                  )}
                  <div className="may-card-footer" style={{ marginTop: "10px" }}>
                    <a href={`explore/#c=${camp.id}`}>AI 상세 & 조건 확인 <ArrowRight size={13} /></a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="may-camp-grid">
            {results.map((camp) => {
              const isSaved = saved.includes(camp.id);
              return (
                <article className="may-camp-card" key={camp.id}>
                  <button type="button" className="may-card-image" onClick={() => selectCamp(camp)} aria-label={`${camp.campground} ${camp.product} 상세 보기`}>
                    <img src={camp.image} alt={camp.imageAlt} loading="lazy" referrerPolicy="no-referrer" />
                  </button>
                  <button type="button" className={isSaved ? "may-card-save saved" : "may-card-save"} aria-label={`${camp.product} 관심 저장`} aria-pressed={isSaved} onClick={() => toggleSaved(camp.id)}>
                    <Heart size={18} fill={isSaved ? "currentColor" : "none"} />
                  </button>
                  <div className="may-card-body">
                    <span className="may-provider-tag">{camp.type}</span>
                    <button type="button" className="may-card-title" onClick={() => selectCamp(camp)}>
                      {camp.campground}<b>{camp.product}</b>
                    </button>
                    <p><MapPin size={13} />{camp.region}</p>
                    <div className="may-card-details">
                      <span><small>사이트</small><b>{camp.size}</b></span>
                      <span><small>인원·가격</small><b>{camp.capacity}</b></span>
                    </div>
                    <div className="may-card-footer">
                      <a href={camp.reservationUrl} target="_blank" rel="noreferrer">공식 예약 안내 <ExternalLink size={12} /></a>
                      <button type="button" onClick={() => selectCamp(camp)}>상세 <ArrowRight size={13} /></button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {selectedCamp && <section className="may-detail" id="camp-detail" aria-label={`${selectedCamp.product} 상세 정보`}><button className="may-detail-close" type="button" onClick={() => setSelectedCamp(null)} aria-label="상세 닫기"><X size={18} /></button><div className="may-detail-image"><img src={selectedCamp.image} alt={selectedCamp.imageAlt} referrerPolicy="no-referrer" /><a href={selectedCamp.imagePageUrl} target="_blank" rel="noreferrer"><ImageIcon size={14} />사진 원문 <ExternalLink size={13} /></a></div><div className="may-detail-copy"><p><BadgeCheck size={15} />공식 원문과 매칭된 상품</p><h2>{selectedCamp.campground}<span>{selectedCamp.product}</span></h2><div className="may-detail-facts"><span><small>사이트 규격</small><b>{selectedCamp.size}</b></span><span><small>요금·정원</small><b>{selectedCamp.price}</b></span></div><ol><li><i>1</i><span><b>공식 예약처에서 날짜·인원을 입력</b></span></li><li><i>2</i><span><b>상품별 정원과 가격 확인</b><small>{selectedCamp.capacity}</small></span></li><li><i>3</i><span><b>최근 공지 확인</b><small>{selectedCamp.officialUpdate} · {selectedCamp.officialUpdateDate}</small></span></li></ol><div className="may-detail-actions"><a href={selectedCamp.noticeUrl} target="_blank" rel="noreferrer">최근 공지</a><a href={selectedCamp.reservationUrl} target="_blank" rel="noreferrer">공식 예약 안내 <ExternalLink size={15} /></a></div></div></section>}

      <section className="may-data-section" id="saved-camps"><div className="may-data-intro"><p>DATA FOUNDATION</p><h2>캠핑장·상품·예약처를<br />각각 매칭합니다.</h2><InfoTip label="가격·재고 표시 기준 보기">가격과 재고는 출처·관측 시각·유효시간이 있는 경우에만 표시합니다.</InfoTip></div><div className="may-data-cards"><article><span><Database size={21} /></span><small>전국 기준 모수</small><b>{dataState}</b><a href={catalog.sources.gocamping.source_url} target="_blank" rel="noreferrer">고캠핑 원천 <ExternalLink size={13} /></a></article><article><span><CalendarClock size={21} /></span><small>예약 규칙 레지스트리</small><b>공식 예약처 3곳 · 규칙 5개</b><a href="#providers">규칙 보기 <ChevronRight size={14} /></a></article><article><span><ImageIcon size={21} /></span><small>공식 상품 스펙</small><b>자라섬 4개 상품 검증</b><a href={FACILITY_URL} target="_blank" rel="noreferrer">시설 원문 <ExternalLink size={13} /></a></article></div></section>

      <section className="may-section may-provider-section" id="providers"><div className="may-section-head"><div><h2>예약처별 예약 방법</h2></div></div><div className="may-provider-grid"><article><span><Trees size={21} /></span><h3>숲나들e</h3><p>국립·공립·사립 휴양림 통합예약</p><ul><li>주중: 6주 전 수요일 09:00</li><li>주말·공휴일: 월별 추첨</li><li>미결제분: 선착순 전환</li></ul><a href={FORESTTRIP_URL} target="_blank" rel="noreferrer">공식 일정 보기 <ExternalLink size={14} /></a></article><article><span><TentTree size={21} /></span><h3>국립공원공단</h3><p>국립공원 야영장 예약시스템</p><ul><li>이용 2개월 전 추첨 접수</li><li>발표·결제 일정은 회차별 확인</li><li>취소분은 예약처에서 확인</li></ul><a href={KNPS_URL} target="_blank" rel="noreferrer">공식 예약처 <ExternalLink size={14} /></a></article><article><span><CalendarDays size={21} /></span><h3>서울시 공공서비스예약</h3><p>서울시·자치구 공영 캠핑장</p><ul><li>시설별 접수 기간 공개</li><li>OpenAPI 읽기 연동 준비</li><li>감면 조건은 시설별 상이</li></ul><a href={SEOUL_YEYAK_URL} target="_blank" rel="noreferrer">공식 예약처 <ExternalLink size={14} /></a></article></div></section>
    </div>
    <SiteChrome html={SITE_TABBAR_HTML} />
  </main>;
}
