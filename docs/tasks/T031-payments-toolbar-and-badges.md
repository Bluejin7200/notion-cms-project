# T031: 지급 요청 목록 페이지 셸과 검색·상태·연체만 툴바, 상태/연체 배지를 만들어 조건을 URL과 동기화

> Phase 2 | 관련 기능: F001, F007, F011 | 선행 작업: T029 | 크기: M | 상태: 완료

## 명세
- PRD 목록 페이지: 검색(제목·수령처·요청자, 디바운스), 상태 필터(전체/요청/승인/지급완료/반려), **연체만 토글**, 페이지 이동 — 모두 URL과 동기화. **새로고침 버튼**.
- PRD F007: 연체 배지. 알 수 없는 상태는 "알 수 없음" 배지.
- 이 작업에서는 페이지 셸 + 툴바 + 배지 컴포넌트까지. 테이블은 T033.
- `/dashboard/payments`는 `dashboard/` 아래라 `proxy.ts`가 자동 보호 (F011, 기존 기능 활용).

### 색 약속표 (결정 2026-12-08: 토큰 추가 방식)
기존 Badge variant만으로는 연체와 반려가 같은 빨강(`destructive`)이 되어 F007 "경고 색상" 강조가 흐려지므로 `warning`·`success` 토큰을 새로 만든다.

| 표시 | Badge variant | 비고 |
| --- | --- | --- |
| 요청 | `outline` | 기존 |
| 승인 | `default` | 기존 |
| 지급완료 | `success` | **신규** |
| 반려 | `destructive` | 기존 |
| 알 수 없음 | `secondary` | 기존 |
| 연체 | `warning` | **신규**, 텍스트 "연체"를 항상 함께 표시 (색만으로 구분하지 않음) |

- 상태 → variant 매핑은 `PaymentStatusBadge`의 `Record` 한 곳에서만 정의한다. 화면마다 색을 따로 지정하지 않는다.
- 목록(T033)·상세(T035)는 이 배지 컴포넌트를 그대로 쓰고, 대시보드 연체 카드(T073)는 같은 `warning` 토큰을 쓴다.

## 관련 파일
- 생성: `src/components/payments/payment-status-badge.tsx`, `src/components/payments/overdue-badge.tsx`, `src/components/payments/payments-toolbar.tsx`, `src/app/dashboard/payments/page.tsx`
- 수정: `src/app/globals.css`(warning·success 토큰), `src/components/ui/badge.tsx`(warning·success variant — `ui/*` 직접 수정의 의도적 예외)
- 참고: `src/components/orders/orders-toolbar.tsx`(디바운스), `src/components/orders/order-status-badge.tsx`, `src/app/dashboard/orders/page.tsx`, `src/components/ui/switch.tsx`, `src/components/ui/select.tsx`

## 착수 전 확인
- [x] `next16-docs`로 페이지 `metadata` export, nuqs 사용 클라이언트 컴포넌트를 서버 페이지에 둘 때 `Suspense` 필요 여부 확인
- [x] `shadcn` MCP로 Base UI `Select`·`Switch` 사용법(`render` 규칙) 확인

## 구현 단계
- [x] 0. 색 토큰·Badge variant 추가
  - `globals.css`의 `:root`·`.dark`에 `--warning`·`--warning-foreground`·`--success`·`--success-foreground` (oklch)
  - `@theme inline`에 `--color-warning`·`--color-warning-foreground`·`--color-success`·`--color-success-foreground` 등록
  - `badge.tsx`에 `warning`·`success` variant 추가, 기존 `destructive` 패턴을 따름 (예: `bg-warning/10 text-warning dark:bg-warning/20`)
  - 라이트·다크 모두 배경 대비 글자 4.5:1 이상. 확정한 oklch 값은 ROADMAP 진행 메모에 기록
- [x] 1. `PaymentStatusBadge({ status })` — 4상태 + unknown("알 수 없음"), variant는 위 색 약속표대로
- [x] 2. `OverdueBadge()` — `warning` variant, 텍스트 "연체" (색상만으로 구분하지 않음)
- [x] 3. `PaymentsToolbar` — 검색 Input(placeholder "제목·수령처·요청자 검색", 디바운스 300ms), 상태 Select, "연체만" Switch + Label, 새로고침 Button(`RefreshCw`, 처리 중 비활성화·회전, 성공 토스트)
- [x] 4. 조건 변경 시 `page`를 1로 초기화
- [x] 5. 모바일: 세로 배치, 데스크톱: 한 줄 (`flex-col sm:flex-row`)
- [x] 6. `src/app/dashboard/payments/page.tsx` — `metadata.title = "지급 요청"`, `PageHeader`("지급 요청", 설명), `Card` 안에 툴바 (테이블 자리는 T033)

## 완료 기준
- [x] 검색 입력 후 300ms 뒤 URL `?q=...` 반영, 상태 선택 시 `status=approved`, 연체만 켜면 `overdue=true`
- [x] 조건을 바꾸면 URL의 `page`가 제거(1로 초기화)됨
- [x] 브라우저 새로고침 후 툴바 값이 URL 값으로 복원됨
- [x] 배지 6종(요청·승인·지급완료·반려·알 수 없음·연체)이 라이트·다크 모두에서 서로 구분되고 글자 대비 4.5:1 이상 — **예외: 기존 `destructive`(반려) 라이트 3.97 미달, 사용자 결정으로 유지** (변경 요약 "남은 이슈" 참고)
- [x] `npm run lint` 통과

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: `.tsx` UI 컴포넌트 — 프로젝트는 `.ts`만 테스트. 직렬화 로직은 T030에서 검증)

