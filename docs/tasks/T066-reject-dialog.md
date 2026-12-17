# T066: 반려 사유 입력 다이얼로그를 만들어 사유 필수(trim 후 1~2000자) 검증 후 반려 처리

> Phase 4 | 관련 기능: F003, F004 | 선행 작업: T064 | 크기: S | 상태: 완료 (2026-12-17)

## 명세
- PRD F004·상세: 반려 선택 시 사유 입력 필수(trim 후 1~2000자), 처리 전 확인, 처리 중 버튼 비활성화, 처리 후 반려 사유·처리일 표시.
- 서버와 같은 스키마(T010 `rejectReasonFormSchema`)를 `zodResolver`로 사용한다.
- 요청·승인 상태 모두 반려 가능 (승인 후 반려 = 지급 전 취소).

## 관련 파일
- 생성: `src/components/payments/reject-dialog.tsx`
- 수정: `src/components/payments/payment-actions.tsx`
- 참고: `src/components/common/responsive-dialog.tsx`(모바일 Drawer 전환), `src/components/form/form-textarea.tsx`, `src/components/settings/preferences-form.tsx`(RHF 패턴)

## 착수 전 확인
- [x] `form-textarea` props(`maxLength`, 설명 문구, 글자 수 표시 지원 여부) 확인

## 구현 단계
- [x] 1. `RejectDialog({ detail, open, onOpenChange })` — `ResponsiveDialog` 안에 폼
- [x] 2. `useForm({ resolver: zodResolver(rejectReasonFormSchema), defaultValues: { reason: "" } })`
- [x] 3. `FormTextarea` + 글자 수 표시(`n / 2000`, trim 기준 여부 명시)
- [x] 4. 제출 → `mutate({ action: "reject", reason, lastEditedTime })`, `isPending` 동안 제출·취소 비활성화
- [x] 5. 성공 시 다이얼로그 닫힘 + 폼 초기화, 실패 시 다이얼로그 유지(토스트는 T062 훅)
- [x] 6. `PaymentActions`에 "반려" 버튼(요청·승인 상태) 연결

## 완료 기준
- [x] 공백만 입력 후 제출 → 요청 없이 "반려 사유를 입력해 주세요." 표시
- [x] 2001자 입력 → "2000자 이하" 오류, 제출 차단
- [x] 정상 반려 후 상세에 반려 사유·처리일 표시, 버튼 사라짐

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: `.tsx` UI. 사유 검증 규칙은 T011, 서버 400은 T061에서 검증)

**Playwright MCP (T067)** — 전제: `npm run dev`, 데모 로그인, **Notion 샘플 데이터에서만**
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 승인 상태 샘플 상세 → "반려" 클릭 | 다이얼로그, 사유 입력란·글자 수 `0 / 2000` |
| 2 | 공백 3칸 입력 → 제출 | "반려 사유를 입력해 주세요.", `POST` 요청 없음 |
| 3 | `browser_evaluate`로 2001자 입력 → 제출 | "2000자 이하" 오류, 요청 없음 |
| 4 | "  지급 계좌 확인 필요  " 입력 → 제출 | 처리 중 버튼 비활성화, `POST` 200, 다이얼로그 닫힘, 성공 토스트 |
| 5 | 상세 확인 | 배지 "반려", 반려 사유 "지급 계좌 확인 필요"(trim), 처리일 KST 오늘, 버튼 없음 |
| 6 | Notion MCP로 같은 건 조회 | 반려 사유·처리일 기록됨 |
| 7 | 요청 상태 샘플에서 반려 → 취소 | 다이얼로그 닫힘, 상태 변화 없음 |
| 8 | `browser_resize` 375px → 반려 클릭 | Drawer 형태, 입력란·버튼 화면 안 |
- [x] 콘솔 오류 0건, 375px·1280px 확인
- [x] 테스트 후 샘플 원복 여부 기록

