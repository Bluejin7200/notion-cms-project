# T140: 상세에 "Notion에서 열기" 링크를, 목록·대시보드에 "마지막 갱신 n초 전"을 표시한다

> Phase 10 | 관련 기능: F016 | 선행 작업: T138 | 크기: S | 상태: 대기

## 명세
- **Notion에서 열기**: 상세 카드 헤더(배지 옆) 또는 하단에 `ExternalLink` 아이콘 링크 "Notion에서 열기", `target="_blank" rel="noopener noreferrer"`, `sr-only` "(새 탭에서 열림)". `notionUrl`이 `null`이면 숨김. 상태를 바꾼 뒤 Notion에서 직접 정정하라는 PRD 흐름(지급완료·반려 정정)과 연결.
- **마지막 갱신**: `LastUpdated({ fetchedAt })` — "마지막 갱신 방금 전 / n초 전 / n분 전 / n시간 전", `title`(또는 툴팁)에 KST 절대 시각(`formatKstDateTime`). 30초마다 다시 계산.
  - 하이드레이션 불일치 방지: 첫 렌더는 상대 시간 없이 자리만(또는 절대 시각), 마운트 후 `Date.now()`로 계산 (`useSyncExternalStore` 또는 `useEffect` + 상태).
  - 위치: 목록 툴바의 새로고침 버튼 옆, 대시보드 `PageHeader` 설명 아래 또는 actions 옆. 대시보드는 요약 쿼리의 `fetchedAt`, 목록은 목록 쿼리의 `fetchedAt`.
- 순수 함수 `formatRelativeTime(fetchedAt: string, now: number): string`을 `src/lib/format.ts`에 두고 테스트.

## 관련 파일
- 수정: `src/lib/format.ts` — `formatRelativeTime`
- 생성: `src/components/payments/last-updated.tsx` (`"use client"`)
- 수정: `src/components/payments/payment-detail.tsx` — Notion 링크 (`EvidenceValue` 링크 스타일 재사용)
- 수정: `src/components/payments/payments-toolbar.tsx` 또는 `payments-table.tsx` — 목록 쿼리 데이터에서 `fetchedAt` 전달 (쿼리를 가진 쪽에 배치)
- 수정: `src/app/dashboard/page.tsx`, `src/components/payments/payment-summary-cards.tsx` — 요약 `fetchedAt` 표시
- 참고: `src/lib/date-kst.ts`(T107 `formatKstDateTime`), `src/hooks/use-store-hydrated.ts`(마운트 후 렌더 패턴), `src/components/ui/tooltip`

## 착수 전 확인
- [ ] Context7: React 19 `useSyncExternalStore` 서버 스냅샷 / date-fns 4 `formatDistanceToNowStrict` + `ko` 로케일 사용 여부(직접 구현이 더 단순하면 직접)

## 구현 단계
- [ ] 1. `formatRelativeTime` (60초 미만 "n초 전", 10초 미만 "방금 전", 60분 미만 "n분 전", 그 이상 "n시간 전", 미래 시각은 "방금 전", 잘못된 문자열은 빈 문자열)
- [ ] 2. `LastUpdated` 컴포넌트 (마운트 전 빈 자리, `aria-live` 없음)
- [ ] 3. 상세 Notion 링크
- [ ] 4. 목록·대시보드 배치, 새로고침 후 값 갱신 확인

## 완료 기준
- [ ] 상세에 `href`가 `https://`로 시작하는 새 탭 링크
- [ ] 목록·대시보드에 "마지막 갱신 …" 표시, 새로고침 버튼 후 "방금 전"
- [ ] 콘솔 하이드레이션 경고 0건

## 테스트 체크리스트
**Vitest (T141)** — `npx vitest run src/lib/format.test.ts`
- [ ] 표 기반(`it.each`): 0초·9초 "방금 전", 10초·59초, 60초 "1분 전", 59분, 60분 "1시간 전", 25시간
- [ ] 미래 시각(클라이언트 시계가 느림) → "방금 전"
- [ ] 잘못된 ISO 문자열 → 빈 문자열
- [ ] 기존 `format.ts` 테스트 회귀

**Playwright MCP (T142)** — 전제: `npm run dev`, 데모 로그인, Notion 샘플
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 상세 이동 → `browser_snapshot` | "Notion에서 열기" 링크, `target=_blank`, `rel`에 `noopener` |
| 2 | 링크 `href` `browser_evaluate` | `https://`로 시작, notion 도메인 |
| 3 | 목록 → 툴바 텍스트 | "마지막 갱신 …" 표시 |
| 4 | 새로고침 버튼 클릭 → `browser_wait_for` | "방금 전" 또는 10초 미만 |
| 5 | 대시보드 | 요약 기준 "마지막 갱신 …" |
| 6 | `browser_console_messages` | 하이드레이션 경고·오류 0건, 375px·1280px 배치 정상 |

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
