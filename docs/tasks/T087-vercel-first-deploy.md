# T087: Vercel 프로젝트를 연결하고 Phase 2(목업) 상태로 첫 배포

> Phase 3 (첫 작업) | 관련 기능: F010, F011 | 선행 작업: T040 (`phase-2-done` 푸시) | 크기: S | 상태: 완료 (2026-12-17)

## 명세
- PRD 기술 스택: 배포 Vercel, 운영 모드 `SESSION_SECRET` 필수 (CLAUDE.md).
- 배포를 Phase 6에 한 번만 하면 Vercel 고유 차이(UTC 실행, Node 버전, 운영 모드 쿠키, 서버리스 캐시)가 마지막에 한꺼번에 드러난다 → Notion 연동 전에 목업 상태로 먼저 배포해 플랫폼 차이를 분리해서 확인한다 (진행 메모 "결정 사항" 2026-12-16).
- 이후 `main` 푸시(= Phase 끝 `phase-N-done` 푸시)마다 Vercel이 Production 배포를 자동으로 만든다.
- **배포 주소는 공개** (2026-12-16 사용자 결정): 스터디 결과물을 담당 코치에게 공유하므로 Production 도메인을 누구나 열 수 있게 둔다. 공유 시 데모 로그인 방법(형식만 맞는 이메일·비밀번호)을 함께 안내.
- 이 단계에서는 **Notion 환경변수를 넣지 않는다** (목업 단계라 불필요, 노출 기간 최소화). Notion 변수는 T089에서 추가.

## 확인된 Vercel 사실 (Context7 `/websites/vercel`, 2026-12-16)
- `package.json`의 `engines.node`가 프로젝트 설정보다 우선하며, `>=22.0.0` 같은 범위는 **최신 26.x**로 배포된다. 로컬은 Node 24.15 → `24.x`로 고정해 로컬과 맞춘다.
- `TZ`는 예약 환경변수라 설정할 수 없다 → 함수는 UTC로 실행된다. KST 판정은 코드(T012 날짜 유틸)가 책임진다.
- 새 프로젝트 기본값 Standard Protection은 **Production 도메인(`<프로젝트>.vercel.app`·커스텀 도메인)만 공개**하고, 배포별 고유 URL(`<프로젝트>-<해시>.vercel.app`)·Preview는 Vercel 로그인을 요구한다. "All Deployments"를 고르면 Production도 막힌다.

## 관련 파일
- 수정: `package.json` (`engines.node`: `">=22"` → `"24.x"`), Vercel 프로젝트 설정
- 참고: `.env.example`, `src/lib/env.ts`(`NEXT_PUBLIC_SITE_URL` 기본값 `http://localhost:3000`), `src/app/api/auth/login/route.ts`(`secure: NODE_ENV === "production"`)

## 착수 전 확인
- [x] `next16-docs`로 Vercel 배포 관련 문서(`node_modules/next/dist/docs/` 배포 가이드)에 Next 16.5.1 고유 주의 사항이 있는지 확인
- [x] 사용자에게 Vercel 계정·GitHub 저장소 연결 권한 확인 (외부 설정은 사용자 확인 후 진행)

## 구현 단계
- [x] 1. `package.json` `engines.node`를 `"24.x"`로 변경, `npm run build`·`npm test` 통과 확인 (작업 커밋에 포함)
- [x] 2. Vercel에서 GitHub 저장소 `notion-cms-project` Import (Framework: Next.js 자동 감지, 빌드 명령 기본값)
- [x] 3. Production 환경변수: `SESSION_SECRET`(`openssl rand -base64 32`, 32자 이상, `NEXT_PUBLIC_` 없이), `NEXT_PUBLIC_SITE_URL`(배포 주소, 첫 배포 후 확정 → 재배포)
- [x] 4. Settings → Deployment Protection이 Standard Protection(기본값)인지 확인, "All Deployments"·Password Protection은 켜지 않음. 공유 주소는 배포별 URL이 아닌 **Production 도메인**으로 정하고 `NEXT_PUBLIC_SITE_URL`에도 같은 값 사용
- [x] 4-1. 프로젝트 설정의 Node.js 버전이 `engines`(24.x)와 일치하는지 확인
- [x] 5. `main` 브랜치 → Production 자동 배포 확인, 빌드 로그에 경고·오류 없는지 확인
- [x] 6. 배포 성공 후 T088 스모크 실행

## 완료 기준
- [x] Vercel 빌드 성공, 배포 주소 `/` 응답 200
- [x] Vercel에 로그인하지 않은 브라우저(시크릿 창)에서 Production 도메인 접속 시 홈 표시 (공개 확인)
- [x] `engines.node` = `"24.x"`, 빌드 로그의 Node 버전 24.x
- [x] `SESSION_SECRET`이 Production에 설정되고 `NEXT_PUBLIC_` 변수에 비밀값 없음
- [x] T088 시나리오 1~7 통과

## 테스트 체크리스트
**Vitest** — 해당 없음 (배포 설정. `engines` 변경 후 `npm test` 전체 통과만 확인)

