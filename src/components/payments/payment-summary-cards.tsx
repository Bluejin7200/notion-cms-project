"use client"

import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import type { LucideIcon } from "lucide-react"
import {
  BadgeCheck,
  CalendarDays,
  CalendarRange,
  CircleCheck,
  CircleX,
  Clock,
  Info,
  TriangleAlert,
} from "lucide-react"

import { SessionExpiredAlert } from "@/components/common/session-expired-alert"
import { Stagger, StaggerItem } from "@/components/motion/stagger"
import { LastUpdated } from "@/components/payments/last-updated"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { isUnauthorizedError } from "@/lib/api/client"
import { paymentsSummaryQueryOptions } from "@/lib/api/payments"
import { formatCurrency, formatNumber } from "@/lib/format"
import { DASHBOARD_CARD_LINKS } from "@/lib/payments/links"
import {
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  type PaymentStatus,
  type PaymentsSummary,
} from "@/lib/payments/types"
import { cn } from "@/lib/utils"

// 대시보드 지급 현황 카드 7종 (F005·F006·F007)
// 배치: 모바일 1열 → sm 2열 → xl 4열
//   1행: 이번 주·이번 달 금액(표시 전용) + 연체(sm·xl에서 2칸) / 2행: 상태별 건수 4종
// 금액 카드는 이동 없음, 상태·연체 카드는 조건이 적용된 목록으로 이동 (T071 링크)

const AMOUNT_RULE = "요청·승인 건 기준, 연체 건 포함, 예정일 없는 건 제외"

const STATUS_ICONS: Record<PaymentStatus, LucideIcon> = {
  requested: Clock,
  approved: CircleCheck,
  paid: BadgeCheck,
  rejected: CircleX,
}

const CARD_COUNT = 7
// 기본 2열: 모바일에서 상태별 건수 카드 4개를 2×2로 (T091)
// 금액 카드: 모바일은 한 줄 전체, sm부터 1칸
const AMOUNT_SPAN_CLASS = "col-span-2 sm:col-span-1"
// 연체 카드: 모바일·sm(2열)에서는 한 줄 전체, xl(4열)에서는 금액 카드 2개 옆 2칸
const OVERDUE_SPAN_CLASS = "col-span-2"

const GRID_CLASS = "grid grid-cols-2 gap-4 xl:grid-cols-4"

/**
 * 대시보드 머리글용 "마지막 갱신" (F016): 요약 카드와 같은 쿼리 캐시를 읽으므로 요청이 늘지 않는다.
 * 로딩·오류 중에는 자리만 차지한다
 */
export function PaymentsSummaryLastUpdated() {
  const { data } = useQuery(paymentsSummaryQueryOptions())
  return <LastUpdated fetchedAt={data?.fetchedAt} className="self-center" />
}

export function PaymentSummaryCards() {
  const { data, isPending, isError, error, refetch, isRefetching } = useQuery(
    paymentsSummaryQueryOptions()
  )

  if (isPending) return <SummaryCardsSkeleton />

  if (isError) {
    // 401은 다시 시도해도 같은 결과 → 로그인 안내
    if (isUnauthorizedError(error)) return <SessionExpiredAlert />
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>지급 현황을 불러오지 못했습니다.</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
        <AlertAction>
          <Button size="sm" variant="outline" disabled={isRefetching} onClick={() => void refetch()}>
            다시 시도
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  return <SummaryCards summary={data} />
}

function SummaryCards({ summary }: { summary: PaymentsSummary }) {
  return (
    <div className="flex flex-col gap-2">
      <Stagger immediate className={GRID_CLASS}>
        <StaggerItem className={AMOUNT_SPAN_CLASS}>
          <AmountCard title="이번 주 지급 예정" icon={CalendarDays} amount={summary.thisWeekAmount} />
        </StaggerItem>
        <StaggerItem className={AMOUNT_SPAN_CLASS}>
          <AmountCard title="이번 달 지급 예정" icon={CalendarRange} amount={summary.thisMonthAmount} />
        </StaggerItem>
        <StaggerItem className={OVERDUE_SPAN_CLASS}>
          <OverdueCard count={summary.overdue.count} amount={summary.overdue.amount} />
        </StaggerItem>
        {PAYMENT_STATUSES.map((status) => (
          <StaggerItem key={status}>
            <StatusCard status={status} count={summary.counts[status]} />
          </StaggerItem>
        ))}
      </Stagger>
      {summary.unknownCount > 0 && (
        <p className="text-xs text-muted-foreground">
          상태가 &quot;알 수 없음&quot;인 {formatNumber(summary.unknownCount)}건은 상태별 건수에 포함되지 않습니다.
          Notion의 상태 옵션 이름을 확인해 주세요.
        </p>
      )}
    </div>
  )
}

/** 카드 전체를 클릭 영역으로 쓰는 링크 (키보드 포커스 링 포함) */
function CardLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="group block h-full rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {children}
    </Link>
  )
}

