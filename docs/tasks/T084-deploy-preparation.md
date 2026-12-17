# T084: 최종 배포 전 토큰 없는 빌드·의존성·환경변수를 점검하고 MVP 버전을 Production에 배포

> Phase 6 | 관련 기능: F009 | 선행 작업: T083, T092 | 크기: S | 상태: 완료 ✅

## 명세
- PRD 기술 스택: 배포 Vercel, 서버 전용 `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`, 운영 모드 `SESSION_SECRET` 필수 (CLAUDE.md).
- 공개 저장소이므로 `.env.local` 미커밋을 재확인하고, 토큰 없는 환경에서도 빌드가 통과해야 한다 (T004 지연 평가).
- PRD 가정: 배포 주소를 아는 누구나 상태를 바꿀 수 있음 → 배포 Notion DB에도 샘플 데이터만.
- Vercel 프로젝트 연결·`SESSION_SECRET`·Node 버전은 T087, Notion 변수·캐시 확인은 T089에서 이미 끝남 → 이 작업은 **최종 점검과 MVP 배포**만 담당 (2026-12-16 일정 변경).

## 관련 파일
- 수정: 없음 (Vercel 설정은 T087·T089에서 완료, 여기서는 재확인만)
- 참고: `.env.example`, `.gitignore`

## 착수 전 확인
- [x] T087·T089 "변경 요약"의 남은 이슈 확인 (캐시 동작 차이는 T089에서 확인 완료 예정)

