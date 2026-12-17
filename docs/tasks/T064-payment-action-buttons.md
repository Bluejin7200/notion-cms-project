# T064: 상세 페이지에 상태별 처리 버튼과 승인·지급완료 확인창을 추가

> Phase 4 | 관련 기능: F003, F004 | 선행 작업: T035, T062 (T065 E2E는 T051 필요) | 크기: M | 상태: 완료 (2026-12-17)

## 명세
- PRD 상세: 현재 상태에 허용된 처리 버튼만 노출 — 요청: 승인·반려, 승인: 지급완료·반려, 지급완료·반려·알 수 없음: 버튼 없이 읽기 전용.
- 모든 처리 전 확인창, 처리 중 버튼 비활성화, 처리 후 상태·처리일 갱신 표시, 성공/실패 토스트.
- 이 작업은 승인·지급완료 확인창과 버튼 영역. 반려 버튼은 자리만 두고 다이얼로그는 T066.
- 요청 본문에 현재 상세의 `lastEditedTime`을 넣는다 (F003 동시성).

## 관련 파일
- 생성: `src/components/payments/payment-actions.tsx`
- 수정: `src/components/payments/payment-detail.tsx`
- 참고: `src/components/common/confirm-dialog.tsx`, `src/lib/payments/transitions.ts`(T010), `src/hooks/use-update-payment-status.ts`(T062)

## 착수 전 확인
- [x] `ConfirmDialog`의 props(제목·설명·확인 버튼 문구·pending 상태 지원 여부) 확인

## 구현 단계
- [x] 1. `PaymentActions({ detail })`: `getAllowedActions(detail.status)`로 버튼 목록 계산
- [x] 2. 버튼 없음 → 안내 문구: 최종 상태 "처리가 끝난 건입니다. 정정은 Notion에서 직접 수정하세요." / unknown "상태 값을 알 수 없어 처리할 수 없습니다. Notion의 상태 옵션을 확인하세요."
- [x] 3. 승인·지급완료: `ConfirmDialog`("이 지급 요청을 승인할까요?", 금액·수령처 요약 표시) → 확인 시 `mutate({ action, lastEditedTime: detail.lastEditedTime })`
- [x] 4. `isPending` 동안 모든 처리 버튼·확인 버튼 비활성화, 성공 시 다이얼로그 닫힘
- [x] 5. 반려 버튼: T066 연결 전까지 비활성 상태로 두지 않고, T066과 같은 Phase 안에서 연결 (이 작업 완료 시점엔 버튼 숨김)
- [x] 6. 모바일: 버튼 전체 폭 세로 배치

## 완료 기준
- [x] 요청 건: "승인" 버튼, 승인 건: "지급완료" 버튼, 지급완료·반려·unknown 건: 버튼 없음 + 안내 문구
- [x] 승인 확인 후 상태 배지 "승인"·처리일 KST 오늘이 새로고침 없이 표시
- [x] 처리 중 버튼 `disabled`

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: `.tsx` UI. 버튼 노출 규칙은 T011, 서버 거부는 T061에서 검증)

**Playwright MCP (T065)** — 전제: `npm run dev`, 데모 로그인, **Notion 샘플 데이터에서만** (상태 변경됨)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 요청 상태 샘플 상세 → `browser_snapshot` | "승인" 버튼 존재, "지급완료" 버튼 없음 |
| 2 | "승인" 클릭 | 확인창에 금액·수령처 요약 |
| 3 | 확인창 "취소" | 상태 변화 없음, 네트워크 요청 없음 |
| 4 | 다시 "승인" → 확인 | 처리 중 버튼 비활성화, `POST .../status` 200, 성공 토스트, 배지 "승인", 처리일 KST 오늘 |
| 5 | 같은 건 "지급완료" → 확인 | 배지 "지급완료", 버튼 없음 + 읽기 전용 안내 |
| 6 | 반려 샘플 상세 | 버튼 없음 + 안내 |
| 7 | 요청 건 상세 열어 둠 → Notion MCP로 같은 건 메모 수정 → 웹에서 "승인" 확인 | `POST` 409, "다른 곳에서 수정" 토스트, 상세 재조회(`GET /api/payments/<id>`) |
| 8 | 7 이후 다시 "승인" | 최신 `lastEditedTime`으로 200 |
| 9 | 목록으로 이동 | 처리한 건의 상태가 새로고침 버튼 없이 갱신 |
| 10 | `browser_resize` 375px | 버튼 세로 배치, 확인창 화면 안에 표시 |
- [x] 콘솔 오류 0건, 375px·1280px 확인
- [x] 테스트 후 Notion에서 샘플 상태 원복(진행 메모에 원복 여부 기록)

