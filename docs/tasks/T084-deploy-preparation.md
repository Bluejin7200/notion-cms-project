# T084: 최종 배포 전 토큰 없는 빌드·의존성·환경변수를 점검하고 MVP 버전을 Production에 배포

> Phase 6 | 관련 기능: F009 | 선행 작업: T083, T092 | 크기: S | 상태: 대기

## 명세
- PRD 기술 스택: 배포 Vercel, 서버 전용 `NOTION_TOKEN`·`NOTION_DATA_SOURCE_ID`, 운영 모드 `SESSION_SECRET` 필수 (CLAUDE.md).
- 공개 저장소이므로 `.env.local` 미커밋을 재확인하고, 토큰 없는 환경에서도 빌드가 통과해야 한다 (T004 지연 평가).
- PRD 가정: 배포 주소를 아는 누구나 상태를 바꿀 수 있음 → 배포 Notion DB에도 샘플 데이터만.
- Vercel 프로젝트 연결·`SESSION_SECRET`·Node 버전은 T087, Notion 변수·캐시 확인은 T089에서 이미 끝남 → 이 작업은 **최종 점검과 MVP 배포**만 담당 (2026-12-16 일정 변경).

## 관련 파일
- 수정: 없음 (Vercel 설정은 T087·T089에서 완료, 여기서는 재확인만)
- 참고: `.env.example`, `.gitignore`

## 착수 전 확인
- [ ] T087·T089 "변경 요약"의 남은 이슈 확인 (캐시 동작 차이는 T089에서 확인 완료 예정)

## 구현 단계
- [ ] 1. `NOTION_TOKEN= NOTION_DATA_SOURCE_ID= npm run build` (빈 값) 통과 확인
- [ ] 2. `npm audit --omit=dev` 0건 확인 (`npm audit fix --force` 금지)
- [ ] 3. `git ls-files | grep .env` 결과가 `.env.example`만인지 확인
- [ ] 4. Vercel 환경변수 재확인: `NOTION_TOKEN`, `NOTION_DATA_SOURCE_ID`, `SESSION_SECRET`, `NEXT_PUBLIC_SITE_URL` 4개 존재, 앞 3개는 `NEXT_PUBLIC_` 없음, 목업 제거(T076) 후 불필요해진 변수 없음 (설정은 T087·T089)
- [ ] 5. Node 버전이 `engines`(24.x)와 일치하는지 빌드 로그로 재확인 (설정은 T087)
- [ ] 6. Deployment Protection이 Standard Protection 그대로인지(Production 공개) 재확인, 코치 공유용 Production 도메인과 데모 로그인 안내 문구를 README에 반영(T083 결과와 대조)
- [ ] 7. `phase-6` 마무리 푸시 후 Production 배포 성공, Vercel 함수 로그에 토큰·계좌 원문이 없는지 확인
- [ ] 8. **과제 제출 직전 샘플 날짜 맞추기 (2026-12-17 추가)**: 오늘 기준으로 지급 예정일을 다시 배치해 이번 주·이번 달 금액, 연체, 상태별 건수가 모두 0이 아니게 함 (Notion API 스크립트, 바꾸기 전 값 저장). 담당자 확인 기간이 끝나면 상태·처리일·반려 사유를 원래대로 되돌리는 방법을 진행 메모에 기록

## 완료 기준
- [ ] 토큰 없는 `npm run build` 통과
- [ ] `npm audit --omit=dev` 0건
- [ ] Vercel 배포 성공, 배포 주소 응답 200
- [ ] `.env.local`이 git 추적 대상 아님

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
- [ ] 콘솔 오류 0건, 375px·1280px 확인

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
