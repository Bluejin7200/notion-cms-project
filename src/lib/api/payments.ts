import { keepPreviousData, queryOptions, type QueryClient } from "@tanstack/react-query"

import { apiFetch } from "@/lib/api/client"
import type { PaymentDetail, PaymentsResponse } from "@/lib/payments/types"
import type { PaymentsQuery } from "@/lib/validations/payments-query"

// 지급 요청 API 호출과 TanStack Query 설정 (클라이언트 공용)
// 모든 쿼리 키는 "payments" 접두 → 상태 변경·새로고침 시 한 번에 무효화

export const paymentsKeys = {
  all: ["payments"] as const,
  list: (query: PaymentsQuery) => ["payments", "list", query] as const,
  detail: (id: string) => ["payments", "detail", id] as const,
  summary: ["payments", "summary"] as const,
}

/**
 * 목록 조회 조건 → 쿼리스트링.
 * page·pageSize는 항상, q·status는 값이 있을 때, overdue는 true일 때만 싣는다
 * (API는 overdue에 "true"만 허용하므로 false를 보내면 400)
 */
export function toPaymentsSearchParams({ q, status, overdue, page, pageSize }: PaymentsQuery): string {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (q) params.set("q", q)
  if (status) params.set("status", status)
  if (overdue) params.set("overdue", "true")
  return params.toString()
}

export function fetchPayments(query: PaymentsQuery) {
  return apiFetch<PaymentsResponse>(`/api/payments?${toPaymentsSearchParams(query)}`)
}

export function paymentsQueryOptions(query: PaymentsQuery) {
  return queryOptions({
    queryKey: paymentsKeys.list(query),
    queryFn: () => fetchPayments(query),
    // 페이지 이동·조건 변경 중에는 이전 결과를 유지해 테이블 깜빡임 방지
    placeholderData: keepPreviousData,
  })
}

export function fetchPaymentDetail(id: string) {
  return apiFetch<PaymentDetail>(`/api/payments/${encodeURIComponent(id)}`)
}

export function paymentDetailQueryOptions(id: string) {
  return queryOptions({
    queryKey: paymentsKeys.detail(id),
    queryFn: () => fetchPaymentDetail(id),
    // 상세는 항상 최신 조회 (PRD 캐시·반영 정책). 앱 기본 staleTime 60초를 덮어써
    // 다시 열 때 캐시를 먼저 보여주고 곧바로 재조회 → 상태 변경 시 lastEditedTime 충돌 감소
    staleTime: 0,
  })
}

/**
 * 지급 요청 관련 쿼리(목록·상세·요약)를 모두 무효화해 다시 조회한다.
 * 서버 캐시 만료(POST /api/payments/refresh) 호출은 T054에서 추가
 */
export function refreshPayments(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: paymentsKeys.all })
}
