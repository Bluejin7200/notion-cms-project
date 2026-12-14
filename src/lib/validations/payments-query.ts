import { z } from "zod"

import { PAYMENT_STATUSES, PAYMENTS_PAGE_SIZE } from "@/lib/payments/types"

// 지급 요청 목록 조회 조건 (URL 쿼리스트링 → 값 변환 포함, 서버·클라이언트 공용)

/** 검색어 최대 길이 */
export const PAYMENTS_QUERY_MAX_LENGTH = 100

export const paymentsQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(PAYMENTS_QUERY_MAX_LENGTH, `검색어는 ${PAYMENTS_QUERY_MAX_LENGTH}자 이하여야 합니다.`)
    .default(""),
  // "unknown"은 필터 대상이 아님
  status: z.enum(PAYMENT_STATUSES, { error: "올바르지 않은 지급 요청 상태입니다." }).optional(),
  // "true"만 허용하고 없으면 false. z.stringbool은 "yes"·"1" 등도 받아들여 쓰지 않음
  overdue: z
    .literal("true", { error: "연체만 조건은 true만 허용합니다." })
    .optional()
    .transform((value) => value === "true"),
  page: z.coerce
    .number({ error: "페이지는 숫자여야 합니다." })
    .int("페이지는 정수여야 합니다.")
    .min(1, "페이지는 1 이상이어야 합니다.")
    .default(1),
  pageSize: z.coerce
    .number({ error: "페이지 크기는 숫자여야 합니다." })
    .int("페이지 크기는 정수여야 합니다.")
    .min(1, "페이지 크기는 1 이상이어야 합니다.")
    .max(50, "페이지 크기는 50 이하여야 합니다.")
    .default(PAYMENTS_PAGE_SIZE),
})

export type PaymentsQueryInput = z.input<typeof paymentsQuerySchema>

export type PaymentsQuery = z.output<typeof paymentsQuerySchema>
