# T016: 지급 요청 목록의 검색·상태 필터·연체만·정렬·페이징을 순수 함수로 작성

> Phase 1 | 관련 기능: F001, F007 | 선행 작업: T014 | 크기: S | 상태: 완료

## 명세
- PRD F001: 서버가 전체 데이터를 받은 뒤 검색·필터·정렬·페이징. 검색은 제목·수령처·요청자, **NFC 정규화 + 대소문자 무시 부분 일치**. 정렬은 지급 예정일 오름차순, **예정일 빈 건은 맨 뒤**. 응답 `{ items, total, page, pageSize }`.
- PRD: "연체만"은 요청·승인 상태만 남기므로 상태 필터가 지급완료·반려와 함께 켜지면 빈 목록.
- 알 수 없는 상태 건은 상태 필터 "전체"에서만 나타난다.

## 관련 파일
- 생성: `src/lib/payments/query.ts`
- 참고: `src/lib/mock/orders.ts`의 `queryOrders(query, source)` 구조, `src/lib/payments/rules.ts`, `src/lib/payments/views.ts`

## 착수 전 확인
- (외부 API 없음)

## 구현 단계
- [x] 1. `normalizeSearchText(s) = s.normalize("NFC").toLowerCase()`
- [x] 2. `queryPayments(query: PaymentsQuery, records: PaymentRecord[], today: string): PaymentsResponse`
- [x] 3. 필터 순서: 검색어(정규화 후 `title`·`payee`·`requester` 중 하나라도 포함) → 상태 → `overdue`면 `isOverdue`
- [x] 4. 정렬: `dueDate` 오름차순, `null` 맨 뒤, 동률 시 `title` → `id` 순 (안정적인 2차 키)
- [x] 5. `(page - 1) * pageSize` 슬라이스 후 `toListItem` 적용, `total`은 필터 후 건수
- [x] 6. 입력 배열을 변경하지 않음 (복사 후 정렬)

## 완료 기준
- [x] `queryPayments({ q: "", overdue: false, page: 1, pageSize: 10 }, records, today)`가 `{ items, total, page: 1, pageSize: 10 }` 반환
- [x] 예정일 빈 건이 마지막 페이지 끝에 위치
- [x] 호출 후 원본 `records` 순서 불변

## 테스트 체크리스트
**Vitest (T017)** — `npx vitest run src/lib/payments/query.test.ts`
- [x] 검색 정규화: NFD로 분해된 "정산"(`"정산".normalize("NFD")`) 입력이 NFC 데이터와 일치
- [x] 대소문자: `"acme"`가 `Acme Studio` 수령처와 일치, 요청자 필드 검색
- [x] 검색 결과 없음 → `items: []`, `total: 0`
- [x] 상태 필터 4종 각각 해당 상태만, unknown 건은 상태 필터 시 제외·전체 시 포함
- [x] 연체만: 요청·승인 연체 건만, 반려 연체 날짜 건 제외
- [x] 조합: `status: "paid"` + `overdue: true` → 빈 목록
- [x] 정렬: 예정일 오름차순, 빈 예정일 맨 뒤, 동일 예정일은 제목순
- [x] 페이지 경계: 25건·pageSize 10 → 3페이지 5건, 범위 밖 page 4 → `items: []`, `total: 25`
- [x] 목록 항목에 `account` 키 없음

**Playwright MCP** — 해당 없음
- (UI 없음: 순수 함수. 화면 확인은 T034)

## 변경 요약
- **생성**: `src/lib/payments/query.ts` — `normalizeSearchText`, `comparePayments`, `queryPayments(query, records, today)`
- **결정**
  - 정렬 2차 키 중 제목은 `localeCompare(…, "ko")`(가나다순), 마지막 키 `id`는 단순 문자열 비교로 결과를 항상 같게 고정
  - 입력은 `readonly PaymentRecord[]`로 받고, `filter`가 만든 새 배열만 정렬해 원본을 바꾸지 않음
  - 검색어는 스키마에서 이미 trim되지만 함수 단독 호출에 대비해 한 번 더 trim
  - 상태 필터가 있으면 `unknown` 건은 비교에서 자연히 빠지고, 상태 "전체"(미지정)에서만 나타남
- **검증**: 완료 기준 3개를 임시 Vitest로 확인 후 삭제 (25건 중 빈 예정일 5건이 3페이지에만 위치, 응답 형태, 원본 순서 불변). ESLint·`tsc --noEmit` 통과
- **남은 이슈**: 없음. 정식 테스트는 T017
- **T017 테스트 (2026-12-14)**: `src/lib/payments/query.test.ts` 28개 통과
  - 체크리스트 9개 + 추가 케이스: NFD로 저장된 데이터와 NFC 검색어 일치, 검색어 앞뒤 공백, 계좌·메모는 검색 대상 아님, `rejected` + 연체만 빈 목록, 검색·상태·연체만 3중 조합, 정렬 동률 제목 → id, 입력 배열 불변, 필터 후 `total`(연체만 13건 중 3페이지), 빈 예정일 건이 마지막 페이지 끝
  - 전체 `npm test` 299개 통과, ESLint·`tsc --noEmit` 통과
