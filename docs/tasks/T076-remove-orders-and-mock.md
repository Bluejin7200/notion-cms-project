# T076: 주문 예제와 개발용 지급 요청 목업을 제거하고 남은 주문 참조를 지급 요청으로 교체

> Phase 6 | 관련 기능: F011 | 선행 작업: T037, T051, T073 | 크기: S | 상태: 완료 (T081·T082 완료)

## 명세
- PRD 전제: 기존 "주문" 예제 화면은 지급 요청 화면이 대체 (주문 메뉴·페이지·목업 데이터 제거, 목록 패턴만 재사용).
- 개발용 지급 요청 목업(T023)은 T051 이후 사용되지 않는다 → 함께 제거.
- 이 작업 파일은 Phase 6의 기존 기능 회귀 테스트(T077·T081·T082)도 함께 관리한다.

## 관련 파일
- 삭제: `src/lib/orders.ts`, `src/lib/orders.test.ts`, `src/lib/mock/orders.ts`, `src/lib/mock/orders.test.ts`, `src/lib/api/orders.ts`, `src/app/api/orders/route.ts`, `src/hooks/use-orders-params.ts`, `src/components/orders/order-status-badge.tsx`, `src/components/orders/orders-table.tsx`, `src/components/orders/orders-toolbar.tsx`, `src/app/dashboard/orders/page.tsx`, `src/lib/mock/payments.ts`, `src/lib/mock/payments.test.ts` (빈 `src/lib/mock/`·`src/components/orders/` 폴더 정리)
- 수정: `src/config/examples.ts` (`usedIn` 59·126·182행), `src/lib/auth/session.test.ts` (`/dashboard/orders?page=2` 문자열)
- 참고: `src/config/examples.test.ts`

## 착수 전 확인
- [x] `Grep "orders|Order|mock/payments" src/`로 삭제 전 참조 목록 확보 (대시보드는 T073에서 이미 제거되었는지 확인)

## 구현 단계
- [x] 1. 위 삭제 목록 삭제
- [x] 2. `examples.ts` `usedIn`: `/dashboard/orders` → `/dashboard/payments`, 라벨 "주문 목록 …" → "지급 요청 목록 …" (59행 "대시보드 로딩·오류 경계"는 href만)
- [x] 3. `session.test.ts`: `/dashboard/orders?page=2` → `/dashboard/payments?page=2`
- [x] 4. `Grep "orders|Order|mock/payments" src/` 0건 확인 (의도적 예외가 있으면 진행 메모에 기록)
- [x] 5. `npm run build`, `npm run lint`

## 완료 기준
- [x] `Grep "orders|Order|mock/payments" src/` 0건
- [x] `npm run build`·`npm run lint` 통과
- [x] `src/lib/mock/` 폴더 없음

## 테스트 체크리스트
**Vitest (T077)** — `npm test`
- [x] 예제 레지스트리 무결성(`src/config/examples.test.ts`) 통과 — `usedIn` 변경 후
- [x] 세션 리다이렉트 경로 테스트가 `/dashboard/payments?page=2`로 통과
- [x] 삭제된 모듈을 import하는 테스트 없음 (전체 실행 오류 0건)

**Vitest (T081)** — `npx vitest run src/lib/auth/session.test.ts src/lib/validations/auth.test.ts src/lib/validations/settings.test.ts src/config/site.test.ts` (기존 기능 활용 F010·F011·F012 + F013)
- [x] 세션: 만료 쿠키 → 무효, 위조 서명 → 무효, 정상 → 사용자 정보
- [x] `next` 파라미터: `/dashboard/payments?status=approved` 허용, `//evil.com`·`https://evil.com` 거부(오픈 리다이렉트 방지) — 기존 케이스 없으면 추가
- [x] 로그인·회원가입 스키마: 이메일 형식·비밀번호 길이
- [x] 설정 스키마: 표시 이름 trim·길이 한도
- [x] `site.test.ts` 케이스는 T079 파일 참고

