# T138: 상세 응답에 Notion 페이지 URL을, 목록·요약 응답에 캐시 조회 시각 `fetchedAt`을 추가한다

> Phase 10 | 관련 기능: F016 (F002·F009 수정) | 선행 작업: T101 | 크기: M | 상태: 완료

## 명세
- (2026-12-18 prd-validator) 실측 추가: (a) `url` 값이 https인지와 도메인 (b) `dataSources.query` 결과 각 페이지에 `url`이 있는지 (c) 휴지통으로 옮긴 페이지를 `pages.retrieve`하면 200+`in_trash: true`인지 404인지 → T112 내역서 조회의 없는 건 처리에 반영. `fetchedAt` = Notion에서 가져와 캐시에 저장한 시각(PRD F016).
- **Notion URL**: Notion 페이지 객체의 `url` → `PaymentRecord.notionUrl: string | null`. `https:`가 아니면 `null`. `toDetail`에만 포함(`PaymentDetail.notionUrl`). `toListRecord`·`toListItem`·캐시·CSV·내역서에는 넣지 않음 (명시 선택이라 추가하지 않으면 자동 제외 — 테스트로 고정).
- **조회 시각**: 캐시 함수가 `{ records, fetchedAt }`(ISO, Notion 조회를 마친 시각)을 저장·반환. stale-while-revalidate 특성상 `fetchedAt`은 "이 데이터를 Notion에서 가져온 시각"이며 요청 시각이 아님.
  - `src/lib/payments/cache.ts`: `getCachedPaymentsSnapshot(): Promise<PaymentsSnapshot>`, 캐시 키 `["payments-records-v2"]` (형태 변경 → 이전 배포 캐시 항목과 분리, v1 리스크 표 대응)
  - `src/lib/payments/data.ts`: `listPaymentsSnapshot()` 추가, 기존 `listPaymentRecords()`는 `snapshot.records` 반환으로 유지(다른 호출처 영향 최소화)
  - `GET /api/payments`·`GET /api/payments/summary` 응답에 `fetchedAt` 추가 (`PaymentsResponse`·`PaymentsSummary` 타입)
- `[확인 필요]` `notion-api-docs`: `notionVersion "2026-03-11"`의 `PageObjectResponse.url`·`public_url` 필드 존재와 형식.

## 관련 파일
- 수정: `src/lib/notion/payment-mapper.ts` — `readNotionUrl(page)`, `toPaymentRecord`에 `notionUrl`
- 수정: `src/lib/payments/types.ts` — `PaymentRecord.notionUrl`, `PaymentListRecord`에서 `notionUrl` 제외(`Omit` 목록에 추가), `PaymentDetail.notionUrl`, `PaymentsSnapshot`, 두 응답 타입의 `fetchedAt`
- 수정: `src/lib/payments/views.ts` — `toDetail`에 `notionUrl`
- 수정: `src/lib/payments/cache.ts`, `src/lib/payments/data.ts`
- 수정: `src/app/api/payments/route.ts`, `src/app/api/payments/summary/route.ts`
- 참고: `src/lib/payments/rules.ts`(`toEvidenceLink`의 URL 검사 방식), v1 진행 메모 T049(캐시 필드 최소화·2MB)

## 착수 전 확인
- [x] `notion-api-docs`: 페이지 `url` 필드 (설치 SDK `node_modules/@notionhq/client/build/src/api-endpoints/common.d.ts`)
- [x] `next16-docs`: `unstable_cache`가 객체(`{ records, fetchedAt }`)를 JSON 직렬화로 저장하는지(`Date` 대신 ISO 문자열 사용) — `node_modules/next/dist/docs/app/api-reference/functions/unstable_cache.md`

## 구현 단계
- [x] 1. 매퍼·타입·`toDetail`에 `notionUrl` (목록·캐시 레코드 제외 확인)
- [x] 2. 캐시 스냅샷 형태·키 v2, `fetchedAt = new Date().toISOString()`(조회 완료 후)
- [x] 3. data.ts 함수 추가, 두 Route Handler에서 스냅샷 사용
- [x] 4. 기존 테스트의 응답 전체 비교 갱신

## 완료 기준
- [x] `GET /api/payments/<id>` 응답에 `notionUrl: "https://www.notion.so/..."`, `GET /api/payments` 항목에는 `notionUrl` 키 없음
- [x] `GET /api/payments`와 `GET /api/payments/summary`의 `fetchedAt`이 같은 캐시 항목이면 같은 값, 새로고침(`POST /api/payments/refresh`) 후 더 최근 값
- [x] 캐시 키 문자열 `payments-records-v2`

