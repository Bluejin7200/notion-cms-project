# T127: 목록 툴바에 분류 필터(URL 동기화)와 결과 건수·금액 합계를 표시한다

> Phase 9 | 관련 기능: F017 | 선행 작업: T125 | 크기: M | 상태: 완료

## 명세
- 툴바 상태 필터 옆에 분류 Select(전체 분류 / 정산금 / 용역비 / 경비 / 기타). 값은 nuqs로 URL `category`와 동기화, 바꾸면 `page` 초기화.
- 목록 위(또는 표 하단 페이지네이션 왼쪽)에 "N건 · 합계 ₩X" 한 줄. 로딩 중 스켈레톤, 오류 시 숨김. 이전 결과 유지(`keepPreviousData`) 중에는 흐리게.
- 합계 안내 툴팁: "현재 검색·필터 결과 전체 기준(페이지와 무관), 금액 없는 건은 0으로 계산".
- 모바일 375px: 툴바가 세로로 쌓이므로 Select 전체 폭.

## 관련 파일
- 수정: `src/hooks/use-payments-params.ts` — `category: parseAsStringLiteral(PAYMENT_CATEGORIES)`
- 수정: `src/lib/api/payments.ts` — `toPaymentsSearchParams`에 `category`
- 수정: `src/components/payments/payments-toolbar.tsx` — 분류 Select (기존 상태 Select 패턴 복제, `isPaymentCategory` 타입 가드)
- 수정: `src/components/payments/payments-table.tsx` — 합계 줄 (응답 `total`·`totalAmount`), 조회 조건에 `category` 전달
- 참고: `src/components/payments/payments-toolbar.tsx`(`statusOptions`·`ALL`), `src/lib/format.ts`(`formatCurrency`·`formatNumber`), `src/lib/payments/links.ts`(대시보드 링크는 변경 없음)

## 착수 전 확인
- [x] Context7: nuqs 2 `parseAsStringLiteral`에 한글 값 사용 시 URL 인코딩·`clearOnDefault`
- [x] `payments-table.tsx`에서 조회 조건 객체를 만드는 위치 확인

## 구현 단계
- [x] 1. 훅·쿼리 문자열 함수에 `category` 추가
- [x] 2. 툴바 분류 Select 추가 (`aria-label="분류 필터"`)
- [x] 3. 합계 줄 컴포넌트(같은 파일 내부 함수 또는 `payments-total.tsx`)
- [x] 4. 768px(사이드바 표시)에서 툴바 넘침 확인 (v1 T091 컨테이너 쿼리 결정 유지)

## 완료 기준
- [x] 분류 선택 → URL `?category=%EA%B2%BD%EB%B9%84`(경비) → 새로고침 후 선택 유지
- [x] 합계 줄의 건수·금액이 `GET /api/payments` 응답 `total`·`totalAmount`와 같음
- [x] 분류 "전체"로 되돌리면 URL에서 `category` 제거

## 테스트 체크리스트
**Vitest (T128)** — `npx vitest run src/lib/api/payments.test.ts`
- [x] `toPaymentsSearchParams`: `category` 있을 때 포함(한글 인코딩), 없을 때 키 없음, 다른 키 순서·값 기존과 동일
- [x] `paymentsKeys.list`가 `category`가 다른 조건을 다른 키로 구분

**Playwright MCP (T129)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard/payments` → 분류 Select "용역비" `browser_click` | URL에 `category=`, 표의 분류 열이 모두 용역비 |
| 2 | `browser_network_requests` | `GET /api/payments?...category=...` 200 |
| 3 | 합계 줄 텍스트 vs 응답 본문(`browser_evaluate` fetch) | 건수·금액 일치 |
| 4 | 페이지 2로 이동 | 합계 줄 값 변화 없음 |
| 5 | 새로고침 | 분류·합계 유지 |
| 6 | 검색어 `없는검색어` 입력 | 빈 상태, 합계 "0건 · 합계 ₩0" 또는 숨김(구현 결정 기록) |
| 7 | 375px·768px·1280px `browser_resize` | 툴바 넘침 없음 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 0건

## 변경 요약
- 수정 `src/hooks/use-payments-params.ts`: `category: parseAsStringLiteral(PAYMENT_CATEGORIES)` (기본값 없음 → 전체는 URL에서 제거, 목록 밖 값은 null)
- 수정 `src/lib/api/payments.ts`: `toPaymentsSearchParams`가 `category`를 기존 키 뒤에 추가 (값 있을 때만)
- 수정 `src/lib/payments/types.ts`: `isPaymentCategory` 타입 가드
- 수정 `src/components/payments/payments-toolbar.tsx`: 상태 Select 옆 분류 Select(`aria-label="분류 필터"`, 전체 분류/4종, 모바일 전체 폭·`sm:w-32`), 변경 시 `page` 초기화
- 신규 `src/components/payments/payments-total.tsx`: "N건 · 합계 ₩X" 한 줄 + 기준 툴팁(아이콘 버튼 레이블에도 기준 포함), 첫 응답 전 스켈레톤, `isPlaceholderData` 동안 흐리게, `aria-live="polite"`
- 수정 `src/components/payments/payments-table.tsx`: 조회 조건에 `category`, 표 위에 합계 줄, 하단 "총 N건" 문구 제거(합계 줄과 중복), `hasFilters`·"조건 초기화"·빈 상태 문구에 분류 포함. 오류 시에는 기존대로 Alert만 표시(합계 숨김)
- 수정 `src/app/dashboard/payments/page.tsx`: 설명 문구에 "분류" 추가
- 착수 전 확인: Context7(nuqs) — 2.x는 `clearOnDefault` 기본 true, 값 인코딩은 `encodeQueryValue`(한글은 퍼센트 인코딩, 실제 URL `?category=%EC%9A%A9%EC%97%AD%EB%B9%84`로 확인)
- 결정: 결과 0건일 때 합계 줄은 숨기지 않고 "0건 · 합계 ₩0" 표시 (조건이 적용됐음을 알림)
- 테스트(T128): `toPaymentsSearchParams` 3개(한글 인코딩·undefined 생략·전체 조합 끝에 추가) + 기존 테스트에 `category` 없음 확인, `paymentsKeys.list` 분류 구분 1개. 신규 4개, 전체 884개 통과, lint·tsc 통과
- 화면 검증(T129, dev·Notion 샘플 30건): ① 용역비 선택 → URL `category=%EC%9A%A9%EC%97%AD%EB%B9%84`, 표 분류 7건 모두 용역비 ② `GET /api/payments?page=1&pageSize=10&category=...` 200 ③ 합계 줄 "7건 · 합계 ₩6,620,000" = 응답 `total`·`totalAmount` ④ 전체 분류로 되돌리면 URL에서 `category` 제거, 2페이지 이동 시 "30건 · 합계 ₩95,229,000" 유지 ⑤ `?category=경비` 새로고침 → Select "경비", "10건 · 합계 ₩6,709,000" ⑥ `없는검색어` → 빈 상태 + "0건 · 합계 ₩0", "조건 초기화"가 분류까지 초기화 ⑦ 375px(Select·합계 줄 전체 폭)·768px(툴바 한 줄, 넘침 없음)·1280px 문서 가로 넘침 없음. 콘솔 오류·하이드레이션 경고 0건
- 남은 이슈: 없음 (대시보드 카드 링크의 분류 초기화는 기존 `links.ts`가 category를 넣지 않으므로 자동 충족)
