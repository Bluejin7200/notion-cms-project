# T089: 배포 환경에 Notion 변수를 추가하고 60초 태그 캐시·즉시 만료 동작을 확인

> Phase 4 (첫 작업) | 관련 기능: F009 | 선행 작업: T057 (`phase-3-done` 푸시), T087 | 크기: S | 상태: 대기

## 명세
- PRD 캐시·반영 정책(F009): 목록·집계 태그 캐시 60초, 새로고침·상태 변경 시 즉시 만료, 상세는 캐시 없음.
- 리스크 "즉시 만료 후 다른 인스턴스 캐시 반영 지연 `[확인 필요]`"를 **상태 변경(Phase 4, T062 무효화 설계) 전에** 실제 배포 환경에서 확인한다.
- 배포 Notion DB에도 **샘플 데이터만** 사용 (PRD 가정).

## 확인된 Vercel 사실 (Context7 `/websites/vercel` Data Cache, 2026-12-16)
- Data Cache는 **리전별** 저장소이고, 태그 만료(`revalidateTag`)는 모든 리전에 **300ms 안에** 전파된다 → 같은 리전 인스턴스끼리는 캐시를 공유한다.
- **Production·Preview 환경은 캐시를 공유하지 않는다.**
- 캐시는 **배포를 넘어 유지**된다 (명시적 만료 전까지) → `PaymentRecord` 형태를 바꾼 배포 직후 최대 60초간 이전 형태의 캐시가 나올 수 있다.
- Hobby·Pro 플랜은 팀의 모든 프로젝트가 하나의 캐시를 공유한다 → 캐시 키·태그가 다른 프로젝트와 겹치지 않는지 확인.

## 관련 파일
- 수정: Vercel 프로젝트 설정 (저장소 파일 변경 없음)
- 참고: `src/lib/payments/cache.ts`(T049), `src/app/api/payments/refresh/route.ts`(T054), `src/lib/env.server.ts`(T004)

## 착수 전 확인
- [ ] `next16-docs`로 `unstable_cache`·`revalidateTag(tag, { expire: 0 })`가 Vercel Data Cache와 연결되는 방식(자체 호스팅과 차이) 확인
- [ ] `/notion:setup`으로 배포에 쓸 통합 토큰·data source가 샘플 DB인지 확인 (토큰 값은 출력하지 않음)

## 구현 단계
- [ ] 1. Vercel Production 환경변수에 `NOTION_TOKEN`, `NOTION_DATA_SOURCE_ID` 추가 (`NEXT_PUBLIC_` 없이, Sensitive 옵션 사용)
- [ ] 2. 재배포 후 빌드 성공 확인
- [ ] 3. 캐시 태그(`payments`)가 프로젝트 고유한지 확인, 필요하면 접두사 추가를 T049 후속으로 진행 메모에 기록
- [ ] 4. T090 스모크 실행, 다중 인스턴스 지연 관찰 결과를 ROADMAP 리스크 표·진행 메모에 기록
- [ ] 5. Vercel 함수 로그에 토큰·계좌 원문이 없는지 확인

## 완료 기준
- [ ] 배포 주소 `/api/payments` 200, `total`이 Notion 샘플 건수와 일치
- [ ] 새로고침 버튼 후 Notion 직접 수정 값이 즉시 반영
- [ ] 리스크 "다른 인스턴스 캐시 반영 지연"의 `[확인 필요]` 해소 (결과 기록)

## 테스트 체크리스트
**Vitest** — 해당 없음 (배포 설정)

**Playwright MCP (T090)** — 전제: Vercel 배포 주소, Notion **샘플 데이터만**
| # | 단계 | 기대 결과 |
|---|------|----------|
| 1 | 데모 로그인 → `/dashboard/payments` | Notion 샘플 건수와 `total` 일치 |
| 2 | 같은 목록을 60초 안에 여러 번 새로고침(F5) | 응답 시간이 첫 요청보다 짧음 (캐시 적중) |
| 3 | Notion에서 샘플 1건 제목 수정 → F5 | 60초 안에는 이전 값일 수 있음 |
| 4 | 새로고침 버튼 | `POST /api/payments/refresh` 200, 새 제목 표시 |
| 5 | 다른 브라우저 탭(새 세션)에서 목록 | 새 제목 표시 (다른 인스턴스에도 만료 전파) |
| 6 | 상세 페이지 F5 | 항상 최신 값 |
| 7 | 응답 헤더·본문 | 토큰·원문 계좌 없음 |
- [ ] 콘솔 오류 0건

## 변경 요약
<!-- 완료 후 작성: 바뀐 파일, 결정 사항, 남은 이슈 -->
