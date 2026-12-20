"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import type { LucideIcon } from "lucide-react"
import { CalendarClock, ChevronRight, TriangleAlert } from "lucide-react"

import { Stagger, StaggerItem } from "@/components/motion/stagger"
import { OverdueBadge } from "@/components/payments/overdue-badge"
import { PaymentStatusBadge } from "@/components/payments/payment-status-badge"
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { paymentsSummaryQueryOptions } from "@/lib/api/payments"
import { formatCurrency, formatIsoDate, formatNumber } from "@/lib/format"
import { buildPaymentsHref } from "@/lib/payments/links"
import {
  PAYMENTS_PREVIEW_LIMIT,
  type PaymentPreviewItem,
  type PaymentPreviewList,
} from "@/lib/payments/types"
import { cn } from "@/lib/utils"

// 대시보드 연체·임박 미리보기 (F019)
// - 요약 카드와 같은 요약 쿼리(preview 포함)를 읽으므로 요청이 늘지 않는다
// - 로딩은 스켈레톤, 오류·401은 요약 카드가 한 번 안내하므로 여기서는 아무것도 그리지 않는다
// 배치: 모바일 1열 → lg 2열

const EMPTY_VALUE = "-"
const GRID_CLASS = "grid gap-4 lg:grid-cols-2"

type PreviewKind = "overdue" | "upcoming"

const PREVIEW_CONFIG: Record<
  PreviewKind,
  { title: string; icon: LucideIcon; href: string; emptyText: string }
> = {
  overdue: {
    title: "연체",
    icon: TriangleAlert,
    href: buildPaymentsHref({ overdue: true }),
    emptyText: "연체된 지급 요청이 없습니다.",
  },
  upcoming: {
    title: "7일 내 지급 예정",
    icon: CalendarClock,
    href: buildPaymentsHref({ upcoming: true }),
    emptyText: "7일 안에 지급할 요청이 없습니다.",
  },
}

export function PaymentPreviewLists() {
  const { data, isPending, isError } = useQuery(paymentsSummaryQueryOptions())

  if (isPending) return <PreviewListsSkeleton />
  if (isError) return null

  return (
    <Stagger immediate className={GRID_CLASS}>
      <StaggerItem>
        <PreviewCard kind="overdue" list={data.preview.overdue} />
      </StaggerItem>
      <StaggerItem>
        <PreviewCard kind="upcoming" list={data.preview.upcoming} />
      </StaggerItem>
    </Stagger>
  )
}

function PreviewCard({ kind, list }: { kind: PreviewKind; list: PaymentPreviewList }) {
  const { title, icon: Icon, href, emptyText } = PREVIEW_CONFIG[kind]
  const titleId = `payments-preview-${kind}`
  // 연체가 있을 때만 경고 강조 (요약 연체 카드와 같은 warning 토큰)
  const highlight = kind === "overdue" && list.total > 0

  return (
    <Card className={cn("h-full", highlight && "ring-2 ring-warning")}>
      <CardHeader>
        <CardTitle id={titleId} className="flex items-center gap-1.5 text-base">
          <Icon className={cn("size-4", highlight && "text-warning")} aria-hidden />
          <span className={cn(highlight && "text-warning")}>{title}</span>
        </CardTitle>
        <CardAction>
          <Link
            href={href}
            className="inline-flex items-center gap-0.5 text-sm whitespace-nowrap text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:underline"
          >
            {/* 보이는 글자로 시작하는 이름 (음성 제어 대응), 두 카드 링크는 뒤의 숨김 글자로 구분 */}
            전체 보기 ({formatNumber(list.total)}건)
            <span className="sr-only"> - {title}</span>
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {list.items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul aria-labelledby={titleId} className="-mx-2 flex flex-col">
            {list.items.map((item) => (
              <li key={item.id}>
                <PreviewRow item={item} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}

function PreviewBadges({ item }: { item: PaymentPreviewItem }) {
  return (
    <>
      <PaymentStatusBadge status={item.status} />
      {item.isOverdue && <OverdueBadge />}
    </>
  )
}

/** 한 건 전체를 상세 링크로 (제목·수령처 / 금액·예정일 / 배지). 배지는 모바일에서 수령처 아래, sm부터 오른쪽 열 */
function PreviewRow({ item }: { item: PaymentPreviewItem }) {
  return (
    <Link
      href={`/dashboard/payments/${encodeURIComponent(item.id)}`}
      className="flex items-center gap-3 rounded-md px-2 py-2 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{item.title || "(제목 없음)"}</p>
        <p className="truncate text-xs text-muted-foreground">{item.payee || EMPTY_VALUE}</p>
        <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
          <PreviewBadges item={item} />
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm tabular-nums">{item.amount === null ? EMPTY_VALUE : formatCurrency(item.amount)}</p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {item.dueDate ? formatIsoDate(item.dueDate) : EMPTY_VALUE}
        </p>
      </div>
      <div className="hidden w-28 shrink-0 items-center justify-end gap-1 sm:flex">
        <PreviewBadges item={item} />
      </div>
    </Link>
  )
}

function PreviewListsSkeleton() {
  return (
    <div className={GRID_CLASS} role="status" aria-busy="true">
      <span className="sr-only">연체·임박 미리보기 불러오는 중</span>
      {(["overdue", "upcoming"] as const).map((kind) => (
        <Card key={kind}>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-3">
            {Array.from({ length: PAYMENTS_PREVIEW_LIMIT }, (_, index) => (
              <Skeleton key={index} className="h-9 w-full" />
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
