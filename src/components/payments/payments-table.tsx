"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { FileSearch, TriangleAlert } from "lucide-react"

import { DataPagination } from "@/components/common/data-pagination"
import { EmptyState } from "@/components/common/empty-state"
import { SessionExpiredAlert } from "@/components/common/session-expired-alert"
import { LastUpdated } from "@/components/payments/last-updated"
import { OverdueBadge } from "@/components/payments/overdue-badge"
import { PaymentStatusBadge } from "@/components/payments/payment-status-badge"
import { PaymentsTotal } from "@/components/payments/payments-total"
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
import { PAYMENTS_PAGE_SIZE, type PaymentListItem } from "@/lib/payments/types"
import { cn } from "@/lib/utils"

const COLUMN_COUNT = 6
const EMPTY_VALUE = "-"

// 열 숨김은 화면 폭이 아니라 표 영역 폭(컨테이너 쿼리) 기준 (T091)
// 768px처럼 사이드바가 보이는 태블릿은 화면은 넓어도 표 영역이 430px 정도라 화면 폭 기준이면 상태 열이 밀려남
// - 표 영역 36rem(576px) 미만: 수령처·상태 열을 숨기고 상태 배지를 제목 아래에 표시 (수령처는 상세에서 확인)
// - 48rem(768px) 미만: 분류 열 숨김
const PAYEE_CELL_CLASS = "hidden @xl:table-cell"
const STATUS_CELL_CLASS = "hidden @xl:table-cell"
const CATEGORY_CELL_CLASS = "hidden @3xl:table-cell"
// 좁은 표 영역에서 제목 아래에 보이는 상태 배지
const INLINE_STATUS_CLASS = "mt-1 flex flex-wrap items-center gap-1 @xl:hidden"
// 스켈레톤 셀 index → 숨김 클래스 (실제 열과 같은 반응형 규칙)
const CELL_CLASS_BY_INDEX: Record<number, string> = {
  1: PAYEE_CELL_CLASS,
  4: CATEGORY_CELL_CLASS,
  5: STATUS_CELL_CLASS,
}

// 지급 요청 목록: URL 조건 → TanStack Query 조회 → 테이블/로딩/빈 상태/오류 표시
// 계좌는 목록 응답에 없고 화면에도 표시하지 않음 (F008)
export function PaymentsTable() {
  const [params, setParams] = usePaymentsParams()
  const { status, overdue, upcoming, category } = params
  // 범위 밖 URL 값은 보정한 값으로 조회 (URL 자체는 아래 effect에서 고침)
  const { q, page } = normalizePaymentsParams(params)
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useQuery(
    paymentsQueryOptions({
      q,
      status: status ?? undefined,
      overdue,
      upcoming,
      category: category ?? undefined,
      page,
      pageSize: PAYMENTS_PAGE_SIZE,
    })
  )

  const totalPages = data ? Math.ceil(data.total / data.pageSize) : 0
  const hasFilters = q !== "" || status !== null || overdue || upcoming || category !== null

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
    <div className="@container flex flex-col gap-4">
      {/* 결과 건수·합계 (필터 결과 전체 기준, 페이지와 무관) + 데이터 조회 시각 (F016) */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <PaymentsTotal
          summary={data ? { total: data.total, totalAmount: data.totalAmount } : null}
          stale={isPlaceholderData}
        />
        <LastUpdated fetchedAt={data?.fetchedAt} />
      </div>
      <Table className={cn(isPlaceholderData && "opacity-60 transition-opacity")}>
        <TableHeader>
          <TableRow>
            <TableHead>제목</TableHead>
            <TableHead className={PAYEE_CELL_CLASS}>수령처</TableHead>
            <TableHead className="text-right">금액</TableHead>
            <TableHead>지급 예정일</TableHead>
            <TableHead className={CATEGORY_CELL_CLASS}>분류</TableHead>
            <TableHead className={STATUS_CELL_CLASS}>상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isPending ? (
            Array.from({ length: PAYMENTS_PAGE_SIZE }, (_, index) => (
              <TableRow key={index}>
                {Array.from({ length: COLUMN_COUNT }, (_, cell) => (
                  <TableCell key={cell} className={CELL_CLASS_BY_INDEX[cell]}>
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
                    description="검색어나 상태·분류·연체·7일 내 조건을 바꿔보세요."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          void setParams({ q: null, status: null, overdue: null, upcoming: null, category: null, page: null })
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
                {/* 제목만 줄바꿈 허용 (표 기본값은 nowrap) → 좁은 화면에서 금액·지급 예정일이 표 안에 보이게 (T091) */}
                <TableCell className="min-w-28 font-medium whitespace-normal">
                  {/* 키보드 접근을 위해 행 대신 제목 셀을 링크로 */}
                  <Link
                    href={`/dashboard/payments/${encodeURIComponent(payment.id)}`}
                    className="underline-offset-4 hover:underline focus-visible:underline"
                  >
                    {payment.title || "(제목 없음)"}
                  </Link>
                  <div className={INLINE_STATUS_CLASS}>
                    <PaymentStatusBadges status={payment.status} isOverdue={payment.isOverdue} />
                  </div>
                </TableCell>
                <TableCell className={PAYEE_CELL_CLASS}>{payment.payee || EMPTY_VALUE}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {payment.amount === null ? EMPTY_VALUE : formatCurrency(payment.amount)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {payment.dueDate ? formatIsoDate(payment.dueDate) : EMPTY_VALUE}
                </TableCell>
                <TableCell className={CATEGORY_CELL_CLASS}>
                  {payment.category ?? EMPTY_VALUE}
                </TableCell>
                <TableCell className={STATUS_CELL_CLASS}>
                  <div className="flex items-center gap-1">
                    <PaymentStatusBadges status={payment.status} isOverdue={payment.isOverdue} />
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      {data && (
        <div className="flex justify-center sm:justify-end">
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

// 상태 배지 + 연체 배지 (상태 열과 좁은 화면의 제목 아래에서 같이 사용)
function PaymentStatusBadges({ status, isOverdue }: Pick<PaymentListItem, "status" | "isOverdue">) {
  return (
    <>
      <PaymentStatusBadge status={status} />
      {isOverdue && <OverdueBadge />}
    </>
  )
}
