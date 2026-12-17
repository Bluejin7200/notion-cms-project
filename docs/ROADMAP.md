# 지급 요청·승인 트래커 개발 로드맵

> 기준 문서: `docs/PRD.md` (prd-validator 검증 반영본) | 작성일: 2026-11-15 | 갱신일: 2026-12-16

## 📌 개요

- **목표**: Notion 지급 요청 데이터베이스를 원본으로 대시보드 집계, 목록(검색·상태·연체만·페이지), 상세(증빙·마스킹 계좌), 상태 변경(승인/지급완료/반려, 처리일·반려 사유 기록)이 동작하고, 기존 "주문" 예제와 개발용 목업은 모두 제거된 상태
- **전체 구성**: Phase 7개(0~6), 작업 94개 (구현 43 / 테스트 27 / E2E 17 / 마무리 7), 예상 기간 약 41.5일 (1인 기준)
  - 구현 41개에는 조사 2(T002·T003)·준비 5(T001·T006·T084·T087·T089)·문서 1(T083) 포함, 작업 파일은 구현 작업마다 1개씩 41개
  - **배포는 단계적으로** (2026-12-16 변경): Phase 3 첫 작업에서 Vercel 연결·목업 상태 첫 배포(T087), Phase 4 첫 작업에서 Notion 변수·캐시 확인(T089), 이후 `phase-N-done` 푸시마다 Production 자동 배포, Phase 6에서 최종 점검(T084)
  - 계산 기준: 구현 S = 0.5일, M = 1일 / 테스트·E2E = 0.25일 / 마무리(`/check`·리뷰·회귀 시나리오) = 0.5일
- **현재 상태**
  - **있음 (기존 기능 활용)**: 데모 인증·세션 쿠키(`src/lib/auth/*`, `src/app/api/auth/*`), `/dashboard/*` 보호(`src/proxy.ts`), 사이드바 레이아웃, 설정 페이지·표시 이름(`src/stores/preferences-store.ts`), Route Handler 헬퍼(`parseBody`/`apiError`), `apiFetch`/`queryOptions` 패턴, nuqs URL 동기화 패턴, `ConfirmDialog`·`ResponsiveDialog`·`DataPagination`·`EmptyState`·`PageHeader`, shadcn `Skeleton`·`Switch`·`Textarea`·`Badge`·`Alert`·`Select`·`Table`·`Tooltip`, `form-textarea`, sonner 토스트
  - **수정**: `src/lib/api/client.ts`(오류에 HTTP 상태 포함), `src/config/site.ts`(메뉴·서비스명), `src/components/layout/dashboard-header.tsx`(상세 breadcrumb), `src/app/dashboard/page.tsx`(하드코딩 통계 → Notion 집계), 홈 문구, `src/config/examples.ts`(`/dashboard/orders` 링크 3곳), `src/lib/auth/session.test.ts`(경로 문자열), `package.json`
  - **신규**: 서버 전용 환경변수 스키마, 지급 요청 도메인 규칙(상태 전이·KST 날짜·연체·마스킹·검색·집계), 개발용 목업 데이터 소스, Notion 클라이언트·변환·저장소·캐시, 지급 요청 API 5종, 목록·상세·처리 UI, 요약 카드
  - **제거**: 주문 예제 일체 + 개발용 지급 요청 목업 (Phase 6)
  - **미설치**: `node_modules` 자체가 없음(로컬 Next 문서 `node_modules/next/dist/docs/` 없음), `@notionhq/client`(PRD 기준 `^5.31`), `server-only`, `@date-fns/tz`(선택). `package.json`에 `engines` 없음, `typescript`는 `^5`
- **현재 진행**: **MVP 완료** ✅ — Phase 0~6 전체 완료 (`phase-6-done`, Production `https://notion-cms-project-xi.vercel.app`). 2026-12-18 과제 제출 (샘플 날짜 맞추기는 불필요, 1/25 이후 재확인 요청 시에만)

### 기존 주문 예제 → 지급 요청 대체 계획

| 기존 파일 | 처리 | 지급 요청 대응 파일 | 재사용 패턴 |
|----------|------|-------------------|------------|
| `src/lib/orders.ts` | 제거 (T076) | `src/lib/payments/types.ts` + `src/lib/validations/payments-query.ts` (T008) | 상수·라벨 맵·Zod 조회 조건 스키마·응답 타입 구조 |
| `src/lib/mock/orders.ts` | 제거 (T076) | `src/lib/payments/query.ts` (T016), 개발용 `src/lib/mock/payments.ts` (T023, T076에서 제거), `src/lib/notion/payments-repository.ts` (T047) | 순수 함수 `query*(query, source)` 구조, 필터 → slice 페이징 |
| `src/app/api/orders/route.ts` | 제거 (T076) | `src/app/api/payments/route.ts` (T025) | `getSession()` 401 → `safeParse` → `apiError` |
| `src/lib/api/orders.ts` | 제거 (T076) | `src/lib/api/payments.ts` (T029) | `apiFetch` + `queryOptions` + `keepPreviousData` |
| `src/hooks/use-orders-params.ts` | 제거 (T076) | `src/hooks/use-payments-params.ts` (T029) | `useQueryStates` + `history: "replace"` |
| `src/components/orders/*` | 제거 (T076) | `src/components/payments/*` (T031·T033·T035) | 툴바 디바운스, 테이블 로딩/빈/오류 분기, 페이지 범위 보정 |
| `src/app/dashboard/orders/page.tsx` | 제거 (T076) | `src/app/dashboard/payments/page.tsx` (T031) | `PageHeader` + `Card` 구성 |
| `src/lib/orders.test.ts`, `src/lib/mock/orders.test.ts` | 제거 (T076) | Phase 1 테스트 | describe/it 구조, 한국어 테스트명 |
| `siteConfig.dashboardNav` "주문" | 수정 (T037) | "지급 요청" `/dashboard/payments` | 사이드바·커맨드 팔레트·breadcrumb 자동 반영 |

### 로드맵에서 정한 가정 (PRD에 값이 없어 제안한 것)

- 경로: 목록 `/dashboard/payments`, 상세 `/dashboard/payments/[id]`, API `GET /api/payments`, `GET /api/payments/[id]`, `POST /api/payments/[id]/status`, `GET /api/payments/summary`, 새로고침용 `POST /api/payments/refresh`
- URL 쿼리 키: `q`, `status`(`requested`·`approved`·`paid`·`rejected`), `overdue`(`true`), `page`. 상태 코드값은 영문, 표시·Notion 옵션명은 한국어(요청/승인/지급완료/반려)로 매핑
- 마스킹 형식: `<은행명> ***-<숫자 4자리>` (예: `국민 ***-1234`) — 2026-12-14 사용자 확정 (T014)
- 10,000건 상한 초과: 상한까지 반환 + 서버 경고 로그 (T047 착수 시 사용자 확인) `[확인 필요]`
- 목록 페이지 크기 기본 10, 최대 50 (기존 주문과 동일)
- 분류(select) 값이 4개 옵션 밖이면 원문 문자열 그대로 표시 (집계·필터 대상 아님)
- 도메인 파일 위치: `src/lib/payments.ts` 대신 `src/lib/payments/types.ts` (같은 이름의 파일과 폴더가 공존하면 `@/lib/payments` 경로가 모호해짐)
- `src/lib/payments/` 안의 모듈 구분
  - **공용 순수 모듈**(클라이언트 import 가능): `types.ts`, `transitions.ts`, `rules.ts`, `views.ts`, `query.ts`, `summary.ts`, `links.ts`
  - **서버 전용 모듈**(`import "server-only"`, 클라이언트 import 금지): `data.ts`, `cache.ts`, `update-status.ts`
- **목업 우선 진행** (2026-12-12 확정, 진행 메모 "결정 사항" 참고): Notion 토큰·DB 공유·샘플 데이터(T006)는 사용자 준비가 필요해 늦어질 수 있으므로, Phase 2에서 개발용 목업 데이터 소스(`src/lib/mock/payments.ts`)로 목록·상세 화면을 먼저 완성하고 Phase 3(T051)에서 Notion으로 교체, Phase 6(T076)에서 목업 제거

## 🔄 개발 워크플로우

1. **작업 고르기**: `🔜 다음` 표시된 작업의 `docs/tasks/T0XX-*.md`를 연다. 선행 작업이 끝났는지 확인
2. **착수 전 확인**: 작업 파일의 "착수 전 확인"(`next16-docs`·`notion-api-docs`)을 먼저 수행
3. **구현**: "구현 단계"를 순서대로 진행하고, 단계마다 작업 파일의 체크박스를 갱신
4. **검증**: 짝지어진 Vitest 작업(`vitest-writer`) → Playwright MCP 시나리오 순으로 실행. 실패하면 3으로 돌아가 수정 후 같은 테스트 재실행 (Notion 오류는 `notion-debugger`로 진단)
5. **기록**: 작업 파일의 "완료 기준" 체크, "변경 요약" 작성, 상태를 완료로 변경
6. **로드맵 갱신**: `ROADMAP.md`에서 완료 작업에 ✅, `🔜 다음`을 다음 작업으로 이동, 결정 사항은 "진행 메모"에 기록. shrimp 작업 상태도 함께 갱신(`shrimp_data/tasks.json`)
7. **멈춤**: 작업 하나(또는 Phase 하나)가 끝날 때마다 결과를 보고하고 다음 지시를 기다린다
8. **커밋 (작업 단위)**: 사용자 확인 후 `/check` 통과 → `/git:commit`. 구현·짝 테스트·작업 파일·로드맵 갱신을 그 작업의 커밋에 함께 담고, 성격이 다른 변경(의존성·업그레이드·문서 등)이 섞이면 2~3개로 나눈다. Phase가 끝날 때 한 번에 몰아서 커밋하지 않는다
9. **Phase 마무리**: `/check`, 필요 시 `code-reviewer`, Playwright 회귀 시나리오 통과 후 Phase 제목에 ✅, 마무리 커밋 뒤 `phase-N-done` 태그(예: `git tag phase-0-done`)
10. **배포 확인 (T087 이후)**: `phase-N-done` 푸시 = `main` 푸시라 Vercel이 Production을 자동 배포한다. 다음 Phase 착수 전 Vercel 빌드 성공과 배포 주소 `/` 200을 확인하고, 실패하면 다음 Phase보다 먼저 고친다. 그 Phase에 배포 스모크 작업(T088·T090·T085)이 있으면 배포 주소에서 실행

- 커밋 규칙 결정(2026-12-12): Phase 단위 커밋은 너무 커서 추적·되돌리기가 어렵고, 작업마다 검증·기록 후 멈추는 지점이 곧 검증된 상태이므로 작업 단위로 커밋하고 Phase는 태그로 묶는다
- 테스트·E2E·마무리 작업은 별도 파일이 없다. 상세 케이스는 짝지어진 구현 작업 파일의 "테스트 체크리스트"에 작업 ID와 함께 있다
- Playwright MCP 공통 전제: `npm run dev` 실행 중(`http://localhost:3000`), 데모 로그인(`demo@example.com` / 아무 비밀번호). 상태를 바꾸는 시나리오는 **Notion 샘플 데이터에서만** 실행

## 🗺️ Phase 한눈에 보기

| Phase | 이름 | 목표 (완료 시 데모 가능 상태) | 포함 기능 ID | 예상 기간 |
|-------|------|---------------------------|-------------|----------|
| 0 | 기반 준비 | 의존성 설치, 캐시·Notion API 사용법 확정, 서버 전용 환경변수 검증, Notion 샘플 데이터 준비. 기존 화면 정상 동작 | F009 | 3.25일 |
| 1 | 도메인 규칙 | 상태 전이·KST 주/월·연체·마스킹·검색·집계 규칙이 `npm test`로 검증됨 | F001~F008 | 6일 |
| 2 | 목록·상세 읽기 슬라이스 (목업) | 사이드바 "지급 요청"에서 목업 데이터로 검색·필터·연체만·페이지 이동, 행 클릭 → 상세 표시 | F001, F002, F003(준비), F007, F008, F011 | 9일 |
| 3 | Notion 연동 교체 | Vercel 첫 배포(목업), 같은 화면이 Notion 샘플 데이터로 동작, 60초 캐시 + 새로고침 버튼으로 즉시 반영 | F001, F002, F007, F008, F009, F010, F011 | 8일 |
| 4 | 상태 변경 | 배포 환경 Notion·캐시 확인, 상세에서 승인/지급완료/반려 → Notion 반영, 409 충돌 안내, 목록 즉시 갱신 | F003, F004, F009 | 6일 |
| 5 | 대시보드 집계 | 이번 주/달 금액, 상태별 건수, 연체 카드, 카드 클릭 → 조건 목록 이동 | F005, F006, F007, F009, F011 | 3.25일 |
| 6 | 정리·통합 | 주문 예제·목업 제거, 홈 문구 교체, 인증·설정 회귀 통과, 전 화면 UI 점검·다듬기, 스타터킷 예제·섹션 정리, 최종 배포 점검 | F009, F010, F011, F012, F013 | 6일 |

## 🔗 의존성 흐름

```
Phase 0: T001 설치 ─┬─ T002 Next 캐시 확인 ─┐
                   ├─ T003 Notion 확인 ────┼─ T004 서버 env ─ T006 Notion 샘플 (외부 준비, 병렬)
                   │                       │                         │
Phase 1: T008 타입 ─ T010 전이 / T012 KST ─ T014 규칙·변환 ─ T016 질의 / T018 집계
                   │                                         │
Phase 2:           └ T021 client ─ T023 목업 소스 ─ T025/T027 API ─ T029 호출·URL 훅
                                    ─ T031 툴바 ─ T033 테이블 / T035 상세 ─ T037 메뉴
                                                         │
Phase 3: T087 Vercel 첫 배포(목업, phase-2-done 푸시 후) ─ T088 배포 스모크
         T041 클라이언트 ─ T043 변환 / T045 오류 ─ T047 저장소 ─ T049 캐시 ─ T051 목업→Notion 교체(T006 필요) ─ T054 새로고침
                                                         │
Phase 4: T089 배포 Notion 변수·캐시 확인(phase-3-done 푸시 후) ─ T090 배포 스모크
         T058 상태 변경 로직 ─ T060 API ─ T062 mutation ─ T064 처리 버튼 ─ T066 반려 다이얼로그
                                                         │
Phase 5: T069 요약 API / T071 링크 빌더 ─ T073 요약 카드·대시보드 교체
                                                         │
Phase 6: T076 주문·목업 제거 ─ T079 홈 문구 ─ T091 UI 점검·다듬기 / T083 문서 ─ T093 스타터킷 정리 ─ T084 최종 배포 점검 ─ T085 스모크
```

- **병렬 가능**
  - Phase 1은 Notion·Next 캐시와 무관한 순수 함수라 T001 직후 T002·T003·T004·T006과 병렬 진행 가능
  - Phase 1 안에서 T008 계열과 T012(KST 날짜)는 서로 독립
  - Phase 2(목업 읽기 슬라이스)와 Phase 3 앞부분(T041·T043·T045·T047)은 서로 독립 — 두 사람이면 병렬 진행 가능
  - T006(Notion 샘플 데이터)은 외부 준비라 늦어져도 Phase 1·2 진행에 영향 없음. **T051 착수 전까지만** 끝나면 됨
  - T087(Vercel 첫 배포)은 Phase 3 구현(T041~)과 독립 — Vercel 계정 준비가 늦어지면 T041부터 진행하고 T057 전까지만 끝내면 됨. T089도 T058 구현과 독립이지만, 결과가 T062 무효화 설계에 영향을 줄 수 있어 **T062 착수 전** 완료 권장
- 주문 예제·목업 제거(T076)는 대시보드 교체(T073)와 Notion 교체(T051)가 끝난 뒤 (현재 대시보드가 `queryOrders`를 직접 사용)

## 📋 Phase별 작업

### Phase 0: 기반 준비 ✅

**목표**: 구현에 필요한 라이브러리와 API 사용법을 확정하고, 서버 전용 환경변수와 Notion 샘플 데이터를 준비한다
**완료 기준**: `npm ls @notionhq/client`에 5.31 이상 표시, `node_modules/next/dist/docs/` 존재, T002·T003 결론이 "진행 메모"에 기록됨, `npx vitest run src/lib/env.server.test.ts` 통과, `/notion:setup`이 12개 속성·상태 옵션 4개를 통과, `/check` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T001 | 의존성 설치·`package.json` 정리 | 구현(준비) | F009 | `package.json`, `package-lock.json` | - | S | `npm ls @notionhq/client server-only` 성공, `npm run build`·`npm test` 통과 |
| T002 | Next 16.5.1 캐시·Route Handler API 확인 | 조사 | F009 | `docs/ROADMAP.md`(진행 메모) | T001 | S | 진행 메모 T002 항목 5개에 결론·문서 경로 기록 |
| T003 | Notion API·SDK 사용법 확인 | 조사 | F009 | `docs/ROADMAP.md`(진행 메모) | T001 | S | 진행 메모 T003 항목 7개에 결론·근거 기록 |
| T004 | 서버 전용 환경변수 스키마 추가 | 구현 | F009 | `src/lib/env.server.ts`, `.env.example`, `README.md` | T001, T002 | S | 값 없을 때 `getServerEnv()`가 한국어 오류, 모듈 import만으로는 오류 없음 |
| T005 | T004 단위 테스트 | 테스트 | F009 | `src/lib/env.server.test.ts` | T004 | S | `npx vitest run src/lib/env.server.test.ts` 통과 (누락·빈 값·공백·정상·지연 평가) |
| T006 | Notion DB 연결 점검·샘플 데이터 입력 | 구현(준비) | F009 | (Notion), `.env.local` | T004 | S | `/notion:setup` 점검 통과, 샘플 약 30건이 체크리스트 분포 충족 |
| T007 | Phase 0 마무리 | 마무리 | - | - | T001~T006 | S | `/check` 통과, 회귀 시나리오 1~4 통과 |

- [x] T001 의존성 설치·`package.json` 정리 — `npm install`로 `node_modules`(로컬 Next 문서 포함) 확보, `@notionhq/client`(^5.35)·`server-only` 추가, `engines`·`typescript` 하한 명시. `npm audit fix --force` 금지 ✅
  - See: `docs/tasks/T001-install-dependencies.md`
