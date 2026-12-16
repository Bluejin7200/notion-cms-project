import "server-only"

import { revalidateTag, unstable_cache } from "next/cache"

import { getDataSourceId } from "@/lib/notion/client"
import { queryAllPaymentRecords } from "@/lib/notion/payments-repository"
import type { PaymentListRecord } from "@/lib/payments/types"
import { toListRecord } from "@/lib/payments/views"

// 목록·집계 캐시 (PRD "캐시·반영 정책", ROADMAP 진행 메모 T002)
// - unstable_cache: Vercel 서버리스에서도 요청·배포 사이에 유지되는 데이터 캐시. cacheComponents는 켜지 않음
// - 목록(/api/payments)과 집계(/api/payments/summary)가 같은 항목을 공유 → Notion 전체 조회는 60초에 최대 1회
// - 60초가 지난 뒤 첫 요청은 이전 값을 받고 백그라운드에서 다시 조회한다 (Next stale-while-revalidate 동작)
// - 상세는 캐시하지 않는다 (getPaymentRecord 직접 호출)

export const PAYMENTS_CACHE_TAG = "payments"
export const PAYMENTS_CACHE_SECONDS = 60

// 캐시에는 목록·집계용 필드만 저장한다 (항목당 2MB 상한 → 약 8,000건까지, 민감 필드는 캐시하지 않음).
// 2MB를 넘으면 Next가 저장만 건너뛰므로(운영: 경고 로그) 매 요청 전체 조회로 동작한다
// dataSourceId는 인수로 받아 캐시 키에 포함한다 (unstable_cache는 인수를 키에 넣음).
// Vercel 데이터 캐시는 배포를 넘어 유지되므로, ID를 바꾸고 재배포해도 이전 DB 값이 나오지 않게 한다
async function loadPaymentListRecords(dataSourceId: string): Promise<PaymentListRecord[]> {
  const records = await queryAllPaymentRecords(dataSourceId)
  return records.map(toListRecord)
}

const cachedPaymentListRecords = unstable_cache(loadPaymentListRecords, ["payments-records"], {
  tags: [PAYMENTS_CACHE_TAG],
  revalidate: PAYMENTS_CACHE_SECONDS,
})

/**
 * 목록·집계용 지급 요청 레코드 (60초 태그 캐시). 조회 오류는 캐시하지 않고 그대로 전파된다.
 * 환경변수 오류도 호출 시점에 throw되므로 Route Handler의 try/catch에서 처리된다
 */
export async function getCachedPaymentRecords(): Promise<PaymentListRecord[]> {
  return cachedPaymentListRecords(getDataSourceId())
}

/**
 * 캐시 즉시 만료 (Route Handler에서 상태 변경 성공 후·새로고침 시 호출).
 * { expire: 0 }: 오래된 값을 보여주지 않고 다음 요청이 새로 조회한다. updateTag는 Server Action 전용이라 쓰지 않음.
 * 열린 페이지의 클라이언트 캐시는 갱신하지 않으므로 TanStack Query 무효화를 함께 한다.
 */
export function expirePaymentsCache(): void {
  revalidateTag(PAYMENTS_CACHE_TAG, { expire: 0 })
}
