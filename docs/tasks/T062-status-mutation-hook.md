# T062: 상태 변경 호출 함수와 mutation 훅을 만들어 성공 시 상세 즉시 갱신·목록/요약 무효화, 실패 시 안내·재조회

> Phase 4 | 관련 기능: F003, F009 | 선행 작업: T021, T029, T060 | 크기: S | 상태: 완료 (2026-12-17)

## 명세
- PRD 사용자 여정 5: 처리 성공 → 상세 즉시 갱신, 목록·대시보드는 다음 조회 때 최신 값 (클라이언트 쿼리 무효화).
- PRD 상세: 성공/실패 토스트, "다른 곳에서 수정됨" 안내 후 최신 상태 재조회, 실패(전이 불가·충돌·Notion 오류) → 오류 안내 후 재조회.
- 오류 → 메시지 매핑은 테스트를 위해 순수 함수로 분리한다.

## 관련 파일
- 생성: `src/hooks/use-update-payment-status.ts`
- 수정: `src/lib/api/payments.ts`
- 참고: `src/components/auth/login-form.tsx`(`useMutation` 패턴), `src/lib/api/client.ts`(`ApiRequestError`)

## 착수 전 확인
- [x] `context7`로 TanStack Query 5 `useMutation`의 `onSuccess`/`onError`/`onSettled`와 `setQueryData` 확인

## 구현 단계
- [x] 1. `updatePaymentStatus(id, body: PaymentStatusRequest): Promise<PaymentDetail>` — `apiPost(`/api/payments/${encodeURIComponent(id)}/status`, body)`
- [x] 2. `getStatusUpdateErrorMessage(error: unknown): { message: string; refetch: boolean }` — 409 "다른 곳에서 수정되었습니다. 최신 내용을 불러왔습니다." / 422 "현재 상태에서는 처리할 수 없습니다." / 404 "지급 요청을 찾을 수 없습니다." / 503 서버 메시지 / 그 외 서버 메시지 또는 기본 문구, 모두 `refetch: true`
- [x] 3. `useUpdatePaymentStatus(id)`: 성공 → `setQueryData(paymentsKeys.detail(id), data)` + `invalidateQueries({ queryKey: ["payments", "list"] })`·`["payments", "summary"]` + 성공 토스트("승인했습니다" 등 동작별 문구)
- [x] 4. 실패 → `toast.error(message)` + `invalidateQueries(paymentsKeys.detail(id))`
- [x] 5. 반환: `mutate`, `isPending`

## 완료 기준
- [x] 성공 시 상세 쿼리 데이터가 응답으로 교체되고 목록·요약 쿼리가 stale 상태
- [x] `getStatusUpdateErrorMessage(new ApiRequestError("...", 409)).message`가 "다른 곳에서 수정" 문구 포함
- [x] `npx tsc --noEmit` 통과

## 테스트 체크리스트
**Vitest (T063)** — `npx vitest run src/lib/api/payments.test.ts`
- [x] `updatePaymentStatus`: `fetch` 스텁으로 URL(`/api/payments/<id>/status`, ID 인코딩)·메서드 POST·본문 JSON 확인
- [x] 오류 메시지 매핑(`it.each`): 409·422·404·503·500 `ApiRequestError`, 일반 `TypeError`(네트워크) → 기대 문구, 모두 `refetch: true`
- [x] 알 수 없는 값(`null`, 문자열) → 기본 문구
- (훅 자체는 React 환경이 필요해 단위 테스트 대상 아님 → T065 화면 검증)

**Playwright MCP** — 훅 동작은 T065에서 확인
- (UI 없음: 훅·호출 함수만 작성)

## 변경 요약
**바뀐 파일**
- `src/lib/api/payments.ts`
  - `updatePaymentStatus(id, body)`: `POST /api/payments/<인코딩된 id>/status`
  - `getStatusUpdateErrorMessage(error)`: 409·422·404·401은 고정 문구, 그 외 HTTP 오류는 서버 메시지(비면 기본 문구), 네트워크 오류·알 수 없는 값은 기본 문구. 모두 `refetch: true`
  - `STATUS_UPDATE_SUCCESS_MESSAGES`(동작별 성공 문구), `STATUS_UPDATE_ERROR_MESSAGES`, `paymentsKeys.lists`(모든 목록 쿼리 접두) 추가
- 신규 `src/hooks/use-update-payment-status.ts`: `useUpdatePaymentStatus(id)` → `{ mutate, isPending }`
  - 성공: 상세 재조회 취소 → `setQueryData(상세, 응답)` → 성공 토스트 → 목록(`paymentsKeys.lists`)·요약 무효화
  - 실패: 오류 토스트 → 상세 무효화(재조회)
- `src/lib/api/payments.test.ts`(T063): 19개 추가 — 호출 URL·POST·JSON 본문·ID 인코딩·실패 시 `ApiRequestError`, 오류 매핑 11종, 성공 문구 누락 없음, 목록·요약만 무효화되고 상세는 유지. 전체 657개 통과

**착수 전 확인 결과 (context7, TanStack Query v5)**
- `onSuccess(data, variables)`에서 `setQueryData`로 응답을 반영하고 `invalidateQueries`로 관련 쿼리를 무효화하는 방식이 공식 가이드(updates-from-mutation-responses, invalidations-from-mutations)와 같음

**결정 사항**
- 401도 `refetch: true` + "로그인이 만료되었습니다" 문구: 상세 재조회가 401로 실패하면 기존 `SessionExpiredAlert`가 상세 화면에 뜸 (Phase 2 결정 "mutation 401도 isUnauthorizedError로 처리"와 연결)
- 성공 시 `setQueryData` 전에 상세 쿼리를 `cancelQueries`: 창 포커스 등으로 진행 중이던 재조회가 처리 전 값으로 덮어쓰지 않게
- 목록·요약 무효화는 기다리지 않음(`void`): 토스트·버튼 해제를 늦추지 않고, 화면에 없는 쿼리는 stale 표시만 됨
- 목록 무효화 키를 `paymentsKeys.lists`로 상수화 (조회 조건별 목록 쿼리 전체가 대상)

**남은 이슈**
- 훅 동작(토스트·재조회·버튼 비활성화)은 React 환경이 필요해 T065 화면 검증에서 확인
