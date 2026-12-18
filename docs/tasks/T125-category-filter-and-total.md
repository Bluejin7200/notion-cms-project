# T125: 목록 조회에 분류 필터와 필터 결과 금액 합계를 추가한다

> Phase 9 | 관련 기능: F017 (F001 수정) | 선행 작업: T101 | 크기: S | 상태: 대기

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
- [ ] Context7: Zod 4 `z.enum`에 `readonly` 튜플 전달, `.omit` 사용법

## 구현 단계
- [ ] 1. 스키마에 `category` 추가, `paymentsFilterSchema = paymentsQuerySchema.omit({ page: true, pageSize: true })`
- [ ] 2. `filterPayments` 분리 (입력 배열 불변 유지)
- [ ] 3. `queryPayments`가 `totalAmount` 계산 (filtered 전체 `reduce`)
- [ ] 4. 기존 테스트가 `toEqual`로 응답 전체를 비교하면 `totalAmount` 반영

## 완료 기준
- [ ] `GET /api/payments?category=경비`가 경비 건만, `total`·`totalAmount` 일치(수동 합산 비교)
- [ ] `GET /api/payments?category=없음` → 400 "올바르지 않은 분류입니다."
- [ ] 기존 목록 테스트 전체 통과

## 테스트 체크리스트
**Vitest (T126)** — `npx vitest run src/lib/validations/payments-query.test.ts src/lib/payments/query.test.ts src/app/api/payments/route.test.ts`
- [ ] 스키마: 분류 4종 통과(`it.each`), `"없음"`·빈 문자열·영문 → 실패 메시지, 생략 시 `undefined`
- [ ] 필터: 분류만 / 분류 + 상태 + 연체만 + 검색 조합 / 옵션 밖 분류 레코드는 분류 필터 시 제외·미지정 시 포함
- [ ] 합계: 2페이지 이상일 때 `totalAmount`가 현재 페이지가 아닌 전체 합 / `null` 금액 0 / 빈 결과 0 / 반려·지급완료 포함(상태 전체)
- [ ] `filterPayments`가 입력 배열을 바꾸지 않음, 정렬이 기존과 같음
- [ ] Route Handler: `category` 쿼리 전달 → 응답에 `totalAmount`, 잘못된 분류 400

**Playwright MCP** — 화면 연결은 T129
- (UI 없음: 조회 로직·API 작업)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
