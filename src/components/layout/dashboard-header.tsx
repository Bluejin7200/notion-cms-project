"use client"

import { Fragment } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { CommandMenu } from "@/components/layout/command-menu"
import { ThemeToggle } from "@/components/theme-toggle"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { siteConfig } from "@/config/site"
import { buildBreadcrumbs } from "@/lib/breadcrumbs"

// 현재 경로를 breadcrumb 항목으로 변환 (제목은 dashboardNav, 상세 ID는 "상세" — src/lib/breadcrumbs.ts)
function useBreadcrumbs() {
  return buildBreadcrumbs(usePathname(), siteConfig.dashboardNav)
}

// 대시보드 상단 바: 사이드바 토글 + breadcrumb + 커맨드 팔레트 + 테마 토글
export function DashboardHeader() {
  const crumbs = useBreadcrumbs()

  return (
    <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-2 h-4!" />
      <Breadcrumb className="flex-1">
        <BreadcrumbList>
          {crumbs.map((crumb, index) => {
            const isLast = index === crumbs.length - 1
            return (
              <Fragment key={crumb.href}>
                {index > 0 && <BreadcrumbSeparator />}
                <BreadcrumbItem>
                  {isLast ? (
                    <BreadcrumbPage>{crumb.title}</BreadcrumbPage>
                  ) : (
                    <BreadcrumbLink render={<Link href={crumb.href} />}>
                      {crumb.title}
                    </BreadcrumbLink>
                  )}
                </BreadcrumbItem>
              </Fragment>
            )
          })}
        </BreadcrumbList>
      </Breadcrumb>
      <CommandMenu />
      <ThemeToggle />
    </header>
  )
}