function AmountCard({ title, icon: Icon, amount }: { title: string; icon: LucideIcon; amount: number }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          <Icon className="size-4" aria-hidden />
          {title}
        </CardDescription>
        <CardAction>
          <Tooltip>
            <TooltipTrigger
              render={<Button size="icon-xs" variant="ghost" aria-label={`${title} 집계 기준`} />}
            >
              <Info />
            </TooltipTrigger>
            <TooltipContent>
              {AMOUNT_RULE}. 연체 카드와 금액이 중복 집계될 수 있습니다.
            </TooltipContent>
          </Tooltip>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-2xl font-bold tracking-tight tabular-nums">{formatCurrency(amount)}</p>
        {/* 툴팁을 볼 수 없는 터치 기기에서도 기준이 보이도록 짧게 표시 */}
        <p className="text-xs text-muted-foreground">요청·승인 건, 연체 포함</p>
      </CardContent>
    </Card>
  )
}

function OverdueCard({ count, amount }: { count: number; amount: number }) {
  const hasOverdue = count > 0

  return (
    <CardLink href={DASHBOARD_CARD_LINKS.overdue} label={`연체 ${count}건, 연체만 목록 보기`}>
      <Card
        className={cn(
          "h-full transition-colors group-hover:bg-muted/50",
          // 경고 색상은 warning 토큰만 사용 (색 직접 지정 금지, T031 약속)
          hasOverdue && "bg-warning/5 ring-2 ring-warning group-hover:bg-warning/10 dark:bg-warning/10"
        )}
      >
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <TriangleAlert className={cn("size-4", hasOverdue && "text-warning")} aria-hidden />
            <span className={cn(hasOverdue && "font-medium text-warning")}>연체</span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatNumber(count)}건</p>
          <p className="text-xs text-muted-foreground">
            {hasOverdue
              ? `${formatCurrency(amount)} · 지급 예정일이 지난 요청·승인 건`
              : "지급 예정일이 지난 미처리 건이 없습니다."}
          </p>
        </CardContent>
      </Card>
    </CardLink>
  )
}

function StatusCard({ status, count }: { status: PaymentStatus; count: number }) {
  const Icon = STATUS_ICONS[status]
  const label = PAYMENT_STATUS_LABELS[status]

  return (
    <CardLink href={DASHBOARD_CARD_LINKS[status]} label={`${label} ${count}건, 목록 보기`}>
      <Card className="h-full transition-colors group-hover:bg-muted/50">
        <CardHeader>
          <CardDescription className="flex items-center gap-1.5">
            <Icon className="size-4" aria-hidden />
            {label}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatNumber(count)}건</p>
        </CardContent>
      </Card>
    </CardLink>
  )
}

function SummaryCardsSkeleton() {
  return (
    <div className={GRID_CLASS} aria-busy="true" aria-label="지급 현황 불러오는 중">
      {Array.from({ length: CARD_COUNT }, (_, index) => (
        <Card key={index} className={cn("h-full", index < 2 && AMOUNT_SPAN_CLASS, index === 2 && OVERDUE_SPAN_CLASS)}>
          <CardHeader>
            <Skeleton className="h-4 w-24" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-8 w-32" />
            <Skeleton className="h-3 w-40" />
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
