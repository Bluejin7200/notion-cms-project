"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, ExternalLink, ShieldAlert, TriangleAlert } from "lucide-react"

import { SessionExpiredAlert } from "@/components/common/session-expired-alert"
import { OverdueBadge } from "@/components/payments/overdue-badge"
import { PaymentActions } from "@/components/payments/payment-actions"
import { PaymentStatusBadge } from "@/components/payments/payment-status-badge"
import { StatementLinkButton } from "@/components/payments/statement-link-button"
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button, buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { isApiRequestError, isUnauthorizedError } from "@/lib/api/client"
import { paymentDetailQueryOptions } from "@/lib/api/payments"
import { formatCurrency, formatIsoDate } from "@/lib/format"
import type { EvidenceLink, PaymentDetail as PaymentDetailData } from "@/lib/payments/types"
import { cn } from "@/lib/utils"

const LIST_HREF = "/dashboard/payments"
const EMPTY_VALUE = "-"
const NOT_FOUND_MESSAGE = "지급 요청을 찾을 수 없습니다."

// 목록으로 돌아가는 링크 (이전 검색 조건은 브라우저 뒤로 가기로 유지됨)
function BackToListLink({ label = "목록으로" }: { label?: string }) {
  return (
    <Link href={LIST_HREF} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "w-fit")}>
      <ArrowLeft data-icon="inline-start" />
      {label}
    </Link>
  )
}

// 정의 목록 한 줄 (wide면 데스크톱 2열 배치에서도 한 줄 전체 사용)
function DetailItem({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1", wide && "sm:col-span-2")}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{children}</dd>
    </div>
  )
}

// 증빙: http/https만 새 탭 링크, 그 외는 텍스트만 (javascript: 등은 a 요소를 만들지 않음, F002)
function EvidenceValue({ evidence }: { evidence: EvidenceLink }) {
  if (evidence.kind === "valid") {
    return (
      <a
        href={evidence.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 break-all text-primary underline underline-offset-4"
      >
        증빙 문서 열기
        <ExternalLink className="size-3.5 shrink-0" aria-hidden />
        <span className="sr-only">(새 탭에서 열림)</span>
      </a>
    )
  }
  if (evidence.kind === "invalid") {
    return <span className="text-muted-foreground">유효하지 않은 링크</span>
  }
  return <span className="text-muted-foreground">증빙 없음</span>
}

// Notion 원본 페이지 (담당자용, F016): https 주소만 서버에서 넘어오고 없으면 숨김.
// 지급완료·반려 건의 정정은 Notion에서 직접 하므로 처리 버튼과 함께 둔다
function NotionLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm text-primary underline underline-offset-4"
    >
      Notion에서 열기
      <ExternalLink className="size-3.5 shrink-0" aria-hidden />
      <span className="sr-only">(새 탭에서 열림)</span>
    </a>
  )
}

function DetailSkeleton() {
  return (
    <Card aria-busy="true" aria-label="지급 요청 불러오는 중">
      <CardHeader>
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-5 w-24" />
      </CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-2">
        {Array.from({ length: 8 }, (_, index) => (
          <div key={index} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-5 w-3/4" />
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

function DetailBody({ payment }: { payment: PaymentDetailData }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">
          {/* 다른 화면의 PageHeader처럼 페이지 제목을 h1로 (모양은 CardTitle 그대로, T091) */}
          <h1>{payment.title || "(제목 없음)"}</h1>
        </CardTitle>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="flex flex-wrap items-center gap-1">
            <PaymentStatusBadge status={payment.status} />
            {payment.isOverdue && <OverdueBadge />}
          </div>
          {payment.notionUrl && <NotionLink url={payment.notionUrl} />}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {payment.accountMaskWarning && (
          <Alert>
            <ShieldAlert />
            <AlertTitle>계좌 정보를 가렸습니다.</AlertTitle>
            <AlertDescription>
              마스킹 형식이 아닌 계좌 값이 있어 가렸습니다. Notion에서 확인하세요.
            </AlertDescription>
          </Alert>
        )}
        <dl className="grid gap-6 sm:grid-cols-2">
          <DetailItem label="요청자">{payment.requester || EMPTY_VALUE}</DetailItem>
          <DetailItem label="수령처">{payment.payee || EMPTY_VALUE}</DetailItem>
          <DetailItem label="계좌">
            {payment.account || EMPTY_VALUE}
            {payment.accountMaskWarning && (
              <span className="ml-1 text-xs font-normal text-warning">마스킹 형식 아님</span>
            )}
          </DetailItem>
          <DetailItem label="금액">
            <span className="tabular-nums">
              {payment.amount === null ? EMPTY_VALUE : formatCurrency(payment.amount)}
            </span>
          </DetailItem>
          <DetailItem label="지급 예정일">
            <span className="tabular-nums">
              {payment.dueDate ? formatIsoDate(payment.dueDate) : EMPTY_VALUE}
            </span>
          </DetailItem>
          <DetailItem label="분류">{payment.category ?? EMPTY_VALUE}</DetailItem>
          <DetailItem label="증빙">
            <EvidenceValue evidence={payment.evidence} />
          </DetailItem>
          <DetailItem label="처리일">
            <span className="tabular-nums">
              {payment.processedDate ? formatIsoDate(payment.processedDate) : EMPTY_VALUE}
            </span>
          </DetailItem>
          {(payment.status === "rejected" || payment.rejectReason !== "") && (
            <DetailItem label="반려 사유" wide>
              <span className="whitespace-pre-wrap">{payment.rejectReason || EMPTY_VALUE}</span>
            </DetailItem>
          )}
          <DetailItem label="메모" wide>
            <span className="whitespace-pre-wrap">{payment.memo || EMPTY_VALUE}</span>
          </DetailItem>
        </dl>
        <Separator />
        <PaymentActions detail={payment} />
        {/* 지급완료 건만 요청자에게 보낼 내역서 링크 발급 (F014) */}
        {payment.status === "paid" && <StatementLinkButton paymentId={payment.id} />}
      </CardContent>
    </Card>
  )
}

// 지급 요청 상세 (상태에 따라 처리 버튼 표시): 없는 건·조회 실패는 전역 오류 화면이 아니라 이 안에서 안내 (PRD 사용자 여정)
export function PaymentDetail({ id }: { id: string }) {
  const { data, isPending, isError, error, refetch, isRefetching } = useQuery(
    paymentDetailQueryOptions(id)
  )

  if (isError) {
    // 401은 다시 시도해도 같은 결과 → 로그인 안내 (로그인 후 이 상세로 복귀)
    if (isUnauthorizedError(error)) return <SessionExpiredAlert />
    const notFound = isApiRequestError(error) && error.status === 404
    return (
      <div className="flex flex-col gap-4">
        <Alert variant="destructive">
          <TriangleAlert />
          <AlertTitle>{notFound ? NOT_FOUND_MESSAGE : "지급 요청을 불러오지 못했습니다."}</AlertTitle>
          <AlertDescription>
            {notFound ? "삭제되었거나 주소가 잘못되었을 수 있습니다." : error.message}
          </AlertDescription>
          {!notFound && (
            <AlertAction>
              <Button
                size="sm"
                variant="outline"
                disabled={isRefetching}
                onClick={() => void refetch()}
              >
                다시 시도
              </Button>
            </AlertAction>
          )}
        </Alert>
        <BackToListLink label="목록으로 돌아가기" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <BackToListLink />
      {isPending ? <DetailSkeleton /> : <DetailBody payment={data} />}
    </div>
  )
}
