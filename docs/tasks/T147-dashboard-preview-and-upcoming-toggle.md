# T147: 대시보드에 연체·임박 상위 5건 미리보기를, 목록 툴바에 "7일 내" 토글을 추가한다

> Phase 10 | 관련 기능: F019 | 선행 작업: T127, T140, T145 | 크기: M | 상태: 완료

## 명세
- **대시보드 미리보기**: 요약 카드 아래 2열(모바일 1열) 카드 2장 — "연체"(warning 강조, v1 색 약속표) · "7일 내 지급 예정".
  - 각 행: 제목, 수령처, 금액, 지급 예정일, 상태 배지(연체 행은 `OverdueBadge`). 행 클릭 → 상세(`/dashboard/payments/<id>`).
  - 헤더 오른쪽 "전체 보기 (N건)" → 연체 `buildPaymentsHref({ overdue: true })`, 임박 `buildPaymentsHref({ upcoming: true })`.
  - 빈 상태: "연체된 지급 요청이 없습니다." / "7일 안에 지급할 요청이 없습니다." (`EmptyState` 축약 또는 한 줄 문구).
  - 같은 요약 쿼리(`paymentsSummaryQueryOptions`) 사용 → 로딩·오류는 요약 카드와 같은 상태 공유(중복 오류 안내 없이 카드 쪽에서 한 번).
- **목록 토글**: 툴바 "연체만" 옆 "7일 내" `Switch`, nuqs `upcoming` 불리언(기본 false·`clearOnDefault`), 켜면 `page` 초기화. API에는 true일 때만 전송.
- CSV 버튼(T134)의 내보내기 조건에도 `upcoming` 포함.

## 관련 파일
- 생성: `src/components/payments/payment-preview-lists.tsx` (`"use client"`)
- 수정: `src/app/dashboard/page.tsx`
- 수정: `src/hooks/use-payments-params.ts` — `upcoming: parseAsBoolean.withDefault(false)`
- 수정: `src/lib/api/payments.ts` — `toPaymentsSearchParams`·`toPaymentsExportSearchParams`에 `upcoming`
- 수정: `src/components/payments/payments-toolbar.tsx` — 토글
- 참고: `src/components/payments/payment-summary-cards.tsx`(`CardLink`·warning 스타일·스켈레톤), `src/components/payments/payments-table.tsx`(행 링크·배지), `src/components/payments/overdue-badge.tsx`, `src/components/common/empty-state.tsx`, `src/lib/payments/links.ts`(T143)

## 착수 전 확인
- [x] Context7: nuqs `parseAsBoolean` + `clearOnDefault`(기존 `overdue`와 동일 확인)
- [x] 표 행 전체 클릭 접근성 패턴(기존 `payments-table.tsx`) 확인

## 구현 단계
- [x] 1. 훅·쿼리 문자열 함수에 `upcoming`
- [x] 2. 툴바 토글 (`id="payments-upcoming-only"`, 라벨 "7일 내")
- [x] 3. 미리보기 컴포넌트 (데스크톱은 작은 표, 모바일은 카드형 목록)
- [x] 4. 대시보드 배치, `Stagger` 애니메이션은 기존 카드와 맞춤

## 완료 기준
- [x] 대시보드에 연체·임박 미리보기 각 최대 5행, "전체 보기 (N건)"의 N = 응답 `preview.*.total`
- [x] "전체 보기" → 목록 total = N
- [x] 목록 "7일 내" 토글 → URL `upcoming=true`, 끄면 키 제거
- [x] 0건이면 빈 상태 문구

## 테스트 체크리스트
**Vitest (T148)** — `npx vitest run src/lib/api/payments.test.ts`
- [x] `toPaymentsSearchParams`: `upcoming` true → `upcoming=true`, false → 키 없음
- [x] `toPaymentsExportSearchParams`: `upcoming` 포함·생략
- [x] `paymentsKeys.list` 조건 구분, `normalizePaymentsParams` 결과 불변

