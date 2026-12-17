# T071: 대시보드 카드 → 목록 조건 링크 빌더를 목록 URL 파라미터와 같은 규칙으로 작성

> Phase 5 | 관련 기능: F006, F007 | 선행 작업: T008, T029 | 크기: S | 상태: 완료

## 명세
- PRD "대시보드 카드 → 목록 조건": 요청/승인/지급완료/반려 건수 → 상태 = 해당 상태, 연체 → 연체만 켜짐·상태 전체, 이번 주/이번 달 금액 → 이동 없음.
- 링크 쿼리 키·값은 `use-payments-params.ts`(T029)와 일치해야 목록 툴바가 그 상태로 열린다.

## 관련 파일
- 생성: `src/lib/payments/links.ts`
- 참고: `src/hooks/use-payments-params.ts`, `src/lib/api/payments.ts`의 `toPaymentsSearchParams`

## 착수 전 확인
- [x] nuqs `parseAsBoolean`의 직렬화 값(`true`) 확인 (T029와 동일)

## 구현 단계
- [x] 1. `PAYMENTS_LIST_PATH = "/dashboard/payments"`
- [x] 2. `buildPaymentsHref({ status?, overdue? }): string` — `status`만 → `?status=<code>`, `overdue: true` → `?overdue=true`(status 없음), 인수 없음 → 경로만
- [x] 3. `page`는 넣지 않음 (기본 1)
- [x] 4. `DASHBOARD_CARD_LINKS` 상수: 상태 4종·연체 카드별 href

## 완료 기준
- [x] `buildPaymentsHref({ status: "requested" })` = `/dashboard/payments?status=requested`
- [x] `buildPaymentsHref({ overdue: true })` = `/dashboard/payments?overdue=true`
- [ ] 생성된 링크로 목록을 열면 툴바가 같은 상태로 표시 (T074에서 확인 — 단위 테스트에서 nuqs 파서로 선확인)

## 테스트 체크리스트
**Vitest (T072)** — `npx vitest run src/lib/payments/links.test.ts`
- [x] 표 기반(`it.each`): 4개 상태 → 각 `?status=<code>`
- [x] 연체: `{ overdue: true }` → `?overdue=true`, `status` 파라미터 없음
- [x] 경계값: 인수 없음·`{ overdue: false }` → `/dashboard/payments`
- [x] 일관성: `buildPaymentsHref`의 쿼리 문자열을 `paymentsQuerySchema`로 파싱하면 같은 조건 (`status`·`overdue`)

**Playwright MCP** — 카드 이동은 T074
- (UI 없음: 순수 함수)

## 변경 요약
**바뀐 파일**
- 신규 `src/lib/payments/links.ts`(공용 순수): `PAYMENTS_LIST_PATH`, `buildPaymentsHref({ status?, overdue? })`, `DASHBOARD_CARD_LINKS`(requested·approved·paid·rejected·overdue)
- 신규 `src/lib/payments/links.test.ts` (T072, 24개): 4개 상태 / 연체(status 없음) / 인수 없음·빈 객체·`overdue: false` → 경로만 / page 없음 / 카드 주소 표 / 일관성 2종(`paymentsQuerySchema` 파싱, nuqs `createLoader` 파싱 — 상태별·연체·상태+연체·조건 없음)

**착수 전 확인 결과**
- nuqs 2.10.1 `parseAsBoolean`은 `serialize: String` → `true`는 `"true"`, 기본값 false는 clearOnDefault로 URL에서 빠짐. 링크도 켜질 때만 `overdue=true`

**결정 사항**
- `DASHBOARD_CARD_LINKS`는 키를 직접 나열(`Object.fromEntries` + 타입 단언 대신): `Record<PaymentStatus | "overdue", string>` 타입이 키 누락을 잡아 줌
- 툴바와의 일관성은 nuqs `createLoader`(`nuqs/server`)로 같은 파서를 만들어 검사. `use-payments-params.ts`는 `"use client"` 훅이라 테스트에서 파서 정의를 복제함

**남은 이슈**
- 테스트의 nuqs 파서 정의가 훅과 중복 → 훅 파서가 바뀌면 테스트도 함께 고쳐야 함. 필요하면 파서 객체를 공용 모듈로 분리(이번 범위 밖)
- 실제 카드 클릭 → 툴바 표시는 T074에서 확인
