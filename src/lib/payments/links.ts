import type { PaymentStatus } from "@/lib/payments/types"

// 대시보드 카드 → 지급 요청 목록 링크 (공용 순수 모듈, F006·F007)
// 쿼리 키·값은 use-payments-params.ts(nuqs)와 같은 규칙:
// - status: 상태 코드 그대로 (parseAsStringLiteral(PAYMENT_STATUSES))
// - overdue·upcoming: 켜질 때만 "true" (parseAsBoolean 직렬화 값, 기본값 false는 URL에서 빠짐)
// - page: 넣지 않음 (기본 1)

export const PAYMENTS_LIST_PATH = "/dashboard/payments"

export type PaymentsLinkOptions = {
  status?: PaymentStatus
  overdue?: boolean
  /** 7일 내(임박)만 (F019 임박 미리보기 "전체 보기") */
  upcoming?: boolean
}

/**
 * 목록 조건 → 목록 페이지 주소.
 * 연체 카드는 상태 전체 + 연체만 (PRD "대시보드 카드 → 목록 조건")이므로 status 없이 `{ overdue: true }`로 부른다
 */
export function buildPaymentsHref({ status, overdue = false, upcoming = false }: PaymentsLinkOptions = {}): string {
  const params = new URLSearchParams()
  if (status) params.set("status", status)
  if (overdue) params.set("overdue", "true")
  if (upcoming) params.set("upcoming", "true")

  const query = params.toString()
  return query ? `${PAYMENTS_LIST_PATH}?${query}` : PAYMENTS_LIST_PATH
}

export type DashboardCardLinkKey = PaymentStatus | "overdue"

/** 대시보드 카드별 이동 주소 (이번 주·이번 달 금액 카드는 표시 전용이라 없음) */
// 키를 직접 나열해 상태가 추가되면 타입 오류로 알 수 있게 함 (Record 키 누락 검사)
export const DASHBOARD_CARD_LINKS: Readonly<Record<DashboardCardLinkKey, string>> = {
  requested: buildPaymentsHref({ status: "requested" }),
  approved: buildPaymentsHref({ status: "approved" }),
  paid: buildPaymentsHref({ status: "paid" }),
  rejected: buildPaymentsHref({ status: "rejected" }),
  overdue: buildPaymentsHref({ overdue: true }),
}
