# T037: 사이드바 "주문" 메뉴를 "지급 요청"으로 바꾸고 상세 breadcrumb에 ID 대신 "상세"를 표시

> Phase 2 | 관련 기능: F011 | 선행 작업: T033, T035 | 크기: S | 상태: 완료

## 명세
- PRD 메뉴 구조: 대시보드 사이드바 "💸 지급 요청 (기존 '주문' 메뉴 대체)". 상세는 별도 메뉴 없음.
- `siteConfig.dashboardNav`는 사이드바·커맨드 팔레트·breadcrumb 공용 → 한 곳만 수정하면 세 곳에 반영 (**수정**).
- 현재 `dashboard-header.tsx`의 `useBreadcrumbs`는 `dashboardNav`에 없는 세그먼트를 원문 그대로 표시 → 상세 페이지에서 Notion 페이지 ID가 노출된다 (PRD↔코드 불일치, 진행 메모).
- 테스트를 위해 breadcrumb 계산을 순수 함수 `src/lib/breadcrumbs.ts`로 분리한다.
- 주문 페이지(`/dashboard/orders`)는 메뉴에서만 빠지고 파일은 T076에서 제거한다.

## 관련 파일
- 생성: `src/lib/breadcrumbs.ts`
- 수정: `src/config/site.ts`, `src/components/layout/dashboard-header.tsx`
- 참고: `src/components/layout/app-sidebar.tsx`, `src/components/layout/command-menu.tsx`

## 착수 전 확인
- [x] `lucide-react`에 `Banknote` 아이콘 존재 확인 (`node_modules/lucide-react`)

## 구현 단계
- [x] 1. `dashboardNav`의 `{ title: "주문", href: "/dashboard/orders", icon: ShoppingCart }` → `{ title: "지급 요청", href: "/dashboard/payments", icon: Banknote }`
- [x] 2. `buildBreadcrumbs(pathname, navItems, dynamicLabels)` — 메뉴에 있는 경로는 메뉴 제목, `/dashboard/payments/<id>` 패턴은 "상세", 그 외는 세그먼트 원문
- [x] 3. `dashboard-header.tsx`의 `useBreadcrumbs`가 `buildBreadcrumbs(usePathname(), siteConfig.dashboardNav, ...)` 호출
- [x] 4. 커맨드 팔레트에 "지급 요청" 항목이 나타나는지 확인 (코드 변경 없이 반영되어야 함)

## 완료 기준
- [x] 사이드바·커맨드 팔레트에 "지급 요청", "주문" 없음
- [x] `buildBreadcrumbs("/dashboard/payments/abc", nav)`의 제목 목록 = `["대시보드", "지급 요청", "상세"]`
- [x] `/dashboard/settings` breadcrumb은 기존과 동일

## 테스트 체크리스트
**Vitest (T038)** — `npx vitest run src/lib/breadcrumbs.test.ts`
- [x] 정상: `/dashboard` → `["대시보드"]`, `/dashboard/payments` → `["대시보드", "지급 요청"]`
- [x] 상세: `/dashboard/payments/0f1e…` (UUID) → 마지막 항목 "상세", `href`는 전체 경로
- [x] 경계값: 끝 슬래시 `/dashboard/payments/`, 루트 `/` → 빈 배열
- [x] 알 수 없는 세그먼트: `/dashboard/unknown` → 원문 "unknown"
- [x] 각 항목 `href` 누적 경로 정확성

