# T151: README·CLAUDE.md에 고도화 기능(내역서 공유·PDF·CSV·미리보기)과 위험 안내를 반영한다

> Phase 11 | 관련 기능: F014, F015, F016, F017, F018, F019 | 선행 작업: T150 | 크기: S | 상태: 완료

## 명세
- README: 라우트 표에 `/statements/[id]`(공개), API 표에 `POST /api/payments/[id]/statement-link`·`GET /api/statements/[id]/pdf`·`GET /api/payments/export`, 목록 쿼리 키(`category`·`upcoming`), 응답 필드(`totalAmount`·`fetchedAt`·`notionUrl`·`preview`).
- "바로 확인하기"(과제 확인용 절)에 내역서 확인 순서 추가: 로그인 → 지급완료 건 상세 → 링크 복사 → 시크릿 창에서 열기 → PDF.
- 위험 안내: 링크를 받은 누구나 30일간 열람(폐기 불가), 데모 로그인으로 누구나 발급, Notion 공개 링크로 숨긴 필드도 볼 수 있음(샘플 데이터만), 서명 키 교체 시 세션·링크 모두 무효.
- 글꼴 출처·라이선스(Noto Sans KR, SIL OFL 1.1, `assets/fonts/OFL.txt`), 서브셋 범위와 범위 밖 문자 표시 한계.
- CLAUDE.md: 아키텍처 절에 `src/app/statements/`(공개, proxy 대상 아님, 별도 레이아웃), `src/lib/statements/`(토큰·변환·조회·PDF, 서버 전용 구분), `src/lib/auth/signing.ts`, `src/lib/http/content-disposition.ts`, 캐시 키 v2·`fetchedAt`.
- `pdf-check` 언급이 남아 있지 않게.

## 관련 파일
- 수정: `README.md`, `CLAUDE.md`
- 참고: `docs/PRD.md`(T101 반영본), `docs/ROADMAP.md` 진행 메모, v1 T083 작업 파일(`docs/tasks/T083-update-docs.md`)의 README 구조

## 착수 전 확인
- [x] 구현 결과의 실제 경로·필드 이름을 각 작업 파일 "변경 요약"에서 수집

## 구현 단계
- [x] 1. README 라우트·API·환경변수(별도 비밀값을 채택했다면) 표 갱신
- [x] 2. 확인 시나리오·위험·글꼴 절 추가
- [x] 3. CLAUDE.md 아키텍처 절 갱신
- [x] 4. 문서 안 링크·앵커·경로 확인 (`Grep`으로 존재하지 않는 파일 경로 0건)

## 완료 기준
- [x] README에 신규 경로 4개(`/statements/[id]`, `statement-link`, `statements/[id]/pdf`, `export`)가 표에 있음
- [x] `Grep "pdf-check" README.md CLAUDE.md` 0건
- [x] README 위험 안내 4항목 포함

## 테스트 체크리스트
**Vitest**
- (테스트 대상 아님: 문서 작업)

**Playwright MCP**
- (UI 없음: 문서 작업, 배포 확인은 T153)

## 변경 요약
- 바뀐 파일: `README.md`, `CLAUDE.md`
- README
  - 소개 문구에 내역서 공유·PDF 추가, "바로 확인하기"에 고도화 기능 확인 순서 4단계(미리보기 → 분류·7일 내·합계·CSV → 지급완료 상세 링크 복사 → 시크릿 창에서 내역서·PDF)
  - 위험 안내 4항목(30일간 누구나 열람·폐기 없음, 데모 로그인으로 누구나 발급·CSV, Notion 공개 링크로 숨긴 필드 열람 가능, `SESSION_SECRET` 교체 시 세션·링크 함께 무효)
  - 새 절 "지급 내역서 공유 링크"(발급·토큰·검증·공개 페이지 보호·PDF)와 "글꼴 (PDF 한글)"(Noto Sans KR OFL 1.1, `assets/fonts/OFL.txt`, 서브셋 범위, 범위 밖 문자 한계, `outputFileTracingIncludes`)
  - 라우트 표: `/statements/[id]`, `GET /api/payments/export`, `POST /api/payments/[id]/statement-link`, `GET /api/statements/[id]/pdf` 추가, 목록 쿼리 `category`·`upcoming`, 응답 `totalAmount`·`fetchedAt`·`notionUrl`·`preview`
  - Notion 연동 절에 `fetchedAt`·캐시 키 v2·내역서/CSV 캐시 정책, 기술 스택에 PDF, 환경변수 `SESSION_SECRET` 설명, 폴더 구조(`statements`·`http`), 교체 지점 표에 `token.ts`, 테스트 목록 갱신
- CLAUDE.md: 라우트에 `src/app/statements/`·신규 API, 인증에 `signing.ts`, 데이터 흐름에 캐시 스냅샷·키 v2, 민감 필드 규칙, `src/lib/statements/` 구성, `content-disposition.ts`, 조회 조건 `category`·`upcoming`
- 확인: `pdf-check` 언급 0건(README·CLAUDE.md), 문서 안 실제 파일 경로 누락 0건(글롭·예시 경로 제외)
- 결정: 별도 비밀값을 채택하지 않았으므로 환경변수 표는 `SESSION_SECRET` 설명만 보강
