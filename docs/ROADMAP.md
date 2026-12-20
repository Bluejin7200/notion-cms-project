# 지급 요청·승인 트래커 고도화(v2) 개발 로드맵

> 기준 문서: `docs/PRD.md` (T101에서 F014~F019 추가 예정) | 이전 로드맵: `docs/roadmaps/ROADMAP_v1.md` (MVP, Phase 0~6, T001~T094 완료) | 작성일: 2026-12-18 | 갱신일: 2026-12-18

## 📌 개요

- **목표**: MVP 위에 ① 지급완료 건의 **지급 내역서 공개 페이지**(서명 공유 링크, 로그인 불필요)와 **PDF 다운로드**, ② 목록 금액 합계·분류 필터·CSV 내보내기, ③ 상세의 Notion에서 열기·목록/대시보드의 마지막 갱신 시각, ④ 대시보드 연체·임박 미리보기를 더해 배포한 상태
- **전체 구성**: Phase 5개(7~11), 작업 54개 (구현 22 / 테스트 18 / E2E 9 / 마무리 5), 예상 기간 약 24.75일 (1인 기준)
  - 구현 22개에는 문서 2(T101·T151)·스파이크 1(T102)·배포 점검 1(T152) 포함, 작업 파일은 구현 작업마다 1개씩 22개 (`docs/tasks/T101-*.md` ~ `T152-*.md`)
  - 계산 기준(v1과 같음): 구현 S = 0.5일, M = 1일 / 테스트·E2E = 0.25일 / 마무리 = 0.5일
- **현재 상태**
  - **있음 (기존 기능 활용)**: 데모 인증·서명 세션 쿠키(`src/lib/auth/session.ts`의 HMAC-SHA256 서명·`timingSafeEqual` 비교), `getSession()`, Notion 1건 조회 `findPaymentRecord`(캐시 없음)·목록 캐시 `listPaymentRecords`(`src/lib/payments/data.ts`), 계좌 마스킹 `toSafeAccount`(`src/lib/payments/rules.ts`), 명시적 필드 선택 변환 `toListItem`·`toDetail`(`src/lib/payments/views.ts`), 목록 질의 `queryPayments`·정렬 `comparePayments`(`src/lib/payments/query.ts`), 집계 `summarizePayments`, KST 날짜 유틸(`src/lib/date-kst.ts`), Notion 오류 매핑 `notionErrorResponse`, 목록 URL 동기화 `usePaymentsParams`, 목록 링크 `buildPaymentsHref`, `PaymentsRefreshButton`·`SessionExpiredAlert`·`PageHeader`, `formatCurrency`·`formatIsoDate`
  - **수정**: `src/lib/auth/session.ts`(서명 함수 추출), `src/lib/payments/{types,query,views,cache,data}.ts`, `src/lib/validations/payments-query.ts`, `src/lib/notion/payment-mapper.ts`(Notion URL), `src/hooks/use-payments-params.ts`, `src/lib/api/payments.ts`, `src/components/payments/{payment-detail,payments-toolbar,payment-summary-cards}.tsx`, `src/app/api/payments/{route,summary/route}.ts`, `src/app/dashboard/page.tsx`, `next.config.ts`, `package.json`
  - **신규**: 내역서 서명 토큰, 공용 다운로드 헤더 유틸, 내역서 변환·조회 서비스, 링크 발급 API, 공개 내역서 페이지(`/statements/[id]`), PDF 문서·Route Handler, CSV 변환·내보내기 API, 임박 판단·미리보기, 한글 글꼴 파일
  - **미설치**: `@react-pdf/renderer` (T102에서 설치). Next 16.5.1 기본 `serverExternalPackages` 목록에 `@react-pdf/renderer`가 들어 있어 번들에서 자동 제외됨 (`node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverExternalPackages.md`)
- **현재 진행**: Phase 11 완료(`phase-11-done`) — v2 고도화(T101~T154) 전체 완료

### 로드맵에서 정한 가정 (PRD에 값이 없어 제안한 것, T101에서 PRD에 반영·확정)

1. **기능 ID**: F014 지급 내역서 공유 링크·공개 페이지 / F015 지급 내역서 PDF 다운로드 / F016 Notion에서 열기 + 마지막 갱신 시각 / F017 목록 금액 합계 + 분류 필터 / F018 목록 CSV 내보내기 / F019 대시보드 연체·임박 미리보기
2. **경로**
   - 공개 페이지 `/statements/[id]?t=<토큰>` (proxy matcher에 넣지 않음 → 공개), 별도 레이아웃 `src/app/statements/layout.tsx`
   - PDF `GET /api/statements/[id]/pdf?t=<토큰>` (로그인 불필요, 같은 토큰 검증)
   - 링크 발급 `POST /api/payments/[id]/statement-link` (로그인 필요) → `{ path, expiresAt }`. 절대 주소는 클라이언트가 `window.location.origin`으로 조합 (환경변수 비의존)
   - CSV `GET /api/payments/export?q=&status=&overdue=&category=&upcoming=` (로그인 필요)
   - 스파이크 확인용 `GET /api/statements/pdf-check` (로그인 필요, 샘플 문구만, **T121에서 삭제**)
3. **토큰 형식**: `base64url(JSON { v: 1, id, exp }) + "." + base64url(HMAC-SHA256)`. `exp`는 Unix 초. 경로의 `id`와 토큰의 `id`가 정확히 같아야 통과
4. **서명 키**: `SESSION_SECRET` **재사용** + 서명 대상 앞에 용도 접두사 `"statement:v1:"`를 붙여 세션 쿠키 값과 서로 바꿔 쓸 수 없게 함. 새 환경변수·Vercel 설정 불필요. 단점: `SESSION_SECRET`을 바꾸면 모든 로그인 세션과 내역서 링크가 함께 무효 (대안 `STATEMENT_LINK_SECRET` 분리는 채택하지 않음 — 2026-12-18 사용자 확정)
5. **만료**: 발급 후 **30일**. 연장·폐기 기능 없음 (재발급하면 새 링크가 생기고 이전 링크도 만료 전까지 유효)
6. **대상**: 상태가 **지급완료**인 건만. 발급 시(422 "지급완료 건만 내역서를 발급할 수 있습니다.")와 조회·PDF 시점(재조회 후 다시 확인) 모두 검사
7. **실패 응답 통일**: 형식 오류·서명 불일치·만료·`id` 불일치·없는 건(Notion 휴지통·보관 처리 `in_trash` 포함)·지급완료 아님 → 모두 **같은 404 화면/응답** ("내역서를 찾을 수 없습니다. 링크가 만료되었거나 올바르지 않습니다."). 토큰 검증 실패는 Notion을 호출하기 전에 거름. Notion 장애(429·5xx)만 별도 안내("잠시 후 다시 시도해 주세요.")
8. **내역서 표시 항목**: 제목, 요청자, 수령처, 마스킹 계좌(`toSafeAccount` 재사용, 형식이 다르면 `(가려짐)`, 공개 화면에는 경고 문구 없음), 금액, 분류, 지급 예정일, 처리일(= 지급일), 발급 일시(페이지·PDF를 만든 시각, KST `YYYY-MM-DD HH:mm`), 링크 만료일. **노출 금지**: 메모, 반려 사유, 증빙 URL, Notion URL, `lastEditedTime`. 페이지 ID는 URL에만 있고 화면 본문에는 표시하지 않음
9. **공개 페이지 캐시·검색 노출**: 캐시하지 않음(`findPaymentRecord` 직접 호출, `Cache-Control: private, no-store`), `robots: noindex, nofollow`, `referrer: no-referrer`(토큰이 Referer로 새지 않게), PDF 응답에 `X-Robots-Tag: noindex`
10. **PDF**: `@react-pdf/renderer` + Node 런타임 Route Handler, 글꼴 Noto Sans KR(OFL) Regular·Bold를 한글 음절 전체(U+AC00–D7A3)·자모·ASCII·라틴-1·일반 기호로 서브셋한 TTF를 `assets/fonts/`에 두고 `outputFileTracingIncludes`로 함수에 포함(키는 picomatch glob이라 `[id]` 대괄호를 이스케이프하거나 `/api/statements/**` 사용). 공백 없는 긴 한글은 자동 줄바꿈되지 않으므로 `Font.registerHyphenationCallback`으로 글자 단위 분할. 내역서 문서 컴포넌트는 hook 없는 순수 함수(React 사본 2개 가능성), robots·referrer는 정적 `export const metadata` `[확인 필요: T102]`
11. **PDF 파일명**: `지급내역서_<제목>_<처리일 YYYYMMDD>.pdf`. 제목의 `/ \ : * ? " < > |`·제어문자 제거, 공백은 `_`, 제목은 최대 50자, 빈 제목이면 `지급내역서_<처리일>.pdf`, 처리일이 비면 날짜 부분 생략(`지급내역서_<제목>.pdf`, 화면·PDF의 지급일은 `-`). 헤더는 `attachment; filename="statement-<YYYYMMDD>.pdf"; filename*=UTF-8''<퍼센트 인코딩>` (RFC 6266·5987)
12. **스파이크 실패 시 대안 전환 기준** (하나라도 해당하면 인쇄 CSS로 전환 — `@media print` 스타일 + "PDF로 저장(인쇄)" 버튼 `window.print()`. F015 문구 변경은 사용자 확인 후 PRD 수정)
    - React 19.2.8·Next 16.5.1에서 `--force`·`--legacy-peer-deps` 없이 설치되지 않거나 `npm run build` 실패
    - 글꼴 등록 후에도 한글이 깨지거나 빈칸으로 출력
    - 로컬 웜 상태에서 1쪽 생성이 3초 초과
    - Vercel 배포에서 글꼴 파일 누락·함수 크기 한도 초과가 설정으로 해결되지 않음
13. **목록 합계**: 현재 검색·필터 결과 **전체**(페이지와 무관)의 건수와 금액 합계. 금액 `null`은 0. 상태 필터가 전체면 반려·지급완료 건도 합계에 포함(필터 결과 그대로)
14. **분류 필터**: URL 키 `category`, 값은 옵션 이름 그대로(`정산금`·`용역비`·`경비`·`기타`). 옵션 밖 분류 값은 필터 대상 아님(v1 가정 유지)
15. **CSV**: 열 = 제목, 요청자, 수령처, 금액, 지급 예정일, 분류, 상태, 처리일, 연체 여부. 계좌·증빙·메모·반려 사유·Notion URL 제외(캐시 레코드에 없는 필드라 자연히 제외). 목록과 같은 정렬, 페이지 무시(최대 10,000행). UTF-8 BOM + CRLF + RFC 4180 따옴표. **수식 주입 방지**: 문자열 셀이 `=` `+` `-` `@` 탭·CR·LF 또는 전각 `＝` `＋` `－` `＠`로 시작하면 앞에 `'`를 붙임(OWASP, 엑셀 열람 기준·재저장 후 보장 안 함). 응답은 `ReadableStream`으로 스트리밍해 Vercel 버퍼 응답 4.5MB 상한을 피함, `Cache-Control: no-store` 직접 지정. 숫자 셀(금액)은 숫자 그대로. 파일명 `지급요청_<YYYYMMDD KST>.csv`
16. **마지막 갱신 시각**: = 서버가 Notion에서 가져와 캐시에 저장한 시각. 캐시 항목에 `fetchedAt`(ISO) 포함(오래 미접속 후 첫 조회는 60초보다 오래된 시각이 정상 표시) → 목록·요약 응답에 `fetchedAt`. 표시는 "마지막 갱신 n초 전/n분 전", 30초마다 다시 계산, 마우스 오버 시 KST 절대 시각. 캐시 형태가 바뀌므로 캐시 키를 `payments-records-v2`로 올림
17. **Notion에서 열기**: Notion 페이지 객체의 `url`을 `notionUrl`로 읽어 **상세 응답에만** 포함(목록·캐시·CSV·내역서 제외). `https:`가 아니면 링크 숨김. Notion 권한이 없는 사람은 열 수 없음(관리자용)
18. **임박 판단**: 상태 요청·승인이고 `오늘 ≤ 지급 예정일 ≤ 오늘 + 6일`(오늘 포함 7일). 미리보기는 연체·임박 각각 예정일 오름차순 상위 5건 + 전체 건수, 요약 API 응답(`preview`)에 포함(같은 60초 캐시)
19. **임박 목록 링크**: 목록에 새 조건 `upcoming=true`(툴바 "7일 내" 토글) 추가. `overdue`와 `upcoming`을 함께 켜면 결과는 빈 목록(두 조건이 겹치지 않음, PRD의 "연체만 + 지급완료" 안내와 같은 방식)
20. **홈 문구**: 기능 카드·FAQ는 이번 범위에서 바꾸지 않음 (T101에서 PRD가 요구하면 T151에 추가)