## 구현 단계
- [x] 1. `NOTION_TOKEN= NOTION_DATA_SOURCE_ID= npm run build` (빈 값) 통과 확인
- [x] 2. `npm audit --omit=dev` 0건 확인 (`npm audit fix --force` 금지)
- [x] 3. `git ls-files | grep .env` 결과가 `.env.example`만인지 확인
- [x] 4. Vercel 환경변수 재확인: `NOTION_TOKEN`, `NOTION_DATA_SOURCE_ID`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` 4개 존재, 앞 3개는 `NEXT_PUBLIC_` 없음, 목업 제거(T076) 후 불필요해진 변수 없음 (설정은 T087·T089)
- [x] 5. Node 버전이 `engines`(24.x)와 일치하는지 빌드 로그로 재확인 (설정은 T087)
- [x] 6. Deployment Protection이 Standard Protection 그대로인지(Production 공개) 재확인, 코치 공유용 Production 도메인과 데모 로그인 안내 문구를 README에 반영(T083 결과와 대조)
- [x] 7. `phase-6` 마무리 푸시 후 Production 배포 성공, Vercel 함수 로그에 토큰·계좌 원문이 없는지 확인
- [x] 8. ⏭ (불필요 — 2026-12-18 당일 제출) **과제 제출 직전 샘플 날짜 맞추기 (2026-12-17 추가)**: 오늘 기준으로 지급 예정일을 다시 배치해 이번 주·이번 달 금액, 연체, 상태별 건수가 모두 0이 아니게 함 (Notion API 스크립트, 바꾸기 전 값 저장). 담당자 확인 기간이 끝나면 상태·처리일·반려 사유를 원래대로 되돌리는 방법을 진행 메모에 기록

## 완료 기준
- [x] 토큰 없는 `npm run build` 통과
- [x] `npm audit --omit=dev` 0건
- [x] Vercel 배포 성공, 배포 주소 응답 200
- [x] `.env.local`이 git 추적 대상 아님

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: 배포 설정. 전체 `npm test`는 T086에서 실행)

**Playwright MCP (T085)** — 전제: Vercel 배포 주소, **샘플 데이터만**
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 배포 주소 `/` | 홈 서비스명 표시, 콘솔 오류 0건 |
| 2 | 미인증 `/dashboard` | `/login?next=%2Fdashboard` |
| 3 | 데모 로그인 | 대시보드 카드 7종, `/api/payments/summary` 200 |
| 4 | "요청 건수" 카드 → 목록 → 행 클릭 | 목록·상세 정상, 증빙·마스킹 표시 |
| 5 | 샘플 1건 승인 → 목록 이동 | 상태 반영 (다중 인스턴스 지연 시 새로고침 버튼으로 반영되는지 기록) |
| 6 | 새로고침 버튼 | `POST /api/payments/refresh` 200 |
| 7 | 응답 헤더·본문 | 토큰·원문 계좌 없음 |
- [x] 콘솔 오류 0건, 375px·1280px 확인

## 변경 요약
**결과 (2026-12-18)** — 코드 변경 없음(점검 작업). 배포는 T093 커밋 `5064bf4` push로 진행
1. `NOTION_TOKEN= NOTION_DATA_SOURCE_ID= npm run build` 통과 (경고·업그레이드 안내 없음)
2. `npm audit --omit=dev` 0건
3. `git ls-files | grep .env` → `.env.example`만
4. Vercel 환경변수: CLI가 없어 동작으로 확인 — 운영 로그인 성공·세션 쿠키 HttpOnly·Secure(`SESSION_SECRET`), `/api/payments/summary` 200(Notion 변수 2개). `NEXT_PUBLIC_SITE_URL`은 화면 노출이 없어 T087 설정 유지로 판단
5. Node: 배포 설정(Runtime Settings) Node.js Version 24.x (빌드 로그에는 버전이 출력되지 않음)
6. Deployment Protection: Standard Protection, Production 비로그인 200. README 데모 안내는 T083에서 반영
7. `main` push(`73f642e..5064bf4`) → Production Ready·Current, 약 60초 만에 반영. 빌드 경고 3건은 npm 안내(`cache-dir`·eslint 9 지원 종료·`unrs-resolver` 설치 스크립트)로 조치 불필요. Runtime Logs 최근 30분 0건(스모크 요청 포함) — 서버 로그는 오류 코드·속성 이름·페이지 ID만 남기도록 구현되어 있음을 코드로 재확인
8. ⏭ 샘플 지급 예정일 맞추기: **불필요로 종료** (사용자 결정, 2026-12-18 당일 제출). 미처리 18건의 예정일이 12/8~1/20에 분포해 1/24까지는 이번 주·이번 달·연체 카드가 모두 0이 아님. 1/25 이후 재확인 요청이 오면 그때 이 단계 방식(바꾸기 전 값 저장 → 오늘 기준 재배치 → 확인 기간 후 원복)으로 진행

**T085 스모크 (배포 주소)**
| # | 결과 |
|---|------|
| 1 | ✅ 홈: 메뉴 홈·기능·FAQ, 기능 카드 4장·FAQ 4개, 비로그인 "로그인" 버튼, 375px 가로 넘침 0 |
| 2 | ✅ 미인증 `/dashboard/payments?status=requested` → `/login?next=...`, 로그인 후 원래 조건으로 복귀 |
| 3 | ✅ 데모 안내 문구 표시, 대시보드 카드(이번 주·이번 달·연체 5건·상태별 10/8/7/5) |
| 4 | ✅ 목록 10건 → 상세(요청 상태: 승인·반려 버튼), 상세 계좌는 마스킹 값 |
| 5 | ⏭ 건너뜀 (사용자 결정): 운영 Notion 데이터를 바꾸지 않기 위해. 같은 승인 흐름은 Phase 4·5 E2E에서 실제 Notion으로 검증 완료, 운영도 같은 코드·같은 데이터베이스 |
| 6 | ✅ `POST /api/payments/refresh` 200 |
| 7 | ✅ 목록·상세·요약 응답과 헤더에 토큰(`ntn_`/`secret_`)·계좌번호 형태 없음, 목록에 계좌 필드 없음 |
- 추가: 로그인 상태 `/login` → `/dashboard`, 회원가입 즉시 대시보드, `/examples` 404

**남은 이슈**
- 8단계(샘플 날짜)는 당일 제출로 불필요. 1/25 이후 재확인 요청 시에만 진행
- `phase-6-done` 태그는 T086에서
