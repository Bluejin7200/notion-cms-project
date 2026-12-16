# T033: 지급 요청 목록 테이블을 목록 API와 연결해 로딩·빈 상태·오류 재시도·페이지 이동을 구현

> Phase 2 | 관련 기능: F001, F007 | 선행 작업: T025, T031 | 크기: M | 상태: 완료

## 명세
- PRD 목록 페이지: 표 컬럼 제목·수령처·금액·지급 예정일·분류·상태 (**계좌 표시 안 함**), 정렬은 서버 결과 그대로, 연체 배지·"알 수 없음" 배지, 빈 상태·오류 재시도, 행 클릭 → 상세.
- 행 클릭은 키보드 접근을 위해 제목 셀을 `Link`로 만든다.

## 관련 파일
- 생성: `src/components/payments/payments-table.tsx`
- 수정: `src/app/dashboard/payments/page.tsx`
- 참고: `src/components/orders/orders-table.tsx`(로딩/빈/오류 분기, 범위 밖 페이지 보정 `useEffect`), `src/components/common/data-pagination.tsx`, `src/components/common/empty-state.tsx`, `src/lib/format.ts`(`formatCurrency`, `formatDate`)

## 착수 전 확인
- [x] `context7`로 TanStack Query 5 `useQuery` + `placeholderData` 사용 시 `isPlaceholderData` 처리 확인

## 구현 단계
- [x] 1. `usePaymentsParams()` → `paymentsQueryOptions({ q, status, overdue, page, pageSize: 10 })` → `useQuery`
- [x] 2. 컬럼: 제목(`Link href="/dashboard/payments/{id}"`), 수령처, 금액(`formatCurrency`, null → "-"), 지급 예정일(빈 값 "-"), 분류(null → "-"), 상태(`PaymentStatusBadge` + 연체면 `OverdueBadge`)
- [x] 3. 로딩: 행 스켈레톤 10줄, 이전 데이터 표시 중에는 흐리게
- [x] 4. 빈 상태: 조건 있음 → "조건에 맞는 지급 요청이 없습니다" + 조건 초기화 버튼, 조건 없음 → "지급 요청이 없습니다"
- [x] 5. 오류: 메시지 + "다시 시도" 버튼(`refetch`)
- [x] 6. `DataPagination`으로 페이지 이동, `total`이 줄어 범위 밖이면 마지막 페이지로 보정
- [x] 7. 모바일: 테이블 가로 스크롤 허용 또는 덜 중요한 컬럼(분류) 숨김

## 완료 기준
- [x] 목업 30건 기준 1페이지 10건, 6개 컬럼, 계좌 컬럼 없음
- [x] `status=paid&overdue=true` → 빈 상태 안내
- [x] 오류 응답(개발 도구로 `/api/payments` 차단) 시 "다시 시도" 버튼 → 재요청
- [x] 제목 링크 Tab 포커스 후 Enter → 상세 이동

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: `.tsx` UI. 데이터·정렬 규칙은 T017·T026에서 검증)

