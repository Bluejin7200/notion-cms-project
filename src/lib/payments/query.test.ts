import { describe, expect, it } from "vitest"

import { comparePayments, filterPayments, normalizeSearchText, queryPayments, sumAmount } from "@/lib/payments/query"
import { PAYMENT_STATUSES, type PaymentRecord } from "@/lib/payments/types"
import type { PaymentsQuery } from "@/lib/validations/payments-query"

const TODAY = "2026-12-14"

function makeRecord(overrides: Partial<PaymentRecord>): PaymentRecord {
  return {
    id: "page-0",
    title: "기본 건",
    requester: "김요청",
    payee: "샘플상사",
    account: "국민 ***-1234",
    amount: 100_000,
    dueDate: "2026-12-20",
    status: "requested",
    category: "기타",
    evidenceUrl: null,
    rejectReason: "",
    processedDate: null,
    memo: "",
    lastEditedTime: "2026-12-14T00:00:00.000Z",
    notionUrl: "https://app.notion.com/p/sample0000000000000000000000000001",
    ...overrides,
  }
}

function makeQuery(overrides: Partial<PaymentsQuery> = {}): PaymentsQuery {
  return { q: "", status: undefined, overdue: false, upcoming: false, page: 1, pageSize: 10, ...overrides }
}

// 상태·연체 조합을 담은 기본 데이터
const RECORDS: PaymentRecord[] = [
  makeRecord({ id: "r1", title: "11월 정산금", payee: "Acme Studio", status: "requested", dueDate: "2026-12-10" }),
  makeRecord({ id: "r2", title: "디자인 용역비", requester: "박디자인", status: "approved", dueDate: "2026-12-12" }),
  makeRecord({ id: "r3", title: "출장 경비", status: "paid", dueDate: "2026-12-01" }),
  makeRecord({ id: "r4", title: "반려된 정산", status: "rejected", dueDate: "2026-12-05" }),
  makeRecord({ id: "r5", title: "옵션 불일치 건", status: "unknown", dueDate: "2026-12-11" }),
  makeRecord({ id: "r6", title: "예정일 없는 건", status: "requested", dueDate: null }),
  makeRecord({ id: "r7", title: "다음 주 지급", status: "approved", dueDate: "2026-12-21" }),
]

const ids = (query: PaymentsQuery, records: readonly PaymentRecord[] = RECORDS) =>
  queryPayments(query, records, TODAY).items.map((item) => item.id)

describe("normalizeSearchText", () => {
  it("NFD로 분해된 한글을 NFC로 합치고 소문자로 바꾼다", () => {
    expect(normalizeSearchText("정산".normalize("NFD"))).toBe("정산")
    expect(normalizeSearchText("ACME Studio")).toBe("acme studio")
  })
})

describe("queryPayments 검색", () => {
  it("NFD로 분해된 검색어가 NFC 데이터와 일치한다", () => {
    const keyword = "정산".normalize("NFD")
    expect(keyword).not.toBe("정산")
    expect(ids(makeQuery({ q: keyword }))).toEqual(["r4", "r1"])
  })

  it("NFD로 저장된 데이터도 NFC 검색어와 일치한다", () => {
    const records = [makeRecord({ id: "nfd", title: "정산 요청".normalize("NFD") })]
    expect(ids(makeQuery({ q: "정산" }), records)).toEqual(["nfd"])
  })

  it("대소문자를 무시하고 수령처를 검색한다", () => {
    expect(ids(makeQuery({ q: "acme" }))).toEqual(["r1"])
    expect(ids(makeQuery({ q: "ACME STUDIO" }))).toEqual(["r1"])
  })

  it("요청자 필드를 검색한다", () => {
    expect(ids(makeQuery({ q: "박디자인" }))).toEqual(["r2"])
  })

  it("검색어 앞뒤 공백은 무시한다", () => {
    expect(ids(makeQuery({ q: "  acme  " }))).toEqual(["r1"])
  })

  it("계좌·메모 등 검색 대상이 아닌 필드는 검색하지 않는다", () => {
    const records = [makeRecord({ id: "m", memo: "비밀메모", account: "신한 ***-5678" })]
    expect(ids(makeQuery({ q: "비밀메모" }), records)).toEqual([])
    expect(ids(makeQuery({ q: "신한" }), records)).toEqual([])
  })

  it("결과가 없으면 빈 목록과 total 0이다", () => {
    expect(queryPayments(makeQuery({ q: "없는검색어" }), RECORDS, TODAY)).toEqual({
      items: [],
      total: 0,
      totalAmount: 0,
      page: 1,
      pageSize: 10,
    })
  })
})

