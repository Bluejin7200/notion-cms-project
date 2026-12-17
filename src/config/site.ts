import type { LucideIcon } from "lucide-react"
import { Banknote, LayoutDashboard, Settings } from "lucide-react"

import { env } from "@/lib/env"

// 사이트 전역 설정: 이름, 설명, 내비게이션 등을 한 곳에서 관리
export type NavItem = {
  title: string
  href: string
}

export type SidebarNavItem = NavItem & {
  icon: LucideIcon
}

export const siteConfig = {
  name: "지급 요청·승인 트래커",
  description:
    "Notion에 흩어진 지급 요청의 승인·지급·반려 처리와 지급 일정(연체 포함)을 한 화면에서 관리합니다.",
  url: env.NEXT_PUBLIC_SITE_URL,
  // 마케팅 영역 상단 메뉴
  mainNav: [
    { title: "홈", href: "/" },
    { title: "기능", href: "/#features" },
    { title: "예제", href: "/examples" },
    { title: "FAQ", href: "/#faq" },
  ] satisfies NavItem[],
  // 대시보드 사이드바 메뉴 (사이드바·커맨드 팔레트·breadcrumb 공용)
  dashboardNav: [
    { title: "대시보드", href: "/dashboard", icon: LayoutDashboard },
    { title: "지급 요청", href: "/dashboard/payments", icon: Banknote },
    { title: "설정", href: "/dashboard/settings", icon: Settings },
  ] satisfies SidebarNavItem[],
  links: {
    github: "https://github.com",
  },
}
