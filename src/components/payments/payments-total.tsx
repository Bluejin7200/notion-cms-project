import { Info } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatCurrency, formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

const TOTAL_RULE = "현재 검색·필터 결과 전체 기준(페이지와 무관), 금액 없는 건은 0으로 계산"

type PaymentsTotalProps = {
  /** 아직 첫 응답 전이면 null → 스켈레톤 */
  summary: { total: number; totalAmount: number } | null
  /** 조건을 바꿔 새 결과를 받는 중(이전 결과 표시 중)이면 흐리게 */
  stale?: boolean
}

/**
 * 목록 결과 건수·금액 합계 한 줄 (F017): "N건 · 합계 ₩X"
 * - 결과가 0건이어도 "0건 · 합계 ₩0"을 보여 조건이 적용됐음을 알린다
 * - 합계 기준은 툴팁으로, 스크린 리더는 아이콘 버튼 레이블로 읽는다
 */
export function PaymentsTotal({ summary, stale = false }: PaymentsTotalProps) {
  if (!summary) return <Skeleton className="h-5 w-44" />

  return (
    <div
      className={cn("flex items-center gap-1 text-sm", stale && "opacity-60 transition-opacity")}
      aria-live="polite"
    >
      <p className="tabular-nums">
        <span className="font-medium">{formatNumber(summary.total)}건</span>
        <span className="text-muted-foreground"> · 합계 </span>
        <span className="font-medium">{formatCurrency(summary.totalAmount)}</span>
      </p>
      <Tooltip>
        <TooltipTrigger render={<Button size="icon-xs" variant="ghost" aria-label={`합계 기준: ${TOTAL_RULE}`} />}>
          <Info />
        </TooltipTrigger>
        <TooltipContent>{TOTAL_RULE}</TooltipContent>
      </Tooltip>
    </div>
  )
}