**Playwright MCP (T034)** — 전제: `npm run dev`, 데모 로그인, 목업 데이터
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard/payments` → `browser_snapshot` | 테이블 헤더 6개(제목·수령처·금액·지급 예정일·분류·상태), 10행, "계좌" 헤더 없음 |
| 2 | `browser_network_requests` | `GET /api/payments?page=1&pageSize=10` 200 |
| 3 | 마지막 페이지 이동 | 예정일 빈 건이 맨 끝, 지급 예정일 "-" |
| 4 | `?overdue=true` | 모든 행에 "연체" 배지, 상태는 요청·승인만 |
| 5 | `?status=paid&overdue=true` | 빈 상태 문구 + 조건 초기화 버튼 → 클릭 시 전체 목록 |
| 6 | 상태 "알 수 없음" 건이 있는 페이지 | "알 수 없음" 배지 |
| 7 | 2페이지에서 행 제목 클릭 | `/dashboard/payments/<id>`로 이동 |
| 8 | `browser_navigate_back` | 2페이지·조건 유지 |
| 9 | `?page=99` | 마지막 페이지로 보정 |
| 10 | `browser_resize` 375px | 테이블 가로 스크롤 또는 축약 표시, 페이지네이션 사용 가능 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 없음, 375px·1280px 확인

## 변경 요약
- **생성**: `src/components/payments/payments-table.tsx` — `usePaymentsParams` → `paymentsQueryOptions({ q, status, overdue, page, pageSize: 10 })` → `useQuery`
  - 컬럼 6개(제목 `Link`·수령처·금액·지급 예정일·분류·상태), 계좌 없음. 빈 값은 "-", 제목이 비면 "(제목 없음)"
  - 상태 셀: `PaymentStatusBadge` + 연체면 `OverdueBadge`
  - 로딩 스켈레톤 10행, 이전 데이터 표시 중(`isPlaceholderData`) 흐리게
  - 빈 상태 2종: 조건 있음 → "조건에 맞는 지급 요청이 없습니다." + "조건 초기화"(q·status·overdue·page 모두 제거), 조건 없음 → "지급 요청이 없습니다."
  - 오류: Alert + "다시 시도"(`refetch`), 툴바는 그대로 보임
  - `DataPagination` + 범위 밖 페이지는 마지막 페이지로 보정(`useEffect`)
  - 모바일: 분류 컬럼 숨김(`hidden md:table-cell`), 나머지는 Table 컨테이너 가로 스크롤
- **수정**
  - `src/app/dashboard/payments/page.tsx` — 툴바 아래에 `PaymentsTable`
  - `src/lib/format.ts` — `formatIsoDate(value)` 추가 (`YYYY-MM-DD` → `2026. 11. 20.`, Date 변환 없이 시간대 비의존). `format.test.ts`에 6개 추가
- **결정**
  - 착수 전 확인: `isPlaceholderData`·`keepPreviousData`는 기존 `orders-table.tsx`와 같은 API(TanStack Query 5.104.1)라 그대로 사용
  - 지급 예정일은 `formatDate` 대신 `formatIsoDate` — `new Date("2026-11-20")`은 UTC 자정이라 미국 등에서는 하루 전으로 표시됨
  - 상세 링크 ID는 `encodeURIComponent` (Notion ID는 안전하지만 목업·향후 교체 대비)
- **검증 (T034 Playwright, 2026-12-16)**: 목업 30건, 시나리오 1~10 통과
  1. 헤더 6개, 10행, "계좌" 없음, "총 30건" / 2. `GET /api/payments?page=1&pageSize=10` 200
  3. 3페이지 마지막 2건이 예정일 빈 건("-") / 4. `?overdue=true` 4건 모두 연체 배지, 상태는 요청·승인만
  5. `?status=paid&overdue=true` 빈 상태 → "조건 초기화" 클릭 시 URL·검색창·스위치 초기화, 30건
  6. 2페이지에 "알 수 없음" 배지 / 7. 제목 링크 포커스 후 Enter → `/dashboard/payments/<id>` (상세 화면은 T035라 404)
  8. 뒤로 가기 → `?page=2`와 같은 목록 유지 / 9. `?page=99` → `?page=3`
  10. 375px: 페이지 가로 스크롤 없음, 표 컨테이너만 가로 스크롤, 분류 숨김, 페이지 이동 동작. 1280px 스크린샷으로 배지·정렬 확인
  - 오류 재시도: `/api/payments`를 500으로 막으면 오류 Alert → 차단 해제 후 "다시 시도" → 재요청, 승인 8건 표시
  - 콘솔: 하이드레이션 경고 없음. 오류는 상세 미구현 404(6건)와 일부러 막은 500(4건)만
  - 주의: 7·8번을 필터 조건(`status=requested`, `q=정산`)으로 먼저 해 봤는데, 결과가 1페이지뿐이라 `page=2`가 9번 동작으로 보정됨 → 2페이지가 실제로 있는 조건 없는 목록으로 재확인
- **남은 이슈**
  - TanStack Query 기본 재시도 3회라 오류 화면이 약 7초 뒤에 뜸 → T035 착수 시 4xx 재시도 여부 결정 (ROADMAP 진행 메모)
  - breadcrumb "payments" 표기는 T037
