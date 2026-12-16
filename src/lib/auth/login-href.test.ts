import { describe, expect, it } from "vitest"

import { buildLoginHref, LOGIN_PATH } from "@/lib/auth/login-href"

describe("buildLoginHref", () => {
  it("현재 경로를 next에 인코딩해 담는다 (proxy.ts 리다이렉트와 같은 형식)", () => {
    expect(buildLoginHref("/dashboard/payments?status=approved")).toBe(
      "/login?next=%2Fdashboard%2Fpayments%3Fstatus%3Dapproved"
    )
  })

  it("상세 경로도 그대로 담는다", () => {
    expect(buildLoginHref("/dashboard/payments/abc-123")).toBe(
      "/login?next=%2Fdashboard%2Fpayments%2Fabc-123"
    )
  })

  it("경로가 없으면 next 없이 로그인 주소만 반환", () => {
    expect(buildLoginHref()).toBe(LOGIN_PATH)
    expect(buildLoginHref("")).toBe(LOGIN_PATH)
  })

  it("next 값을 디코딩하면 원래 경로로 돌아온다", () => {
    const path = "/dashboard/payments?q=한빛 출판&page=2"
    const next = new URL(buildLoginHref(path), "http://localhost").searchParams.get("next")

    expect(next).toBe(path)
  })
})
