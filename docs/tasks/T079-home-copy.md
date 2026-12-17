# T079: 홈 Hero와 사이트 이름·설명을 지급 요청·승인 트래커 문구로 교체

> Phase 6 | 관련 기능: F013 | 선행 작업: T037 | 크기: S | 상태: 완료

## 명세
- PRD F013(기존 기능 활용, 문구만 수정): 비로그인 진입 화면, 서비스명·소개 문구, 로그인 버튼, 로그인 상태면 대시보드 바로가기.
- PRD 메뉴 구조: 상단 메뉴의 기능·예제·FAQ는 스타터킷 그대로 (Stats·기능·예제·FAQ 섹션 변경 없음).
- "시작하기" → `/login`은 로그인 상태면 `proxy.ts`가 `/dashboard`로 보낸다 (기존 기능). 헤더의 `HeaderAuth`(데스크톱)·모바일 메뉴가 로그인 상태에서 대시보드 링크를 보여주는지 확인하고 **누락 시에만** 보완.

## 관련 파일
- 수정: `src/config/site.ts` (`name`, `description`), `src/app/(marketing)/page.tsx` (Hero `badge`·`title`·`description`·`actions`)
- 생성: `src/config/site.test.ts`
- 참고: `src/components/sections/hero.tsx`, `src/components/layout/header-auth.tsx`, `src/components/layout/mobile-nav.tsx`, `src/hooks/use-logged-in.ts`

## 착수 전 확인
- [x] `next16-docs`로 루트 `metadata`(title template)가 `siteConfig.name`을 쓰는 방식 확인 (`src/app/layout.tsx`)

## 구현 단계
- [x] 1. `siteConfig.name = "지급 요청·승인 트래커"`(또는 확정된 서비스명), `description` = PRD 목적 문장 요약
- [x] 2. 홈 Hero: 제목·설명을 서비스 소개로, 버튼 "로그인" → `/login`(로그인 상태면 proxy가 대시보드로), 보조 버튼은 기존 유지 여부 결정
- [x] 3. 로그인 상태 대시보드 바로가기: `HeaderAuth`·모바일 메뉴 동작 확인 → 누락 시 `useLoggedIn` 기반 링크 추가
- [x] 4. Stats·기능·예제·FAQ·CTA 섹션은 변경하지 않음
- [x] 5. `src/config/site.test.ts` 작성 (아래 T081 케이스)

## 완료 기준
- [x] 홈 첫 화면에 서비스명·소개 문구, 브라우저 탭 제목에 새 서비스명
- [x] 로그인 상태에서 홈 헤더에 대시보드로 가는 링크 존재
- [x] `/examples`·FAQ 등 기존 섹션 그대로

## 테스트 체크리스트
**Vitest (T081 중 `site.test.ts`)** — `npx vitest run src/config/site.test.ts`
- [x] `siteConfig.name`이 `"StarterKit"`이 아니고 비어 있지 않음, `description` 비어 있지 않음
- [x] `dashboardNav` href 목록 = `["/dashboard", "/dashboard/payments", "/dashboard/settings"]`, `/dashboard/orders` 없음
- [x] `mainNav`가 홈·기능·예제·FAQ 4개 유지 (PRD: 변경 없음)

**Playwright MCP (T080)** — 전제: `npm run dev`
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 비로그인 `/` → `browser_snapshot` | Hero 제목에 서비스명, 소개 문구, "로그인" 버튼 |
| 2 | "로그인" 클릭 | `/login` |
| 3 | 데모 로그인 후 `/` | 헤더에 대시보드 링크(또는 버튼) |
| 4 | Hero 버튼 클릭(로그인 상태) | `/dashboard` 도착 |
| 5 | 페이지 제목(`document.title`) | 새 서비스명 포함 |
| 6 | `browser_resize` 375px → 모바일 메뉴 열기 | 로그인 상태 대시보드 링크, 메뉴 항목 정상 |
| 7 | 기능·FAQ 섹션 스크롤 | 기존 내용 유지 |
- [x] 콘솔 오류 0건, 하이드레이션 경고 없음(로그인 힌트 쿠키 기반 헤더), 375px·1280px 확인