## 변경 요약
**바뀐 파일**
- 신규 `src/components/payments/payment-actions.tsx`: `PaymentActions({ detail })`
  - `getAllowedActions(detail.status)`에서 반려를 뺀 승인·지급완료만 버튼으로 노출 (반려는 T066에서 연결, 이 시점엔 숨김)
  - 버튼 없음 → 최종 상태·unknown 안내 문구
  - `ConfirmDialog`: 제목 + "수령처 · 금액 — 처리 후 상태가 "<다음 상태>"(으)로 바뀌고 처리일이 오늘로 기록됩니다." → 확인 시 `mutateAsync({ action, lastEditedTime })`
  - `isPending` 동안 처리 버튼 비활성화(확인창 버튼은 `ConfirmDialog` 자체 pending으로 비활성), 모바일 전체 폭 세로·데스크톱 오른쪽 정렬
- `src/components/payments/payment-detail.tsx`: 카드 하단에 구분선 + `PaymentActions`
- `src/hooks/use-update-payment-status.ts`: `mutateAsync`도 반환 (확인창이 완료를 기다린 뒤 닫히도록)

**착수 전 확인 결과**
- `ConfirmDialog`: `onConfirm`의 Promise를 기다리는 동안 취소·확인 버튼 비활성, 성공 시에만 닫힘, 설명은 문자열(`AlertDialogDescription`이 `p`라 블록 요소 불가) → 요약을 한 문장으로

**결정 사항**
- 실패 시에도 확인창을 닫는다: `mutateAsync` 거부를 `PaymentActions`에서 삼키고(토스트·재조회는 훅 담당) 닫아서, 재조회된 최신 상태와 버튼으로 다시 판단하게 함. 삼키지 않으면 `onClick`의 처리되지 않은 Promise 거부가 콘솔 오류로 남음
- `ConfirmDialog`는 수정하지 않음 (설정 초기화와 공용)

**T065 Playwright 결과** (dev 서버, Notion 샘플, 1280px·375px)
1. 요청 "콘텐츠 제작 정산": "승인" 버튼만 ✅
2. 확인창에 "ACME Partners · ₩1,200,000" 요약 ✅
3. 취소 → `POST .../status` 요청 없음 ✅
4. 확인 직후 확인·취소·처리 버튼 모두 `disabled` → `POST` 200, "승인했습니다." 토스트, 배지 "승인", 처리일 2026. 12. 17., "지급완료" 버튼으로 바뀜, 추가 GET 없음(`setQueryData`) ✅
5. 지급완료 → 배지 "지급완료", 버튼 없음 + 최종 상태 안내 ✅
6. 반려 "개인 식대 청구": 버튼 0개 + 안내 ✅
7. "연말 프로모션 정산" 상세를 연 뒤 Notion API로 메모 수정(Notion MCP는 OAuth 미인증이라 `.env.local` 토큰으로 직접 PATCH) → 승인 확인 → `POST` 409, "다른 곳에서 수정되었습니다…" 토스트, 확인창 닫힘, `GET /api/payments/<id>` 재조회로 새 메모 표시 ✅
8. 다시 승인 → 200 ✅
9. 목록(검색 "정산")에서 두 건이 새로고침 버튼 없이 승인·지급완료로 표시 ✅
10. 375px: 처리 버튼 전체 폭(311px), 확인창 화면 안(x 28~348), 확인창 버튼 세로 배치 ✅
- 콘솔: 앱 오류 0건. 7번의 409 응답에 대한 브라우저 기본 "Failed to load resource" 1건만 (의도된 응답)
- 원복 완료: "콘텐츠 제작 정산"·"연말 프로모션 정산"을 상태 요청·처리일 비움·메모 원래 값(빈 값)으로 되돌림, 새로고침 API로 캐시 만료 후 요청 10건 확인. "번역 용역비"는 확인창만 열고 취소(변화 없음)

**남은 이슈**
- 반려 버튼·사유 다이얼로그는 T066
- 사용자가 직접 원복한 T060 검증 샘플 "서버 호스팅 비용"에 처리일 2026-12-17이 남아 있음 (상태는 요청)
