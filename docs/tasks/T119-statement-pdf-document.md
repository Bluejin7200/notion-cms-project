# T119: 지급 내역서 PDF 문서 컴포넌트를 만들어 화면과 같은 항목을 A4 1쪽으로 렌더한다

> Phase 8 | 관련 기능: F015 | 선행 작업: T102, T110 | 크기: S | 상태: 완료

## 명세
- T102에서 검증한 글꼴 등록(`fonts.ts`)·렌더 방식(`render.tsx`)을 재사용해 `PaymentStatement` → PDF 버퍼.
- 내용: 상단 "지급 내역서" 제목, 건 제목, 2열 표(요청자·수령처·계좌·금액·분류·지급 예정일·지급일·상태), 하단 발급 일시·링크 만료일·"본 문서는 지급 요청·승인 트래커에서 자동 발급되었습니다." 안내. 공개 페이지(T117)와 같은 항목, 노출 금지 항목 동일.
- 문서 메타데이터: `title` = 파일명에서 확장자 뺀 값, `author`·`creator` = 서비스명. 메모 등 민감 필드는 메타데이터에도 넣지 않음.
- 긴 제목·수령처는 줄바꿈, 1쪽 넘침 방지(글자 크기 고정, 표 행 높이 자동).
- `null` 값은 `-`, 금액은 `formatCurrency` 재사용(서버에서 `Intl` 사용 가능).

## 관련 파일
- 생성: `src/lib/statements/pdf/statement-document.tsx` — `StatementDocument({ statement })` (`@react-pdf/renderer`의 `Document`·`Page`·`View`·`Text`·`StyleSheet`)
- 수정: `src/lib/statements/pdf/render.tsx` — `renderStatementPdf(statement: PaymentStatement): Promise<Buffer>` 추가 (`renderSamplePdf`는 T121에서 확인 라우트와 함께 삭제)
- 참고: `src/lib/statements/pdf/fonts.ts`(T102), `src/lib/statements/types.ts`(T110), `src/lib/format.ts`, `src/config/site.ts`(서비스명)

## 착수 전 확인
- [x] Context7: `@react-pdf/renderer`의 `Document` 메타데이터 props, `StyleSheet`에서 `fontFamily`·`fontWeight` 사용법, `wrap` 속성
- [x] T102 진행 메모의 하이픈·줄바꿈 결론 확인

## 구현 단계
- [x] 1. 문서 컴포넌트 작성 (스타일은 같은 파일 `StyleSheet.create`)
- [x] 2. `renderStatementPdf` 추가
- [x] 3. 샘플 `PaymentStatement`로 로컬 파일을 만들어(scratchpad) 사용자와 모양 확인

## 완료 기준
- [x] `renderStatementPdf(sampleStatement)` 버퍼가 `%PDF-`로 시작
- [x] 값이 모두 `null`·빈 문자열이거나 제목이 200자여도 오류 없이 1쪽
- [x] 사용자가 샘플 PDF에서 한글·금액 표기를 확인

## 테스트 체크리스트
**Vitest (T120)** — `npx vitest run src/lib/statements/pdf/render.test.ts`
- [x] 준비: `vi.mock("server-only", () => ({}))`
- [x] 정상: 버퍼 `%PDF-` 시작
- [x] 경계값(`it.each`): 모든 선택 값 null / 제목 200자 / 금액 0·999,999,999,999 / 계좌 `(가려짐)`
- [x] 서브셋 밖 문자: 제목에 한자(`支給`)·이모지 → 오류 없이 버퍼 생성
- [x] 메타데이터: PDF 원문 바이트에 메모용 테스트 문자열이 없음(입력 타입에 없음을 확인하는 회귀)

**Playwright MCP** — 다운로드 검증은 T123
- (UI 없음: 서버 렌더 함수)

## 변경 요약
- 생성 `src/lib/statements/pdf/statement-document.tsx`: `StatementDocument({ statement })`, `toStatementRows(statement)`(라벨·값 8행, null·빈 값 `-`), `toPdfTitle(fileName)`. A4 `Page wrap={false}`(1쪽 고정), 상단 "지급 내역서"·건 제목, 2열 표(요청자·수령처·계좌·금액(굵게)·분류·지급 예정일·지급일·상태), 하단 발급 일시·링크 만료일·자동 발급 안내. 메타데이터 `title`=파일명 확장자 제외, `author`·`creator`·`producer`=서비스명, `language="ko"`
- 수정 `src/lib/statements/pdf/render.tsx`: `renderStatementPdf(statement)` 추가 (`renderSamplePdf`는 T121에서 삭제)
- 착수 전 확인: Context7 대신 설치된 `@react-pdf/renderer` 4.9.2 타입 정의(`index.d.ts`)로 `DocumentProps`(title·author·creator·producer·language)와 `wrap` 확인. T102 결론(한글 글자 단위 분할, 하이픈 없음) 그대로 재사용
- 발견·수정: 페이지 `lineHeight: 1.6`을 물려받은 22pt 제목이 아래 줄과 겹침 → 큰 글자에 `lineHeight`를 따로 지정
- 테스트(T120): `render.test.ts` 27개(기존 8 + 신규 19) — 행 변환, `toPdfTitle`, `%PDF-`·1쪽(`/Type /Pages … /Count 1`), 경계값 7종(빈 값·200자 제목·긴 수령처·금액 0·999,999,999,999·`(가려짐)`·한자·이모지), 타입 밖 민감 필드 미포함, 메타데이터 값(간접 객체·PDF 문자열 이스케이프를 풀어 제목·작성자 비교). 전체 852개 통과, lint·tsc 통과
- 샘플(scratchpad `statement-sample.pdf` 13KB, `statement-edge.pdf` 16KB): 웜 렌더 약 6ms, 한글·₩ 금액·날짜·긴 제목/수령처 줄바꿈(하이픈 없음)·빈 값 `-` 모두 1쪽. 사용자가 미리보기로 샘플 확인 완료(2026-12-20)
- 남은 이슈: 서브셋 밖 문자(한자·이모지)는 오류 없이 생성되지만 글리프가 없어 빈칸으로 보인다(샘플 데이터에는 없음)