## 🔄 개발 워크플로우

v1(`docs/roadmaps/ROADMAP_v1.md`)의 워크플로우를 그대로 이어받는다.

1. **작업 고르기**: `🔜 다음` 표시된 작업의 `docs/tasks/T1XX-*.md`를 연다. 선행 작업이 끝났는지 확인
2. **착수 전 확인**: 작업 파일의 "착수 전 확인"을 먼저 수행 — Next 관련은 `next16-docs`(로컬 `node_modules/next/dist/docs/`), Notion 관련은 `notion-api-docs`, 라이브러리(`@react-pdf/renderer`·nuqs·TanStack Query)는 Context7
3. **구현**: "구현 단계"를 순서대로 진행하고, 단계마다 작업 파일의 체크박스를 갱신
4. **검증**: 짝지어진 Vitest 작업(`vitest-writer`) → Playwright MCP 시나리오 순으로 실행. 실패하면 3으로 돌아가 수정 후 같은 테스트 재실행 (Notion 오류는 `notion-debugger`로 진단)
5. **기록**: 작업 파일의 "완료 기준" 체크, "변경 요약" 작성, 상태를 완료로 변경
6. **로드맵 갱신**: `ROADMAP.md`에서 완료 작업에 ✅, `🔜 다음`을 다음 작업으로 이동, 결정 사항은 "진행 메모"에 기록. shrimp 작업 상태도 함께 갱신(`shrimp_data/tasks.json`, 사용하는 경우)
7. **멈춤**: 작업 하나(또는 Phase 하나)가 끝날 때마다 결과를 보고하고 다음 지시를 기다린다
8. **커밋 (작업 단위)**: 사용자 확인 후 `/check` 통과 → `/git:commit`. 구현·짝 테스트·작업 파일·로드맵 갱신을 그 작업의 커밋에 함께 담고, 성격이 다른 변경(의존성·글꼴 파일·문서 등)이 섞이면 2~3개로 나눈다. Phase 끝에 몰아서 커밋하지 않는다
9. **Phase 마무리**: `/check`, 필요 시 `code-reviewer`, Playwright 회귀 시나리오 통과 후 Phase 제목에 ✅, 마무리 커밋 뒤 `phase-N-done` 태그(예: `git tag phase-7-done`)와 푸시
10. **배포 확인**: `phase-N-done` 푸시 = `main` 푸시라 Vercel이 Production을 자동 배포한다. 다음 Phase 착수 전 Vercel 빌드 성공과 배포 주소 `/` 200을 확인하고, 실패하면 다음 Phase보다 먼저 고친다. Phase 7·8 마무리에는 배포 주소에서의 PDF 확인이 포함된다

- 테스트·E2E·마무리 작업은 별도 파일이 없다. 상세 케이스는 짝지어진 구현 작업 파일의 "테스트 체크리스트"에 작업 ID와 함께 있다
- Playwright MCP 공통 전제: `npm run dev` 실행 중(`http://localhost:3000`), 데모 로그인(`demo@example.com` / 아무 비밀번호). 공개 내역서 시나리오는 **새 브라우저 컨텍스트(쿠키 없음)** 또는 로그아웃 후 실행. 상태를 바꾸는 시나리오는 **Notion 샘플 데이터에서만** 실행 (이번 범위의 기능은 Notion에 쓰지 않음)
- PDF 내용(한글 글리프)은 헤드리스 브라우저에서 볼 수 없으므로 내려받은 파일을 사용자가 열어 확인하고 결과를 작업 파일에 기록한다

## 🗺️ Phase 한눈에 보기

| Phase | 이름 | 목표 (완료 시 데모 가능 상태) | 포함 기능 ID | 예상 기간 |
|-------|------|---------------------------|-------------|----------|
| 7 | 고도화 기반 | PRD에 F014~F019 반영, 로그인 후 `/api/statements/pdf-check`에서 **한글 샘플 PDF**가 로컬·배포 주소 모두 내려받아짐, 내역서 토큰·다운로드 헤더 유틸이 테스트로 고정 | F014, F015, F018 (기반) | 4.5일 |
| 8 | 지급 내역서 | 상세(지급완료)에서 "내역서 링크 복사" → 로그인 없는 브라우저로 열면 내역서 표시 → PDF 다운로드. 위조·만료 링크는 404 | F014, F015 | 7일 |
| 9 | 목록 고도화 | 목록 툴바에 분류 필터·건수·금액 합계 표시(URL 동기화), 현재 조건 그대로 CSV 다운로드(엑셀에서 한글 정상) | F017, F018 | 5.25일 |
| 10 | 갱신 시각·미리보기 | 상세의 "Notion에서 열기", 목록·대시보드의 "마지막 갱신 n초 전", 대시보드 연체·임박 상위 5건 미리보기 → 조건 목록 이동 | F016, F019 | 6.25일 |
| 11 | 정리·배포 | README·CLAUDE.md 갱신, 최종 배포 점검·스모크, v2 전체 리뷰 | F014~F019 | 1.75일 |

## 🔗 의존성 흐름

```
Phase 7: T101 PRD 갱신 ─┬─ T102 PDF 스파이크 ─ T103/T104
                        ├─ T105 서명 토큰 ─ T106
                        └─ T107 다운로드 헤더·KST 일시 ─ T108 ─ T109 마무리(phase-7-done, 배포 주소 PDF 확인)
                                     │
Phase 8: T110 내역서 변환 ─ T112 조회 서비스·발급 API ─ T114 링크 복사 버튼
                                     └─ T117 공개 페이지 ─ T119 PDF 문서 ─ T121 PDF API·다운로드 버튼 ─ T124
                                     │
Phase 9 (T101·T107 이후 Phase 8과 병렬 가능):
         T125 분류 필터·합계 ─ T127 툴바 UI
         T130 CSV 변환 ─ T132 내보내기 API ─ T134 CSV 버튼 ─ T137
                                     │
Phase 10 (T101 이후 병렬 가능, Phase 9 이후 권장):
         T138 Notion URL·fetchedAt ─ T140 UI
         T143 임박·미리보기 도메인 ─ T145 요약 API ─ T147 대시보드·툴바 UI ─ T150
                                     │
Phase 11: T151 문서 ─ T152 최종 배포 점검 ─ T153 스모크 ─ T154 최종 마무리
```

- **병렬 가능**
  - T102(스파이크)는 PRD 갱신(T101)과 독립이라 함께 착수 가능. 다만 T101 검증 결과로 PDF 방식이 바뀌면 T102를 멈춘다
  - T105(토큰)·T107(헤더 유틸)은 서로 독립
  - Phase 9·10은 내역서(Phase 8)와 기능상 독립이다. Phase 9는 T107(파일명 헤더 유틸)만 있으면 되고, Phase 10은 T101만 있으면 된다. 다만 `src/lib/payments/types.ts`·`query.ts`·`payments-query.ts`·`use-payments-params.ts`·`payments-toolbar.tsx`를 Phase 9·10이 함께 고치므로 **한 사람이면 9 → 10 순서**, 두 사람이면 파일 충돌을 조율한다
  - Phase 순서(7 → 8 → 9 → 10 → 11)는 위험이 큰 PDF·공개 라우트를 먼저 끝내기 위한 권장 순서
- 스파이크 확인용 라우트(`/api/statements/pdf-check`)는 T121에서 실제 PDF 라우트로 대체하며 삭제

## 📋 Phase별 작업

### Phase 7: 고도화 기반 ✅

**목표**: PRD를 고도화 범위로 갱신하고, 가장 위험한 PDF 생성 방식(한글 글꼴·Vercel 함수)과 공개 링크 서명을 먼저 검증한다
**완료 기준**: PRD에 F014~F019·공개 내역서 페이지가 있고 `prd-validator` 지적 반영 완료, 로그인 후 `GET /api/statements/pdf-check`가 로컬·배포 주소 모두 200 `application/pdf`이고 사용자가 연 PDF에서 한글이 정상 표시, `npx vitest run src/lib/statements src/lib/auth src/lib/http src/lib/date-kst.test.ts` 통과, `/check`·`code-reviewer`(세션 서명 리팩터) 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T101 | PRD 고도화 범위 반영 (prd-generator → prd-validator) | 구현(문서) | F014~F019 | `docs/PRD.md`, `docs/ROADMAP.md`(진행 메모) | - | S | PRD에 F014~F019 6개·"지급 내역서 페이지" 섹션·메뉴 구조 반영, `prd-validator` 지적 0건 또는 반영 완료, 가정 4·5·18·19 사용자 확정 기록(2026-12-18 완료) |
| T102 | PDF 생성 스파이크 (`@react-pdf/renderer` + 한글 글꼴 + 확인용 라우트) | 구현(조사·준비) | F015 | `package.json`, `assets/fonts/*.ttf`, `next.config.ts`, `src/lib/statements/pdf/fonts.ts`, `src/lib/statements/pdf/render.tsx`, `src/app/api/statements/pdf-check/route.ts` | - | M | 로그인 후 `GET /api/statements/pdf-check` 200 `application/pdf`, 본문이 `%PDF-`로 시작, 사용자가 연 PDF에서 한글 정상, `npm run build` 통과, 결론(진행/대안 전환)이 진행 메모에 기록 |
| T103 | T102 단위 테스트 | 테스트 | F015 | `src/lib/statements/pdf/render.test.ts`, `src/app/api/statements/pdf-check/route.test.ts` | T102 | S | 두 파일 `npx vitest run` 통과 |
| T104 | T102 화면 검증 | E2E | F015 | - (Playwright MCP) | T103 | S | T102 파일 시나리오 1~4 통과 |
| T105 | 서명 유틸 추출 + 내역서 토큰 발급·검증 | 구현 | F014, F015 | `src/lib/auth/signing.ts`, `src/lib/auth/session.ts`, `src/lib/statements/token.ts` | T101 | M | `verifyStatementToken(createStatementToken(id, now), id, now)`가 `{ id, exp }` 반환, 위조·만료·다른 id는 `null`, 기존 `session.test.ts` 그대로 통과 |
| T106 | T105 단위 테스트 | 테스트 | F014, F015 | `src/lib/auth/signing.test.ts`, `src/lib/statements/token.test.ts` | T105 | S | 두 파일 + `src/lib/auth/session.test.ts` `npx vitest run` 통과 |
| T107 | 다운로드 헤더·KST 일시 공용 유틸 | 구현 | F015, F018 | `src/lib/http/content-disposition.ts`, `src/lib/date-kst.ts` | T101 | S | `buildAttachmentDisposition("지급내역서_a.pdf", "statement.pdf")`가 `filename*=UTF-8''%EC%A7%80...` 포함, `formatKstDateTime(new Date("2026-12-18T15:30:00Z"))` = `"2026-12-19 00:30"` |
| T108 | T107 단위 테스트 | 테스트 | F015, F018 | `src/lib/http/content-disposition.test.ts`, `src/lib/date-kst.test.ts` | T107 | S | 두 파일 `npx vitest run` 통과 |
| T109 | Phase 7 마무리 | 마무리 | - | - | T101~T108 | S | `/check`·`code-reviewer`(`session.ts` 리팩터·`next.config.ts`) 통과, 회귀 시나리오 통과, `phase-7-done` 푸시 후 배포 주소에서 pdf-check 200 |