## 테스트 체크리스트
**Vitest (T139)** — `npx vitest run src/lib/notion/payment-mapper.test.ts src/lib/payments/views.test.ts src/lib/payments/cache.test.ts src/app/api/payments/route.test.ts src/app/api/payments/summary/route.test.ts`
- [x] 매퍼: `url` https → 값, `http:`·빈 문자열·누락 → `null`
- [x] 뷰: `toDetail`에 `notionUrl`, `toListRecord`·`toListItem` 결과 키에 `notionUrl` 없음
- [x] 캐시: `unstable_cache` 모킹으로 키 `["payments-records-v2"]`·태그·`revalidate` 60 확인, 스냅샷 `fetchedAt`이 ISO 형식(`z.iso.datetime()` 통과), 레코드에 `notionUrl` 없음
- [x] 목록·요약 Route Handler: 응답에 `fetchedAt`, 기존 필드 유지
- [x] 오류 시 스냅샷 미캐시(기존 규칙 회귀)

**Playwright MCP** — 화면 연결은 T142
- (UI 없음: 데이터 계층·API 작업)

## 변경 요약
- 수정 `src/lib/payments/types.ts`: `PaymentRecord.notionUrl`, `PaymentListRecord`의 `Omit`에 `notionUrl` 추가, `PaymentsSnapshot { records, fetchedAt }`, `WithFetchedAt<T>`
- 수정 `src/lib/notion/payment-mapper.ts`: `readNotionUrl(page)` — 페이지 메타 `url`이 https일 때만 값, 그 외·빈 값·잘못된 주소는 null. `public_url`은 쓰지 않음
- 수정 `src/lib/notion/payments-repository.ts`: `getPaymentRecord`가 `in_trash: true`면 null (휴지통 건 = 없는 건)
- 수정 `src/lib/payments/views.ts`: `toDetail`에만 `notionUrl` (목록·캐시·CSV·내역서는 명시 선택이라 자동 제외)
- 수정 `src/lib/payments/cache.ts`: `getCachedPaymentsSnapshot()`, 캐시 키 `PAYMENTS_CACHE_KEY = "payments-records-v2"`, `fetchedAt = new Date().toISOString()`(Notion 조회 완료 후)
- 수정 `src/lib/payments/data.ts`: `listPaymentsSnapshot()` 추가, `listPaymentRecords()`는 스냅샷의 records 반환(CSV 내보내기에서 사용)
- 수정 `src/app/api/payments/route.ts`·`summary/route.ts`: 응답에 `fetchedAt` (`WithFetchedAt<...>`), `src/lib/api/payments.ts` 응답 타입도 맞춤
- 착수 전 확인: SDK `PageObjectResponse`에 `url: string`·`public_url: string | null`·`in_trash: boolean`. `unstable_cache` 문서는 직렬화 방식을 명시하지 않아 `fetchedAt`을 ISO 문자열로 저장하고 JSON 왕복 동일성을 테스트로 고정
- 실측(읽기 전용): 30건 모두 `url` 있음, `https://app.notion.com/p/<id>` 형식(작업 파일 예시 `www.notion.so`와 다름). 휴지통 응답은 미실측 → `in_trash` 방어로 대체 (ROADMAP 진행 메모)
- 결정: `queryPayments`·`summarizePayments` 반환 타입은 그대로 두고 Route Handler에서 `WithFetchedAt<T>`로 `fetchedAt`을 붙임
- 테스트(T139): 신규 12개 — `readNotionUrl` 5종 + `public_url` 미사용, `toDetail` notionUrl·null, 목록 변환 notionUrl 없음, 캐시 키 v2·`fetchedAt` ISO(`z.iso.datetime()`)·조회 완료 시각·레코드에 notionUrl 없음, 휴지통 → null, `listPaymentsSnapshot`·`listPaymentRecords`. 기존 목록·요약·상세 Route Handler 테스트를 스냅샷 모킹과 `fetchedAt`·`notionUrl` 기대값으로 갱신. 전체 987개 통과, lint·tsc 통과
- dev 서버 확인: 목록 키에 `fetchedAt`, 항목에 `notionUrl` 없음, 목록·요약 `fetchedAt` 같은 값, 상세 `notionUrl` = `https://app.notion.com/p/...`, `POST /api/payments/refresh` 후 목록·요약 모두 더 최근의 같은 값, CSV 내보내기 정상
- 남은 이슈: 화면 표시(Notion에서 열기·마지막 갱신)는 T140. 휴지통 retrieve 실측은 필요 시 사용자 확인 후 샘플 1건으로
