"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Exhibition, Genre } from "@/lib/types";
import { formatDate, formatPrice, parseDate, statusOf } from "@/lib/status";
import { KAKAO_MAP_KEY } from "@/lib/config";
import { RADIUS_STEPS, distanceM, formatDistance, radiusLabel, type MyLocation } from "@/lib/geo";
import Poster from "./Poster";
import Welcome from "./Welcome";
import type { PopularityData } from "@/lib/picks";
import type { Space } from "@/lib/spaces";
import type { TodayArt } from "@/lib/paintings";
import { futureKindOf } from "@/lib/future";
import { NEAR_ONLY_BELOW, matchLevel, searchTerms } from "@/lib/search";
import { loadLatest } from "@/lib/remote";
import { fetchApproved } from "@/lib/submissions";
import { useBookmarks } from "@/lib/bookmarks";
import { Guestbook, GuestbookLink, VoteSummary } from "./Reviews";
import { fetchVoteCounts, type VoteCount } from "@/lib/reviews";
import { SIDO, SEOUL_AREAS, sidoMap, seoulAreaOf, areaLabel } from "@/lib/regions";
import DropMenu from "./DropMenu";
import { askReminderPermission, onReminderTap, syncReminders } from "@/lib/reminders";
import LegalLinks from "./LegalLinks";
import SubmitForm from "./SubmitForm";
import { fetchNoteCounts } from "@/lib/reviews";
import Assistant, { AssistantButton } from "./Assistant";
import SvgMapView from "./map/SvgMapView";
import KakaoMapView from "./map/KakaoMapView";
import WorldMapView from "./map/WorldMapView";
import { POI_LABELS, type PoiCode } from "./map/types";

const GENRES: Genre[] = ["회화", "미디어", "사진", "조각·설치", "공예", "디자인", "기타"];
const POI_CODES: PoiCode[] = ["CS2", "CE7", "SW8"];
type StatusFilter = "all" | "on" | "upcoming";

const DESKTOP = 900;
/** 세계 지도에는 주변 장소·독립공간이 없다 (렌더링마다 새 값이 생기지 않게 밖에 둔다) */
const NO_POI = new Set<PoiCode>();
const NO_SPACES: Space[] = [];

/**
 * 지도 위에서 고르는 지역. 해외 전시는 나라 코드(country)로 나눈다:
 * US는 경도로 미국 서부(로키산맥 서쪽)·동부, JP는 일본, 그 밖(FR·GB·DE·IT 등 유럽 나라)은 유럽.
 */
type Region = "kr" | "usw" | "use" | "jp" | "eu";
type Abroad = Exclude<Region, "kr">;
const US_WEST_MAX_LON = -104;
const REGION_INFO: Record<Abroad, { label: string; short: string; bounds: [[number, number], [number, number]] }> = {
  usw: { label: "미국 서부", short: "서부", bounds: [[32.4, -124.8], [48.2, -116.5]] },
  use: { label: "미국 동부", short: "동부", bounds: [[25.4, -81.2], [42.6, -70.8]] },
  jp: { label: "일본", short: "일본", bounds: [[33.0, 130.0], [36.2, 140.2]] },
  eu: { label: "유럽", short: "유럽", bounds: [[47.8, -2.0], [53.6, 14.5]] },
};
/** '국외' 펼침 목록의 묶음 (제목이 있으면 그 아래에 짧은 이름으로) */
const ABROAD_GROUPS: { title?: string; regions: Abroad[] }[] = [{ title: "미국", regions: ["usw", "use"] }, { regions: ["jp"] }, { regions: ["eu"] }];
function regionOf(x: Exhibition): Abroad {
  if (x.country === "JP") return "jp";
  if (x.country === "US") return x.lon < US_WEST_MAX_LON ? "usw" : "use";
  return "eu";
}
/** 내려간 대화창 띠의 높이(px). globals.css의 --ai-peek과 같게 */
const AI_PEEK = 64;
const KAKAO_KEY = KAKAO_MAP_KEY;

/** 카카오맵 길찾기 주소. 출발지를 알면 출발지까지 넣는다. */
function directionsUrl(x: Exhibition, from: MyLocation | null): string {
  const to = `${encodeURIComponent(x.venue)},${x.lat},${x.lon}`;
  if (!from) return `https://map.kakao.com/link/to/${to}`;
  return `https://map.kakao.com/link/from/${encodeURIComponent("내 위치")},${from.lat},${from.lon}/to/${to}`;
}

/** 해외 전시인지 (country가 비어 있거나 "KR"이면 국내) */
function isOverseas(x: Exhibition): boolean {
  return !!x.country && x.country !== "KR";
}

/** 구글 지도 길찾기 (해외 전시용. 출발지는 구글 지도가 현재 위치로 채운다) */
function googleDirectionsUrl(x: Exhibition): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lon}`;
}

/** 목록·상세에 보일 관람료. 해외 전시는 원화가 아니라 원문 표기(예: "일반 $25")를 그대로 보여 준다 */
function priceLabel(x: Exhibition): string {
  if (x.priceText && (x.price !== null || isOverseas(x))) return x.priceText;
  return formatPrice(x.price);
}

/** 네이버 지도 웹 주소 (앱이 없거나 컴퓨터일 때). 장소 이름·주소로 검색해 연다. */
function naverWebUrl(x: Exhibition): string {
  return `https://map.naver.com/p/search/${encodeURIComponent(x.address ?? x.venue)}`;
}

/** 네이버 지도 앱 대중교통 길찾기 (출발지는 앱이 현재 위치로 채운다) */
function naverAppUrl(x: Exhibition): string {
  const q = new URLSearchParams({
    dlat: String(x.lat),
    dlng: String(x.lon),
    dname: x.venue,
    appname: typeof window !== "undefined" ? window.location.hostname : "andependant",
  });
  return `nmap://route/public?${q.toString()}`;
}

/** 두 전시 목록이 화면에 보이는 내용까지 같은지 (최신 자료를 받았을 때 다시 그릴지 정하는 데 쓴다) */
function sameExhibitions(a: Exhibition[], b: Exhibition[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (
      x.id !== y.id || x.title !== y.title || x.venue !== y.venue || x.startDate !== y.startDate || x.endDate !== y.endDate ||
      x.lat !== y.lat || x.lon !== y.lon || x.price !== y.price || x.thumbnail !== y.thumbnail || x.url !== y.url ||
      x.description !== y.description || x.address !== y.address || x.genre !== y.genre
    )
      return false;
  }
  return true;
}

/** 목록은 처음에 이만큼만 그리고, 아래로 내리면 더 붙인다 (전시 400여 개를 한꺼번에 그리면 앱이 처음 몇 초 멈춘다) */
const LIST_PAGE = 30;

