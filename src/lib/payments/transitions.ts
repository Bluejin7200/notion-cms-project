import type { PaymentStatus, PaymentStatusOrUnknown } from "@/lib/payments/types"

// 지급 요청 상태 전이 규칙 (서버·클라이언트 공용)
// 화면은 버튼 노출에, 서버는 쓰기 직전 재검사에 같은 규칙을 사용한다

export const PAYMENT_ACTIONS = ["approve", "pay", "reject"] as const

export type PaymentAction = (typeof PAYMENT_ACTIONS)[number]

/** 처리 버튼·확인창에 쓰는 동작 라벨 */
export const PAYMENT_ACTION_LABELS: Record<PaymentAction, string> = {
  approve: "승인",
  pay: "지급완료",
  reject: "반려",
}

/** 현재 상태별 허용 동작 (PRD "상태 전이 규칙" 표) */
const ALLOWED_ACTIONS: Record<PaymentStatusOrUnknown, readonly PaymentAction[]> = {
  requested: ["approve", "reject"],
  // 지급 전 취소를 위해 승인 후 반려 허용
  approved: ["pay", "reject"],
  // 최종 상태: 정정은 Notion에서 직접
  paid: [],
  rejected: [],
  // 옵션 이름 불일치: 읽기 전용
  unknown: [],
}

/** 동작별 변경 후 상태 */
const NEXT_STATUS: Record<PaymentAction, PaymentStatus> = {
  approve: "approved",
  pay: "paid",
  reject: "rejected",
}

/** 현재 상태에서 가능한 동작 목록 (호출부가 수정해도 규칙 표에 영향 없도록 복사본 반환) */
export function getAllowedActions(status: PaymentStatusOrUnknown): PaymentAction[] {
  return [...ALLOWED_ACTIONS[status]]
}

/** 현재 상태에서 해당 동작이 허용되는지 */
export function canTransition(status: PaymentStatusOrUnknown, action: PaymentAction): boolean {
  return ALLOWED_ACTIONS[status].includes(action)
}

/** 동작 후 상태 */
export function getNextStatus(action: PaymentAction): PaymentStatus {
  return NEXT_STATUS[action]
}
