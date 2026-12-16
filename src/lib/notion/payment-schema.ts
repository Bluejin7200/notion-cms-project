// 지급 요청 Notion 데이터베이스의 속성 이름 (Notion 화면의 속성 이름과 정확히 일치해야 함)
// 속성 이름을 Notion에서 바꾸면 이 파일만 고치면 되도록 한 곳에 모아 둔다
export const PAYMENT_PROPERTY_NAMES = {
  title: "제목",
  requester: "요청자",
  payee: "수령처",
  account: "계좌",
  amount: "금액",
  dueDate: "지급 예정일",
  status: "상태",
  category: "분류",
  evidence: "증빙",
  rejectReason: "반려 사유",
  processedDate: "처리일",
  memo: "메모",
} as const

export type PaymentPropertyKey = keyof typeof PAYMENT_PROPERTY_NAMES

/** Notion rich_text 항목 1개의 최대 길이 (반려 사유 상한과 같음) */
export const NOTION_RICH_TEXT_MAX_LENGTH = 2000