- [x] T101 PRD 고도화 범위 반영 ✅ — `prd-generator`로 F014~F019·공개 내역서 페이지·메뉴 구조·데이터 모델(읽기 전용 `url` 메타) 추가 → `prd-validator` 조건부 통과 → 지적 전부 반영. 가정 4·5·18·19 사용자 확정(2026-12-18)
  - See: `docs/tasks/T101-prd-v2-update.md`
- [x] T102 PDF 생성 스파이크 ✅ — 결론 **진행**(4.9.2, 글꼴 각 2.4MB, 웜 평균 약 16ms). 설치(React 19 호환 확인), 글꼴 서브셋·등록, `outputFileTracingIncludes`, Node 런타임, 생성 시간 측정. 실패 기준(가정 12)에 걸리면 인쇄 CSS 대안으로 전환하고 사용자 확인 (T101과 병렬 가능)
  - See: `docs/tasks/T102-pdf-spike.md`
- [x] T103 T102 단위 테스트 ✅ (13개 통과) — 케이스: 결과 버퍼 `%PDF-` 시작 / 한글·빈 문자열·긴 문자열 렌더 오류 없음 / 글꼴 파일 경로 존재 / 확인 라우트 401·200 헤더 (상세: T102 파일)
- [x] T104 Playwright MCP 검증 ✅ (시나리오 1~4 통과, 2026-12-20 사용자 PDF 육안 확인) — 비로그인 401, 로그인 후 응답 헤더, 사용자 PDF 육안 확인 (상세: T102 파일)
- [x] T105 서명 유틸 추출 + 내역서 토큰 ✅ — `session.ts`의 `getSecret`·`sign`·상수 시간 비교를 `signing.ts`로 옮기고 세션·내역서가 공용. 내역서는 용도 접두사 `statement:v1:`
  - See: `docs/tasks/T105-statement-token.md`
- [x] T106 T105 단위 테스트 ✅ (42개 + 기존 세션 24개 통과) — 케이스: 정상 / 만료 경계(`exp == now`) / 서명·페이로드 변조 / 다른 id / 형식 오류(`it.each`) / 세션 쿠키 값을 토큰으로 사용 / 키 변경 (상세: T105 파일)
- [x] T107 다운로드 헤더·KST 일시 유틸 ✅ — RFC 6266·5987 `Content-Disposition`, 파일명 안전 문자 정리, `formatKstDateTime`
  - See: `docs/tasks/T107-download-header-utils.md`
- [x] T108 T107 단위 테스트 ✅ (41개 추가) — 케이스: 한글·공백·따옴표·금지 문자·제어문자·50자 초과 / ASCII 대체 이름 / KST 자정 경계 일시 (상세: T107 파일)
- [x] T109 Phase 7 마무리 ✅ — `/check` 통과(lint·`tsc --noEmit`·테스트 774개, 규칙 위반 0건). `code-reviewer` 반드시 수정 0건, 권장 2건 반영(아래 진행 메모). 회귀 1~5 통과(콘솔 오류 0건, 5번 승인 샘플 "행사 대관료"는 Notion API로 원복·재조회 일치·집계 복귀). 회귀 4의 `filename*`를 위해 pdf-check 헤더를 T107 유틸로 교체. `phase-7-done` 태그·푸시, 배포 주소 확인(회귀 6)은 진행 메모에 기록

**Playwright 회귀 시나리오 (Phase 7 완료 확인)**

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 미인증 `/dashboard` | `/login?next=%2Fdashboard` 리다이렉트 (세션 서명 리팩터 회귀 없음) |
| 2 | 데모 로그인 → 대시보드 | 카드 7종 표시, 콘솔 오류 0건 |
| 3 | 로그아웃 → 위조 `session` 쿠키로 `/dashboard` | 로그인 페이지 이동, 쿠키 삭제 |
| 4 | 로그인 후 `/api/statements/pdf-check` 요청 | 200, `content-type: application/pdf`, `content-disposition`에 `filename*=` |
| 5 | 목록 → 상세 → 승인 처리 (샘플, 끝나면 Notion에서 원복) | v1 동작 그대로 |
| 6 | 배포 주소(phase-7-done 푸시 후)에서 4번 | 200, 사용자가 PDF 한글 확인 |

### Phase 8: 지급 내역서 ✅

**목표**: 관리자가 지급완료 건의 서명 링크를 복사해 요청자에게 전달하면, 요청자가 로그인 없이 내역서를 보고 PDF로 내려받는다
**완료 기준**: 지급완료 샘플 건에서 링크 복사 → 쿠키 없는 브라우저에서 내역서 표시 → PDF 다운로드(파일명 규칙·한글 정상), 위조·`t` 누락·다른 건 id·요청 상태 건 링크는 같은 404, 내역서 HTML·PDF에 메모·반려 사유·증빙·Notion URL 없음, `npm test` 통과, `/check`·`code-reviewer`(공개 라우트·토큰·응답 헤더) 통과, 회귀 시나리오 통과, 배포 주소 스모크 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T110 | 내역서 도메인 타입·변환·파일명 | 구현 | F014, F015 | `src/lib/statements/types.ts`, `src/lib/statements/view.ts` | T107 | S | `toStatement(paidRecord, now)` 결과 키가 정확히 12개 허용 목록, 지급완료 아니면 `null`, `buildStatementFileName` 규칙 충족 |
| T111 | T110 단위 테스트 | 테스트 | F014, F015 | `src/lib/statements/view.test.ts` | T110 | S | `npx vitest run src/lib/statements/view.test.ts` 통과 |
| T112 | 내역서 조회 서비스 + 링크 발급 API | 구현 | F014 | `src/lib/statements/data.ts`, `src/app/api/payments/[id]/statement-link/route.ts` | T105, T110 | M | 지급완료 건 POST → 200 `{ path, expiresAt }`, 요청 건 → 422, 미인증 → 401, `getStatement(id, 위조 토큰)`은 Notion 미호출로 `{ kind: "not-found" }` |
| T113 | T112 단위 테스트 | 테스트 | F014 | `src/lib/statements/data.test.ts`, `src/app/api/payments/[id]/statement-link/route.test.ts` | T112 | S | 두 파일 `npx vitest run` 통과 |
| T114 | 상세 페이지 "내역서 링크 복사" 버튼 | 구현(UI) | F014 | `src/lib/api/statements.ts`, `src/components/payments/statement-link-button.tsx`, `src/components/payments/payment-detail.tsx` | T112 | S | 지급완료 상세에만 버튼, 클릭 시 절대 주소 복사 + 토스트, 클립보드 실패 시 링크 표시 대화상자 |
| T115 | T114 단위 테스트 | 테스트 | F014 | `src/lib/api/statements.test.ts` | T114 | S | `npx vitest run src/lib/api/statements.test.ts` 통과 |
| T116 | T114 화면 검증 | E2E | F014 | - (Playwright MCP) | T115 | S | T114 파일 시나리오 1~5 통과 |
| T117 | 공개 지급 내역서 페이지 `/statements/[id]` | 구현(UI) | F014 | `src/app/statements/layout.tsx`, `src/app/statements/[id]/page.tsx`, `src/app/statements/[id]/not-found.tsx`, `src/components/statements/statement-view.tsx`, `next.config.ts` | T112 | M | 쿠키 없이 유효 링크 → 내역서 표시, 잘못된 링크 → 같은 404 화면, 응답 헤더 `cache-control`에 `no-store`, `<meta name="robots" content="noindex, nofollow">` |
| T118 | T117 화면 검증 | E2E | F014 | - (Playwright MCP) | T117 | S | T117 파일 시나리오 1~9 통과 |
| T119 | 내역서 PDF 문서 컴포넌트 | 구현 | F015 | `src/lib/statements/pdf/statement-document.tsx`, `src/lib/statements/pdf/render.tsx` | T102, T110 | S | `renderStatementPdf(statement)` 버퍼가 `%PDF-`로 시작, 빈 값·긴 제목에서 오류 없음 |
| T120 | T119 단위 테스트 | 테스트 | F015 | `src/lib/statements/pdf/render.test.ts` | T119 | S | `npx vitest run src/lib/statements/pdf/render.test.ts` 통과 |
| T121 | PDF Route Handler + 다운로드 버튼 + 확인 라우트 삭제 | 구현 | F015 | `src/app/api/statements/[id]/pdf/route.ts`, `src/components/statements/statement-view.tsx`, `src/app/api/statements/pdf-check/`(삭제) | T117, T119 | M | 유효 토큰 GET → 200 `application/pdf` + `attachment; filename*=`, 잘못된 토큰 → 404, `pdf-check` 404 |
| T122 | T121 단위 테스트 | 테스트 | F015 | `src/app/api/statements/[id]/pdf/route.test.ts` | T121 | S | `npx vitest run "src/app/api/statements/[id]/pdf/route.test.ts"` 통과 |
| T123 | T121 화면 검증 | E2E | F014, F015 | - (Playwright MCP) | T122 | S | T121 파일 시나리오 1~6 통과 |
| T124 | Phase 8 마무리 | 마무리 | - | - | T110~T123 | S | `/check`·`code-reviewer` 통과, 회귀 시나리오 통과, `phase-8-done` 푸시 후 배포 주소 스모크(회귀 7~9) 통과 |

- [x] T110 내역서 도메인 타입·변환·파일명 ✅ — `PaymentStatement` 타입, `toStatement`(필드 명시 선택, 스프레드 금지), `buildStatementFileName`
  - See: `docs/tasks/T110-statement-view.md`
- [x] T111 T110 단위 테스트 ✅ (24개) — 케이스: 상태 5종 `it.each` / 결과 키 허용 목록 일치 / 계좌 마스킹·비마스킹·빈 값 / 금액·날짜 null / 파일명 규칙 (상세: T110 파일)
- [x] T112 내역서 조회 서비스 + 링크 발급 API ✅ — `getStatement(id, token, now)`가 토큰 검증 → `findPaymentRecord` → 지급완료 확인 → `toStatement`. 발급 API는 세션 401 → 재조회 404 → 지급완료 아님 422 → 200
  - See: `docs/tasks/T112-statement-service-and-link-api.md`
- [x] T113 T112 단위 테스트 ✅ (28개) — 케이스: 토큰 실패 시 저장소 미호출 / 없는 건·지급완료 아님 → not-found / Notion 429·5xx 전파 / 발급 API 401·404·422·200·503 (상세: T112 파일)
- [x] T114 상세 페이지 "내역서 링크 복사" 버튼 ✅ — `useMutation` + `navigator.clipboard.writeText`, 실패 시 대화상자에 링크 표시
  - See: `docs/tasks/T114-statement-link-button.md`
