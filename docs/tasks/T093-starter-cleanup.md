# T093: 스타터킷 예제·섹션 정리 (지급 요청 관리 전용 웹으로)

> Phase 6 | 관련 기능: F013 | 선행 작업: T083, T092 | 크기: M | 상태: 완료 ✅

## 명세
- 배경(2026-12-18 사용자 결정): 홈 숫자·기능 카드·FAQ, 상단 메뉴 "예제", 검색창 "예제" 그룹, `/examples` 페이지가 스타터킷 기술 소개라 과제 담당자가 지급 서비스 대신 스타터킷 설명을 보게 됨 → 지급 요청 관리에 필요한 화면만 남긴다.
- 범위: 예제 시스템 삭제, 홈 섹션을 서비스 내용으로 교체, 메뉴·검색창 정리, 문서·명령 정리. 지급 요청 화면·API·인증 동작은 바꾸지 않는다.
- 홈은 유지한다(F013). `/`에서 바로 로그인으로 보내는 방식은 채택하지 않음.

## 관련 파일
- 삭제: `src/app/(marketing)/examples/`, `src/examples/`, `src/components/examples/`, `src/lib/examples/`, `src/config/examples.ts`·`.test.ts`, `src/components/common/copy-button.tsx`, 예제 전용 `src/components/ui/` 9개(collapsible·hover-card·popover·progress·radio-group·scroll-area·tabs·toggle·toggle-group), `src/components/sections/stats.tsx`, `.claude/commands/example/add.md`, `.claude/commands/api/resource.md`
- 수정: `src/app/(marketing)/page.tsx`, `src/config/site.ts`(+`.test.ts`), `src/components/layout/command-menu.tsx`, `package.json`(`shiki`·`es-toolkit` 제거), `README.md`, `CLAUDE.md`, `.claude/commands/check.md`(예제 언급 시)

## 착수 전 확인
- [x] 삭제 대상이 지급 화면에서 쓰이지 않는지 import 검색으로 재확인 (sections·ui·common·form·motion)
- [x] `next.config`·`tsconfig`·`vitest.config`에 예제 관련 설정(shiki 등)이 있는지

## 구현 단계
- [x] 1. 예제 시스템 파일 삭제, 검색창 "예제" 그룹 삭제
- [x] 2. 예제 전용 UI 컴포넌트 9개·`copy-button` 삭제, `shiki`·`es-toolkit` 의존성 제거
- [x] 3. `siteConfig.mainNav` → 홈·기능(`/#features`)·FAQ(`/#faq`), 불필요한 `links.github` 정리
- [x] 4. 홈: 숫자 섹션 삭제, 기능 카드 4장(대시보드 요약·목록 검색·상세 처리·Notion 연동), FAQ 4개(데모 로그인·데이터 반영 시간·처리 규칙·샘플 데이터), Hero 보조 버튼 "예제 보기" 교체(기능 보기 `/#features`)
- [x] 5. README·CLAUDE.md 예제 설명 삭제, `/example:add`·`/api:resource` 명령 삭제
- [x] 6. `npm run build`·`npm test`·lint·tsc

## 완료 기준
- [x] `grep -rn "examples\|예제" src` 0건 (의도적 예외는 기록)
- [x] `/examples` 404, 상단 메뉴·검색창에 예제 없음
- [x] 홈 기능·FAQ가 지급 서비스 내용
- [x] 빌드·테스트·lint 통과

## 테스트 체크리스트
**Vitest** — `npm test`
- [x] `src/config/site.test.ts` mainNav 기대값을 홈·기능·FAQ 3개로 수정
- [x] 삭제된 모듈을 import하는 테스트 없음

**Playwright MCP (T094)** — 전제: `npm run dev`
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/examples`, `/examples/nextjs` | 404 |
| 2 | 홈 상단 메뉴 | 홈·기능·FAQ, "기능"·"FAQ" 클릭 시 해당 섹션으로 이동 |
| 3 | `⌘K` 검색창 → "예제"·"Tailwind" 입력 | 결과 없음, 대시보드 메뉴·테마 전환은 유지 |
| 4 | 홈 기능 카드·FAQ | 서비스 내용 4장·4개, 펼치기 동작 |
| 5 | 375/768/1280 라이트·다크 | 가로 넘침 없음, 모바일 메뉴 항목 정리 |
| 6 | 로그인 → 대시보드 → 목록 → 상세 | 기존 흐름 그대로 |
- [x] 콘솔 오류 0건

## 변경 요약
**삭제 (코드)**
- 예제 시스템: `src/app/(marketing)/examples/`, `src/examples/`(23개), `src/components/examples/`(6개), `src/lib/examples/`, `src/config/examples.ts`·`.test.ts`
- 예제에서만 쓰던 컴포넌트: `ui/` 9개(collapsible·hover-card·popover·progress·radio-group·scroll-area·tabs·toggle·toggle-group), `common/copy-button`, `motion/animated-number`(착수 후 추가 발견), `sections/stats`
- 의존성: `shiki`, `es-toolkit`(사용처 없음). `globals.css`의 shiki 색상 규칙
- 명령: `.claude/commands/example/add.md`, `.claude/commands/api/resource.md`(삭제된 orders를 틀로 씀)

**수정**
- `src/app/(marketing)/page.tsx`: 숫자 섹션 삭제, "주요 기능" 카드 4장(대시보드 요약·목록 검색·필터·상세 확인·처리·Notion 연동), FAQ 4개(로그인·반영 시간·상태 변경 규칙·샘플 데이터), Hero 보조 버튼 "예제 보기" → "기능 보기"(`/#features`), CTA 설명 서비스 문구로
- `feature-grid.tsx`: 카드 4장에 맞춰 데스크톱 4열(`lg:grid-cols-4`)
- `site.ts`: `mainNav` 홈·기능·FAQ, 쓰지 않던 `links.github` 삭제. `site.test.ts` 기대값 수정
- `command-menu.tsx`: "예제" 그룹 삭제 (페이지·테마만)
- README(스타터킷 안내·기술 스택·라우트·폴더 구조·주요 기능·"예제 추가" 절·테스트 설명), CLAUDE.md(개요·라우트 그룹·"예제 시스템" 절), `/check` 사용 예시
- 에이전트 설명의 옛 경로(T076에서 삭제된 orders·mock) 갱신: `code-reviewer`, `roadmap-generator`, `vitest-writer`

**검증**
- `npm run build` 통과 (정적 페이지 25 → 16, `/examples` 계열 제거), tsc·lint 통과, `npm test` 672개 통과 (예제 레지스트리 테스트 7개 삭제)
- `grep -rn "examples\|예제" src` → `site.test.ts`의 테스트 설명 1건만 (의도적)
- T094 Playwright: ① `/examples`·`/examples/nextjs` 404 ② 상단 메뉴 홈·기능·FAQ, FAQ 클릭 시 `#faq`로 이동 ③ ⌘K 그룹 "페이지·테마", "Tailwind" 검색 결과 0 ④ 기능 카드 4장·FAQ 4개, 펼치기 동작 ⑤ 375/768/1280 × 라이트·다크 가로 넘침 0, 모바일 메뉴 홈·기능·FAQ·대시보드 ⑥ 로그인 → 대시보드 → 목록 → 상세 정상, 로그인 상태 Hero "대시보드로 이동". 새 세션 콘솔 오류 0건 (스크린샷 `.playwright-mcp/t094-*.png`)

**남은 이슈**
- 없음. 배포 사이트 반영은 T084 push 때
