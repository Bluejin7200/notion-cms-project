# T073: 대시보드의 하드코딩 통계·최근 주문을 Notion 집계 요약 카드로 교체

> Phase 5 | 관련 기능: F005, F006, F007, F009, F011 | 선행 작업: T054, T069, T071 | 크기: M | 상태: 완료

## 명세
- PRD 대시보드 페이지: 기존 하드코딩 통계 카드를 Notion 집계로 교체. 이번 주/이번 달 금액 카드(요청·승인, 연체 중복 포함, 예정일 빈 건 제외), 상태별 건수 카드 4종, **연체 카드**(건수·금액 경고 색상, 0건이면 정상), **새로고침** 버튼, 로딩 스켈레톤, 조회 실패 시 재시도.
- 카드 클릭 → T071 링크. 금액 카드는 이동 없음.
- 현재 `src/app/dashboard/page.tsx`는 `queryOrders`를 서버에서 직접 호출 → 이 작업에서 제거해야 T076(주문 제거)이 가능.

## 관련 파일
- 생성: `src/components/payments/payment-summary-cards.tsx`
- 수정: `src/app/dashboard/page.tsx` (**수정**: 통계 카드·최근 주문 테이블 제거)
- 참고: `src/components/motion/stagger.tsx`(`Stagger immediate`), `src/components/ui/tooltip.tsx`, `src/lib/format.ts`, `src/components/motion/animated-number.tsx`

## 착수 전 확인
- [x] `shadcn` MCP로 Base UI `Tooltip` 사용법(`render` 규칙) 확인

## 구현 단계
- [x] 1. `PaymentSummaryCards`: `useQuery(paymentsSummaryQueryOptions())`
- [x] 2. 금액 카드 2개(이번 주·이번 달) — `formatCurrency`, 안내 툴팁 "요청·승인 건 기준, 연체 건 포함, 예정일 없는 건 제외"
- [x] 3. 상태 카드 4개 — `Link href={DASHBOARD_CARD_LINKS[status]}`, 카드 전체 클릭 영역, 포커스 링
- [x] 4. 연체 카드 — 건수·금액, 1건 이상이면 경고 색상(T031에서 추가한 `warning` 토큰: `border-warning`, 아이콘 `text-warning` + "연체" 텍스트, 색을 직접 지정하지 않음), 0건이면 일반 색상, `?overdue=true` 링크
- [x] 5. 로딩 스켈레톤(카드 7개), 오류 → 메시지 + "다시 시도"
- [x] 6. 새로고침 버튼(`refreshPayments`, T054) — `PageHeader` 액션 영역
- [x] 7. `src/app/dashboard/page.tsx`: `statCards`·`queryOrders`·`OrderStatusBadge`·최근 주문 테이블 제거, 설명 "지급 현황을 한눈에 확인하세요."
- [x] 8. 반응형: 1열 → `sm` 2열 → `xl` 4열, `Stagger immediate`

## 완료 기준
- [x] `/dashboard`에 카드 7종(금액 2·상태 4·연체 1)
- [x] `Grep "orders|Order" src/app/dashboard/page.tsx` 0건
- [x] 연체 0건 샘플 상태에서 연체 카드가 일반 색상

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: `.tsx` UI. 집계는 T019, API는 T070, 링크는 T072에서 검증)

