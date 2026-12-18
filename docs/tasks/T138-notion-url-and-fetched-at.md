# T138: 상세 응답에 Notion 페이지 URL을, 목록·요약 응답에 캐시 조회 시각 `fetchedAt`을 추가한다

> Phase 10 | 관련 기능: F016 (F002·F009 수정) | 선행 작업: T101 | 크기: M | 상태: 대기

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
- [ ] `notion-api-docs`: 페이지 `url` 필드 (설치 SDK `node_modules/@notionhq/client/build/src/api-endpoints/common.d.ts`)
- [ ] `next16-docs`: `unstable_cache`가 객체(`{ records, fetchedAt }`)를 JSON 직렬화로 저장하는지(`Date` 대신 ISO 문자열 사용) — `node_modules/next/dist/docs/app/api-reference/functions/unstable_cache.md`

## 구현 단계
- [ ] 1. 매퍼·타입·`toDetail`에 `notionUrl` (목록·캐시 레코드 제외 확인)
- [ ] 2. 캐시 스냅샷 형태·키 v2, `fetchedAt = new Date().toISOString()`(조회 완료 후)
- [ ] 3. data.ts 함수 추가, 두 Route Handler에서 스냅샷 사용
- [ ] 4. 기존 테스트의 응답 전체 비교 갱신

## 완료 기준
- [ ] `GET /api/payments/<id>` 응답에 `notionUrl: "https://www.notion.so/..."`, `GET /api/payments` 항목에는 `notionUrl` 키 없음
- [ ] `GET /api/payments`와 `GET /api/payments/summary`의 `fetchedAt`이 같은 캐시 항목이면 같은 값, 새로고침(`POST /api/payments/refresh`) 후 더 최근 값
- [ ] 캐시 키 문자열 `payments-records-v2`

## 테스트 체크리스트
**Vitest (T139)** — `npx vitest run src/lib/notion/payment-mapper.test.ts src/lib/payments/views.test.ts src/lib/payments/cache.test.ts src/app/api/payments/route.test.ts src/app/api/payments/summary/route.test.ts`
- [ ] 매퍼: `url` https → 값, `http:`·빈 문자열·누락 → `null`
- [ ] 뷰: `toDetail`에 `notionUrl`, `toListRecord`·`toListItem` 결과 키에 `notionUrl` 없음
- [ ] 캐시: `unstable_cache` 모킹으로 키 `["payments-records-v2"]`·태그·`revalidate` 60 확인, 스냅샷 `fetchedAt`이 ISO 형식(`z.iso.datetime()` 통과), 레코드에 `notionUrl` 없음
- [ ] 목록·요약 Route Handler: 응답에 `fetchedAt`, 기존 필드 유지
- [ ] 오류 시 스냅샷 미캐시(기존 규칙 회귀)

**Playwright MCP** — 화면 연결은 T142
- (UI 없음: 데이터 계층·API 작업)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
