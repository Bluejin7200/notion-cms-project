import type { Metadata } from "next"

import { PageHeader } from "@/components/common/page-header"
import { PaymentsTable } from "@/components/payments/payments-table"
import { PaymentsToolbar } from "@/components/payments/payments-toolbar"
import { Card, CardContent } from "@/components/ui/card"

export const metadata: Metadata = {
  title: "지급 요청",
}

// 대시보드 레이아웃이 세션 쿠키를 읽어 요청 시 렌더링되므로 nuqs(useSearchParams)용 Suspense 경계는 두지 않음
export default function PaymentsPage() {
  return (
    <>
      <PageHeader
        title="지급 요청"
        description="지급 요청을 검색하고 상태·분류·연체 여부로 처리할 건을 찾습니다."
      />
      <Card>
        <CardContent className="flex flex-col gap-4">
          <PaymentsToolbar />
          <PaymentsTable />
        </CardContent>
      </Card>
    </>
  )
}