**Playwright MCP (T088)** — 전제: Vercel 배포 주소, 목업 데이터
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | Production 도메인 `/` (Vercel 미로그인 상태) | Vercel 로그인 화면 없이 홈 표시, 콘솔 오류 0건 |
| 2 | 미인증 `/dashboard/payments?status=approved` | `/login?next=%2Fdashboard%2Fpayments%3Fstatus%3Dapproved` |
| 3 | 데모 로그인 | 원래 URL 복귀, `session` 쿠키에 `Secure`·`HttpOnly` |
| 4 | `/dashboard/payments?overdue=true` | 연체 건 수가 같은 날 로컬(`npm run dev`) 결과와 일치 (UTC 실행에서도 KST 판정 동일) |
| 5 | 행 클릭 → 상세 | 증빙·마스킹 계좌·연체 배지 표시 |
| 6 | `/dashboard/payments/not-exist` | 상세 안 오류 안내, `/api/payments/not-exist` 404 |
| 7 | 375px·1280px | 레이아웃 깨짐 없음, 콘솔 오류·하이드레이션 경고 0건 |
- [x] KST 자정 전후(00:00~09:00 KST = UTC 전날) 시간대에 시나리오 4를 한 번 더 확인할 수 있으면 기록 — 2026-12-17 01:36 KST(UTC 12-16 16:36)에 확인, 예정일 2026-12-16 건이 연체로 판정됨(KST 기준 정상)

## 변경 요약

**바뀐 파일**
- `package.json`: `engines.node` `">=22"` → `"24.x"`
- `package-lock.json`: 루트 `engines` 동기화 (`@notionhq/client` 자체 `engines`는 패키지 값이라 유지)
- 커밋 `db53154` — 사용자 결정으로 첫 배포 전에 먼저 푸시 (푸시 규칙 1회 예외, 진행 메모 결정 사항)

**Vercel 설정 (사용자 진행, 캡처로 검토)**
- GitHub Import(Clone 흐름 아님) → Team Hermes-blue(Hobby), 프로젝트 `notion-cms-project`, Preset Next.js, Root `./`, 빌드 기본값
- Production 도메인: `https://notion-cms-project-xi.vercel.app`
- 환경변수: `SESSION_SECRET`(Secret, Production and Preview, 44자 base64), `NEXT_PUBLIC_SITE_URL`(Config, Production) → Redeploy `9esTgiAXa` (2026-12-17 01:45, 첫 배포 `5EzeCpSjz` 대체). 값은 `metadataBase`에만 쓰여 HTML·JS 번들에 드러나지 않으므로 대시보드의 Redeploy 표시와 Production 정적 페이지 캐시 갱신 시각(`age`)으로 확인. Node.js Version Override 경고 사라짐(프로젝트 설정 24.x 반영)
- Deployment Protection: Standard Protection, Node.js 24.x(`engines` 우선 적용 — "Node.js Version Override" 표시는 의도한 결과), Region `iad1`

**T088 스모크 결과 (Playwright MCP, 2026-12-17 01:35~01:40 KST)**
| # | 결과 |
|---|------|
| 1 | ✅ `/` 200, Vercel 로그인 없이 홈 표시, 콘솔 오류·경고 0건 |
| 2 | ✅ 미인증 `/dashboard/payments?status=approved` → 307 `/login?next=%2Fdashboard%2Fpayments%3Fstatus%3Dapproved` |
| 3 | ✅ 데모 로그인 후 원래 URL 복귀(승인 8건), `session` Secure·HttpOnly·Lax, `logged_in` Secure·httpOnly 아님 |
| 4 | ✅ `/api/payments?overdue=true` 배포 4건 = 로컬 4건(ID 동일). UTC 전날 구간에서 실행해 KST 판정 확인 |
| 5 | ✅ 행 클릭 → 상세, 연체 배지·마스킹 계좌·증빙 새 탭 링크 표시 |
| 6 | ✅ `/dashboard/payments/not-exist` 상세 안 "찾을 수 없음" 안내 + 목록 링크, API 404 (콘솔 404 1건은 이 요청의 예상 로그) |
| 7 | ✅ 375·1280px에서 `/`·`/dashboard`·목록·상세 가로 넘침 0, 콘솔 오류·하이드레이션 경고 0건 (좁은 화면 표는 컨테이너 안 가로 스크롤) |

**남은 이슈**
- Build Logs 경고 3건 확인 (2026-12-17, 모두 배포·런타임 영향 없음, 조치 안 함)
  1. `npm warn Unknown env config "cache-dir"` (Install·Build 단계 각 1회): Vercel 빌드 환경이 넣는 npm 설정이라 프로젝트에서 고칠 수 없음
  2. `npm warn deprecated eslint@9.39.5`: eslint 9가 maintenance로 내려감(latest 10.x). devDependency이고 `next build`는 lint를 돌리지 않음. 10 업그레이드는 eslint-config-next 하위 플러그인(react·jsx-a11y·import) 호환 확인이 필요해 별도 작업으로 미룸 (`npm audit fix --force` 금지 규칙 유지)
  3. `npm warn install-scripts ... unrs-resolver@1.12.2 (postinstall)`: npm 11 `allowScripts` 미승인 경고. eslint-config-next → eslint-import-resolver-typescript 경로의 개발 전용 패키지로, 플랫폼별 바이너리는 optional 의존성으로 설치되므로 빌드에 영향 없음. 승인(`npm install-scripts approve unrs-resolver`)은 필요해질 때 검토
- Vercel 썸네일의 한글 □ 표시: 썸네일 렌더러 폰트 문제로 앱 영향 없음 (진행 메모)

