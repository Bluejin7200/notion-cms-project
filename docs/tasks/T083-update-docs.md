# T083: README와 CLAUDE.md를 지급 요청 구현 기준으로 갱신

> Phase 6 | 관련 기능: F009 | 선행 작업: T076 | 크기: S | 상태: 완료

## 명세
- 주문 예제 제거(T076) 후 README의 라우트 표·폴더 구조·"실제 백엔드로 교체하기" 표·테스트 설명과 CLAUDE.md의 예시 파일 참조가 실제와 어긋난다 (PRD↔코드 불일치, 진행 메모).
- Notion 연동 환경변수 표를 확정하고, `last_edited_time` 정밀도에 따른 남은 경합 위험(T003 결론)과 데모 로그인 보안 위험(PRD 가정)을 명시한다.

## 관련 파일
- 수정: `README.md`, `CLAUDE.md`
- 참고: `docs/PRD.md`, `docs/ROADMAP.md` 진행 메모

## 착수 전 확인
- [x] T006 실측 결과 **분 단위로 확정**(2026-12-13) → README에 "같은 분 안의 동시 수정은 감지하지 못할 수 있음" 명시 (T003 미확인 항목)
- [x] T002·T003 진행 메모 결론 확인 (캐시 방식·정밀도 문구에 반영)

## 구현 단계
- [x] 1. README "프로젝트 소개 > 진행 상황"·"주요 기능 (계획)" → 구현 완료 기준 문구
- [x] 2. 라우트 표: `/dashboard/orders`·`/api/orders` 삭제, `/dashboard/payments`·`/dashboard/payments/[id]`, API 5종(`GET /api/payments`, `GET /api/payments/[id]`, `POST /api/payments/[id]/status`, `GET /api/payments/summary`, `POST /api/payments/refresh`) 추가
- [x] 3. 폴더 구조: `lib/notion/`, `lib/payments/`, `components/payments/`, `lib/env.server.ts`, `lib/mock/` 삭제 반영
- [x] 4. "실제 백엔드로 교체하기" 표: 주문 목업 행 삭제, 대시보드 행을 "Notion 집계"로, Notion 저장소 행 추가
- [x] 5. 환경변수 표: "구현 예정" 제거, 서버 전용 표시, data source ID 확인 방법
- [x] 6. 테스트 설명: 상태 전이·KST 날짜·마스킹·검색 정규화·Notion 변환·Route Handler 테스트
- [x] 7. 캐시 정책·남은 경합 위험·보안 비범위 문구
- [x] 8. CLAUDE.md: "데이터 흐름"의 `src/lib/api/orders.ts`·`use-orders-params.ts` 예시 → `src/lib/api/payments.ts`·`use-payments-params.ts`, "라우트 그룹"의 `orders` Route Handler → `payments`, 목업 설명 갱신
- [x] 9. **과제 확인용 안내 (2026-12-17 추가)**: README 맨 위에 담당자가 먼저 볼 블록
  - 배포 주소 `https://notion-cms-project-xi.vercel.app`와 "데모 로그인: 형식만 맞으면 아무 이메일·비밀번호로 로그인, 회원가입하면 바로 대시보드로 이동"
  - 확인 시나리오 3~4줄: 대시보드 카드 → 목록(검색·필터·연체만) → 상세에서 승인/반려 → 대시보드 건수 변화
  - Notion DB 읽기 전용 공개 링크: `https://fluff-aphid-e5d.notion.site/43589e5ae3068091b4c6fe21d3d28e0c?v=43589e5ae30680248aa1000c74ee91c1` (2026-12-17 사용자 게시, 비로그인 편집 불가 확인, 템플릿 복제·검색 인덱싱 꺼짐) — 웹앱 처리 결과가 Notion에 반영되는 것을 확인
  - 샘플 데이터만 사용·누구나 상태를 바꿀 수 있다는 안내 (PRD 보안 비범위)

