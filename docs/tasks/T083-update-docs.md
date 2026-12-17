# T083: README와 CLAUDE.md를 지급 요청 구현 기준으로 갱신

> Phase 6 | 관련 기능: F009 | 선행 작업: T076 | 크기: S | 상태: 대기

## 명세
- 주문 예제 제거(T076) 후 README의 라우트 표·폴더 구조·"실제 백엔드로 교체하기" 표·테스트 설명과 CLAUDE.md의 예시 파일 참조가 실제와 어긋난다 (PRD↔코드 불일치, 진행 메모).
- Notion 연동 환경변수 표를 확정하고, `last_edited_time` 정밀도에 따른 남은 경합 위험(T003 결론)과 데모 로그인 보안 위험(PRD 가정)을 명시한다.

## 관련 파일
- 수정: `README.md`, `CLAUDE.md`
- 참고: `docs/PRD.md`, `docs/ROADMAP.md` 진행 메모

## 착수 전 확인
- [ ] T006 실측 결과 **분 단위로 확정**(2026-12-13) → README에 "같은 분 안의 동시 수정은 감지하지 못할 수 있음" 명시 (T003 미확인 항목)
- [ ] T002·T003 진행 메모 결론 확인 (캐시 방식·정밀도 문구에 반영)

## 구현 단계
- [ ] 1. README "프로젝트 소개 > 진행 상황"·"주요 기능 (계획)" → 구현 완료 기준 문구
- [ ] 2. 라우트 표: `/dashboard/orders`·`/api/orders` 삭제, `/dashboard/payments`·`/dashboard/payments/[id]`, API 5종(`GET /api/payments`, `GET /api/payments/[id]`, `POST /api/payments/[id]/status`, `GET /api/payments/summary`, `POST /api/payments/refresh`) 추가
- [ ] 3. 폴더 구조: `lib/notion/`, `lib/payments/`, `components/payments/`, `lib/env.server.ts`, `lib/mock/` 삭제 반영
- [ ] 4. "실제 백엔드로 교체하기" 표: 주문 목업 행 삭제, 대시보드 행을 "Notion 집계"로, Notion 저장소 행 추가
- [ ] 5. 환경변수 표: "구현 예정" 제거, 서버 전용 표시, data source ID 확인 방법
- [ ] 6. 테스트 설명: 상태 전이·KST 날짜·마스킹·검색 정규화·Notion 변환·Route Handler 테스트
- [ ] 7. 캐시 정책·남은 경합 위험·보안 비범위 문구
- [ ] 8. CLAUDE.md: "데이터 흐름"의 `src/lib/api/orders.ts`·`use-orders-params.ts` 예시 → `src/lib/api/payments.ts`·`use-payments-params.ts`, "라우트 그룹"의 `orders` Route Handler → `payments`, 목업 설명 갱신
- [ ] 9. **과제 확인용 안내 (2026-12-17 추가)**: README 맨 위에 담당자가 먼저 볼 블록
  - 배포 주소 `https://notion-cms-project-xi.vercel.app`와 "데모 로그인: 형식만 맞으면 아무 이메일·비밀번호로 로그인, 회원가입하면 바로 대시보드로 이동"
  - 확인 시나리오 3~4줄: 대시보드 카드 → 목록(검색·필터·연체만) → 상세에서 승인/반려 → 대시보드 건수 변화
  - Notion DB 읽기 전용 공개 링크(사용자가 Notion에서 "웹에 게시" 후 링크 전달) — 웹앱 처리 결과가 Notion에 반영되는 것을 확인. 링크를 받지 못하면 이 줄은 빼고 진행 메모에 기록
  - 샘플 데이터만 사용·누구나 상태를 바꿀 수 있다는 안내 (PRD 보안 비범위)

## 완료 기준
- [ ] `Grep "orders|주문" README.md CLAUDE.md` 0건 (스타터킷 역사 설명 등 의도적 예외는 진행 메모에 기록)
- [ ] README 라우트 표에 지급 요청 페이지 2개·API 5종
- [ ] README 첫 화면(목차 전)에 배포 주소·데모 로그인 안내·확인 시나리오
- [ ] 문서에 나온 파일 경로가 모두 실제 존재 (Glob으로 확인)

## 테스트 체크리스트
**Vitest** — 해당 없음
- (테스트 대상 아님: 문서 변경)

**Playwright MCP** — 해당 없음
- (UI 없음: 문서 변경)

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