**Playwright MCP (T078)** — 전제: `npm run dev`, 데모 로그인
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard/orders` | 404 페이지 |
| 2 | `/api/orders` (`browser_navigate`) | 404 |
| 3 | `Meta+K` 커맨드 팔레트 → "주문" 입력 | 결과 없음 |
| 4 | `/examples`의 해당 예제 상세 → 사용처 링크 | `/dashboard/payments`로 이동 |
| 5 | `/dashboard/payments` | 목록 정상 (목업 제거 후에도 Notion 데이터) |
- [x] 콘솔 오류 0건

**Playwright MCP (T082)** — 기존 기능 회귀 (F010·F011·F012)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 비로그인 `/signup` → 형식 맞게 가입 | `/dashboard` 이동, 사이드바 표시 (가입 즉시 로그인, 2026-12-17 결정) |
| 2 | 사이드바 로그아웃 | 로그아웃, `/dashboard` 접근 시 `/login?next=%2Fdashboard` |
| 3 | `/login`에서 잘못된 이메일 형식 제출 | 폼 오류 메시지 (T021 수정 후에도 기존 문구) |
| 4 | 미인증 `/dashboard/payments?status=approved` → 로그인 | 원래 URL(`status=approved`)로 복귀 |
| 5 | 로그인 상태 `/login`·`/signup` | `/dashboard`로 이동 |
| 6 | 만료·위조 쿠키(`browser_evaluate`로 `session` 쿠키 값 변조 불가 시 생략, httpOnly) 대신 로그아웃 후 뒤로가기 | 보호 페이지 재접근 시 로그인 이동 |
| 7 | `/dashboard/settings` 표시 이름 변경 → 저장 | 사이드바 이름 즉시 변경, 새로고침 후 유지 |
| 8 | 375px | 로그인 카드·설정 폼 반응형 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 없음

## 변경 요약
**바뀐 파일 (T076·T077·T078)**
- 삭제 13개: 주문 11개(`src/lib/orders.ts`·`.test.ts`, `src/lib/mock/orders.ts`·`.test.ts`, `src/lib/api/orders.ts`, `src/app/api/orders/route.ts`, `src/hooks/use-orders-params.ts`, `src/components/orders/*` 3개, `src/app/dashboard/orders/page.tsx`) + 개발용 지급 요청 목업 2개(`src/lib/mock/payments.ts`·`.test.ts`). `src/lib/mock/`·`src/components/orders/` 폴더 없음
- `src/config/examples.ts` `usedIn` 4곳
  - nextjs: "대시보드 홈 (서버에서 데이터 조회)" → **"대시보드 레이아웃 (서버에서 세션 확인)"**(href `/dashboard` 유지), "대시보드 로딩·오류 경계" href → `/dashboard/payments`
  - shadcn-ui: "주문 목록 (Table·Select·Pagination)" → "지급 요청 목록 (…)", `/dashboard/payments`
  - state: "주문 목록 (useQuery + URL 상태)" → "지급 요청 목록 (…)", `/dashboard/payments`
- `src/lib/auth/session.test.ts`: `getSafeRedirect` 내부 경로 예시 `/dashboard/orders?page=2` → `/dashboard/payments?page=2`
- `src/lib/api/payments.test.ts`: 새로고침 무효화 범위 테스트의 "다른 접두" 예시 키 `["orders", {}]` → `["preferences", {}]` (의미 동일, 주문 참조만 제거)

**착수 전 확인 결과**
- 삭제 목록 밖 참조 4곳: `examples.ts` 3곳(명세대로), `session.test.ts` 1곳(명세대로), 명세에 없던 `payments.test.ts` 2줄·`breadcrumbs.test.ts` 1줄. 대시보드는 T073에서 이미 제거됨

**결정 사항**
- **의도적 예외 1건**: `src/lib/breadcrumbs.test.ts:95` — `dashboardNav`에 "주문"·`/dashboard/orders`가 **없어야** 함을 검사하는 회귀 방지 테스트라 남김 (`Grep "orders|Order|mock/payments" src/` 결과는 이 1줄)
- nextjs 예제 사용처 "대시보드 홈 (서버에서 데이터 조회)"는 명세에 없지만 수정: T073 이후 대시보드는 클라이언트에서 조회하므로 설명이 사실과 달라짐. 서버 컴포넌트가 실제로 하는 일(레이아웃의 `getSession()` 세션 확인)로 바꿈
- 빌드 전 `tsc --noEmit`이 `.next/types/validator.ts`의 삭제된 주문 라우트 참조로 실패 → 이전 빌드 산출물 문제, `npm run build`로 재생성 후 통과

**검증 결과**
- `npm test` 33개 파일·661개 통과 (주문·목업 테스트 34개 삭제로 695 → 661), `npm run lint`·`tsc --noEmit` 통과
- `npm run build` 통과, 라우트 목록에 `/dashboard/orders`·`/api/orders` 없음
- T078 Playwright (dev 서버, Notion 샘플)
  1. `/dashboard/orders` → 404 "요청하신 페이지를 찾을 수 없습니다." ✅
  2. `/api/orders` → 404 ✅
  3. 커맨드 팔레트(`Meta+K`) "주문" → "검색 결과가 없습니다." ("지급" → 지급 요청) ✅
  4. `/examples/nextjs`·`shadcn-ui`·`state` 사용처 링크가 `/dashboard`·`/dashboard/payments`, state 예제 링크 클릭 → `/dashboard/payments` ✅
  5. `/dashboard/payments` 목록 200, total 30, 10행 ✅
  - 콘솔: 시나리오 1의 의도된 404 1건만

**남은 이슈**
- T081·T082(기존 인증·설정 회귀)는 shrimp에서 별도 작업 — 다음 순서는 ROADMAP 기준 T079(홈 문구) 후 T081
- README·CLAUDE.md의 주문 언급은 T083에서 정리

**T081·T082 기존 인증·설정 회귀 (2026-12-17)**
- 기존 테스트가 만료·위조 쿠키, 외부 주소 리다이렉트 차단, 로그인·가입 스키마를 이미 다룸 → 빠진 케이스만 추가
  - `src/lib/auth/session.test.ts`: 지급 요청 목록 조건(`?status=approved`, `?overdue=true&q=…`)·상세 경로로 로그인 후 복귀 3개
  - `src/lib/validations/settings.test.ts`: 표시 이름 20자 경계, 앞뒤 공백 제거, 공백만 입력, 공백 뺀 길이로 한도 검사 4개
- **회원가입 즉시 로그인 (사용자 결정)**: 기존 스타터킷은 가입 후 `/login`으로 보내 PRD("성공 → 대시보드")·T082 시나리오 1과 달랐음. 과제 담당자가 가입 후 같은 정보를 다시 입력하지 않도록 PRD대로 맞춤
  - 신규 `src/lib/auth/session-response.ts`: `setSessionCookies(response, session, maxAge)` — 서명 세션(httpOnly)·힌트 쿠키 발급을 로그인·가입 공용으로
  - `src/app/api/auth/login/route.ts`: 쿠키 발급 코드를 공용 함수로 교체 (동작 동일)
  - `src/app/api/auth/signup/route.ts`: 가입 성공 시 세션 쿠키 설정(기본 1일, 가입 폼에 "상태 유지" 없음), 201 유지
  - `src/components/auth/signup-form.tsx`: `notifySessionChange()` 후 `/dashboard`로 `replace` + `refresh` (로그인 폼과 같은 방식), 토스트 "○○님, 가입을 환영합니다."
  - 신규 `src/app/api/auth/signup/route.test.ts` (7개): 가입·로그인 Route Handler의 쿠키(서명 복원값, httpOnly, Max-Age 1일/30일, 힌트 쿠키 httpOnly 아님), 검증 실패 시 400·쿠키 없음
- 테스트 679개 통과, tsc·eslint 통과

**T082 Playwright 결과** (dev 서버, 1280·375px)
1. `/signup` 가입 → 201, `/dashboard` 이동, 사이드바에 가입한 이름·이메일, `session`(httpOnly)·`logged_in` 쿠키, 홈 헤더 "대시보드" ✅
2. 로그아웃 → 쿠키 삭제, `/dashboard` → `/login?next=%2Fdashboard` ✅
3. 잘못된 이메일 → "올바른 이메일 형식이 아닙니다.", API 호출 0건 ✅
4. 미인증 `/dashboard/payments?status=approved` → 로그인 → 같은 URL, 상태 필터 "승인" (`?overdue=true`도 확인) ✅
5. 로그인 상태 `/login`·`/signup` → `/dashboard` ✅
6. 설정 화면에서 로그아웃 후 뒤로가기 → `/login?next=%2Fdashboard`, 설정 폼 안 보임 ✅
7. 표시 이름 변경 → 사이드바 즉시 반영, 새로고침 후 유지 (테스트 후 브라우저 저장값 삭제로 원복) ✅
8. 375px 로그인 카드(좌우 16px)·설정 폼 가로 넘침 없음 ✅
- 콘솔 오류·하이드레이션 경고 0건