## 변경 요약
**바뀐 파일**
- `src/config/site.ts`: `name` "StarterKit" → **"지급 요청·승인 트래커"**, `description` → "Notion에 흩어진 지급 요청의 승인·지급·반려 처리와 지급 일정(연체 포함)을 한 화면에서 관리합니다." (헤더·사이드바 로고, 모바일 메뉴 제목, 푸터, 탭 제목 템플릿에 자동 반영)
- `src/app/(marketing)/page.tsx` Hero: 배지 "Notion 연동 · 지급 관리", 제목 "지급 요청의 승인부터 지급까지 / 한 화면에서 관리하세요", 설명(처리·금액·연체 소개), 주 버튼을 `HeroAuthAction`으로 교체. 보조 버튼 "예제 보기"·Stats·기능·FAQ·CTA는 그대로
- 신규 `src/components/sections/hero-auth-action.tsx`: `useLoggedIn` 기반 — 비로그인 "로그인" → `/login`, 로그인 상태 "대시보드로 이동" → `/dashboard`
- `src/components/sections/hero.tsx`: 제목·설명에 `break-keep` (한글이 "금/액"처럼 단어 중간에서 줄바꿈되던 문제). Hero는 홈에서만 사용
- 신규 `src/config/site.test.ts` (T081 일부, 4개): 서비스명이 "StarterKit" 아님·비어 있지 않음, 설명 비어 있지 않음, `dashboardNav` href 3개(주문 없음), `mainNav` 4개 유지

**착수 전 확인 결과**
- 루트 `src/app/layout.tsx` 메타데이터가 이미 `title.default = siteConfig.name`, `template = "%s | ${siteConfig.name}"` → 이름만 바꾸면 탭 제목 반영 (Next 문서 추가 확인 불필요, 기존 동작으로 실측)
- 로그인 상태 대시보드 링크: 데스크톱 `HeaderAuth`·모바일 메뉴 모두 이미 있음 → 보완 없음

**결정 사항**
- Hero 주 버튼을 로그인 상태에 따라 바꿈(명세는 "로그인" 고정 + proxy 리다이렉트): 로그인한 사용자에게 "로그인" 버튼은 어색함. 정적 HTML은 비로그인 상태로 생성되고 힌트 쿠키로 하이드레이션 후 전환, 전환 전에 눌러도 proxy가 `/dashboard`로 보내 결과 동일
- 보조 버튼 "예제 보기"는 유지 (PRD: 예제 메뉴는 스타터킷 그대로)
- 로고 아이콘(`Sparkles`)·CTA 문구("대시보드 둘러보기")는 문구 범위 밖이라 그대로 → T091 점검 후보

**T080 Playwright 결과** (dev 서버)
1. 비로그인 `/`: Hero 제목·설명, 주 버튼 "로그인", 헤더 "로그인·회원가입" ✅
2. "로그인" 클릭 → `/login` ✅
3. 데모 로그인 후 `/`: 헤더 "대시보드"(→ `/dashboard`), Hero 버튼 "대시보드로 이동" ✅
4. Hero 버튼 클릭 → `/dashboard` ✅
5. 탭 제목: 홈 "지급 요청·승인 트래커", 대시보드 "대시보드 | 지급 요청·승인 트래커", 목록 "지급 요청 | 지급 요청·승인 트래커" ✅
6. 375px 모바일 메뉴: 제목 서비스명, 홈·기능·예제·FAQ + 대시보드 링크, 가로 넘침 없음 ✅
7. 기능 카드 9개·FAQ 5개·CTA·푸터(서비스명·설명) 유지 ✅
- 콘솔 오류·경고 0건, 하이드레이션 경고 없음 (1280·375px)

**남은 이슈 (T091 점검 후보)**
- 375px에서 Hero 제목이 "지급 요청의 승인부터 / 지급까지 한 / 화면에서 관리하세요"로 나뉨 (`<br>`이 sm 이상에서만 적용)
- 로고 아이콘 `Sparkles`가 서비스 성격과 무관, CTA "대시보드 둘러보기"·FAQ는 스타터킷 문구
