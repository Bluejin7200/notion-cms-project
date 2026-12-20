import type { NextRequest } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { toCompactDate, toKstDateString } from "@/lib/date-kst"
import { buildAttachmentDisposition } from "@/lib/http/content-disposition"
import { notionErrorResponse } from "@/lib/notion/errors"
import { CSV_BOM, toPaymentsCsvHeader, toPaymentsCsvRow } from "@/lib/payments/csv"
import { listPaymentRecords } from "@/lib/payments/data"
import { filterPayments } from "@/lib/payments/query"
import type { PaymentListRecord } from "@/lib/payments/types"
import { paymentsFilterSchema } from "@/lib/validations/payments-query"

// 지급 요청 목록 CSV 내보내기: GET /api/payments/export?q=&status=&overdue=true&upcoming=true&category= (F018)
// - 목록과 같은 검색·필터·정렬, page·pageSize는 무시 (paymentsFilterSchema에 없어 버려짐)
// - 데이터는 목록과 같은 60초 캐시(listPaymentRecords) → 목록과 같은 반영 시점
// - 본문은 ReadableStream으로 나눠 보낸다: Vercel 버퍼 응답 4.5MB 상한 회피 (ROADMAP 가정 15)
// - 계좌·증빙·메모·반려 사유는 캐시 레코드·CSV 열 어디에도 없다 (F008·F018)
// - 정적 세그먼트 export는 동적 [id]보다 우선한다 (v1 진행 메모 T069)

/** 한 번에 인코딩해 보내는 행 수 */
const ROWS_PER_CHUNK = 500

/** BOM·머리글 → 행 묶음 순서로 내보내는 스트림 (소비자가 읽을 때마다 한 묶음씩 만든다) */
function toCsvStream(records: readonly PaymentListRecord[], today: string): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  let index = 0
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(CSV_BOM + toPaymentsCsvHeader()))
    },
    pull(controller) {
      if (index >= records.length) {
        controller.close()
        return
      }
      const chunk = records
        .slice(index, index + ROWS_PER_CHUNK)
        .map((record) => toPaymentsCsvRow(record, today))
        .join("")
      index += ROWS_PER_CHUNK
      controller.enqueue(encoder.encode(chunk))
    },
  })
}

export async function GET(request: NextRequest) {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  const params = Object.fromEntries(request.nextUrl.searchParams)
  const result = paymentsFilterSchema.safeParse(params)
  if (!result.success) {
    return apiError(result.error.issues[0]?.message ?? "잘못된 조회 조건입니다.")
  }

  // 오늘·연체·파일명 날짜는 서버에서 KST 기준으로
  const today = toKstDateString(new Date())
  let records: PaymentListRecord[]
  try {
    records = filterPayments(result.data, await listPaymentRecords(), today)
  } catch (error) {
    // 목록과 같은 규칙: 없음 → 502 "Notion 연결을 확인해 주세요.", 429 → 503
    return notionErrorResponse(error, "list")
  }

  const compactDate = toCompactDate(today)
  return new Response(toCsvStream(records, today), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": buildAttachmentDisposition(`지급요청_${compactDate}.csv`, `payments-${compactDate}.csv`),
      "Cache-Control": "private, no-store",
    },
  })
}
