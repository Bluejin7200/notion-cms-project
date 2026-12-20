# T102: `@react-pdf/renderer`와 한글 글꼴로 서버 PDF 생성이 로컬·Vercel에서 되는지 스파이크로 검증

> Phase 7 | 관련 기능: F015 | 선행 작업: - (T101과 병렬 가능) | 크기: M | 상태: 완료

## 명세
- F015는 서버에서 PDF를 만든다. 위험 요소(React 19.2.8·Next 16.5.1 호환, 한글 글꼴 등록, Vercel 함수에 글꼴 파일 포함, 함수 크기·생성 시간)를 실제 구현 전에 확인한다.
- 결과물은 버리지 않고 재사용한다: 글꼴 등록 모듈(`fonts.ts`)과 렌더 함수(`render.tsx`)는 T119에서 내역서 문서로 확장. 확인용 라우트 `GET /api/statements/pdf-check`(로그인 필요, Notion 데이터 없이 고정 한글 문구)는 T121에서 삭제.
- 확인된 사실 (로컬 문서): `@react-pdf/renderer`는 Next 기본 `serverExternalPackages` 목록에 있어 서버 번들에서 자동 제외된다 (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverExternalPackages.md`). 추가 파일 포함은 `outputFileTracingIncludes` (`.../next-config-js/output.md`).
- `[확인 필요]`: 최신 `@react-pdf/renderer`의 React 19 지원 버전, `renderToBuffer`/`renderToStream` API, TTF만 지원하는지(WOFF2 미지원 여부), `Font.register`가 로컬 파일 경로를 받는지, 하이픈 처리(`Font.registerHyphenationCallback`)로 한글 줄바꿈 조정 필요 여부.
- **대안 전환 기준** (ROADMAP 가정 12): 하나라도 해당하면 인쇄 CSS(`@media print` + "PDF로 저장(인쇄)" 버튼)로 전환하고 사용자 확인 후 PRD F015 수정
  1. `--force`·`--legacy-peer-deps` 없이 설치 불가 또는 `npm run build` 실패
  2. 글꼴 등록 후에도 한글 깨짐
  3. 로컬 웜 상태 1쪽 생성 3초 초과
  4. Vercel 배포에서 글꼴 누락·함수 크기 초과가 설정으로 해결되지 않음 (T109에서 확인)

## 관련 파일
- 수정: `package.json`, `package-lock.json` (`@react-pdf/renderer` 추가)
- 생성: `assets/fonts/NotoSansKR-Regular.subset.ttf`, `assets/fonts/NotoSansKR-Bold.subset.ttf`, `assets/fonts/OFL.txt`(라이선스)
- 수정: `next.config.ts` (`outputFileTracingIncludes`)
- 생성: `src/lib/statements/pdf/fonts.ts` (`import "server-only"`, 글꼴 경로·`Font.register` 1회)
- 생성: `src/lib/statements/pdf/render.tsx` (`import "server-only"`, `renderSamplePdf(): Promise<Buffer>` — T119에서 `renderStatementPdf` 추가)
- 생성: `src/app/api/statements/pdf-check/route.ts` (임시, T121에서 삭제)
- 참고: `src/lib/auth/get-session.ts`(401 처리), `src/lib/api/response.ts`(`apiError`), `src/app/api/payments/refresh/route.ts`(짧은 Route Handler 형태)

## 착수 전 확인
- [x] `next16-docs`: `node_modules/next/dist/docs/app/api-reference/config/next-config-js/output.md`의 `outputFileTracingIncludes` 키 형식(라우트 경로 글롭), `serverExternalPackages.md`, Route Handler `runtime` 세그먼트 설정(`node_modules/next/dist/docs/app/api-reference/file-conventions/route-segment-config/` 계열 문서) — Node 런타임이 기본인지
- [x] Context7: `@react-pdf/renderer` 최신 버전의 React 19 지원, `renderToBuffer`, `Font.register` 로컬 경로·TTF 지원
- [x] 글꼴: Noto Sans KR(SIL OFL 1.1) 원본 출처와 라이선스 파일 확보. 서브셋 도구(예: `pyftsubset`)로 U+0020–007E, U+00A0–00FF, U+2000–206F, U+20A9(₩), U+3130–318F, U+AC00–D7A3 범위 생성 (도구 실행은 scratchpad에서, 결과 TTF만 저장소에)

## 구현 단계
- [x] 1. `npm install @react-pdf/renderer` — peer 경고 여부 기록 (`--force` 금지, `npm audit --omit=dev` 결과 기록)
- [x] 2. 서브셋 TTF 2개 생성, 크기 기록, `assets/fonts/`에 저장 + `OFL.txt`
- [x] 3. `fonts.ts`: `path.join(process.cwd(), "assets/fonts/...")`로 경로 계산, 모듈 수준 1회 `Font.register({ family: "NotoSansKR", fonts: [...] })`, 단어 단위 하이픈 비활성 콜백 `[확인 필요]`
- [x] 4. `render.tsx`: 한글·숫자·₩·괄호가 섞인 샘플 문서(A4 1쪽)를 `renderToBuffer`로 만드는 `renderSamplePdf()`
- [x] 5. `next.config.ts`: `outputFileTracingIncludes: { "/api/statements/**": ["./assets/fonts/**"] }` (키 형식은 문서로 확정)
- [x] 6. `pdf-check/route.ts`: `getSession()` 없으면 401 → `renderSamplePdf()` → `new Response(buffer, { headers: { "Content-Type": "application/pdf", "Content-Disposition": "attachment; filename=\"pdf-check.pdf\"", "Cache-Control": "private, no-store" } })`
- [x] 7. `npm run build` 통과 확인, `.next` 트레이스 파일(`.next/server/app/api/statements/pdf-check/route.js.nft.json`)에 글꼴 경로 포함 여부 확인
- [x] 8. 생성 시간 측정 (dev 서버 웜 상태 5회 평균) → 진행 메모에 버전·크기·시간·결론 기록
- [x] 9. 실패 기준 해당 시 작업 중단 → 사용자에게 대안(인쇄 CSS) 보고

## 완료 기준
- [x] 로그인 후 `GET /api/statements/pdf-check` → 200, `content-type: application/pdf`, 본문 첫 5바이트 `%PDF-`
- [x] 사용자가 내려받은 PDF를 열어 한글·₩·숫자가 정상 표시됨을 확인 (작업 파일에 기록) — 2026-12-20 사용자 확인
- [x] 미인증 요청 → 401
- [x] `npm run build`·`npm run lint` 통과, 트레이스에 글꼴 포함 확인
- [x] ROADMAP 진행 메모에 "진행" 또는 "대안 전환" 결론과 근거(버전·글꼴 크기·생성 시간) 기록

## 테스트 체크리스트
**Vitest (T103)** — `npx vitest run src/lib/statements/pdf/render.test.ts src/app/api/statements/pdf-check/route.test.ts`
- [x] 준비: `vi.mock("server-only", () => ({}))`, 세션 모킹 `vi.mock("@/lib/auth/get-session")`
- [x] 정상: `renderSamplePdf()` 결과가 `Buffer`이고 앞 5바이트가 `%PDF-`, 길이 > 1KB
- [x] 글꼴: 글꼴 파일 경로 2개가 실제로 존재(`fs.existsSync`)
- [x] 라우트: 세션 없음 → 401, 렌더 미호출 / 세션 있음 → 200, `content-type`·`content-disposition`·`cache-control: private, no-store`
- [x] 실패: 렌더 함수가 throw → 500 고정 문구(원문 메시지 미노출)

**Playwright MCP (T104)** — 전제: `npm run dev`
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 비로그인으로 `browser_navigate` `/api/statements/pdf-check` | 401 JSON, `browser_network_requests` 401 |
| 2 | 데모 로그인 후 `browser_evaluate`로 `fetch("/api/statements/pdf-check")` 상태·헤더 확인 | 200, `application/pdf`, `content-disposition`에 `attachment` |
| 3 | 같은 주소 이동 시 다운로드 발생 | 다운로드 파일 `pdf-check.pdf` |
| 4 | 사용자에게 파일 전달 → 육안 확인 | 한글 깨짐 없음 (결과 기록) |
- [x] 콘솔 오류 0건 (UI 없음, 375·1280px 확인 생략: 화면 없음)

## 변경 요약
**결론: 진행** (대안 전환 기준 1~3 해당 없음, 4는 T109 배포에서 확인)

- 설치: `@react-pdf/renderer` 4.9.2 (peer `react ^19.0.0` 포함, peer 경고 없음, `--force` 불필요). `npm audit --omit=dev` 0건 (전체 감사의 semver moderate 1건은 개발 의존성)
- 글꼴: Google Fonts 저장소 `ofl/notosanskr/NotoSansKR[wght].ttf`(OFL 1.1)를 fontTools로 400·700 정적 인스턴스화 → `pyftsubset`(명세 범위, 힌팅 제거) → `assets/fonts/NotoSansKR-{Regular,Bold}.subset.ttf` 각 2.4MB(글리프 11,492자), `OFL.txt` 함께 저장. 도구는 scratchpad에서만 실행
- `Font.register`는 로컬 TTF 절대 경로(`process.cwd()` 기준)를 그대로 받음. `renderToBuffer`로 Buffer 생성
- 한글 줄바꿈: 콜백이 문자열 조각을 돌려주면 끊긴 자리에 `-`가 붙음(`@react-pdf/textkit` `normalizeHyphenatedWord`). 한글이 든 단어는 `{ string, hyphen: null }` 글자 조각으로 돌려 하이픈 없이 줄바꿈, 한글 없는 단어(영문·금액·날짜)는 나누지 않음
- `next.config.ts`: `outputFileTracingIncludes: { "/api/statements/**": ["./assets/fonts/**/*"] }` → 빌드 후 `pdf-check/route.js.nft.json`에 글꼴 3개 포함, 다른 라우트 트레이스에는 없음. Node 런타임이 기본이라 `runtime` 지정 안 함
- 생성 시간 (dev 웜, curl `time_total`): 15.1·14.7·13.0·18.5·19.1ms → 평균 약 16ms (첫 요청 43ms), PDF 18KB (사용 글리프만 임베드)
- 검증: Vitest 13개 통과(T103), Playwright 시나리오 1~3 통과(T104, 콘솔 오류는 시나리오 1의 401 기록뿐), PDF를 PNG로 변환해 한글·₩·Bold·긴 문장 줄바꿈 정상 확인. 시나리오 4(사용자 육안 확인) 2026-12-20 정상 확인
- 남은 이슈: Vercel 함수 크기·글꼴 포함은 T109 배포에서 확인, `pdf-check` 라우트·테스트는 T121에서 삭제
