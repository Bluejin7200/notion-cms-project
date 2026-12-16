# T049: 목록·집계가 공유하는 60초 태그 캐시와 즉시 만료 함수를 작성

> Phase 3 | 관련 기능: F009 | 선행 작업: T002, T047 | 크기: S | 상태: 완료

## 명세
- PRD "캐시·반영 정책": 목록·집계는 태그 캐시 60초, 상태 변경 성공 시 해당 태그 즉시 만료, 상세는 캐시하지 않음.
- 목록과 집계가 **같은 캐시 항목**을 공유해 Notion 전체 조회가 60초에 최대 1회가 되게 한다 (속도 제한 대응).
- 구체 API는 **T002 결론으로 확정**: `unstable_cache(fn, ["payments-records"], { tags: ["payments"], revalidate: 60 })`, 만료는 `revalidateTag("payments", { expire: 0 })`. `cacheComponents`는 켜지 않음(→ `next.config.ts` 수정 없음).
- 캐시 항목은 **2MB(글자 수) 상한** → 목록·집계용 필드만 담은 레코드를 캐시하고, 초과 시 캐시 없이 동작하게 처리 (T047 상한 정책과 함께 사용자 확정).

## 관련 파일
- 생성: `src/lib/payments/cache.ts`
- 수정: (T002 결론에 따라) `next.config.ts`
- 참고: `src/lib/notion/payments-repository.ts`(T047)

## 착수 전 확인
- [x] T002 결론(ROADMAP 진행 메모): `unstable_cache` + `revalidateTag(tag, { expire: 0 })`, `cacheComponents` 미사용, 2MB 상한 — 착수 시 로컬 문서(`unstable_cache.md`·`revalidateTag.md`) 재확인
- [x] `next.config.ts` 설정 변경 시 기존 정적 마케팅 페이지·`/examples` 빌드 영향 확인

## 구현 단계
- [x] 1. `import "server-only"`, `PAYMENTS_CACHE_TAG = "payments"`, `PAYMENTS_CACHE_SECONDS = 60`
- [x] 2. `getCachedPaymentRecords(): Promise<PaymentRecord[]>` — `queryAllPaymentRecords()`를 태그·60초 캐시로 감쌈
- [x] 3. `expirePaymentsCache(): void` — T002에서 확인한 Route Handler용 즉시 만료 API 호출
- [x] 4. 캐시 값은 직렬화 가능한 `PaymentRecord[]`만 (Date 객체·함수 금지)
- [x] 5. 필요 시 `next.config.ts` 설정 추가, `npm run build` 출력에서 기존 정적 페이지 표시(○) 유지 확인
- [x] 6. 개발 서버에서 60초 안 두 번째 요청이 Notion을 호출하지 않는지 서버 로그로 확인 (임시 로그, 커밋하지 않음)

## 완료 기준
- [x] 60초 안 연속 두 번 `getCachedPaymentRecords()` → `queryAllPaymentRecords` 1회 (개발 서버 로그 또는 테스트)
- [x] `expirePaymentsCache()` 후 다음 호출이 Notion을 다시 조회
- [x] `npm run build` 통과, `/`·`/examples`가 여전히 정적 생성

## 테스트 체크리스트
**Vitest (T050)** — `npx vitest run src/lib/payments/cache.test.ts`
- [x] 준비: `vi.mock("next/cache")`(사용하는 API 모킹), `vi.mock("@/lib/notion/payments-repository")`, `server-only` 모킹
- [x] 태그·수명: 캐시 API가 태그 `"payments"`, 60초로 호출됨
- [x] 결과 전달: 저장소 결과를 그대로 반환
- [x] 만료: `expirePaymentsCache()`가 만료 API를 `"payments"`로 호출 (필요 시 프로필 인수 포함)
- [x] 오류 전파: 저장소 오류가 그대로 throw (실패 결과를 캐시하지 않는지는 T002 결론에 따라 확인) `[확인 필요]`
- (`"use cache"` 지시어 방식이면 Vitest에서 캐시 동작 자체는 검증 불가 → 태그·만료 호출만 검증하고 실제 동작은 T056에서 확인)

**Playwright MCP** — 캐시 반영은 T056에서 확인
- (UI 없음: 캐시 계층)

## 변경 요약
- 생성: `src/lib/payments/cache.ts`(server-only), `src/lib/payments/cache.test.ts`(T050, 6개)
- 수정: `types.ts`(`PaymentListRecord` 추가, `PaymentListItem`은 이를 기반으로), `views.ts`(`toListRecord` 추가, `toListItem` 입력 확장), `query.ts`·`summary.ts`(입력을 `PaymentListRecord`로 확장), `views.test.ts`(`toListRecord` 3개). 전체 555개 통과, lint·tsc·build 통과
- `getCachedPaymentRecords()`: `unstable_cache(fn, ["payments-records"], { tags: ["payments"], revalidate: 60 })`. 캐시에는 목록·집계용 필드만 저장(2MB 상한 대응 + 민감 필드 미캐시, 사용자 확정)
- `expirePaymentsCache()`: `revalidateTag("payments", { expire: 0 })` (로컬 문서 `revalidateTag.md` 재확인)
- `next.config.ts` 변경 없음. `npm run build`에서 `/`·`/examples` 정적(○) 유지
- 개발 서버 확인(임시 라우트·로그, 커밋 안 함): 연속 3회 요청 → Notion 조회 1회(이후 3ms), 만료 후 첫 요청만 재조회, 그다음은 다시 캐시
- 오류: 저장소 오류는 그대로 전파되고 throw한 결과는 저장되지 않음(설치 소스 확인)
- 남은 이슈: 60초 경과 후 첫 요청은 이전 값을 받는 stale-while-revalidate 동작 → ROADMAP 결정 사항에 기록, 실제 반영 시점은 T056에서 확인. 2MB 초과 동작은 설치 소스 기준이며 실측하지 않음
- Vitest 설정이 테스트마다 모킹 호출 기록을 지우므로, 모듈 로드 때 만들어지는 캐시 함수 호출은 import 직후 저장해 검증