## 변경 요약
**바뀐 파일**
- 신규 `src/components/payments/reject-dialog.tsx`: `RejectDialog({ detail, open, onOpenChange, isPending, onReject })`
  - `ResponsiveDialog`(데스크톱 Dialog·모바일 Drawer) 안에 `useForm({ resolver: zodResolver(rejectReasonFormSchema) })` + `FormTextarea`
  - 설명에 수령처·금액과 "반려는 최종 상태" 안내, 글자 수 `n / 2000자 (앞뒤 공백 제외)`(`useWatch`, trim 기준)
  - 처리 중 입력·취소·제출 비활성화, 처리 중에는 닫히지 않음. 성공 시 닫고 폼 초기화, 실패 시 입력 유지한 채 열어 둠, 취소·Esc로 닫으면 초기화
- `src/components/payments/payment-actions.tsx`: 요청·승인 상태에 "반려"(outline) 버튼 + `RejectDialog` 연결. 반려는 `mutateAsync` 거부를 그대로 전파해 다이얼로그가 열린 채 유지, mutation은 다른 처리 버튼과 공유(`isPending`)
- `src/components/form/form-textarea.tsx`: `className` 전달 허용 (기존 사용처 `examples/forms/basic-form.tsx`는 영향 없음)

**착수 전 확인 결과**
- `FormTextarea`: `description`(문자열)·`placeholder`·`rows`만 받고 `maxLength`·글자 수 표시 없음 → 글자 수는 `description`으로 표시, `maxLength`는 두지 않음(붙여넣기 시 몰래 잘리는 것보다 2000자 초과 오류로 알림)

**결정 사항**
- 반려 다이얼로그 상태(`open`)와 mutation은 `PaymentActions`가 소유하고 `RejectDialog`는 `isPending`·`onReject`를 받음: 반려 처리 중에도 승인·지급완료 버튼이 함께 비활성화되도록 (명세의 `{ detail, open, onOpenChange }`에 두 props 추가)
- 확인창(승인·지급완료)과 달리 반려는 실패 시 열어 둠 (명세 5단계): 사유를 다시 입력하지 않고 재시도할 수 있게. 409로 재조회돼 상태가 최종이 되면 `PaymentActions`가 안내 문구로 바뀌면서 다이얼로그도 사라짐
- **T067에서 찾아 수정**: `Textarea`의 `field-sizing-content`로 2001자 입력 시 입력란이 끝없이 늘어나 제출·취소 버튼이 화면 밖으로 밀려 누를 수 없었음 → `FormTextarea`에 `className` 전달을 열고 반려 사유에 `max-h-48 overflow-y-auto` (수정 후 버튼 620~652px, 화면 900px 안)

**T067 Playwright 결과** (dev 서버, Notion 샘플, 1280px·375px)
1. 승인 "굿즈 제작비" → "반려" → 다이얼로그, 입력란, `0 / 2000자 (앞뒤 공백 제외)` ✅
2. 공백 3칸 제출 → "반려 사유를 입력해 주세요.", `POST` 없음 ✅
3. 2001자 → `2001 / 2000자`, "반려 사유는 2000자 이하로 입력해 주세요.", `POST` 없음, 버튼 화면 안 ✅ (수정 후 재확인)
4. "  지급 계좌 확인 필요  " 제출 → 제출·취소·입력란·바깥 처리 버튼 모두 `disabled` → `POST` 200, 다이얼로그 닫힘, "반려했습니다." ✅
5. 배지 "반려", 반려 사유 "지급 계좌 확인 필요"(trim), 처리일 2026. 12. 17., 버튼 0개 + 최종 상태 안내 ✅
6. Notion API 직접 조회(Notion MCP OAuth 미인증): 상태 반려, 반려 사유 trim 값, 처리일 `2026-12-17` ✅
7. 요청 "번역 용역비" → 반려 → 입력 후 취소 → 닫힘, 상태 요청 유지, `POST` 없음, 다시 열면 입력란 비어 있음 ✅
8. 375px: Drawer(`drawer-popup`, 화면 하단 493~812px), 입력란·버튼 화면 안, 버튼 전체 폭 세로 ✅
- 콘솔: 이번 작업 오류 0건 (세션 전체 기록에 T065의 의도된 409 네트워크 로그 1건만)
- 원복 완료: "굿즈 제작비"를 상태 승인·처리일 2026-12-09·반려 사유 비움으로 되돌림(메모는 그대로), 새로고침 API로 캐시 만료 후 승인 8건 확인

**남은 이슈**
- 없음 (Phase 4 마무리 T068에서 회귀·리뷰)
