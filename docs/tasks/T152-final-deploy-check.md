# T152: v2 최종 배포 점검으로 빌드·의존성·Vercel 함수(PDF)·환경변수를 확인한다

> Phase 11 | 관련 기능: F014, F015, F016, F017, F018, F019 | 선행 작업: T151 | 크기: S | 상태: 완료

## 명세
- v1 T084(`docs/tasks/T084-deploy-preparation.md`)와 같은 점검을 v2 변경 기준으로 반복하고, PDF 함수 고유 항목을 추가한다.
- 점검 항목
  1. `NOTION_TOKEN` 등 없이 `npm run build` 통과 (공개 페이지·PDF 라우트가 빌드 시 Notion을 부르지 않음)
  2. `npm audit --omit=dev` — `@react-pdf/renderer` 추가분 포함 결과 기록 (`npm audit fix --force` 금지)
  3. `.env.local`·글꼴 원본(서브셋 전 파일) 미커밋 확인
  4. Vercel 프로젝트: Node 24.x, `SESSION_SECRET`(별도 비밀값을 채택했다면 그 변수도) Production 설정, 함수 목록에서 `/api/statements/[id]/pdf` 함수 크기·리전 기록 `[확인 필요: Vercel 함수 크기 한도 값]`
  5. 배포 주소에서 PDF 응답 시간(콜드·웜) 기록
- 실패 시 해당 Phase 작업으로 되돌아가 수정.

## 관련 파일
- 확인: `package.json`, `next.config.ts`, `.gitignore`, Vercel 대시보드
- 수정: `docs/ROADMAP.md` (진행 메모에 결과 기록)
- 참고: `docs/tasks/T084-deploy-preparation.md`, `docs/tasks/T089-vercel-notion-cache-check.md`

## 착수 전 확인
- [x] `next16-docs`: 빌드 출력에서 라우트별 동적/정적 표시 확인 방법

## 구현 단계
- [x] 1. 환경변수 없는 셸에서 빌드
- [x] 2. 감사·커밋 대상 점검
- [x] 3. Vercel 설정·함수 정보 확인 (사용자와 함께)
- [x] 4. 배포 주소 PDF 응답 시간 3회 측정
- [x] 5. 결과를 진행 메모에 기록

## 완료 기준
- [x] 토큰 없는 `npm run build` 통과
- [x] `npm audit --omit=dev` 결과(0건 또는 사유) 기록
- [x] PDF 함수 크기·응답 시간 기록, 글꼴 누락 없음(배포 주소 PDF 200)

## 테스트 체크리스트
**Vitest**
- (테스트 대상 아님: 배포 점검)

**Playwright MCP (T153)** — 전제: Production 배포 주소, 데모 로그인, Notion 샘플(쓰기 없음)
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 배포 주소 `/` | 200, 홈 정상 |
| 2 | 로그인 → 대시보드 | 카드·미리보기·마지막 갱신 표시 |
| 3 | 목록 분류·7일 내·합계 | 조건 URL 동기화, 합계 표시 |
| 4 | CSV 다운로드 | 200 `text/csv`, 파일 저장 |
| 5 | 지급완료 상세 → 링크 복사 | 200, 토스트 |
| 6 | 새 컨텍스트로 링크 열기 → PDF 다운로드 | 내역서 표시, PDF 200 `application/pdf` |
| 7 | 위조 링크·위조 PDF 주소 | 404 |
| 8 | 375px·1280px | 깨짐 없음, 콘솔 오류 0건(7의 404 제외) |

## 변경 요약
- 바뀐 파일: `docs/ROADMAP.md`(진행 메모 T152·T153), 이 파일. 코드 변경 없음
- 착수 전 확인: 빌드 출력의 라우트 표 기호(○ 정적, ƒ 동적)로 확인 — `/statements/[id]`·PDF 라우트 ƒ
- 결과: 토큰 없는 빌드 통과, `npm audit --omit=dev` 0건, 원본 글꼴·`.env.local` 미커밋, PDF 함수 추적 파일에 글꼴 포함(약 10.8MB), 배포 PDF 200·0.45~1.06초, 시나리오(T153) 1~8 통과. 상세 수치는 ROADMAP 진행 메모
- 결정: 빌드 점검은 `.env.local`을 옮기지 않고 임시 worktree에서 실행(작업 폴더 비밀값 파일을 건드리지 않음). Vercel CLI가 없어 대시보드 함수 크기 표시값 대신 로컬 `.nft.json` 추적 크기를 기록, `SESSION_SECRET`은 운영 로그인 성공으로 간접 확인
- 남은 이슈: 없음 (원하면 Vercel 대시보드 Functions 탭에서 PDF 함수 크기를 직접 확인 가능)
