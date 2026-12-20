# T117: 로그인 없이 서명 링크로 여는 공개 지급 내역서 페이지 `/statements/[id]`를 만든다

> Phase 8 | 관련 기능: F014 | 선행 작업: T112 | 크기: M | 상태: 완료

## 명세
- (2026-12-18 prd-validator) 동적 페이지 기본 `Cache-Control`이 `private, no-cache, no-store`이므로 `headers()` 설정 없이 실측만 한다. robots·referrer는 정적 `export const metadata`로 둔다(`generateMetadata`는 스트리밍되어 body 끝에 붙을 수 있음). `notFound()` 응답은 자동 noindex.
- 요청자는 웹앱에 로그인하지 않는다. `/statements/[id]?t=<토큰>`으로 열면 서버 컴포넌트가 `getStatement(id, t, new Date())`로 조회해 내역서를 렌더한다.
- **공개 라우트**: `src/proxy.ts` matcher(`/dashboard/:path*`, `/login`, `/signup`)에 추가하지 않는다. 마케팅(헤더·푸터)·대시보드(사이드바) 레이아웃과 분리된 `src/app/statements/layout.tsx` 사용 — 서비스명 한 줄과 본문만, 로그인·메뉴 링크 없음.
- 실패 처리 (ROADMAP 가정 7): `not-found` 결과·`t` 누락·배열 값 → `notFound()` → `src/app/statements/[id]/not-found.tsx` "내역서를 찾을 수 없습니다. 링크가 만료되었거나 올바르지 않습니다. 발급한 담당자에게 새 링크를 요청해 주세요." (모든 원인에 같은 문구·같은 상태 코드 404)
- Notion 장애(throw): `toNotionHttpError`로 판별해 429·5xx는 오류 안내("잠시 후 다시 시도해 주세요.") — `src/app/statements/[id]/error.tsx` 또는 페이지 안 분기. 404 계열은 not-found와 동일 처리.
- 메타데이터: `robots: { index: false, follow: false }`, `referrer: "no-referrer"`(토큰이 Referer로 새지 않게) `[확인 필요: Metadata referrer 지원]`, 제목 "지급 내역서".
- 캐시: 캐시하지 않음. `searchParams`를 읽어 동적 렌더링. `next.config.ts` `headers()`로 `/statements/:path*`에 `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow` `[확인 필요: 동적 페이지 응답에 headers() 값이 Next 기본 Cache-Control보다 우선하는지]`.
- 화면: 카드 1장 — 제목 "지급 내역서", 건 제목, 표(요청자·수령처·계좌·금액·분류·지급 예정일·지급일), 하단 "발급 일시 … · 링크 만료일 …", "지급완료" 배지. 인쇄해도 읽을 수 있게 단순 구성(다크 모드에서도 대비 유지). PDF 버튼은 T121에서 추가.
- 노출 금지: 메모·반려 사유·증빙·Notion URL·페이지 id(본문).

## 관련 파일
- 생성: `src/app/statements/layout.tsx`
- 생성: `src/app/statements/[id]/page.tsx` (서버 컴포넌트, `PageProps<"/statements/[id]">`)
- 생성: `src/app/statements/[id]/not-found.tsx`
- 생성(필요 시): `src/app/statements/[id]/error.tsx` (`"use client"`)
- 생성: `src/components/statements/statement-view.tsx` (서버 컴포넌트로 표시만)
- 수정: `next.config.ts` (`headers()`)
- 참고: `src/lib/statements/data.ts`(T112), `src/components/payments/payment-detail.tsx`(`DetailItem` 정의 목록 구성), `src/components/payments/payment-status-badge.tsx`, `src/lib/format.ts`(`formatCurrency`·`formatIsoDate`), `src/app/not-found.tsx`, `src/app/(auth)/layout.tsx`(중앙 카드 레이아웃)

## 착수 전 확인
- [x] `next16-docs`: 페이지 `params`·`searchParams` Promise와 `PageProps` 타입(`node_modules/next/dist/docs/app/api-reference/file-conventions/page.md`), `notFound()`와 중첩 `not-found.tsx`(`.../file-conventions/not-found.md`), Metadata `robots`·`referrer`(`.../functions/generate-metadata.md`), `headers()` 설정(`.../config/next-config-js/headers.md`)과 동적 페이지 `Cache-Control` 관계, `error.tsx`
- [x] `notFound()`가 HTTP 404 상태로 응답되는지(스트리밍 전에 호출) 확인

## 구현 단계
- [x] 1. 레이아웃 작성 (`<main>` 중앙 정렬, 최대 폭 2xl, 서비스명 텍스트만)
- [x] 2. 페이지: `const { id } = await params`, `const { t } = await searchParams`, 문자열이 아니면 `notFound()`
- [x] 3. `getStatement` 호출 → not-found면 `notFound()`, throw면 `toNotionHttpError`로 404 계열은 `notFound()`, 나머지는 오류 화면
- [x] 4. `statement-view.tsx` 작성 (`formatCurrency`·`formatIsoDate` 재사용, `null`은 `-`)
- [x] 5. `metadata` 내보내기, `next.config.ts` `headers()` 추가
- [x] 6. `curl -I`로 응답 상태·헤더 실측, 결과를 변경 요약에 기록

## 완료 기준
- [x] 쿠키 없는 요청으로 유효 링크 → 200, 내역서 항목 9개 표시
- [x] 위조·`t` 누락·다른 건 id·없는 id → 모두 404, 같은 문구
- [x] 응답 헤더에 `cache-control`(`no-store` 포함)·`x-robots-tag`, HTML에 `<meta name="robots" content="noindex, nofollow">`
- [x] HTML 본문에 메모·반려 사유·증빙 문구·`notion.so` 없음
- [x] `/dashboard` 계열·로그인 리다이렉트 동작 변화 없음

