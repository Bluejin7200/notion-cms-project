@AGENTS.md

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

지급 요청·승인 트래커: Next.js 16 (App Router) + React 19 스타터킷 위에서 Notion 데이터베이스를 CMS로 쓰는 웹앱. Route Handler가 서버에서 Notion API를 호출하며(토큰 서버 전용), 서비스 소개 홈·데모 인증·대시보드·지급 요청 목록/상세, (v2) 공개 지급 내역서·PDF·CSV 내보내기를 포함한다 (스타터킷 예제 페이지는 T093에서 삭제). 상세 설명은 `README.md` 참고.

- Next.js 16은 학습 데이터와 API가 다르다. 코드 작성 전 `node_modules/next/dist/docs/`의 해당 가이드를 확인할 것 (AGENTS.md)
- 전역 CLAUDE.md에는 Next.js 15로 되어 있으나 이 프로젝트는 **Next.js 16.5.1** (2026-12-12 보안 업데이트로 16.3.8에서 올림)

## Project Context

- PRD 문서: @docs/PRD.md
- 개발 로드맵: `docs/ROADMAP.md` — 상시 로드하지 않음. 구현 작업 전에 읽고 `🔜 다음` 작업부터 진행
- 작업 명세: `docs/tasks/T0XX-*.md` — 진행할 작업의 파일만 열어 구현 단계·완료 기준·테스트 체크리스트를 따름

## 명령어

```bash
npm run dev                             # 개발 서버 (http://localhost:3000)
npm run build                           # 프로덕션 빌드 (운영 모드는 SESSION_SECRET 필요)
npm run lint                            # ESLint (eslint-config-next core-web-vitals + typescript)
npm test                                # Vitest 1회 실행
npm run test:watch                      # 감시 모드
npx vitest run src/lib/format.test.ts   # 단일 파일 테스트
npx vitest run -t "테스트 이름"           # 이름으로 단일 테스트
npx shadcn@latest add <이름>             # shadcn 컴포넌트 추가
```

- 테스트는 `src/**/*.test.ts`만 대상 (Node 환경, `.tsx` 컴포넌트 테스트 없음), 시간대는 `Asia/Seoul`로 고정
- `npm audit fix --force` 금지 — shadcn·eslint-config-next가 다운그레이드되어 프로젝트가 깨짐. 운영 의존성 점검은 `npm audit --omit=dev`

## 아키텍처

### 라우트 그룹과 레이아웃
- `src/app/(marketing)/` — 헤더·푸터 레이아웃, 서비스 소개 홈 (정적 생성)
- `src/app/(auth)/` — 중앙 카드 레이아웃 (`/login`, `/signup`)
- `src/app/dashboard/` — 사이드바 레이아웃, 로그인 필요
- `src/app/statements/` — 공개 지급 내역서 `/statements/[id]?t=<토큰>` (v2). 별도 레이아웃(로그인·메뉴 없음), proxy 대상 아님. 저장·색인·Referer 금지는 `next.config.ts` headers + 페이지 정적 metadata
- `src/app/api/` — `auth/{login,signup,logout}`, `payments`(목록·`export` CSV·`[id]` 상세·`[id]/status` 상태 변경·`[id]/statement-link` 내역서 링크 발급·`summary` 집계+미리보기·`refresh` 캐시 만료), `statements/[id]/pdf`(공개 PDF) Route Handler. `/api`는 proxy 대상이 아니므로 각 핸들러가 `getSession()`으로 401 처리 (내역서 PDF만 세션 대신 링크 토큰 검증)

