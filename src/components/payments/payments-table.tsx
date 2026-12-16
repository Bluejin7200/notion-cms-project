"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { FileSearch, TriangleAlert } from "lucide-react"

import { DataPagination } from "@/components/common/data-pagination"
import { EmptyState } from "@/components/common/empty-state"
import { SessionExpiredAlert } from "@/components/common/session-expired-alert"
import { OverdueBadge } from "@/components/payments/overdue-badge"
import { PaymentStatusBadge } from "@/components/payments/payment-status-badge"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { usePaymentsParams } from "@/hooks/use-payments-params"
import { isUnauthorizedError } from "@/lib/api/client"
import { normalizePaymentsParams, paymentsQueryOptions } from "@/lib/api/payments"
import { formatCurrency, formatIsoDate } from "@/lib/format"
import { PAYMENTS_PAGE_SIZE } from "@/lib/payments/types"
import { cn } from "@/lib/utils"

const COLUMN_COUNT = 6
const EMPTY_VALUE = "-"

// 모바일에서는 분류 컬럼을 숨겨 가로 폭을 줄임 (나머지는 Table 컨테이너 가로 스크롤)
const CATEGORY_CELL_CLASS = "hidden md:table-cell"

// 지급 요청 목록: URL 조건 → TanStack Query 조회 → 테이블/로딩/빈 상태/오류 표시
// 계좌는 목록 응답에 없고 화면에도 표시하지 않음 (F008)
export function PaymentsTable() {
  const [params, setParams] = usePaymentsParams()
  const { status, overdue } = params
  // 범위 밖 URL 값은 보정한 값으로 조회 (URL 자체는 아래 effect에서 고침)
  const { q, page } = normalizePaymentsParams(params)
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    paymentsQueryOptions({
      q,
      status: status ?? undefined,
      overdue,
      page,
      pageSize: PAYMENTS_PAGE_SIZE,
    })
  )

  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0
  const hasFilters = q !== "" || status !== null || overdue

  // URL의 page·q가 API 검증 범위 밖이면 보정한 값으로 URL을 고친다 (page 1은 URL에서 제거)
  useEffect(() => {
    if (params.page !== page || params.q !== q) {
      void setParams({ q: q || null, page: page === 1 ? null : page })
    }
  }, [params.page, params.q, page, q, setParams])

  // URL의 페이지 번호가 범위를 벗어나면(예: 다른 곳에서 처리돼 건수 감소, 잘못된 링크) 마지막 페이지로 보정
  useEffect(() => {
    if (totalPages > 0 && page > totalPages) void setParams({ page: totalPages })
  }, [page, totalPages, setParams])

  if (isError) {
    // 401은 다시 시도해도 같은 결과(4xx는 자동 재시도도 안 함) → 로그인 안내
    if (isUnauthorizedError(error)) return <SessionExpiredAlert />
    return (
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertTitle>지급 요청 목록을 불러오지 못했습니다.</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
        <AlertAction>
          <Button size="sm" variant="outline" onClick={() => void refetch()}>
            다시 시도
          </Button>
        </AlertAction>
      </Alert>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Table className={cn(isPlaceholderData && "opacity-60 transition-opacity")}>
        <TableHeader>
          <TableRow>
            <TableHead>제목</TableHead>
            <TableHead>수령처</TableHead>
            <TableHead className="text-right">금액</TableHead>
            <TableHead>지급 예정일</TableHead>
            <TableHead className={CATEGORY_CELL_CLASS}>분류</TableHead>
            <TableHead>상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending ? (
            Array.from({ length: PAYMENTS_PAGE_SIZE }, (_, index) => (
              <TableRow key={index}>
                {Array.from({ length: COLUMN_COUNT }, (_, cell) => (
                  <TableCell key={cell} className={cell === 4 ? CATEGORY_CELL_CLASS : undefined}>
                    <Skeleton className="h-5 w-full" />
                  </TableCell>
                ))}
              </TableRow>
            ))
          ) : data.items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={COLUMN_COUNT}>
                {hasFilters ? (
                  <EmptyState
                    icon={FileSearch}
                    title="조건에 맞는 지급 요청이 없습니다."
                    description="검색어나 상태·연체 조건을 바꿔보세요."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void setParams({ q: null, status: null, overdue: null, page: null })
                        }
                      >
                        조건 초기화
                      </Button>
                    }
                  />
                ) : (
                  <EmptyState
                    icon={FileSearch}
                    title="지급 요청이 없습니다."
                    description="Notion에서 지급 요청을 등록하면 이곳에 표시됩니다."
                  />
                )}
              </TableCell>
            </TableRow>
          ) : (
            data.items.map((payment) => (
              <TableRow key={payment.id} className="animate-in duration-300 fade-in">
                <TableCell className="font-medium">
                  {/* 키보드 접근을 위해 행 대신 제목 셀을 링크로 */}
                  <Link
                    href={`/dashboard/payments/${encodeURIComponent(payment.id)}`}
                    className="underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {payment.title || "(제목 없음)"}
                  </Link>
                </TableCell>
                <TableCell>{payment.payee || EMPTY_VALUE}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {payment.amount === null ? EMPTY_VALUE : formatCurrency(payment.amount)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {payment.dueDate ? formatIsoDate(payment.dueDate) : EMPTY_VALUE}
                </TableCell>
                <TableCell className={CATEGORY_CELL_CLASS}>
                  {payment.category ?? EMPTY_VALUE}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <PaymentStatusBadge status={payment.status} />
                    {payment.isOverdue && <OverdueBadge />}
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {data && (
        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
          <p className="text-sm text-muted-foreground">총 {data.total}건</p>
          <DataPagination
            className="sm:mx-0 sm:w-auto"
            page={page}
            totalPages={totalPages}
            onPageChange={(next) => void setParams({ page: next })}
          />
        </div>
      )}
    </div>
  )
}