- [x] T115 T114 단위 테스트 ✅ (12개) — 케이스: 경로 → 절대 주소 / `id` 인코딩 / 오류 문구 매핑 422·401·404·기타 (상세: T114 파일)
- [x] T116 Playwright MCP 검증 ✅ — 지급완료만 버튼 노출, 클릭 → 토스트·200, 클립보드 거부 시 대화상자, 375·1280px (상세: T114 파일)
- [x] T117 공개 지급 내역서 페이지 ✅ — 별도 레이아웃(헤더·사이드바 없음), 서버 컴포넌트에서 `getStatement`, `notFound()`, `noindex`·`no-referrer`·`no-store`, 인쇄해도 읽을 수 있는 단순 레이아웃
  - See: `docs/tasks/T117-public-statement-page.md`
- [x] T118 Playwright MCP 검증 ✅ — 쿠키 없는 컨텍스트 표시, 노출 금지 항목 부재, 위조·누락·다른 id 404, 헤더·메타 확인, 375·1280px (상세: T117 파일)
- [x] T119 내역서 PDF 문서 컴포넌트 ✅ — T102 글꼴 등록 재사용, A4 1쪽, 화면과 같은 항목
  - See: `docs/tasks/T119-statement-pdf-document.md`
- [x] T120 T119 단위 테스트 ✅ (27개) — 케이스: `%PDF-` 시작 / 빈 값·200자 제목·큰 금액 / 서브셋 밖 문자(한자·이모지)에서 오류 없음 (상세: T119 파일)
- [x] T121 PDF Route Handler + 다운로드 버튼 ✅ — `runtime = "nodejs"`, 토큰 검증 실패 404(본문 동일), 파일명 헤더, `no-store`·`X-Robots-Tag`, 내역서 페이지에 "PDF 다운로드" 링크, `pdf-check` 라우트·테스트 삭제
  - See: `docs/tasks/T121-statement-pdf-route.md`
- [x] T122 T121 단위 테스트 ✅ (10개) — 케이스: 토큰 실패 6종 404 + 서비스·렌더 미호출 / 정상 헤더 4종 / Notion 429 → 503 / 렌더 실패 → 500 고정 문구 (상세: T121 파일)
- [x] T123 Playwright MCP 검증 ✅ — 내역서 → PDF 다운로드 이벤트·헤더, 위조 토큰 PDF 404, 사용자 PDF 육안 확인 (상세: T121 파일)
- [x] T124 Phase 8 마무리 ✅ — `/check` 통과(lint·`tsc --noEmit`·테스트 859개, 대상 20개 파일 규칙 위반 0건). `code-reviewer` 반드시 수정 0건, 권장 1건 반영(공개 PDF 라우트의 Notion 오류 문구를 고정 안내로). 로컬 회귀 1~6·9 통과(Notion 쓰기 없음). `phase-8-done` 태그·푸시, 배포 주소 확인(회귀 7·8)은 진행 메모에 기록 — `/check`, `code-reviewer`(공개 라우트에서 민감 필드 누출·토큰 비교 상수 시간·`server-only` 경계·응답 헤더), 회귀 시나리오, `phase-8-done` 태그·푸시, 배포 주소 스모크

**Playwright 회귀 시나리오 (Phase 8 완료 확인)** — Notion 샘플 데이터, Notion 쓰기 없음

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 로그인 → 목록 `status=paid` → 첫 행 상세 | "내역서 링크 복사" 버튼 표시 |
| 2 | 목록 `status=requested` 첫 행 상세 | 버튼 없음 |
| 3 | 1의 버튼 클릭 | 토스트 "내역서 링크를 복사했습니다.", `POST .../statement-link` 200 |
| 4 | 새 컨텍스트(쿠키 없음)로 복사한 링크 이동 | 내역서 표시(제목·요청자·수령처·마스킹 계좌·금액·분류·예정일·지급일·발급 일시), 메모·반려 사유·증빙 문구 없음 |
| 5 | "PDF 다운로드" 클릭 | 다운로드 발생, 파일명 `지급내역서_<제목>_<YYYYMMDD>.pdf` |
| 6 | 토큰 마지막 글자 변경 / `t` 삭제 / 경로 id를 다른 건으로 | 모두 같은 404 화면 |
| 7 | 배포 주소에서 1·3·4 | 같은 결과 |
| 8 | 배포 주소에서 5 | PDF 다운로드, 사용자 한글 확인 |
| 9 | 375px·1280px 내역서·상세 | 레이아웃 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |

### Phase 9: 목록 고도화 ✅

**목표**: 목록에서 분류로 좁히고 결과 건수·금액 합계를 바로 보며, 같은 조건의 전체 결과를 CSV로 내려받는다
**완료 기준**: 분류 필터가 URL과 동기화되고 새로고침 후 유지, 툴바 합계가 필터 결과 전체 기준(API `totalAmount`와 일치), CSV가 현재 조건 전체 행·BOM·계좌 열 없음·수식 주입 방지 적용, `npm test` 통과, `/check`·`code-reviewer` 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T125 | 분류 필터·금액 합계 (조회 조건·질의·응답) | 구현 | F017 | `src/lib/validations/payments-query.ts`, `src/lib/payments/query.ts`, `src/lib/payments/types.ts` | T101 | S | `GET /api/payments?category=경비`가 경비 건만, 응답에 `totalAmount`(필터 결과 전체 합) 포함 |
| T126 | T125 단위 테스트 | 테스트 | F017 | `src/lib/validations/payments-query.test.ts`, `src/lib/payments/query.test.ts`, `src/app/api/payments/route.test.ts` | T125 | S | 세 파일 `npx vitest run` 통과 |
| T127 | 툴바 분류 필터·건수·합계 표시 | 구현(UI) | F017 | `src/hooks/use-payments-params.ts`, `src/lib/api/payments.ts`, `src/components/payments/payments-toolbar.tsx`, `src/components/payments/payments-table.tsx` | T125 | M | 분류 선택 → URL `?category=경비`, 새로고침 후 유지, "N건 · 합계 ₩X" 표시 |
| T128 | T127 단위 테스트 | 테스트 | F017 | `src/lib/api/payments.test.ts` | T127 | S | `npx vitest run src/lib/api/payments.test.ts` 통과 |
| T129 | T127 화면 검증 | E2E | F017 | - (Playwright MCP) | T128 | S | T127 파일 시나리오 1~7 통과 |
| T130 | CSV 변환 (이스케이프·수식 주입 방지·BOM) | 구현 | F018 | `src/lib/payments/csv.ts` | T125 | S | `toPaymentsCsv(records, today)`가 BOM + 헤더 9열 + CRLF, `=SUM(A1)` 셀이 `'=SUM(A1)` |
| T131 | T130 단위 테스트 | 테스트 | F018 | `src/lib/payments/csv.test.ts` | T130 | S | `npx vitest run src/lib/payments/csv.test.ts` 통과 |
| T132 | CSV 내보내기 API `GET /api/payments/export` | 구현 | F018 | `src/app/api/payments/export/route.ts`, `src/lib/validations/payments-query.ts` | T107, T130 | S | 로그인 GET → 200 `text/csv; charset=utf-8` + `attachment; filename*=`, 미인증 401, 잘못된 조건 400 |
| T133 | T132 단위 테스트 | 테스트 | F018 | `src/app/api/payments/export/route.test.ts` | T132 | S | `npx vitest run src/app/api/payments/export/route.test.ts` 통과 |
| T134 | CSV 다운로드 버튼 | 구현(UI) | F018 | `src/lib/api/payments.ts`, `src/components/payments/payments-export-button.tsx`, `src/components/payments/payments-toolbar.tsx` | T127, T132 | S | 버튼 클릭 → 현재 조건으로 CSV 다운로드, 실패 시 오류 토스트, 다운로드 중 비활성 |
| T135 | T134 단위 테스트 | 테스트 | F018 | `src/lib/api/payments.test.ts` | T134 | S | `npx vitest run src/lib/api/payments.test.ts` 통과 |
| T136 | T134 화면 검증 | E2E | F018 | - (Playwright MCP) | T135 | S | T134 파일 시나리오 1~6 통과 |
| T137 | Phase 9 마무리 | 마무리 | - | - | T125~T136 | S | `/check`·`code-reviewer` 통과, 회귀 시나리오 통과, `phase-9-done` 푸시 후 배포 확인 |

- [x] T125 분류 필터·금액 합계 ✅ — `category` 스키마, `filterPayments` 분리(CSV 재사용), `PaymentsResponse.totalAmount`
  - See: `docs/tasks/T125-category-filter-and-total.md`
- [x] T126 T125 단위 테스트 ✅ (신규 21개) — 케이스: 분류 4종·잘못된 값 400 / 분류+상태+연체 조합 / 합계가 페이지와 무관 / null 금액 0 / 빈 결과 0 / 옵션 밖 분류 제외 (상세: T125 파일)
- [x] T127 툴바 분류 필터·건수·합계 ✅ — nuqs `category`, 조건 변경 시 page 초기화, 합계 줄
  - See: `docs/tasks/T127-toolbar-category-and-total.md`
- [x] T128 T127 단위 테스트 ✅ (신규 4개) — 케이스: `toPaymentsSearchParams` 분류 포함·생략, 한글 인코딩 (상세: T127 파일)
- [x] T129 Playwright MCP 검증 ✅ — 분류 선택·URL·새로고침 유지·합계 일치·빈 결과·375px (상세: T127 파일)
- [x] T130 CSV 변환 ✅ — `escapeCsvCell`, `toPaymentsCsv`, 열 순서·라벨 상수
  - See: `docs/tasks/T130-payments-csv.md`
- [x] T131 T130 단위 테스트 ✅ (신규 49개) — 케이스: 따옴표·쉼표·개행 / 수식 시작 문자 `it.each` / 음수 금액 숫자 유지 / null 빈 칸 / BOM·CRLF / 계좌 열 없음 (상세: T130 파일)
- [x] T132 CSV 내보내기 API ✅ — 페이지 무시 조회 조건 스키마, 정렬 동일, 파일명 헤더(T107)
  - See: `docs/tasks/T132-payments-export-api.md`
- [x] T133 T132 단위 테스트 ✅ (신규 19개) — 케이스: 401 / 400 / 200 헤더·본문 / page 무시 / Notion 502·503 (상세: T132 파일)
- [x] T134 CSV 다운로드 버튼 ✅ — `fetch` → Blob → 임시 링크 다운로드, 401은 로그인 안내 토스트
  - See: `docs/tasks/T134-export-button.md`
- [x] T135 T134 단위 테스트 ✅ (신규 23개) — 케이스: 내보내기 쿼리 문자열(page 제외)·`Content-Disposition` 파일명 파싱 (상세: T134 파일)
- [x] T136 Playwright MCP 검증 ✅ — 다운로드 이벤트, 응답 헤더, 조건 반영, 375px 버튼 배치 (상세: T134 파일)
- [x] T137 Phase 9 마무리 ✅ — `/check` 통과(lint·`tsc --noEmit`·테스트 975개, 대상 19개 파일 규칙 위반 0건). `code-reviewer` 반드시 수정 0건, 권장 3건 중 2건 반영(아래 진행 메모). 회귀 1~7 통과(콘솔 오류·경고 0건, Notion 쓰기 없음). 사용자가 Numbers에서 CSV 한글·숫자·연체 열 정상 확인. `phase-9-done` 태그·푸시, 배포 확인은 진행 메모에 기록 — `/check`, `code-reviewer`(CSV 민감 필드·수식 주입·응답 헤더), 회귀, `phase-9-done` 태그·푸시

