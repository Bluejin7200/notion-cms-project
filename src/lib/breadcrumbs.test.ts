import { describe, expect, it } from "vitest"

import { siteConfig } from "@/config/site"
import {
  buildBreadcrumbs,
  DASHBOARD_DYNAMIC_ROUTES,
  findActiveNavHref,
  type DynamicBreadcrumbRoute,
} from "@/lib/breadcrumbs"

const NAV = [
  { title: "대시보드", href: "/dashboard" },
  { title: "지급 요청", href: "/dashboard/payments" },
  { title: "설정", href: "/dashboard/settings" },
]

const UUID = "0f1e2d3c-4b5a-4968-8776-655443322110"

const titles = (pathname: string, dynamicRoutes?: DynamicBreadcrumbRoute[]) =>
  buildBreadcrumbs(pathname, NAV, dynamicRoutes).map((crumb) => crumb.title)

describe("buildBreadcrumbs 메뉴 경로", () => {
  it.each([
    ["/dashboard", ["대시보드"]],
    ["/dashboard/payments", ["대시보드", "지급 요청"]],
    ["/dashboard/settings", ["대시보드", "설정"]],
  ])("%s → %j", (pathname, expected) => {
    expect(titles(pathname)).toEqual(expected)
  })
})

describe("buildBreadcrumbs 상세 경로", () => {
  it("지급 요청 상세 ID는 '상세'로 표시하고 ID 문자열을 노출하지 않는다", () => {
    const crumbs = buildBreadcrumbs(`/dashboard/payments/${UUID}`, NAV)

    expect(crumbs.map((crumb) => crumb.title)).toEqual(["대시보드", "지급 요청", "상세"])
    expect(crumbs.at(-1)?.href).toBe(`/dashboard/payments/${UUID}`)
    expect(JSON.stringify(crumbs.map((crumb) => crumb.title))).not.toContain(UUID)
  })

  it("완료 기준 예시: 실제 dashboardNav로 /dashboard/payments/abc", () => {
    expect(buildBreadcrumbs("/dashboard/payments/abc", siteConfig.dashboardNav).map((c) => c.title)).toEqual([
      "대시보드",
      "지급 요청",
      "상세",
    ])
  })

  it("동적 규칙은 parent 바로 아래 한 단계에만 적용된다", () => {
    expect(titles(`/dashboard/payments/${UUID}/extra`)).toEqual(["대시보드", "지급 요청", "상세", "extra"])
  })

  it("동적 규칙을 빈 배열로 주면 세그먼트 원문", () => {
    expect(titles("/dashboard/payments/abc", [])).toEqual(["대시보드", "지급 요청", "abc"])
  })

  it("기본 동적 규칙은 지급 요청 상세 하나", () => {
    expect(DASHBOARD_DYNAMIC_ROUTES).toEqual([{ parent: "/dashboard/payments", title: "상세" }])
  })
})

describe("buildBreadcrumbs 경계값", () => {
  it("끝 슬래시는 무시한다", () => {
    expect(buildBreadcrumbs("/dashboard/payments/", NAV)).toEqual(buildBreadcrumbs("/dashboard/payments", NAV))
  })

  it("중간의 빈 세그먼트(//)도 무시한다", () => {
    expect(titles("/dashboard//payments")).toEqual(["대시보드", "지급 요청"])
  })

  it.each(["/", ""])("루트 %j → 빈 배열", (pathname) => {
    expect(buildBreadcrumbs(pathname, NAV)).toEqual([])
  })

  it("메뉴·동적 규칙에 없는 세그먼트는 원문", () => {
    expect(titles("/dashboard/unknown")).toEqual(["대시보드", "unknown"])
  })
})

describe("buildBreadcrumbs href", () => {
  it("각 항목 href는 누적 경로", () => {
    expect(buildBreadcrumbs(`/dashboard/payments/${UUID}`, NAV).map((crumb) => crumb.href)).toEqual([
      "/dashboard",
      "/dashboard/payments",
      `/dashboard/payments/${UUID}`,
    ])
  })
})

describe("siteConfig.dashboardNav", () => {
  it("'지급 요청'이 있고 '주문'은 없다", () => {
    const items = siteConfig.dashboardNav.map(({ title, href }) => ({ title, href }))

    expect(items).toContainEqual({ title: "지급 요청", href: "/dashboard/payments" })
    expect(items.some((item) => item.title === "주문" || item.href === "/dashboard/orders")).toBe(false)
  })
})

describe("findActiveNavHref", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/dashboard/payments", "/dashboard/payments"],
    [`/dashboard/payments/${UUID}`, "/dashboard/payments"],
    ["/dashboard/payments/", "/dashboard/payments"],
    ["/dashboard/settings", "/dashboard/settings"],
    ["/dashboard/unknown", "/dashboard"],
  ])("%s → %s (가장 긴 일치 하나)", (pathname, expected) => {
    expect(findActiveNavHref(pathname, NAV)).toBe(expected)
  })

  it("접두사만 같은 다른 경로는 하위 경로로 보지 않는다", () => {
    expect(findActiveNavHref("/dashboard/payments-archive", NAV)).toBe("/dashboard")
  })

  it.each(["/", "/login"])("메뉴 밖 경로 %s → null", (pathname) => {
    expect(findActiveNavHref(pathname, NAV)).toBeNull()
  })
})