- [x] T002 Next 16.5.1 캐시·Route Handler API 확인 — 태그 캐시 방식, Route Handler에서 즉시 만료 가능 API, 동적 `params`, 캐시 크기 상한, `server-only` ✅
  - See: `docs/tasks/T002-verify-next-cache-api.md`
- [x] T003 Notion API·SDK 사용법 확인 — `notionVersion: "2026-03-11"`, `dataSources.query` 커서, `pages.update` 속성 형식, 속도 제한·재시도, `last_edited_time` 정밀도, 오류 코드 ✅
  - See: `docs/tasks/T003-verify-notion-api.md`
- [x] T004 서버 전용 환경변수 스키마 — `src/lib/env.server.ts`(`import "server-only"`, 지연 평가 `getServerEnv()`), `.env.example`에 `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID` 추가. `src/lib/env.ts`는 수정하지 않음 ✅
  - See: `docs/tasks/T004-server-env-schema.md`
- [x] T005 T004 단위 테스트 — 케이스: 정상 / 누락 / 빈 문자열 / 공백만 / 메시지에 값 미노출 / import 시점 미평가 (상세: T004 파일의 테스트 체크리스트). `vi.mock("server-only", () => ({}))` 사용, 10개 통과 ✅
- [x] T006 Notion DB 연결 점검·샘플 데이터 — `/notion:setup [DB ID]`, Notion MCP로 **샘플 데이터만** 약 30건 (외부 준비, Phase 1·2와 병렬). **착수 전 사용자에게 Notion 세팅 가이드를 먼저 안내** (T004 완료 보고 때 안내함, 2026-12-13). 샘플 30건 입력·분포 검증 완료 ✅
  - See: `docs/tasks/T006-notion-db-sample-data.md`
- [x] T007 Phase 0 마무리 — `/check` 실행, 아래 회귀 시나리오. lint·`tsc --noEmit`·테스트 76개 통과, 규칙 위반 0건, 회귀 1~4 통과(콘솔 오류 0건) ✅
  - 참고: 시나리오 4의 첫 페이지는 서버 프리페치로 렌더되어 `/api/orders` 요청이 없음 → 다음 페이지 이동으로 클라이언트 요청 `GET /api/orders?page=2&pageSize=10` 200 확인

**Playwright 회귀 시나리오 (Phase 0 완료 확인)** — 의존성 설치 후 기존 화면이 그대로 동작하는지

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `browser_navigate` `/` → `browser_snapshot` | 홈 Hero·메뉴 렌더링, `browser_console_messages` 오류 0건 |
| 2 | 미인증 상태로 `/dashboard` 이동 | `/login?next=%2Fdashboard`로 리다이렉트 |
| 3 | `browser_fill_form`으로 데모 로그인 → 제출 | `/dashboard` 이동, 기존 통계 카드 표시 |
| 4 | `/dashboard/orders` 이동 | 기존 주문 목록 표시, `browser_network_requests`에서 `/api/orders` 200 |

### Phase 1: 도메인 규칙 ✅

**목표**: Notion·Next와 무관한 업무 규칙을 서버·클라이언트 공용 순수 함수로 만들고 테스트로 고정한다
**완료 기준**: `npm test` 통과(T009~T019 포함), 공용 순수 모듈(`src/lib/payments/{types,transitions,rules,views,query,summary}.ts`, `src/lib/date-kst.ts`, `src/lib/validations/payment{s-query,-status}.ts`)이 `@notionhq/client`·`server-only`·`node:*`를 import하지 않음(Grep 0건), `/check`·`code-reviewer` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T008 | 지급 요청 도메인 타입·상수·조회 조건 스키마 | 구현 | F001, F002, F005, F006, F007, F008 | `src/lib/payments/types.ts`, `src/lib/validations/payments-query.ts` | T001 | M | `paymentsQuerySchema.parse({ overdue: "true" })`가 `{ q: "", overdue: true, page: 1, pageSize: 10 }` 반환, `npx tsc --noEmit` 통과 |
| T009 | T008 단위 테스트 | 테스트 | F001 | `src/lib/validations/payments-query.test.ts` | T008 | S | `npx vitest run src/lib/validations/payments-query.test.ts` 통과 |
| T010 | 상태 전이 규칙·상태 변경 요청 스키마 | 구현 | F003, F004 | `src/lib/payments/transitions.ts`, `src/lib/validations/payment-status.ts` | T008 | S | `getAllowedActions("requested")` = `["approve","reject"]`, 공백 사유 반려 스키마 실패 |
| T011 | T010 단위 테스트 | 테스트 | F003, F004 | `src/lib/payments/transitions.test.ts`, `src/lib/validations/payment-status.test.ts` | T010 | S | 두 파일 `npx vitest run` 통과, 5상태 × 3동작 전 조합 표 기반 검증 |
| T012 | KST 날짜 유틸 (오늘·주·월 범위) | 구현 | F004, F005, F007 | `src/lib/date-kst.ts` | T001 | S | `toKstDateString(new Date("2026-11-15T15:00:00Z"))` = `"2026-11-16"` |
| T013 | T012 단위 테스트 | 테스트 | F004, F005, F007 | `src/lib/date-kst.test.ts` | T012 | S | `npx vitest run src/lib/date-kst.test.ts` 통과 + `TZ=UTC` 실행 확인 결과 기록 |
| T014 | 연체·마스킹·증빙 판별, 목록/상세 응답 변환 | 구현 | F002, F007, F008 | `src/lib/payments/rules.ts`, `src/lib/payments/views.ts` | T008, T012 | M | `toListItem` 결과에 `account` 키 없음, `toDetail`이 비마스킹 계좌를 `"(가려짐)"` + 경고로 변환 |
| T015 | T014 단위 테스트 | 테스트 | F002, F007, F008 | `src/lib/payments/rules.test.ts`, `src/lib/payments/views.test.ts` | T014 | S | 두 파일 `npx vitest run` 통과 |
| T016 | 목록 검색·필터·정렬·페이징 | 구현 | F001, F007 | `src/lib/payments/query.ts` | T014 | S | `queryPayments`가 `{ items, total, page, pageSize }` 반환, 빈 예정일 맨 뒤 |
| T017 | T016 단위 테스트 | 테스트 | F001, F007 | `src/lib/payments/query.test.ts` | T016 | S | `npx vitest run src/lib/payments/query.test.ts` 통과 |
| T018 | 대시보드 집계 계산 | 구현 | F005, F006, F007 | `src/lib/payments/summary.ts` | T012, T014 | S | `summarizePayments(records, today)`가 건수 4종·주/월 합계·연체 `{ count, amount }` 반환 |
| T019 | T018 단위 테스트 | 테스트 | F005, F006, F007 | `src/lib/payments/summary.test.ts` | T018 | S | `npx vitest run src/lib/payments/summary.test.ts` 통과 |
| T020 | Phase 1 마무리 | 마무리 | - | - | T008~T019 | S | `/check`·`code-reviewer` 지적 0건(또는 반영 완료), 회귀 시나리오 통과 |

- [x] T008 도메인 타입·상수·조회 조건 스키마 — `PAYMENT_STATUSES`, Notion 옵션명 매핑, `PaymentRecord`/`PaymentListItem`(계좌 제외)/`PaymentDetail`/`PaymentsResponse`/`PaymentsSummary`, `paymentsQuerySchema`. 배지 variant 맵은 T031로 이관 ✅
  - See: `docs/tasks/T008-payment-domain-types.md`
- [x] T009 T008 단위 테스트 — 케이스: 기본값 / `overdue` 문자열 변환 / 잘못된 status / page 0·음수 / pageSize 51 / q trim·최대 길이 (상세: T008 파일). 33개 통과 ✅
- [x] T010 상태 전이 규칙·상태 변경 요청 스키마 — `getAllowedActions`·`canTransition`·`getNextStatus`, 반려 사유 trim 후 1~2000자. `lastEditedTime`은 `z.iso.datetime()` ✅
  - See: `docs/tasks/T010-status-transition-rules.md`
- [x] T011 T010 단위 테스트 — 케이스: `it.each` 전 조합 / 요청 → 지급완료 거부 / unknown 빈 목록 / 사유 공백·2000자·2001자 / `lastEditedTime` 누락 (상세: T010 파일). 55개 통과 ✅
- [x] T012 KST 날짜 유틸 — `now` 주입, `Intl` `timeZone: "Asia/Seoul"` 기반, 프로세스 `TZ` 비의존 (처리일 기록에도 사용). `@date-fns/tz` 미도입 ✅
  - See: `docs/tasks/T012-kst-date-utils.md`
- [x] T013 T012 단위 테스트 — 케이스: KST 자정 경계 / 일→월 주 경계 / 월말·연말 / 윤년 / UTC 실행 (상세: T012 파일) ✅ 43개 통과
- [x] T014 연체·마스킹·증빙 판별, 응답 변환 — `isOverdue`, `toSafeAccount`, `toEvidenceLink`, `toListItem`, `toDetail` ✅
  - See: `docs/tasks/T014-payment-rules-and-views.md`
- [x] T015 T014 단위 테스트 — 케이스: 연체 표 기반 / 마스킹 형식·비형식 / 증빙 프로토콜별 / 목록 항목 계좌 키 부재 (상세: T014 파일) ✅ 64개 통과
- [x] T016 목록 검색·필터·정렬·페이징 — NFC 정규화 + 대소문자 무시, 연체만, 예정일 오름차순·빈 값 맨 뒤 ✅
  - See: `docs/tasks/T016-payments-query.md`
- [x] T017 T016 단위 테스트 — 케이스: NFD 입력 일치 / 대소문자 / 상태+연체 조합 / `paid`+연체 빈 목록 / 페이지 경계 (상세: T016 파일) ✅ 28개 통과
- [x] T018 대시보드 집계 — 상태별 건수, 이번 주·이번 달 합계(연체 중복 포함), 연체 건수·금액 ✅
  - See: `docs/tasks/T018-payments-summary.md`
- [x] T019 T018 단위 테스트 — 케이스: 중복 집계 / 반려·지급완료 제외 / 빈 예정일 제외 / 주·월 경계 / 빈 배열 (상세: T018 파일) ✅ 19개 통과
- [x] T020 Phase 1 마무리 — `/check`, `code-reviewer`로 서버 전용 의존성 혼입·`any` 사용 점검. lint·`tsc --noEmit`·테스트 318개 통과, 규칙 위반 0건, `code-reviewer` 반드시 수정·권장 0건(참고 3건은 진행 메모), 회귀 1~3 통과(콘솔 오류 0건) ✅