describe("queryPayments 상태 필터", () => {
  it.each(PAYMENT_STATUSES)("%s 필터는 해당 상태만 남긴다", (status) => {
    const { items } = queryPayments(makeQuery({ status }), RECORDS, TODAY)
    expect(items.length).toBeGreaterThan(0)
    expect(items.every((item) => item.status === status)).toBe(true)
  })

  it("unknown 건은 상태 필터 시 제외되고 전체에서만 포함된다", () => {
    for (const status of PAYMENT_STATUSES) {
      expect(ids(makeQuery({ status }))).not.toContain("r5")
    }
    expect(ids(makeQuery())).toContain("r5")
  })

  it("전체는 모든 건을 반환한다", () => {
    expect(queryPayments(makeQuery(), RECORDS, TODAY).total).toBe(RECORDS.length)
  })
})

describe("queryPayments 연체만", () => {
  it("요청·승인 상태의 연체 건만 남긴다 (반려·지급완료·알 수 없음·빈 예정일 제외)", () => {
    expect(ids(makeQuery({ overdue: true }))).toEqual(["r1", "r2"])
  })

  it("상태 필터와 함께 쓰면 둘 다 만족하는 건만 남긴다", () => {
    expect(ids(makeQuery({ status: "approved", overdue: true }))).toEqual(["r2"])
    expect(ids(makeQuery({ status: "requested", overdue: true }))).toEqual(["r1"])
  })

  it.each(["paid", "rejected"] as const)("%s + 연체만은 빈 목록이다", (status) => {
    expect(queryPayments(makeQuery({ status, overdue: true }), RECORDS, TODAY).total).toBe(0)
  })

  it("검색·상태·연체만을 함께 적용한다", () => {
    expect(ids(makeQuery({ q: "디자인", status: "approved", overdue: true }))).toEqual(["r2"])
    expect(ids(makeQuery({ q: "정산", status: "approved", overdue: true }))).toEqual([])
  })
})

describe("queryPayments 정렬", () => {
  it("예정일 오름차순, 빈 예정일은 맨 뒤다", () => {
    expect(ids(makeQuery())).toEqual(["r3", "r4", "r1", "r5", "r2", "r7", "r6"])
  })

  it("같은 예정일은 제목 가나다순, 제목도 같으면 id순이다", () => {
    const records = [
      makeRecord({ id: "b", title: "다", dueDate: "2026-12-20" }),
      makeRecord({ id: "z", title: "가", dueDate: "2026-12-20" }),
      makeRecord({ id: "a", title: "가", dueDate: "2026-12-20" }),
      makeRecord({ id: "c", title: "나", dueDate: null }),
      makeRecord({ id: "d", title: "가", dueDate: null }),
    ]
    expect(ids(makeQuery(), records)).toEqual(["a", "z", "b", "d", "c"])
  })

  it("comparePayments는 같은 건이면 0이다", () => {
    const record = makeRecord({})
    expect(comparePayments(record, { ...record })).toBe(0)
  })

  it("입력 배열의 순서를 바꾸지 않는다", () => {
    const before = RECORDS.map((record) => record.id)
    queryPayments(makeQuery(), RECORDS, TODAY)
    expect(RECORDS.map((record) => record.id)).toEqual(before)
  })
})