## 완료 기준
- [x] `Grep "orders|주문" README.md CLAUDE.md` 0건 (스타터킷 역사 설명 등 의도적 예외는 진행 메모에 기록)
- [x] README 라우트 표에 지급 요청 페이지 2개·API 5종
- [x] README 첫 화면(목차 전)에 배포 주소·데모 로그인 안내·확인 시나리오
- [x] 문서에 나온 파일 경로가 모두 실제 존재 (Glob으로 확인)

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: 문서 변경)

**Playwright MCP** — 해당 없음
- (UI 없음: 문서 변경)

## 변경 요약
**바뀐 파일**
- `README.md`
  - 맨 위 **"바로 확인하기"** 신설: 배포 주소, 데모 로그인(회원가입 즉시 로그인 포함), Notion 공개 페이지 링크(읽기 전용), 확인 순서 4단계, 샘플 데이터·누구나 변경 가능 경고, Notion 공개 페이지 반영 지연·웹앱 60초 캐시와 새로고침 버튼 안내
  - "프로젝트 소개": "주요 기능 (계획)"·"구현 전 단계" → 구현 기준 설명(대시보드·목록·상세, 서버 전이 검사, KST 날짜), PRD·ROADMAP 링크
  - **"Notion 연동"** 신설: 전체 조회 후 서버 처리(상한 10,000건), 60초 `payments` 태그 캐시·상세 캐시 없음, 상태 변경 후 `revalidateTag(…, { expire: 0 })`, 재조회 + `last_edited_time` 409, **분 단위 정밀도로 같은 분 안의 수정은 감지 못할 수 있음**(T003·T006 결론), 계좌 마스킹
  - 기술 스택: Next 16.5, Node 24, Notion SDK·`Notion-Version` 행 추가
  - 시작하기: Notion 준비 4단계(통합 토큰, DB 연결 공유, data source ID 확인 방법, 속성 12개·`/notion:setup`)
  - 환경변수 표: `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`(서버 전용, 필수)를 같은 표로 합치고 지연 검증·`.env.local`·Vercel 설명 이동
  - 라우트 표: 주문 2행 삭제, 지급 요청 페이지 2개·API 5종(쿼리·응답 형태 포함) 추가, `/api`는 핸들러에서 401 처리 안내
  - 폴더 구조: `components/payments/`, `lib/notion/`, `lib/payments/`, `env.server.ts`·`date-kst.ts` 반영, `mock/`·`orders.ts`·`orders/` 삭제
  - "실제 백엔드로 교체하기": 주문 목업·하드코딩 통계 행 삭제, `payments-repository.ts`·`data.ts`·`summary.ts` 행 추가
  - 테스트 설명: 도메인·Notion 연동·Route Handler·공통으로 나눠 실제 테스트 파일 기준으로 정리
  - 목차·스타터킷 구분 문구 갱신 (마케팅 화면은 스타터킷 그대로)
- `CLAUDE.md`: 프로젝트 개요(Notion CMS 웹앱), API 라우트(`payments` 5종, 핸들러 401), 데이터 흐름 예시(`payments.ts`·`use-payments-params.ts`·`links.ts`), Notion 데이터 계층·캐시 만료·KST 날짜 규칙, 목업 없음, 가입·로그인 공용 `setSessionCookies`

**확인 결과**
- `grep -E "orders|주문" README.md CLAUDE.md` 0건
- 의도적 예외: `CLAUDE.md` "목업 데이터 없음 (T076에서 제거)" — 다음 작업자가 목업을 찾지 않게 하는 안내
- 문서의 `src/…` 경로 전부 실제 존재 (`<이름>` 자리표시자 제외), README 내부 앵커 전부 유효
- 배포 주소·Notion 공개 링크·Notion 통합 페이지 응답 200

**남은 이슈**
- README의 "회원가입하면 바로 로그인"은 T081 변경이라 Phase 6 푸시 후 배포에 반영됨 (T084에서 배포 주소로 재확인)
- data source ID 메뉴 이름 "데이터 소스 관리"(Manage data sources)는 Notion 화면 문구 미확인, 영문을 함께 적음
