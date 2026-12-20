import type { ReactNode } from "react"
import { Download } from "lucide-react"

import { PaymentStatusBadge } from "@/components/payments/payment-status-badge"
import { buttonVariants } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { formatCurrency, formatIsoDate } from "@/lib/format"
import type { PaymentStatement } from "@/lib/statements/types"
import { cn } from "@/lib/utils"

const EMPTY_VALUE = "-"

// 정의 목록 한 줄: 모바일은 위아래, sm 이상은 왼쪽 라벨·오른쪽 값
function StatementRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium break-words">{children}</dd>
    </div>
  )
}

/**
 * 지급 내역서 본문 (서버 컴포넌트, 표시만)
 * - PaymentStatement에 있는 필드만 표시 (메모·반려 사유·증빙·Notion 주소·페이지 id는 타입에 없음)
 * - 인쇄해도 읽을 수 있게 그림자·배경 없이 단순 구성
 * - PDF 다운로드는 일반 링크(GET + download): 요청자 브라우저가 그대로 파일로 저장 (인쇄 시 숨김)
 */
export function StatementView({ statement, pdfHref }: { statement: PaymentStatement; pdfHref: string }) {
  return (
    <Card className="print:border-0 print:shadow-none">
      <CardHeader>
        <CardDescription>지급 내역서</CardDescription>
        <CardTitle className="text-xl">
          <h1 className="break-words">{statement.title || "(제목 없음)"}</h1>
        </CardTitle>
        <div>
          <PaymentStatusBadge status="paid" />
        </div>
      </CardHeader>
      <CardContent>
        <dl className="divide-y border-y">
          <StatementRow label="요청자">{statement.requester || EMPTY_VALUE}</StatementRow>
          <StatementRow label="수령처">{statement.payee || EMPTY_VALUE}</StatementRow>
          <StatementRow label="계좌">{statement.account || EMPTY_VALUE}</StatementRow>
          <StatementRow label="금액">
            <span className="tabular-nums">
              {statement.amount === null ? EMPTY_VALUE : formatCurrency(statement.amount)}
            </span>
          </StatementRow>
          <StatementRow label="분류">{statement.category ?? EMPTY_VALUE}</StatementRow>
          <StatementRow label="지급 예정일">
            <span className="tabular-nums">
              {statement.dueDate ? formatIsoDate(statement.dueDate) : EMPTY_VALUE}
            </span>
          </StatementRow>
          <StatementRow label="지급일">
            <span className="tabular-nums">
              {statement.paidDate ? formatIsoDate(statement.paidDate) : EMPTY_VALUE}
            </span>
          </StatementRow>
        </dl>
      </CardContent>
      <CardFooter className="flex flex-col items-start gap-1 text-xs text-muted-foreground sm:flex-row sm:items-center sm:gap-3">
        <span className="tabular-nums">발급 일시 {statement.issuedAt} (KST)</span>
        <span aria-hidden className="hidden sm:inline">·</span>
        <span className="tabular-nums">링크 만료일 {formatIsoDate(statement.expiresAt)}</span>
        <a
          href={pdfHref}
          download={statement.fileName}
          className={cn(buttonVariants({ size: "sm" }), "mt-2 w-full sm:mt-0 sm:ml-auto sm:w-auto print:hidden")}
        >
          <Download data-icon="inline-start" />
          PDF 다운로드
        </a>
      </CardFooter>
    </Card>
  )
}