**Playwright 회귀 시나리오 (Phase 9 완료 확인)**

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 로그인 → 목록 → 분류 "용역비" | URL `category=%EC%9A%A9...`, 용역비 행만, 합계 표시 |
| 2 | 새로고침 | 분류·합계 유지 |
| 3 | 상태 "승인" 추가 | 조건 AND, page 1로 초기화 |
| 4 | "CSV 다운로드" | 다운로드 발생, `GET /api/payments/export?...category=...` 200 |
| 5 | 대시보드 "연체" 카드 → 목록 | 연체만 + 분류 없음 (기존 링크 회귀 없음) |
| 6 | 상세 → 지급완료 건 내역서 링크 복사 | Phase 8 동작 유지 |
| 7 | 375px·1280px 목록 | 툴바 줄바꿈 정상, 가로 넘침 없음, 콘솔 오류 0건 |

### Phase 10: 갱신 시각·미리보기

**목표**: 데이터가 얼마나 최신인지 보이고, 상세에서 Notion 원본으로 바로 가며, 대시보드에서 연체·곧 지급할 건을 바로 확인한다
**완료 기준**: 상세에 "Notion에서 열기"(새 탭), 목록·대시보드에 "마지막 갱신 n초 전"(새로고침 버튼 후 0초 근처로 갱신), 대시보드 연체·임박 미리보기 각 최대 5건 + "전체 보기" 링크가 목록 조건과 일치, 목록 "7일 내" 토글 URL 동기화, `npm test` 통과, `/check`·`code-reviewer`(캐시 형태 변경) 통과, 회귀 시나리오 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T138 | Notion URL 필드 + 캐시 조회 시각 `fetchedAt` | 구현 | F016 | `src/lib/notion/payment-mapper.ts`, `src/lib/payments/{types,views,cache,data}.ts`, `src/app/api/payments/route.ts`, `src/app/api/payments/summary/route.ts` | T101 | M | 상세 응답에 `notionUrl`, 목록 응답 항목에는 없음, 목록·요약 응답에 `fetchedAt`(ISO), 캐시 키 `payments-records-v2` |
| T139 | T138 단위 테스트 | 테스트 | F016 | `src/lib/notion/payment-mapper.test.ts`, `src/lib/payments/views.test.ts`, `src/lib/payments/cache.test.ts`, `src/app/api/payments/route.test.ts`, `src/app/api/payments/summary/route.test.ts` | T138 | S | 다섯 파일 `npx vitest run` 통과 |
| T140 | "Notion에서 열기" 링크·"마지막 갱신" 표시 | 구현(UI) | F016 | `src/lib/format.ts`, `src/components/payments/last-updated.tsx`, `src/components/payments/payment-detail.tsx`, `src/components/payments/payments-toolbar.tsx`, `src/app/dashboard/page.tsx` | T138 | S | 상세 링크 새 탭, 목록·대시보드 "마지막 갱신 n초 전", 하이드레이션 경고 0건 |
| T141 | T140 단위 테스트 | 테스트 | F016 | `src/lib/format.test.ts` | T140 | S | `npx vitest run src/lib/format.test.ts` 통과 |
| T142 | T140 화면 검증 | E2E | F016 | - (Playwright MCP) | T141 | S | T140 파일 시나리오 1~6 통과 |
| T143 | 임박 판단·미리보기 도메인 + 목록 `upcoming` 조건 | 구현 | F019 | `src/lib/payments/rules.ts`, `src/lib/payments/preview.ts`, `src/lib/payments/query.ts`, `src/lib/validations/payments-query.ts`, `src/lib/payments/links.ts`, `src/lib/payments/types.ts` | T125 | M | `isUpcoming({ status: "approved", dueDate: "2026-12-24" }, "2026-12-18")` = true(+6일), `+7일`은 false, `buildPaymentsPreview` 각 최대 5건 + 전체 건수 |
| T144 | T143 단위 테스트 | 테스트 | F019 | `src/lib/payments/rules.test.ts`, `src/lib/payments/preview.test.ts`, `src/lib/payments/query.test.ts`, `src/lib/validations/payments-query.test.ts`, `src/lib/payments/links.test.ts` | T143 | S | 다섯 파일 `npx vitest run` 통과 |
| T145 | 요약 API에 미리보기 포함 | 구현 | F019 | `src/app/api/payments/summary/route.ts`, `src/lib/payments/types.ts` | T138, T143 | S | `GET /api/payments/summary` 응답에 `preview.overdue`·`preview.upcoming`(`{ items, total }`) |
| T146 | T145 단위 테스트 | 테스트 | F019 | `src/app/api/payments/summary/route.test.ts` | T145 | S | `npx vitest run src/app/api/payments/summary/route.test.ts` 통과 |
| T147 | 대시보드 미리보기 카드 + 목록 "7일 내" 토글 | 구현(UI) | F019 | `src/components/payments/payment-preview-lists.tsx`, `src/app/dashboard/page.tsx`, `src/hooks/use-payments-params.ts`, `src/lib/api/payments.ts`, `src/components/payments/payments-toolbar.tsx` | T127, T140, T145 | M | 대시보드에 연체·임박 목록(행 클릭 → 상세, "전체 보기" → 조건 목록), 툴바 "7일 내" 토글 URL `upcoming=true` |
| T148 | T147 단위 테스트 | 테스트 | F019 | `src/lib/api/payments.test.ts` | T147 | S | `npx vitest run src/lib/api/payments.test.ts` 통과 |
| T149 | T147 화면 검증 | E2E | F019 | - (Playwright MCP) | T148 | S | T147 파일 시나리오 1~8 통과 |
| T150 | Phase 10 마무리 | 마무리 | - | - | T138~T149 | S | `/check`·`code-reviewer` 통과, 회귀 시나리오 통과, `phase-10-done` 푸시 후 배포 확인(캐시 키 변경 반영) |

- [x] T138 Notion URL 필드 + 캐시 조회 시각 ✅ — `readNotionUrl`, `PaymentRecord.notionUrl`, `toDetail`에만 포함, `getCachedPaymentsSnapshot(): { records, fetchedAt }`, `listPaymentsSnapshot()`
  - See: `docs/tasks/T138-notion-url-and-fetched-at.md`
- [x] T139 T138 단위 테스트 ✅ (신규 12개) — 케이스: url 있음·없음·http / 목록 항목·캐시 레코드에 `notionUrl` 없음 / 캐시 키 v2·`fetchedAt` 형식 / 두 응답의 `fetchedAt` (상세: T138 파일)
- [x] T140 Notion 열기·마지막 갱신 표시 ✅ — `formatRelativeTime(fetchedAt, now)`, 마운트 후에만 상대 시간 렌더, 30초 간격 갱신
  - See: `docs/tasks/T140-notion-link-and-last-updated.md`
- [x] T141 T140 단위 테스트 ✅ (신규 14개) — 케이스: 0초·59초·60초·59분·1시간 이상 / 미래 시각(시계 차) / 잘못된 문자열 (상세: T140 파일)
- [x] T142 Playwright MCP 검증 ✅ — 링크 `target=_blank`·`rel`, 새로고침 후 시간 갱신, 하이드레이션 경고 0건 (상세: T140 파일)
- [x] T143 임박 판단·미리보기 도메인 ✅ — `isUpcoming`, `buildPaymentsPreview(records, today, { limit: 5 })`, `upcoming` 조회 조건, `buildPaymentsHref({ upcoming: true })`
  - See: `docs/tasks/T143-upcoming-and-preview.md`
- [x] T144 T143 단위 테스트 ✅ (신규 49개) — 케이스: 임박 경계(오늘·+6·+7·어제) 표 기반 / 상태 5종 / 빈 예정일 / 연체·임박 배타 / 상위 5건 정렬·전체 건수 / UTC instant로 만든 today / 링크 (상세: T143 파일)
- [x] T145 요약 API 미리보기 ✅ — 같은 스냅샷에서 `summarizePayments` + `buildPaymentsPreview`
  - See: `docs/tasks/T145-summary-preview-api.md`
- [x] T146 T145 단위 테스트 ✅ (신규 5개) — 케이스: 401 / 응답 형태 / 미리보기 항목에 계좌 등 없음 / Notion 502·503 (상세: T145 파일)
- [x] T147 대시보드 미리보기 + "7일 내" 토글 ✅ — 빈 상태 문구, 스켈레톤, 연체 행 warning 배지
  - See: `docs/tasks/T147-dashboard-preview-and-upcoming-toggle.md`
- [x] T148 T147 단위 테스트 ✅ (신규 4개) — 케이스: `toPaymentsSearchParams` `upcoming` 포함·생략, `normalizePaymentsParams` 영향 없음 (상세: T147 파일)
- [x] T149 Playwright MCP 검증 ✅ — 미리보기 행 → 상세, "전체 보기" → 목록 total 일치, 토글 URL, 빈 상태, 375·1280px (상세: T147 파일)
- [x] T150 Phase 10 마무리 ✅ — `/check` 통과(lint·`tsc --noEmit`·테스트 1059개, 대상 45개 파일 규칙 위반 0건). `code-reviewer` 반드시 수정 0건, 권장 3건 모두 반영(아래 진행 메모). 회귀 1~7 통과(콘솔 오류·경고 0건, Notion 쓰기 없음). `phase-10-done` 태그·푸시, 배포 확인은 진행 메모에 기록 — `/check`, `code-reviewer`(캐시 형태·키 변경, `notionUrl` 누출 경로), 회귀, `phase-10-done` 태그·푸시, 배포 직후 새로고침 버튼으로 캐시 만료 확인

**Playwright 회귀 시나리오 (Phase 10 완료 확인)**

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 로그인 → 대시보드 | 카드 7종 + 연체·임박 미리보기 + "마지막 갱신 n초 전" |
| 2 | 대시보드 새로고침 버튼 | 갱신 시각이 "방금 전"(0~수 초)으로 바뀜 |
| 3 | 임박 "전체 보기" | `?upcoming=true` 목록, total = 미리보기 전체 건수 |
| 4 | 목록 행 → 상세 | "Notion에서 열기" 링크(새 탭), `href`가 `https://` |
| 5 | 목록 분류·7일 내·CSV | Phase 9 동작 유지, CSV에 `upcoming` 조건 반영 |
| 6 | 지급완료 상세 → 링크 복사 → 쿠키 없는 컨텍스트 | 내역서에 Notion 링크 없음 (Phase 8 유지) |
| 7 | 375px·1280px 대시보드·목록·상세 | 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |

### Phase 11: 정리·배포 ✅

**목표**: 문서를 고도화 내용으로 갱신하고 배포 환경에서 v2 전체를 확인한다
**완료 기준**: README 라우트·API 표에 신규 경로 4개(`/statements/[id]`, `statement-link`, `statements/[id]/pdf`, `export`) 반영, 토큰 없이 `npm run build` 통과, `npm audit --omit=dev` 0건(또는 사유 기록), 배포 주소 스모크 통과, `/check`·`code-reviewer`(v2 전체) 통과, 최종 회귀 통과

| ID | 작업 | 유형 | 관련 기능 | 파일 | 선행 작업 | 크기 | 완료 기준 |
|----|------|------|----------|------|----------|------|----------|
| T151 | README·CLAUDE.md 고도화 반영 | 구현(문서) | F014~F019 | `README.md`, `CLAUDE.md` | T150 | S | README에 내역서 공유 흐름·신규 API·글꼴 라이선스·링크 위험 안내, `pdf-check` 언급 0건 |
| T152 | 최종 배포 점검 | 구현(준비) | F014~F019 | - (Vercel 설정 확인) | T151 | S | 토큰 없는 빌드 통과, `npm audit --omit=dev` 결과 기록, Vercel 함수 크기·Node 24.x·환경변수 재확인 |
| T153 | 배포 환경 스모크 | E2E | F014~F019 | - (Playwright MCP) | T152 | S | 배포 주소에서 T152 파일 시나리오 1~8 통과 |
| T154 | 최종 마무리 | 마무리 | - | - | T151~T153 | S | `/check`·`code-reviewer`(phase-6-done..HEAD) 반드시 수정 0건, 최종 회귀 통과, `phase-11-done` |

