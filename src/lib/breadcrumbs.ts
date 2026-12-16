import type { NavItem } from "@/config/site"

// 대시보드 경로 → breadcrumb 항목 계산 (서버·클라이언트 공용 순수 함수)

export type Breadcrumb = {
  title: string
  href: string
}

/** 메뉴에 없는 동적 세그먼트의 표시 이름: parent 바로 아래 한 단계(예: 상세 ID)를 title로 표시 */
export type DynamicBreadcrumbRoute = {
  parent: string
  title: string
}

/** 대시보드 동적 경로 규칙 — 상세 페이지의 Notion 페이지 ID를 그대로 노출하지 않음 */
export const DASHBOARD_DYNAMIC_ROUTES: DynamicBreadcrumbRoute[] = [
  { parent: "/dashboard/payments", title: "상세" },
]

/**
 * pathname을 누적 경로별 항목으로 바꾼다.
 * 메뉴(navItems)에 있는 경로는 메뉴 제목, dynamicRoutes의 parent 바로 아래는 지정 제목, 그 외는 세그먼트 원문.
 * 끝 슬래시·빈 세그먼트는 무시하고, 루트("/")는 빈 배열
 */
export function buildBreadcrumbs(
  pathname: string,
  navItems: readonly NavItem[],
  dynamicRoutes: readonly DynamicBreadcrumbRoute[] = DASHBOARD_DYNAMIC_ROUTES
): Breadcrumb[] {
  const segments = pathname.split("/").filter(Boolean)

  return segments.map((segment, index) => {
    const href = `/${segments.slice(0, index + 1).join("/")}`
    const parent = `/${segments.slice(0, index).join("/")}`
    const navItem = navItems.find((item) => item.href === href)
    const dynamicRoute = dynamicRoutes.find((route) => route.parent === parent)
    return { href, title: navItem?.title ?? dynamicRoute?.title ?? segment }
  })
}

/**
 * 사이드바에서 활성으로 표시할 메뉴 href.
 * 현재 경로와 같거나 그 하위 경로(예: 상세 /dashboard/payments/<id>)인 메뉴 중 가장 긴 href 하나만 고른다
 * → 상세에서도 "지급 요청"이 활성, 모든 경로의 상위인 "/dashboard"가 함께 켜지지 않음. 없으면 null
 */
export function findActiveNavHref(pathname: string, navItems: readonly NavItem[]): string | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  let active: string | null = null
  for (const { href } of navItems) {
    const matches = path === href || path.startsWith(`${href}/`)
    if (matches && (active === null || href.length > active.length)) active = href
  }
  return active
}
