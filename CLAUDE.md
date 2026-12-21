# 앙데팡당 (exhibition-news)

앱 이름: **앙데팡당** — 1884년 파리 앙데팡당전(심사·상 없이 누구나 출품)에서 따옴. 소개글: "누구의 전시든, 지도 위에 평등하게". (2026-11-17, 예전 이름 '전시지도')

전국에서 열리는 미술 전시를 지도에서 찾아보는 웹앱. 지도에서 전시를 고르면 상세 정보가 나오고, 유료 전시는 예매처로 연결한다.

## 일하는 방식

- 사용자는 비개발자이며 아이패드·휴대폰만 쓴다. 설명은 한국어로, 쉬운 말로 한다. 터미널 명령을 시키지 않는다.
- 기능 하나 = 브랜치 하나 = PR 하나. `main`에 직접 푸시하지 않는다.
- PR 설명에는 "무엇이 바뀌었는지 / 확인하는 방법(미리보기 링크에서 어디를 눌러 보면 되는지)"을 쓴다.
- 작업을 마치면 `docs/ROADMAP.md`의 체크 상태를 갱신한다.
- 사용자가 직접 해야 하는 일(가입, 키 발급, 결제, 본인 인증)은 단계별로 안내하고, 키는 채팅이 아니라 GitHub Secrets / Netlify 환경변수에 넣도록 한다.

## 구조