### 인증 (서명 세션 쿠키)
- `src/proxy.ts`: Next 16에서 middleware를 대체. `/dashboard/*` 미인증 시 `/login?next=...`로, 로그인 상태로 `/login`·`/signup` 접근 시 `/dashboard`로 리다이렉트. 만료·위조 쿠키는 삭제
- `src/lib/auth/session.ts`(서버 전용, `node:crypto`): `session` 쿠키 = base64url(JSON) + HMAC-SHA256 서명 + `exp`. `SESSION_SECRET`(32자 이상) 없으면 개발 환경에서만 기본 키 사용, 운영에서는 오류
- `src/lib/auth/signing.ts`: 세션·내역서 토큰 공용 HMAC 서명(`signValue`·`verifySignature`). 세션 외 용도는 서명 대상에 용도 접두사(예: `statement:v1:`)를 붙임. `SESSION_SECRET`을 바꾸면 세션과 내역서 링크가 함께 무효
- 로그인·회원가입 Route Handler 모두 `setSessionCookies()`(`src/lib/auth/session-response.ts`)로 쿠키 발급 (가입 즉시 로그인)
- `logged_in` 힌트 쿠키(httpOnly 아님)는 정적 헤더 표시 전용(`src/hooks/use-logged-in.ts`), 권한 확인에 쓰지 않음. 로그인/로그아웃 후 `notifySessionChange()` 호출로 헤더 갱신
- 서버 컴포넌트·Route Handler에서는 `getSession()`(`src/lib/auth/get-session.ts`) 사용
- 로그인은 데모용: 형식만 맞으면 통과

### 데이터 흐름 (API ↔ 클라이언트)
- 서버: Route Handler에서 `parseBody(request, schema)` / `apiError(message, status)` 사용 (`src/lib/api/response.ts`)
- 클라이언트: `apiFetch` / `apiPost`(`src/lib/api/client.ts`)로 호출 함수를 `src/lib/api/<이름>.ts`에 작성하고 조회는 `queryOptions`로 묶음 (예: `src/lib/api/payments.ts`, 쿼리 키는 `"payments"` 접두사)
- 지급 요청 목록 조회 조건(q·status·category·overdue·upcoming·page)은 nuqs로 URL과 동기화 (`src/hooks/use-payments-params.ts`), 대시보드 카드 링크는 `src/lib/payments/links.ts`
- Notion 데이터: `src/lib/notion/`(클라이언트·변환·저장소, 서버 전용) → `src/lib/payments/data.ts`(60초 `payments` 태그 캐시). Route Handler는 `data.ts`만 사용하고 저장소를 직접 부르지 않음. 상태 변경 성공 시 `expirePaymentsCache()`로 태그 즉시 만료
- 캐시 항목은 `{ records, fetchedAt }` 스냅샷(키 `payments-records-v2`, `src/lib/payments/cache.ts`). `fetchedAt`(Notion에서 가져온 시각)을 목록·요약 응답에 붙여 "마지막 갱신" 표시. 캐시 항목 형태를 바꾸면 키 버전을 올릴 것
- 민감 필드: 목록·CSV·미리보기·내역서에는 계좌·증빙·메모·반려 사유·`notionUrl`을 넣지 않음 (`notionUrl`은 상세 응답에만). 공개 내역서 변환은 스프레드 없이 필드를 골라 담음
- 지급 내역서 (v2): `src/lib/statements/` — `token.ts`(링크 토큰, 30일)·`data.ts`(`getStatement`, 서버 전용: 검증 실패 시 Notion 미호출, 실패 사유는 not-found 하나)·`view.ts`(변환·파일명, 공용 순수 함수)·`pdf/`(`@react-pdf/renderer` 문서·글꼴 등록, 서버 전용). 한글 글꼴 `assets/fonts/`는 `outputFileTracingIncludes`로 `/api/statements/**`에만 포함
- 다운로드 헤더: `src/lib/http/content-disposition.ts`(`sanitizeFileName`·`buildAttachmentDisposition`, PDF·CSV 공용)
- 날짜 판단(오늘·주·월·연체·임박)은 서버에서 KST `YYYY-MM-DD`로 (`src/lib/date-kst.ts`), 테스트는 `now` 주입
- 목업 데이터 없음 (T076에서 제거). 교체 지점은 README "실제 백엔드로 교체하기" 표 참고

### 상태 관리
- 서버 상태: TanStack Query (`src/lib/query-client.ts` — 서버는 요청마다 새 클라이언트, 브라우저는 싱글톤)
- 클라이언트 전역 상태: Zustand. localStorage persist 스토어는 하이드레이션 불일치 방지를 위해 `skipHydration: true`로 만들고 `src/components/providers.tsx`에서 `rehydrate()` (예: `src/stores/preferences-store.ts`)
- Providers 순서: Theme → QueryClient → Nuqs → MotionConfig(reducedMotion="user") → Tooltip

