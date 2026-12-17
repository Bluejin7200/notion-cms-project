import { createLoader, parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from "nuqs/server"
import { describe, expect, it } from "vitest"

import {
  buildPaymentsHref,
  DASHBOARD_CARD_LINKS,
  PAYMENTS_LIST_PATH,
  type PaymentsLinkOptions,
} from "@/lib/payments/links"
import { PAYMENT_STATUSES } from "@/lib/payments/types"
import { paymentsQuerySchema } from "@/lib/validations/payments-query"

// use-payments-params.ts와 같은 파서 ("use client" 훅이라 직접 import하지 않고 정의를 맞춰 둠)
const loadPaymentsParams = createLoader({
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(PAYMENT_STATUSES),
  overdue: parseAsBoolean.withDefault(false),
  page: parseAsInteger.withDefault(1),
})

/** 주소 → 경로와 쿼리 */
function split(href: string) {
  const url = new URL(href, "http://localhost")
  return { pathname: url.pathname, params: url.searchParams }
}

describe("buildPaymentsHref", () => {
  it.each(PAYMENT_STATUSES)("상태 %s → ?status=<code>", (status) => {
    expect(buildPaymentsHref({ status })).toBe(`/dashboard/payments?status=${status}`)
  })

  it("연체 → ?overdue=true, status 파라미터 없음", () => {
    const href = buildPaymentsHref({ overdue: true })

    expect(href).toBe("/dashboard/payments?overdue=true")
    expect(split(href).params.has("status")).toBe(false)
  })

  it.each<[string, PaymentsLinkOptions | undefined]>([
    ["인수 없음", undefined],
    ["빈 객체", {}],
    ["overdue: false", { overdue: false }],
  ])("%s → 경로만", (_, options) => {
    expect(buildPaymentsHref(options)).toBe(PAYMENTS_LIST_PATH)
  })

  it("page는 넣지 않는다", () => {
    expect(split(buildPaymentsHref({ status: "approved", overdue: true })).params.has("page")).toBe(false)
  })
})

describe("DASHBOARD_CARD_LINKS", () => {
  it("상태 카드 4종·연체 카드 주소가 PRD 표와 일치한다", () => {
    expect(DASHBOARD_CARD_LINKS).toEqual({
      requested: "/dashboard/payments?status=requested",
      approved: "/dashboard/payments?status=approved",
      paid: "/dashboard/payments?status=paid",
      rejected: "/dashboard/payments?status=rejected",
      overdue: "/dashboard/payments?overdue=true",
    })
  })
})

describe("목록 URL 규칙과의 일관성", () => {
  const cases: [string, PaymentsLinkOptions][] = [
    ...PAYMENT_STATUSES.map((status): [string, PaymentsLinkOptions] => [status, { status }]),
    ["연체", { overdue: true }],
    ["상태+연체", { status: "approved", overdue: true }],
    ["조건 없음", {}],
  ]

  it.each(cases)("%s: API 조회 스키마로 파싱하면 같은 조건", (_, options) => {
    const { pathname, params } = split(buildPaymentsHref(options))
    const parsed = paymentsQuerySchema.parse(Object.fromEntries(params))

    expect(pathname).toBe(PAYMENTS_LIST_PATH)
    // status가 없으면 키 자체가 빠지므로(optional) 값으로 비교
    expect(parsed.status).toBe(options.status)
    expect(parsed.overdue).toBe(options.overdue ?? false)
    expect(parsed.page).toBe(1)
  })

  it.each(cases)("%s: 목록 툴바(nuqs 파서)가 같은 조건으로 연다", (_, options) => {
    const { params } = split(buildPaymentsHref(options))

    expect(loadPaymentsParams(params)).toEqual({
      q: "",
      status: options.status ?? null,
      overdue: options.overdue ?? false,
      page: 1,
    })
  })
})
