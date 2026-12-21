// 국내 지역 나누기: 시·도 17곳(광주·전남은 2026년 통합으로 하나) + 서울 동네 4곳.
// 지도 위 '국내' 펼침 목록에서 고른다 (components/ExhibitionMap.tsx).
import type { Exhibition } from "./types";
import { distanceM } from "./geo";

export type Sido = { key: string; label: string; prefixes: string[] };

/** 표준 순서. prefixes는 주소 첫 낱말(또는 city)이 이것으로 시작하면 그 시·도 */
export const SIDO: Sido[] = [
  { key: "seoul", label: "서울", prefixes: ["서울"] },
  { key: "busan", label: "부산", prefixes: ["부산"] },
  { key: "daegu", label: "대구", prefixes: ["대구"] },
  { key: "incheon", label: "인천", prefixes: ["인천"] },
  { key: "gwangju", label: "광주·전남", prefixes: ["광주", "전남", "전라남"] },
  { key: "daejeon", label: "대전", prefixes: ["대전"] },
  { key: "ulsan", label: "울산", prefixes: ["울산"] },
  { key: "sejong", label: "세종", prefixes: ["세종"] },
  { key: "gyeonggi", label: "경기", prefixes: ["경기"] },
  { key: "gangwon", label: "강원", prefixes: ["강원"] },
  { key: "chungbuk", label: "충북", prefixes: ["충북", "충청북"] },
  { key: "chungnam", label: "충남", prefixes: ["충남", "충청남"] },
  { key: "jeonbuk", label: "전북", prefixes: ["전북", "전라북"] },
  { key: "gyeongbuk", label: "경북", prefixes: ["경북", "경상북"] },
  { key: "gyeongnam", label: "경남", prefixes: ["경남", "경상남"] },
  { key: "jeju", label: "제주", prefixes: ["제주"] },
];

/**
 * 서울 동네 (2026-12-21 사용자 요청). 중심에서 반경 안의 전시. 겹치면 가까운 동네.
 * 이 밖의 서울 전시는 '서울 전체'에서만 보인다.
 */
export const SEOUL_AREAS: { key: string; label: string; lat: number; lon: number; r: number }[] = [
  { key: "seoul:samcheong", label: "삼청·종로", lat: 37.5775, lon: 126.982, r: 1500 },
  { key: "seoul:hannam", label: "한남·이태원", lat: 37.5365, lon: 126.999, r: 1400 },
  { key: "seoul:seongsu", label: "성수", lat: 37.5445, lon: 127.0555, r: 1300 },
  { key: "seoul:euljiro", label: "을지로·충무로", lat: 37.5655, lon: 126.9925, r: 1000 },
  { key: "seoul:hongdae", label: "홍대·연남", lat: 37.556, lon: 126.9235, r: 1400 },
  { key: "seoul:gangnam", label: "강남·청담", lat: 37.5235, lon: 127.037, r: 1500 },
];

function sidoFromText(t: string | undefined | null): string | null {
  const w = (t ?? "").trim().split(/\s+/)[0];
  if (!w) return null;
  for (const s of SIDO) if (s.prefixes.some((p) => w.startsWith(p))) return s.key;
  return null;
}

/**
 * 전시마다 시·도 key. 주소 → 도시 이름 순으로 보고, 둘 다 모르면(예: city "청주"에 주소 없음)
 * 시·도를 아는 가장 가까운 전시를 따른다.
 */
export function sidoMap(items: Exhibition[]): Map<string, string> {
  const m = new Map<string, string>();
  const unknown: Exhibition[] = [];
  for (const x of items) {
    const k = sidoFromText(x.address) ?? sidoFromText(x.city);
    if (k) m.set(x.id, k);
    else unknown.push(x);
  }
  const known = items.filter((x) => m.has(x.id));
  for (const x of unknown) {
    let best: Exhibition | null = null;
    let bd = Infinity;
    for (const y of known) {
      const d = distanceM(x.lat, x.lon, y.lat, y.lon);
      if (d < bd) {
        bd = d;
        best = y;
      }
    }
    if (best) m.set(x.id, m.get(best.id)!);
  }
  return m;
}

/** 서울 동네 key (없으면 null). 서울 전시에만 쓴다 */
export function seoulAreaOf(x: Exhibition): string | null {
  let best: string | null = null;
  let bd = Infinity;
  for (const a of SEOUL_AREAS) {
    const d = distanceM(x.lat, x.lon, a.lat, a.lon);
    if (d <= a.r && d < bd) {
      bd = d;
      best = a.key;
    }
  }
  return best;
}

export function areaLabel(key: string): string {
  return SEOUL_AREAS.find((a) => a.key === key)?.label ?? SIDO.find((s) => s.key === key)?.label ?? "국내";
}
