// 지급 내역서 공개용 타입 (F014·F015, 서버·클라이언트 공용)
// 공개 페이지·PDF는 로그인 없이 열리므로 여기 있는 필드만 노출한다
// 노출 금지: 메모, 반려 사유, 증빙 URL, Notion URL, 마지막 수정 시각(lastEditedTime), 페이지 ID, 계좌 마스킹 경고 플래그

import type { IsoDate } from "@/lib/payments/types"

export type PaymentStatement = {
  title: string
  requester: string
  payee: string
  /** 마스킹된 계좌. 마스킹 형식이 아니면 "(가려짐)", 비어 있으면 빈 문자열 */
  account: string
  /** 원 단위 정수, 비어 있으면 null */
  amount: number | null
  /** 분류 옵션 이름, 비어 있으면 null */
  category: string | null
  /** 지급 예정일 (KST 날짜), 비어 있으면 null */
  dueDate: IsoDate | null
  /** 지급일 = 처리일 (KST 날짜), 비어 있으면 null (화면·PDF에는 "-") */
  paidDate: IsoDate | null
  /** 발급 일시 (KST "YYYY-MM-DD HH:mm") — 페이지·PDF를 만든 시각 */
  issuedAt: string
  /** 링크 만료일 (KST 날짜) */
  expiresAt: IsoDate
  /** 상태 표시 문구 (지급완료 고정) */
  statusLabel: string
  /** PDF 다운로드 파일명 (한글) */
  fileName: string
}

/** 링크 발급 API(POST /api/payments/[id]/statement-link) 응답 */
export type StatementLinkResponse = {
  /** /statements/<id>?t=<토큰> */
  path: string
  /** 링크 만료 시각 (ISO 8601) */
  expiresAt: string
}

/** 지급완료가 아닌 건에 발급을 요청했을 때 (422) */
export const STATEMENT_NOT_PAID_MESSAGE = "지급완료 건만 내역서를 발급할 수 있습니다."