- [x] T151 README·CLAUDE.md 고도화 반영 ✅ — README 신규 경로 4개·위험 안내 4항목·내역서 절·글꼴 절, CLAUDE.md 아키텍처 갱신, `pdf-check` 0건 — 라우트·API 표, 공개 내역서 흐름·위험(링크 전달 시 30일간 누구나 열람), 글꼴(OFL) 출처, CLAUDE.md 아키텍처 절에 `statements` 공개 라우트·`src/lib/statements/`
  - See: `docs/tasks/T151-docs-v2.md`
- [x] T152 최종 배포 점검 ✅ — 토큰 없는 빌드 통과, 감사 0건, PDF 함수 글꼴 포함·약 10.8MB, 배포 PDF 0.45~1.06초 (진행 메모) — 토큰 없는 빌드, 감사, `.env.local` 미커밋, Vercel 함수 목록에서 PDF 함수 크기, `assets/fonts` 포함 여부
  - See: `docs/tasks/T152-final-deploy-check.md`
- [x] T153 Playwright MCP 배포 스모크 ✅ — 시나리오 1~8 통과 (진행 메모) — 배포 주소 기준 (상세: T152 파일)
- [x] T154 최종 마무리 ✅ — `/check` 통과(테스트 1059개), `code-reviewer` 반드시 수정 0건·권장 2건 반영, 최종 회귀 1~9 통과 (진행 메모) — `/check`, `code-reviewer`로 v2 전체 점검, 최종 회귀, `phase-11-done` 태그·푸시

**Playwright 회귀 시나리오 (Phase 11 / v2 완료 확인)** — 사용자 여정 전체, Notion 샘플 데이터

| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | `/` 비로그인 | 홈 정상 |
| 2 | 미인증 `/dashboard/payments?category=경비` | `/login?next=...` → 로그인 후 같은 조건 복귀 |
| 3 | 대시보드 | 카드 7종·미리보기·마지막 갱신 |
| 4 | 목록 분류·합계·7일 내·CSV | 조건 일치, CSV 다운로드 |
| 5 | 상세(요청 건) → 승인 (끝나면 Notion에서 원복) | v1 동작 유지, Notion에서 열기 링크 |
| 6 | 상세(지급완료 건) → 링크 복사 → 쿠키 없는 컨텍스트 → PDF | 내역서·PDF 정상 |
| 7 | 위조 링크 | 404 |
| 8 | 로그아웃 → `/dashboard` | 로그인 페이지 |
| 9 | 375px·1280px 전 화면 | 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |

## ✅ 기능 ID ↔ 작업 매핑

| 기능 ID | 기능명 (제안) | 구현 작업 | 테스트 작업 (Vitest) | E2E 작업 (Playwright) | Phase |
|--------|--------|----------|--------------------|----------------------|-------|
| F014 | 지급 내역서 공유 링크·공개 페이지 | T101, T105, T110, T112, T114, T117, T151, T152 | T106, T111, T113, T115 | T116, T118, T123, T153 | 7, 8, 11 |
| F015 | 지급 내역서 PDF 다운로드 | T101, T102, T105, T107, T110, T119, T121, T151, T152 | T103, T106, T108, T111, T120, T122 | T104, T123, T153 | 7, 8, 11 |
| F016 | Notion에서 열기 + 마지막 갱신 시각 | T101, T138, T140, T151 | T139, T141 | T142, T153 | 10, 11 |
| F017 | 목록 금액 합계 + 분류 필터 | T101, T125, T127, T151 | T126, T128 | T129, T153 | 9, 11 |
| F018 | 목록 CSV 내보내기 | T101, T107, T130, T132, T134, T151 | T108, T131, T133, T135 | T136, T153 | 7, 9, 11 |
| F019 | 대시보드 연체·임박 미리보기 | T101, T143, T145, T147, T151 | T144, T146, T148 | T149, T153 | 10, 11 |
| F001~F013 (MVP) | 기존 기능 | 기존 기능 활용 (수정: T125·T127·T138·T143은 F001, T138·T145는 F005·F006·F009, T105는 F010) | 기존 테스트 유지 + 각 Phase 마무리에서 `npm test` 전체 | 각 Phase 회귀 시나리오 | 7~11 |

### 페이지 ↔ 작업

| 페이지 | 구분 | 작업 ID |
|-------|------|--------|
| 지급 내역서 페이지 `/statements/[id]` (공개) | 신규 | T117, T118, T121, T123 |
| 지급 요청 상세 페이지 | 수정 (링크 복사 버튼, Notion에서 열기) | T114, T116, T140, T142 |
| 지급 요청 목록 페이지 | 수정 (분류 필터·합계·CSV·마지막 갱신·7일 내) | T127, T129, T134, T136, T140, T142, T147, T149 |
| 대시보드 페이지 | 수정 (마지막 갱신·미리보기) | T140, T142, T147, T149 |
| 홈·로그인·회원가입·설정 페이지 | 변경 없음 (회귀만) | T109, T154 회귀 시나리오 |

### Notion 속성 ↔ 작업 (이번에 읽는 범위가 바뀌는 것만)

| 속성 | 타입 | 도메인 필드 | 쓰임 | 작업 |
|------|------|-----------|------|------|
| (페이지 메타) `url` | - | `notionUrl` | 상세 응답에만 (관리자 "Notion에서 열기") | T138 |
| 계좌 | rich_text | `account` → 내역서 `account` | 공개 내역서·PDF에 마스킹 값만 (`toSafeAccount`) | T110 |
| 처리일 | date | `processedDate` → 내역서 "지급일" | 내역서·PDF·파일명 | T110 |
| 분류 | select | `category` | 목록 필터·CSV | T125, T130 |
| 메모·반려 사유·증빙 | rich_text·url | - | 내역서·CSV에서 **제외** | T110, T130 |

## ⚠️ 리스크와 대응

| 리스크 | 영향 | 대응 | 관련 작업 |
|-------|------|------|----------|
| 공개 링크 유출 (메신저 전달·브라우저 기록·서버 로그·Referer) | 30일간 누구나 내역서(이름·수령처·마스킹 계좌·금액) 열람 | 만료 30일, 지급완료만, 민감 필드 최소화(가정 8), `referrer: no-referrer`·`noindex`·`no-store`, 샘플 데이터만 사용(PRD 가정 유지). 개별 폐기 불가 → 필요 시 `SESSION_SECRET` 교체로 전체 무효(로그인 세션도 끊김), 링크 폐기는 백로그 | T105, T110, T117, T121 |
| 데모 인증 한계로 누구나 링크 발급·CSV 다운로드 가능 | 배포 주소를 아는 사람이 로그인 후 모든 지급완료 건 링크 발급, 전체 목록 CSV 내려받기 | PRD 보안 비범위 가정 연장(T101에서 PRD에 명시), 샘플 데이터만, CSV에서 계좌 제외. 보안 강화는 백로그 | T101, T112, T132 |
| Notion DB 공개 링크(과제 확인용 읽기 전용)가 열려 있음 | 내역서에서 숨긴 메모·반려 사유도 Notion 공개 링크로 볼 수 있음 | 샘플 데이터라 수용, README에 명시. 운영 전 Notion 공개 해제 | T151 |
| 공개 내역서·PDF에 속도 제한·캐시 없음 (T154 리뷰) | 유효 링크로 반복 요청하면 요청마다 Notion을 1회 조회해 속도 제한(429)에 닿을 수 있고, 그동안 같은 링크의 다른 요청자도 "잠시 후 다시 시도" 안내를 봄 | PRD "내역서는 캐시하지 않음"(매 접근 지급완료 재확인) 정책과 맞바꾼 위험으로 수용. 위조 토큰은 Notion을 부르지 않음. 운영 전 IP·토큰 단위 속도 제한 검토 | T154 |
| 공개 라우트가 매 요청 Notion을 호출 | 반복 새로고침·크롤링 시 Notion 속도 제한(약 3 req/s)으로 관리 화면까지 429 | 토큰 검증 실패는 Notion 호출 전에 404(무작위 요청은 Notion에 닿지 않음), 유효 토큰 반복 요청은 수용. 문제 시 내역서 전용 짧은 캐시(id별 30초) 검토 `[확인 필요: 실사용 빈도]` | T112, T117, T121 |
| `@react-pdf/renderer`와 React 19.2.8·Next 16.5.1 호환 `[확인 필요]` | 설치 충돌·빌드 실패 | T102 스파이크에서 Context7·설치 결과로 확인, Next 기본 `serverExternalPackages`에 포함되어 번들 제외(로컬 문서 확인). 실패 기준(가정 12) 해당 시 인쇄 CSS로 전환 | T102 |
| 한글 글꼴 크기·Vercel 함수 포함 `[확인 필요]` | 함수 크기 증가·콜드 스타트 지연, 글꼴 파일 누락 시 런타임 오류 | 한글 음절 범위 서브셋, `outputFileTracingIncludes`로 PDF 라우트에만 포함, Phase 7 마무리에서 배포 주소 확인, T152에서 함수 크기 기록 | T102, T109, T152 |
| 서브셋 밖 문자(한자·이모지·특수 기호) | PDF에서 해당 글자가 빈칸·두부 문자 | 서브셋 범위 문서화, T120에서 렌더 오류 없음 확인, 깨짐은 수용(README 안내) | T102, T119, T120 |
| Vercel 함수 실행 시간·메모리 한도 (Hobby 최대 300초·비압축 250MB 확인, 2026-12-18 prd-validator) | PDF 생성 시간 초과 | T102에서 로컬 생성 시간 측정(3초 기준), T109·T152에서 배포 주소 응답 시간 기록 | T102, T109, T152 |
| 세션 서명 코드 리팩터로 로그인 회귀 | 로그인·proxy 리다이렉트 오류 | 동작 변경 없는 함수 추출, 기존 `session.test.ts` 그대로 통과, Phase 7 회귀 1~3, `code-reviewer` | T105, T106, T109 |
| 토큰과 세션 쿠키가 같은 키로 서명됨 | 한쪽 값을 다른 쪽으로 재사용하는 공격 | 서명 대상에 용도 접두사(`statement:v1:`), 페이로드 스키마도 서로 다름, 교차 사용 테스트(T106) | T105, T106 |
| 캐시 형태 변경(`fetchedAt`) 후 이전 배포의 캐시 항목 | 배포 직후 최대 60초 동안 이전 형태 응답 → 화면 오류 | 캐시 키를 `payments-records-v2`로 변경(v1 리스크 표의 대응 방식) | T138, T150 |
| 상대 시간 표시 하이드레이션 불일치 | 콘솔 경고 | 상대 시간은 마운트 후에만 계산(첫 렌더는 빈 값/절대 시각) | T140 |
| CSV 수식 주입·엑셀 한글 깨짐 | 엑셀에서 열 때 수식 실행, 한글 깨짐 | 시작 문자 `'` 접두, UTF-8 BOM, 테스트 표 | T130, T131 |
| `Content-Disposition` 한글 파일명 브라우저 차이 | 파일명 깨짐·다운로드 실패 | ASCII `filename` + `filename*=UTF-8''` 동시 지정, 금지 문자 제거 | T107, T108 |
| 클립보드 API 실패(권한·비보안 컨텍스트) | 링크 복사 실패 | 실패 시 링크를 선택 가능한 입력란으로 대화상자에 표시 | T114 |
| 공개 내역서 응답이 공유 캐시에 저장 | 토큰 있는 페이지가 CDN에 남음 | 동적 페이지 기본 헤더가 `private, no-cache, no-store`(Next 문서 `guides/cdn-caching.md`)라 `headers()` 설정 불필요. PDF·CSV Route Handler는 `no-store` 직접 지정. T117에서 Playwright로 실측만 | T117, T121, T132 |

