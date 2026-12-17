import { describe, expect, it } from "vitest"

import { siteConfig } from "@/config/site"

// 사이트 설정: 서비스명·설명(F013), 메뉴 구성(F011·PRD 메뉴 구조)

describe("siteConfig 서비스명·설명", () => {
  it("서비스명이 스타터킷 이름이 아니고 비어 있지 않다", () => {
    expect(siteConfig.name.trim()).not.toBe("")
    expect(siteConfig.name).not.toBe("StarterKit")
  })

  it("설명이 비어 있지 않다", () => {
    expect(siteConfig.description.trim()).not.toBe("")
  })
})

describe("siteConfig.dashboardNav", () => {
  it("대시보드·지급 요청·설정 3개이고 주문 메뉴는 없다", () => {
    const hrefs = siteConfig.dashboardNav.map((item) => item.href)

    expect(hrefs).toEqual(["/dashboard", "/dashboard/payments", "/dashboard/settings"])
  })
})

describe("siteConfig.mainNav", () => {
  it("홈·기능·예제·FAQ 4개를 그대로 유지한다 (PRD: 스타터킷 메뉴 변경 없음)", () => {
    expect(siteConfig.mainNav).toEqual([
      { title: "홈", href: "/" },
      { title: "기능", href: "/#features" },
      { title: "예제", href: "/examples" },
      { title: "FAQ", href: "/#faq" },
    ])
  })
})
