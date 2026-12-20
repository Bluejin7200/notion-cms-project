# T125: 목록 조회에 분류 필터와 필터 결과 금액 합계를 추가한다

> Phase 9 | 관련 기능: F017 (F001 수정) | 선행 작업: T101 | 크기: S | 상태: 완료

## 명세
- 조회 조건에 `category`(선택, 값은 `PAYMENT_CATEGORIES` = 정산금·용역비·경비·기타) 추가. 옵션 밖 분류 값을 가진 레코드는 분류 필터가 켜지면 제외(v1 가정 유지).
- 응답 `PaymentsResponse`에 `totalAmount: number` 추가 = 검색·상태·연체만·분류 필터를 모두 적용한 결과 **전체**(페이지 무관) 금액 합, `null`은 0 (ROADMAP 가정 13). `total`(건수)은 기존 필드 사용.
- CSV(T132)·임박 조건(T143)이 같은 필터를 쓰도록 `queryPayments`에서 필터·정렬을 `filterPayments(query, records, today): PaymentListRecord[]`(정렬 포함)로 분리하고 `queryPayments`가 이를 호출.
- `filterPayments`의 입력 타입은 페이지 필드가 없는 `PaymentsFilter`(= `Omit<PaymentsQuery, "page" | "pageSize">`).

## 관련 파일
- 수정: `src/lib/validations/payments-query.ts` — `category: z.enum(PAYMENT_CATEGORIES, { error: "올바르지 않은 분류입니다." }).optional()`, `paymentsFilterSchema`(페이지 제외) 내보내기
- 수정: `src/lib/payments/query.ts` — `filterPayments` 분리, `totalAmount` 계산
- 수정: `src/lib/payments/types.ts` — `PaymentsResponse.totalAmount`
- 확인: `src/app/api/payments/route.ts` (스키마·`queryPayments`만 쓰므로 코드 변경 없을 가능성, 주석의 쿼리 예시 갱신)
- 참고: `src/lib/payments/query.ts`(`matchesKeyword`·`comparePayments`), `src/lib/payments/types.ts`(`PAYMENT_CATEGORIES`)

## 착수 전 확인
- [x] Context7: Zod 4 `z.enum`에 `readonly` 튜플 전달, `.omit` 사용법

## 구현 단계
- [x] 1. 스키마에 `category` 추가, `paymentsFilterSchema = paymentsQuerySchema.omit({ page: true, pageSize: true })`
- [x] 2. `filterPayments` 분리 (입력 배열 불변 유지)
- [x] 3. `queryPayments`가 `totalAmount` 계산 (filtered 전체 `reduce`)
- [x] 4. 기존 테스트가 `toEqual`로 응답 전체를 비교하면 `totalAmount` 반영

## 완료 기준
- [x] `GET /api/payments?category=경비`가 경비 건만, `total`·`totalAmount` 일치(수동 합산 비교)
- [x] `GET /api/payments?category=없음` → 400 "올바르지 않은 분류입니다."
- [x] 기존 목록 테스트 전체 통과

## 테스트 체크리스트
**Vitest (T126)** — `npx vitest run src/lib/validations/payments-query.test.ts src/lib/payments/query.test.ts src/app/api/payments/route.test.ts`
- [x] 스키마: 분류 4종 통과(`it.each`), `"없음"`·빈 문자열·영문 → 실패 메시지, 생략 시 `undefined`
- [x] 필터: 분류만 / 분류 + 상태 + 연체만 + 검색 조합 / 옵션 밖 분류 레코드는 분류 필터 시 제외·미지정 시 포함
- [x] 합계: 2페이지 이상일 때 `totalAmount`가 현재 페이지가 아닌 전체 합 / `null` 금액 0 / 빈 결과 0 / 반려·지급완료 포함(상태 전체)
- [x] `filterPayments`가 입력 배열을 바꾸지 않음, 정렬이 기존과 같음
- [x] Route Handler: `category` 쿼리 전달 → 응답에 `totalAmount`, 잘못된 분류 400

**Playwright MCP** — 화면 연결은 T129
- (UI 없음: 조회 로직·API 작업)

## 변경 요약
- 수정 `src/lib/validations/payments-query.ts`: `category: z.enum(PAYMENT_CATEGORIES, { error: "올바르지 않은 분류입니다." }).optional()`, `paymentsFilterSchema`(= `.omit({ page, pageSize })`)·`PaymentsFilter` 타입 추가
- 수정 `src/lib/payments/query.ts`: `filterPayments(filter, records, today)`(검색·상태·연체만·분류 + 정렬, 새 배열 반환)와 `sumAmount(records)`(null은 0) 분리. `queryPayments`는 `{ page, pageSize, ...filter }`로 받아 `filterPayments` 호출 후 `totalAmount` 추가
- 수정 `src/lib/payments/types.ts`: `PaymentsResponse.totalAmount` (필터 결과 전체 합)
- 수정 `src/app/api/payments/route.ts`: 주석의 쿼리·응답 예시만 갱신 (코드 변경 없음)
- 착수 전 확인: Zod 4 `z.enum`의 readonly 튜플은 기존 `PAYMENT_STATUSES`와 같은 패턴, `.omit`은 설치된 `zod/v4` 타입 정의로 확인 (Context7 생략)
- 결정: 분류가 빈 건(`null`)도 옵션 밖 값과 같이 분류를 고르면 제외
- 테스트(T126): 신규 21개 — 스키마 8개(4종 통과·`없음`/빈 문자열/영문 실패·생략 undefined) + `paymentsFilterSchema` 1개, 조회 10개(분류만·조합·옵션 밖/빈 분류, 합계가 페이지 무관·null 0·빈 결과 0·상태 전체 포함·`sumAmount`, `filterPayments` 불변·정렬 동일·페이지 없이 호출), Route 2개(분류 전달·합계, 잘못된 분류 400) + 기존 3개를 `totalAmount`에 맞게 수정. 3개 파일 105개, 전체 880개 통과, lint·tsc 통과
- 수동 확인(dev, Notion 샘플 30건): 전체 합 95,229,000원 = 항목 직접 합. 분류별 정산금 9건 79,050,000 / 용역비 7건 6,620,000 / 경비 10건 6,709,000 / 기타 4건 2,850,000 모두 직접 합산과 일치, `pageSize=2`에서도 합계 동일, `category=없음` → 400
- 남은 이슈: 클라이언트 `toPaymentsSearchParams`·툴바 연결은 T127