**Playwright MCP (T149)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플(쓰기 없음)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard` → `browser_snapshot` | 연체·7일 내 미리보기 카드, 각 행 ≤ 5 |
| 2 | 연체 미리보기 첫 행 클릭 | 해당 상세로 이동, 연체 배지 |
| 3 | 연체 "전체 보기" | `/dashboard/payments?overdue=true`, 목록 total = 카드의 N |
| 4 | 대시보드 → 임박 "전체 보기" | `?upcoming=true`, 툴바 "7일 내" 켜짐, total = N |
| 5 | 목록에서 "7일 내" 끄기 | URL에서 `upcoming` 제거, 전체 목록 |
| 6 | "연체만"과 "7일 내" 동시 켜기 | 빈 상태 |
| 7 | 7일 내 켠 상태에서 CSV | 요청 쿼리에 `upcoming=true` |
| 8 | 375px·768px·1280px | 미리보기 1열/2열 전환, 넘침 없음 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 0건

## 변경 요약
- 신규 `src/components/payments/payment-preview-lists.tsx`: `PaymentPreviewLists` — 요약 쿼리(`paymentsSummaryQueryOptions`)의 `preview`를 읽어 "연체"·"7일 내 지급 예정" 카드 2장. 행 전체가 상세 링크(제목·수령처 / 금액·예정일 / 상태·연체 배지), 헤더 "전체 보기 (N건)" → `buildPaymentsHref({ overdue|upcoming: true })`, 0건 문구, 로딩 스켈레톤(5행), 오류 시 렌더링 안 함(요약 카드가 한 번 안내). 연체가 있으면 `ring-warning` 강조
- 수정 `src/app/dashboard/page.tsx`: 요약 카드 아래 배치
- 수정 `src/components/payments/payments-toolbar.tsx`: "연체만" 옆 "7일 내" Switch(`payments-upcoming-only`), 켜고 끌 때 page 초기화. 두 토글을 한 묶음으로 감싸 모바일에서도 한 줄
- 수정 `src/components/payments/payments-table.tsx`: 빈 상태 안내 문구에 "7일 내"
- 구현 단계 1(훅·쿼리 문자열 `upcoming`)과 CSV 버튼 전달은 T143에서 함께 반영됨
- 결정: 미리보기는 표 대신 반응형 목록 하나로(모바일에서는 배지를 수령처 아래, sm부터 오른쪽 열). 2열 전환은 `lg`(1024px) — 768px은 사이드바 때문에 본문이 좁아 1열이 읽기 좋음. 애니메이션은 요약 카드와 같은 `Stagger immediate`
- 착수 전 확인: nuqs `upcoming`은 기존 `overdue`와 같은 `parseAsBoolean.withDefault(false)`(기본값이면 URL에서 제거)로 T143에서 이미 반영, Context7 재조회 생략. 행 링크는 목록 표처럼 키보드 포커스 가능한 `<a>`
- 테스트(T148): `src/lib/api/payments.test.ts` 신규 4개 — 내보내기 `upcoming` 포함·생략, 목록 키 구분, `normalizePaymentsParams`가 q·page만 다룸(목록 `upcoming` 파라미터 2종은 T144에서 추가). 전체 1059개, lint·tsc 통과
- 화면 검증(T149, dev·Notion 샘플): Playwright MCP 브라우저 프로필이 이전 MCP 인스턴스의 Chrome에 잠겨 있어(그 프로세스는 종료하지 않음) 같은 Playwright 라이브러리로 임시 브라우저를 띄워 실행. ① 연체 5행·임박 1행, "전체 보기 (8건)"·"(1건)" = API total ② 연체 첫 행 → 같은 제목 상세, 연체 배지 ③ `?overdue=true` 목록 8건 ④ `?upcoming=true`, 토글 켜짐, 1건 ⑤ 토글 끄기 → URL에서 제거, 30건 ⑥ 연체만+7일 내 → 0건 빈 상태 ⑦ CSV 요청 `/api/payments/export?upcoming=true` ⑧ 375·768px 1열, 1280px 2열, 가로 넘침 없음. 콘솔 오류·경고(하이드레이션 포함) 0건. 토글 한 줄 배치 375·1280px 확인
- 남은 이슈: 없음
