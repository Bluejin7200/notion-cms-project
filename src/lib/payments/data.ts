import "server-only"

import { toKstDateString } from "@/lib/date-kst"
import { createMockPaymentRecords } from "@/lib/mock/payments"
import type { PaymentRecord } from "@/lib/payments/types"

// 지급 요청 데이터 접근 진입점 (서버 전용).
// Route Handler는 이 파일을 통해서만 데이터를 얻는다 → 데이터 소스 교체 시 이 파일 내부만 바꾼다.
// 현재는 개발용 목업 — T051에서 Notion으로 교체, T076에서 목업 삭제

/** 지급 요청 전체 목록 */
export async function listPaymentRecords(): Promise<PaymentRecord[]> {
  return createMockPaymentRecords(toKstDateString(new Date()))
}

/** ID로 지급 요청 1건 조회, 없으면 null */
export async function findPaymentRecord(id: string): Promise<PaymentRecord | null> {
  const records = await listPaymentRecords()
  return records.find((record) => record.id === id) ?? null
}
