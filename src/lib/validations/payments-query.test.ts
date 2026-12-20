import { describe, expect, it } from "vitest"

import {
  NOTION_STATUS_NAMES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  PAYMENTS_PAGE_SIZE,
} from "@/lib/payments/types"
import { PAYMENTS_QUERY_MAX_LENGTH, paymentsFilterSchema, paymentsQuerySchema } from "@/lib/validations/payments-query"

describe("paymentsQuerySchema", () => {
  it("값이 없으면 기본값을 채운다", () => {
    expect(paymentsQuerySchema.parse({})).toEqual({
      q: "",
      overdue: false,
      upcoming: false,
      page: 1,
      pageSize: PAYMENTS_PAGE_SIZE,
    })
  })

  it("연체만 조건 \"true\"는 true로 바꾸고 status는 생략한다", () => {
    const result = paymentsQuerySchema.parse({ overdue: "true" })
    expect(result).toEqual({ q: "", overdue: true, upcoming: false, page: 1, pageSize: 10 })
    expect(result).not.toHaveProperty("status")
  })

  it("쿼리스트링 문자열을 변환하고 검색어 공백을 제거한다", () => {
    expect(
      paymentsQuerySchema.parse({ q: "  Acme  ", status: "approved", overdue: "true", page: "2" }),
    ).toEqual({
      q: "Acme",
      status: "approved",
      overdue: true,
      upcoming: false,
      page: 2,
      pageSize: PAYMENTS_PAGE_SIZE,
    })
  })

  it.each(PAYMENT_STATUSES)("상태 %s는 통과한다", (status) => {
    expect(paymentsQuerySchema.parse({ status }).status).toBe(status)
  })

  it.each(["unknown", "요청", "APPROVED", ""])("상태 %o는 한국어 오류로 거부한다", (status) => {
    const result = paymentsQuerySchema.safeParse({ status })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("올바르지 않은 지급 요청 상태입니다.")
  })

  it.each(["yes", "1", "false", "TRUE", ""])("연체만 조건 %o는 거부한다", (overdue) => {
    const result = paymentsQuerySchema.safeParse({ overdue })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("연체만 조건은 true만 허용합니다.")
  })

  it.each([
    ["0", "페이지는 1 이상이어야 합니다."],
    ["-1", "페이지는 1 이상이어야 합니다."],
    ["1.5", "페이지는 정수여야 합니다."],
    ["abc", "페이지는 숫자여야 합니다."],
  ])("페이지 %o는 거부한다", (page, message) => {
    const result = paymentsQuerySchema.safeParse({ page })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(message)
  })

  it.each([
    ["0", false],
    ["1", true],
    ["50", true],
    ["51", false],
  ])("페이지 크기 %s의 통과 여부는 %s이다", (pageSize, expected) => {
    expect(paymentsQuerySchema.safeParse({ pageSize }).success).toBe(expected)
  })

  it("검색어는 최대 길이까지 통과하고 넘으면 거부한다", () => {
    const max = "가".repeat(PAYMENTS_QUERY_MAX_LENGTH)
    expect(paymentsQuerySchema.parse({ q: max }).q).toBe(max)

    const result = paymentsQuerySchema.safeParse({ q: `${max}가` })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("검색어는 100자 이하여야 합니다.")
  })

  it("검색어 길이는 앞뒤 공백을 제거한 뒤 센다", () => {
    const max = "a".repeat(PAYMENTS_QUERY_MAX_LENGTH)
    expect(paymentsQuerySchema.parse({ q: `  ${max}  ` }).q).toBe(max)
  })
})

describe("분류 조건 category (F017)", () => {
  it.each(["정산금", "용역비", "경비", "기타"])("%s는 통과한다", (category) => {
    expect(paymentsQuerySchema.parse({ category }).category).toBe(category)
  })

  it.each(["없음", "", "expense"])("%j는 \"올바르지 않은 분류입니다.\"로 실패한다", (category) => {
    const result = paymentsQuerySchema.safeParse({ category })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("올바르지 않은 분류입니다.")
  })

  it("생략하면 undefined", () => {
    expect(paymentsQuerySchema.parse({}).category).toBeUndefined()
  })
})

describe("paymentsFilterSchema", () => {
  it("페이지 필드를 뺀 필터 조건만 남긴다", () => {
    expect(paymentsFilterSchema.parse({ q: " a ", category: "경비", page: "3", pageSize: "5" })).toEqual({
      q: "a",
      overdue: false,
      upcoming: false,
      category: "경비",
    })
  })
})

describe("지급 요청 상태 라벨 맵", () => {
  it.each([...PAYMENT_STATUSES, "unknown" as const])("%s에 표시 라벨이 있다", (status) => {
    expect(PAYMENT_STATUS_LABELS[status]).toBeTruthy()
  })

  it("알 수 없음 라벨을 표시한다", () => {
    expect(PAYMENT_STATUS_LABELS.unknown).toBe("알 수 없음")
  })

  it("Notion 옵션 이름은 PRD의 4개와 일치하고 중복이 없다", () => {
    const names = PAYMENT_STATUSES.map((status) => NOTION_STATUS_NAMES[status])
    expect(names).toEqual(["요청", "승인", "지급완료", "반려"])
    expect(new Set(names).size).toBe(names.length)
  })
})

describe("7일 내 조건 upcoming (F019)", () => {
  it("\"true\"는 true로 바꾼다", () => {
    expect(paymentsQuerySchema.parse({ upcoming: "true" }).upcoming).toBe(true)
  })

  it("생략하면 false", () => {
    expect(paymentsQuerySchema.parse({}).upcoming).toBe(false)
  })

  it.each(["false", "1", "TRUE", ""])("%o는 한국어 오류로 거부한다", (upcoming) => {
    const result = paymentsQuerySchema.safeParse({ upcoming })
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe("7일 내 조건은 true만 허용합니다.")
  })

  it("연체만과 함께 넘겨도 스키마는 통과한다 (결과가 빈 목록이 되는 것은 필터 몫)", () => {
    expect(paymentsFilterSchema.parse({ overdue: "true", upcoming: "true" })).toMatchObject({
      overdue: true,
      upcoming: true,
    })
  })
})
