import "server-only"

import { getPaymentRecord } from "@/lib/notion/payments-repository"
import { getCachedPaymentRecords } from "@/lib/payments/cache"
import type { PaymentListRecord, PaymentRecord } from "@/lib/payments/types"

// 지급 요청 데이터 접근 진입점 (서버 전용).
// Route Handler는 이 파일을 통해서만 데이터를 얻는다 → 데이터 소스 교체 시 이 파일 내부만 바꾼다.
// 데이터 소스: Notion (T051). 지급 요청 목업 파일은 더 이상 import하지 않으며 T076에서 삭제
// Notion 오류는 그대로 throw되고, HTTP 응답 매핑은 Route Handler에서 notionErrorResponse로 한다

/** 목록·집계용 지급 요청 전체 (60초 태그 캐시, 계좌·증빙·메모·반려 사유 제외) */
export function listPaymentRecords(): Promise<PaymentListRecord[]> {
  return getCachedPaymentRecords()
}

/** ID로 지급 요청 1건 조회 (캐시 없음, 항상 최신), 없으면 null */
export function findPaymentRecord(id: string): Promise<PaymentRecord | null> {
  return getPaymentRecord(id)
}