describe("queryPayments 페이징", () => {
  // 25건: 예정일 12/01 ~ 12/25
  const MANY = Array.from({ length: 25 }, (_, index) =>
    makeRecord({ id: `p${String(index + 1).padStart(2, "0")}`, dueDate: `2026-12-${String(index + 1).padStart(2, "0")}` }),
  )

  it("25건·pageSize 10 → 1페이지 10건, 3페이지 5건", () => {
    const first = queryPayments(makeQuery({ page: 1 }), MANY, TODAY)
    expect(first.items.map((item) => item.id)).toEqual(MANY.slice(0, 10).map((record) => record.id))
    expect(first.total).toBe(25)

    const third = queryPayments(makeQuery({ page: 3 }), MANY, TODAY)
    expect(third.items.map((item) => item.id)).toEqual(["p21", "p22", "p23", "p24", "p25"])
    expect(third).toMatchObject({ total: 25, page: 3, pageSize: 10 })
  })

  it("범위 밖 페이지는 빈 목록이지만 total은 유지한다", () => {
    expect(queryPayments(makeQuery({ page: 4 }), MANY, TODAY)).toEqual({
      items: [],
      total: 25,
      totalAmount: 2_500_000,
      page: 4,
      pageSize: 10,
    })
  })

  it("total은 필터 후 건수다", () => {
    // 12/01 ~ 12/13이 연체 (오늘 12/14)
    const result = queryPayments(makeQuery({ overdue: true, pageSize: 5, page: 3 }), MANY, TODAY)
    expect(result.total).toBe(13)
    expect(result.items.map((item) => item.id)).toEqual(["p11", "p12", "p13"])
  })

  it("빈 예정일 건은 마지막 페이지 끝에 온다", () => {
    const records = [makeRecord({ id: "none", dueDate: null }), ...MANY]
    const last = queryPayments(makeQuery({ page: 3 }), records, TODAY)
    expect(last.items.at(-1)?.id).toBe("none")
  })
})

describe("queryPayments 목록 항목", () => {
  it("계좌 등 민감 키가 없고 연체 여부가 계산되어 있다", () => {
    const { items } = queryPayments(makeQuery(), RECORDS, TODAY)
    for (const item of items) {
      expect(Object.keys(item)).not.toContain("account")
      expect(Object.keys(item)).not.toContain("memo")
    }
    expect(items.find((item) => item.id === "r1")?.isOverdue).toBe(true)
    expect(items.find((item) => item.id === "r4")?.isOverdue).toBe(false)
  })
})

describe("분류 필터 (F017)", () => {
  // 분류·상태·연체·금액을 섞은 데이터 (오늘 12/14)
  const CATEGORIZED: PaymentRecord[] = [
    makeRecord({ id: "c1", title: "출장 경비 A", category: "경비", status: "requested", dueDate: "2026-12-10", amount: 30_000 }),
    makeRecord({ id: "c2", title: "회식 경비", category: "경비", status: "approved", dueDate: "2026-12-20", amount: 120_000 }),
    makeRecord({ id: "c3", title: "출장 경비 B", category: "경비", status: "paid", dueDate: "2026-12-01", amount: 50_000 }),
    makeRecord({ id: "c4", title: "디자인 용역비", category: "용역비", status: "requested", dueDate: "2026-12-11", amount: 900_000 }),
    makeRecord({ id: "c5", title: "옵션 밖 분류", category: "교통비", status: "requested", dueDate: "2026-12-12", amount: 10_000 }),
    makeRecord({ id: "c6", title: "분류 없음", category: null, status: "requested", dueDate: "2026-12-13", amount: 20_000 }),
  ]

  it("분류만 고르면 해당 분류 건만 (예정일 순)", () => {
    expect(ids(makeQuery({ category: "경비" }), CATEGORIZED)).toEqual(["c3", "c1", "c2"])
  })

  it("분류 + 상태 + 연체만 + 검색을 함께 적용한다", () => {
    expect(
      ids(makeQuery({ category: "경비", status: "requested", overdue: true, q: "출장" }), CATEGORIZED),
    ).toEqual(["c1"])
    expect(ids(makeQuery({ category: "경비", status: "approved", overdue: true }), CATEGORIZED)).toEqual([])
  })

  it("옵션 밖 분류·빈 분류는 분류를 고르면 제외, 고르지 않으면 포함", () => {
    for (const category of ["정산금", "용역비", "경비", "기타"] as const) {
      expect(ids(makeQuery({ category }), CATEGORIZED)).not.toContain("c5")
      expect(ids(makeQuery({ category }), CATEGORIZED)).not.toContain("c6")
    }
    expect(ids(makeQuery(), CATEGORIZED)).toEqual(expect.arrayContaining(["c5", "c6"]))
  })
})

