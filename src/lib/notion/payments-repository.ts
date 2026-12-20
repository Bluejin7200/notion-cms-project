import "server-only"

import { APIErrorCode, APIResponseError, isFullPage } from "@notionhq/client"

import { getDataSourceId, getNotionClient } from "@/lib/notion/client"
import { toPaymentRecord, type PageUpdateProperties } from "@/lib/notion/payment-mapper"
import type { PaymentRecord } from "@/lib/payments/types"

// PRD F001 상한. Notion 쿼리 1회 결과 한도(10,000건)와 같다
export const MAX_RECORDS = 10_000
// dataSources.query의 page_size 최대값
export const PAGE_SIZE = 100

export const RECORD_LIMIT_WARNING = "[notion] 지급 요청이 10,000건을 넘어 일부만 조회했습니다."

/**
 * 지급 요청 data source 전체를 100건씩 순차 조회해 PaymentRecord로 변환한다.
 * - 정렬은 하지 않는다 (Notion은 정렬 없이 순서를 보장하지 않으므로 앱에서 정렬)
 * - 10,000건 초과 시 상한까지만 반환하고 경고 로그를 남긴다 (사용자 확정 기본안, 2026-12-17)
 * - 429·5xx 재시도는 SDK 자동 재시도(기본 2회, Retry-After 존중)에 맡기고, 그 뒤의 오류는 그대로 전파한다
 *   (HTTP 응답 매핑은 Route Handler에서 notionErrorResponse로)
 * - dataSourceId를 생략하면 환경변수 값을 쓴다 (캐시 계층은 캐시 키와 같은 값을 넘김)
 */
export async function queryAllPaymentRecords(
  dataSourceId: string = getDataSourceId(),
): Promise<PaymentRecord[]> {
  const client = getNotionClient()

  const records: PaymentRecord[] = []
  let fetched = 0
  let truncated = false
  let cursor: string | undefined

  do {
    const response = await client.dataSources.query({
      data_source_id: dataSourceId,
      page_size: PAGE_SIZE,
      start_cursor: cursor,
    })

    fetched += response.results.length
    // 속성이 없는 부분 응답·data source 항목은 제외
    for (const result of response.results) {
      if (isFullPage(result)) records.push(toPaymentRecord(result))
    }

    // Notion이 10,000건에서 결과를 자른 경우 has_more: false + request_status incomplete로 온다
    if (response.request_status?.type === "incomplete") truncated = true

    cursor = response.has_more ? (response.next_cursor ?? undefined) : undefined

    // 직접 반복의 안전장치: 상한에 도달했는데 더 남아 있으면 중단
    if (fetched >= MAX_RECORDS && cursor) {
      truncated = true
      break
    }
  } while (cursor)

  if (truncated) console.warn(RECORD_LIMIT_WARNING)

  return records.length > MAX_RECORDS ? records.slice(0, MAX_RECORDS) : records
}

/**
 * 지급 요청 1건을 캐시 없이 조회한다. 없거나(object_not_found) 휴지통에 있거나 속성을 읽을 수 없는 부분 응답이면 null.
 * 휴지통 페이지의 retrieve 응답(200 + in_trash 또는 404)은 실측하지 않아 둘 다 없는 건으로 처리한다 (T138)
 * 다른 data source의 페이지인지 검증(parent 검증)은 PRD 비범위(보안 강화)라 하지 않는다.
 */
export async function getPaymentRecord(id: string): Promise<PaymentRecord | null> {
  try {
    const page = await getNotionClient().pages.retrieve({ page_id: id })
    return isFullPage(page) && !page.in_trash ? toPaymentRecord(page) : null
  } catch (error) {
    if (APIResponseError.isAPIResponseError(error) && error.code === APIErrorCode.ObjectNotFound) {
      return null
    }
    throw error
  }
}

/**
 * 지급 요청 1건의 속성을 갱신하고 갱신된 레코드를 돌려준다.
 * - PATCH는 SDK가 500·503을 재시도하지 않아 중복 쓰기가 없고, 429만 자동 재시도한다 (T003 결론)
 * - 응답이 부분 페이지면 한 번 더 조회한다. 그사이 페이지가 사라졌으면 null
 * - 그 밖의 Notion 오류(validation_error·conflict_error 등)는 그대로 전파한다
 */
export async function updatePaymentPage(
  id: string,
  properties: PageUpdateProperties,
): Promise<PaymentRecord | null> {
  const page = await getNotionClient().pages.update({ page_id: id, properties })
  return isFullPage(page) ? toPaymentRecord(page) : getPaymentRecord(id)
}