**Playwright MCP (T074)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플 데이터
- [x] 사전(생략 — 현재 분포로 충분: 연체 4·이번 주 ₩6,612,000·이번 달 ₩18,639,000): 샘플 날짜 갱신: Notion 샘플의 지급 예정일은 고정값이라 시간이 지나면 연체·이번 주 분포가 어긋남 → 실행 전 Notion MCP로 T006 분포(연체 요청 2·승인 2, 이번 주·이번 달·다음 달 각 2건 이상 등)에 맞게 오늘(KST) 기준으로 다시 맞춘다 (이번 주·이번 달 금액과 연체 카드 기대값이 날짜에 따라 바뀜)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard` → `browser_snapshot` | 카드 7종, "총 매출"·"최근 주문" 없음, `/api/payments/summary` 200 |
| 2 | 각 상태 카드 값 기록 → "승인 건수" 클릭 | `/dashboard/payments?status=approved`, 상태 Select "승인", 목록 total = 카드 값 |
| 3 | 뒤로 → "연체" 카드 클릭 | `?overdue=true`, 스위치 켜짐, 상태 "전체", total = 연체 건수 |
| 4 | 금액 카드 클릭 | URL 변화 없음 |
| 5 | 금액 카드 툴팁 호버 | 중복 집계·제외 조건 안내 |
| 6 | 연체 카드 색상 | 1건 이상이면 경고 스타일 + "연체" 텍스트 |
| 7 | Notion에서 샘플 금액 수정 → 새로고침 버튼 | `POST /api/payments/refresh` 200 → 합계 갱신 |
| 8 | 네트워크 차단(`/api/payments/summary` 실패 유도) | 오류 메시지 + "다시 시도" |
| 9 | `browser_resize` 375px·1280px | 1열 ↔ 4열 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 없음, 375px·1280px 확인

## 변경 요약
**바뀐 파일**
- 신규 `src/components/payments/payment-summary-cards.tsx`: `useQuery(paymentsSummaryQueryOptions())`로 카드 7종
  - 금액 카드 2개(이번 주·이번 달, 표시 전용): `formatCurrency`, 정보 아이콘 툴팁 "요청·승인 건 기준, 연체 건 포함, 예정일 없는 건 제외. 연체 카드와 금액이 중복 집계될 수 있습니다." + 터치 기기용 짧은 안내 "요청·승인 건, 연체 포함"
  - 연체 카드(`DASHBOARD_CARD_LINKS.overdue`): 건수·금액, 1건 이상이면 `ring-2 ring-warning`·`bg-warning/5`(다크 `/10`)·아이콘과 "연체" 글자 `text-warning`, 0건이면 일반 카드 + "지급 예정일이 지난 미처리 건이 없습니다."
  - 상태 카드 4개(`DASHBOARD_CARD_LINKS[status]`): 카드 전체가 링크, `aria-label="<상태> N건, 목록 보기"`, hover 배경·`focus-visible` 링
  - 로딩: 카드 7개 스켈레톤(`aria-busy`) / 오류: Alert + "다시 시도"(401은 `SessionExpiredAlert`)
  - `unknownCount > 0`이면 "알 수 없음 N건은 상태별 건수에 포함되지 않습니다" 안내
- 신규 `src/components/payments/payments-refresh-button.tsx`: 목록 툴바의 새로고침 로직(서버 캐시 만료 → `["payments"]` 무효화 → 토스트)을 공용 컴포넌트로 분리
- `src/components/payments/payments-toolbar.tsx`: 인라인 새로고침 → `PaymentsRefreshButton` (동작 동일)
- `src/app/dashboard/page.tsx`: `statCards`·`queryOrders`·`OrderStatusBadge`·최근 주문 테이블 제거, 설명 "지급 현황을 한눈에 확인하세요.", `PageHeader` 액션에 새로고침 버튼

**착수 전 확인 결과**
- Base UI `Tooltip`: 저장소 예제(`src/examples/shadcn-ui/feedback.tsx`)와 같은 `TooltipTrigger render={<Button … />}` 규칙 사용, `TooltipProvider`는 Providers에 이미 있음 (shadcn MCP 조회는 생략)

**결정 사항**
- 배치: 한 그리드(1열 → `sm` 2열 → `xl` 4열)에 1행 금액 2 + 연체(`sm:col-span-2`), 2행 상태 4. 7장을 4열에 그대로 두면 마지막 줄이 3장으로 비어 보여 연체 카드를 2칸으로 넓힘(경고 카드가 더 눈에 띔)
- 연체 강조는 명세의 `border-warning` 대신 `ring-warning`: shadcn `Card`가 border 없이 `ring-1`로 테두리를 그려서, 같은 방식으로 굵기·색만 바꿈. 색은 warning 토큰만 사용
- 새로고침 버튼 공용화: 목록·대시보드가 같은 동작(캐시 만료 + 전체 무효화)이라 중복 제거. 토스트 문구는 기존 "지급 요청을 새로 불러왔습니다." 유지
- `AnimatedNumber`는 쓰지 않음: 뷰포트 진입 시 1회만 재생돼 새로고침 후 값이 바뀌어도 애니메이션이 없고, 금액 표기(₩·쉼표) 처리가 더해져 이득이 적음

**T074 Playwright 결과** (dev 서버, Notion 샘플, 1280·768·375px)
1. `/dashboard`: 카드 7종, "총 매출"·"최근 주문" 없음, `/api/payments/summary` 200 ✅
2. "승인 8건" 클릭 → `/dashboard/payments?status=approved`, 상태 Select "승인", 목록 total 8 ✅
3. 뒤로 → "연체 4건" 클릭 → `?overdue=true`, 스위치 켜짐, 상태 "전체 상태", total 4 ✅
4. 금액 카드 클릭 → URL `/dashboard` 그대로 ✅
5. 정보 아이콘 hover → 중복 집계·제외 조건 툴팁 (Base UI 기본 지연 후 표시) ✅
6. 연체 4건 → warning 링·배경 + "연체" 글자 warning 색 (스크린샷 확인) ✅
7. Notion API로 "번역 용역비"(12-24, 요청) 금액 640,000 → 641,000 → 화면은 캐시값 ₩18,639,000 → 새로고침 `POST /api/payments/refresh` 200 → ₩18,640,000 ✅ → 640,000으로 원복 후 새로고침해 ₩18,639,000 확인
8. `/api/payments/summary` 502 유도 → "지급 현황을 불러오지 못했습니다." + 서버 메시지 + "다시 시도" → 차단 해제 후 다시 시도로 복구 ✅
9. 375px 1열(카드 폭 343, 가로 넘침 없음), 768px 2열(연체 카드 2칸), 1280px 4열 ✅
- 목록 툴바 새로고침(공용 컴포넌트 교체 후) 정상, 성공 토스트 ✅
- 콘솔: 시나리오 8의 의도된 502 4건(자동 재시도 포함)만, 하이드레이션 경고 없음

**남은 이슈**
- 없음. 다크 모드 연체 카드 대비는 Phase 5 마무리(T075) 회귀에서 함께 확인
