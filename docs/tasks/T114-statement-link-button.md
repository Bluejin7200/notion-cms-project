# T114: 지급완료 상세 페이지에 "내역서 링크 복사" 버튼을 추가해 요청자에게 보낼 링크를 얻는다

> Phase 8 | 관련 기능: F014 | 선행 작업: T112 | 크기: S | 상태: 대기

## 명세
- 상세 페이지(`/dashboard/payments/[id]`)에서 **상태가 지급완료일 때만** 버튼 표시. 처리 버튼 영역(`PaymentActions`) 근처, 지급완료는 처리 버튼이 없으므로 같은 자리에 배치.
- 클릭 → `POST /api/payments/[id]/statement-link` → `window.location.origin + path`를 클립보드에 복사 → 토스트 "내역서 링크를 복사했습니다. (만료: YYYY-MM-DD)".
- 클립보드 실패(권한 거부·비보안 컨텍스트) → 대화상자(`ResponsiveDialog` 재사용)에 읽기 전용 입력란으로 링크 표시 + "직접 복사해 주세요" 안내.
- 오류: 422 "지급완료 건만 내역서를 발급할 수 있습니다." + 상세 재조회(상태가 바뀌었을 수 있음), 401 로그인 만료 문구, 그 외 서버 메시지·기본 문구. 처리 중 버튼 비활성화.
- 발급 시 이전 링크를 무효화하지 않음을 버튼 옆 도움말(툴팁)로 안내: "링크는 30일간 유효하며, 받은 사람은 로그인 없이 볼 수 있습니다."

## 관련 파일
- 생성: `src/lib/api/statements.ts` — `issueStatementLink(id)`(`apiPost`), `toStatementUrl(path, origin)`, `getStatementLinkErrorMessage(error)`
- 생성: `src/components/payments/statement-link-button.tsx` (`"use client"`)
- 수정: `src/components/payments/payment-detail.tsx` — `DetailBody`에서 `payment.status === "paid"`일 때 버튼 렌더
- 참고: `src/lib/api/client.ts`(`apiPost`, `isApiRequestError`), `src/lib/api/payments.ts`(`getStatusUpdateErrorMessage` 매핑 패턴, `paymentsKeys.detail`), `src/hooks/use-update-payment-status.ts`(mutation·토스트 패턴), `src/components/common/`의 `ResponsiveDialog`, `src/components/ui/tooltip`

## 착수 전 확인
- [ ] Context7: TanStack Query 5 `useMutation`, Base UI 대화상자 `render` 규칙(asChild 금지)
- [ ] `navigator.clipboard.writeText`가 `http://localhost`에서 허용되는지(보안 컨텍스트) 확인

## 구현 단계
- [ ] 1. `src/lib/api/statements.ts` 작성 (순수 함수 2개 + 호출 함수)
- [ ] 2. 버튼 컴포넌트: `useMutation` → 성공 시 클립보드 시도 → 실패 시 대화상자 상태 열기
- [ ] 3. 422면 `queryClient.invalidateQueries({ queryKey: paymentsKeys.detail(id) })`
- [ ] 4. `payment-detail.tsx`에 연결, 375px에서 버튼 전체 폭

## 완료 기준
- [ ] 지급완료 상세에만 버튼이 보이고 요청·승인·반려·알 수 없음 상세에는 없음
- [ ] 클릭 시 `POST .../statement-link` 200, 토스트 표시, 클립보드 값이 `http://localhost:3000/statements/<id>?t=` 로 시작
- [ ] 클립보드 거부 시 대화상자에 같은 링크 표시

## 테스트 체크리스트
**Vitest (T115)** — `npx vitest run src/lib/api/statements.test.ts`
- [ ] `toStatementUrl("/statements/a?t=x", "http://localhost:3000")` → 절대 주소, origin 끝 `/` 중복 없음
- [ ] `issueStatementLink`가 id를 `encodeURIComponent`해 경로 구성 (`apiPost` 모킹)
- [ ] 오류 매핑 `it.each`: 422·401·404·503(서버 메시지)·네트워크 오류(기본 문구), 422는 재조회 플래그 true

**Playwright MCP (T116)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플(쓰기 없음)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard/payments?status=paid` → 첫 행 클릭 → `browser_snapshot` | "내역서 링크 복사" 버튼 존재 |
| 2 | `/dashboard/payments?status=requested` 첫 행 상세 | 버튼 없음 |
| 3 | 1에서 버튼 클릭 → `browser_wait_for` 토스트 | "내역서 링크를 복사했습니다." 토스트, `browser_network_requests`에 `POST /api/payments/<id>/statement-link` 200 |
| 4 | `browser_evaluate`로 `navigator.clipboard.readText()` (권한 거부 시 생략) | `/statements/<id>?t=` 포함 |
| 5 | `browser_evaluate`로 `navigator.clipboard.writeText`를 reject하도록 바꾼 뒤 클릭 | 대화상자에 링크 입력란 표시 |
- [ ] 콘솔 오류 0건, 375px·1280px 확인 (`browser_resize`)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