### 설정 지점
- `src/config/site.ts`: `mainNav`(상단 메뉴), `dashboardNav`(사이드바·커맨드 팔레트·breadcrumb 공용)
- `src/lib/env.ts`: 공개 환경변수 Zod 검증. 새 변수 추가 시 `.env.example`과 스키마 함께 수정 (`NEXT_PUBLIC_*`는 정적으로 참조해야 번들에 포함)

## PRD 작성 흐름
- `prd-generator` 에이전트로 `docs/PRD.md` 작성 (기존 라우트·인증·메뉴 기준, 데이터 모델은 Notion 데이터베이스 속성)
- 이어서 `prd-validator`로 기술 검증 (읽기 전용, Next 로컬 문서·Context7 근거) → 수정 요청은 다시 `prd-generator`에 반영
- 검증이 끝나면 `roadmap-generator`로 `docs/ROADMAP.md`와 작업별 명세 `docs/tasks/T0XX-*.md` 작성 (기능 ID ↔ 작업 매핑, 의존성 기반 Phase 구분, 기존 코드 대조, 구현마다 Vitest·Playwright MCP 검증 작업)
- 구현은 `ROADMAP.md`의 "개발 워크플로우"를 따른다: `🔜 다음` 작업 파일 열기 → 구현 → Vitest·Playwright 검증 → 작업 파일 변경 요약 → 로드맵 ✅·shrimp 상태 갱신 → 작업마다 멈추고 보고 → 확인 후 작업 단위 커밋 (Phase 끝에는 `phase-N-done` 태그)

## Notion 작업 흐름
- 처음 연결: `/notion:setup [DB ID]` — 토큰·통합 공유·data source 속성 점검 (토큰 값은 출력하지 않음)
- 전체 흐름: `/notion:setup` → `prd-generator` → `prd-validator` → `roadmap-generator` → (구현 전) `notion-api-docs` → (오류 시) `notion-debugger` → `vitest-writer`
- `notion-api-docs`: Notion API·`@notionhq/client` 사용법 조사 (읽기 전용, 설치된 SDK 버전·`Notion-Version` 기준)
- `notion-debugger`: 401/403/404/400/429, 빈 목록, 파일 URL 만료, 캐시 미반영 진단 (수정안만 제시)
- `NOTION_TOKEN`은 서버 전용 — `NEXT_PUBLIC_` 금지, 클라이언트 컴포넌트에서 import 금지

## MCP 서버 (`.mcp.json`, project scope)
- `next-devtools`: `npm run dev` 실행 중일 때 Next 16 내장 MCP로 빌드·런타임 오류, 라우트 진단
- `context7`: Base UI·nuqs·TanStack Query·Zod 4·Tailwind 4 등 최신 라이브러리 문서 조회 (Next 문서는 `node_modules/next/dist/docs/` 우선)
- `shadcn`: 레지스트리 검색·컴포넌트 추가 (`base-nova` 스타일, `asChild` 대신 `render` 규칙 유지)
- `notion`: 공식 원격 MCP(OAuth) — 개발 중 DB 스키마 확인·샘플 데이터 작성용. 앱 런타임은 `@notionhq/client` + `NOTION_TOKEN` 사용
- `playwright`: 헤드리스 브라우저로 UI·E2E 확인 (예: 미인증 `/dashboard` → `/login?next=...` 리다이렉트)
- Sequential Thinking MCP는 모델 내장 확장 사고와 역할이 겹쳐 사용하지 않음

## 코드 규칙
- 경로 별칭 `@/*` → `src/*`
- 기존 코드 스타일: 세미콜론 없음, 큰따옴표, 2칸 들여쓰기, 한국어 주석
- 폼: `src/lib/validations/`의 Zod 스키마 + `useForm({ resolver: zodResolver(schema) })` + `src/components/form/*` 필드 컴포넌트
- shadcn/ui가 **Base UI 기반**(`style: base-nova`) → `asChild` 대신 `render` 속성 사용
  (예: `<SheetTrigger render={<Button variant="ghost" />}>열기</SheetTrigger>`)
- `buttonVariants({ className })`는 클래스를 병합하지 않고 이어 붙이기만 함 → 충돌 클래스는 `cn(buttonVariants(), "...")`로 합칠 것
- 애니메이션은 `src/components/motion/`의 `FadeIn`, `Stagger`/`StaggerItem` 사용 (첫 화면 요소는 `immediate`)
