import { z } from "zod"

import { PAYMENT_CATEGORIES, PAYMENT_STATUSES, PAYMENTS_PAGE_SIZE } from "@/lib/payments/types"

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
  // 7일 내(임박)만 (F019). 연체만과 같은 규칙: "true"만 허용, 함께 켜면 결과는 빈 목록
  upcoming: z
    .literal("true", { error: "7일 내 조건은 true만 허용합니다." })
    .optional()
    .transform((value) => value === "true"),
  // 분류 필터 (F017). 옵션 밖 분류 값을 가진 레코드는 분류를 고르면 제외된다
  category: z.enum(PAYMENT_CATEGORIES, { error: "올바르지 않은 분류입니다." }).optional(),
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

/** 페이지를 뺀 필터 조건 (목록·CSV·임박 조건 공용) */
export const paymentsFilterSchema = paymentsQuerySchema.omit({ page: true, pageSize: true })

export type PaymentsFilter = z.output<typeof paymentsFilterSchema>