- `app/` — Next.js App Router. `page.tsx`가 데이터를 읽어 `ExhibitionMap`에 넘긴다.
- `components/ExhibitionMap.tsx` — 필터, 목록 시트, 상세 패널, 지도 엔진 선택 (클라이언트 컴포넌트).
- `components/map/KakaoMapView.tsx` — 카카오맵 (환경변수 `NEXT_PUBLIC_KAKAO_MAP_KEY`가 있을 때). 전시 핀·묶음(clusterer)·주변 편의점/카페/지하철역(장소 카테고리 검색 CS2/CE7/SW8).
- `components/map/WorldMapView.tsx` + `data/overseas-exhibitions.json` — 해외(미국 서부·동부, 일본, 유럽) 전시. 카카오맵은 한국 밖이 거의 안 그려져서, 지도 위 '국내 / 국외' 칩으로 고르면(2026-12-21 사용자 요청: '국외'를 누르면 아래로 '미국 — 서부·동부 / 일본 / 유럽' 목록이 펼쳐짐(2026-12-21 일본·유럽 추가, `ABROAD_GROUPS`; 나라는 `country`로 가름: US→경도로 서부·동부, JP→일본, 그 밖(GB·FR·DE·IT·ES·NL 등)→유럽; 고른 지역에 전시가 없으면 목록에서 숨김). `DropMenu`의 `fixed`(가로로 넘기는 칩 줄이 목록을 잘라 내지 않게 화면 기준으로 띄움). 고르면 칩 글자가 '미국 서부' 등으로 바뀜. 다른 나라를 넣을 땐 이 목록에 추가(서부·동부는 경도 -104°로 나눔, `REGION_INFO`) Leaflet 1.9.4(unpkg에서 불러옴)+OpenStreetMap 바탕 지도로 바뀐다(출처 표시 필수). 해외 전시는 `country`("US"·"JP"·"GB"·"FR"·"DE" 등), `city`는 한글 도시 이름(도쿄·런던·파리·베를린…), `address`는 영문(로마자) 주소, 제목은 영어 제목(일본 전시는 괄호에 원제), 관람료는 `priceText`(예: "일반 $25", "일반 £19", "일반 ¥1,800", "일반 €16")에 원문대로, 무료면 `price: 0`. 길찾기는 구글 지도. 국내 전시와 섞지 않는다: 시작 화면·전시 도우미·대중을 위한 탭은 국내만. 주변 장소·독립공간·동선은 국내 지도에만 있다. 해외 지도를 열 때는 지도가 열리기 전의 '내 위치' 신호를 무시하고(안 그러면 한국으로 되돌아감, 2026-12-19 고침), 가장 가까운 전시도 500km 넘게 떨어져 있으면 거리 표시·가까운 순 정렬을 쓰지 않는다.
- 국내 지역(2026-12-21 사용자 요청): '국내ˇ' 펼침 목록 — 전국 / 서울 전체(+동네: 삼청·종로, 한남·이태원, 성수, 을지로·충무로, 홍대·연남, 강남·청담(도산공원·청담·신사)) / 시·도(부산·대구·인천·광주·전남·대전·울산·세종·경기·강원·충북·충남·전북·경북·경남·제주, 표준 순서). `lib/regions.ts`: 시·도는 주소 첫 낱말 → city 순으로 보고(광주·전남은 2026년 통합으로 하나, 주소 '전남광주통합특별시'), 둘 다 모르면 가장 가까운 전시를 따름. 서울 동네는 중심점 반경(`SEOUL_AREAS`, 겹치면 가까운 쪽), 밖의 서울 전시는 '서울 전체'에서만. 진행 중·예정 전시가 없는 지역은 숨김. 고르면 지도가 그 지역 전시에 맞춰지고(`fitSeq`) 목록 제목이 '부산 전시'처럼 바뀜. 내 위치·반경·도우미 결과를 쓰면 지역은 풀림(`area`=null). 긴 목록은 `DropMenu` fixed가 화면 높이에 맞춰 스크롤.
- 지도 위 메뉴 배치(2026-12-21 사용자 요청): 첫 줄 '국내ˇ 국외ˇ 장르ˇ 진행 중ˇ ♥'(♥ = 저장한 전시만, 휴대폰 폭에 맞게 하트와 개수만), 둘째 줄 '거리ˇ 편의시설ˇ 무료만 예술의 미래'(`.drops`, 옆으로 넘김; 그래서 거리·편의시설 목록도 `fixed`). '진행 중ˇ'을 누르면 진행 중 / 개막 예정 / 모두 보기(안 고르면 모두 보임, 칩 글자는 '진행 중' 또는 '개막 예정').
- 장르: 지도 위 칩 줄의 '국내 / 국외' 옆 '장르ˇ' 펼침 메뉴(2026-12-21 사용자 요청, 예전엔 장르 칩이 줄 끝에 나열됨). 여러 개 고를 수 있고 '모든 장르'로 풀림. 하나면 칩 글자가 그 장르, 여럿이면 '장르 N'.
- `components/map/SvgMapView.tsx` — 키가 없을 때 쓰는 임시 윤곽 지도. `components/map/types.ts`의 `MapViewProps`를 두 지도가 같이 따른다.
- `components/Welcome.tsx` — 시작 화면(세션마다 한 번): 오늘 열려 있는 전시 수, 대중픽/예술의 미래 탭, 내 주변/전국 버튼.
- 시작 화면 그림 띠(`PatternBand`, `public/pattern/01~11.jpg`): 사용자(앱 만든 사람) 본인 그림의 한 부분을 같은 크기 동그라미로 엇갈려 배치, 날마다 순서가 돌아감. 첫 화면 아래 버튼 위로 '대중을 위한·예술의 미래' 탭 줄이 살짝 보이도록 화면 높이에 맞춰 띠를 3줄→2줄→1줄로 줄이고 동그라미 크기를 맞춘다(`fitBand`, `PICKS_PEEK`). 사람 얼굴·몸이 크게 나온 그림, 글자·상표가 든 그림은 넣지 않는다.
- `lib/picks.ts` — `data/popularity.json`(대중픽) 읽기.
- `lib/future.ts` — '예술의 미래' 분류(졸업전시·실험전시·작가전): `tags`가 있으면 우선, 없으면 제목·장소·소개글 키워드로 추정. 큰 기관(미술관·문화재단 등) 개인전은 작가전에서 뺀다.
- `lib/spaces.ts` + `data/spaces.json` — 독립공간 목록. 지도에 보라색 마름모 핀(장소라서 전시가 없어도 표시). 전시에 붙는 노란 별과 헷갈리지 않게 평소엔 감추고 별 범례 옆 '독립 전시공간' 버튼(`.space-legend`)을 켤 때만 보인다. 좌표가 없으면 브라우저에서 카카오 장소 검색(`search`)으로 찾되 주소에 `area` 글자가 있을 때만 쓴다.
- `data/manual-exhibitions.json` — 공공데이터에 없는 전시를 직접 넣는 곳(졸업전시, 독립공간 전시). `Exhibition` 형태, `source: "manual"`, `tags`로 분류 지정. 흔히 다르게 부르는 이름은 `keywords`(예: 갤러리현대 → "현대갤러리", "현대화랑")에 넣는다. `lib/data.ts`가 합친다.
- `components/Poster.tsx` — 썸네일이 없을 때 장르별 생성 포스터.
- `lib/types.ts` — `Exhibition` 타입. 모든 데이터는 이 형태를 따른다.
- `lib/data.ts` — 데이터 읽기. `data/exhibitions.json`이 비어 있으면 `lib/sample-exhibitions.ts` 예시 데이터를 쓴다. DB로 옮길 때 이 파일만 바꾼다.
- `lib/korea-map.ts` — 임시 SVG 지도 윤곽 (SvgMapView 전용).
- `scripts/fetch-exhibitions.mjs` — 공공데이터 수집기 (의존성 없음, Node 20+).
- `scripts/fetch-popularity.mjs` — 대중픽: 네이버 블로그 검색 API로 전시별 최근 30일 글 수. 검색 API는 NAVER API HUB(네이버 클라우드 플랫폼)로 이전됨: `https://naverapihub.apigw.ntruss.com/search/v1/blog`, 헤더 `X-NCP-APIGW-API-KEY-ID`/`X-NCP-APIGW-API-KEY`. GitHub Secrets `NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET`(API HUB 키) 없으면 건너뜀.
- `.github/workflows/fetch-exhibitions.yml` — 한국시간 9·12·15·18·24시에 수집 후 `data/` 커밋 → 끝나면 Pages 재배포.
- `lib/remote.ts` — 앱이 열릴 때 GitHub raw(`DATA_BASE`)에서 최신 `data/*.json`을 받아 화면을 바꾼다. 실패하면 배포 때 묶인 데이터를 쓴다. (저장소가 공개여야 동작)
- `lib/clean.ts` — 깨진 HTML 글자 정리 (서버·브라우저 공용).
- **Supabase** (방명록·전시 등록 요청): `lib/supabase.ts`(라이브러리 없이 REST, 기기마다 익명 로그인), `lib/reviews.ts`, `lib/submissions.ts`, `components/Reviews.tsx`, `components/SubmitForm.tsx`. 테이블·보안 규칙은 `docs/supabase.sql`(SQL Editor에 붙여 실행). URL·anon 키는 `lib/config.ts`(공개용 값). 비어 있으면 리뷰·등록은 '준비 중'.
  - 방명록(표 이름 `reviews`): 별점 없이 감상 한마디 + 정보 태그(`lib/reviews.ts`의 `NOTE_TAGS`). 전시별 글 수는 `fetchNoteCounts()`로 한 번에 받아 지도 핀 오른쪽의 동그란 흰 말풍선(테두리 없음, 왼쪽 짧은 꼬리, 100개부터 99+; `components/map/label.ts`의 `setPinNoteCount`, CSS `.mk-note`)과 목록 제목 옆(`.lab-n`)에 보인다. 상세 창에서 방명록을 다시 읽으면 그 전시 숫자만 고친다. 점수가 아니라 글 수만. 전시당 기기 하나에 글 하나(고치기·지우기 가능). 숨기려면 `hidden=true`. 2026-11-18 별점을 없앰(`docs/supabase-guestbook.sql`). 위에 안내문("예술에 높고 낮음은 없습니다")을 둔다.
  - 에티켓: 욕설 단어는 `lib/etiquette.ts`(앱)와 `docs/supabase-etiquette.sql`의 `has_bad_words`(서버)에 같이 있다. 바꿀 땐 두 곳 모두.
  - 신고: `review_reports`(운영자만 열람). 같은 글에 신고 3번이면 자동으로 `hidden=true`.
  - 등록 요청: `submissions`에 `pending`으로 들어감. 운영자가 `status`를 `approved`로 바꾸면 `approved_submissions` 보기로 공개돼 앱이 지도에 올린다(id `sub-…`). 연락처는 공개되지 않음.
- **홈 화면에 추가(PWA)**: `public/manifest.webmanifest`(경로는 상대 주소라 basePath와 무관), `public/icons/`(아이콘: 앱·미리보기 카드와 같은 밝은 회색 `#fbfbf8` 바탕(2026-12-17 사용자 요청, 예전엔 회색 기운의 파랑 그라데이션)에 따뜻한 회색으로 오목하게 파인 음각 '앙' + 손으로 오린 듯한 노란 종이 별(마티스 컷아웃·사용자 본인 그림의 별에서 영감, 직접 그린 모양), Noto Sans CJK Black으로 생성. 아이폰은 투명 부분을 검게 칠하므로 바탕은 불투명으로), `public/sw.js`(같은 주소 파일만, 인터넷 먼저·실패 때 사본), `components/InstallApp.tsx`(시작 화면 아래 버튼: 브라우저 설치 창(`beforeinstallprompt`)이 있으면 그 창, 없으면 브라우저별 안내 — 아이폰 Safari '공유 → 홈 화면에 추가', 갤럭시 기본 '삼성 인터넷' '≡ 메뉴 → 현재 페이지 추가 → 홈 화면', 안드로이드 크롬 '⋮ → 앱 설치', 카카오톡 안 화면은 추가가 안 되므로 '기본 브라우저로 열기'(`kakaotalk://web/openExternal`), 인스타·네이버 등 앱 안 화면은 다른 브라우저로 열라는 안내. 2026-12-18 갤럭시에서 버튼이 안 보이던 문제 고침. 이미 앱으로 열었으면 숨김). 앱 메타데이터는 `app/layout.tsx`.
- **관계자 안내**: `app/partners/page.tsx`(주소 `/partners/`) — 미술관·갤러리·독립공간·학교·작가용 안내(전시 올리기 무료, 정보 수정·삭제 요청, 포스터·글 출처, 협업 문의 메일). 시작 화면 맨 아래 `LegalLinks`의 '전시 등록 요청하기'로 들어간다(2026-12-17 사용자 요청: '전시·공간 관계자'는 직관적이지 않아 바꿈). 목록 맨 아래는 바로 위에 같은 이름의 등록 버튼이 있어 '전시 정보 수정·문의'로 보인다(`partnersLabel`). 여기 '전시 등록 요청하기'는 `/?submit=1`로 가서 시작 화면 없이 등록 창을 바로 연다(`ExhibitionMap`). 지키지 못할 약속(예: 처리 기한, 유료 홍보 여부)은 적지 않는다.
- **공유**: `components/ShareApp.tsx` — 시작 화면 아래 '친구에게 공유하기'(홈 화면에 추가 옆, `.w-links`). 휴대폰은 기기 공유 창(`navigator.share`), 없으면 주소(`SITE_URL`) 복사. 카톡·문자 미리보기 카드는 `app/layout.tsx`의 `openGraph` + `public/og.jpg`(1200×630, 앱 바탕색인 밝은 회색 `#fbfbf8`에 제목·소개글·사용자 그림 동그라미; 받는 쪽 서버가 읽으므로 전체 주소). 카톡은 미리보기를 오래 기억하므로 그림을 바꾸면 파일 이름도 바꾼다.
- `components/Assistant.tsx` + `lib/assistant.ts` — 전시 도우미(AI 대화) 화면. 지도 오른쪽 아래 '✦ 물어보기' 버튼(데스크톱은 내 위치 버튼 옆). 답의 전시 카드를 누르면 휴대폰은 대화창이 아래로 내려가 띠(64px, `--ai-peek`)만 남고(누르면 다시 올라옴), 컴퓨터는 상세 창 왼쪽으로 비켜 선다. 지금은 미리보기(`assistantLive=false`): AI 없이 낱말 규칙(동네·날짜·장르·무료·졸업전시·인기)으로 앱 안 전시를 찾음. '인기'는 대중을 위한 탭과 같은 최근 블로그 언급 수로 답하고(좋고 나쁨의 순위가 아니라고 밝힘), '최고·가장 좋은'은 순위를 매기지 않는다고 답한다. 동선: '토요일 을지로 3곳 동선'처럼 물으면 그날 여는 전시를 가까운 순서로 묶고(다음 곳은 4km 안, '3곳'은 서로 다른 장소 3곳 — 같은 건물·50m 안은 한 번만 넣고 '같은 건물에 전시 N개 더'로 알림, 동네 주소만으로 모자라면 동네 전시에서 1.5km 안의 옆 동네 전시까지 넓힘, 작은 전시가 든 묶음 우선), '지도에서 동선 보기'로 지도에 번호·보라 점선(`route` prop, 두 지도 모두)을 그린다. 동선을 그리는 동안 동선 전시는 보라 핀(안에 순서 번호)+이름표로 크게, 나머지 핀·독립공간은 작고 흐리게(카카오 `.kmap.routing`, 임시 지도 `.mk.dim`). 작은 전시 함께 보기: 답에 '예술의 미래' 전시가 없으면 5km 안의 작은 전시 하나를 덧붙인다(큰 기관 제외, 날을 말하지 않으면 오늘 여는 곳만). 같은 전시가 공공데이터·직접 넣은 자료에 겹치면 하나만 보여 준다. 주제어: 동네·날짜·장르 말고 남은 낱말(조사 떼고, 예: 바다·고양이·빛·한지)이 전시 제목·장소·소개글·키워드에 있으면 그 전시만(`topicText`, 어느 전시에도 없는 말은 '찾지 못했어요'). 지도에서 모두 보기: 동선이 아닌 답에는 조건에 맞는 전시 전체 id(`allIds`)와 조건 한 줄(`label`)을 주고, '지도에서 N곳 모두 보기'를 누르면 국내 지도·목록이 그 전시만 보이고(`aiPick`, 다른 필터보다 앞섬, 검색어·필터를 직접 바꾸면 풀림) 지도가 그 전시들에 맞춰진다(`fitSeq` prop, 카카오·임시 지도). 위에 '✦ ‘조건’ N곳만 보여요 · 모두 보기' 띠. AI를 붙일 땐 `askAssistant()`만 바꾸고, 키는 화면 코드가 아니라 서버(Supabase 함수)에 둔다. 순위·점수를 매기지 않고, 위치는 보내지 않는다.
- `lib/bookmarks.ts` — 관심 전시(♥) 저장. 로그인 없이 이 기기 localStorage에만.
- `lib/paintings.ts` + `data/paintings.json` + `public/paintings/` — 시작 화면 제목 '앙데팡당' 글자 안의 오늘의 그림. 8개 분류(흐림·비·눈·화창·봄·여름·가을·겨울) × 10장, 가로 720px 사본을 우리 사이트에 저장. 서울 날씨(Open-Meteo)로 분류를 정함: 비·뇌우→비, 흐림·안개→흐림, 눈→눈, 맑음→화창+지금 계절. 한국 날짜로 후보를 번갈아 고름. 빌드할 때(`app/page.tsx`) 날씨로 오늘 그림을 미리 정해 페이지에 넣고(preload), 화면에서는 10분마다·앱으로 돌아올 때 다시 확인해 바뀌었을 때만 교체.
- `scripts/fetch-paintings.mjs` + `scripts/paintings.candidates.json` — 후보(분류별 10장+예비)를 위키미디어 공용에서 찾아 퍼블릭 도메인만 남기고 사본 저장·색 비중 계산. `.github/workflows/paintings.yml`(수동·매월) 실행 후 Pages 재배포.
- 그림은 퍼블릭 도메인만 쓴다(모네, 1930년 이전 마티스). 살아 있는 작가(예: 데이비드 호크니)의 그림은 저작권 때문에 넣지 않는다.

## 데이터

- 출처: 한국문화정보원 '한눈에보는문화정보' (공공데이터포털 15138937). 분야 `미술`/`전시`만 사용.
- 키: GitHub Secret `DATA_GO_KR_KEY` (공공데이터포털의 Decoding 키).
- 엔드포인트: `https://apis.data.go.kr/B553457/cultureinfo/realm2`(분야 코드 D000=전시), `detail2?seq=`. 응답 필드: seq, title, startDate, endDate, place, realmName, area, sigungu, thumbnail, gpsX(경도), gpsY(위도) / 상세: price, url, contents1, placeAddr, phone, placeUrl. (2026-11 실제 응답으로 확인)
- 좌표 없는 항목은 현재 버린다 → 카카오 로컬 API 주소 검색으로 보완 예정.

- 시작 속도(앱을 열면 몇 초 터치가 안 되던 문제, 2026-11-27): 목록은 30개씩 나눠 그림(`LIST_PAGE`, 끝이 보이면 더), 생성 포스터는 화면 가까이 올 때 한 번만 그림, 최신 자료가 배포 자료와 같으면 바꾸지 않음(`sameExhibitions`), 필터 결과가 같으면 같은 배열 유지(지도 핀 재생성 방지), 카카오 핀은 저장된 주소 좌표로 처음부터 만들고 묶음 재계산은 모아서 한 번.

- 검색(`lib/search.ts`의 `matchLevel`): 제목·장소·도시·장르·주소·`keywords`·`tags`에서 찾는다. 띄어쓰기·대소문자 무시, 여러 낱말이면 모두 맞아야 함. 정확히 들어 있거나 줄임말 사전(`ALIASES`, 예: 홍대→홍익대, 국현→국립현대미술관, 졸전→졸업전)으로 맞으면 '정확', 검색어 글자가 제목·장소 안에 순서대로 가까이(글자 수×2+1칸 안) 있으면 '비슷함'. 정확한 결과가 5개(`NEAR_ONLY_BELOW`) 이상이면 비슷함은 빼고, 목록은 정확한 것 먼저.

## 결정 사항

- 시작 화면 탭: '대중을 위한'(예전 이름 대중픽, 옆 탭과 이어 읽으면 "대중을 위한 예술의 미래") = 최근 30일 네이버 블로그 언급 수(진행 중 전시, 상위 10). 예술의 미래 = 졸업전시·실험전시·소규모 작가전 (전문가 픽은 2026-11 사용자 요청으로 없앰).
- 별점·순위처럼 전시에 등급을 매기는 장치는 넣지 않는다(앙데팡당 취지: 심사·상 없음). 지도·목록에 점수 표시 금지. (2026-11-28 사용자 요청: '예술의 미래' 전시는 지도 핀 왼쪽 위에 노란 별 그림 `.mk-star`(반듯한 오각 별 SVG를 CSS에 data URI로; 오른쪽은 방명록 말풍선 자리), 세 지도 모두. 지도 위쪽 칩 아래(데스크톱은 목록 패널 오른쪽 위)에 범례 '★ 미래가 기대되는 작은 전시들'(`.future-legend`, 누르면 예술의 미래 필터). '대중을 위한' 상위 10개 표시는 해 봤다가 사용자가 빼기로 함.) 관람객 글은 점수 없는 방명록으로.
- 수동 데이터(manual-exhibitions, spaces)는 확인된 실제 정보만 넣는다. 주소·날짜를 추측해 넣지 않는다.

- 웹앱(PWA) 먼저, 앱스토어 앱은 나중 (같은 코드 재활용).
- 아이폰 앱: Capacitor(`capacitor.config.json`, `ios/`, 앱 id `com.andepandang.app` — 스토어에 올린 뒤엔 못 바꿈). 웹 화면(`out/`)을 앱 안에 담고(basePath 없음) 카카오 지도도 그대로 뜬다(2026-12-07 시뮬레이터로 확인). 빌드는 GitHub Actions macOS에서.
- 처음엔 DB 없이 저장소 안 JSON 파일로 운영. 사용자 기능(즐겨찾기, 로그인)이 생기면 Supabase 도입.
- 앱 내 결제는 사업자등록·PG 계약 이후. 그 전까지 예매는 외부 링크.
- 내 위치는 브라우저 안에서만 쓰고(거리 계산·지도 표시) 서버로 보내거나 저장하지 않는다. 반경 단계는 `lib/geo.ts`의 `RADIUS_STEPS`.
- 디자인: 지도 위 하단 시트(모바일) / 좌측 목록 + 우측 상세(데스크톱 900px 이상). 색은 `app/globals.css`의 `:root` 토큰만 사용, 다크 모드 지원.

## 개발 환경 메모

- **배포: GitHub Pages** (2026-11-17 Netlify에서 이전). 주소 **https://andepandang.com/** (2026-12-17 도메인 구입·연결: Cloudflare Registrar에서 구입, 등록 정보는 Cloudflare가 가림. Cloudflare DNS에 A `@` 185.199.108~111.153 네 줄 + CNAME `www`→`uou7500.github.io`, 모두 회색 구름 DNS only — 주황(프록시)이면 GitHub https 인증서가 안 나옴. 저장소 Settings → Pages → Custom domain에 andepandang.com). 예전 주소 uou7500.github.io/exhibition-news/ 는 GitHub가 새 주소로 넘겨 준다. `lib/config.ts`의 `SITE_URL`이 공유·약관 링크·미리보기 카드의 기준 주소. `.github/workflows/pages.yml`이 main push와 데이터 수집 완료 때마다 `next build`(output: export, basePath 없음)로 정적 파일을 만들어 올린다. 비용·크레딧 없음(월 100GB 대역폭 소프트 한도).
- Netlify(joyful-fairy-96889b.netlify.app)는 크레딧 요금제라 빌드를 끔(`netlify.toml` ignore = exit 0). 삭제해도 된다.
- 서버 기능(API 라우트, 서버 렌더링)을 쓰면 정적 내보내기가 깨진다. 필요하면 Cloudflare 등 다른 방식을 먼저 정할 것.

- Next.js·React는 보안 패치가 반영된 버전 범위(`^`)로 둔다. Netlify는 알려진 취약 버전(예: CVE-2025-55182)이면 배포를 막는다.
- 카카오 JavaScript 키는 `lib/config.ts`에 들어 있다(공개 키, 도메인 제한). Netlify 환경변수 `NEXT_PUBLIC_KAKAO_MAP_KEY`가 있으면 그 값이 우선. 새 도메인(커스텀 도메인 등)을 쓰면 카카오 콘솔(andepandang.com·www.andepandang.com 등록 필요) [앱 > 플랫폼 키 > JavaScript 키 > JavaScript SDK 도메인]에 추가해야 한다. 카카오 개발자 콘솔에 사이트 도메인 등록 필수. 이 작업 공간에서는 카카오 SDK에 접속할 수 없어 실제 지도 확인은 사용자 화면으로 한다.
- Claude 클라우드 작업 공간에서 npm 저장소 접근이 막힐 수 있다. 그 경우 로컬 빌드 대신 GitHub Actions의 Pages 빌드 로그로 확인한다.
