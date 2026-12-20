// 지급 요청 판별 규칙 (서버·클라이언트 공용 순수 함수)
// - 연체 (F007), 임박 (F019), 계좌 마스킹 (F008), 증빙 링크 (F002)

import { addDays } from "@/lib/date-kst"
import type { EvidenceLink, IsoDate, PaymentStatusOrUnknown } from "@/lib/payments/types"

/** 연체·임박 판단 대상 상태 (반려·지급완료·알 수 없음은 지급 대상이 아님) */
const OVERDUE_TARGET_STATUSES: ReadonlySet<PaymentStatusOrUnknown> = new Set(["requested", "approved"])

/** 임박 범위: 오늘 포함 7일 (PRD 결정 11) */
export const UPCOMING_DAYS = 7

/**
 * 연체 여부: 지급 예정일 < 오늘 && 상태가 요청·승인
 * 예정일이 비었으면 연체가 아니다. 날짜는 모두 KST YYYY-MM-DD라 사전순 비교가 날짜순과 같다
 */
export function isOverdue(
  payment: { status: PaymentStatusOrUnknown; dueDate: IsoDate | null },
  today: IsoDate,
): boolean {
  if (payment.dueDate === null || payment.dueDate === "") return false
  return OVERDUE_TARGET_STATUSES.has(payment.status) && payment.dueDate < today
}

/**
 * 임박 여부 (F019): 상태가 요청·승인 && 오늘 ≤ 지급 예정일 ≤ 오늘 + (days - 1)일
 * 연체(예정일 < 오늘)와 겹치지 않는다. 예정일이 비었으면 임박이 아니다
 */
export function isUpcoming(
  payment: { status: PaymentStatusOrUnknown; dueDate: IsoDate | null },
  today: IsoDate,
  days: number = UPCOMING_DAYS,
): boolean {
  if (payment.dueDate === null || payment.dueDate === "") return false
  if (!OVERDUE_TARGET_STATUSES.has(payment.status)) return false
  return today <= payment.dueDate && payment.dueDate <= addDays(today, days - 1)
}

/**
 * 계좌 마스킹 형식: `<은행명> ***-<숫자 4자리>` (예: `국민 ***-1234`)
 * 은행명은 공백 없는 문자열, 앞뒤 공백·자릿수 차이는 형식 불일치로 본다 (판별 실패 시 가림이 안전 쪽)
 */
export const ACCOUNT_MASK_PATTERN = /^\S+ \*{3}-\d{4}$/

/** 가림 처리 시 원문 대신 보여 줄 값 */
export const HIDDEN_ACCOUNT_TEXT = "(가려짐)"

export function isMaskedAccount(value: string): boolean {
  return ACCOUNT_MASK_PATTERN.test(value)
}

/** 응답에 담을 계좌 값. 마스킹 형식이 아니면 원문 대신 가림 + 경고 */
export function toSafeAccount(value: string): { account: string; warning: boolean } {
  if (value === "") return { account: "", warning: false }
  if (isMaskedAccount(value)) return { account: value, warning: false }
  return { account: HIDDEN_ACCOUNT_TEXT, warning: true }
}

/** 증빙 링크 판정. http/https 절대 주소만 링크로 허용 (javascript: 등 차단) */
export function toEvidenceLink(url: string | null): EvidenceLink {
  if (url === null || url.trim() === "") return { kind: "none" }

  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return { kind: "invalid" }
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { kind: "invalid" }
  }
  return { kind: "valid", url: parsed.href }
}
