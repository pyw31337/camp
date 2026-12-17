// 발행 카탈로그의 지역·누락·중복·죽은 링크·요금 이상을 삭제 없이 정리한다.
// - 채울 수 있는 값(area 권역, 세종 시군구, 동일 이름·주소 중복 상대의 결측)은 보완한다.
// - 나머지는 표시용 플래그 c.dq(짧은 코드 배열)로만 남긴다. 기존 값은 덮어쓰지 않는다.
//   단, 죽은 홈페이지(dl에 포함)만 중복 상대의 살아 있는 홈페이지로 바꾼다(dl 이력은 유지).
export const AREA_OF_SIDO = {
  서울: '서울·경기', 경기: '서울·경기', 인천: '서울·경기', 강원: '강원',
  충북: '충청', 충남: '충청', 대전: '충청', 세종: '충청',
  전북: '전라', 전남: '전라', 광주: '전라',
  경북: '경상', 경남: '경상', 대구: '경상', 부산: '경상', 울산: '경상', 제주: '제주',
};
const FILL_FIELDS = ['tel', 'homepage', 'fee', 'op', 'sigungu', 'lat', 'lng', 'types', 'kinds'];
const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
const normKey = (v) => String(v ?? '').replace(/\s+/g, '').toLowerCase();
const clone = (v) => (v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v);

export function applyDataQualityFlags(camps, { today = new Date() } = {}) {
  const stats = {
    total: camps.length, areaFilled: 0, areaNormalized: 0, sigunguFilled: 0,
    dupGroups: 0, dupFlagged: 0, dupFilled: 0, deadLinkFlagged: 0,
    feeReview: 0, feeStale: 0, feeTierMismatch: 0, flagged: 0,
  };
  const flags = new Map(camps.map((c) => [c, new Set(Array.isArray(c.dq) ? c.dq : [])]));
  const add = (c, code) => flags.get(c).add(code);

  // 지역: area는 권역(서울·경기 등)으로 통일한다. '경기 화성시' 같은 시·군구 표기는
  // sigungu 필드가 이미 갖고 있어 검색 정보가 사라지지 않는다.
  for (const c of camps) {
    const area = AREA_OF_SIDO[c.sido];
    if (area && c.area !== area) {
      if (empty(c.area)) stats.areaFilled += 1; else stats.areaNormalized += 1;
      c.area = area;
    }
    if (c.sido === '세종' && empty(c.sigungu)) { c.sigungu = '세종시'; stats.sigunguFilled += 1; }
  }

  // 중복: 이름+주소가 정확히 같은 등록끼리만 묶는다(좌표만 같은 인접 시설은 제외).
  const groups = new Map();
  for (const c of camps) {
    if (!c.name || !c.addr) continue;
    const key = `${normKey(c.name)}|${normKey(c.addr)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(c);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    stats.dupGroups += 1;
    for (const c of group) {
      for (const other of group) if (other !== c) add(c, `dup:${other.id}`);
      stats.dupFlagged += 1;
      const donors = group.filter((o) => o !== c);
      for (const field of FILL_FIELDS) {
        if (!empty(c[field])) continue;
        const donor = donors.find((o) => !empty(o[field]));
        if (donor) { c[field] = clone(donor[field]); stats.dupFilled += 1; }
      }
      // 죽은 홈페이지는 중복 상대의 살아 있는 주소로 보완한다(원래 주소는 dl에 남는다).
      if (c.homepage && Array.isArray(c.dl) && c.dl.includes(c.homepage)) {
        const donor = donors.find((o) => o.homepage && !(Array.isArray(o.dl) && o.dl.includes(o.homepage)));
        if (donor) { c.homepage = donor.homepage; stats.dupFilled += 1; }
      }
    }
  }

  const todayMs = today instanceof Date ? today.getTime() : Date.parse(today);
  for (const c of camps) {
    if (Array.isArray(c.dl) && c.dl.length) { add(c, 'dead_link'); stats.deadLinkFlagged += 1; }
    if (empty(c.addr)) add(c, 'missing_addr');
    if (!c.lat || !c.lng) add(c, 'missing_geo');
    // 당일 나들이·공원(types에 '공원')은 요금·홈페이지가 없는 게 정상이라 결측으로 세지 않는다.
    const isDayuse = Array.isArray(c.types) && c.types.includes('공원');
    if (!isDayuse) {
      if (empty(c.tel)) add(c, 'missing_tel');
      if (empty(c.homepage)) add(c, 'missing_homepage');
      if (empty(c.fee)) add(c, 'missing_fee');
    }
    const fee = c.fee;
    if (fee && typeof fee === 'object') {
      const min = Number(fee.min) || 0;
      const max = Number(fee.max) || 0;
      if ((min > 0 && min < 3000) || max >= 500000 || (min > 0 && max > 0 && min > max)) {
        add(c, 'fee_review'); stats.feeReview += 1;
      }
      const checked = Date.parse(String(fee.checked_at ?? '').slice(0, 10));
      if (!Number.isFinite(checked) || todayMs - checked > 365 * 86400000) {
        add(c, 'fee_stale'); stats.feeStale += 1;
      }
      const tiers = (Array.isArray(fee.tiers) ? fee.tiers : [])
        .filter((t) => Array.isArray(t) && Number(t[1]) > 0 && Number(t[2]) > 0);
      if (tiers.length && min > 0) {
        const lo = Math.min(...tiers.map((t) => Number(t[1])));
        const hi = Math.max(...tiers.map((t) => Number(t[2])));
        if (lo !== min || (max > 0 && hi !== max)) { add(c, 'fee_tier_mismatch'); stats.feeTierMismatch += 1; }
      }
    }
  }

  for (const c of camps) {
    const dq = [...flags.get(c)].sort();
    if (dq.length) { c.dq = dq; stats.flagged += 1; } else delete c.dq;
  }
  return stats;
}
