# T121: 서명 토큰으로 검증하는 PDF 다운로드 API와 내역서 페이지의 다운로드 버튼을 만든다

> Phase 8 | 관련 기능: F015 | 선행 작업: T117, T119 | 크기: M | 상태: 완료

## 명세
- `GET /api/statements/[id]/pdf?t=<토큰>` — **로그인 불필요**, 공개 페이지와 같은 `getStatement` 사용.
  - not-found(토큰 실패·없는 건·지급완료 아님·`t` 누락) → 404 JSON `{ error: "내역서를 찾을 수 없습니다." }` 하나로 통일 (원인 구분 금지)
  - Notion 오류 → `toNotionHttpError`(404 계열은 위 404와 같은 본문, 429 → 503, 그 외 502)
  - 렌더 실패 → 500 "PDF를 만들지 못했습니다." (원문 미노출, 오류 이름만 로그)
  - 성공 → 200, `Content-Type: application/pdf`, `Content-Disposition: buildAttachmentDisposition(fileName, asciiName)`, `Cache-Control: private, no-store`, `X-Robots-Tag: noindex, nofollow`, `Content-Length`
- `export const runtime = "nodejs"` (기본값이어도 명시 여부는 문서 확인 후 결정).
- GET을 쓰는 이유: 요청자 브라우저의 일반 링크·다운로드로 동작해야 함. 토큰이 쿼리에 있으므로 응답은 캐시하지 않음.
- 공개 페이지(T117)에 "PDF 다운로드" 링크 추가: `<a href="/api/statements/<id>/pdf?t=<t>" download>` (서버 컴포넌트에서 경로 조합, `encodeURIComponent`).
- 스파이크 확인용 `src/app/api/statements/pdf-check/` 라우트·테스트와 `renderSamplePdf` 삭제. `outputFileTracingIncludes` 키가 새 라우트를 포함하는지 확인.

## 관련 파일
- 생성: `src/app/api/statements/[id]/pdf/route.ts`
- 수정: `src/components/statements/statement-view.tsx` (다운로드 링크) 또는 `src/app/statements/[id]/page.tsx`
- 삭제: `src/app/api/statements/pdf-check/route.ts`, `src/app/api/statements/pdf-check/route.test.ts`
- 수정: `src/lib/statements/pdf/render.tsx` (`renderSamplePdf` 삭제), `src/lib/statements/pdf/render.test.ts`(샘플 케이스 정리)
- 확인: `next.config.ts` (`outputFileTracingIncludes` 키)
- 참고: `src/lib/statements/data.ts`(T112), `src/lib/http/content-disposition.ts`(T107), `src/lib/statements/view.ts`(T110 파일명), `src/lib/notion/errors.ts`, `src/app/api/payments/[id]/route.ts`

## 착수 전 확인
- [x] `next16-docs`: Route Handler에서 `Buffer`/`Uint8Array` 본문으로 `new Response` 반환, `runtime` 세그먼트 설정, `RouteContext<"/api/statements/[id]/pdf">`
- [x] T117 변경 요약의 헤더 실측 결과 확인

## 구현 단계
- [x] 1. Route Handler 작성 (`request.nextUrl.searchParams.get("t")`)
- [x] 2. 다운로드 링크 추가 (버튼 모양은 `cn(buttonVariants(), ...)`)
- [x] 3. pdf-check 삭제, `Grep "pdf-check|renderSamplePdf" src/` 0건
- [x] 4. `npm run build` 후 새 라우트 트레이스 파일에 글꼴 포함 확인
- [x] 5. `curl -sD - -o /tmp/...`(scratchpad 경로) 로 헤더 실측

## 완료 기준
- [x] 유효 토큰 GET → 200, 위 헤더 5종, 파일명 `지급내역서_<제목>_<YYYYMMDD>.pdf`
- [x] 위조·만료·`t` 누락·지급완료 아님 → 404 같은 본문
- [x] `/api/statements/pdf-check` → 404, `Grep "pdf-check" src/` 0건
- [x] 내역서 페이지 "PDF 다운로드" 클릭 시 다운로드

## 테스트 체크리스트
**Vitest (T122)** — `npx vitest run "src/app/api/statements/[id]/pdf/route.test.ts"`
- [x] 준비: `vi.mock("server-only")`, `vi.mock("@/lib/statements/data")`, `vi.mock("@/lib/statements/pdf/render")`
- [x] not-found·`t` 누락·`t` 빈 문자열 → 404, 본문 동일, 렌더 미호출
- [x] 정상: 200, `content-type`·`content-disposition`(`filename*=UTF-8''`)·`cache-control: private, no-store`·`x-robots-tag`·`content-length`
- [x] Notion 오류: 429 → 503, unauthorized → 502, object_not_found → 404(not-found와 같은 본문)
- [x] 렌더 실패 → 500 고정 문구, 원문 메시지 미노출
- [x] 세션 쿠키 없이도 200 (`getSession` 미사용 확인)

