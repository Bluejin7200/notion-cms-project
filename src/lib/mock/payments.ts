// 개발용 목업 — T051에서 Notion으로 교체, T076에서 삭제
// Notion 준비 전에 목록·상세 화면을 만들기 위한 지급 요청 30건.
// 난수 없이 고정 배열로 정의하고 날짜만 실행일(KST 오늘) 기준 상대값으로 만들어
// 언제 실행해도 연체·이번 주·이번 달·다음 달 건이 항상 존재하게 한다.
//
// 분포 (T006 Notion 샘플과 맞춤, 알 수 없음 1건을 넣으려고 지급완료를 7 → 6으로 조정)
// - 상태: 요청 10 / 승인 8 / 지급완료 6 / 반려 5 / 알 수 없음 1
// - 연체: 요청 2·승인 2, 연체 날짜인 반려 1(연체 아님), 예정일 빈 건 2(요청 1·승인 1)
// - 계좌: 비마스킹 1건 / 증빙: https 다수·http 3·javascript: 1·빈 값 5
// - 검색 확인용: 영문 대소문자 섞인 수령처(Acme Studio·ACME Partners·acme cloud)

import { addDays, getKstMonthRange, getKstWeekRange, type KstDate } from "@/lib/date-kst"
import type { PaymentRecord, PaymentStatusOrUnknown } from "@/lib/payments/types"

type MockInput = {
  title: string
  requester: string
  payee: string
  account: string
  amount: number | null
  dueDate: KstDate | null
  status: PaymentStatusOrUnknown
  category: string | null
  evidenceUrl: string | null
  rejectReason?: string
  processedDate?: KstDate | null
  memo?: string
}

/** n번째 목업 건의 Notion 페이지 ID 형태(UUID) 고정값 */
function mockId(index: number) {
  return `2f6a1c3e-8b4d-4e2a-9c1f-${String(index).padStart(12, "0")}`
}

/** 고정 last_edited_time (Notion은 분 단위로 기록, 실측 T006) */
function mockEditedTime(index: number) {
  return `2026-12-01T00:${String(index).padStart(2, "0")}:00.000Z`
}

function evidence(index: number) {
  return `https://drive.example.com/evidence/${String(index).padStart(3, "0")}`
}

/**
 * 오늘(KST) 기준 목업 지급 요청 30건.
 * 같은 today면 항상 같은 결과를 반환한다.
 */
