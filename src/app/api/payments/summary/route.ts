import { NextResponse } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { toKstDateString } from "@/lib/date-kst"
import { notionErrorResponse } from "@/lib/notion/errors"
import { listPaymentsSnapshot } from "@/lib/payments/data"
import { buildPaymentsPreview } from "@/lib/payments/preview"
import { summarizePayments } from "@/lib/payments/summary"
import type { PaymentsSummaryWithPreview, WithFetchedAt } from "@/lib/payments/types"

// 대시보드 요약 조회: GET /api/payments/summary (F005·F006·F007·F019)
// - proxy.ts matcher에 /api가 없으므로 여기서 직접 세션을 확인한다
// - 목록과 같은 데이터 진입점(listPaymentsSnapshot = getCachedPaymentsSnapshot, 태그 payments 60초)을 써서
//   Notion 조회를 늘리지 않고, 상태 변경·새로고침 시 목록과 함께 만료된다 (F009)
// - 오늘·이번 주·이번 달·연체 판단은 서버에서 KST 기준 (운영 서버가 UTC여도 동일)
// - preview: 연체·임박 미리보기(각 상위 5건 + 전체 건수, F019). 별도 API 없이 같은 스냅샷으로 계산해 대시보드 요청 1회 유지
// - fetchedAt: 이 데이터를 Notion에서 가져와 캐시에 저장한 시각 (F016)
export async function GET() {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const today = toKstDateString(new Date())
  try {
    const { records, fetchedAt } = await listPaymentsSnapshot()
    return NextResponse.json<WithFetchedAt<PaymentsSummaryWithPreview>>({
      ...summarizePayments(records, today),
      preview: buildPaymentsPreview(records, today),
      fetchedAt,
    })
  } catch (error) {
    // 목록과 같은 조회이므로 "없음"도 data source 설정 문제 → 502
    return notionErrorResponse(error, "list")
  }
}
