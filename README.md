# 지급 요청·승인 트래커 (Notion CMS)

Notion 데이터베이스를 CMS로 사용해 **지급 요청의 승인·지급완료·반려 처리와 지급 일정(연체 포함)을 한 화면에서 관리**하는 웹앱입니다. Next.js 16 스타터킷 위에서 만든 스터디·과제용 프로젝트입니다.

## 바로 확인하기

| 항목 | 내용 |
| --- | --- |
| 배포 주소 | https://notion-cms-project-xi.vercel.app |
| 로그인 | 데모 로그인입니다. **형식만 맞으면 아무 이메일·비밀번호로 로그인**됩니다 (예: `demo@example.com` / `demo1234`). 회원가입을 하면 바로 로그인되어 대시보드로 이동합니다. |
| Notion 원본 (읽기 전용) | [지급 요청 데이터베이스 공개 페이지](https://fluff-aphid-e5d.notion.site/43589e5ae3068091b4c6fe21d3d28e0c?v=43589e5ae30680248aa1000c74ee91c1) — 웹앱에서 처리한 결과가 Notion에 기록되는 것을 볼 수 있습니다. |

**확인 순서 (약 3분)**
1. 로그인하면 **대시보드**에서 이번 주·이번 달 지급 예정 금액, 연체, 상태별 건수를 봅니다.
2. "요청" 건수 카드나 연체 카드를 누르면 그 조건이 걸린 **지급 요청 목록**으로 이동합니다. 검색·상태 필터·"연체만"·페이지 이동이 주소(URL)에 남습니다.
3. 행을 눌러 **상세**에서 증빙 링크와 마스킹된 계좌를 확인하고 **승인 / 지급완료 / 반려(사유 필수)** 를 처리합니다.
4. 대시보드로 돌아가면 건수가 바뀌어 있고, Notion 공개 페이지에서도 상태·처리일·반려 사유가 바뀐 것을 확인할 수 있습니다.

> ⚠️ **스터디용 프로젝트입니다.** 로그인이 데모용이라 배포 주소를 아는 누구나 데이터를 조회하고 상태를 바꿀 수 있습니다. Notion에는 실제 금액·수령처가 아닌 **샘플 데이터만** 들어 있습니다.
>
> - Notion 공개 페이지는 Notion 쪽 캐시 때문에 처리 결과가 몇십 초~몇 분 늦게 보일 수 있습니다.
> - Notion에서 직접 고친 내용은 웹앱 목록·대시보드에 최대 60초 늦게 반영됩니다. 목록·대시보드의 **새로고침** 버튼을 누르면 바로 반영됩니다.

## 프로젝트 소개

- **사용자**: 지급·집행을 처리하는 재정 관리 담당자 (1인 또는 소수 팀)
- **역할 분담**: 지급 요청 등록은 Notion 화면에서 하고, 웹앱은 조회와 상태 변경만 담당합니다.
- **주요 기능**
  - 대시보드: 이번 주(월~일)·이번 달 지급 예정 금액(요청·승인 건), 연체 건수·금액 강조, 상태별 건수 카드 → 해당 조건 목록으로 이동
  - 지급 요청 목록: 제목·수령처·요청자 검색, 상태 필터, "연체만" 보기, 페이지 이동 (조건은 URL과 동기화), 지급 예정일 오름차순(빈 날짜는 맨 뒤)
  - 지급 요청 상세: 증빙 링크(http/https만 링크로), 마스킹된 계좌(형식이 아니면 가림 + 경고), 연체 배지, 승인 / 지급완료 / 반려(사유 1~2000자) 처리와 처리일 기록
- **상태 흐름**: `요청 → 승인 → 지급완료`, `요청·승인 → 반려` (지급완료·반려는 최종 상태). 허용되지 않은 전이는 화면 버튼뿐 아니라 서버에서도 거부합니다.
- **날짜 기준**: 오늘·이번 주·이번 달·연체 판단은 서버에서 **한국 시간(KST) 날짜**로 계산합니다.
- **데이터 연동**: `@notionhq/client`로 서버에서만 Notion API를 호출합니다 (토큰은 브라우저로 나가지 않음). 자세한 내용은 [Notion 연동](#notion-연동)을 참고하세요.
- **문서**: 요구사항은 [`docs/PRD.md`](docs/PRD.md), 개발 순서와 결정 사항은 [`docs/ROADMAP.md`](docs/ROADMAP.md)에 있습니다.

## Notion 연동

- **읽기**: 목록·대시보드는 Notion 데이터 전체를 100건 단위로 조회한 뒤 서버에서 검색·필터·정렬·페이지 나누기와 집계를 합니다 (수천 건 이하 전제, 상한 10,000건).
- **캐시**: 목록·집계 조회 결과는 `payments` 태그로 **60초** 캐시합니다 (`unstable_cache`). 상세는 캐시하지 않고 매번 최신 값을 조회합니다.
- **쓰기**: 상태를 바꾸면 Notion의 상태·처리일·반려 사유를 갱신하고, `revalidateTag("payments", { expire: 0 })`로 캐시를 즉시 비운 뒤 화면 쿼리를 다시 불러옵니다.
- **동시 수정 확인**: 처리 직전에 서버가 해당 건을 다시 조회해 전이 규칙을 검사하고, 화면이 보낸 `last_edited_time`과 다르면 409 "다른 곳에서 수정됨"으로 거부합니다.
  - Notion의 `last_edited_time`은 **분 단위**라서 **같은 분 안에 일어난 두 수정은 감지하지 못할 수 있습니다.** 재조회와 쓰기 사이의 짧은 경합과 함께 PRD에서 수용한 위험입니다.
- **민감정보**: Notion에는 마스킹된 계좌(예: `국민 ***-1234`)만 저장합니다. 목록 응답에는 계좌를 넣지 않고, 상세 응답에서도 마스킹 형식이 아니면 원문 대신 가린 값을 보냅니다.

---

아래는 이 프로젝트의 기반인 **Next.js 16 스타터킷** 설명을 지급 요청 구현에 맞춰 고친 것입니다. 홈·예제(`/examples`)·FAQ 등 마케팅 화면은 스타터킷 그대로입니다.

## 목차

- [바로 확인하기](#바로-확인하기)
- [프로젝트 소개](#프로젝트-소개)
- [Notion 연동](#notion-연동)
- [기술 스택](#기술-스택)
- [시작하기](#시작하기)
- [라우트](#라우트)
- [폴더 구조](#폴더-구조)
- [주요 기능](#주요-기능)
- [개발 가이드](#개발-가이드)
- [실제 백엔드로 교체하기](#실제-백엔드로-교체하기)
- [테스트](#테스트)
- [보안 점검 (npm audit)](#보안-점검-npm-audit)

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 프레임워크 | Next.js 16.5 (App Router, Turbopack), React 19 |
| 런타임 | Node 24 (`engines`) |
| 데이터 | Notion API (`@notionhq/client` 5, `Notion-Version: 2026-03-11`), Route Handler |
| 언어 | TypeScript |
| 스타일 | Tailwind CSS v4, tw-animate-css |
| UI 컴포넌트 | shadcn/ui (Base UI 기반), lucide-react 아이콘 |
| 애니메이션 | motion (구 Framer Motion) |
| 폼·검증 | React Hook Form, Zod 4, @hookform/resolvers |
| 상태 관리 | Zustand (클라이언트), TanStack Query (서버 상태), nuqs (URL 상태) |
| 유틸리티 | date-fns, es-toolkit, usehooks-ts, cmdk |
| 코드 강조 | shiki (예제 페이지, 빌드 시 서버에서 실행) |
| 테마·알림 | next-themes, sonner |
| 테스트 | Vitest |

## 시작하기

```bash
npm install
cp .env.example .env.local   # 환경변수 설정 (NOTION_TOKEN, NOTION_DATA_SOURCE_ID는 필수)
npm run dev                  # http://localhost:3000
```

**Notion 준비** (처음 한 번)
1. [Notion 통합(integration)](https://www.notion.so/profile/integrations)을 만들고 토큰을 `NOTION_TOKEN`에 넣습니다.
2. 지급 요청 데이터베이스의 `⋯` → 연결(Connections)에서 그 통합을 추가해 공유합니다.
3. 데이터베이스의 **data source ID**를 `NOTION_DATA_SOURCE_ID`에 넣습니다. DB ID와 다른 값입니다. Notion 화면의 데이터베이스 설정 "데이터 소스 관리"(Manage data sources)에서 복사하거나, API `databases.retrieve` 응답의 `data_sources[].id`로 확인합니다.
4. 데이터베이스 속성 12개(제목·요청자·수령처·계좌·금액·지급 예정일·상태·분류·증빙·반려 사유·처리일·메모)와 상태 옵션 4개(요청·승인·지급완료·반려)는 [`docs/PRD.md`](docs/PRD.md) "데이터 모델"과 같아야 합니다. Claude Code에서 `/notion:setup`으로 점검할 수 있습니다.

| 스크립트 | 설명 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 빌드 결과 실행 |
| `npm run lint` | ESLint 검사 |
| `npm test` | 단위 테스트 1회 실행 |
| `npm run test:watch` | 단위 테스트 감시 모드 |

### 환경변수

| 이름 | 설명 | 기본값 |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | 사이트 공개 주소 (메타데이터 기준 URL) | `http://localhost:3000` |
| `SESSION_SECRET` | 세션 쿠키 서명 키 (32자 이상, 서버 전용). **운영 환경 필수** — `openssl rand -base64 32`로 생성 | 개발 환경에서만 기본 키 사용 |
| `NOTION_TOKEN` | Notion 통합 토큰 (서버 전용, `NEXT_PUBLIC_` 금지) | 없음 (필수) |
| `NOTION_DATA_SOURCE_ID` | 지급 요청 데이터베이스의 data source ID (서버 전용) | 없음 (필수) |

- 공개 환경변수는 `src/lib/env.ts`, 서버 전용 환경변수(`NOTION_*`)는 `src/lib/env.server.ts`의 Zod 스키마로 검증합니다. 새 변수를 추가할 때는 `.env.example`과 해당 스키마를 함께 수정하세요.
- `NOTION_*`는 모듈을 불러올 때가 아니라 `getServerEnv()`를 처음 호출할 때 검증합니다. 값이 없어도 빌드는 실패하지 않고, Notion을 호출하는 화면·API에서 오류 안내가 나옵니다.
- 토큰은 `.env.local`에만 넣고 커밋하지 않습니다. (`.gitignore`가 `.env*`를 제외하고 `.env.example`만 포함합니다.) Vercel에서는 프로젝트 환경변수에 같은 이름으로 넣습니다.

### 데모 계정

로그인은 데모용이라 **형식만 맞으면 어떤 이메일·비밀번호로도** 로그인됩니다. (예: `demo@example.com` / 아무 비밀번호) 회원가입도 저장하지 않고 형식만 검사한 뒤 바로 로그인 상태로 만듭니다.

> 로컬에서 `npm run build && npm start`(운영 모드)로 실행할 때도 `SESSION_SECRET`이 필요합니다. 없으면 로그인 시 오류가 납니다.

## 라우트

| 경로 | 설명 | 접근 |
| --- | --- | --- |
| `/` | 랜딩 페이지 (Hero, 통계, 기능, FAQ, CTA) | 누구나 |
| `/examples` | 예제 인덱스: 21개 예제를 기능별로 나열 + 검색 | 누구나 |
| `/examples/[기능]` | 기능별 동작 예제 + 소스 코드 (9개 기능, 21개 예제) | 누구나 |
| `/login` | 로그인 | 비로그인 사용자 |
| `/signup` | 회원가입 | 비로그인 사용자 |
| `/dashboard` | 대시보드 (지급 예정 금액·연체·상태별 건수 카드) | 로그인 필요 |
| `/dashboard/payments` | 지급 요청 목록 (검색·상태 필터·연체만·페이지) | 로그인 필요 |
| `/dashboard/payments/[id]` | 지급 요청 상세 (증빙·계좌 확인, 승인·지급완료·반려) | 로그인 필요 |
| `/dashboard/settings` | 환경설정 (표시 이름) | 로그인 필요 |
| `POST /api/auth/login` · `signup` · `logout` | 인증 API (로그인·가입은 세션 쿠키 설정) | — |
| `GET /api/payments` | 지급 요청 목록 (`q`·`status`·`overdue`·`page` → `{ items, total, page, pageSize }`, 계좌 제외) | 로그인 필요 |
| `GET /api/payments/[id]` | 지급 요청 상세 (캐시 없음, 마스킹된 계좌 포함) | 로그인 필요 |
| `POST /api/payments/[id]/status` | 상태 변경 (`action`, 반려 사유, `lastEditedTime` → 전이 규칙·동시 수정 확인) | 로그인 필요 |
| `GET /api/payments/summary` | 대시보드 집계 (KST 기준 주·월 금액, 연체, 상태별 건수) | 로그인 필요 |
| `POST /api/payments/refresh` | 목록·집계 캐시 즉시 만료 (새로고침 버튼) | 로그인 필요 |

- 로그인하지 않고 `/dashboard`에 접근하면 `src/proxy.ts`가 `/login?next=원래경로`로 보내고, 로그인 후 원래 페이지로 돌아옵니다.
- 로그인 상태에서 `/login`, `/signup`에 접근하면 `/dashboard`로 이동합니다.
- `/api/*`는 `proxy.ts` 대상이 아니며, 각 Route Handler가 세션을 확인해 없으면 401을 반환합니다.

## 폴더 구조

```
src/
├─ app/
│  ├─ (marketing)/          # 헤더·푸터가 있는 마케팅 영역 (홈, 예제) — 정적 생성
│  ├─ (auth)/               # 화면 중앙 카드 레이아웃 (로그인, 회원가입)
│  ├─ dashboard/            # 사이드바 레이아웃 (대시보드, 지급 요청 목록·상세, 설정)
│  │  ├─ loading.tsx        # 페이지 전환 스켈레톤
│  │  └─ error.tsx          # 대시보드 오류 경계
│  ├─ api/                  # Route Handler (auth, payments)
│  ├─ layout.tsx            # 루트 레이아웃 (Providers, Toaster)
│  ├─ error.tsx · global-error.tsx · not-found.tsx
│  └─ globals.css           # Tailwind 및 테마 토큰
├─ components/
│  ├─ ui/                   # shadcn/ui 컴포넌트 (40여 개)
│  ├─ common/               # 범용 컴포넌트 (확인창, 빈 상태, 오류 화면, 페이지네이션 등)
│  ├─ form/                 # React Hook Form 연동 필드 (input, textarea, select, checkbox, switch)
│  ├─ layout/               # 헤더, 푸터, 사이드바, 대시보드 헤더, 커맨드 팔레트 등
│  ├─ sections/             # 마케팅 섹션 (hero, stats, feature-grid, faq, cta)
│  ├─ motion/               # 애니메이션 (FadeIn, Stagger, AnimatedNumber)
│  ├─ examples/             # 예제 페이지 UI (ExampleBlock, 기능 목록, 오류 격리)
│  ├─ payments/             # 지급 요청 표·툴바·상세·처리 버튼·반려 창·요약 카드·배지
│  ├─ auth/ · settings/     # 기능별 컴포넌트
│  └─ providers.tsx         # 테마 → Query → nuqs → Motion → Tooltip
├─ config/
│  ├─ site.ts               # 사이트 이름, 설명, 상단 메뉴, 대시보드 메뉴
│  └─ examples.ts           # 예제 레지스트리 (기능·예제 메타데이터)
├─ examples/                # 예제 소스 (<기능>/<예제>.tsx) + registry.tsx (컴포넌트 매핑)
├─ hooks/                   # 커스텀 훅 (모바일 감지, 스토어 복원, 로그인 힌트, 목록 URL 조건, 상태 변경)
├─ lib/
│  ├─ api/                  # API 호출 함수 (클라이언트) + Route Handler 공통 헬퍼
│  ├─ auth/                 # 세션 쿠키 서명·발급, 로그인 후 복귀 경로
│  ├─ notion/               # Notion 클라이언트·속성 스키마·페이지 ↔ 도메인 변환·저장소·오류 변환 (서버 전용)
│  ├─ payments/             # 도메인 타입, 전이 규칙, 연체·KST 판단, 검색·필터·정렬, 집계, 캐시, 상태 변경
│  ├─ validations/          # Zod 스키마 (auth, settings, 조회 조건, 상태 변경, common)
│  ├─ env.ts · env.server.ts · date-kst.ts · format.ts · pagination.ts · query-client.ts · utils.ts
├─ stores/                  # Zustand 스토어 (환경설정, localStorage 저장)
└─ proxy.ts                 # 인증이 필요한 경로 보호 (Next 16의 middleware 대체)
```

## 주요 기능

- **인증 흐름**: 로그인·회원가입·로그아웃, HMAC 서명·만료 시각이 담긴 httpOnly 세션 쿠키(위조·연장 불가), 경로 보호, 로그인 후 원래 페이지 복귀, 오픈 리다이렉트 방지
- **지급 요청 처리**: 목록·상세·요약을 TanStack Query로 조회, 검색어(디바운스)·상태 필터·연체만·페이지를 URL에 동기화 → 새로고침·링크 공유 시 조건 유지. 처리 전 확인창, 처리 중 버튼 비활성화, 성공·실패 토스트, 충돌(409) 시 최신 상태 재조회, 로딩 스켈레톤·빈 상태·오류 재시도
- **폼**: Zod 스키마 + React Hook Form 필드 컴포넌트, 한국어 오류 메시지. 입력값과 검증 후 값의 타입이 다른 스키마(예: 문자열 → 숫자 변환)도 지원
- **환경설정**: Zustand persist로 localStorage 저장, 설정한 표시 이름을 사이드바에 반영
- **기능별 예제**: 역할을 나눠 중복 없이 구성
  - 홈 "기능" 섹션: 무엇이 있는지 훑어보기. 카드의 **예제 칩에 마우스를 올리면 대표 예제 결과 화면**이 팝업 (터치 기기는 탭하면 이동)
  - `/examples`: 어떻게 쓰는지 찾기. 21개 예제를 기능별로 바로 나열하고 검색으로 좁힘
  - `/examples/[기능]`: 예제별 미리보기/코드 탭, 코드 복사. 코드 탭은 실제 예제 파일을 빌드 시 읽어 표시하므로 설명과 코드가 어긋나지 않음
- **커맨드 팔레트**: `⌘K` / `Ctrl+K`로 페이지 이동·예제 검색·테마 전환 (헤더 어디서나)
- **애니메이션**: 스크롤 진입 페이드, 카드 순차 등장, 숫자 카운트업. OS의 "동작 줄이기" 설정을 존중
- **반응형**: 모바일 메뉴(Sheet), 모바일에서 자동으로 Sheet로 바뀌는 사이드바, 반응형 그리드
- **다크 모드**: 라이트/다크/시스템 테마
- **오류 처리**: 전역·대시보드 오류 경계, 404 페이지

## 개발 가이드

### 사이트 정보·메뉴 변경

`src/config/site.ts`의 `mainNav`(상단 메뉴), `dashboardNav`(사이드바·커맨드 팔레트·breadcrumb)를 수정하면 모든 곳에 반영됩니다.

### 페이지 추가

```tsx
// src/app/dashboard/reports/page.tsx
import type { Metadata } from "next"

import { PageHeader } from "@/components/common/page-header"

export const metadata: Metadata = { title: "리포트" }

export default function ReportsPage() {
  return <PageHeader title="리포트" description="월간 리포트를 확인합니다." />
}
```

그다음 `siteConfig.dashboardNav`에 메뉴를 추가합니다. `dashboard/` 아래 페이지는 자동으로 로그인이 필요해집니다.

### 폼 추가

1. `src/lib/validations/`에 Zod 스키마를 만들고 타입을 `z.infer`로 내보냅니다.
2. `useForm({ resolver: zodResolver(schema) })`와 `components/form/*` 필드를 조합합니다.
3. 서버로 보낼 때는 `useMutation` + `src/lib/api/*`의 호출 함수를 사용합니다. (예: `components/auth/login-form.tsx`)

### API 추가

1. `src/app/api/<이름>/route.ts`에 Route Handler를 작성합니다. 요청 본문은 `parseBody(request, schema)`, 오류 응답은 `apiError(message, status)`를 사용합니다. (`src/lib/api/response.ts`)
2. 클라이언트 호출 함수는 `src/lib/api/<이름>.ts`에 `apiFetch` / `apiPost`로 작성하고, 조회는 `queryOptions`로 묶습니다. (예: `src/lib/api/payments.ts`)
3. 로그인이 필요한 API는 Route Handler 첫 줄에서 `getSession()`(`src/lib/auth/get-session.ts`)으로 확인하고 없으면 401을 반환합니다.

### 예제 추가

1. `src/examples/<기능 slug>/<예제 id>.tsx`에 예제 컴포넌트를 `export default`로 작성합니다. (복사해 쓸 수 있도록 한 파일에서 완결되게)
2. `src/config/examples.ts`의 해당 기능 `examples`에 `{ id, title, description }`을 추가합니다. 보조 파일이 있으면 `files`에 함께 적습니다. 홈 호버 팝업에 보여줄 대표 예제는 기능의 `featured`로 지정합니다.
3. `src/examples/registry.tsx`의 `exampleComponents`에 `"<slug>/<id>": 컴포넌트`를 등록합니다.
4. `npm test`의 레지스트리 무결성 테스트가 파일 누락·미등록·id 중복을 검사합니다.

새 기능을 추가하면 홈 기능 카드, `/examples` 목록, 커맨드 팔레트에 자동으로 나타납니다.

### 전역 상태 추가

`src/stores/preferences-store.ts`를 참고하세요. localStorage에 저장하는 스토어는 하이드레이션 불일치를 막기 위해 `skipHydration: true`로 만들고, `Providers`에서 복원합니다.

### 애니메이션 적용

```tsx
import { FadeIn } from "@/components/motion/fade-in"
import { Stagger, StaggerItem } from "@/components/motion/stagger"

<FadeIn delay={0.1}>뷰포트에 들어오면 페이드 인</FadeIn>

<Stagger className="grid gap-4 sm:grid-cols-3">
  {items.map((item) => <StaggerItem key={item.id}>…</StaggerItem>)}
</Stagger>
```

첫 화면 요소에는 `immediate`를 주면 마운트 즉시 재생됩니다. 서버 컴포넌트 안에서도 그대로 감싸 쓸 수 있습니다.

### UI 컴포넌트 사용 시 참고

- 컴포넌트 추가: `npx shadcn@latest add <이름>`
- 이 프로젝트의 shadcn/ui는 **Base UI 기반**이라 `asChild` 대신 `render` 속성을 사용합니다.
  ```tsx
  <SheetTrigger render={<Button variant="ghost" />}>열기</SheetTrigger>
  ```
- 링크를 버튼 모양으로: `<Link className={buttonVariants({ variant: "outline" })}>`
- `buttonVariants()`에 `className`을 넘기면 클래스가 **병합되지 않고 이어 붙기만** 합니다. `hidden`처럼 기본 스타일과 충돌하는 클래스는 `cn(buttonVariants(), "hidden md:inline-flex")`로 합치세요.

## 실제 백엔드로 교체하기

데이터 접근이 아래 파일에 모여 있어, 화면 코드는 거의 수정하지 않고 교체할 수 있습니다.

| 교체 대상 | 현재 구현 | 바꿀 내용 |
| --- | --- | --- |
| `src/lib/auth/session.ts` | HMAC-SHA256 서명 + 만료 시각을 담은 쿠키 (사용자 정보는 암호화되지 않고 읽을 수 있음) | 사용자 DB·권한·세션 무효화(강제 로그아웃)가 필요하면 인증 서비스(Auth.js, Supabase 등) 또는 암호화 세션(iron-session)으로 교체 |
| `src/app/api/auth/*` | 형식만 맞으면 로그인·가입 성공 | 실제 사용자 조회·비밀번호 검증·사용자 생성 |
| `src/lib/notion/payments-repository.ts` | Notion data source 전체 조회·1건 조회·상태 갱신 | 다른 저장소(DB 등)로 바꾸려면 같은 함수 형태로 교체. 화면·Route Handler는 `src/lib/payments/data.ts`만 사용 |
| `src/lib/payments/data.ts` | 저장소 호출 + 60초 태그 캐시 | 캐시 정책 변경 지점 |
| `src/lib/payments/summary.ts` | 전체 조회 후 서버에서 집계 | 데이터가 많아지면 DB 집계 쿼리로 교체 |
| `src/lib/api/*` | 내부 Route Handler 호출 | 외부 API를 직접 호출하려면 이 파일들만 수정 |

> ℹ️ 세션 쿠키는 서명되어 위조·만료 연장이 불가능하지만, **로그인 자체는 데모(아무 계정이나 통과)**입니다. 실제 서비스에서는 `src/app/api/auth/*`에 사용자 조회·비밀번호 검증을 반드시 구현하세요. 헤더 표시용 `logged_in` 쿠키는 힌트일 뿐이고 권한 확인에는 쓰지 않습니다.

## 테스트

```bash
npm test             # 1회 실행
npm run test:watch   # 변경 감시
```

테스트 파일은 대상 파일 옆에 `*.test.ts`로 둡니다 (Node 환경, 컴포넌트 테스트 없음). 현재 다음 단위 테스트가 있습니다.

- **지급 요청 도메인**: 상태 전이 규칙, KST 기준 오늘·주·월·연체 판단(UTC 실행 환경 포함), 주·월 합계와 상태별 건수, 계좌 마스킹 형식 판별, NFC 정규화 검색·필터·정렬·페이지, 대시보드 카드 링크
- **Notion 연동**: 속성 → 도메인 변환(빈 값·알 수 없는 상태·잘못된 증빙 URL), 저장소 커서 반복·상한, 오류 코드 → HTTP 상태 변환, 캐시 태그 만료, 상태 변경(재조회·충돌 409·전이 거부)
- **Route Handler**: 지급 요청 목록·상세·상태 변경·요약·새로고침(401·검증 실패·Notion 오류), 로그인·가입 세션 쿠키
- **공통**: 검증 스키마, 포맷 유틸, 페이지 번호 계산, 세션 서명·만료·복귀 경로, 서버 환경변수, 사이트 설정, 예제 레지스트리 무결성
날짜 테스트가 실행 환경에 영향받지 않도록 `vitest.config.mts`에서 시간대를 `Asia/Seoul`로 고정합니다.

## 보안 점검 (npm audit)

```bash
npm audit --omit=dev   # 운영(배포) 의존성만 점검 → 0건이 정상
```

- 전체 `npm audit`를 실행하면 **high 등급 경고 여러 건**이 보이지만, 모두 `braces` 패키지의 DoS 취약점([GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)) 하나에서 연쇄로 보고되는 것입니다.
- 이 경고는 `shadcn` CLI와 `eslint-config-next` 같은 **개발 도구에만** 해당합니다. 브라우저 번들이나 서버 런타임에는 포함되지 않습니다.
- 아직 패치된 `braces` 버전이 없습니다. 패치가 나오면 `npm update`로 해결됩니다.
- ⚠️ **`npm audit fix --force`는 실행하지 마세요.** shadcn을 1.0.0으로, eslint-config-next를 14 버전으로 다운그레이드해서 프로젝트가 깨집니다.