## 테스트 체크리스트
**Vitest**
- (테스트 대상 아님: 페이지는 `.tsx` 서버 컴포넌트로 프로젝트가 컴포넌트 테스트를 하지 않음. 조회·판정 로직은 T113 `getStatement` 테스트, 변환은 T111에서 검증)

**Playwright MCP (T118)** — 전제: `npm run dev`, T116으로 얻은 지급완료 건 링크, **새 브라우저 컨텍스트(쿠키 없음)** 또는 로그아웃 상태
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 로그아웃 상태로 링크 `browser_navigate` → `browser_snapshot` | 로그인 페이지로 가지 않고 내역서 표시, 사이드바·마케팅 헤더 없음 |
| 2 | 스냅샷 텍스트 확인 | 요청자·수령처·계좌(마스킹)·금액·분류·지급 예정일·지급일·발급 일시·만료일 있음, "메모"·"반려 사유"·"증빙" 없음 |
| 3 | `browser_network_requests`로 문서 응답 확인 | 200, `cache-control`에 `no-store`, `x-robots-tag` 있음 |
| 4 | `browser_evaluate`로 `document.querySelector('meta[name=robots]').content` | `noindex, nofollow` |
| 5 | `t` 마지막 글자 변경 | 404, "내역서를 찾을 수 없습니다" |
| 6 | `t` 파라미터 삭제 | 5와 같은 화면·상태 |
| 7 | 경로 id만 다른 지급완료 건 id로 변경 | 5와 같은 화면·상태 |
| 8 | 존재하지 않는 형식의 id(`abc`) + 아무 `t` | 5와 같은 화면, Notion 호출 없음(서버 로그에 `[notion]` 없음) |
| 9 | `browser_resize` 375px·1280px, 다크 모드(`prefers-color-scheme`) | 표 줄바꿈 정상, 가로 넘침 없음 |
- [x] 콘솔 오류 0건(404 시나리오의 문서 404 제외), 하이드레이션 경고 0건

## 변경 요약
- 생성 `src/app/statements/layout.tsx`: 서비스명 텍스트 한 줄(링크 아님) + 최대 폭 2xl 본문. 로그인·메뉴 링크 없음, 인쇄 시 배경 제거
- 생성 `src/app/statements/[id]/page.tsx`: `PageProps<"/statements/[id]">`, `t`가 문자열이 아니면(누락·배열) `notFound()`, `getStatement` 결과 not-found → `notFound()`. throw는 `toNotionHttpError`로 404 계열이면 `notFound()`, 그 외는 페이지 안 "내역서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요." 카드(`error.tsx`는 만들지 않음). 정적 `metadata`: 제목 "지급 내역서", `robots: { index: false, follow: false }`, `referrer: "no-referrer"`
- 생성 `src/app/statements/[id]/not-found.tsx`: 모든 실패 원인에 같은 문구
- 생성 `src/components/statements/statement-view.tsx`: 카드 1장, 정의 목록 7행(요청자·수령처·계좌·금액·분류·지급 예정일·지급일) + 하단 발급 일시·링크 만료일, 지급완료 배지. 모바일은 라벨 위·값 아래, sm 이상은 2열
- 수정 `next.config.ts`: `headers()`로 `/statements/:path*`에 `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`
- 착수 전 확인(Next 16 로컬 문서): `notFound()`는 스트리밍 시작 전이면 404, 시작 후면 200 → 이 경로에 `loading.tsx`·Suspense를 두지 않음. `notFound()` 응답은 자동 noindex. Metadata `referrer`는 `'no-referrer'` 지원
- 실측(curl, 쿠키 없음)
  - dev: 유효 200, `Cache-Control: no-store`(dev는 Next 기본값이 우선), `X-Robots-Tag`·`Referrer-Policy` 있음, meta robots `noindex, nofollow`·meta referrer `no-referrer`. 위조·`t` 누락·`t` 두 개·다른 건 id(요청 건·다른 지급완료 건)·`abc` → 모두 404, 같은 문구. 404 응답에도 같은 헤더
  - 운영 빌드(`next start -p 3100`): 유효 200·위조 404 모두 `Cache-Control: private, no-store` (설정값 적용), `ƒ /statements/[id]` 동적 렌더링
  - HTML에 메모·반려 사유·증빙·`notion.so`·`lastEdited` 없음. `/dashboard` 미인증 307 → `/login?next=%2Fdashboard` 그대로
- 테스트: 페이지는 `.tsx`라 Vitest 대상 아님(판정 로직은 T113). 전체 838개 통과, lint·tsc·build 통과
- 화면 검증(T118, 로그아웃 상태): 1 로그인 이동 없이 내역서 표시, 사이드바·마케팅 헤더 없음, 링크 0개 / 2 항목 9개 표시·노출 금지 문구 없음 / 3·4 헤더·meta 확인 / 5~8 위조·누락·다른 id·`abc` 모두 404 같은 화면 / 9 1280px·375px 가로 넘침 없음, 다크 모드 적용 확인
- 결정
  - Notion 장애 화면은 HTTP 200으로 응답(페이지 안 분기). `no-store`·noindex가 함께 붙으므로 캐시·색인 위험 없음
  - 운영 모드에서 `SESSION_SECRET`이 없으면 서명 키 오류가 "불러오지 못했습니다" 화면으로 나온다(배포 환경에는 설정돼 있음)
- 남은 이슈: dev 모드에서만 내역서 404 화면에 React 경고 "Encountered a script tag while rendering React component"(next-themes `<script>`)가 1건 찍힘. 운영 빌드에서는 나오지 않음(콘솔에 문서 404만)
