# T047: Notion 지급 요청 전체 조회(커서 반복·상한)와 단건 조회 저장소를 작성

> Phase 3 | 관련 기능: F001, F002, F009 | 선행 작업: T041, T043 | 크기: M | 상태: 완료

## 명세
- PRD F001: 서버가 Notion 전체를 조회(100건 단위 커서 반복). 데이터 규모 수천 건 이하, **상한 10,000건**.
- 상한 초과 시 정책은 미확정 → 기본 가정 "상한까지 반환 + 서버 경고 로그", **착수 시 사용자 확인** `[확인 필요]`.
- 요청 속도 제한(평균 초당 약 3회로 알려짐 `[확인 필요]`) → 순차 요청, 429 시 백오프 재시도(SDK가 자동 재시도하면 SDK 설정만 사용, T003 결론).
- 상세는 캐시 없이 `pages.retrieve`. 다른 data source의 페이지 ID 검증(parent 검증)은 PRD 백로그(보안 강화)이므로 하지 않는다.

## 관련 파일
- 생성: `src/lib/notion/payments-repository.ts`
- 참고: `src/lib/notion/client.ts`(T041), `src/lib/notion/payment-mapper.ts`(T043)

## 착수 전 확인
- [x] T003 결론: 재시도는 **SDK 자동 재시도 설정만 사용**(429·529 자동, `Retry-After` 존중) → 직접 백오프 구현하지 않음. 요청은 순차로
- [x] T003 결론: `dataSources.query` 커서 반복(`page_size: 100`), 응답 `request_status.type === "incomplete"`이면 10,000건에서 잘린 것 → 이것으로 상한 초과를 감지해 경고 로그. `collectPaginatedAPI`는 이 값을 보지 않으므로 직접 반복문 작성
- [x] `notion-api-docs`로 `dataSources.query` 파라미터·응답, `pages.retrieve` 응답 타입, SDK 재시도 동작 확인
- [x] 10,000건 초과 정책을 사용자와 확정해 ROADMAP 진행 메모 T047 항목 갱신 — T002 결과 캐시 항목 2MB 상한(목록·집계용 필드만 약 8,000건)도 함께 고려

## 구현 단계
- [x] 1. `import "server-only"`, `MAX_RECORDS = 10_000`, `PAGE_SIZE = 100`
- [x] 2. `queryAllPaymentRecords(): Promise<PaymentRecord[]>` — `do { dataSources.query({ data_source_id, page_size: 100, start_cursor }) } while (has_more && next_cursor && 수집 < MAX)`
- [x] 3. 응답 결과 중 전체 페이지만(`isFullPage`) `toPaymentRecord`로 변환
- [x] 4. 상한 도달 시 중단 + `console.warn("[notion] 지급 요청이 10,000건을 넘어 일부만 조회했습니다.")`
- [x] 5. 429 재시도: SDK 미지원 시 최대 3회, `Retry-After` 또는 지수 백오프(1s·2s·4s), 초과 시 오류 전파 (`sleep`은 주입 가능하게 해 테스트에서 즉시 처리)
- [x] 6. `getPaymentRecord(id): Promise<PaymentRecord | null>` — `pages.retrieve({ page_id })`, `object_not_found` → `null`, 그 외 오류는 전파
- [x] 7. 쓰기 함수 자리(`updatePaymentPage`)는 T058에서 추가

## 완료 기준
- [x] SDK 모킹 250건(3회 응답) → 250건 반환, `query` 3회 호출, 두 번째부터 `start_cursor` 전달
- [x] 개발 서버에서 Notion 샘플 약 30건이 `PaymentRecord`로 변환됨 (임시 로그로 확인, 커밋하지 않음)
- [x] 없는 ID → `null`

## 테스트 체크리스트
**Vitest (T048)** — `npx vitest run src/lib/notion/payments-repository.test.ts`
- [x] 준비: `vi.mock("@/lib/notion/client")`로 `dataSources.query`·`pages.retrieve` 모킹, `server-only` 모킹
- [x] 페이지네이션: 100+100+50 → 250건, 커서 순서 검증
- [x] 종료: `has_more: false` 즉시 종료, 결과 0건 → 빈 배열
- [x] 상한: 매 응답 100건 + `has_more: true` 무한 → 10,000건에서 중단, `query` 100회, 경고 로그 1회
- [x] 부분 응답(`object: "page"`이지만 properties 없음) 제외
- [x] 429 재시도: 1회 429 후 성공 → 결과 정상, 재시도 1회 / 4회 연속 429 → 오류 전파 (재시도 상한)
- [x] 오류 전파: 401·404(전체 조회)·5xx → 그대로 throw (매핑은 Route Handler에서)
- [x] 단건: 존재 → 레코드, `object_not_found` → `null`, `restricted_resource` → throw

**Playwright MCP** — 실제 연동은 T053에서 확인
- (UI 없음: 저장소)

## 변경 요약
- 생성: `src/lib/notion/payments-repository.ts`(server-only), `src/lib/notion/payments-repository.test.ts`(T048, 20개, 전체 546개 통과)
- `queryAllPaymentRecords()`: `dataSources.query` 100건씩 순차 반복, `isFullPage`인 결과만 `toPaymentRecord`로 변환, 정렬은 앱(query.ts)에서
- 상한 정책(사용자 확정 2026-12-17): 10,000건까지만 반환 + `console.warn` 1회. 감지 조건은 Notion `request_status.type === "incomplete"` 또는 직접 반복에서 조회 건수 10,000 도달 후에도 커서가 남은 경우
- 429·5xx 재시도: 설치 SDK가 자동 재시도(기본 2회, `Retry-After` 존중)하므로 단계 5의 직접 백오프는 만들지 않음(T003 결론). 재시도가 끝난 뒤의 오류는 그대로 전파되며, 테스트는 "429 오류가 그대로 throw되는지"로 바꿔 검증
- `getPaymentRecord(id)`: `pages.retrieve`, `object_not_found`·부분 응답 → `null`, 그 밖의 오류(403·400 등)는 전파
- 실제 Notion 샘플 확인(임시 테스트 파일, 커밋 안 함): 30건 변환(요청 10·승인 8·지급완료 7·반려 5), 단건 조회 일치, 없는 ID → `null`
- 남은 이슈: 캐시 항목 2MB 상한(약 8,000건) 대응은 T049에서 결정
