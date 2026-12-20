import { NextResponse, type NextRequest } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { toKstDateString } from "@/lib/date-kst"
import { notionErrorResponse } from "@/lib/notion/errors"
import { listPaymentsSnapshot } from "@/lib/payments/data"
import { queryPayments } from "@/lib/payments/query"
import type { PaymentsResponse, WithFetchedAt } from "@/lib/payments/types"
import { paymentsQuerySchema } from "@/lib/validations/payments-query"

// 지급 요청 목록 조회: GET /api/payments?q=&status=&overdue=true&category=&page=&pageSize=
// - 응답 { items, total, totalAmount, page, pageSize, fetchedAt } — total·totalAmount는 필터 결과 전체 기준 (F017)
// - fetchedAt: 이 데이터를 Notion에서 가져와 캐시에 저장한 시각 (F016, 요약 응답과 같은 캐시 항목이면 같은 값)
// - proxy.ts matcher에 /api가 없으므로 여기서 직접 세션을 확인한다
// - Route Handler는 기본적으로 캐시되지 않음 (Next 16 route-handlers.md). 60초 태그 캐시는 데이터 계층(listPaymentRecords)에 적용
// - Notion 오류는 notionErrorResponse로 404·409·502·503 + 고정 문구 응답 (원문 메시지 노출 금지)
// - 응답 items는 toListItem을 거쳐 계좌·증빙·메모·반려 사유를 포함하지 않는다 (F008)
export async function GET(request: NextRequest) {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const params = Object.fromEntries(request.nextUrl.searchParams)
  const result = paymentsQuerySchema.safeParse(params)
  if (!result.success) {
    return apiError(result.error.issues[0]?.message ?? "잘못된 조회 조건입니다.")
  }

  // 오늘·연체 판단은 서버에서 KST 기준으로 (운영 서버가 UTC여도 동일)
  const today = toKstDateString(new Date())
  try {
    const { records, fetchedAt } = await listPaymentsSnapshot()
    return NextResponse.json<WithFetchedAt<PaymentsResponse>>({
      ...queryPayments(result.data, records, today),
      fetchedAt,
    })
  } catch (error) {
    // 목록 조회의 "없음"은 data source 설정 문제 → 502 "Notion 연결을 확인해 주세요."
    return notionErrorResponse(error, "list")
  }
}