## 📦 백로그 (MVP·v2 이후)

- 내역서 링크 개별 폐기·발급 이력 — Notion에 발급 기록 속성 또는 별도 저장소 필요, 선행: T112
- 내역서 이메일·슬랙 발송 — 실제 인증·발송 서비스 도입 후
- 여러 건 묶음 내역서·기간별 정산서 PDF — T119 문서 확장
- 내역서 로고·직인·발급 번호 — 디자인 결정 필요
- 엑셀(xlsx) 내보내기, 분류별 통계 차트 — PRD MVP 이후 항목, T130·T125 확장
- 지급 예정일 기간 필터(시작~끝) — `upcoming`을 일반화
- 보안 강화(허용 이메일·공유 비밀번호·쓰기 스위치·parent 검증) — 운영 전 필수 (PRD MVP 이후 항목 유지)
- 웹앱 내 등록·수정 폼, 승인일/지급일 별도 이력, 알림, 다중 사용자 권한, 일괄 승인, 상태 되돌리기 — PRD MVP 이후 항목 유지

## 📝 진행 메모

> 작업 중 확인한 사실과 결정을 여기에 기록한다. 완료 표시와 함께 보존한다. v1의 결정 사항은 `docs/roadmaps/ROADMAP_v1.md` "진행 메모"를 따른다 (커밋 단위, `phase-N-done` 태그·푸시, 4xx 재시도 안 함, 상세 `staleTime: 0`, `server-only` 테스트 모킹, 캐시 키에 data source ID 포함 등).

### 미확인·미확정 (착수 시 기록)

- ~~**T101**: 서명 키(가정 4), 만료 30일(가정 5), 임박 7일 범위(가정 18), `upcoming` 목록 조건(가정 19) 사용자 확정~~ → 2026-12-18 확정 (결정 사항 참고). T101에서는 PRD 반영만 진행
- ~~**T102**: `@react-pdf/renderer` 버전·React 19 호환, 글꼴 서브셋 크기, `outputFileTracingIncludes` 경로 키, 생성 시간, 진행/대안 전환 결론~~ → 2026-12-20 확인 (결정 사항 참고). Vercel 함수 크기·글꼴 포함은 T109에서 확인
- **T117**: `next.config.ts` `headers()`의 동적 페이지 적용 여부, `metadata.referrer` 지원 여부

### 결정 사항

- [2026-12-18] **고도화 범위 확정 (사용자)**: 지급 내역서 공개 페이지(서명 공유 링크)·서버 PDF 생성, 부가 기능 4종(Notion 열기 + 갱신 시각, 목록 합계 + 분류 필터, CSV 내보내기, 대시보드 연체·임박 미리보기)
- [2026-12-18] **기존 로드맵 보관**: v1 로드맵은 `docs/roadmaps/ROADMAP_v1.md`로 이동. 작업 번호는 T101, Phase는 7부터 이어서 매김. 기존 `docs/tasks/T0XX-*.md`는 수정하지 않음
- [2026-12-18] **로컬 Next 문서 확인**: `@react-pdf/renderer`는 Next 16.5.1 기본 `serverExternalPackages` 목록에 포함(`node_modules/next/dist/docs/app/api-reference/config/next-config-js/serverExternalPackages.md`), 파일 포함 설정은 `outputFileTracingIncludes`(`.../next-config-js/output.md`)

- [2026-12-18] **가정 4·5·18·19 확정 (사용자, 제안대로)**: 서명 키는 `SESSION_SECRET` 재사용 + `"statement:v1:"` 용도 접두사, 링크 유효기간 발급 후 30일(연장·폐기 없음), 임박 = 오늘 포함 7일(오늘 ~ 오늘+6), 목록에 `upcoming=true`("7일 내" 토글) 추가하고 "연체만"과 함께 켜면 빈 목록

- [2026-12-18] **PRD 검증 결과 반영 (prd-validator 조건부 통과, 사용자 승인)**: 마지막 갱신 시각 정의 통일, 미리보기 건 클릭은 상세·전체 보기는 목록, 휴지통 건은 없는 건 처리, 처리일 빈 건 '-'·파일명 날짜 생략, CSV 수식 주입 문자 확장·스트리밍, 카드 링크 조건 명시. 가정 7·10·11·15·16과 리스크 표에 반영

- [2026-12-20] **T102 PDF 스파이크 결론: 진행 (대안 전환 안 함)**
  - `@react-pdf/renderer` 4.9.2: peer `react ^19.0.0`, peer 경고·`--force` 없이 설치, `npm audit --omit=dev` 0건, `npm run build` 통과
  - 글꼴: Noto Sans KR 가변 TTF(Google Fonts 저장소, OFL 1.1) → 400·700 정적 인스턴스 → 명세 범위 서브셋, 각 2.4MB(`assets/fonts/`, `OFL.txt` 포함). `Font.register`는 로컬 절대 경로 TTF를 받음
  - 한글 줄바꿈: 하이픈 콜백이 문자열 조각을 돌려주면 끊긴 자리에 `-`가 붙는다. 한글이 든 단어만 `{ string, hyphen: null }` 글자 조각으로 분할 (`splitWordForLineBreak`)
  - `outputFileTracingIncludes` 키는 picomatch 라우트 글롭 `"/api/statements/**"` → 트레이스에 글꼴 포함 확인, 다른 라우트에는 없음. Node 런타임 기본이라 `runtime` 지정 안 함
  - 생성 시간: dev 웜 5회 평균 약 16ms (기준 3초), 결과 PDF 18KB