describe("금액 합계 totalAmount (F017)", () => {
  const MANY = Array.from({ length: 23 }, (_, index) =>
    makeRecord({ id: `a${String(index).padStart(2, "0")}`, dueDate: "2026-12-20", amount: (index + 1) * 1_000 }),
  )

  it("2페이지 이상이면 현재 페이지가 아닌 필터 결과 전체 합이다", () => {
    const expected = Array.from({ length: 23 }, (_, i) => (i + 1) * 1_000).reduce((a, b) => a + b, 0)
    const page2 = queryPayments(makeQuery({ page: 2 }), MANY, TODAY)

    expect(page2.items).toHaveLength(10)
    expect(page2.totalAmount).toBe(expected)
    expect(queryPayments(makeQuery({ page: 3 }), MANY, TODAY).totalAmount).toBe(expected)
  })

  it("금액이 빈 건은 0으로 더한다", () => {
    const records = [makeRecord({ id: "x1", amount: null }), makeRecord({ id: "x2", amount: 7_000 })]
    expect(queryPayments(makeQuery(), records, TODAY)).toMatchObject({ total: 2, totalAmount: 7_000 })
  })

  it("빈 결과의 합계는 0", () => {
    expect(queryPayments(makeQuery({ q: "없는검색어" }), RECORDS, TODAY).totalAmount).toBe(0)
  })

  it("상태 전체면 지급완료·반려·알 수 없음 건도 합계에 포함한다", () => {
    const result = queryPayments(makeQuery(), RECORDS, TODAY)
    expect(result.total).toBe(RECORDS.length)
    expect(result.totalAmount).toBe(RECORDS.length * 100_000)
  })

  it("sumAmount는 null을 0으로 본다", () => {
    expect(sumAmount([])).toBe(0)
    expect(sumAmount([makeRecord({ amount: null }), makeRecord({ amount: 3 })])).toBe(3)
  })
})

describe("filterPayments", () => {
  it("입력 배열을 바꾸지 않고 정렬된 새 배열을 돌려준다", () => {
    const input = [...RECORDS].reverse()
    const snapshot = input.map((record) => record.id)

    const result = filterPayments({ q: "", status: undefined, overdue: false, upcoming: false }, input, TODAY)

    expect(input.map((record) => record.id)).toEqual(snapshot)
    expect(result).not.toBe(input)
    // 정렬은 queryPayments와 같다 (예정일 오름차순, 빈 예정일 맨 뒤)
    expect(result.map((record) => record.id)).toEqual(ids(makeQuery({ pageSize: 50 })))
  })

  it("페이지 필드 없이 호출할 수 있다", () => {
    const result = filterPayments({ q: "정산", status: undefined, overdue: false, upcoming: false, category: "기타" }, RECORDS, TODAY)
    expect(result.map((record) => record.id)).toEqual(["r4", "r1"])
  })
})

describe("7일 내 필터 upcoming (F019)", () => {
  // TODAY 2026-12-14 기준: 임박 범위 12-14 ~ 12-20
  const UPCOMING_RECORDS: PaymentRecord[] = [
    ...RECORDS,
    makeRecord({ id: "u1", title: "오늘 지급", status: "requested", dueDate: "2026-12-14", category: "경비" }),
    makeRecord({ id: "u2", title: "이번 주 지급", status: "approved", dueDate: "2026-12-20", category: "정산금" }),
    makeRecord({ id: "u3", title: "임박 지급완료", status: "paid", dueDate: "2026-12-15" }),
  ]

  it("요청·승인이고 예정일이 오늘~+6일인 건만, 예정일 순", () => {
    const result = filterPayments({ q: "", overdue: false, upcoming: true }, UPCOMING_RECORDS, TODAY)
    // r7(12-21)은 +7일이라 제외, r1·r2는 연체라 제외
    expect(result.map((record) => record.id)).toEqual(["u1", "u2"])
  })

  it("연체만과 함께 켜면 빈 결과", () => {
    expect(filterPayments({ q: "", overdue: true, upcoming: true }, UPCOMING_RECORDS, TODAY)).toEqual([])
  })

  it("분류와 함께 쓴다", () => {
    const result = filterPayments({ q: "", overdue: false, upcoming: true, category: "경비" }, UPCOMING_RECORDS, TODAY)
    expect(result.map((record) => record.id)).toEqual(["u1"])
  })

  it("상태 필터가 지급완료면 빈 결과", () => {
    expect(
      filterPayments({ q: "", status: "paid", overdue: false, upcoming: true }, UPCOMING_RECORDS, TODAY),
    ).toEqual([])
  })

  it("queryPayments도 같은 조건으로 건수·합계를 낸다", () => {
    const result = queryPayments(makeQuery({ upcoming: true }), UPCOMING_RECORDS, TODAY)
    expect(result.total).toBe(2)
    expect(result.items.map((item) => item.id)).toEqual(["u1", "u2"])
  })
})
