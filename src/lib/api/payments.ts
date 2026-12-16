import { keepPreviousData, queryOptions, type QueryClient } from "@tanstack/react-query"

import { apiFetch, apiPost } from "@/lib/api/client"
import type { PaymentDetail, PaymentsResponse } from "@/lib/payments/types"
import { PAYMENTS_QUERY_MAX_LENGTH, type PaymentsQuery } from "@/lib/validations/payments-query"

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

/**
 * URL에서 읽은 검색어·페이지를 API 검증 범위로 보정한다.
 * 손으로 고친 주소(`?page=0`, 너무 긴 `q`)가 400 오류 화면에 갇히지 않게 하기 위함
 * - page: 1 미만·정수 아님 → 1 (마지막 페이지 초과는 응답 건수를 알아야 해서 테이블에서 보정)
 * - q: 최대 길이까지 자름 (서버는 trim 후 길이를 검사하므로 자른 값은 항상 통과)
 */
export function normalizePaymentsParams({ q, page }: { q: string; page: number }) {
  return {
    q: q.slice(0, PAYMENTS_QUERY_MAX_LENGTH),
    page: Number.isSafeInteger(page) && page >= 1 ? page : 1,
  }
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
 * 새로고침: 서버 캐시(목록·집계 60초)를 먼저 비운 뒤 지급 요청 쿼리(목록·상세·요약)를 모두 무효화해 다시 조회한다.
 * 서버 만료가 실패하면 무효화하지 않고 오류를 그대로 던진다 (오래된 캐시를 다시 받아 "갱신됨"으로 보이지 않게)
 * 화면에 떠 있는 쿼리의 재조회가 실패해도 오류를 던진다 (목록은 오류인데 성공 토스트가 뜨지 않게)
 */
export async function refreshPayments(queryClient: QueryClient) {
  await apiPost<{ ok: true }>("/api/payments/refresh")
  await queryClient.invalidateQueries({ queryKey: paymentsKeys.all }, { throwOnError: true })
}