- [2026-12-20] **T105 서명 유틸 위치**: `src/lib/auth/signing.ts`는 `server-only` 없이 `node:crypto`로 서버 전용 유지 (Proxy가 Node 런타임 기본이고 `session.ts`를 통해 사용). 세션은 접두사 없이 기존 형식 유지, 내역서 토큰만 `statement:v1:` 접두사
- [2026-12-20] **T109 code-reviewer 권장 반영**: ① 파일명에 짝 없는 서로게이트가 있으면 `encodeURIComponent`가 `URIError`를 던짐 → `sanitizeFileName`·`encodeRfc5987Value`에서 `toWellFormed()`로 U+FFFD 치환 ② 한글 단어 글자 분할이 `1,234,567원`처럼 붙은 숫자까지 쪼갬 → 한글은 글자 단위, 숫자·영문·기호 구간은 묶음으로 분할 (`Font.registerHyphenationCallback`은 전역 설정이라 T119 금액 칸에도 적용됨). 참고: 이후 공개 라우트에서 Notion page id 형식(UUID) 선검사 권장(T112·T117), 클라이언트에서 `session.ts` 값 import가 필요해지면 상수 분리
- [2026-12-20] **T109 배포 확인 (회귀 6)**: `phase-7-done` 푸시 약 60초 뒤 Production 반영. 배포 주소에서 미인증 401, 로그인 후 pdf-check 200 `application/pdf`·`filename*=UTF-8''PDF%ED%99%95...`·`private, no-store`, PDF에 NotoSansKR Regular·Bold 임베드(글꼴 파일이 함수에 포함됨). 응답 시간 0.50~1.76초(네트워크 포함, 4회), PDF를 이미지로 변환해 한글·₩·긴 문장 줄바꿈 확인. 대안 전환 기준 4 해당 없음 → T102 결론 "진행" 최종 확정. 함수 크기 수치는 T152에서 기록
- [2026-12-20] **T112 새 Route Handler 타입**: `RouteContext<"...">`는 생성 타입이라 새 라우트를 만들면 `npx next typegen`(또는 dev 서버 실행)으로 다시 생성해야 `tsc`가 통과한다. 라우트 파일에서는 핸들러 외 값 export를 피하고 타입·문구는 `src/lib/statements/types.ts`에 둔다
- [2026-12-20] **T117 공개 페이지 실측**: `next.config.ts` `headers()`의 `Cache-Control`은 운영 빌드에서만 적용되고 dev는 Next 기본 `no-store`가 우선한다(둘 다 저장 금지). dev 모드 내역서 404에서만 next-themes `<script>` React 경고 1건, 운영 빌드에서는 없음
- [2026-12-20] **T121 Content-Length**: 로컬 Node 서버(dev·`next start`)는 Route Handler의 Web `Response`를 chunked로 보내며 `Content-Length`를 뺀다. 라우트는 헤더를 설정하고 다운로드에는 영향 없음
- [2026-12-20] **T124 리뷰 반영**: 공개 PDF 라우트에서 유효 토큰으로 Notion 장애가 나면 `toNotionHttpError` 메시지(예: "Notion 연결을 확인해 주세요.")를 그대로 돌려주던 것을 고정 문구 "내역서를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."로 바꿈 (429 → 503, 그 외 502). 참고 항목: 휴지통 건 판정은 T138, 운영에서 `SESSION_SECRET` 누락 시 공개 페이지는 일시 장애 안내
- [2026-12-20] **T124 배포 확인(회귀 7·8)**: 푸시 후 약 1분 뒤 반영(전환 중에는 이전 배포 응답이 섞여 나와 `pdf-check` 404·발급 API 미인증 401로 반영을 확인). 발급 API 지급완료 200·요청 건 422. 쿠키 없이 내역서 200, 항목 표시·노출 금지 문구 0건, `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`(Vercel에서는 Next 기본값), `X-Robots-Tag`·`Referrer-Policy`·meta robots/referrer 있음. PDF 200 `application/pdf`·한글 `filename*`·`private, no-store`, 13KB·1.3초(콜드), NotoSansKR Regular·Bold 임베드. 위조·`t` 누락·다른 id·위조 PDF·`pdf-check` 모두 404. Vercel 응답도 `Content-Length` 없이 전송(HTTP/2 스트리밍). PDF는 미리보기로 사용자에게 전달
- [2026-12-21] **T130·T132 결정**: 수식 주입 방지 시작 문자는 작업 파일 본문보다 넓은 가정 15 기준(LF·전각 포함). CSV 응답은 `ReadableStream`(start에 BOM+머리글, pull마다 500행), Notion 조회·필터는 스트림 시작 전에 끝내 오류를 JSON으로 응답. 스트리밍용 `toPaymentsCsvHeader`·`toPaymentsCsvRow` 분리
- [2026-12-21] **T137 리뷰 반영**: `src/lib/api/payments.ts` 연속 빈 줄 정리, CSV 오류 본문 타입을 `ApiError`로 재사용(type import라 번들 영향 없음). 미반영: CSV 401 시 로그인 화면 이동 없이 토스트만(데모 범위, 목록 자체의 401 안내가 이미 있음), `X-Content-Type-Options: nosniff`(선택). 참고: 정상 제목 `-5 환불`에도 `'`가 붙는 것은 PRD가 수용한 한계
- [2026-12-21] **T137 CSV 사용자 확인**: Numbers에서 `지급요청_20261221.csv`(용역비 7건) 열기 — 한글 정상, 9열, 금액 숫자 인식, 연체 여부가 KST 오늘(12-21) 기준과 일치. 샘플에 수식 시작 문자 제목이 없어 `'` 접두 표시는 단위 테스트로만 확인
- [2026-12-21] **T137 배포 확인**: `phase-9-done` 푸시 후 약 1분 뒤 반영. 홈 200, export 미인증 401·`?category=없음` 400, 로그인 후 `?category=용역비&page=2` → 200 `text/csv; charset=utf-8`·`private, no-store`·한글 `filename*`(`지급요청_20261221.csv`), BOM `EF BB BF`, 7행 = 목록 `total` 7(page 무시)
- [2026-12-21] **T138 실측(Notion API, 읽기 전용)**: `dataSources.query` 결과 30건 모두 페이지 `url` 있음, 형식 `https://app.notion.com/p/<id>`(일부 `/p/<제목 일부>-<id>`) — 작업 파일 예시의 `www.notion.so`가 아님. `pages.retrieve`도 같은 `url`. `public_url`은 웹 공개 주소(`*.notion.site`)라 쓰지 않음. 휴지통 페이지의 retrieve 응답(200+`in_trash` / 404)은 페이지를 실제로 휴지통에 옮겨야 해서 실측하지 않고, `getPaymentRecord`가 `in_trash: true`도 null(없는 건)로 처리하도록 방어 — 상세 404·내역서 "찾을 수 없음"으로 이어짐
- [2026-12-21] **T138 결정**: 응답 타입은 `PaymentsResponse`·`PaymentsSummary`(순수 계산 결과)를 그대로 두고 `WithFetchedAt<T>`로 `fetchedAt`을 붙임 (`queryPayments`·`summarizePayments`는 캐시 시각을 모름). CSV 내보내기는 `listPaymentRecords()`(스냅샷의 records)를 그대로 사용
- [2026-12-21] **T150 리뷰 반영**: `code-reviewer`(phase-9-done..HEAD, src 45개) 반드시 수정 0건. 권장 3건 모두 반영 — 미리보기 "전체 보기" 링크의 `aria-label`을 없애고 보이는 글자로 시작하는 이름 + 숨김 글자 " - 연체/7일 내 지급 예정"(WCAG 2.5.3), 미리보기 스켈레톤에 `role="status"` + 숨김 안내, `PAYMENTS_PREVIEW_LIMIT`을 `types.ts`로 옮겨 클라이언트가 `preview.ts → query.ts`를 끌어오지 않게 함(`preview.ts`는 re-export). 참고 중 주석 위치 2건(`toStatusCode`, `PaymentsSummary`)·CSV 라우트 주석의 `upcoming` 예시 반영. 확인만: 캐시 키 v2로 옛 형태 항목을 읽지 않음, 같은 태그라 만료 경로 유지, `notionUrl`은 상세에만, `LastUpdated` 하이드레이션 안전
- [2026-12-21] **T150 회귀 방법**: Playwright MCP 브라우저 프로필이 이전 MCP 인스턴스의 Chrome에 잠겨 있어(종료하지 않음) T149·T150 화면 확인은 같은 Playwright 라이브러리(npx 캐시)로 임시 헤드리스 Chrome을 띄워 실행. 회귀 1~7 통과: 대시보드 카드 9장(요약 7 + 미리보기 2)·"마지막 갱신", 새로고침 후 `datetime` 갱신·"방금 전", 임박 전체 보기 1건 = 목록 1건, 상세 Notion 링크 `_blank`·`noopener noreferrer`·https, 분류+7일 내 CSV 요청 `category=용역비&upcoming=true`·BOM·머리글+1행, 지급완료 내역서 링크를 쿠키 없는 컨텍스트에서 열어 Notion 문구·주소 없음, 375·1280px 대시보드·목록·상세 넘침 없음, 콘솔 오류·경고 0건
- [2026-12-21] **T150 배포 확인**: `phase-10-done`(65aff33) 푸시 후 40초 안에 배포 반영. 배포 주소에서 요약 API에 `preview`(연체 8 = `overdue.count` 8, 임박 1), 대시보드 "마지막 갱신 12초 전" → 새로고침 후 `datetime` 갱신·"방금 전"(캐시 키 v2 반영·태그 만료 정상), "전체 보기 (8건) - 연체"·"(1건) - 7일 내 지급 예정", 임박 전체 보기 → 목록 1건, 상세 "Notion에서 열기" `_blank`·`noopener noreferrer`·https, 콘솔 오류·경고 0건
- [2026-12-21] **T152 최종 배포 점검**: (1) `NOTION_*`·`SESSION_SECRET` 없는 셸 + `.env.local` 없는 임시 worktree(node_modules는 APFS 복제, 심볼릭 링크는 Turbopack이 거부)에서 `npm run build` 통과 — `/statements/[id]`·`/api/statements/[id]/pdf` 모두 ƒ(동적), 빌드 중 Notion 호출 없음. (2) `npm audit --omit=dev` 0건. (3) 커밋된 글꼴은 `*.subset.ttf` 2개뿐(원본 미커밋), `.env.local`은 `.gitignore`의 `.env*`로 제외. (4) PDF 함수 추적 파일(`route.js.nft.json`)에 `assets/fonts` 3개 포함, 추적 파일 353개·약 10.8MB(비압축, 로컬 추정, Hobby 한도 250MB). 운영 로그인 성공으로 Production `SESSION_SECRET` 설정 확인(없으면 운영에서 오류), Node는 `engines: 24.x`. 함수 리전 `iad1`(응답 `x-vercel-id: icn1::iad1`). Vercel 대시보드 함수 크기는 아래 "T152 사용자 확인"에 기록. (5) 배포 주소 PDF 4회: 1.06·0.49·0.55·0.45초, 200 `application/pdf`·`private, no-store`·한글 파일명, NotoSansKR Regular·Bold 임베드. 내역서 페이지 헤더 `no-store`·`noindex, nofollow`·`no-referrer`, 위조 페이지·PDF 404
- [2026-12-21] **T153 배포 스모크** (Playwright MCP, 배포 주소, Notion 쓰기 없음): 1~8 통과 — 홈 200, 로그인 → 대시보드 "마지막 갱신 30초 전"·"전체 보기 (8건) - 연체"·"(1건) - 7일 내 지급 예정", `?category=용역비&upcoming=true` → "1건 · 합계 ₩640,000"·1행, CSV `지급요청_20261221.csv` BOM·머리글+1행, 지급완료 상세 링크 발급 200·토스트 "만료: 2027-01-20"·Notion 링크 `_blank`, 쿠키 없는 컨텍스트에서 내역서 200(Notion·로그인 요소 없음)·PDF `지급내역서_10월_디자인_외주_정산_20261110.pdf`(`%PDF-`), 위조 링크 404·안내 문구·위조 PDF 404, 375·1280px 대시보드·목록·상세·내역서 가로 넘침 0, 콘솔 오류는 위조 링크 404 1건뿐(예상)
- [2026-12-21] **T154 리뷰 반영**: `code-reviewer`(phase-6-done..HEAD, src·next.config·package.json 80개 파일) 반드시 수정 0건. 권장 2건 반영 — PDF 응답 공통 헤더에 `Referrer-Policy: no-referrer` 추가(`next.config.ts` headers는 `/statements/*` 페이지만 덮음, 테스트 `expectPublicHeaders`에 검증 추가), 공개 내역서·PDF 속도 제한 없음을 위험 표에 수용 항목으로 기록. 확인만: 토큰 검증 순서·상수 시간 비교·용도 접두사, 실패 404 통일, 목록·CSV·미리보기·내역서의 허용 목록 변환(민감 필드·`notionUrl` 누출 없음), payments 하위 7개 핸들러 세션 확인, 클라이언트에서 서버 전용 모듈 import 없음
- [2026-12-21] **T154 최종 회귀** (로컬 dev, Playwright MCP, Notion 쓰기 없음): 1~9 통과 — 홈 200, 미인증 `/dashboard/payments?category=경비` → `/login?next=...` → 로그인 후 같은 조건 복귀("10건 · 합계 ₩6,709,000"), 대시보드 마지막 갱신·미리보기 "(8건) - 연체"·"(1건) - 7일 내 지급 예정", 7일 내 1건 = CSV 머리글+1행, 요청 건 상세 Notion 링크 `noopener noreferrer`·반려 버튼·승인 확인창("이 지급 요청을 승인할까요?") 열고 **취소**(승인 동작은 v2에서 바뀌지 않아 Notion 쓰기·원복 생략), 지급완료 링크 복사 → 쿠키 없는 컨텍스트 내역서 200·PDF `%PDF-`, 위조 링크 404, 로그아웃 → `/dashboard` → `/login?next=/dashboard`, 375·1280px 8개 화면(홈·로그인·가입·대시보드·목록·상세·설정·내역서) 가로 넘침 0. 콘솔: 위조 링크 404 외에 **dev 서버에서만** 내역서 not-found 화면에서 React 경고 "Encountered a script tag while rendering React component" 1건 — 배포 주소·전역 404에서는 재현 안 됨(원인은 아래 "T154 후속: dev 경고 원인")
- [2026-12-21] **T154 후속: dev 경고 원인** — Next 16.5.1 동작이며 코드 수정 없음. 페이지에서 `notFound()`를 호출하면 서버가 정상 HTML 대신 빈 에러 셸 `<html id="__next_error__">`을 보내고(`next/dist/server/app-render/app-render.js` errorRecovery), 클라이언트는 이를 보고 하이드레이션 대신 전체를 새로 렌더링한다(`next/dist/client/app-index.js:357`). 이때 루트 레이아웃 next-themes `ThemeProvider`의 인라인 `<script>`를 React가 새로 만들어 dev 경고가 난다(파이버 경로 `script < ThemeProvider < Providers < body < html`으로 확인). 경고 문구만 개발 빌드 전용이고 에러 셸 렌더링은 운영도 같다. 재현: 같은 Next로 만든 최소 앱(루트 레이아웃 + `notFound()`만)에서 dev·운영 모두 같은 셸, 프로젝트 임시 라우트에서 동기 호출·`params`/`searchParams` 대기 후 호출·`not-found.tsx` 유무와 무관. 없는 주소(`/no-such-page`)는 정상 HTML. 운영 영향: 404 상태와 `next.config.ts` 헤더(`no-store`·`X-Robots-Tag`·`Referrer-Policy`)는 유지, 안내 문구는 JS 실행 후 표시, 404 화면의 페이지 metadata(`<title>` 등)는 서버 HTML에 없음(셸의 `noindex`와 응답 헤더로 색인·Referer 정책은 충족). `notFound()` 대신 직접 그리면 상태가 200이 되어 "위조 링크 404" 기준이 깨지므로 현 구조 유지
- [2026-12-21] **T152 사용자 확인 (Vercel 대시보드·PDF)**: 사용자가 배포 주소에서 내려받은 내역서 PDF를 직접 열어 한글 표시 정상 확인. Vercel 대시보드(배포 `0f386c9`): Functions 목록에서 `/api/statements/[id]/pdf` **3.8MB**·Node.js 24.x·≤300s·`iad1`(API 함수 12개 모두 3.8MB, 페이지 함수 1.2MB로 같은 값 — 묶음 단위·압축 크기 표시로 보임, Hobby 한도 250MB 대비 여유). 프로젝트 설정 Node.js 24.x, Fluid Compute 사용, Function CPU Standard(1 vCPU·2GB), 리전 `iad1`. 환경변수: `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`(Production, 민감 값), `SESSION_SECRET`(Production·Preview, 민감 값), `NEXT_PUBLIC_SITE_URL`(Production). Preview에는 `NOTION_*`가 없어 Preview 주소의 Notion 조회는 실패(Production만 사용하므로 수용). PDF 함수 지표(최근 12시간): 호출 12회, 오류·타임아웃 0%, 메모리 평균 267MB/2.05GB, Active CPU P75 418ms. 응답 시간 그래프는 Hobby에서 데모 데이터라 앞의 직접 측정값(0.45~1.06초)을 기준으로 함

### 로드맵 개정 이력

- [2026-12-18] v2 고도화 로드맵 신규 작성 (Phase 7~11, T101~T154, 작업 파일 22개)