function isMobile(): boolean {
  return typeof navigator !== "undefined" && /iPhone|iPad|iPod|Android/i.test(navigator.userAgent + (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent) ? " iPad" : ""));
}

/** 현재 위치 한 번 가져오기 */
function getPosition(): Promise<MyLocation> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) return reject(new Error("unsupported"));
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      reject,
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  });
}

function useDesktop() {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${DESKTOP}px)`);
    const update = () => setDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return desktop;
}

export default function ExhibitionMap({
  exhibitions: initialExhibitions,
  overseas: initialOverseas = [],
  isSample,
  popularity: initialPopularity,
  spaces,
  initialArt,
}: {
  exhibitions: Exhibition[];
  /** 해외(미국·일본·유럽) 전시. '국외'에서 지역을 고르면 이 목록과 세계 지도로 바뀐다 */
  overseas?: Exhibition[];
  isSample: boolean;
  popularity: PopularityData;
  spaces: Space[];
  initialArt: TodayArt | null;
}) {
  const desktop = useDesktop();
  // 배포 때 묶인 데이터로 먼저 그리고, 열리자마자 최신 데이터를 받아 바꾼다
  const [exhibitions, setExhibitions] = useState(initialExhibitions);
  const [popularity, setPopularity] = useState(initialPopularity);
  const [overseas, setOverseas] = useState(initialOverseas);
  // 지금 보는 지역: 국내(카카오맵) / 해외 지역(세계 지도)
  const [region, setRegion] = useState<Region>("kr");
  // 운영자가 승인한 '전시 등록 요청'은 Supabase에서 받아 함께 보여준다
  const [approved, setApproved] = useState<Exhibition[]>([]);
  // 전시별 방명록 글 수 (지도 이름표·목록에 표시)
  const [noteCounts, setNoteCounts] = useState<Map<string, number>>(new Map());
  // 상세 창에서 방명록을 새로 읽었을 때(글을 쓰거나 지운 뒤 포함) 그 전시 숫자만 고친다
  const updateNoteCount = useCallback((id: string, n: number | null) => {
    if (n === null) return;
    setNoteCounts((prev) => {
      if ((prev.get(id) ?? 0) === n) return prev;
      const next = new Map(prev);
      if (n) next.set(id, n);
      else next.delete(id);
      return next;
    });
  }, []);
  useEffect(() => {
    let alive = true;
    loadLatest().then((d) => {
      if (!alive) return;
      // 배포 때 묶인 자료와 같으면 바꾸지 않는다 → 목록·지도 핀·포스터를 처음부터 다시 그리는 일(시작 직후 버벅임)을 피한다
      if (d.exhibitions) setExhibitions((prev) => (sameExhibitions(prev, d.exhibitions!) ? prev : d.exhibitions!));
      if (d.overseas) setOverseas((prev) => (sameExhibitions(prev, d.overseas!) ? prev : d.overseas!));
      if (d.popularity) setPopularity((prev) => (prev.updatedAt === d.popularity!.updatedAt ? prev : d.popularity!));
    });
    fetchNoteCounts()
      .then((m) => alive && setNoteCounts(m))
      .catch(() => {});
    fetchApproved()
      .then((a) => alive && setApproved(a))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // 방명록의 추천·비추천 수 (지도 핀·목록·상세에 표시)
  const [voteCounts, setVoteCounts] = useState<Record<string, VoteCount>>({});
  const refreshVotes = useCallback(() => {
    fetchVoteCounts().then(setVoteCounts).catch(() => {});
  }, []);
  useEffect(() => {
    refreshVotes();
  }, [refreshVotes]);
  const upVotes = useMemo(() => {
    const o: Record<string, number> = {};
    for (const [id, c] of Object.entries(voteCounts)) if (c.up) o[id] = c.up;
    return o;
  }, [voteCounts]);

  const allExhibitions = useMemo(() => (approved.length ? [...exhibitions, ...approved] : exhibitions), [exhibitions, approved]);
  // 지도·목록·필터가 쓰는 전시: 고른 지역의 것만. (시작 화면·전시 도우미는 국내 전시만 쓴다)
  const byRegion = useMemo(() => {
    const m: Record<Abroad, Exhibition[]> = { usw: [], use: [], jp: [], eu: [] };
    for (const x of overseas) m[regionOf(x)].push(x);
    return m;
  }, [overseas]);
  // 국내에서 고른 지역: null(전국) / 시·도 key("busan") / 서울 동네 key("seoul:seongsu") — lib/regions.ts
  const [area, setArea] = useState<string | null>(null);
  const sidoOf = useMemo(() => sidoMap(allExhibitions), [allExhibitions]);
  const domesticItems = useMemo(() => {
    if (!area) return allExhibitions;
    if (area.startsWith("seoul:")) return allExhibitions.filter((x) => sidoOf.get(x.id) === "seoul" && seoulAreaOf(x) === area);
    return allExhibitions.filter((x) => sidoOf.get(x.id) === area);
  }, [allExhibitions, area, sidoOf]);
  // 펼침 목록에는 전시가 있는 지역만 보인다
  const areaHas = useMemo(() => {
    const set = new Set<string>();
    for (const x of allExhibitions) {
      if (statusOf(x).kind === "over") continue;
      const k = sidoOf.get(x.id);
      if (!k) continue;
      set.add(k);
      if (k === "seoul") {
        const a = seoulAreaOf(x);
        if (a) set.add(a);
      }
    }
    return set;
  }, [allExhibitions, sidoOf]);
  const regionItems = region === "kr" ? domesticItems : byRegion[region];

  // 관심 전시 (이 기기에 저장)
  const { saved, toggle: toggleBookmark } = useBookmarks();
  const savedList = useMemo(() => [...allExhibitions, ...overseas].filter((x) => saved.has(x.id)), [allExhibitions, overseas, saved]);
  // 앱스토어 앱: 저장한 전시 알림을 다시 예약한다 (처음 불러올 때 여러 번 바뀌므로 잠깐 기다렸다가 한 번)
  useEffect(() => {
    const t = setTimeout(() => syncReminders(savedList), 1500);
    return () => clearTimeout(t);
  }, [savedList]);
  const toggleSaved = async (id: string) => {
    const adding = !saved.has(id);
    toggleBookmark(id);
    if (adding && (await askReminderPermission())) syncReminders([...savedList, ...[...allExhibitions, ...overseas].filter((x) => x.id === id)]);
  };
  const [savedOnly, setSavedOnly] = useState(false);
  const [showSubmit, setShowSubmit] = useState(false);
  // 전시 도우미 대화창. 휴대폰에서 전시 카드를 누르면 "min"(아래로 내려가 띠만 남음)
  const [askMode, setAskMode] = useState<"closed" | "open" | "min">("closed");
  const askOpen = askMode !== "closed";
  const closeAsk = useCallback(() => setAskMode("closed"), []);
  // 전시 도우미가 짠 동선 (지도에 번호·점선으로 표시)
  const [routeReq, setRouteReq] = useState<{ ids: string[]; seq: number } | null>(null);
  // 전시 도우미가 찾은 전시만 지도·목록에 보이기 (다른 필터보다 앞선다)
  const [aiPick, setAiPick] = useState<{ ids: Set<string>; key: string; label: string } | null>(null);
  const [fitSeq, setFitSeq] = useState(0);

  const [query, setQuery] = useState("");
  // null = 아무것도 고르지 않음 (전체와 같은 결과)
  const [status, setStatus] = useState<StatusFilter | null>(null);
  const [genres, setGenres] = useState<Set<Genre>>(new Set());
  const [freeOnly, setFreeOnly] = useState(false);
  const [futureOnly, setFutureOnly] = useState(false);
  const [showSpaces, setShowSpaces] = useState(false);
  // '예술의 미래'만 볼 때는 독립공간 마름모도 감춘다
  const shownSpaces = useMemo(() => (showSpaces && !futureOnly ? spaces : []), [showSpaces, futureOnly, spaces]);
  // 켜면 전국의 해당 전시만 보이게 반경도 풀고, 끄면 모두 다시 보인다
  // 독립공간 마름모는 평소엔 감추고, 버튼을 켤 때만 보여 준다 (전시인 노란 별과 헷갈리지 않게)
  const spacesOn = showSpaces && !futureOnly;
  const toggleSpaces = () => {
    if (!spacesOn) setFutureOnly(false);
    setShowSpaces(!spacesOn);
  };
  const toggleFuture = () => {
    if (!futureOnly) setRadius(null);
    setFutureOnly(!futureOnly);
  };
  const [poi, setPoi] = useState<Set<PoiCode>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [listOpen, setListOpen] = useState(false);
  // 시작 화면: 앱을 열 때마다 한 번 (같은 탭에서 새로고침하면 다시 안 나옴)
  const [showWelcome, setShowWelcome] = useState(true);
  useEffect(() => {
    try {
      if (sessionStorage.getItem("welcome-dismissed")) setShowWelcome(false);
    } catch {}
  }, []);
  // 관계자 안내(/partners)의 '전시 등록 요청하기'로 들어오면(?submit=1) 시작 화면 없이 등록 창을 바로 연다
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("submit") !== "1") return;
    setShowWelcome(false);
    setShowSubmit(true);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const dismissWelcome = () => {
    setShowWelcome(false);
    try {
      sessionStorage.setItem("welcome-dismissed", "1");
    } catch {}
  };
  const listRef = useRef<HTMLElement>(null);
  const detailRef = useRef<HTMLElement>(null);
  const [sheetH, setSheetH] = useState(0);
  const swipe = useRef<{ y: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);
  const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<{ id: string; seq: number } | null>(null);
  const [myLoc, setMyLoc] = useState<MyLocation | null>(null);
  const [radius, setRadius] = useState<number | null>(null);
  const [locateSeq, setLocateSeq] = useState(0);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const selected = regionItems.find((x) => x.id === selectedId) ?? null;
  const route = useMemo(() => {
    if (!routeReq) return null;
    const stops = routeReq.ids.map((id) => allExhibitions.find((x) => x.id === id)).filter((x): x is Exhibition => !!x);
    return stops.length > 1 ? { stops, seq: routeReq.seq } : null;
  }, [routeReq, allExhibitions]);

  // 검색어에 맞는 정도 (2 정확, 1 비슷). 정확히 맞는 전시가 충분하면 비슷한 것은 뺀다
  const searchLevels = useMemo(() => {
    const terms = searchTerms(query);
    if (!terms.length) return null;
    const m = new Map<string, number>();
    let exact = 0;
    for (const x of regionItems) {
      const lv = matchLevel(x, terms);
      if (lv) m.set(x.id, lv);
      if (lv === 2) exact++;
    }
    if (exact >= NEAR_ONLY_BELOW) for (const [id, lv] of m) if (lv === 1) m.delete(id);
    return m;
  }, [regionItems, query]);

  const baseFiltered = useMemo(() => {
    if (aiPick && region === "kr") return regionItems.filter((x) => aiPick.ids.has(x.id) && statusOf(x).kind !== "over");
    return regionItems.filter((x) => {
      const st = statusOf(x).kind;
      if (st === "over") return false;
      if (status === "on" && !(st === "on" || st === "ending")) return false;
      if (status === "upcoming" && st !== "upcoming") return false;
      if (genres.size && !genres.has(x.genre)) return false;
      if (freeOnly && x.price !== 0) return false;
      if (futureOnly && !futureKindOf(x)) return false;
      if (savedOnly && !saved.has(x.id)) return false;
      // 띄어쓰기는 무시하고, 여러 낱말이면 모두 맞는 전시만. 줄임말·비슷한 이름도 찾는다 (lib/search.ts)
      if (searchLevels && !searchLevels.has(x.id)) return false;
      return true;
    });
  }, [regionItems, searchLevels, status, genres, freeOnly, futureOnly, savedOnly, saved, aiPick, region]);

  // 내 위치에서 각 전시까지 거리(미터)
  const dist = useMemo(() => {
    const m = new Map<string, number>();
    if (myLoc) for (const x of regionItems) m.set(x.id, distanceM(myLoc.lat, myLoc.lon, x.lat, x.lon));
    // 다른 나라 지도를 볼 때(가장 가까운 전시도 500km 넘게 떨어짐)는 거리가 의미 없으니 쓰지 않는다
    if (m.size && Math.min(...m.values()) > 500_000) return new Map<string, number>();
    return m;
  }, [regionItems, myLoc]);

  const inRadius = !!(myLoc && radius);
  const filteredRaw = useMemo(
    () => (myLoc && radius ? baseFiltered.filter((x) => (dist.get(x.id) ?? Infinity) <= radius) : baseFiltered),
    [baseFiltered, myLoc, radius, dist],
  );
  // 내용이 같으면 예전 배열을 그대로 쓴다: 관심 전시 불러오기·승인 전시 받기처럼 결과가 안 바뀌는 갱신에
  // 지도 핀 400여 개를 다시 만드는 일(시작 직후 버벅임)을 막는다
  const filteredPrev = useRef<Exhibition[]>([]);
  const filtered = useMemo(() => {
    const prev = filteredPrev.current;
    if (prev.length === filteredRaw.length && prev.every((x, i) => x === filteredRaw[i])) return prev;
    filteredPrev.current = filteredRaw;
    return filteredRaw;
  }, [filteredRaw]);

  // 목록: 조건(카테고리·검색·무료 등)에 맞는 전시 전체. 반경을 고르면 그 안으로 좁힌다.
  // 내 위치를 알면 가까운 순, 모르면 마감이 가까운 순.
  // 검색어가 있으면 정확히 맞는 전시를 먼저, 비슷한 전시를 그 뒤에.
  const visible = useMemo(() => {
    const arr = [...filtered];
    if (dist.size) arr.sort((a, b) => (dist.get(a.id) ?? 0) - (dist.get(b.id) ?? 0));
    else arr.sort((a, b) => +parseDate(a.endDate) - +parseDate(b.endDate));
    if (searchLevels) arr.sort((a, b) => (searchLevels.get(b.id) ?? 0) - (searchLevels.get(a.id) ?? 0));
    return arr;
  }, [filtered, dist, searchLevels]);
  // 목록을 나눠 그리기: 조건이 바뀌면 처음 30개부터, 아래 끝이 보이면 30개씩 더
  const [listLimit, setListLimit] = useState(LIST_PAGE);
  const moreRef = useRef<HTMLDivElement>(null);
  useEffect(() => setListLimit(LIST_PAGE), [query, status, genres, freeOnly, futureOnly, savedOnly, radius, myLoc, region, aiPick]);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || listLimit >= visible.length) return;
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) setListLimit((n) => n + LIST_PAGE);
      },
      { root: el.parentElement, rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [listLimit, visible.length]);
  // 검색어나 필터를 직접 바꾸면 '찾은 전시만 보기'는 끝낸다 (다른 조건이 안 먹는 것처럼 보이지 않게)
  useEffect(() => setAiPick(null), [query, status, genres, freeOnly, futureOnly, savedOnly]);
  const hasFilter = !!query.trim() || (status !== null && status !== "all") || genres.size > 0 || freeOnly || futureOnly || savedOnly;

  // ----- 내 위치 -----
  const locate = (preferred?: number) => {
    if (!("geolocation" in navigator)) {
      setLocError("이 브라우저에서는 위치를 확인할 수 없어요.");
      return;
    }
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy };
        setMyLoc(loc);
        setLocating(false);
        let r = preferred ?? radius;
        if (r == null) {
          // 전시가 3개 이상 들어오는 가장 작은 반경을 고른다
          const ds = baseFiltered.map((x) => distanceM(loc.lat, loc.lon, x.lat, x.lon));
          r = RADIUS_STEPS.find((step) => ds.filter((d) => d <= step).length >= 3) ?? RADIUS_STEPS[RADIUS_STEPS.length - 1];
        }
        // 내 주변을 볼 때는 고른 지역(예: 부산)을 풀어야 주변 전시가 보인다
        setArea(null);
        setRadius(r);
        setLocateSeq((n) => n + 1);
      },
      (err) => {
        setLocating(false);
        setLocError(
          err.code === err.PERMISSION_DENIED
            ? "위치 권한이 꺼져 있어요. 아이폰·아이패드는 설정 → 개인정보 보호 및 보안 → 위치 서비스 → Safari 웹 사이트에서 허용해 주세요."
            : err.code === err.TIMEOUT
              ? "위치를 찾는 데 시간이 너무 걸려요. 잠시 후 다시 눌러 주세요."
              : "지금은 위치를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.",
        );
      },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  };

  const chooseRadius = (r: number) => {
    if (!myLoc) {
      locate(r);
      return;
    }
    setArea(null);
    setRadius((cur) => (cur === r ? null : r));
    setLocateSeq((n) => n + 1);
  };

  useEffect(() => {
    if (!locError) return;
    const t = setTimeout(() => setLocError(null), 7000);
    return () => clearTimeout(t);
  }, [locError]);

  const onVisibleChange = useCallback((ids: Set<string>) => {
    setVisibleIds((prev) => {
      if (prev.size === ids.size && [...ids].every((id) => prev.has(id))) return prev;
      return ids;
    });
  }, []);

  // 목록 시트 높이를 재서 내 위치 버튼을 시트 바로 위에 둔다
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSheetH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 지도를 끌면 열린 목록을 내린다
  const onMapDrag = useCallback(() => setListOpen(false), []);

  // 목록 손잡이: 누르면 열고 닫기, 위로 밀면 열기, 아래로 밀면 닫기
  const headDown = (e: React.PointerEvent) => {
    swipe.current = { y: e.clientY, moved: false };
  };
  const headUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dy = e.clientY - s.y;
    if (Math.abs(dy) > 24) {
      setListOpen(dy < 0);
      skipClick.current = true;
    }
  };
  const headClick = () => {
    if (skipClick.current) {
      skipClick.current = false;
      return;
    }
    setListOpen((v) => !v);
  };

  // ----- 상세 창: 아래로 끌어서 닫기 (휴대폰) -----
  // 검색창 밖(지도·목록)을 누르면 키보드를 내린다
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const q = document.getElementById("q");
      if (q && document.activeElement === q && !(e.target as HTMLElement).closest(".search")) q.blur();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);

  const hasSelection = selectedId !== null;
  useEffect(() => {
    const el = detailRef.current;
    if (!el || desktop || !hasSelection) return;
    let startY = 0;
    let dy = 0;
    let dragging = false;
    let armed = false;

    const onStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement).closest(".lightbox, .cta, .rv-form, input, textarea, select")) return;
      // 창의 어느 곳이든 아래로 끌면 닫는다 (글을 읽던 중이어도)
      armed = true;
      startY = e.touches[0].clientY;
      dy = 0;
      dragging = false;
    };
    const onMove = (e: TouchEvent) => {
      if (!armed) return;
      const d = e.touches[0].clientY - startY;
      if (!dragging && d > 6) {
        dragging = true;
        el.style.transition = "none";
      }
      if (!dragging) return;
      dy = Math.max(0, d);
      e.preventDefault();
      el.style.transform = `translateY(${dy}px)`;
    };
    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      el.style.transition = "";
      if (dy > Math.min(140, el.offsetHeight * 0.22)) {
        el.style.transform = "translateY(105%)";
        setTimeout(() => {
          el.style.transform = "";
          setSelectedId(null);
        }, 240);
      } else {
        el.style.transform = "";
      }
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
      el.style.transform = "";
      el.style.transition = "";
    };
  }, [desktop, hasSelection]);

  // 휴대폰 → 컴퓨터 크기로 바뀌면 내려가 있던 대화창을 다시 편다
  useEffect(() => {
    if (desktop) setAskMode((m) => (m === "min" ? "open" : m));
  }, [desktop]);
  // 대화창 띠가 남아 있으면 그만큼 목록·상세·버튼을 올린다 (휴대폰)
  const peek = askMode === "min" && !desktop ? AI_PEEK : 0;

  const select = useCallback((id: string) => {
    setSelectedId(id);
    setListOpen(false);
  }, []);

  const openFromList = (id: string) => {
    select(id);
    setFocus((f) => ({ id, seq: (f?.seq ?? 0) + 1 }));
  };
  // 알림을 눌러 들어오면 그 전시로
  const openReminder = useRef<(id: string) => void>(() => {});
  openReminder.current = (id) => {
    const x = [...allExhibitions, ...overseas].find((e) => e.id === id);
    if (!x) return;
    dismissWelcome();
    setRegion(isOverseas(x) ? regionOf(x) : "kr");
    openFromList(id);
  };
  useEffect(() => onReminderTap((id) => openReminder.current(id)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  // 지역을 바꾸면 고른 전시·동선·반경을 비운다 (다른 나라 반경 안에는 전시가 없으니)
  const chooseRegion = (r: Region) => {
    if (r === region) return;
    setRegion(r);
    setSelectedId(null);
    setRadius(null);
    setListOpen(false);
  };

  // 국내 지역 고르기: 지도를 그 지역 전시에 맞추고, 반경·도우미 결과·고른 전시는 비운다
  const chooseArea = (a: string | null) => {
    setRegion("kr");
    setArea(a);
    setSelectedId(null);
    setRadius(null);
    setAiPick(null);
    setListOpen(false);
    setFitSeq((n) => n + 1);
  };

  const toggle = <T,>(set: React.Dispatch<React.SetStateAction<Set<T>>>, v: T) =>
    set((prev) => {
      const n = new Set(prev);
      if (n.has(v)) n.delete(v);
      else n.add(v);
      return n;
    });

  // 동선 전시는 반경·필터에 걸려 있어도 지도에 핀을 보여 준다
  const mapItems = useMemo(() => {
    if (!route || region !== "kr") return filtered;
    const have = new Set(filtered.map((x) => x.id));
    const missing = route.stops.filter((x) => !have.has(x.id));
    return missing.length ? [...filtered, ...missing] : filtered;
  }, [filtered, route, region]);

  const mapProps = {
    items: mapItems,
    selectedId,
    onSelect: select,
    onVisibleChange,
    focus,
    desktop,
    detailOpen: !!selected,
    poi,
    myLoc,
    radius,
    locateSeq,
    onMapDrag,
    spaces: shownSpaces,
    votes: upVotes,
    route: region !== "kr" ? null : route,
    noteCounts,
    fitSeq,
  };

  return (
    <div className={"app" + (peek ? " ai-peek" : "") + (selected && desktop ? " detail-open" : "")}>
      {region !== "kr" ? (
        <WorldMapView key={region} {...mapProps} poi={NO_POI} spaces={NO_SPACES} homeBounds={REGION_INFO[region].bounds} homeLabel={REGION_INFO[region].label} />
      ) : KAKAO_KEY ? (
        <KakaoMapView appKey={KAKAO_KEY} {...mapProps} />
      ) : (
        <SvgMapView {...mapProps} />
      )}

      <div className="top">
        <div className="bar">
          <button
            type="button"
            className="brand"
            aria-label="처음 화면으로"
            onClick={() => {
              setSelectedId(null);
              setListOpen(false);
              setShowWelcome(true);
            }}
          >
            앙데팡당<span aria-hidden="true">.</span>
          </button>
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              (document.getElementById("q") as HTMLInputElement | null)?.blur();
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-4-4" />
            </svg>
            <input id="q" type="search" placeholder="전시명, 미술관, 도시 검색" aria-label="검색" enterKeyHint="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          </form>
        </div>
        <div className="chips">
          {/* 국내: 누르면 전국 / 서울(동네 4곳) / 시·도 목록이 아래로 펼쳐진다 (lib/regions.ts) */}
          <DropMenu fixed className="region-drop" label={region === "kr" && area ? areaLabel(area) : "국내"} active={region === "kr"}>
            {(close) => {
              const pick = (k: string | null) => {
                chooseArea(k);
                close();
              };
              const on = (k: string | null) => region === "kr" && area === k;
              return (
                <>
                  <button type="button" className="drop-item" aria-pressed={on(null)} onClick={() => pick(null)}>전국</button>
                  {SIDO.filter((sd) => areaHas.has(sd.key)).map((sd) =>
                    sd.key === "seoul" ? (
                      <div key="seoul">
                        <button type="button" className="drop-item" aria-pressed={on("seoul")} onClick={() => pick("seoul")}>서울 전체</button>
                        {SEOUL_AREAS.filter((sa) => areaHas.has(sa.key)).map((sa) => (
                          <button key={sa.key} type="button" className="drop-item sub" aria-pressed={on(sa.key)} onClick={() => pick(sa.key)}>{sa.label}</button>
                        ))}
                      </div>
                    ) : (
                      <button key={sd.key} type="button" className="drop-item" aria-pressed={on(sd.key)} onClick={() => pick(sd.key)}>{sd.label}</button>
                    ),
                  )}
                </>
              );
            }}
          </DropMenu>
          {overseas.length > 0 && (
            <>
              {/* 국외: 누르면 미국(서부·동부)·일본·유럽 목록이 아래로 펼쳐진다. 다른 나라는 REGION_INFO·ABROAD_GROUPS에 추가 */}
              <DropMenu fixed className="region-drop" label={region === "kr" ? "국외" : REGION_INFO[region].label} active={region !== "kr"}>
                {(close) =>
                  ABROAD_GROUPS.map((g) => {
                    const rs = g.regions.filter((r) => byRegion[r].length > 0);
                    if (!rs.length) return null;
                    return (
                      <div key={rs.join()}>
                        {g.title && <p className="drop-h">{g.title}</p>}
                        {rs.map((r) => (
                          <button
                            key={r}
                            type="button"
                            className={"drop-item" + (g.title ? " sub" : "")}
                            aria-pressed={region === r}
                            onClick={() => {
                              chooseRegion(r);
                              close();
                            }}
                          >
                            {g.title ? REGION_INFO[r].short : REGION_INFO[r].label}
                          </button>
                        ))}
                      </div>
                    );
                  })
                }
              </DropMenu>
              <span className="sep" />
            </>
          )}
          {/* 장르: 누르면 장르 목록이 펼쳐지고 여러 개를 고를 수 있다 */}
          <DropMenu fixed className="genre-drop" label={genres.size === 0 ? "장르" : genres.size === 1 ? [...genres][0] : `장르 ${genres.size}`} active={genres.size > 0}>
            {() => (
              <>
                <button type="button" className="drop-item" aria-pressed={genres.size === 0} onClick={() => setGenres(new Set())}>
                  모든 장르
                </button>
                {GENRES.map((g) => (
                  <button key={g} type="button" className="drop-item" aria-pressed={genres.has(g)} onClick={() => toggle(setGenres, g)}>
                    {g}
                  </button>
                ))}
              </>
            )}
          </DropMenu>
          <span className="sep" />
          {/* 기간: '진행 중'을 누르면 아래로 진행 중 / 개막 예정 / 모두 보기가 펼쳐진다 (안 고르면 모두 보임) */}
          <DropMenu fixed className="status-drop" label={status === "upcoming" ? "개막 예정" : "진행 중"} active={status === "on" || status === "upcoming"}>
            {(close) =>
              ([["on", "진행 중"], ["upcoming", "개막 예정"], [null, "모두 보기"]] as [StatusFilter | null, string][]).map(([k, l]) => (
                <button
                  key={l}
                  type="button"
                  className="drop-item"
                  aria-pressed={k === null ? status === null || status === "all" : status === k}
                  onClick={() => {
                    setStatus(k);
                    close();
                  }}
                >
                  {l}
                </button>
              ))
            }
          </DropMenu>
          {/* 첫 줄 끝에 들어가게 하트만 (휴대폰 폭에서 글자까지 넣으면 잘림) */}
          <button className="chip saved" aria-pressed={savedOnly} aria-label="저장한 전시만 보기" title="저장한 전시" onClick={() => setSavedOnly((v) => !v)}>♥{saved.size ? ` ${saved.size}` : ""}</button>
        </div>
        <div className="drops">
          <DropMenu fixed label={inRadius && radius ? `거리 ${radiusLabel(radius)}` : "거리"} active={inRadius}>
            {(close) => (
              <>
                <p className="drop-h">내 위치에서</p>
                {RADIUS_STEPS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    className="drop-item"
                    aria-pressed={inRadius && radius === r}
                    onClick={() => {
                      if (!(inRadius && radius === r)) chooseRadius(r);
                      close();
                    }}
                  >
                    {radiusLabel(r)} 안
                  </button>
                ))}
                <button
                  type="button"
                  className="drop-item"
                  aria-pressed={!inRadius}
                  onClick={() => {
                    setRadius(null);
                    close();
                  }}
                >
                  제한 없음
                </button>
              </>
            )}
          </DropMenu>
          {KAKAO_KEY && region === "kr" && (
            <DropMenu fixed label={poi.size ? `편의시설 ${poi.size}` : "편의시설"} active={poi.size > 0}>
              {() =>
                POI_CODES.map((c) => (
                  <button key={c} type="button" className={`drop-item poi-item poi-${c}-item`} aria-pressed={poi.has(c)} onClick={() => toggle(setPoi, c)}>
                    {POI_LABELS[c]}
                  </button>
                ))
              }
            </DropMenu>
          )}
          {/* 2026-12-21 사용자 요청: 무료만·예술의 미래는 편의시설 오른쪽 줄로 (저장한 전시는 첫 줄 끝) */}
          <button className="chip free" aria-pressed={freeOnly} onClick={() => setFreeOnly((v) => !v)}>무료만</button>
          <button className="chip future" aria-pressed={futureOnly} onClick={toggleFuture}>예술의 미래</button>
        </div>
        <div className="legend-row">
          <button type="button" className="future-legend" aria-pressed={futureOnly} onClick={toggleFuture} title="누르면 이 전시들만 지도에 남아요">
            <span className="mk-star" aria-hidden="true" />
            미래가 기대되는 작은 전시들
          </button>
          {/* 독립공간 마름모 켜기·끄기 (평소엔 꺼짐) */}
          {KAKAO_KEY && region === "kr" && spaces.length > 0 && (
            <button type="button" className="future-legend space-legend" aria-pressed={spacesOn} onClick={toggleSpaces} title="작가나 작은 단체가 운영하는 전시 공간이에요. 누르면 지도에 보이거나 감춰요">
              <span className="space-mark" aria-hidden="true" />
              독립 전시공간
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        className={"locate" + (myLoc ? " on" : "") + (locating ? " busy" : "")}
        style={!desktop && sheetH ? { bottom: peek ? `calc(${sheetH + 14 + peek}px + env(safe-area-inset-bottom, 0px))` : sheetH + 14 } : undefined}
        aria-label="내 위치로 이동"
        onClick={() => locate()}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="4" fill={myLoc ? "currentColor" : "none"} />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="8" />
        </svg>
      </button>
      {locError && <div className="map-msg" role="alert">{locError}</div>}
      {route && (
        <div className="route-banner" role="status">
          <button
            type="button"
            className="route-back"
            onClick={() => {
              // 다른 곳(미국 지도 포함)을 보고 있어도 동선이 보이는 자리로 돌아온다
              setRegion("kr");
              setSelectedId(null);
              setListOpen(false);
              const again = () => setRouteReq((r) => r && { ...r, seq: r.seq + 1 });
              // 미국 지도에서 돌아올 때는 국내 지도가 다시 뜬 뒤에 맞춘다
              if (region === "kr") again();
              else setTimeout(again, 700);
            }}
          >
            <span className="route-banner-dot" aria-hidden="true" />
            동선 {route.stops.length}곳 다시 보기
          </button>
          <button type="button" onClick={() => setRouteReq(null)} aria-label="동선 지우기">지우기</button>
        </div>
      )}
      {aiPick && region === "kr" && !route && (
        <div className="route-banner pick-banner" role="status">
          <span className="pick-banner-mark" aria-hidden="true">✦</span>
          <span className="pick-banner-text">&apos;{aiPick.label}&apos; {filtered.length}곳만 보여요</span>
          <button type="button" onClick={() => setAiPick(null)} aria-label="찾은 전시 보기 끝내기">모두 보기</button>
        </div>
      )}
      {!askOpen && (
        <AssistantButton
          style={!desktop && sheetH ? { bottom: sheetH + 14 } : undefined}
          onClick={() => {
            setListOpen(false);
            setAskMode("open");
          }}
        />
      )}

      {showWelcome && (
        <Welcome
          exhibitions={allExhibitions}
          popularity={popularity}
          onPick={(id) => {
            dismissWelcome();
            setRegion("kr");
            openFromList(id);
          }}
          onNear={() => {
            dismissWelcome();
            locate();
          }}
          onBrowse={dismissWelcome}
          initialArt={initialArt}
        />
      )}

      <section ref={listRef} className={"list" + (listOpen ? " open" : "")}>
        <button
          className="list-head"
          type="button"
          aria-expanded={listOpen}
          aria-label={listOpen ? "목록 내리기" : "목록 올리기"}
          onPointerDown={headDown}
          onPointerUp={headUp}
          onPointerCancel={() => {
            swipe.current = null;
          }}
          onClick={headClick}
        >
          <span className="grab" />
          <span className="list-title">
            <h2>{inRadius && radius ? `내 위치 ${radiusLabel(radius)} 안 전시` : hasFilter ? "조건에 맞는 전시" : region !== "kr" ? `${REGION_INFO[region].label} 전시` : area ? `${areaLabel(area)} 전시` : "전국 전시"}</h2>
            <small>
              {`${visible.length}개 · ${dist.size ? "가까운 순" : "마감 임박 순"}`}
              <span className="list-toggle">{listOpen ? "접기 ▾" : "펼치기 ▴"}</span>
            </small>
          </span>
        </button>
        <div className="items">
          {visible.length === 0 ? (
            <div className="empty">
              {inRadius && radius ? (
                <>내 위치 {radiusLabel(radius)} 안에는 조건에 맞는 전시가 없어요.<br />위쪽 ‘거리’에서 더 넓혀 보세요.</>
              ) : (
                <>조건에 맞는 전시가 없어요.<br />카테고리나 검색어를 바꿔 보세요.</>
              )}
            </div>
          ) : (
            visible.slice(0, listLimit).map((x) => {
              const st = statusOf(x);
              return (
                <button key={x.id} className={"item" + (x.id === selectedId ? " sel" : "")} onClick={() => openFromList(x.id)}>
                  <Poster exhibition={x} className="thumb" />
                  <span className="t">
                    <h3>{saved.has(x.id) && <span className="saved-dot" aria-label="저장한 전시">♥ </span>}{x.title}
                      {!!noteCounts.get(x.id) && <span className="lab-n item-n" aria-label={`방명록 ${noteCounts.get(x.id)}개`}>{noteCounts.get(x.id)}</span>}
                    </h3>
                    <p>
                      {st.kind === "ending" ? <span className="tag end">{st.label}</span> : st.kind === "upcoming" ? <span className="tag up">{st.label}</span> : <span className="tag">{x.genre}</span>}
                      {dist.has(x.id) && <span className="dist">{formatDistance(dist.get(x.id)!)}</span>}
                      {x.venue} · {x.city}
                    </p>
                    <p>
                      {formatDate(x.startDate)} – {formatDate(x.endDate)}
                      {!!upVotes[x.id] && <span className="item-vote" aria-label={`추천 ${upVotes[x.id]}`}> · 👍 {upVotes[x.id]}</span>}
                    </p>
                  </span>
                  <span className={"price" + (x.price === 0 ? " free" : "")}>{isOverseas(x) && x.price !== 0 ? (x.priceText ? "유료" : formatPrice(x.price)) : formatPrice(x.price)}</span>
                </button>
              );
            })
          )}
          {listLimit < visible.length && <div ref={moreRef} className="list-more" aria-hidden="true" />}
          <button type="button" className="submit-link" onClick={() => setShowSubmit(true)}>
            찾는 전시가 없나요? <b>전시 등록 요청하기</b>
          </button>
          <LegalLinks partnersLabel="전시 정보 수정·문의" />
          {isSample && <div className="note">지금은 화면 확인용 예시 데이터가 표시돼요. 공공데이터 수집이 시작되면 실제 전시로 바뀝니다.</div>}
        </div>
      </section>

      <div className={"scrim" + (selected && !desktop ? " show" : "")} onClick={() => setSelectedId(null)} />
      <aside ref={detailRef} className={"detail" + (selected ? " show" : "")} aria-live="polite">
        {selected && (
          <Detail
            x={selected}
            distance={dist.get(selected.id)}
            myLoc={myLoc}
            onLocated={setMyLoc}
            onClose={() => setSelectedId(null)}
            isSaved={saved.has(selected.id)}
            onToggleSaved={() => toggleSaved(selected.id)}
            votes={voteCounts[selected.id]}
            onVotesChanged={refreshVotes}
            onNoteCount={updateNoteCount}
          />
        )}
      </aside>
      <Assistant
        open={askOpen}
        minimized={askMode === "min" && !desktop}
        selectedId={selectedId}
        routeIds={routeReq?.ids ?? null}
        pickKey={aiPick?.key ?? null}
        onShowOnMap={(ids, label) => {
          setRegion("kr");
          setArea(null);
          setSelectedId(null);
          setListOpen(false);
          setRouteReq(null);
          // 검색어·반경이 남아 있으면 찾은 전시가 가려지니 풀어 둔다
          setRadius(null);
          if (!desktop) setAskMode("min");
          setAiPick({ ids: new Set(ids), key: ids.join(), label });
          setFitSeq((n) => n + 1);
        }}
        onShowRoute={(ids) => {
          setAiPick(null);
          setRegion("kr");
          setArea(null);
          setSelectedId(null);
          setListOpen(false);
          // 반경 원이 남아 있으면 동선이 원 밖으로 나가 헷갈리니 풀어 둔다
          setRadius(null);
          if (!desktop) setAskMode("min");
          setRouteReq((r) => ({ ids, seq: (r?.seq ?? 0) + 1 }));
        }}
        exhibitions={allExhibitions}
        popularity={popularity}
        onClose={closeAsk}
        onRestore={() => setAskMode("open")}
        onOpenExhibition={(id) => {
          // 대화창은 닫지 않는다: 휴대폰은 아래로 내려 띠만 남기고, 컴퓨터는 상세 창 왼쪽으로 비켜 선다
          if (!desktop) setAskMode("min");
          setRegion("kr");
          openFromList(id);
        }}
      />
      {showSubmit && <SubmitForm onClose={() => setShowSubmit(false)} />}
    </div>
  );
}

function Detail({ x, distance, myLoc, onLocated, onClose, isSaved, onToggleSaved, votes, onVotesChanged, onNoteCount }: {
  x: Exhibition;
  distance?: number;
  myLoc: MyLocation | null;
  onLocated: (loc: MyLocation) => void;
  onClose: () => void;
  isSaved: boolean;
  onNoteCount: (id: string, n: number | null) => void;
  onToggleSaved: () => void;
  votes?: VoteCount;
  onVotesChanged: () => void;
}) {
  const st = statusOf(x);
  const [finding, setFinding] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [noteCount, setNoteCount] = useState<number | null>(null);

  // 다른 전시로 바뀌면 크게 보기·길찾기 고르기를 닫는다
  useEffect(() => {
    setZoomed(false);
    setRouteOpen(false);
  }, [x.id]);

  // 길찾기 고르기 창: Esc로 닫기
  useEffect(() => {
    if (!routeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setRouteOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [routeOpen]);

  // 크게 보기 중에는 Esc가 크게 보기만 닫게 한다
  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setZoomed(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [zoomed]);

  // 위치 권한을 이미 허용한 기기면, 상세를 여는 순간 조용히 위치를 받아 둔다 → 길찾기를 누르면 바로 출발지가 들어간다
  useEffect(() => {
    if (myLoc || !navigator.permissions?.query) return;
    let alive = true;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((s) => {
        if (s.state === "granted") getPosition().then((loc) => alive && onLocated(loc)).catch(() => {});
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [x.id, myLoc, onLocated]);

  // 내 위치를 아직 모르면: 이 화면에서 위치를 물어본 뒤 같은 탭에서 카카오맵 길찾기로 이동한다.
  // (예전엔 빈 새 창을 먼저 열었는데, 아이폰·아이패드에서 위치 질문이 뒤에 숨어 빈 화면만 남았다)
  const openDirections = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (myLoc) return; // 링크에 이미 출발지가 들어 있다 → 새 탭으로 바로 열림
    e.preventDefault();
    if (finding) return;
    setFinding(true);
    getPosition()
      .then((loc) => {
        onLocated(loc);
        return directionsUrl(x, loc);
      })
      .catch(() => directionsUrl(x, null))
      .then((url) => {
        setFinding(false);
        setRouteOpen(false);
        window.location.href = url;
      });
  };

  // 네이버 지도: 휴대폰이면 앱으로 바로 길찾기, 앱이 없으면 잠시 뒤 네이버 지도 웹으로.
  const openNaver = (e: React.MouseEvent<HTMLAnchorElement>) => {
    setRouteOpen(false);
    if (!isMobile()) return; // 컴퓨터: 링크(웹 검색)가 새 탭으로 열림
    e.preventDefault();
    const web = naverWebUrl(x);
    const started = Date.now();
    const timer = window.setTimeout(() => {
      // 앱으로 넘어갔으면 화면이 가려져 있다 → 웹으로 보내지 않는다
      if (document.visibilityState === "visible" && Date.now() - started < 3000) window.location.href = web;
    }, 1500);
    const cancel = () => {
      if (document.visibilityState === "hidden") window.clearTimeout(timer);
    };
    document.addEventListener("visibilitychange", cancel, { once: true });
    window.location.href = naverAppUrl(x);
  };
  return (
    <>
      <div className="d-grab" aria-hidden="true"><span /></div>
      <button className="d-close" type="button" aria-label="닫기" onClick={onClose}>×</button>
      <div className="d-scroll">
        {x.thumbnail ? (
          <div className="poster has-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="poster-bg" src={x.thumbnail} alt="" aria-hidden="true" />
            <button type="button" className="poster-link" onClick={() => setZoomed(true)} aria-label="포스터 크게 보기">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="poster-full" src={x.thumbnail} alt={`${x.title} 포스터`} />
              <span className="poster-zoom-hint" aria-hidden="true">크게 보기</span>
            </button>
          </div>
        ) : (
          <div className="poster"><Poster key={x.id} exhibition={x} className="poster-img" /></div>
        )}
        <div className="d-body">
          <div>
            <span className={"tag" + (st.kind === "ending" ? " end" : st.kind === "upcoming" ? " up" : "")}>{st.label}</span>
            <span className="tag">{x.genre}</span>
            <h2>{x.title}</h2>
            {votes && <VoteSummary up={votes.up} down={votes.down} />}
            <GuestbookLink count={noteCount} onClick={() => document.getElementById("reviews")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
            <div className="d-venue">
              {x.venue} · {x.city}
              {distance !== undefined && <> · 내 위치에서 {formatDistance(distance)}</>}
            </div>
          </div>
          <dl className="facts">
            <dt>기간</dt><dd>{formatDate(x.startDate)} – {formatDate(x.endDate)}</dd>
            {x.hours && (<><dt>관람 시간</dt><dd>{x.hours}</dd></>)}
            <dt>관람료</dt><dd>{priceLabel(x)}</dd>
            <dt>장소</dt><dd>{x.address ?? x.venue}</dd>
          </dl>
          {x.description ? (
            <p className="desc">{x.description}</p>
          ) : (
            <p className="desc-empty">
              이 전시는 소개글이 제공되지 않았어요.
              {x.url ? " 아래 '전시 안내 보기'에서 자세한 내용을 볼 수 있어요." : ""}
            </p>
          )}
          <Guestbook
            exhibitionId={x.id}
            onCount={(n) => {
              setNoteCount(n);
              onNoteCount(x.id, n);
            }}
            onSaved={onVotesChanged}
          />
        </div>
      </div>
      <div className="cta">
        <button type="button" className={"btn ghost save-btn" + (isSaved ? " on" : "")} aria-pressed={isSaved} aria-label={isSaved ? "저장 취소" : "관심 전시로 저장"} onClick={onToggleSaved}>
          {isSaved ? "♥" : "♡"}
        </button>
        <div className="route">
          <button type="button" className="btn ghost" aria-haspopup="menu" aria-expanded={routeOpen} aria-busy={finding} onClick={() => setRouteOpen((v) => !v)}>
            {finding ? "위치 확인 중…" : "길찾기"}
          </button>
          {routeOpen && (
            <>
              <div className="route-scrim" aria-hidden="true" onClick={() => setRouteOpen(false)} />
              <div className="route-menu" role="menu" aria-label="어느 지도로 길찾기 할까요?">
                {isOverseas(x) ? (
                  <a role="menuitem" href={googleDirectionsUrl(x)} target="_blank" rel="noopener noreferrer" onClick={() => setRouteOpen(false)}>
                    <span className="route-dot google" aria-hidden="true" />구글 지도
                  </a>
                ) : (
                <>
                <a role="menuitem" href={directionsUrl(x, myLoc)} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (myLoc) setRouteOpen(false); openDirections(e); }}>
                  <span className="route-dot kakao" aria-hidden="true" />카카오맵
                </a>
                <a role="menuitem" href={naverWebUrl(x)} target="_blank" rel="noopener noreferrer" onClick={openNaver}>
                  <span className="route-dot naver" aria-hidden="true" />네이버 지도
                </a>
                </>
                )}
              </div>
            </>
          )}
        </div>
        {x.url ? (
          <a className="btn" href={x.url} target="_blank" rel="noopener noreferrer">
            {x.price ? "예매하기" : "전시 안내 보기"}
          </a>
        ) : (
          <button className="btn" disabled>{x.price === 0 ? "무료 관람 · 예매 없이 입장" : "예매 링크 준비 중"}</button>
        )}
      </div>
      {zoomed && x.thumbnail && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${x.title} 포스터`} onClick={() => setZoomed(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={x.thumbnail} alt={`${x.title} 포스터`} onClick={(e) => e.stopPropagation()} />
          <button type="button" className="lightbox-close" aria-label="닫기" onClick={() => setZoomed(false)} autoFocus>
            ×
          </button>
          <p className="lightbox-hint">두 손가락으로 확대할 수 있어요 · 바깥을 누르면 닫혀요</p>
        </div>
      )}
    </>
  );
}
