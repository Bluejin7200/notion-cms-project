import type { Metadata } from "next"

import { PageHeader } from "@/components/common/page-header"
import { PaymentPreviewLists } from "@/components/payments/payment-preview-lists"
import { PaymentsSummaryLastUpdated, PaymentSummaryCards } from "@/components/payments/payment-summary-cards"
import { PaymentsRefreshButton } from "@/components/payments/payments-refresh-button"

export const metadata: Metadata = {
  title: "대시보드",
}

// 지급 현황 대시보드: Notion 집계(GET /api/payments/summary)를 클라이언트에서 조회
// 목록과 같은 60초 서버 캐시를 쓰며, 새로고침 버튼으로 즉시 갱신. 버튼 옆에 데이터 조회 시각(F016)
export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="대시보드"
        description="지급 현황을 한눈에 확인하세요."
        actions={
          <>
            <PaymentsSummaryLastUpdated />
            <PaymentsRefreshButton />
          </>
        }
      />
      <PaymentSummaryCards />
      {/* 연체·7일 내 상위 5건 (F019): 요약과 같은 응답을 읽는다 */}
      <PaymentPreviewLists />
    </>
  )
}