**Playwright MCP (T032)** — 전제: `npm run dev`, 데모 로그인
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `browser_navigate` `/dashboard/payments` → `browser_snapshot` | 제목 "지급 요청", 검색창·상태 선택·"연체만" 스위치·새로고침 버튼 존재 |
| 2 | `browser_type` 검색창에 "acme" | 약 300ms 후 URL에 `q=acme` |
| 3 | 상태 Select에서 "승인" 선택 | URL `status=approved`, `page` 없음 |
| 4 | "연체만" 스위치 `browser_click` | URL `overdue=true`, 스위치 `checked` |
| 5 | `browser_navigate`로 같은 URL 다시 열기 | 검색어·상태·스위치가 URL 값으로 복원 |
| 6 | URL에 `?page=3` 붙여 연 뒤 상태 변경 | `page` 파라미터 제거 |
| 7 | 새로고침 버튼 클릭 | 버튼 일시 비활성화, 성공 토스트 |
| 8 | `browser_resize` 375px → `browser_take_screenshot` | 툴바 세로 배치, 가로 스크롤 없음 |
| 9 | 배지가 보이는 화면에서 테마를 다크로 전환 → `browser_take_screenshot` (라이트도 1장) | 연체(warning)·반려(destructive)·지급완료(success) 색이 서로 구분되고 글자가 읽힘 |
- [x] 콘솔 오류 0건(`browser_console_messages`), 하이드레이션 경고 없음, 375px·1280px 확인

## 변경 요약
- **생성**
  - `src/components/payments/payment-status-badge.tsx` — 상태 → variant `Record` 한 곳(요청 outline / 승인 default / 지급완료 success / 반려 destructive / 알 수 없음 secondary)
  - `src/components/payments/overdue-badge.tsx` — `warning` variant, `Clock` 아이콘 + "연체" 텍스트
  - `src/components/payments/payments-toolbar.tsx` — 검색(300ms 디바운스), 상태 Select, "연체만" Switch + Label, 새로고침 버튼(`refreshPayments`, 처리 중 비활성화·아이콘 회전, 성공/실패 토스트). 조건 변경 시 `page: null`
  - `src/app/dashboard/payments/page.tsx` — `metadata.title = "지급 요청"`, `PageHeader` + `Card` 안 툴바 (테이블 자리는 T033)
- **수정**: `src/app/globals.css`(`:root`·`.dark`에 warning·success 4개 변수, `@theme inline`에 `--color-*` 4개), `src/components/ui/badge.tsx`(`warning`·`success` variant, `destructive` 패턴)
- **결정**
  - 착수 전 확인: 로컬 Next 문서 `use-search-params.md` — 미리 렌더링되는 경로에서만 Suspense 경계가 필요. 대시보드 레이아웃이 쿠키를 읽어 요청 시 렌더링이므로 Suspense 없이 둠. `metadata` 객체 export는 `generate-metadata.md`와 동일. Select·Switch는 기존 코드(`orders-toolbar.tsx`, `examples/state/query-status.tsx`)의 Base UI 사용법을 그대로 따름 (`asChild` 없음)
  - 색 값: 계산(oklch → sRGB, WCAG) 후 브라우저 실측으로 재확인. 확정 값·대비는 ROADMAP 진행 메모 "T031 warning·success 토큰"
  - 검색창은 URL `q`가 밖에서 바뀌면(링크 이동) 입력값을 맞춤 — 주문 툴바에는 없던 처리
- **검증 (T032 Playwright, 2026-12-16)**: 데모 로그인 후 시나리오 1~9 통과
  1. 제목·검색창·상태 선택·연체만 스위치·새로고침 버튼 존재
  2. "acme" 입력 → `?q=acme`. 디바운스: 150ms 시점 URL 그대로, 500ms 시점 반영
  3·6. `?page=3`에서 "승인" 선택 → `?status=approved`(`page` 제거), 검색 입력도 `page` 제거
  4. 스위치 클릭 → `overdue=true`, `checked`. 라벨 클릭으로 끄면 `overdue`·`page` 제거
  5. `?q=한빛&status=approved&overdue=true&page=2` 직접 열기 → 검색어·상태·스위치 복원. `history.pushState`로 `?overdue=true` 이동 시 검색창이 비워짐
  7. 새로고침 → 처리 중 비활성화, "지급 요청을 새로 불러왔습니다." 토스트
  8. 375px: 세로 배치, `scrollWidth` 375(가로 스크롤 없음). 1280px: 한 줄
  9. 배지 6종을 같은 클래스로 카드 안에 임시로 그려(코드 변경 없음) 라이트·다크 스크린샷 — 서로 구분됨, 새 토큰 대비 4.5:1 이상(실측 5.20~6.74)
  - 콘솔 오류·경고 0건(하이드레이션 경고 없음). breadcrumb의 "payments" 표기는 T037에서 수정
- **남은 이슈**
  - 기존 `destructive`(반려) 배지 라이트 대비 3.97 — 완료 기준의 "배지 6종 4.5:1 이상"에 이 한 종만 미달. 앱 전체 공용 토큰이라 **사용자 결정(2026-12-16)으로 그대로 둠**
  - 실제 배지 렌더링(목록·상세)은 T034·T036에서 다시 확인
