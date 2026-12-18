# T147: 대시보드에 연체·임박 상위 5건 미리보기를, 목록 툴바에 "7일 내" 토글을 추가한다

> Phase 10 | 관련 기능: F019 | 선행 작업: T127, T140, T145 | 크기: M | 상태: 대기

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
- [ ] Context7: nuqs `parseAsBoolean` + `clearOnDefault`(기존 `overdue`와 동일 확인)
- [ ] 표 행 전체 클릭 접근성 패턴(기존 `payments-table.tsx`) 확인

## 구현 단계
- [ ] 1. 훅·쿼리 문자열 함수에 `upcoming`
- [ ] 2. 툴바 토글 (`id="payments-upcoming-only"`, 라벨 "7일 내")
- [ ] 3. 미리보기 컴포넌트 (데스크톱은 작은 표, 모바일은 카드형 목록)
- [ ] 4. 대시보드 배치, `Stagger` 애니메이션은 기존 카드와 맞춤

## 완료 기준
- [ ] 대시보드에 연체·임박 미리보기 각 최대 5행, "전체 보기 (N건)"의 N = 응답 `preview.*.total`
- [ ] "전체 보기" → 목록 total = N
- [ ] 목록 "7일 내" 토글 → URL `upcoming=true`, 끄면 키 제거
- [ ] 0건이면 빈 상태 문구

## 테스트 체크리스트
**Vitest (T148)** — `npx vitest run src/lib/api/payments.test.ts`
- [ ] `toPaymentsSearchParams`: `upcoming` true → `upcoming=true`, false → 키 없음
- [ ] `toPaymentsExportSearchParams`: `upcoming` 포함·생략
- [ ] `paymentsKeys.list` 조건 구분, `normalizePaymentsParams` 결과 불변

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
- [ ] 콘솔 오류 0건, 하이드레이션 경고 0건

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
