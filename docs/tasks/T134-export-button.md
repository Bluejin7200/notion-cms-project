# T134: 목록 툴바에 현재 조건 그대로 내려받는 "CSV 다운로드" 버튼을 추가한다

> Phase 9 | 관련 기능: F018 | 선행 작업: T127, T132 | 크기: S | 상태: 대기

## 명세
- 툴바 새로고침 버튼 옆 "CSV" 버튼(아이콘 `Download` + 텍스트). 클릭 → 현재 URL 조건(q·status·overdue·category, T147 이후 upcoming)으로 `fetch("/api/payments/export?...")` → `Blob` → `URL.createObjectURL` → 임시 `<a download>` 클릭 → URL 해제.
- 파일명: 응답 `Content-Disposition`의 `filename*`를 디코드해 사용, 실패 시 `payments.csv`.
- 일반 링크 대신 fetch를 쓰는 이유: 401·5xx 응답을 JSON 파일로 저장하지 않고 토스트로 안내하기 위해.
- 진행 중 버튼 비활성 + 스피너, 성공 토스트 "CSV 파일을 내려받았습니다. (N건)"은 생략 가능(다운로드 자체가 피드백) — 오류만 토스트. 401은 "로그인이 만료되었습니다. 다시 로그인해 주세요."
- 결과 0건이어도 헤더만 있는 CSV를 내려받음(버튼 비활성화하지 않음).

## 관련 파일
- 수정: `src/lib/api/payments.ts` — `toPaymentsExportSearchParams(filter)`(page·pageSize 제외), `downloadPaymentsCsv(filter): Promise<{ blob, fileName }>`, `parseDispositionFileName(header)`
- 생성: `src/components/payments/payments-export-button.tsx` (`"use client"`)
- 수정: `src/components/payments/payments-toolbar.tsx`
- 참고: `src/lib/api/client.ts`(`ApiRequestError` — fetch 직접 사용 시에도 같은 오류 형태로 던질 것), `src/components/payments/payments-refresh-button.tsx`(버튼·토스트 패턴), `src/hooks/use-payments-params.ts`

## 착수 전 확인
- [ ] `src/lib/api/client.ts`의 오류 본문 파싱 방식 확인 (재사용 가능한 내부 함수가 있는지)

## 구현 단계
- [ ] 1. 순수 함수 2개(`toPaymentsExportSearchParams`, `parseDispositionFileName`)와 `downloadPaymentsCsv`
- [ ] 2. 버튼 컴포넌트 (`useMutation` 또는 로컬 상태)
- [ ] 3. 툴바 배치, 375px에서 새로고침 버튼과 같은 줄

## 완료 기준
- [ ] 버튼 클릭 → 파일 `지급요청_<YYYYMMDD>.csv` 다운로드, 요청 쿼리에 현재 조건 포함·`page` 없음
- [ ] 세션 만료 상태에서 클릭 → 오류 토스트, 파일 저장 없음
- [ ] 엑셀(또는 Numbers)에서 열었을 때 한글 정상 — 사용자 확인 기록

## 테스트 체크리스트
**Vitest (T135)** — `npx vitest run src/lib/api/payments.test.ts`
- [ ] `toPaymentsExportSearchParams`: 조건별 포함/생략, `page`·`pageSize` 없음, `overdue` false 미포함
- [ ] `parseDispositionFileName`(`it.each`): `filename*=UTF-8''...` 디코드 / `filename="..."`만 / 둘 다(filename* 우선) / 헤더 없음·깨진 인코딩 → `null`
- [ ] `downloadPaymentsCsv`: `fetch` 모킹 401 → `ApiRequestError` status 401, 200 → blob·파일명

**Playwright MCP (T136)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard/payments?status=approved&category=용역비` → "CSV" `browser_click` | 다운로드 발생, 파일명 `지급요청_YYYYMMDD.csv` |
| 2 | `browser_network_requests` | `GET /api/payments/export?status=approved&category=...` 200, `page` 없음 |
| 3 | `browser_evaluate`로 같은 주소 fetch → 텍스트 첫 글자·줄 수 | BOM(`\uFEFF`), 행 수 = 목록 total + 1 |
| 4 | 다른 컨텍스트에서 쿠키 삭제 후 버튼 클릭 | 오류 토스트, 다운로드 없음 |
| 5 | 결과 0건 조건에서 클릭 | 헤더만 있는 CSV 다운로드 |
| 6 | 375px·1280px | 버튼 배치 정상 |
- [ ] 콘솔 오류 0건 (4의 401 요청 제외)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