**Playwright MCP (T039)** — 전제: `npm run dev`, 데모 로그인
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/dashboard` → `browser_snapshot` | 사이드바 "대시보드 / 지급 요청 / 설정", "주문" 없음 |
| 2 | 사이드바 "지급 요청" 클릭 | `/dashboard/payments`, 메뉴 활성 표시 |
| 3 | 행 클릭해 상세 이동 | breadcrumb "대시보드 / 지급 요청 / 상세", ID 문자열 없음 |
| 4 | breadcrumb "지급 요청" 클릭 | `/dashboard/payments` 이동 |
| 5 | `browser_press_key` `Meta+K` → "지급" 입력 | 커맨드 팔레트에 "지급 요청" 항목, Enter로 이동 |
| 6 | `browser_resize` 375px → 사이드바 열기 | Sheet 사이드바에 "지급 요청" |
- [x] 콘솔 오류 0건, 375px·1280px 확인

## 변경 요약
- **생성**: `src/lib/breadcrumbs.ts`
  - `buildBreadcrumbs(pathname, navItems, dynamicRoutes = DASHBOARD_DYNAMIC_ROUTES)` — 메뉴 경로는 메뉴 제목, `DASHBOARD_DYNAMIC_ROUTES`(`{ parent: "/dashboard/payments", title: "상세" }`)의 parent 바로 아래 한 단계는 "상세", 그 외는 세그먼트 원문. 끝 슬래시·빈 세그먼트 무시, 루트는 빈 배열
  - `findActiveNavHref(pathname, navItems)` — 사이드바 활성 메뉴: 현재 경로와 같거나 하위 경로인 메뉴 중 가장 긴 href 하나
- **수정**
  - `src/config/site.ts` — `dashboardNav`의 "주문"(`ShoppingCart`) → "지급 요청"(`/dashboard/payments`, `Banknote`). 사이드바·커맨드 팔레트·breadcrumb에 함께 반영
  - `src/components/layout/dashboard-header.tsx` — `useBreadcrumbs`가 `buildBreadcrumbs(usePathname(), siteConfig.dashboardNav)` 호출
  - `src/components/layout/app-sidebar.tsx` — `isActive`를 `findActiveNavHref` 결과로 판정 (명세 밖 추가: 상세에서도 "지급 요청" 활성)
- **결정**
  - 착수 전 확인: `lucide-react`에 `Banknote` 존재
  - 동적 경로 규칙은 정규식 대신 `{ parent, title }` 목록 — "parent 바로 아래 한 단계"만 바꿔 `/dashboard/payments/<id>/extra` 같은 경로는 원문 유지
  - 활성 판정을 단순 접두사로 하면 `/dashboard`가 항상 함께 켜져 "가장 긴 일치 하나"로 함. 메뉴에 없는 `/dashboard/*`(예: 제거 전 `/dashboard/orders`)는 "대시보드" 활성
  - 대시보드 홈의 주문 카드·링크(`src/app/dashboard/page.tsx`)와 `src/config/examples.ts`의 `/dashboard/orders` 참조는 계획대로 T073·T076에서 정리
- **T038 테스트 (2026-12-16)**: `src/lib/breadcrumbs.test.ts` 24개 통과 (전체 447개). 명세 케이스 외에 실제 `siteConfig.dashboardNav`로 완료 기준 예시, 한 단계만 적용, 빈 규칙, `//` 무시, `dashboardNav`에 "주문" 없음, `findActiveNavHref` 9개(상세·끝 슬래시·접두사만 같은 경로·메뉴 밖 null)
- **검증 (T039 Playwright, 2026-12-16)**: 시나리오 1~6 통과
  1. 사이드바 "대시보드 / 지급 요청 / 설정", "주문" 없음 / 2. "지급 요청" 클릭 → `/dashboard/payments`, 메뉴 활성
  3. 행 클릭 → breadcrumb "대시보드 / 지급 요청 / 상세", 헤더에 ID 없음, 사이드바 "지급 요청" 활성 / 4. breadcrumb "지급 요청" → `/dashboard/payments`
  5. `Meta+K` → 팔레트에 "주문" 없음, "지급" 입력 시 "지급 요청"만, Enter → `/dashboard/payments` / 6. 375px 시트 사이드바에 "지급 요청"
  - `/dashboard/settings` breadcrumb "대시보드 / 설정"(기존과 동일), 대시보드 홈은 "대시보드"만 활성. 콘솔 오류·경고 0건
- **후속 수정 (사용자 결정 2026-12-16, 별도 커밋)**: 모바일 시트 사이드바가 메뉴를 눌러 이동해도 닫히지 않던 기존 문제 — 메뉴 링크 `onClick`에서 `isMobile`일 때 `setOpenMobile(false)`. 375px 닫힘·1280px 영향 없음 확인 (ROADMAP 진행 메모)