export function createMockPaymentRecords(today: KstDate): PaymentRecord[] {
  const week = getKstWeekRange(today)
  const month = getKstMonthRange(today)

  // 날짜 기준점: 이번 주·이번 달 건은 오늘/주말/월말에 고정해 요일·날짜와 무관하게 범위 안에 둔다
  const past = (days: number) => addDays(today, -days)
  const future = (days: number) => addDays(today, days)
  const weekEnd = week.end
  const monthEnd = month.end
  const nextMonth = (day: number) => addDays(month.end, day)

  const inputs: MockInput[] = [
    // ── 요청 10건 ──
    { title: "디자인 시안 용역비", requester: "김민준", payee: "Acme Studio", account: "국민 ***-1234", amount: 3_300_000, dueDate: past(5), status: "requested", category: "용역비", evidenceUrl: evidence(1) },
    { title: "11월 콘텐츠 정산금", requester: "이서연", payee: "한빛출판", account: "신한 ***-5678", amount: 1_250_000, dueDate: past(2), status: "requested", category: "정산금", evidenceUrl: evidence(2) },
    { title: "사무용품 구매", requester: "박지호", payee: "오피스디포", account: "우리 ***-2468", amount: 184_000, dueDate: today, status: "requested", category: "경비", evidenceUrl: "http://receipts.example.com/office-supplies" },
    { title: "외부 강연료", requester: "최수아", payee: "ACME Partners", account: "하나 ***-1357", amount: 500_000, dueDate: weekEnd, status: "requested", category: "용역비", evidenceUrl: evidence(4) },
    { title: "번역 용역비", requester: "정도윤", payee: "글로벌번역", account: "농협 ***-9753", amount: 880_000, dueDate: monthEnd, status: "requested", category: "용역비", evidenceUrl: null },
    { title: "홍보 영상 편집", requester: "강하은", payee: "모션랩", account: "국민 123456789012", amount: 1_600_000, dueDate: nextMonth(5), status: "requested", category: "용역비", evidenceUrl: evidence(6), memo: "계좌가 마스킹되지 않은 채 입력됨 (가짜 번호)" },
    { title: "전자책 판매 정산금", requester: "조예준", payee: "북스토리", account: "카카오 ***-4321", amount: 2_100_000, dueDate: nextMonth(12), status: "requested", category: "정산금", evidenceUrl: evidence(7) },
    { title: "출장 교통비", requester: "윤지우", payee: "코레일", account: "기업 ***-8642", amount: 96_800, dueDate: null, status: "requested", category: "경비", evidenceUrl: null, memo: "출장 일정 확정 후 예정일 입력" },
    { title: "클라우드 서버 비용", requester: "장시우", payee: "acme cloud", account: "신한 ***-7777", amount: 420_000, dueDate: future(10), status: "requested", category: "기타", evidenceUrl: evidence(9) },
    { title: "인터뷰 사례비", requester: "임서윤", payee: "이지은", account: "토스 ***-1111", amount: 150_000, dueDate: weekEnd, status: "requested", category: "기타", evidenceUrl: evidence(10) },

    // ── 승인 8건 ──
    { title: "10월 저작권 정산금", requester: "김민준", payee: "한빛출판", account: "신한 ***-5678", amount: 2_750_000, dueDate: past(10), status: "approved", category: "정산금", evidenceUrl: evidence(11), processedDate: past(14) },
    { title: "웹사이트 유지보수", requester: "이서연", payee: "Acme Studio", account: "국민 ***-1234", amount: 990_000, dueDate: past(1), status: "approved", category: "용역비", evidenceUrl: evidence(12), processedDate: past(3), memo: "월 정기 유지보수" },
    { title: "행사 대관료", requester: "박지호", payee: "서울컨벤션", account: "우리 ***-3690", amount: 3_000_000, dueDate: today, status: "approved", category: "경비", evidenceUrl: evidence(13), processedDate: past(1) },
    { title: "제품 사진 촬영", requester: "최수아", payee: "스튜디오 온", account: "하나 ***-2580", amount: 720_000, dueDate: weekEnd, status: "approved", category: "용역비", evidenceUrl: "http://studio-on.example.com/quote", processedDate: past(2) },
    { title: "12월 콘텐츠 정산금", requester: "정도윤", payee: "북스토리", account: "카카오 ***-4321", amount: 1_840_000, dueDate: monthEnd, status: "approved", category: "정산금", evidenceUrl: evidence(15), processedDate: past(1) },
    { title: "직무 교육비 지원", requester: "강하은", payee: "패스트캠퍼스", account: "국민 ***-0001", amount: 450_000, dueDate: nextMonth(3), status: "approved", category: "기타", evidenceUrl: evidence(16), processedDate: past(4) },
    { title: "일러스트 외주", requester: "조예준", payee: "ACME Partners", account: "하나 ***-1357", amount: 1_100_000, dueDate: nextMonth(20), status: "approved", category: "용역비", evidenceUrl: null, processedDate: past(2) },
    { title: "협업 도구 구독료", requester: "윤지우", payee: "노션랩스", account: "기업 ***-8642", amount: 264_000, dueDate: null, status: "approved", category: "경비", evidenceUrl: evidence(18), processedDate: past(6) },

    // ── 지급완료 6건 ──
    { title: "9월 저작권 정산금", requester: "장시우", payee: "한빛출판", account: "신한 ***-5678", amount: 2_300_000, dueDate: past(40), status: "paid", category: "정산금", evidenceUrl: evidence(19), processedDate: past(38) },
    { title: "로고 디자인", requester: "임서윤", payee: "Acme Studio", account: "국민 ***-1234", amount: 1_500_000, dueDate: past(20), status: "paid", category: "용역비", evidenceUrl: evidence(20), processedDate: past(20) },
    { title: "팀 회식비", requester: "김민준", payee: "맛있는식당", account: "우리 ***-1212", amount: 320_000, dueDate: past(7), status: "paid", category: "경비", evidenceUrl: null, processedDate: past(7), memo: "영수증 원본은 경영지원팀 보관" },
    { title: "칼럼 원고료", requester: "이서연", payee: "이지은", account: "토스 ***-1111", amount: 600_000, dueDate: past(3), status: "paid", category: "정산금", evidenceUrl: evidence(22), processedDate: past(3) },
    { title: "촬영 장비 대여", requester: "박지호", payee: "렌탈플러스", account: "농협 ***-9753", amount: 380_000, dueDate: today, status: "paid", category: "경비", evidenceUrl: "http://rentalplus.example.com/invoice", processedDate: today },
    { title: "브랜드 컨설팅", requester: "최수아", payee: "ACME Partners", account: "하나 ***-1357", amount: 2_000_000, dueDate: past(15), status: "paid", category: "용역비", evidenceUrl: evidence(24), processedDate: past(14) },

    // ── 반려 5건 (모두 사유·처리일 있음) ──
    { title: "디자인 시안 용역비 (중복)", requester: "정도윤", payee: "Acme Studio", account: "국민 ***-1234", amount: 3_300_000, dueDate: past(4), status: "rejected", category: "용역비", evidenceUrl: evidence(25), rejectReason: "같은 건이 이미 요청되어 있어 중복 청구로 반려", processedDate: past(2) },
    { title: "개인 물품 구매", requester: "강하은", payee: "편의점", account: "카카오 ***-0909", amount: 25_000, dueDate: weekEnd, status: "rejected", category: "경비", evidenceUrl: "javascript:alert(1)", rejectReason: "업무와 무관한 경비", processedDate: past(1) },
    { title: "모션 그래픽 제작", requester: "조예준", payee: "모션랩", account: "국민 ***-5555", amount: 4_500_000, dueDate: monthEnd, status: "rejected", category: "용역비", evidenceUrl: evidence(27), rejectReason: "견적 대비 금액 초과, 재견적 후 새로 요청할 것", processedDate: past(3) },
    { title: "사무실 비품 교체", requester: "윤지우", payee: "오피스디포", account: "우리 ***-2468", amount: 210_000, dueDate: nextMonth(7), status: "rejected", category: "경비", evidenceUrl: null, rejectReason: "증빙 누락", processedDate: past(5) },
    { title: "계약 해지분 정산금", requester: "장시우", payee: "북스토리", account: "카카오 ***-4321", amount: 900_000, dueDate: nextMonth(15), status: "rejected", category: "정산금", evidenceUrl: evidence(29), rejectReason: "계약 해지로 지급 대상 아님", processedDate: past(6), memo: "계약서 사본은 법무팀 확인 완료" },

    // ── 알 수 없음 1건 (Notion 상태 옵션 이름이 4개와 다른 경우) ──
    { title: "보류된 번역 검수비", requester: "임서윤", payee: "글로벌번역", account: "농협 ***-9753", amount: 700_000, dueDate: future(5), status: "unknown", category: "기타", evidenceUrl: evidence(30), memo: "Notion에서 상태 옵션을 '보류'로 바꾼 상황을 흉내냄" },
  ]

  return inputs.map((input, index) => ({
    id: mockId(index + 1),
    title: input.title,
    requester: input.requester,
    payee: input.payee,
    account: input.account,
    amount: input.amount,
    dueDate: input.dueDate,
    status: input.status,
    category: input.category,
    evidenceUrl: input.evidenceUrl,
    rejectReason: input.rejectReason ?? "",
    processedDate: input.processedDate ?? null,
    memo: input.memo ?? "",
    lastEditedTime: mockEditedTime(index + 1),
  }))
}