**Playwright 회귀 시나리오 (Phase 1 완료 확인)** — UI 변경 없음, 기존 화면 무영향 확인

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/` 이동 → `browser_snapshot` | 홈 정상 렌더링, 콘솔 오류 0건 |
| 2 | 데모 로그인 → `/dashboard/orders?status=completed` | 기존 주문 목록이 필터된 상태로 표시 (주문 상태값은 `completed`·`processing`·`cancelled`. 2026-12-14 `paid`에서 정정) |
| 3 | `/dashboard/settings`에서 표시 이름 저장 | 사이드바 이름 즉시 변경 |

### Phase 2: 목록·상세 읽기 슬라이스 (목업) ✅

**목표**: Notion 준비 여부와 관계없이 목업 데이터로 지급 요청 목록·상세 화면 흐름 전체를 확인할 수 있다
**완료 기준**: 로그인 후 사이드바 "지급 요청"에서 목업 30건이 검색·상태 필터·연체만·페이지 이동되고 조건이 URL에 남음, 행 클릭 → 상세에 증빙·마스킹 계좌·연체 배지 표시, 없는 ID는 상세 안에서 오류 안내, breadcrumb에 "상세" 표시, `npm test` 통과, `/check`·`code-reviewer` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T021 | API 클라이언트 오류에 HTTP 상태 포함 | 구현(수정) | F003, F009 | `src/lib/api/client.ts` | T001 | S | 409 응답 시 `ApiRequestError`의 `status === 409`, 기존 로그인 오류 메시지 표시 유지 |
| T022 | T021 단위 테스트 | 테스트 | F003, F009 | `src/lib/api/client.test.ts` | T021 | S | `npx vitest run src/lib/api/client.test.ts` 통과 |
| T023 | 개발용 목업 데이터 소스·서버 데이터 접근 함수 | 구현 | F001, F002 | `src/lib/mock/payments.ts`, `src/lib/payments/data.ts` | T008, T012 | S | `listPaymentRecords()`가 30건, `findPaymentRecord("없는ID")`가 `null` |
| T024 | T023 단위 테스트 | 테스트 | F001, F002 | `src/lib/mock/payments.test.ts` | T023 | S | `npx vitest run src/lib/mock/payments.test.ts` 통과 |
| T025 | 목록 API `GET /api/payments` | 구현 | F001, F007 | `src/app/api/payments/route.ts` | T014, T016, T023 | S | `GET /api/payments?status=approved`가 승인 건만 `{ items, total, page, pageSize }`, 미인증 401 |
| T026 | T025 Route Handler 테스트 | 테스트 | F001, F007 | `src/app/api/payments/route.test.ts` | T025 | S | `npx vitest run src/app/api/payments/route.test.ts` 통과 |
| T027 | 상세 API `GET /api/payments/[id]` | 구현 | F002, F008 | `src/app/api/payments/[id]/route.ts` | T014, T023 | S | 존재 ID 200 + 마스킹 계좌, 없는 ID 404 "지급 요청을 찾을 수 없습니다." |
| T028 | T027 Route Handler 테스트 | 테스트 | F002, F008 | `src/app/api/payments/[id]/route.test.ts` | T027 | S | `npx vitest run "src/app/api/payments/[id]/route.test.ts"` 통과 |
| T029 | 클라이언트 호출 함수·URL 조건 훅 | 구현 | F001, F002 | `src/lib/api/payments.ts`, `src/hooks/use-payments-params.ts` | T008, T021 | S | `toPaymentsSearchParams({ q: "", overdue: true, page: 2, pageSize: 10 })` = `"page=2&pageSize=10&overdue=true"` |
| T030 | T029 단위 테스트 | 테스트 | F001, F002 | `src/lib/api/payments.test.ts` | T029 | S | `npx vitest run src/lib/api/payments.test.ts` 통과 |
| T031 | 목록 페이지 셸·툴바·상태/연체 배지 | 구현(UI) | F001, F007, F011 | `src/components/payments/payment-status-badge.tsx`, `overdue-badge.tsx`, `payments-toolbar.tsx`, `src/app/dashboard/payments/page.tsx`, `src/app/globals.css`·`src/components/ui/badge.tsx`(warning·success 토큰) | T029 | M | 툴바 조작 시 URL `q`·`status`·`overdue`·`page`가 바뀌고 새로고침 후 유지 |
| T032 | T031 화면 검증 | E2E | F001, F007 | - (Playwright MCP) | T031 | S | T031 파일 시나리오 1~8 통과, 콘솔 오류 0건 |
| T033 | 목록 테이블 연결 | 구현(UI) | F001, F007 | `src/components/payments/payments-table.tsx`, `src/app/dashboard/payments/page.tsx` | T025, T031 | M | 6개 컬럼(계좌 없음) 표시, 로딩·빈 상태·오류 재시도 분기 동작 |
| T034 | T033 화면 검증 | E2E | F001, F007 | - (Playwright MCP) | T033 | S | T033 파일 시나리오 1~10 통과, 375px·1280px |
| T035 | 상세 페이지 (읽기 전용) | 구현(UI) | F002, F007, F008, F011 | `src/app/dashboard/payments/[id]/page.tsx`, `src/components/payments/payment-detail.tsx` | T027, T029, T031 | M | 상세에 9개 표시 항목 + 상태·연체 배지, 없는 ID는 상세 안 Alert + "목록으로 돌아가기" |
| T036 | T035 화면 검증 | E2E | F002, F007, F008 | - (Playwright MCP) | T035 | S | T035 파일 시나리오 1~10 통과, 콘솔 오류 0건 |
| T037 | 사이드바 메뉴·breadcrumb 수정 | 구현(수정) | F011 | `src/config/site.ts`, `src/components/layout/dashboard-header.tsx`, `src/lib/breadcrumbs.ts` | T033, T035 | S | 사이드바 "지급 요청" 표시, `/dashboard/payments/<id>` breadcrumb 마지막 항목 "상세" |
| T038 | T037 단위 테스트 | 테스트 | F011 | `src/lib/breadcrumbs.test.ts` | T037 | S | `npx vitest run src/lib/breadcrumbs.test.ts` 통과 |
| T039 | T037 화면 검증 | E2E | F011 | - (Playwright MCP) | T038 | S | T037 파일 시나리오 1~6 통과 |
| T040 | Phase 2 마무리 | 마무리 | - | - | T021~T039 | S | `/check`·`code-reviewer`(client.ts·site.ts·dashboard-header.tsx 변경) 통과, 회귀 시나리오 통과 |

- [x] T021 API 클라이언트 오류에 HTTP 상태 포함 — `ApiRequestError extends Error { status }`, 기존 호출부 호환 (F003의 409 구분 준비) ✅
  - See: `docs/tasks/T021-api-client-error-status.md`
- [x] T022 T021 단위 테스트 — 케이스: 성공 JSON / 서버 메시지 실패 / JSON 아닌 실패 본문 / status 보존 / `instanceof Error` (상세: T021 파일) ✅ 13개 통과
- [x] T023 개발용 목업 데이터 소스 — `createMockPaymentRecords(today)`(오늘 기준 상대 날짜), `src/lib/payments/data.ts`의 `listPaymentRecords()`·`findPaymentRecord(id)`가 Route Handler의 유일한 데이터 진입점 (T051에서 Notion으로 교체) ✅
  - See: `docs/tasks/T023-mock-payments-data-source.md`
- [x] T024 T023 단위 테스트 — 케이스: 30건 / 상태별·연체·빈 예정일·비마스킹 계좌·`javascript:` 증빙 포함 / 같은 `today`면 같은 결과 / 없는 ID null (상세: T023 파일) ✅ 22개 통과
- [x] T025 목록 API — `getSession()` 401 → `paymentsQuerySchema.safeParse` 400 → `queryPayments` → `toListItem`. `proxy.ts` matcher에 `/api` 없음 → Route Handler 자체 인증 필수 ✅
  - See: `docs/tasks/T025-payments-list-api.md`
- [x] T026 T025 Route Handler 테스트 — 케이스: 401 / 400 / 200 형태 / 계좌 키 부재 / `overdue=true` 필터 (상세: T025 파일) ✅ 16개 통과
- [x] T027 상세 API — 동적 `params` 형태는 T002 결론 적용, 캐시 없음 ✅
  - See: `docs/tasks/T027-payment-detail-api.md`
- [x] T028 T027 Route Handler 테스트 — 케이스: 401 / 404 / 200 마스킹 계좌·경고 플래그 / 증빙 판정 (상세: T027 파일) ✅ 13개 통과
- [x] T029 클라이언트 호출 함수·URL 훅 — `fetchPayments`·`paymentsQueryOptions`(키 `["payments","list",query]`), `paymentDetailQueryOptions`, `refreshPayments`(이 단계에서는 쿼리 무효화만), `usePaymentsParams` ✅
  - See: `docs/tasks/T029-payments-client-and-url-params.md`
- [x] T030 T029 단위 테스트 — 케이스: 검색 파라미터 직렬화 / 쿼리 키 / fetch URL / 404 `ApiRequestError` 전달 (상세: T029 파일) ✅ 22개 통과
- [x] T031 목록 페이지 셸·툴바·배지 — warning·success 색 토큰과 배지 색 약속표, 디바운스 검색, 상태 Select, 연체만 Switch, 새로고침 버튼, 조건 변경 시 page 초기화 ✅
  - See: `docs/tasks/T031-payments-toolbar-and-badges.md`
- [x] T032 Playwright MCP 검증 — 검색 입력 → URL `q` 반영, 연체만 토글 → `overdue=true`, 새로고침 후 유지, 375px 세로 배치 (상세: T031 파일) ✅ 시나리오 1~9 통과
- [x] T033 목록 테이블 연결 — 제목 셀 `Link`, 로딩 스켈레톤·빈 상태·오류 재시도, 범위 밖 페이지 보정 ✅
  - See: `docs/tasks/T033-payments-table.md`
- [x] T034 Playwright MCP 검증 — 필터별 행 수, 빈 결과 안내, 페이지 이동, 행 클릭 → 상세 URL (상세: T033 파일) ✅ 시나리오 1~10 통과
- [x] T035 상세 페이지 — 클라이언트 조회(`paymentDetailQueryOptions`), 증빙 3분기, 마스킹 경고 Alert, 오류는 상세 안 Alert ✅
  - See: `docs/tasks/T035-payment-detail-page.md`
- [x] T036 Playwright MCP 검증 — 증빙 새 탭 링크·"유효하지 않은 링크"·"증빙 없음", 비마스킹 경고, 없는 ID 안내 (상세: T035 파일) ✅ 시나리오 1~10 통과
- [x] T037 사이드바 메뉴·breadcrumb — "주문" → "지급 요청"(`Banknote`), breadcrumb 계산을 `src/lib/breadcrumbs.ts` 순수 함수로 분리해 ID 세그먼트를 "상세"로 ✅
  - See: `docs/tasks/T037-nav-and-breadcrumbs.md`
- [x] T038 T037 단위 테스트 — 케이스: 메뉴 경로 / 상세 ID → "상세" / 알 수 없는 세그먼트 / 루트 (상세: T037 파일) ✅ 24개 통과
- [x] T039 Playwright MCP 검증 — 사이드바·커맨드 팔레트 "지급 요청", 상세 breadcrumb "상세" 클릭 이동 (상세: T037 파일) ✅ 시나리오 1~6 통과
- [x] T040 Phase 2 마무리 — `/check`, `code-reviewer`(`client.ts`·`site.ts`·`dashboard-header.tsx` 변경 점검). lint·`tsc --noEmit`·테스트 447개 통과, 규칙 위반 0건, `code-reviewer` 반드시 수정 0건(권장 3건 중 401 로그인 안내·page·q 보정 2건 반영, 1건은 T073·T076에서), 회귀 1~10 통과(콘솔 오류는 시나리오 9의 의도된 404 리소스 로그뿐, 하이드레이션 경고 0건) ✅

**Playwright 회귀 시나리오 (Phase 2 완료 확인)** — 목업 데이터 기준

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 미인증으로 `/dashboard/payments?status=approved` 이동 | `/login?next=%2Fdashboard%2Fpayments%3Fstatus%3Dapproved` |
| 2 | 데모 로그인 | 원래 URL로 복귀, 승인 건만 표시 |
| 3 | 사이드바 "지급 요청" 클릭 | `/dashboard/payments`, 전체 목록 첫 페이지 10건 |
| 4 | 검색창에 수령처 일부(대소문자 섞어) 입력 | 디바운스 후 URL `q` 반영, 일치 행만 표시 |
| 5 | 연체만 토글 → 브라우저 새로고침 | URL `overdue=true` 유지, 모든 행에 연체 배지 |
| 6 | 상태 "지급완료" + 연체만 | 빈 상태 안내 |
| 7 | 조건 해제 → 2페이지 이동 → 행 클릭 | 상세 페이지, breadcrumb "대시보드 / 지급 요청 / 상세" |
| 8 | `browser_navigate_back` | 2페이지·조건이 유지된 목록 |
| 9 | `/dashboard/payments/not-exist` | 상세 안 오류 안내 + 목록 링크, `/api/payments/not-exist` 404 |
| 10 | `browser_resize` 375px·1280px | 툴바·테이블·상세 레이아웃 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |

### Phase 3: Notion 연동 교체 ✅

**목표**: 서버에서만 Notion을 조회·변환하고 60초 태그 캐시로 제공하며, Phase 2 화면이 목업 대신 Notion 샘플 데이터로 동작한다
**완료 기준**: Vercel 배포 주소에서 목업 스모크 통과(T088), `npm test` 통과(T042~T055), `/dashboard/payments`에 Notion 샘플 약 30건 표시, Notion에서 직접 고친 값이 새로고침 버튼으로 즉시 반영, `src/lib/notion/*`·`env.server.ts`·서버 전용 `src/lib/payments/{data,cache}.ts`가 `"use client"` 파일에서 import되지 않음(Grep), `/check`·`code-reviewer` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T087 | Vercel 프로젝트 연결·첫 배포 (목업) | 구현(준비) | F010, F011 | `package.json`(`engines` 24.x), Vercel 프로젝트 설정 | T040 | S | Vercel 빌드 성공(Node 24.x), Production `SESSION_SECRET` 설정, 배포 주소 `/` 200 |
| T088 | T087 배포 스모크 | E2E | F010, F011 | - (Playwright MCP) | T087 | S | 배포 주소에서 T087 파일 시나리오 1~7 통과 (UTC 실행에서도 연체 판정이 로컬과 같음) |
| T041 | Notion 클라이언트 생성 | 구현 | F009 | `src/lib/notion/client.ts` | T003, T004 | S | `getNotionClient()`가 같은 인스턴스 반환, 생성 시 `notionVersion` 전달 |
| T042 | T041 단위 테스트 | 테스트 | F009 | `src/lib/notion/client.test.ts` | T041 | S | `npx vitest run src/lib/notion/client.test.ts` 통과 |
| T043 | 속성 이름 상수·Notion 페이지 → `PaymentRecord` 변환 | 구현 | F001, F002, F007, F008, F009 | `src/lib/notion/payment-schema.ts`, `src/lib/notion/payment-mapper.ts` | T003, T008 | M | 픽스처 페이지가 `PaymentRecord`로 변환, 옵션명 불일치 → `"unknown"` |
| T044 | T043 단위 테스트 | 테스트 | F001, F002, F007, F008, F009 | `src/lib/notion/payment-mapper.test.ts` | T043 | S | `npx vitest run src/lib/notion/payment-mapper.test.ts` 통과 |
| T045 | Notion 오류 → HTTP 응답 매핑 | 구현 | F009 | `src/lib/notion/errors.ts` | T003 | S | `object_not_found` → 404, `rate_limited` → 503, 그 외 502, 메시지에 토큰·내부 ID 없음 |
| T046 | T045 단위 테스트 | 테스트 | F009 | `src/lib/notion/errors.test.ts` | T045 | S | `npx vitest run src/lib/notion/errors.test.ts` 통과 |
| T047 | 전체 조회·단건 조회 저장소 | 구현 | F001, F002, F009 | `src/lib/notion/payments-repository.ts` | T041, T043 | M | SDK 모킹 250건에서 커서 3회 반복 후 250건 반환, 10,000건 상한 |
| T048 | T047 단위 테스트 | 테스트 | F001, F002, F009 | `src/lib/notion/payments-repository.test.ts` | T047 | S | `npx vitest run src/lib/notion/payments-repository.test.ts` 통과 |
| T049 | 목록·집계용 60초 태그 캐시 | 구현 | F009 | `src/lib/payments/cache.ts`, (필요 시) `next.config.ts` | T002, T047 | S | 60초 안 두 번째 조회 시 Notion 호출 없음(서버 로그), 만료 함수 호출 후 재조회 |
| T050 | T049 단위 테스트 | 테스트 | F009 | `src/lib/payments/cache.test.ts` | T049 | S | `npx vitest run src/lib/payments/cache.test.ts` 통과 |
| T051 | 목업 → Notion 데이터 소스 교체 | 구현(교체) | F001, F002, F009 | `src/lib/payments/data.ts`, `src/app/api/payments/route.ts`, `src/app/api/payments/[id]/route.ts` | T006, T025, T027, T045, T049 | S | `/api/payments` 응답 `total`이 Notion 샘플 건수와 일치, Notion 오류가 404·502·503으로 응답 |
| T052 | T051 Route Handler·데이터 접근 테스트 갱신 | 테스트 | F001, F002, F009 | `src/app/api/payments/route.test.ts`, `src/app/api/payments/[id]/route.test.ts`, `src/lib/payments/data.test.ts` | T051 | S | 세 파일 `npx vitest run` 통과 (오류 매핑·캐시 사용 여부 케이스 추가) |
| T053 | T051 화면 검증 (Notion 샘플) | E2E | F001, F002, F008, F009 | - (Playwright MCP) | T052 | S | T051 파일 시나리오 1~5 통과 |
| T054 | 새로고침 API `POST /api/payments/refresh` 연결 | 구현 | F009 | `src/app/api/payments/refresh/route.ts`, `src/lib/api/payments.ts` | T029, T031, T049 | S | 새로고침 버튼 → `POST /api/payments/refresh` 200 → 목록 재조회 |
| T055 | T054 Route Handler 테스트 | 테스트 | F009 | `src/app/api/payments/refresh/route.test.ts`, `src/lib/api/payments.test.ts` | T054 | S | 두 파일 `npx vitest run` 통과 |
| T056 | T054 화면 검증 | E2E | F009 | - (Playwright MCP) | T051, T055 | S | Notion 직접 수정 → 새로고침 버튼으로 즉시 반영 (T054 파일 시나리오 1~6) |
| T057 | Phase 3 마무리 | 마무리 | - | - | T041~T056, T088 | S | `/check`·`code-reviewer`(토큰 경계) 통과, 회귀 시나리오 통과 |

- [x] T087 Vercel 첫 배포 (목업) — `phase-2-done` 푸시 후 GitHub 저장소 Import, `engines`를 `24.x`로 고정(`>=22`는 Vercel에서 최신 26.x로 배포됨), Production에 `SESSION_SECRET`·`NEXT_PUBLIC_SITE_URL`만 설정(Notion 변수는 T089), Deployment Protection은 Standard 유지해 Production 도메인 공개. 외부 설정은 사용자 확인 후 진행. Production `notion-cms-project-xi.vercel.app`, Node 24.x·Standard Protection 확인 ✅
  - See: `docs/tasks/T087-vercel-first-deploy.md`
- [x] T088 Playwright MCP 배포 스모크 — 보호 리다이렉트, `Secure` 세션 쿠키, 연체 건 수 로컬과 일치(UTC 실행 확인), 상세·404 (상세: T087 파일). 시나리오 1~7 통과, KST 자정 직후(UTC 전날) 구간에서도 연체 4건 로컬과 일치 ✅
- [x] T041 Notion 클라이언트 — `import "server-only"`, 지연 생성 싱글톤, 토큰 로그 금지. SDK 기본값(재시도 2회·타임아웃 60초·로그 WARN) 유지, 실제 API 조회 확인 ✅
  - See: `docs/tasks/T041-notion-client.md`
- [x] T042 T041 단위 테스트 — 케이스: 싱글톤 / `auth`·`notionVersion` 전달 / import 시 미생성 / env 누락 시 오류 (상세: T041 파일). 8개 통과(전체 469개) ✅
- [x] T043 속성 상수·변환 — 12개 속성 이름 상수, 타입 가드(`any` 금지), rich_text 결합, date 날짜 부분, status 이름 → 코드, `last_edited_time` 보존, 쓰기 페이로드 빌더. 실제 샘플 30건 경고 0건 변환 ✅
  - See: `docs/tasks/T043-notion-payment-mapper.md`
- [x] T044 T043 단위 테스트 — 케이스: 정상 / 속성 누락 / 빈 값 / 예상 밖 타입 / 알 수 없는 상태·분류 옵션 / datetime → 날짜 / 쓰기 페이로드 (상세: T043 파일). 28개 통과(전체 497개) ✅
- [x] T045 Notion 오류 매핑 — `APIResponseError` 코드 → `{ status, message }`. `toNotionHttpError`·`notionErrorResponse`, 도메인 오류 확장 포인트 `HttpMappedError`(T058이 상속), 로그는 코드·상태만 ✅
  - See: `docs/tasks/T045-notion-error-mapping.md`
- [x] T046 T045 단위 테스트 — 케이스: 401·403·404·400·409·429·5xx·타임아웃·일반 Error (상세: T045 파일). 29개 통과(전체 526개) ✅
- [x] T047 저장소 — `queryAllPaymentRecords()` 100건 커서 반복·10,000건 상한·경고 로그·429 재시도, `getPaymentRecord(id)`. 재시도는 SDK 자동 재시도만(직접 백오프 없음), 실제 샘플 30건 조회 확인 ✅
  - See: `docs/tasks/T047-notion-payments-repository.md`
- [x] T048 T047 단위 테스트 — 케이스: SDK 모킹 3회 커서 / `has_more` 종료 / 상한 / 429 재시도·상한 / 오류 전파 / 단건 null (상세: T047 파일). 20개 통과(전체 546개) ✅
- [x] T049 60초 태그 캐시 — `getCachedPaymentRecords()`(태그 `payments`), `expirePaymentsCache()`, 목록·집계 공유. 캐시에는 목록·집계용 필드만(`PaymentListRecord`), 개발 서버에서 적중·즉시 만료 확인, `next.config.ts` 변경 없음 ✅
  - See: `docs/tasks/T049-payments-tag-cache.md`
- [x] T050 T049 단위 테스트 — 케이스: 태그·수명 지정 / 만료 API 호출 / 저장소 오류 전파 (상세: T049 파일). 6개 + `toListRecord` 3개 통과(전체 555개) ✅
- [x] T051 목업 → Notion 교체 — `data.ts` 내부만 교체(목록은 캐시, 상세는 캐시 없음), Route Handler에 Notion 오류 매핑 적용. 목업 파일은 T076에서 제거. 개발 서버에서 `total` 30건 일치, 틀린 토큰 → 502 확인 ✅
  - See: `docs/tasks/T051-switch-to-notion-source.md`
- [x] T052 T051 테스트 갱신 — 케이스: 404·502·503 매핑 / 목록이 캐시 함수 사용 / 상세가 캐시 미사용 / 오류 본문에 원문 없음 (상세: T051 파일). 목록 6·상세 4·`data.test.ts` 5개 추가, 목업 테스트의 `data.ts` 케이스 2개 이동(전체 568개) ✅
- [x] T053 Playwright MCP 검증 — Notion 샘플로 Phase 2 회귀 시나리오 재실행, 비마스킹 계좌 경고 (상세: T051 파일). 샘플 예정일 3건을 2026-12-17 기준으로 재조정 후 시나리오 1~4 통과(5는 unknown 샘플 없어 생략), 375·1280px, 앱 콘솔 오류 0건 ✅
- [x] T054 새로고침 API 연결 — 로그인 확인 → `expirePaymentsCache()` → 클라이언트 `["payments"]` 무효화. 버튼 → POST 200 → GET 재조회(Notion 재조회 확인), 미인증 401·GET 405 ✅
  - See: `docs/tasks/T054-payments-refresh-api.md`
- [x] T055 T054 테스트 — 케이스: 401 / 200 + 만료 호출 / 만료 오류 / `refreshPayments` 호출 순서·실패 시 무효화 미호출 (상세: T054 파일). 라우트 3개·`refreshPayments` 4개(전체 573개) ✅
- [x] T056 Playwright MCP 검증 — Notion에서 제목 수정 → 목록 이전 값 → 새로고침 버튼 → 새 값 (상세: T054 파일). 제목 임시 수정(사용자 승인) → F5는 이전 제목(캐시) → 버튼으로 새 제목, 원복 완료, 콘솔 오류 0건 ✅
- [x] T057 Phase 3 마무리 — `/check`, `code-reviewer`로 `NEXT_PUBLIC_` 없음·`server-only` 적용·토큰 로그 없음 점검. `phase-3-done` push 직후 Vercel Production에 Notion 변수 2개만 먼저 추가하고 Redeploy(아래 결정 사항 2026-12-17). lint·`tsc --noEmit`·테스트 585개 통과, 규칙 위반 0건, `code-reviewer` 반드시 수정·권장 0건(참고 3건, 아래 진행 메모). 회귀 1~7 통과(4·5는 T056 결과 인용, 5의 unknown 상태는 샘플 없어 생략). 회귀 7에서 찾은 3건 수정(사용자 승인): 목록의 "없음" 오류를 502 연결 안내로, 새로고침 재조회 실패 시 실패 토스트, data source ID를 캐시 키에 포함 ✅

**Playwright 회귀 시나리오 (Phase 3 완료 확인)** — Notion 샘플 데이터 기준

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 데모 로그인 → `/dashboard/payments` | Notion 샘플 건수와 `total` 일치, `/api/payments` 200 |
| 2 | Phase 2 회귀 시나리오 3~9 재실행 | 동일하게 통과 |
| 3 | 비마스킹 계좌 샘플 건 상세 | "(가려짐)" + 경고 Alert, 응답 본문에 원문 없음(`browser_network_requests`) |
| 4 | Notion에서 샘플 1건 제목 수정 → 목록 새로고침(F5) | 60초 안에는 이전 값일 수 있음 |
| 5 | 새로고침 버튼 클릭 | `/api/payments/refresh` 200, 새 제목 표시, 성공 토스트 |
| 6 | 상세 페이지에서 F5 | 항상 최신 값 (상세는 캐시 없음) |
| 7 | `.env.local`의 `NOTION_DATA_SOURCE_ID`를 잘못된 값으로 바꾼 개발 서버에서 목록 | 오류 안내 + 재시도 버튼, 토큰·ID 노출 없음 (확인 후 원복) |

### Phase 4: 상태 변경 ✅

**목표**: 상세 페이지에서 전이 규칙에 맞는 처리만 가능하고, 결과가 Notion과 화면에 반영된다
**완료 기준**: 배포 환경 Notion·캐시 스모크 통과(T090), 요청 건 승인 → Notion 상태·처리일(KST 오늘) 갱신, 승인 건 반려(사유 필수) → 반려 사유 기록, 지급완료·반려·unknown 건은 버튼 없음, 요청 → 지급완료 직접 전송 시 서버 422, Notion에서 먼저 고친 뒤 처리하면 409 안내 후 최신 상태 표시, 처리 후 목록에 즉시 반영, `npm test`·`/check`·`code-reviewer` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T089 | 배포 환경 Notion 변수·캐시 확인 | 구현(준비) | F009 | Vercel 프로젝트 설정 | T057, T087 | S | 배포 주소 `/api/payments` `total`이 샘플 건수와 일치, 새로고침 버튼으로 즉시 반영, 다중 인스턴스 리스크 결과 기록 |
| T090 | T089 배포 스모크 | E2E | F009 | - (Playwright MCP) | T089 | S | 배포 주소에서 T089 파일 시나리오 1~7 통과 |
| T058 | 상태 변경 서버 로직 (재조회·충돌 검사·쓰기) | 구현 | F003, F004, F009 | `src/lib/payments/update-status.ts`, `src/lib/notion/payments-repository.ts`, `src/lib/notion/errors.ts` | T010, T012, T014, T045, T047 | M | `lastEditedTime` 불일치 → `PaymentConflictError`(쓰기 0회), 허용 전이 → `pages.update` 1회 |
| T059 | T058 단위 테스트 | 테스트 | F003, F004 | `src/lib/payments/update-status.test.ts` | T058 | S | `npx vitest run src/lib/payments/update-status.test.ts` 통과 |
| T060 | 상태 변경 API `POST /api/payments/[id]/status` | 구현 | F003, F004, F009 | `src/app/api/payments/[id]/status/route.ts` | T049, T058 | S | 성공 200 + 갱신 상세, 409·422·404·400·401 응답, 성공 시에만 캐시 만료 |
| T061 | T060 Route Handler 테스트 | 테스트 | F003, F004, F009 | `src/app/api/payments/[id]/status/route.test.ts` | T060 | S | `npx vitest run "src/app/api/payments/[id]/status/route.test.ts"` 통과 |
| T062 | 상태 변경 호출 함수·mutation 훅 | 구현 | F003, F009 | `src/lib/api/payments.ts`, `src/hooks/use-update-payment-status.ts` | T021, T029, T060 | S | 성공 시 상세 `setQueryData` + 목록·요약 무효화, 409 시 "다른 곳에서 수정" 안내 |
| T063 | T062 단위 테스트 | 테스트 | F003 | `src/lib/api/payments.test.ts` | T062 | S | `npx vitest run src/lib/api/payments.test.ts` 통과 (오류 메시지 매핑 케이스 추가) |
| T064 | 처리 버튼·확인창 (승인·지급완료) | 구현(UI) | F003, F004 | `src/components/payments/payment-actions.tsx`, `src/components/payments/payment-detail.tsx` | T035, T062 | M | 요청 건 "승인", 승인 건 "지급완료" 버튼(반려는 T066), 최종·unknown은 버튼 없이 안내 문구 |
| T065 | T064 화면 검증 | E2E | F003, F004 | - (Playwright MCP) | T051, T064 | S | T064 파일 시나리오 1~10 통과 (샘플 데이터) |
| T066 | 반려 사유 다이얼로그 | 구현(UI) | F003, F004 | `src/components/payments/reject-dialog.tsx`, `src/components/payments/payment-actions.tsx` | T064 | S | 공백 사유 제출 차단·오류 표시, 2000자 초과 차단, 성공 시 반려 사유 표시 |
| T067 | T066 화면 검증 | E2E | F003, F004 | - (Playwright MCP) | T066 | S | T066 파일 시나리오 1~8 통과 (샘플 데이터) |
| T068 | Phase 4 마무리 | 마무리 | - | - | T058~T067, T090 | S | `/check`·`code-reviewer`(서버 측 전이 거부·쓰기 인증) 통과, 회귀 시나리오 통과 |

- [x] T089 배포 환경 Notion 변수·캐시 확인 — `phase-3-done` 푸시 후 Production에 `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`(Sensitive) 추가, Data Cache 태그 만료 전파·배포 간 캐시 유지 확인. **T062 착수 전** 완료 권장. `total` 30, 캐시 적중 약 0.25초(401 기준선과 같음), 만료 후 첫 조회 0.68초, 두 세션 동시 20건으로 인스턴스 간 캐시 공유·즉시 만료 확인, 태그 접두사는 불필요(캐시 키에 data source ID) ✅
  - See: `docs/tasks/T089-vercel-notion-cache-check.md`
- [x] T090 Playwright MCP 배포 스모크 — 60초 캐시 적중, Notion 직접 수정 → 새로고침 버튼 즉시 반영, 다른 세션에도 반영, 응답에 토큰·원문 계좌 없음 (상세: T089 파일). 시나리오 1~7 통과(제목 임시 수정 후 원복, 사용자 승인), 콘솔 오류 0건 ✅
- [x] T058 상태 변경 서버 로직 — 재조회 → `lastEditedTime` 비교(409) → `canTransition`(422) → `pages.update`(상태·처리일·반려 사유) → 갱신 상세 반환. `now` 주입. 도메인 오류 3종(404·409·422), `updatePaymentPage`(부분 응답이면 재조회), 검사 순서 없음→충돌→전이 ✅
  - See: `docs/tasks/T058-update-status-service.md`
- [x] T059 T058 단위 테스트 — 케이스: 허용 4전이 성공 / 불허 전이·unknown 422 / 충돌 409 / 없음 404 / 처리일 KST 경계 / 반려 사유 trim / Notion 오류 전파 (상세: T058 파일). `update-status` 23개·저장소 6개·오류 3개(전체 617개), 충돌 검사 제거·순서 변경 시 실패 확인 ✅
- [x] T060 상태 변경 API — `getSession()` 401 → `parseBody` 400 → 서비스 → 성공 시 `expirePaymentsCache()`. 경로 id 우선, 쓰기 성공 후 만료 실패는 200 유지(로그만). Notion 샘플로 401·422·200(처리일 KST)·409·목록 즉시 반영 확인 ✅
  - See: `docs/tasks/T060-payment-status-api.md`
- [x] T061 T060 Route Handler 테스트 — 케이스: 401 / 400 / 409 / 422 / 404 / 503·502 / 200 + 만료 호출 / 실패 시 만료 미호출 (상세: T060 파일). 21개, 전체 638개 ✅
- [x] T062 mutation 훅 — `updatePaymentStatus(id, body)`, `getStatusUpdateErrorMessage(error)` 순수 함수, 토스트·재조회. 성공 시 상세 취소 후 교체·목록(`paymentsKeys.lists`)·요약 무효화, 401은 재조회로 로그인 안내 ✅
  - See: `docs/tasks/T062-status-mutation-hook.md`
- [x] T063 T062 단위 테스트 — 케이스: 요청 URL·본문 / 409·422·404·503·500·네트워크 오류 메시지 (상세: T062 파일). 19개 추가, 전체 657개 ✅
- [x] T064 처리 버튼·확인창 — `getAllowedActions`로 버튼 노출, `ConfirmDialog`, `isPending` 비활성화, 본문에 `lastEditedTime`. 반려는 T066까지 숨김, 실패 시에도 확인창 닫고 재조회 ✅
  - See: `docs/tasks/T064-payment-action-buttons.md`
- [x] T065 Playwright MCP 검증 — 승인 → 확인창 → 토스트·배지·처리일 갱신, Notion 선수정 후 409 안내 (상세: T064 파일). 시나리오 1~10 통과(1280·375px), 앱 콘솔 오류 0건(의도된 409 네트워크 로그 1건), 샘플 2건 원복 완료 ✅
- [x] T066 반려 사유 다이얼로그 — `ResponsiveDialog` + RHF + `zodResolver` + `form-textarea`, 글자 수 표시. 실패 시 입력 유지, 입력란 높이 상한(2001자 시 버튼이 화면 밖으로 밀리던 문제 T067에서 수정) ✅
  - See: `docs/tasks/T066-reject-dialog.md`
- [x] T067 Playwright MCP 검증 — 사유 공백 차단, 정상 반려 → 반려 사유·처리일 표시, 버튼 사라짐 (상세: T066 파일). 시나리오 1~8 통과(1280·375px), 콘솔 오류 0건, 샘플 원복 완료 ✅
- [x] T068 Phase 4 마무리 — `/check`, `code-reviewer`로 서버 측 전이 거부(버튼 숨김에만 의존하지 않음)·쓰기 경로 인증·토큰 경계 점검. lint·`tsc --noEmit`·테스트 657개 통과, 규칙 위반 0건, `code-reviewer` 반드시 수정 0건(권장 2건·참고 2건, 아래 진행 메모). 회귀 1~9 통과(Notion 샘플, 1280·375px), 콘솔은 의도된 409·422 네트워크 로그만. 샘플 4건 원복(Notion API 재조회로 이전 값과 일치 확인) ✅

**Playwright 회귀 시나리오 (Phase 4 완료 확인)** — **Notion 샘플 데이터에서만** 실행

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 목록 상태 "요청" → 첫 행 상세 | "승인"·"반려" 버튼만 표시 |
| 2 | "승인" → 확인창 확인 | 처리 중 버튼 비활성화, 성공 토스트, 상태 "승인", 처리일 = KST 오늘, `POST .../status` 200 |
| 3 | 같은 건 "지급완료" → 확인 | 상태 "지급완료", 버튼 없음(읽기 전용 안내) |
| 4 | 다른 승인 건 "반려" → 사유 공백 제출 | 제출 차단·오류 문구 |
| 5 | 사유 입력 후 반려 | 반려 사유·처리일 표시, 버튼 없음 |
| 6 | 목록으로 이동 | 처리한 건의 상태가 즉시 갱신(새로고침 버튼 없이) |
| 7 | 요청 건 상세 열어 둔 채 Notion에서 같은 건 수정 → 웹에서 "승인" | "다른 곳에서 수정" 토스트 후 최신 상태 표시, `POST` 409 |
| 8 | 요청 상태 샘플 건 상세에서 `browser_evaluate`로 `fetch("/api/payments/<id>/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "pay", lastEditedTime }) })` 실행 (화면 버튼 우회) | 응답 422, 새로고침 후 상태 "요청" 그대로 (서버 측 전이 거부) |
| 9 | 375px에서 반려 다이얼로그 | Drawer 형태로 표시, 콘솔 오류 0건 |

### Phase 5: 대시보드 집계 ✅

**목표**: 대시보드에서 지급 현황을 한눈에 보고 카드로 조건 목록에 이동한다
**완료 기준**: `/dashboard`에 이번 주·이번 달 금액, 상태별 건수 4종, 연체 카드(0건이면 정상 색상) 표시, 상태·연체 카드 클릭 시 PRD "대시보드 카드 → 목록 조건"과 같은 URL로 이동, 상태 변경 후 대시보드 재방문 시 최신 값, 새로고침 버튼 동작, `npm test`·`/check` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T069 | 요약 API `GET /api/payments/summary`·클라이언트 쿼리 옵션 | 구현 | F005, F006, F007, F009 | `src/app/api/payments/summary/route.ts`, `src/lib/api/payments.ts` | T018, T049, T051 | S | 200 응답이 `PaymentsSummary` 형태, 목록과 같은 캐시 함수 사용, 미인증 401 |
| T070 | T069 Route Handler 테스트 | 테스트 | F005, F006, F007, F009 | `src/app/api/payments/summary/route.test.ts`, `src/lib/api/payments.test.ts` | T069 | S | 두 파일 `npx vitest run` 통과 |
| T071 | 카드 → 목록 링크 빌더 | 구현 | F006, F007 | `src/lib/payments/links.ts` | T008, T029 | S | `buildPaymentsHref({ overdue: true })` = `/dashboard/payments?overdue=true` |
| T072 | T071 단위 테스트 | 테스트 | F006, F007 | `src/lib/payments/links.test.ts` | T071 | S | `npx vitest run src/lib/payments/links.test.ts` 통과 |
| T073 | 요약 카드·대시보드 페이지 교체 | 구현(UI) | F005, F006, F007, F009, F011 | `src/components/payments/payment-summary-cards.tsx`, `src/app/dashboard/page.tsx` | T054, T069, T071 | M | 하드코딩 카드·최근 주문 제거, 카드 7종 표시, 연체 1건 이상이면 경고 색상 |
| T074 | T073 화면 검증 | E2E | F005, F006, F007, F009 | - (Playwright MCP) | T073 | S | T073 파일 시나리오 1~9 통과, 375px·1280px |
| T075 | Phase 5 마무리 | 마무리 | - | - | T069~T074 | S | `/check` 통과, 회귀 시나리오 통과 |

- [x] T069 요약 API — `getSession()` 401 → `listPaymentRecords()`(= `getCachedPaymentRecords`, 목록과 같은 캐시) → `summarizePayments(records, toKstDateString(new Date()))`, `paymentsSummaryQueryOptions`(키 `["payments","summary"]`). 정적 `summary`가 `[id]`보다 우선 실측 확인 ✅
  - See: `docs/tasks/T069-payments-summary-api.md`
- [x] T070 T069 테스트 — 케이스: 401 / 200 형태 / 캐시 함수 사용 / KST 날짜 경계 / Notion 오류 503·502 / 쿼리 키가 `["payments"]` 접두 (상세: T069 파일). route 12개·client 2개 추가 ✅
- [x] T071 링크 빌더 — `use-payments-params.ts`의 키·직렬화와 일치. `buildPaymentsHref`·`DASHBOARD_CARD_LINKS` ✅
  - See: `docs/tasks/T071-dashboard-card-links.md`
- [x] T072 T071 단위 테스트 — 케이스: 4개 상태 / 연체(상태 전체) / 인수 없음 / 조회 스키마 왕복 파싱 (상세: T071 파일). 24개, nuqs 파서 파싱까지 확인 ✅
- [x] T073 요약 카드·대시보드 교체 — 금액 카드 2개(표시 전용, 중복 집계 안내), 상태 카드 4개·연체 카드 `Link`, 스켈레톤·재시도·새로고침. 연체 카드 2칸·`ring-warning`, 새로고침 버튼 공용 컴포넌트로 분리 ✅
  - See: `docs/tasks/T073-dashboard-summary-cards.md`
- [x] T074 Playwright MCP 검증 — 카드 값 = 목록 total, 카드 클릭 URL, 새로고침, 반응형 (상세: T073 파일). 시나리오 1~9 통과(1280·768·375px), 샘플 금액 원복 ✅
- [x] T075 Phase 5 마무리 — `/check` (`src/app/dashboard/page.tsx`는 Phase 6 최종 리뷰에서 함께 점검). lint·`tsc --noEmit`·테스트 695개 통과, 규칙 위반 0건. 회귀 1~7 통과(Notion 샘플, 1280·375px, 콘솔 오류·경고 0건), 다크 모드 연체 카드 대비 실측("연체" 글자 다크 8.49·라이트 5.59, warning 링 다크 11.49·라이트 6.05). 시나리오 5·6에서 바꾼 샘플 1건("촬영 장비 렌탈": 상태·처리일·금액) 원복 ✅

**Playwright 회귀 시나리오 (Phase 5 완료 확인)** — Notion 샘플 데이터 기준

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 로그인 직후 `/dashboard` | 카드 7종 표시, `/api/payments/summary` 200, 스켈레톤 → 값 |
| 2 | "요청 건수" 카드 클릭 | `/dashboard/payments?status=requested`, 목록 total = 카드 값 |
| 3 | 뒤로 → "연체" 카드 클릭 | `/dashboard/payments?overdue=true`, 상태 필터 "전체", total = 연체 건수 |
| 4 | 금액 카드 클릭 | 이동 없음 |
| 5 | 요청 건 1개 승인 후 `/dashboard` 재방문 | 요청 −1, 승인 +1 즉시 반영 |
| 6 | Notion에서 금액 수정 → 대시보드 새로고침 버튼 | 합계 즉시 갱신 |
| 7 | 375px·1280px | 1열 → 4열 배치, 콘솔 오류·하이드레이션 경고 0건 |

### Phase 6: 정리·통합 ✅

**목표**: 주문 예제와 개발용 목업을 걷어내고 서비스 문구로 바꾼 뒤, 기존 기능 회귀 없이 배포 가능한 상태로 만든다
**완료 기준**: `Grep "orders|Order|mock/payments"`가 `src/`에서 0건(의도적 예외는 진행 메모에 기록), 홈에 서비스명·소개 표시, 인증·설정 회귀 통과, `npm run build`(토큰 없이)·`npm test`·`npm run lint` 통과, `npm audit --omit=dev` 0건, Vercel 배포 주소에서 스모크 통과, `/check`·`code-reviewer` 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T076 | 주문 예제·개발용 목업 제거 | 구현(제거) | F011 | 주문 파일 11개, `src/lib/mock/payments.ts`(+테스트), `src/config/examples.ts`, `src/lib/auth/session.test.ts` | T037, T051, T073 | S | `Grep "orders\|mock/payments" src/` 0건, `npm run build` 통과 |
| T077 | 기존 테스트 정리·전체 통과 | 테스트 | F011 | `src/config/examples.test.ts`, `src/lib/auth/session.test.ts` | T076 | S | `npm test` 전체 통과 |
| T078 | T076 화면 검증 | E2E | F011 | - (Playwright MCP) | T077 | S | `/dashboard/orders` 404, 예제 `usedIn` 링크 → `/dashboard/payments` (T076 파일 시나리오 1~5) |
| T079 | 홈·사이트 문구 교체 | 구현(UI 수정) | F013 | `src/config/site.ts`, `src/app/(marketing)/page.tsx` | T037 | S | 홈 Hero에 서비스명, 로그인 상태에서 대시보드 바로가기 |
| T080 | T079 화면 검증 | E2E | F013 | - (Playwright MCP) | T079 | S | T079 파일 시나리오 1~7 통과 |
| T081 | 기존 인증·설정·사이트 설정 단위 테스트 점검 | 테스트 | F010, F011, F012, F013 | `src/lib/auth/session.test.ts`, `src/lib/validations/auth.test.ts`, `src/lib/validations/settings.test.ts`, `src/config/site.test.ts`(신규) | T076, T079 | S | 네 파일 `npx vitest run` 통과, `next` 경로·오픈 리다이렉트·`siteConfig` 서비스명·메뉴 검증 포함 |
| T082 | 인증·레이아웃·설정 회귀 E2E | E2E | F010, F011, F012 | - (Playwright MCP) | T081 | S | 로그인·회원가입·로그아웃·리다이렉트·표시 이름 시나리오 통과 (T076 파일 T082 표) |
| T083 | README·CLAUDE.md 문서 갱신 | 구현(문서) | F009 | `README.md`, `CLAUDE.md` | T076 | S | README 라우트 표에 지급 요청 페이지 2개·API 5종, `orders` 언급 0건 |
| T091 | 전 화면 UI 점검·다듬기 | 구현(UI 수정) | F011, F013 | `src/components/payments/*`, `src/app/dashboard/**`, `src/app/(marketing)/page.tsx`, `src/app/(auth)/**` 등 (점검 결과에 따라) | T078, T080 | M | 점검표 전 항목 "수정/유지(사유)" 정리, 다크 모드 배지·연체 대비 기준 충족, 빈 상태·오류 문구 말투 통일 |
| T092 | T091 화면 검증 | E2E | F011, F013 | - (Playwright MCP) | T091 | S | T091 파일 시나리오 1~5 통과 (라이트·다크, 375·768·1280px) |
| T093 | 스타터킷 예제·섹션 정리 | 구현 | F013 | `src/app/(marketing)/**`, `src/examples/`, `src/components/examples/`, `src/lib/examples/`, `src/config/examples.ts`, `src/config/site.ts`, `src/components/layout/command-menu.tsx`, `README.md`, `CLAUDE.md` 등 | T083, T092 | M | `/examples` 404, 예제 코드·메뉴·검색 그룹 0건, 홈 기능·FAQ가 서비스 내용, 빌드·테스트 통과 |
| T094 | T093 화면 검증 | E2E | F013 | - (Playwright MCP) | T093 | S | T093 파일 시나리오 1~6 통과 |
| T084 | 최종 배포 점검 | 구현(준비) | F009 | - (Vercel 설정은 T087·T089에서 완료) | T083, T090, T092, T094 | S | 토큰 없이 `npm run build` 통과, Vercel 변수 4개 재확인, `npm audit --omit=dev` 0건, Production 배포 성공 |
| T085 | 배포 환경 스모크 | E2E | F009, F010 | - (Playwright MCP) | T084 | S | 배포 주소에서 T084 파일 시나리오 1~7 통과 |
| T086 | 최종 마무리 | 마무리 | - | - | T076~T085, T091~T094 | S | `/check`·`code-reviewer`(인증·토큰·캐시 만료 경로) 통과, 최종 회귀 시나리오 통과 |

- [x] T076 주문 예제·개발용 목업 제거 — 주문 파일 11개 삭제, `src/lib/mock/payments.ts`(+테스트) 삭제, `examples.ts` `usedIn` 3곳·`session.test.ts` 경로 교체. 의도적 예외 1건(`breadcrumbs.test.ts` 주문 메뉴 부재 검사), nextjs 예제 사용처 라벨을 "대시보드 레이아웃 (서버에서 세션 확인)"으로 정정 ✅
  - See: `docs/tasks/T076-remove-orders-and-mock.md`
- [x] T077 기존 테스트 정리 — 케이스: 예제 레지스트리 무결성 / 세션 리다이렉트 경로 / 삭제된 모듈 참조 없음 (상세: T076 파일). 661개 통과(주문·목업 테스트 34개 삭제) ✅
- [x] T078 Playwright MCP 검증 — `/dashboard/orders`·`/api/orders` 404, 커맨드 팔레트에 "주문" 없음, 예제 상세의 사용처 링크 (상세: T076 파일). 시나리오 1~5 통과 ✅
- [x] T079 홈·사이트 문구 — `siteConfig.name`·`description`, Hero 문구. Stats·기능·예제·FAQ는 변경하지 않음. 서비스명 "지급 요청·승인 트래커", Hero 주 버튼 로그인 상태별 전환(`HeroAuthAction`), Hero `break-keep`, `site.test.ts` 4개 ✅
  - See: `docs/tasks/T079-home-copy.md`
- [x] T080 Playwright MCP 검증 — 비로그인 "로그인" 버튼 → `/login`, 로그인 상태 대시보드 바로가기, 모바일 메뉴 (상세: T079 파일). 시나리오 1~7 통과(1280·375px), 콘솔 오류 0건 ✅
- [x] T081 기존 인증·설정·사이트 설정 단위 테스트 점검 (기존 기능 활용) — 만료·위조 쿠키, `next` 오픈 리다이렉트 방지, 표시 이름 검증, `siteConfig` 서비스명·`dashboardNav`에 주문 없음 (상세: T076 파일, `site.test.ts`는 T079 파일). 복귀 경로 3개·표시 이름 4개 추가, 회원가입 즉시 로그인(`setSessionCookies` 공용화, 가입·로그인 Route Handler 테스트 7개), 테스트 679개 ✅
- [x] T082 Playwright MCP 회귀 (기존 기능 활용) — 로그인·회원가입·로그아웃, 보호 리다이렉트·복귀, 로그인 상태 `/login` → `/dashboard`, 표시 이름 (상세: T076 파일). 시나리오 1~8 통과(가입 → 바로 대시보드), 콘솔 오류 0건 ✅
- [x] T083 README·CLAUDE.md 갱신 — 과제 확인용 안내(배포 주소·데모 로그인·확인 시나리오·Notion 공개 링크) 포함, 라우트·폴더 구조·"실제 백엔드로 교체하기" 표·환경변수·테스트 설명, `CLAUDE.md`의 주문 예시 참조 교체. README 맨 위 "바로 확인하기"·"Notion 연동" 신설, `orders|주문` 0건, 경로·앵커·링크 확인 ✅
  - See: `docs/tasks/T083-update-docs.md`
- [x] T091 전 화면 UI 점검·다듬기 — 화면 확정(T078·T080) 후 라이트·다크 × 375/768/1280px로 색·간격·빈 상태·오류 문구·포커스·태블릿 레이아웃 점검표 작성 → 사용자 선택 항목만 수정. 미룬 항목(반려 배지 대비, 한글 웹폰트, `ui-reviewer`) 처리 여부 착수 시 확인. 점검표 15항목 중 9개 수정(768px 넘침, 표 컨테이너 쿼리, 반려 배지 대비 5.53, 전역 keep-all, 로그인 데모 안내, 모바일 2열 카드 등), 6개 유지(사유 기록) ✅
  - See: `docs/tasks/T091-ui-polish.md`
- [x] T092 Playwright MCP 검증 — 라이트·다크 스크린샷, 가로 넘침, 다크 대비, 키보드만으로 처리 흐름, 빈 상태·오류·로딩 (상세: T091 파일). 시나리오 1~5 통과, 확인창 포커스 가둠·Esc 확인 ✅
- [x] T093 스타터킷 예제·섹션 정리 — `/examples`·예제 코드·예제 전용 UI 컴포넌트·`shiki`·`es-toolkit` 삭제, 검색창 "예제" 그룹 삭제, 상단 메뉴 홈·기능·FAQ, 홈 숫자 섹션 삭제·기능 카드 4장·FAQ 4개를 서비스 내용으로, README·CLAUDE.md·`/example:add`·`/api:resource` 정리
  - See: `docs/tasks/T093-starter-cleanup.md`
- [x] T094 Playwright MCP 검증 — `/examples` 404, 메뉴·검색창, 홈 섹션·앵커, 375/768/1280 (상세: T093 파일). 시나리오 1~6 통과, 콘솔 오류 0건 ✅
- [x] T084 최종 배포 점검 — 토큰 없는 빌드, `npm audit --omit=dev`, `.env.local` 미커밋, Vercel 변수·Node 버전 재확인(설정은 T087·T089), 마무리 푸시 후 Production 배포 1~7단계 통과, 8단계(샘플 날짜)는 당일 제출로 불필요 ✅
  - See: `docs/tasks/T084-deploy-preparation.md`
- [x] T085 Playwright MCP 배포 스모크 — 배포 주소 기준 (상세: T084 파일). 시나리오 1~4·6·7 통과, 5는 운영 데이터 보호로 건너뜀(사용자 결정) ✅
- [x] T086 최종 마무리 — `/check`, `code-reviewer`로 전체 변경 점검. lint·`tsc --noEmit`·테스트 672개 통과, 규칙 위반 0건, `code-reviewer` 반드시 수정 0건(권장 1·2 반영: 에이전트 설명의 삭제된 예제 시스템 참조 정리, 권장 3은 일반 템플릿 문구라 유지). 회귀 1~11 통과(Notion 샘플, 375·1280px, 콘솔 오류는 시나리오 10의 의도된 404뿐, 하이드레이션 경고 0건). 시나리오 6에서 지급완료 처리한 샘플 1건("웹사이트 유지보수 용역비": 상태·처리일) Notion API로 원복, 로컬·운영 집계 원래 값 확인 ✅

**Playwright 회귀 시나리오 (Phase 6 / MVP 완료 확인)** — 사용자 여정 전체, Notion 샘플 데이터에서만

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/` 비로그인 | 서비스명·소개 문구, "로그인" 버튼 |
| 2 | 미인증 `/dashboard/payments?overdue=true` | `/login?next=...` 이동 |
| 3 | 데모 로그인 | 원래 URL 복귀, 연체 건만 표시 |
| 4 | 로그인 상태로 `/login` | `/dashboard` 이동 |
| 5 | 대시보드 카드 7종 → "승인 건수" 클릭 | 승인 목록, total 일치 |
| 6 | 행 클릭 → 상세 → "지급완료" 처리 | 토스트, 읽기 전용 전환, 처리일 KST 오늘 |
| 7 | 대시보드 재방문 | 승인 −1, 지급완료 +1 |
| 8 | 설정에서 표시 이름 변경 | 사이드바 즉시 반영 |
| 9 | 사이드바 로그아웃 | 로그아웃 후 `/dashboard` 재접근 시 로그인 페이지로 이동 |
| 10 | `/dashboard/orders` | 404 |
| 11 | 375px·1280px 전 화면 | 레이아웃 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |

## ✅ 기능 ID ↔ 작업 매핑

| 기능 ID | 기능명 | 구현 작업 | 테스트 작업 (Vitest) | E2E 작업 (Playwright) | Phase |
|--------|--------|----------|--------------------|----------------------|-------|
| F001 | 지급 요청 목록 조회 | T008, T016, T023, T025, T029, T031, T033, T043, T047, T051 | T009, T017, T024, T026, T030, T044, T048, T052 | T032, T034, T053 | 1, 2, 3 |
| F002 | 지급 요청 상세 보기 | T008, T014, T023, T027, T029, T035, T043, T047, T051 | T015, T024, T028, T030, T044, T048, T052 | T036, T053 | 1, 2, 3 |
| F003 | 상태 변경 | T010, T021, T058, T060, T062, T064, T066 | T011, T022, T059, T061, T063 | T065, T067 | 1, 2, 4 |
| F004 | 반려 사유·처리일 기록 | T010, T012, T058, T060, T064, T066 | T011, T013, T059, T061 | T065, T067 | 1, 4 |
| F005 | 지급 예정 금액 요약 | T008, T012, T018, T069, T073 | T013, T019, T070 | T074 | 1, 5 |
| F006 | 상태별 건수 | T008, T018, T069, T071, T073 | T019, T070, T072 | T074 | 1, 5 |
| F007 | 연체 강조 | T008, T012, T014, T016, T018, T025, T031, T033, T035, T043, T069, T071, T073 | T013, T015, T017, T019, T026, T044, T070, T072 | T032, T034, T036, T074 | 1, 2, 3, 5 |
| F008 | 민감정보 마스킹 | T008, T014, T027, T035, T043 | T015, T028, T044 | T036, T053 | 1, 2, 3 |
| F009 | Notion 데이터 연동·캐시 | T001, T002, T003, T004, T006, T021, T041, T043, T045, T047, T049, T051, T054, T058, T060, T062, T069, T073, T083, T084, T089 | T005, T022, T042, T044, T046, T048, T050, T052, T055, T061, T070 | T053, T056, T074, T085, T090 | 0, 2, 3, 4, 5, 6 |
| F010 | 기본 인증 | 기존 기능 활용 + T087(배포 설정) | T081 | T082, T085, T088 | 3, 6 |
| F011 | 대시보드 레이아웃·접근 보호 | 기존 기능 활용 + T031, T035, T037, T073, T076, T087, T091 | T038, T077, T081 | T039, T078, T082, T088, T092 | 2, 3, 5, 6 |
| F012 | 표시 이름 설정 | 기존 기능 활용 (신규 구현 없음) | T081 | T082 | 6 |
| F013 | 서비스 소개 홈 | 기존 기능 활용 + T079 (문구 수정), T091, T093 | T081 (`src/config/site.test.ts`) | T080, T092, T094 | 6 |

### 페이지 ↔ 작업

| 페이지 | 구분 | 작업 ID |
|-------|------|--------|
| 홈 페이지 | 수정 (문구) | T079, T080 |
| 로그인 페이지 | 기존 기능 활용 | T081, T082 |
| 회원가입 페이지 | 기존 기능 활용 | T081, T082 |
| 대시보드 페이지 | 수정 (집계 교체) | T073, T074 |
| 지급 요청 목록 페이지 | 신규 (주문 목록 대체) | T031, T033, T037, T054 |
| 지급 요청 상세 페이지 | 신규 | T035, T037, T064, T066 |
| 설정 페이지 | 기존 기능 활용 | T081, T082 |

### Notion 속성 ↔ 작업

| 속성 | 타입 | 도메인 필드 (예시) | 읽기/쓰기 | 목록 응답 | 작업 |
|------|------|-------------------|----------|----------|------|
| 제목 | title | `title` | 읽기 (검색 대상) | 포함 | T006, T008, T016, T043 |
| 요청자 | rich_text | `requester` | 읽기 (검색 대상) | 포함 (표 컬럼 아님) | T006, T008, T016, T043 |
| 수령처 | rich_text | `payee` | 읽기 (검색 대상) | 포함 | T006, T008, T016, T043 |
| 계좌 | rich_text | `account` + `accountMaskWarning` | 읽기 (마스킹 판별) | **제외** | T006, T008, T014, T043 |
| 금액 | number | `amount` | 읽기 (합계) | 포함 | T006, T008, T018, T043 |
| 지급 예정일 | date | `dueDate` (`YYYY-MM-DD`/null) | 읽기 (정렬·주/월·연체) | 포함 | T006, T008, T012~T018, T043 |
| 상태 | status | `status` (코드 또는 `unknown`) | 읽기·**쓰기** | 포함 | T006, T008, T010, T043, T058 |
| 분류 | select | `category` | 읽기 | 포함 | T006, T008, T043 |
| 증빙 | url | `evidence` (판정 결과) | 읽기 | 제외 | T006, T014, T043 |
| 반려 사유 | rich_text | `rejectReason` | 읽기·**쓰기** | 제외 | T006, T043, T058 |
| 처리일 | date | `processedDate` | 읽기·**쓰기** | 제외 | T006, T043, T058 |
| 메모 | rich_text | `memo` | 읽기 | 제외 | T006, T043 |
| (페이지 메타) `last_edited_time` | - | `lastEditedTime` | 읽기 (충돌 검사) | 제외 | T043, T058 |

## ⚠️ 리스크와 대응

| 리스크 | 영향 | 대응 | 관련 작업 |
|-------|------|------|----------|
| Next 16.5.1 캐시 API가 학습 지식과 다름 (태그 캐시 방식, `revalidateTag` 시그니처, Route Handler에서 즉시 만료 가능 여부, `cacheComponents` 설정이 기존 정적 페이지·`proxy.ts`에 주는 영향) `[확인 필요]` | 캐시 설계 전체, 상태 변경 후 목록 반영 | T002에서 로컬 문서로 먼저 확정하고 진행 메모에 기록. 정책과 어긋나면 `prd-generator`로 PRD 수정 후 진행 | T002, T049, T054, T060 |
| 로컬 `node_modules` 미설치로 Next 문서 확인 불가 | T002 착수 불가 | T001에서 `npm install` 먼저 실행 | T001, T002 |
| Notion 요청 속도 제한(평균 초당 약 3회로 알려짐 `[확인 필요]`) + 100건 단위 전체 조회 | 10,000건이면 요청 100회로 캐시 만료 직후 수십 초 지연 또는 429 | 목록·집계가 같은 캐시 항목 공유(60초에 최대 1회), 순차 요청·백오프(T003 결과에 따라), 429 → 503 "잠시 후 다시 시도". 샘플 규모(수십 건)에서는 영향 작음 | T003, T045, T047, T049 |
| 캐시 항목 크기 상한 `[확인 필요]` | 건수가 많으면 캐시 저장 실패로 매 요청 전체 조회 | T002에서 상한 확인, 캐시에는 필요한 필드만 담은 `PaymentRecord` 배열 저장 | T002, T049 |
| `last_edited_time` 정밀도가 **분 단위** (2026-12-13 T006 실측 확인) | 같은 분 안의 두 수정은 409로 걸러지지 않음 | T003에서 확인. 분 단위면 PRD가 수용한 "남은 경합 위험"에 포함됨을 진행 메모·README에 명시(추가 기능은 만들지 않음) | T003, T058, T083 |
| 즉시 만료 후에도 다른 인스턴스 캐시 반영 지연 (Vercel 다중 인스턴스) ✅ 해소(T089 실측: 두 세션 동시 20건, 만료 1초 뒤 모두 새 캐시) | 처리 직후 목록에 이전 상태가 잠시 보일 수 있음 | Vercel 문서상 Data Cache는 리전별 공유이고 태그 만료가 모든 리전에 300ms 안에 전파됨(2026-12-16 Context7 확인). 상세는 캐시하지 않음, 클라이언트는 `setQueryData` + 무효화로 즉시 갱신, 수동 새로고침 버튼 제공. **T089·T090에서 Phase 4 전에 실측** | T049, T054, T062, T089, T090 |
| `engines.node` `">=22"`가 Vercel에서 최신 26.x로 배포됨 (로컬 24.15) | 로컬에서 안 보이던 런타임 차이(fetch 동작 등)가 배포에서만 발생 | T087에서 `"24.x"`로 고정, 빌드 로그로 확인 | T087, T084 |
| Vercel Data Cache가 배포를 넘어 유지됨, Hobby·Pro는 팀 내 프로젝트가 캐시 공유 | `PaymentRecord` 형태를 바꾼 배포 직후 최대 60초 이전 형태 캐시 응답, 태그 이름 충돌 가능 | 배포 직후 새로고침 버튼으로 만료, 형태 변경 시 캐시 키에 버전 포함 검토, T089에서 태그 고유성 확인 | T049, T089 |
| Vercel 함수가 UTC로 실행 (`TZ`는 예약 변수라 설정 불가) | KST 날짜 판정 오류가 배포에서만 드러남 | 날짜 유틸이 프로세스 시간대 비의존(T012·T013), T088에서 배포 주소 연체 건 수를 로컬과 비교 | T012, T013, T088 |
| 상태 옵션 이름 불일치 (Notion에서 옵션명 변경·오타) | 모든 건이 "알 수 없음"으로 표시되고 처리 불가 | `/notion:setup`으로 옵션 점검, 변환 시 서버 경고 로그, 쓰기도 같은 상수 사용 | T006, T043 |
| 속성 이름·타입이 Notion에서 변경됨 | 변환 실패·빈 값 표시 | 속성 이름을 `payment-schema.ts` 한 곳에 상수로, 타입 가드 실패 시 빈 값 + 경고 로그, 오류 시 `notion-debugger` | T043, T044 |
| Notion 파일 URL 만료 (files 속성은 약 1시간) | 증빙 링크 깨짐 | PRD에서 증빙을 url 타입으로 확정. 샘플 입력 시 files 속성을 쓰지 않음 | T006, T014 |
| `NOTION_TOKEN` 클라이언트 번들 유출 | 공개 저장소·배포에서 토큰 노출 | `env.server.ts`·`lib/notion/*`·`lib/payments/{data,cache,update-status}.ts`에 `server-only`, `NEXT_PUBLIC_` 금지, `src/lib/env.ts`에 추가 금지, Phase 3·4·6 `code-reviewer` | T004, T041, T057, T068, T086 |
| 같은 `src/lib/payments/` 폴더에 공용 순수 모듈과 서버 전용 모듈이 섞임 | 클라이언트 컴포넌트가 서버 전용 모듈을 잘못 import | 서버 전용 3개 파일에 `server-only`(클라이언트 import 시 빌드 오류), 모듈 구분을 "로드맵 가정"에 명시, 마무리 리뷰에서 Grep 점검 | T023, T049, T058, T057 |
| 데모 로그인으로 누구나 상태 변경 가능 (PRD에서 수용) | 샘플 데이터 오염 (T089부터 배포 주소가 Notion 샘플 DB에 쓰기 가능) | 샘플 데이터만 사용(PRD 가정), 상태 변경 E2E는 샘플에서만, 배포 주소는 공개(코치 공유, 2026-12-16 사용자 결정) — 샘플이 오염되면 Notion에서 직접 복구, 보안 강화는 백로그 | T006, T065, T084, T089 |
| 모듈 로드 시 환경변수 검증 → 토큰 없는 환경에서 빌드 실패 | CI·로컬 빌드 실패 | 지연 평가 `getServerEnv()`로 요청 시점에만 검증 | T004, T084 |
| Vitest 설정이 `TZ=Asia/Seoul` 고정이라 UTC 운영 환경 버그를 못 잡음 | 주/월 경계·연체 판정 오류가 배포 후 드러남 | 날짜 유틸을 프로세스 시간대 비의존으로 구현, UTC instant 입력 테스트 + `TZ=UTC` 별도 실행 확인 `[확인 필요: config의 env.TZ가 외부 TZ를 덮어쓰는지]` | T012, T013 |
| 마스킹 형식 정규식이 PRD에 예시만 있음 | 정상 값이 가려지거나 원문 노출 | T014 착수 시 사용자와 확정, 판별 실패 시 "가림"이 기본(안전 쪽) | T014, T015 |
| `server-only`가 Vitest에서 import 오류를 냄 (T004에서 확인: Vitest는 `react-server` 조건이 없어 `index.js`가 throw) | 서버 모듈 테스트 불가 | 테스트에서 `vi.mock("server-only", () => ({}))` 또는 Vitest alias | T005, T042, T048, T050, T059 |
| Route Handler 테스트에서 `next/headers`(`getSession`) 사용 | 테스트 실행 오류 | `vi.mock("@/lib/auth/get-session")`으로 세션 모킹 | T026, T028, T052, T055, T061, T070 |
| 목업 → Notion 교체 시 필드 차이 | 목업에서 되던 화면이 실제 데이터에서 깨짐 | 목업이 `PaymentRecord` 타입을 그대로 사용, Notion 샘플을 목업과 같은 분포로 입력, T053에서 Phase 2 시나리오 재실행 | T006, T023, T053 |

## 📦 백로그 (MVP 이후)

- 보안 강화(허용 이메일·공유 비밀번호·쓰기 스위치·상세 조회 시 data source parent 검증 등) — 운영 전 필수. 선행: T086 완료, `src/app/api/auth/*`·`src/lib/payments/update-status.ts` 수정 지점
- 웹앱 내 지급 요청 등록·수정 폼 — Notion 입력으로 확정되어 제외. 착수 시 T043 변환의 역방향 매퍼 필요
- 승인일/지급일 별도 이력, 변경 이력 로그 — Notion 속성 추가와 T058 쓰기 확장 필요
- 알림(이메일·슬랙), 다중 사용자 권한(요청자/승인자 분리) — 실제 인증 도입 후
- 금액 합계 엑셀 내보내기, 분류별 통계 차트 — T018 집계 확장으로 가능
- 목록 내 일괄 승인 — 요청 속도 제한과 건별 충돌 검사(T058) 재설계 필요
- 지급완료·반려 건의 상태 되돌리기 — T010 전이 규칙 변경 필요
- 예제 페이지·FAQ 등 스타터킷 마케팅 메뉴 정리 — MVP 범위 밖, 현재 그대로 유지

## 📝 진행 메모

> 작업 중 확인한 사실과 결정을 여기에 기록한다. 완료 표시와 함께 보존한다.

### 미확인·미확정 (착수 시 기록)

- ✅ **T002 (Next 16.5.1 캐시 API)** [2026-12-12] 확인 완료. PRD 캐시 정책과 차이 **없음** (PRD 수정 불필요). 단 ④의 크기 상한은 T047·T049에서 결정 필요
  1. **60초 태그 캐시 = `unstable_cache` + `cacheComponents` 끄기(현재 상태 유지)**
     - `"use cache"`·`cacheTag`·`cacheLife`는 `cacheComponents: true`일 때만 사용 가능하고, 켜면 앱 전체가 "기본 동적 + PPR" 모델로 바뀜(Activity 내비게이션, Route Handler의 `dynamic`·`revalidate` export 불가, `partialPrefetching` 함께 설정) → 기존 정적 마케팅·`/examples`·`dashboard/loading.tsx`·`proxy.ts`까지 재검증 대상 (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/cacheComponents.md`, `node_modules/next/dist/docs/app/getting-started/route-handlers.md` "With Cache Components")
     - 결정적 이유: 기본 `use cache` 저장소는 메모리 LRU라 **서버리스(Vercel)에서는 요청 사이에 항목이 거의 유지되지 않음** → 60초 캐시 목적(Notion 호출 줄이기)을 못 이룸. `use cache: remote`는 플랫폼 비용 발생. 문서가 "배포를 넘어 유지돼야 하는 fetch 외 데이터는 `unstable_cache`"라고 명시 (`node_modules/next/dist/docs/app/api-reference/directives/use-cache.md` "Runtime caching", `node_modules/next/dist/docs/app/api-reference/directives/use-cache-remote.md`, `node_modules/next/dist/docs/app/api-reference/functions/unstable_cache.md` 상단 Note)
     - 사용법: `unstable_cache(fn, ["payments-records"], { tags: ["payments"], revalidate: 60 })`. 캐시 함수 안에서 `cookies()`·`headers()` 읽기 금지 → `getSession()`은 캐시 밖에서 (`node_modules/next/dist/docs/app/guides/caching-without-cache-components.md`)
     - 참고: `use cache`는 throw한 오류의 사용자 정의 속성(`code`·`status`)을 보존하지 않음 → Notion 오류 매핑(T045)과도 맞지 않음 (`use-cache.md`)
  2. **즉시 만료 = `revalidateTag("payments", { expire: 0 })`** — Route Handler에서 호출 가능. 두 번째 인수 필수(한 인수 형태는 deprecated), `{ expire: 0 }`이면 다음 요청이 오래된 값 없이 새로 조회. 권장값 `"max"`는 오래된 값을 먼저 보여주므로 PRD "즉시 만료"와 맞지 않음. `updateTag`는 **Server Action 전용이라 Route Handler에서 사용 불가**. Route Handler의 만료는 열린 페이지의 클라이언트 캐시를 갱신하지 않음 → 클라이언트는 TanStack Query 무효화로 처리(PRD와 동일) (`node_modules/next/dist/docs/app/api-reference/functions/revalidateTag.md`, `updateTag.md`)
  3. **Route Handler**: 기본적으로 캐시되지 않음(GET 포함), 우리 핸들러는 쿠키를 읽어 어차피 요청 시 실행. 동적 라우트의 `params`는 **Promise** → `const { id } = await params`, 타입은 전역 `RouteContext<"/api/payments/[id]">` 사용 가능(페이지는 기존 코드처럼 `PageProps<...>`). 메서드: PATCH를 택할 문서 근거 없음 → **POST 유지** (`node_modules/next/dist/docs/app/api-reference/file-conventions/route.md`, `node_modules/next/dist/docs/app/getting-started/route-handlers.md`)
  4. **캐시 항목 크기 상한 = 2MB/항목** (`JSON.stringify` 글자 수 기준). `unstable_cache`는 fetch 캐시 저장소에 저장되어 이 제한을 받음. 넘으면 **개발 모드는 오류, 운영은 경고 후 캐시 생략**(매 요청 전체 조회) — 문서에는 없고 설치 소스로 확인 (`node_modules/next/dist/server/lib/incremental-cache/index.js` "items over 2MB", `server/web/spec-extension/unstable-cache.js`)
     - 추정: 전체 필드 약 460자/건 → 약 4,500건, 목록·집계용 필드만(id·제목·요청자·수령처·금액·예정일·상태·분류·수정 시각) 약 260자/건 → 약 8,000건. **10,000건 상한은 한 항목에 들어가지 않음**
     - 대응(T047·T049 착수 시 사용자와 확정): 캐시에는 목록·집계용 필드만 저장(계좌·증빙·메모·반려 사유는 캐시하지 않는 상세에서만 조회) + 2MB 초과 시 캐시 없이 동작하도록 처리. PRD 전제 "수천 건 이하"에서는 문제없음
  5. **`server-only`**: 서버 전용 파일 맨 위에 `import "server-only"`. 클라이언트 컴포넌트에서 import하면 Next가 빌드 시 명확한 오류 메시지를 냄(npm 패키지 내용은 쓰지 않고 Next가 내부 처리), TypeScript 타입도 Next가 제공. Vitest(Node)에서는 `vi.mock("server-only", () => ({}))` 필요 여부를 T005에서 확인 (`node_modules/next/dist/docs/app/getting-started/server-and-client-components.md` "Preventing environment poisoning")
- ✅ **T003 (Notion API·SDK 5.35.0)** [2026-12-12] 확인 완료 (`notion-api-docs` 조사 + 핵심 사실은 설치 SDK에서 직접 재확인). 근거 경로 SDK = `node_modules/@notionhq/client/build/src/`
  1. **버전**: `new Client({ auth, notionVersion: "2026-03-11" })` 지원(SDK v5.12.0부터). **SDK 기본값은 `2025-09-03`이라 생략하면 안 됨** (SDK `Client.d.ts` `defaultNotionVersion`, https://developers.notion.com/reference/versioning). 더 새 버전 `2026-12-01`이 있으나 query가 기본으로 title만 반환하는 등 바뀜 → PRD대로 2026-03-11 고정
  2. **`dataSources.query({ data_source_id, start_cursor, page_size })`**: `page_size` 최대 100, 응답 `results`·`has_more`·`next_cursor`·`request_status`. 정렬 없으면 **순서 보장 없음**(앱에서 정렬, PRD와 일치). **쿼리 1회 결과가 최대 10,000건**이고 넘으면 `has_more: false` + `request_status.type: "incomplete"`(`query_result_limit_reached`)로 조용히 잘림 → 이 값을 확인하는 것이 곧 PRD "상한 10,000건" 감지. SDK 헬퍼 `collectPaginatedAPI`는 이 값을 보지 않음 (SDK `api-endpoints/data-sources.d.ts`, `helpers.js`, https://developers.notion.com/reference/query-a-data-source)
  3. **`pages.retrieve`**: `PageObjectResponse | PartialPageObjectResponse` → `isFullPage()`로 구분. 부모는 `parent: { type: "data_source_id", data_source_id, database_id }`. 같은 통합이 접근 가능한 다른 DB 페이지도 반환될 가능성이 있음(문서 명시 없음) → `parent.data_source_id` 비교는 PRD상 보안 강화(비범위)라 하지 않음 (SDK `api-endpoints/common.d.ts`, `helpers.js`)
  4. **`pages.update` 속성 형식**: 상태 `{ status: { name: "승인" } }`(옵션이 Notion에 이미 있어야 함, 새로 만들지 않음), 날짜 `{ date: { start: "YYYY-MM-DD" } }`·비우기 `{ date: null }`, rich_text는 배열 전체 교체·비우기 `[]`, 텍스트 항목당 2000자 제한(SDK는 검사 안 함) → 반려 사유 최대 2000자는 항목 1개로 충족 (https://developers.notion.com/reference/property-value-object, https://developers.notion.com/reference/request-limits)
  5. **속도 제한·재시도**: 평균 약 3 req/s(180/분), data source query도 약 3 req/s. SDK가 **자동 재시도**: 기본 `maxRetries: 2`, 지연 1초~최대 60초, `Retry-After` 우선, 429·529는 모든 메서드, 500·503은 GET·DELETE만(**`pages.update`는 재시도 안 함** → 중복 쓰기 위험 없음). 옵션 `retry: { maxRetries, ... }` 또는 `false`. 선제 쓰로틀링은 없음 → 순차 요청이면 충분 (SDK `constants.js`, `Client.js`)
  6. **`last_edited_time` 정밀도: 분 단위 (2026-12-13 T006 실측)** — 문서는 "ISO 8601"뿐이고 분 단위 반올림 여부 문구 없음 (https://developers.notion.com/reference/page). 실측: 임시 페이지를 API로 만들고 약 7초 간격으로 3번 수정 → 수정 응답·재조회 모두 `2026-12-13T13:56:00.000Z`로 초·밀리초가 항상 0, 같은 분 안의 수정은 값이 바뀌지 않음(임시 페이지는 휴지통으로 이동). 결론: F003 충돌 검사는 **같은 분 안에 일어난 다른 수정은 잡지 못함** → PRD가 수용한 "남은 경합 위험"에 포함, 추가 기능은 만들지 않고 T083에서 README에 명시
  7. **오류 판별**: export 유틸 `isNotionClientError`, `isHTTPResponseError`, `APIResponseError.isAPIResponseError`, 상수 `APIErrorCode`·`ClientErrorCode`, `RequestTimeoutError`. 공식 매핑 401 unauthorized / 403 restricted_resource / 404 object_not_found / 409 conflict_error / 429 rate_limited / 400 validation_error 등 / 5xx. **SDK `APIErrorCode`에 `bad_gateway`·`database_connection_unavailable`·`missing_version`·`invalid_grant`이 없어 `UnknownHTTPResponseError`로 옴** → T045는 코드와 함께 `error.status`로도 분기. Notion의 `conflict_error`(내부 트랜잭션 충돌)는 PRD의 "다른 곳에서 수정됨 409"와 다른 것 (SDK `errors.d.ts`, https://developers.notion.com/reference/errors)
  8. **(T006용) data source ID**: DB ID와 바꿔 쓸 수 없음. `databases.retrieve({ database_id })` 응답의 `data_sources[].id`, 또는 Notion 화면 DB 설정 "Manage data sources" → "Copy data source ID"(문구는 실제 화면 확인 필요), 페이지의 `parent.data_source_id`로도 확인 가능 (https://developers.notion.com/guides/get-started/upgrade-guide-2025-09-03)
  - 비용 참고: 10,000건 전체 조회는 요청 100회 → 3 req/s 기준 최소 약 33초. 60초 캐시가 빗나가면 이 지연이 생김. PRD 전제 "수천 건 이하"에서는 수 초 수준
  - PRD·로드맵 정책과 충돌하는 점 없음. `@notionhq/client` 표기를 `^5.31` → `^5.35`로 갱신
- **T014 (마스킹 형식)**: 확정(2026-12-14) — `<은행명> ***-<숫자 4자리>` (예: `국민 ***-1234`), 판별 실패 시 가림이 기본
- ✅ **T047 (10,000건 상한 초과 정책)**: 확정(2026-12-17, 사용자) — 기본안대로 상한까지 반환 + 서버 경고 로그(`request_status.type === "incomplete"` 또는 직접 반복 상한 도달 시). 캐시 항목 2MB 상한 대응은 T049에서 확정
- ✅ **T060 (상태 변경 메서드)**: `POST /api/payments/[id]/status` 유지 — T002에서 PATCH를 택할 문서 근거 없음
- **T012 (`@date-fns/tz` 도입)**: 미정 — `Intl`만으로 충분하면 도입하지 않음
- ✅ **T001 (`npm audit --omit=dev` 3건)** [2026-12-12]: 모두 해결, `npm audit` 0건. `npm audit fix --force`는 쓰지 않음
  - ✅ `next` 16.0.0~16.4.4 (심각): 이미지 최적화 SVG RCE, `use cache` 관련 RCE·캐시 유출 등 9건 → 사용자 승인으로 `next`·`eslint-config-next`를 `16.5.1`로 고정 업그레이드 (아래 결정 사항)
  - ✅ `zod` <4.6.6 (높음): 큰 제약 컬렉션 검증 시 메모리 고갈 → `npm audit fix`로 4.6.7 (`package.json` 범위 `^4.6.5` 유지)
  - ✅ `fast-uri` 3.0.0~3.1.8 (보통, 간접 의존성) → 3.1.9
  - 같은 `npm audit fix`로 개발 의존성도 범위 안에서 갱신(`shadcn` 4.21.1 → 4.24.1 등), 전체 `npm audit` 23건 → next 1건. 빌드·lint·tsc·테스트 66개 통과 재확인
  - 참고: 데모 로그인·공개 저장소로 위험을 수용한 스터디 프로젝트지만, next 취약점은 인증과 무관하게 서버에 영향을 주므로 배포(T084) 전에는 정리 필요

### 결정 사항

- [2026-12-17] **Phase 3 push 직후 Vercel에 Notion 변수 먼저 추가 (사용자 결정)**: T051부터 지급 요청 API가 Notion을 쓰므로, Notion 변수 없이 `phase-3-done`을 push하면 Production 지급 요청 화면이 502가 된다. push 직후 Production에 `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`(Sensitive)만 먼저 추가하고 Redeploy한다(Vercel 환경변수는 새 배포부터 적용). 캐시 전파·배포 간 유지 확인과 스모크는 그대로 T089·T090에서
- [2026-12-17] **캐시 항목은 목록·집계용 필드만 (T049, 사용자 확정)**: `PaymentListRecord`(= `PaymentRecord`에서 계좌·증빙·메모·반려 사유 제외)를 캐시에 저장해 2MB 상한 안에 약 8,000건까지 담는다. 넘으면 Next가 저장만 건너뛰어(운영은 경고 로그) 매 요청 전체 조회로 동작하며 별도 처리는 하지 않음. `queryPayments`·`summarizePayments`·`toListItem`은 `PaymentListRecord`를 받도록 넓힘(전체 레코드도 그대로 전달 가능)
- [2026-12-17] **60초 캐시는 stale-while-revalidate (T049, 설치 소스 확인)**: `unstable_cache`의 `revalidate: 60`은 60초가 지난 뒤 첫 요청에 이전 값을 돌려주고 백그라운드에서 다시 조회한다. 그래서 Notion에서 직접 고친 내용은 "60초 경과 후 두 번째 요청"부터 보이며, 요청이 뜸하면 60초보다 늦게 보일 수 있다. 백그라운드 재조회가 실패하면 이전 값을 계속 쓴다. PRD의 수동 새로고침 버튼(T054, `{ expire: 0 }` 만료)으로 즉시 반영 가능하므로 정책은 바꾸지 않음 (`node_modules/next/dist/server/web/spec-extension/unstable-cache.js`)

- [2026-12-08] **상태 배지·연체 색은 토큰 추가 방식**: 기존 Badge variant로는 연체와 반려가 같은 `destructive`(빨강)가 되어 F007 강조가 흐려짐 → `globals.css`에 `warning`·`success` 토큰, `badge.tsx`에 같은 이름의 variant 추가. 매핑은 요청 `outline` / 승인 `default` / 지급완료 `success` / 반려 `destructive` / 알 수 없음 `secondary` / 연체 `warning` (상세: T031 "색 약속표"). 대시보드 연체 카드(T073)도 `warning` 토큰 사용
- [2026-12-08] **`ui-reviewer` 에이전트 보류**: UI 작업이 기존 패턴 재사용이고 Playwright 검증 작업 + `code-reviewer`(반응형 검사)로 충분. Phase 2(T031~T036) 이후 화면 사이 색·간격·빈 상태·다크 모드 불일치가 반복되면 재검토. 만들 경우 읽기 전용(Read·Grep·Glob + Playwright·shadcn·context7 MCP)으로, Tailwind v4(`@theme inline`, `.dark` 클래스 방식)·shadcn base-nova(`render` 규칙)·위 색 약속표를 채점 기준으로 삼음

- [2026-12-12] **Next.js 16.3.8 → 16.5.1 업그레이드**: `use cache`·이미지 최적화 원격 코드 실행 취약점 때문. 캐시 방식을 정하는 T002 전에 올려 재검증을 피함
  - `next`·`eslint-config-next`를 `16.5.1`로 정확히 고정(`--save-exact`). 16.4·16.5 업그레이드 가이드 확인 결과 이 프로젝트에 해당하는 깨지는 변경 없음 (제거된 `experimental.appNewScrollHandler`·`lockDistDir`는 쓰지 않음, `next.config.ts` 비어 있음)
  - 로컬 문서 폴더 이름이 `01-app/`·`02-pages/`… → `app/`·`pages/`·`architecture/`·`community/`·`messages/`로 바뀜 → `next16-docs`·`prd-validator` 에이전트 경로 수정
  - `next dev`가 `AGENTS.md`에 업그레이드 안내 블록(`nextjs-agent-upgrade`)을 자동 추가 — 커밋에 포함
  - 검증: 빌드·lint·`tsc --noEmit`·테스트 66개 통과, Phase 0 회귀 시나리오 1~4 통과(콘솔 오류 0건)
  - CLAUDE.md·PRD·shrimp-rules.md·T002 작업 파일의 버전 표기 갱신
- [2026-12-13] **T004 서버 전용 환경변수**: `src/lib/env.server.ts`에 `parseServerEnv(source)`(순수 함수)와 `getServerEnv()`(첫 호출 시 검증·메모이즈) 분리. 오류 메시지는 변수 이름만 담고 값은 넣지 않음. `server-only` 패키지는 `exports`에서 `react-server` 조건일 때만 빈 모듈을 주므로 Vitest(Node)에서는 import 시 throw → 서버 전용 모듈 테스트(T005·T042·T048·T050·T059)는 `vi.mock("server-only", () => ({}))` 사용 (임시 테스트로 확인)
- [2026-12-13] **Notion 통합 권한은 읽기·업데이트·삽입 유지** (사용자 결정): 최소 권한 권장(삽입 끄기)과 달리 샘플 데이터 입력·날짜 재조정을 통합 토큰으로 하기 위해 유지. 샘플은 Notion MCP 대신 통합 토큰으로 입력
- [2026-12-12] **목업 우선 진행 유지 (Phase 2 목업 → Phase 3 Notion 교체)**: Notion 먼저 진행하는 안과 비교한 결과
  - Notion 먼저의 이득은 약 1일(T023·T024, T053 재실행)뿐. T051은 원래 S 크기이고 Route Handler 오류 매핑·`data.ts` 연결은 어느 순서든 필요. 화면·API는 `PaymentRecord`만 받고 Notion 응답 형태는 T043 변환기가 흡수하므로 화면을 다시 고칠 위험도 낮음
  - 목업 유지의 이점: 실행일 기준 상대 날짜로 연체·이번 주 건이 항상 존재(Notion 샘플은 날짜 고정이라 시간이 지나면 어긋남), `unknown` 상태 1건 보장, Phase 2가 토큰·네트워크·외부 준비와 무관하게 진행, 교체 지점이 `data.ts` 한 곳
  - Claude 토큰 소모도 큰 차이 없음 (목업 쪽은 작은 작업 2~3개 추가, Notion 먼저 쪽은 화면 작업 중 Notion 디버깅·샘플 날짜 맞추기 호출이 늘어남)
  - 보완 ① Notion 쪽 사용자 준비(DB 생성·통합 공유·상태 옵션)는 병행: **T006 착수 전에 Claude가 세팅 가이드를 먼저 안내**(T004 완료 보고 때). 보완 ② Notion 기반 E2E(T053·T074) 전에 샘플 날짜를 오늘 기준으로 다시 맞춤 (T051·T073 작업 파일)

- [2026-12-14] **T008 배지 variant 맵 → T031 이관, `overdue`는 `z.literal("true")`**: 색 약속표의 "매핑은 `PaymentStatusBadge` 한 곳" 규칙과 맞추고 아직 없는 `success`·`warning` variant 참조를 피함. `z.stringbool`은 "yes"·"1" 등도 통과시켜 쓰지 않음

- [2026-12-14] **T010 `lastEditedTime`은 `z.iso.datetime()`으로 검사**: Notion 값(`...T13:56:00.000Z`)이 그대로 통과하고, 형식이 깨진 값은 409 대신 400으로 일찍 거부

- [2026-12-14] **T012 KST 날짜는 `Intl` + `Date.UTC`만 사용, `@date-fns/tz` 미도입**: KST는 서머타임 없는 고정 +9시간이라 라이브러리 불필요
- [2026-12-14] **`vitest.config.mts`의 `env.TZ`가 셸 `TZ`를 덮어씀**: `TZ=UTC npx vitest run`도 테스트 안에서는 `Asia/Seoul` → 이 방법으로는 UTC 서버를 재현할 수 없음. T012는 Node 직접 실행(`TZ=UTC|America/Los_Angeles|Pacific/Kiritimati`)으로 시간대 비의존 확인. 날짜 테스트(T013·T015·T019)는 UTC instant 입력으로 검증
- [2026-12-14] **T014 마스킹 형식 확정**: 기본안 `<은행명> ***-<숫자 4자리>`(정규식 `/^\S+ \*{3}-\d{4}$/`) 사용자 확정. 앞뒤 공백·자릿수 차이는 가림 + 경고
- [2026-12-14] **T018 집계 기본값 확정**: 이번 주·이번 달 합계에 범위 안 연체 건 포함(연체 카드와 중복 집계), 예정일 빈 건은 합계·연체 제외(상태별 건수에는 포함). 금액 `null`은 0으로 합산
- [2026-12-14] **T020 `code-reviewer` 참고 사항 (선택, 이후 작업에서 판단)**
  - `KstDate`(`date-kst.ts`)와 `IsoDate`(`payments/types.ts`)가 같은 의미의 `string` 별칭으로 중복 → 손댈 때 `IsoDate = KstDate`로 통일 고려
  - `overdue`는 `"true"`만 허용해 `?overdue=false`는 400 → T029에서 nuqs가 `false`를 쿼리에 싣지 않게(`parseAsBoolean` 기본값 `false` + `clearOnDefault`) 하고, API 호출 시 `false`를 보내지 않을 것. `PaymentsQueryInput`의 `page`·`pageSize`는 `z.coerce` 때문에 `unknown` 타입
  - `payment-status.ts:19` 한 줄이 약 130자 → 가독성용 줄바꿈 (기능 무관)
- [2026-12-16] **T040 `code-reviewer` 권장 사항 (반드시 수정 0건)**
  - ✅ 반영(T073): `src/app/dashboard/page.tsx:79` 대시보드 "주문" 바로가기가 `/dashboard/orders`를 가리킴 → 대시보드 교체로 최근 주문 카드와 함께 제거
  - ✅ 반영 (사용자 결정): 목록·상세에서 401(세션 만료) 시 "다시 시도"만 보이고 반복 실패 → `isUnauthorizedError`(`client.ts`) + `SessionExpiredAlert`(`src/components/common/session-expired-alert.tsx`)로 "다시 로그인" 안내, `buildLoginHref`(`src/lib/auth/login-href.ts`)가 현재 경로·쿼리를 `next`에 담아 로그인 후 복귀. 전역 `QueryCache.onError` 대신 화면별 처리(오류 위치에서 안내, 목록·상세 2곳뿐). T060 이후 상태 변경 mutation의 401도 같은 판별 함수로 처리할 것
  - ✅ 반영 (사용자 결정): `?page=0`·`?page=-1`·100자 초과 `q`가 API 400에 갇힘 → `normalizePaymentsParams`(`src/lib/api/payments.ts`)로 page 1 미만·정수 아님은 1, q는 최대 길이로 잘라 조회하고 URL도 보정. 검색 입력에 `maxLength` 추가. 단위 테스트 14개 추가(전체 461개), Playwright로 `?page=0`·`?page=-1&q=<150자>`·목록/상세 401 → 로그인 → 원래 URL 복귀 확인
  - 참고: `payments-table.tsx:97` 행 `animate-in fade-in` 직접 지정(`<tr>`에 motion 래퍼가 어려워 타당), `badge.tsx` `warning`·`success` variant는 `shadcn add --overwrite` 시 사라짐(파일 내 주석 있음)
- [2026-12-14] **Phase 1 회귀 시나리오 2 정정**: 주문에는 `paid` 상태가 없어 `status=paid`는 필터가 무시됨 → `status=completed`로 확인하고 시나리오 문구 수정
- [2026-12-16] **T023 목업 상태 분포 요청 10 / 승인 8 / 지급완료 6 / 반려 5 / 알 수 없음 1**: 명세 분포(10·8·7·5)에 unknown 1건을 더하면 31건이라 30건 기준과 충돌 → 지급완료를 1건 줄임. Notion 샘플(T006)은 unknown 없이 지급완료 7 유지 → T053 재실행 시 상태별 건수만 다름. 이번 주·이번 달 건은 오늘·주의 마지막 날·월말에 고정해 실행 요일과 무관하게 존재

- [2026-12-16] **T031 warning·success 토큰 oklch 값 확정** (`globals.css`, 배지는 `bg-<색>/10`·다크 `/20` 위에 `text-<색>`)
  - 라이트: `--warning: oklch(0.51 0.155 52)` / `--success: oklch(0.48 0.13 150.5)`, `-foreground`는 `oklch(0.985 0 0)`
  - 다크: `--warning: oklch(0.828 0.189 84.429)` / `--success: oklch(0.792 0.209 151.711)`, `-foreground`는 `oklch(0.205 0 0)`
  - 배지 글자 대비(브라우저 렌더 실측, 카드 위): 라이트 지급완료 5.30·연체 5.20, 다크 지급완료 6.67·연체 6.74. 꽉 찬 배경(`bg-<색>` + `-foreground`)은 라이트 5.4·5.8 이상, 다크 10 이상
  - 처음 후보(라이트 amber-700·green-700 계열)는 4.39·4.31로 미달 → 명도를 낮춤
  - **기존 `destructive`(반려) 배지는 라이트에서 3.97로 4.5:1 미달** (다크 4.64). shadcn 기본 토큰이고 버튼·오류 문구 등 앱 전체가 공용으로 씀 → **사용자 결정(2026-12-16): 그대로 둠** (스터디용 데모, 다크 4.64·흰 배경 위 글자 4.76은 기준 충족)
- [2026-12-16] **T031 `/dashboard/payments`에 Suspense 경계 없음**: 대시보드 레이아웃이 `getSession()`으로 쿠키를 읽어 요청 시 렌더링 → `useSearchParams` 미리 렌더링 문제 없음 (`node_modules/next/dist/docs/app/api-reference/functions/use-search-params.md`). 기존 주문 페이지와 같은 구조
- [2026-12-16] **T031 툴바 검색창 외부 URL 동기화**: 주문 툴바는 URL `q`가 링크 이동 등으로 바뀌어도 입력값이 남음 → 지급 요청 툴바는 렌더 중 상태 조정으로 `q`가 입력값(trim)과 다를 때만 맞춤 (대시보드 카드 링크 T073 대비)

- [2026-12-16] **T033 날짜만 있는 값은 `formatIsoDate`로 표시**: 기존 `formatDate`는 `new Date("YYYY-MM-DD")`(UTC 자정)를 거쳐 UTC보다 늦은 시간대 브라우저에서 하루 전으로 보임 → `src/lib/format.ts`에 문자열만 바꾸는 `formatIsoDate` 추가(테스트 6개). 지급 예정일·처리일 표시(T035 상세 포함)는 이 함수 사용
- [2026-12-16] **T033 확인: TanStack Query 기본 재시도 3회** (`src/lib/query-client.ts`에 `retry` 설정 없음) → 오류 응답 시 첫 요청 + 재시도 3회(약 7초) 뒤 오류 화면. → T035에서 결정·적용 (아래)

- [2026-12-16] **4xx는 재시도하지 않음 (사용자 결정, T035)**: `src/lib/query-client.ts`의 `shouldRetryQuery`를 앱 전체 쿼리 기본 `retry`로 지정 — `ApiRequestError` 4xx(404·400·401·409 등)는 즉시 오류, 5xx·네트워크 오류만 최대 3번 재시도. 실측: 없는 ID 404는 요청 1번·약 0.2초, 503은 요청 4번·약 7초
- [2026-12-16] **상세 쿼리만 `staleTime: 0`** (`paymentDetailQueryOptions`): 앱 기본 60초를 덮어써 다시 열 때 캐시를 먼저 보이고 곧바로 재조회 → PRD "상세는 항상 최신", 상태 변경(T058) 시 `lastEditedTime` 충돌 감소
- [2026-12-16] **T035 "목록으로" 링크는 `/dashboard/payments` 고정**: `router.back()`은 상세로 바로 들어온 경우(링크 공유) 앱 밖으로 나갈 수 있어 쓰지 않음. 이전 검색 조건은 브라우저 뒤로 가기로 유지(T034 시나리오 8 확인)

- [2026-12-16] **T037 사이드바 활성 메뉴는 "가장 긴 일치 하나"** (`findActiveNavHref`, `src/lib/breadcrumbs.ts`): 기존 `pathname === href`로는 상세(`/dashboard/payments/<id>`)에서 활성 메뉴가 없었음. 단순 접두사 비교는 `/dashboard`가 항상 함께 켜져서, 일치하는 메뉴 중 가장 긴 href 하나만 활성. 메뉴에 없는 `/dashboard/*`(예: 제거 전 `/dashboard/orders`)는 "대시보드"가 활성
- [2026-12-16] **모바일 사이드바 시트가 메뉴 클릭 후 닫히지 않던 기존 문제 수정 (사용자 결정, T037 후속 별도 커밋)**: `app-sidebar.tsx`에 `setOpenMobile(false)` 처리가 처음부터 없어 페이지는 이동하지만 시트가 화면을 가린 채 남았음 → 메뉴 링크 `onClick`에서 모바일일 때만 닫음. 로고는 대시보드 밖(`/`)으로 나가 사이드바가 사라지므로 처리 불필요. Playwright: 375px 이동·같은 페이지 클릭 모두 닫힘, 1280px 펼침 유지
- [2026-12-16] **Vercel 배포를 단계적 조기 배포로 변경**: 기존 계획은 Phase 6(T084·T085)에서 한 번에 배포
  - 문제: Vercel 고유 차이(UTC 실행, `engines` 범위 해석으로 Node 26 배포, 운영 모드 `Secure` 쿠키·`SESSION_SECRET` 필수, 서버리스 Data Cache)가 마지막에 한꺼번에 드러나고, 리스크 표의 다중 인스턴스 캐시 `[확인 필요]`를 상태 변경 설계(T062) 뒤에야 확인하게 됨
  - 변경: Phase 3 첫 작업 T087·T088(목업 상태 첫 배포·스모크), Phase 4 첫 작업 T089·T090(Notion 변수·캐시 실측), Phase 6 T084는 최종 점검으로 축소. 워크플로우 10단계에 `phase-N-done` 푸시 후 배포 확인 추가
  - 유지: 푸시는 Phase 끝에만(작업 단위 커밋 규칙 그대로) → Production 배포도 Phase 끝마다 1회. Preview 배포는 쓰지 않음(브랜치 푸시 없음)
  - 영향: 작업 86 → 90개, 예상 기간 38 → 39.5일
- [2026-12-16] **배포 주소 공개 (사용자 결정)**: 스터디 결과물을 담당 코치에게 공유하므로 Production 도메인을 공개로 둔다
  - 방법: Vercel 기본값 Standard Protection 유지 → Production 도메인(`<프로젝트>.vercel.app`)은 공개, 배포별 URL·Preview는 Vercel 로그인 필요. 공유는 Production 도메인으로 (T087)
  - 수용한 위험: PRD 가정대로 주소를 아는 누구나 데모 로그인 후 Notion 샘플 데이터를 조회·상태 변경 가능 → 샘플 데이터만 사용, 오염 시 Notion에서 복구
- [2026-12-17] **T087 첫 배포 전 `engines` 커밋만 먼저 푸시 (사용자 결정, 푸시 규칙 1회 예외)**: 원격 `main`(`phase-2-done`)의 `engines`가 `>=22`라 그대로 Import하면 첫 배포가 Node 26.x로 빌드됨 → T087 커밋(`db53154`)을 Phase 끝 전에 푸시해 첫 배포부터 24.x. 이후 푸시는 다시 Phase 끝에만
- [2026-12-17] **Vercel 프로젝트 설정 (T087)**: Team Hermes-blue(Hobby), Production 도메인 `notion-cms-project-xi.vercel.app`(이름 충돌로 `-xi` 접미사), Function Region `iad1` 유지(Notion API도 미국 → 이후 Notion 호출에 유리), `SESSION_SECRET`은 Secret 타입·Production and Preview, `NEXT_PUBLIC_SITE_URL`은 Config 타입·Production만(Preview는 기본값 localhost, `metadataBase`에만 쓰여 동작 영향 없음)
- [2026-12-17] **T043 변환 규칙 (`[확인 필요]` 2건 기본안으로 확정)**: ① 금액이 정수가 아니면 반올림 + 경고(PRD 원 단위 정수), 유한수 아니면 null ② 날짜는 날짜만 → 그대로, 오프셋 있는 시각(`+09:00`·`Z` 등) → 그 순간의 KST 날짜, 오프셋 없는 시각(`time_zone` 지정 응답) → 앞 10자리, 존재하지 않는 날짜 → null + 경고. 경고 로그는 속성 이름·페이지 ID만(값 금지). 쓰기 페이로드 반려 사유는 생략 시 미변경, 빈 문자열이면 `[]`로 비움
- [2026-12-17] **Vercel 미리보기 썸네일의 한글 □ 표시는 앱 문제 아님**: 폰트가 Geist `latin` 서브셋이라 한글은 기기 시스템 폰트로 표시되고, Vercel 썸네일 렌더러에는 한글 폰트가 없음. 실제 브라우저(Playwright 375·1280px)는 정상. 기기 간 일관성이 필요하면 한글 웹폰트 추가를 별도 작업으로 검토 (MVP 범위 밖)
- [2026-12-17] **UI 점검·다듬기 작업 추가 (사용자 결정)**: 화면별 Playwright 검증·`code-reviewer`는 화면 사이 일관성(색·간격·빈 상태·다크 모드)을 보지 않음 → Phase 6에서 화면이 확정된 뒤(T078·T080), 최종 배포 점검(T084) 전에 T091·T092로 한 번에 점검. 지금 하면 Phase 6에서 화면이 다시 바뀌어 중복 작업. 미룬 항목(반려 배지 라이트 대비 3.97, 한글 웹폰트, `ui-reviewer`)은 T091 착수 시 처리 여부 재확인
- [2026-12-17] **T069 요약 API 데이터 진입점**: 명세의 `getCachedPaymentRecords()` 직접 호출 대신 `listPaymentRecords()`(data.ts) 사용 — Route Handler는 data.ts만 거친다는 T023 규칙 유지, 같은 캐시 항목(태그 `payments`, 60초) 공유. 정적 세그먼트 `summary`·`refresh`가 동적 `[id]`보다 우선함을 dev 서버 실측으로 확인(로컬 문서에 명시 문장 없음)

### PRD ↔ 코드 불일치·확인 사항 (작업에 반영됨)

- [2026-11-15] `apiFetch`가 실패 시 `new Error(message)`만 던져 409·404를 구분할 수 없음 → T021에서 `ApiRequestError { status }` 추가
- [2026-11-15] `src/proxy.ts` matcher가 `/dashboard/:path*`, `/login`, `/signup`만 포함(`/api` 제외) → 모든 지급 요청 Route Handler에서 `getSession()` 401 직접 확인 (T025·T027·T054·T060·T069)
- [2026-11-15] `dashboard-header.tsx`의 breadcrumb이 `dashboardNav`에 없는 세그먼트를 원문 그대로 표시 → 상세 ID가 노출됨. T037에서 순수 함수로 분리해 "상세" 표시
- [2026-11-15] `src/app/dashboard/page.tsx`가 `queryOrders`를 서버에서 직접 호출 → 주문 제거(T076)는 대시보드 교체(T073) 후
- [2026-11-15] `src/config/examples.ts`의 `usedIn` 3곳(59·126·182행)이 `/dashboard/orders`를 가리킴 → T076에서 `/dashboard/payments`로 교체
- [2026-11-15] `src/lib/auth/session.test.ts`에 `/dashboard/orders?page=2` 경로 문자열(동작 무관) → T076에서 교체
- [2026-11-15] `src/lib/env.ts`는 `src/config/site.ts`를 통해 클라이언트에서도 import됨 → 서버 전용 변수는 `src/lib/env.server.ts`(T004)로 분리, `env.ts`는 수정하지 않음
- [2026-11-15] `vitest.config.mts`가 `env: { TZ: "Asia/Seoul" }` 고정 → UTC 실행 검증 방법을 T013에서 확인
- [2026-11-15] `package.json`에 `engines` 없음, `typescript`가 `^5`(PRD는 5.9 이상 하한 명시 요구) → T001
- [2026-11-15] `CLAUDE.md`·`README.md`가 주문 예시 파일(`src/lib/api/orders.ts`, `use-orders-params.ts`, `src/lib/mock/orders.ts`)을 참조 → T083에서 교체
- [2026-11-15] (신규 확인) `node_modules`가 설치되어 있지 않음 → `node_modules/next/dist/docs/`가 없어 T002 전에 T001 `npm install` 필수
- [2026-11-15] (신규 확인) `server-only` 패키지 미설치, 현재 코드에 `server-only` 사용처 없음(`session.ts`는 `node:crypto`로만 서버 전용) → T001에서 설치
- [2026-11-16] (의존성 보완) T056·T065 선행 작업에 T051 추가 — 두 E2E는 Notion 샘플 데이터 전제인데 T051 전에는 목록·상세가 목업(`data.ts`)을 사용. 특히 T058은 Notion 저장소를 직접 쓰므로 T051 전 상세에서 처리하면 목업 ID로 Notion 쓰기를 시도해 404
- [2026-11-15] (신규 결정) 도메인 타입 파일을 `src/lib/payments.ts`가 아닌 `src/lib/payments/types.ts`로 둠 (같은 이름의 파일·폴더 공존 회피), 조회 조건 스키마는 `src/lib/validations/payments-query.ts`

- [2026-12-17] **T057 회귀 7(잘못된 `NOTION_DATA_SOURCE_ID`)에서 찾은 3건 수정 (사용자 승인)**
  - 목록 API: Notion `object_not_found`·`validation_error`는 1건 조회와 달리 data source 설정 문제 → `notionErrorResponse(error, "list")`로 502 "Notion 연결을 확인해 주세요." (로그 힌트 `NOTION_DATA_SOURCE_ID와 통합 공유를 확인하세요`). 상세는 기존대로 404
  - `refreshPayments`: `invalidateQueries(..., { throwOnError: true })` — 화면의 재조회가 실패하면 "새로 불러왔습니다" 대신 실패 토스트
  - 캐시 키에 data source ID 포함(`unstable_cache` 인수) — Vercel 데이터 캐시는 배포를 넘어 유지되므로 ID 교체 후 이전 DB 값이 보이지 않게
- [2026-12-17] **SDK·Next 서버 로그의 Notion 원문 메시지 수용 (T057)**: `@notionhq/client` WARN 로그(`request fail`)와 Next 캐시 백그라운드 재조회 실패 로그에 Notion 원문 메시지(data source ID·통합 이름 포함)가 남는다. 토큰은 없고 응답에는 나가지 않으므로 수용. T041 주석의 "SDK 로그에는 오류 코드만" 서술은 `client.ts`에서 정정
- [2026-12-17] **T057 `code-reviewer` 참고 사항 (반드시 수정·권장 0건)**: ① `parseServerEnv` 오류가 로그에 `unexpected Error`로만 남음 → 필요 시 `ServerEnvError` 클래스 ② `payment-mapper` 속성 경고가 건수×속성만큼 반복될 수 있음 → 운영에서 문제 되면 호출당 1회로 ③ 상세는 다른 DB 페이지 ID도 변환(PRD 비범위 parent 검증, 기록용)
- [2026-12-17] **T068 `code-reviewer` 권장·참고 사항 (반드시 수정 0건, 변경 없이 기록)**: 권장 ① 승인·지급완료는 실패 시 확인창을 닫고 반려는 입력 유지를 위해 열어 둠 — 의도된 차이(T064·T066 결정) ② 상태 변경 API가 `id` 형식을 검사하지 않고 Notion `validation_error` → 404 매핑에 의존 — 현재 안전, parent 검증은 PRD 비범위. 참고 ③ `last_edited_time` 분 단위 정밀도로 같은 분 안의 수정은 409로 못 거름(PRD 수용, README는 T083) ④ 상태 변경 실패 시 400·네트워크 오류도 상세 재조회(화면·Notion 불일치 방지 목적, 비용 작음)
- [2026-12-17] **E2E 중 Notion 샘플 수정·원복은 Notion API 직접 호출 (T065·T067·T068)**: Notion MCP가 OAuth 미인증이라 `.env.local`의 `NOTION_TOKEN`으로 `pages` API를 직접 호출(토큰은 출력하지 않음). 테스트 전 값을 저장하고 끝나면 상태·처리일·반려 사유·메모를 되돌린 뒤 재조회로 일치 확인, 새로고침 API로 서버 캐시 만료
- [2026-12-17] **회원가입 즉시 로그인 (T081·T082, 사용자 결정)**: 스타터킷은 가입 후 `/login`으로 보내 PRD 회원가입 페이지("성공 → 대시보드")와 달랐음. 과제로 제출해 담당자가 처음 접속해 확인하는 상황을 고려해 PRD대로 가입 API가 세션 쿠키를 설정하고 폼은 `/dashboard`로 이동. 쿠키 발급은 `src/lib/auth/session-response.ts`의 `setSessionCookies`로 로그인과 공용. PRD 변경 없음
- [2026-12-17] **과제 확인 편의 작업 추가 (사용자 승인)**: T083에 README 첫 화면 안내(배포 주소·데모 로그인·확인 시나리오·Notion 읽기 전용 공개 링크), T091에 로그인·회원가입 카드 데모 안내 한 줄, T084에 제출 직전 샘플 지급 예정일을 오늘 기준으로 맞추기·확인 기간 후 원복 방법 기록
- [2026-12-17] **T091 UI 점검 결정 (사용자 선택)**: ① 반려 배지만 전용 토큰 `--destructive-text`로 조정(라이트 3.97 → 5.53) — 2026-12-16 "그대로 둠" 결정을 과제 제출 전 변경, 공용 `destructive`는 유지 ② 한글 웹폰트는 추가하지 않음(MVP 범위 밖 유지) ③ `ui-reviewer`는 만들지 않음(불일치가 적고 반응형 문제는 Playwright로 충분, MVP 이후 재검토) ④ 목록 열 숨김을 화면 폭 대신 표 영역 폭(컨테이너 쿼리) 기준으로 — 사이드바가 보이는 768px에서 상태 열이 밀려나던 문제 ⑤ 한글 줄바꿈을 전역 `word-break: keep-all`로 통일
- [2026-12-18] **스타터킷 예제·섹션 정리 (사용자 결정)**: 지급 요청 관리 전용 웹으로 정리하기 위해 `/examples`·예제 메뉴·홈 기술 소개 섹션을 삭제하고, 홈 기능·FAQ를 서비스 내용으로 교체 (PRD F013·비범위·메뉴 구조 수정). 배포 사이트에 예제가 남지 않도록 push(T084) 전에 진행. 홈은 유지(F013, 바로 로그인 이동 방식은 채택하지 않음)

- [2026-12-18] **T085 시나리오 5 생략 (사용자 결정)**: 운영 사이트에서 샘플 승인은 Notion 데이터를 바꾸므로 생략. Phase 4·5 E2E에서 같은 흐름을 실제 Notion으로 검증했고 운영도 같은 코드·데이터베이스. T084 8단계(샘플 날짜 맞추기)는 제출일 확정 후 진행
- [2026-12-18] **T086 최종 리뷰 (`code-reviewer`, phase-5-done..HEAD)**: 반드시 수정 0건. 확인 — 로그인·가입이 같은 `setSessionCookies()`로 같은 쿠키 옵션 발급, `next` 오픈 리다이렉트 차단(`getSafeRedirect`), Notion 접근 파일 전부 `server-only`·클라이언트 import 경로 없음, 상태 변경 성공 시에만 캐시 만료(실패해도 200 유지·오류 이름만 로그), `src/app/dashboard/page.tsx`(T075에서 미룬 파일) 이상 없음. 권장 3(`roadmap-generator`·`prd-*` 에이전트의 "목업 교체 지점" 문구)은 새 프로젝트용 일반 안내라 유지

- [2026-12-18] **T084 8단계 종료 (사용자 결정)**: 과제를 2026-12-18 당일 제출하므로 샘플 지급 예정일 재배치 불필요. 미처리 18건의 예정일(12/8~1/20)로 1/24까지 대시보드 카드가 모두 0이 아님. 1/25 이후 재확인 요청 시에만 진행. 같은 날 로그인·회원가입 데모 안내 문구에 "회원가입 시 바로 대시보드 이동" 추가(`7370f54`)

### 로드맵 개정 이력

- [2026-11-15] 보완된 `roadmap-generator` 규칙으로 재작성. 이전판(Phase 0~6, T001~T053) 대비: 구현 작업마다 Vitest 작업 분리, UI 작업마다 Playwright MCP 작업 추가, Phase별 회귀 시나리오 추가, 모든 작업에 완료 기준 칸 추가, 목업 우선 진행(Phase 2 목업 읽기 슬라이스 → Phase 3 Notion 교체 → Phase 6 목업 제거)으로 Phase 2·3 순서 변경, 작업 ID 전체 재부여(T001~T086), `docs/tasks/` 작업 파일 39개 신설
- [2026-12-16] Vercel 단계적 배포 반영: T087·T088(Phase 3 첫 작업, 목업 첫 배포)·T089·T090(Phase 4 첫 작업, Notion 변수·캐시 실측) 추가, T084를 최종 점검으로 축소, 워크플로우 10단계(배포 확인)·리스크 3건 추가, 작업 파일 2개(T087·T089) 신설
- [2026-12-17] UI 점검·다듬기 반영: T091(전 화면 UI 점검·다듬기, M)·T092(Playwright 검증) 추가, T084 선행 작업에 T092 추가, Phase 6 예상 기간 4일 → 5.25일, 작업 파일 1개(T091) 신설
- [2026-12-18] 스타터킷 정리 반영: T093(스타터킷 예제·섹션 정리, M)·T094(Playwright 검증) 추가, T084 선행 작업에 T094 추가, Phase 6 예상 기간 5.25일 → 6일, 작업 파일 1개(T093) 신설
