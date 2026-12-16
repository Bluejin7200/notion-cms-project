# T023: 개발용 지급 요청 목업 데이터와 서버 데이터 접근 함수를 만들어 Notion 준비 전 화면 개발을 가능하게 함

> Phase 2 | 관련 기능: F001, F002 | 선행 작업: T008, T012 | 크기: S | 상태: 완료

## 명세
- Notion 토큰·DB 공유·샘플 데이터(T006)는 외부 준비라 늦어질 수 있다. 목업으로 Phase 2의 목록·상세 화면을 먼저 완성하고 **T051에서 Notion으로 교체, T076에서 목업 제거**한다.
- Route Handler는 데이터를 오직 `src/lib/payments/data.ts`를 통해서만 얻는다 → 교체 시 이 파일 내부만 바뀐다.
- 목업 날짜는 실행일(KST 오늘) 기준 상대값으로 만들어 연체·이번 주 건이 항상 존재하게 한다.
- 분포는 T006 Notion 샘플과 같게 맞춘다.

## 관련 파일
- 생성: `src/lib/mock/payments.ts`, `src/lib/payments/data.ts`
- 참고: `src/lib/mock/orders.ts` (시드 고정 생성 방식), `src/lib/date-kst.ts`의 `addDays`

## 착수 전 확인
- [x] T002 결론의 `server-only` 사용 방법 (`data.ts`에 적용)

## 구현 단계
- [x] 1. `createMockPaymentRecords(today: string): PaymentRecord[]` — 30건 고정 목록(난수 없이 배열로 정의), 날짜는 `addDays(today, offset)`
- [x] 2. 분포: 상태 요청 10·승인 8·지급완료 7·반려 5, 연체 요청 2·승인 2, 연체 날짜 반려 1, 빈 예정일 2, 이번 주·이번 달·다음 달 건, 비마스킹 계좌 1, 증빙 `https`·`http`·`javascript:`·빈 값, `Acme Studio` 수령처, 반려 사유·메모 있는 건, 상태 `unknown` 1건
- [x] 3. `id`는 Notion 페이지 ID 형태(UUID) 고정값, `lastEditedTime`은 고정 ISO 문자열
- [x] 4. `src/lib/payments/data.ts`(`import "server-only"`): `listPaymentRecords(): Promise<PaymentRecord[]>`, `findPaymentRecord(id): Promise<PaymentRecord | null>` — 내부에서 `createMockPaymentRecords(toKstDateString(new Date()))` 사용
- [x] 5. 파일 상단 주석: "개발용 목업 — T051에서 Notion으로 교체, T076에서 삭제"

## 완료 기준
- [x] `await listPaymentRecords()`가 30건 반환
- [x] `await findPaymentRecord("없는-ID")`가 `null`
- [x] 목업 파일이 `"use client"` 파일에서 import되지 않음 (Grep)

## 테스트 체크리스트
**Vitest (T024)** — `npx vitest run src/lib/mock/payments.test.ts`
- [x] 정상: `createMockPaymentRecords("2026-11-15")` 30건, `id` 중복 없음
- [x] 결정성: 같은 `today`면 같은 결과 (`toEqual`)
- [x] 분포: 상태별 건수, `isOverdue` 4건 이상, 빈 예정일 2건, 비마스킹 계좌 1건, `javascript:` 증빙 1건, unknown 1건 존재
- [x] 상대 날짜: `today`가 월말(`2026-11-30`)이어도 날짜 문자열이 모두 유효한 `YYYY-MM-DD`
- [x] `data.ts`: `findPaymentRecord`가 존재 ID → 레코드, 없는 ID → `null` (`server-only` 모킹 필요 시 `vi.mock`)

**Playwright MCP** — 해당 없음
- (UI 없음: 데이터 소스. 화면 확인은 T034·T036)

## 변경 요약
- **생성**
  - `src/lib/mock/payments.ts` — `createMockPaymentRecords(today)`: 고정 배열 30건, 날짜만 오늘 기준 상대값. 파일 상단에 "개발용 목업 — T051에서 Notion으로 교체, T076에서 삭제"
  - `src/lib/payments/data.ts`(`import "server-only"`) — `listPaymentRecords()`·`findPaymentRecord(id)`, 내부에서 `createMockPaymentRecords(toKstDateString(new Date()))`
- **결정**
  - **상태 분포 요청 10 / 승인 8 / 지급완료 6 / 반려 5 / 알 수 없음 1**: 명세의 10·8·7·5(=30)에 unknown 1건을 더하면 31건이 되어 완료 기준(30건)과 충돌 → 필터·연체 시나리오에 가장 덜 쓰이는 지급완료를 1건 줄임 (T006 "내외" 범위)
  - 이번 주·이번 달 건은 단순 오프셋 대신 `today`·주의 마지막 날(일)·월말에 고정, 다음 달 건은 `월말 + n일` → 실행 요일·날짜와 무관하게 범위 안에 존재
  - `id`는 `2f6a1c3e-8b4d-4e2a-9c1f-<12자리 순번>` UUID 형태, `lastEditedTime`은 `2026-12-01T00:MM:00.000Z`(분 단위, T006 실측과 같은 정밀도) 고정
  - 증빙: https 다수 / http 3 / `javascript:alert(1)` 1 / 빈 값 5, 비마스킹 계좌 `국민 123456789012`(가짜 번호) 1건
- **검증**: 완료 기준 3개 충족 (`listPaymentRecords()` 30건, 없는 ID `null`, `"use client"` 파일에서 import 없음 — Grep). ESLint·`tsc --noEmit` 통과
- **남은 이슈**: 없음. Route Handler 연결은 T025·T027
- **T024 테스트 (2026-12-16)**: `src/lib/mock/payments.test.ts` 22개 통과 (전체 353개). 명세 케이스 외에 여러 `today`(월·일요일·월말·윤년)에서 이번 주·이번 달·다음 달 미지급 건 존재 확인 추가