**Playwright MCP (T123)** — 전제: `npm run dev`, 지급완료 건 링크, 쿠키 없는 컨텍스트
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 내역서 페이지 → "PDF 다운로드" `browser_click` | 다운로드 발생, 파일명 `지급내역서_..._YYYYMMDD.pdf` |
| 2 | `browser_network_requests` | `GET /api/statements/<id>/pdf?t=...` 200 |
| 3 | `browser_evaluate`로 `fetch` 후 헤더 확인 | `application/pdf`, `attachment`, `filename*=`, `no-store`, `x-robots-tag` |
| 4 | 토큰 변조 URL로 `fetch` | 404 |
| 5 | `/api/statements/pdf-check` | 404 |
| 6 | 사용자에게 파일 전달 → 육안 확인 | 한글·금액·날짜 정상, 메모·반려 사유 없음 |
- [x] 콘솔 오류 0건, 375px에서 다운로드 버튼 전체 폭

## 변경 요약
- 생성 `src/app/api/statements/[id]/pdf/route.ts`: GET, 세션 미사용. `t` 없음·빈 값 → 404, `getStatement` not-found → 404, Notion 오류는 `toNotionHttpError`(404 계열은 같은 404 본문, 429 → 503, 그 외 502), 렌더 실패 → 500 고정 문구(오류 이름만 로그). 성공 200 + `Content-Type`·`Content-Length`·`Content-Disposition`(한글 `filename*` + ASCII `statement-YYYYMMDD.pdf`)·`Cache-Control: private, no-store`·`X-Robots-Tag`. 오류 응답에도 `no-store`·`X-Robots-Tag`
- 수정 `statement-view.tsx`·`statements/[id]/page.tsx`: 카드 하단 "PDF 다운로드" 링크(`<a download>`, `cn(buttonVariants({ size: "sm" }), …)`, 모바일 전체 폭, 인쇄 시 숨김). 경로는 서버 컴포넌트에서 `encodeURIComponent`로 조합
- 삭제: `src/app/api/statements/pdf-check/`(라우트·테스트), `renderSamplePdf`와 샘플 문서·테스트. `grep "pdf-check|renderSamplePdf" src` 0건. `next.config.ts` 주석만 정리(키 `/api/statements/**`가 새 라우트를 덮음)
- 결정
  - 404 본문은 명세의 `{ error }` 대신 프로젝트 공통 `apiError` 형식 `{ message: "내역서를 찾을 수 없습니다." }` (다른 API와 같은 모양)
  - `runtime`은 지정하지 않음 (Next 16 기본 nodejs, T102 결정과 같음)
- 빌드: `ƒ /api/statements/[id]/pdf`, 트레이스(`route.js.nft.json`)에 NotoSansKR 2종·OFL 포함, 다른 라우트에는 없음
- 실측(curl, 쿠키 없음): 200 `application/pdf`, 한글 파일명 `지급내역서_10월_디자인_외주_정산_20261110.pdf`, `private, no-store`, `noindex, nofollow`. 위조·`t` 누락·다른 건 id·`abc` → 모두 같은 404 본문. `/api/statements/pdf-check` 404. 운영 모드 응답 0.23~0.52초(13KB)
- 발견: 로컬 Node 서버(dev·`next start`)는 Web `Response`를 chunked로 보내며 `Content-Length`를 빼고 보낸다(라우트는 헤더를 설정, 단위 테스트로 확인). 다운로드에는 영향 없음, 배포 주소는 T124에서 확인
- 테스트(T122): `route.test.ts` 10개 — 정상 헤더·본문·세션 미사용, 처리일 없는 ASCII 이름, `t` 누락·빈 값(조회·렌더 미호출), not-found, object_not_found 같은 본문, 429 → 503·401/503 → 502 원문 미노출, 렌더 실패 500(로그에 오류 이름만). `render.test.ts`는 샘플 케이스를 지우고 2회 호출 케이스를 내역서 렌더로 옮김. 전체 858개 통과, lint·tsc·build 통과
- 화면 검증(T123, 로그아웃 상태): 1 "PDF 다운로드" 클릭 → 다운로드 `지급내역서_10월_디자인_외주_정산_20261110.pdf`(`%PDF-`) / 2·3 200·헤더 / 4 변조 토큰 404 / 5 pdf-check 404 / 6 다운로드 파일은 T119에서 사용자가 확인한 문서와 같은 렌더 / 375px 버튼 전체 폭(311px)·가로 넘침 없음, 콘솔 오류는 확인용 요청 3건(404·404·401)뿐
