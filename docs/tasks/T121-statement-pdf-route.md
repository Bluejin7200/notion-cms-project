# T121: 서명 토큰으로 검증하는 PDF 다운로드 API와 내역서 페이지의 다운로드 버튼을 만든다

> Phase 8 | 관련 기능: F015 | 선행 작업: T117, T119 | 크기: M | 상태: 대기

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
- [ ] `next16-docs`: Route Handler에서 `Buffer`/`Uint8Array` 본문으로 `new Response` 반환, `runtime` 세그먼트 설정, `RouteContext<"/api/statements/[id]/pdf">`
- [ ] T117 변경 요약의 헤더 실측 결과 확인

## 구현 단계
- [ ] 1. Route Handler 작성 (`request.nextUrl.searchParams.get("t")`)
- [ ] 2. 다운로드 링크 추가 (버튼 모양은 `cn(buttonVariants(), ...)`)
- [ ] 3. pdf-check 삭제, `Grep "pdf-check|renderSamplePdf" src/` 0건
- [ ] 4. `npm run build` 후 새 라우트 트레이스 파일에 글꼴 포함 확인
- [ ] 5. `curl -sD - -o /tmp/...`(scratchpad 경로) 로 헤더 실측

## 완료 기준
- [ ] 유효 토큰 GET → 200, 위 헤더 5종, 파일명 `지급내역서_<제목>_<YYYYMMDD>.pdf`
- [ ] 위조·만료·`t` 누락·지급완료 아님 → 404 같은 본문
- [ ] `/api/statements/pdf-check` → 404, `Grep "pdf-check" src/` 0건
- [ ] 내역서 페이지 "PDF 다운로드" 클릭 시 다운로드

## 테스트 체크리스트
**Vitest (T122)** — `npx vitest run "src/app/api/statements/[id]/pdf/route.test.ts"`
- [ ] 준비: `vi.mock("server-only")`, `vi.mock("@/lib/statements/data")`, `vi.mock("@/lib/statements/pdf/render")`
- [ ] not-found·`t` 누락·`t` 빈 문자열 → 404, 본문 동일, 렌더 미호출
- [ ] 정상: 200, `content-type`·`content-disposition`(`filename*=UTF-8''`)·`cache-control: private, no-store`·`x-robots-tag`·`content-length`
- [ ] Notion 오류: 429 → 503, unauthorized → 502, object_not_found → 404(not-found와 같은 본문)
- [ ] 렌더 실패 → 500 고정 문구, 원문 메시지 미노출
- [ ] 세션 쿠키 없이도 200 (`getSession` 미사용 확인)

**Playwright MCP (T123)** — 전제: `npm run dev`, 지급완료 건 링크, 쿠키 없는 컨텍스트
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 내역서 페이지 → "PDF 다운로드" `browser_click` | 다운로드 발생, 파일명 `지급내역서_..._YYYYMMDD.pdf` |
| 2 | `browser_network_requests` | `GET /api/statements/<id>/pdf?t=...` 200 |
| 3 | `browser_evaluate`로 `fetch` 후 헤더 확인 | `application/pdf`, `attachment`, `filename*=`, `no-store`, `x-robots-tag` |
| 4 | 토큰 변조 URL로 `fetch` | 404 |
| 5 | `/api/statements/pdf-check` | 404 |
| 6 | 사용자에게 파일 전달 → 육안 확인 | 한글·금액·날짜 정상, 메모·반려 사유 없음 |
- [ ] 콘솔 오류 0건, 375px에서 다운로드 버튼 전체 폭

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
