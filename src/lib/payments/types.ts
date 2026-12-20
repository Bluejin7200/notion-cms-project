// 지급 요청 도메인 공통 정의 (서버·클라이언트 공용)
// 주의: 이 파일은 클라이언트에서도 import되므로 @notionhq/client·server-only·node:*·next/* 를 import하지 말 것

/** 웹앱이 다루는 상태 코드값 (Notion 옵션명은 NOTION_STATUS_NAMES로 매핑) */
export const PAYMENT_STATUSES = ["requested", "approved", "paid", "rejected"] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** Notion 옵션 이름이 4개와 다를 때 쓰는 "알 수 없음" 상태 */
export type PaymentStatusOrUnknown = PaymentStatus | "unknown"

/** 상태 코드값 → Notion status 옵션 이름 (Notion 화면에서 설정한 이름과 정확히 일치해야 함) */
export const NOTION_STATUS_NAMES: Record<PaymentStatus, string> = {
  requested: "요청",
  approved: "승인",
  paid: "지급완료",
  rejected: "반려",
}

/** 화면 표시용 상태 라벨 */
export const PAYMENT_STATUS_LABELS: Record<PaymentStatusOrUnknown, string> = {
  requested: "요청",
  approved: "승인",
  paid: "지급완료",
  rejected: "반려",
  unknown: "알 수 없음",
}

/** 분류(select) 옵션. 옵션 밖 값은 원문 그대로 표시하고 집계·필터 대상에서 제외 */
export const PAYMENT_CATEGORIES = ["정산금", "용역비", "경비", "기타"] as const

export type PaymentCategory = (typeof PAYMENT_CATEGORIES)[number]

/** 문자열이 분류 옵션 이름인지 (툴바 Select 값 판별용) */
export function isPaymentCategory(value: string): value is PaymentCategory {
  return (PAYMENT_CATEGORIES as readonly string[]).includes(value)
}

/** 목록 기본 페이지 크기 */
export const PAYMENTS_PAGE_SIZE = 10

/** KST 기준 날짜 문자열 (YYYY-MM-DD) */
export type IsoDate = string

/** Notion 페이지 1건을 변환한 원본 레코드 (서버 내부용, 그대로 응답하지 말 것) */
export type PaymentRecord = {
  /** Notion 페이지 ID */
  id: string
  title: string
  requester: string
  payee: string
  /** Notion에 저장된 계좌 문자열 원문 (마스킹 여부 미검증) */
  account: string
  /** 원 단위 정수, 비어 있으면 null */
  amount: number | null
  /** 지급 예정일, 비어 있으면 null */
  dueDate: IsoDate | null
  status: PaymentStatusOrUnknown
  /** 분류 옵션 이름 (옵션 밖 값도 원문 유지), 비어 있으면 null */
  category: string | null
  /** 증빙 URL 원문 (프로토콜 미검증), 비어 있으면 null */
  evidenceUrl: string | null
  rejectReason: string
  /** 마지막 상태 변경일 (KST 날짜), 비어 있으면 null */
  processedDate: IsoDate | null
  memo: string
  /** Notion last_edited_time (ISO 8601). 상태 변경 시 동시 수정 감지에 사용 */
  lastEditedTime: string
  /** Notion 페이지 주소 (https만, 그 외·없으면 null). 상세 응답에만 담는다 (F016 "Notion에서 열기") */
  notionUrl: string | null
}

/**
 * 목록·집계에 필요한 필드만 남긴 레코드 (계좌·증빙·메모·반려 사유·Notion 주소 제외).
 * 60초 캐시에 이 형태로 저장한다 — 캐시 항목 2MB 상한 대응, 민감 필드를 캐시에 남기지 않음 (T049)
 */
export type PaymentListRecord = Omit<
  PaymentRecord,
  "account" | "evidenceUrl" | "memo" | "rejectReason" | "notionUrl"
>

/** 목록·집계 캐시 항목: 레코드와 Notion에서 가져와 캐시에 저장한 시각 (F016) */
export type PaymentsSnapshot = {
  records: PaymentListRecord[]
  /** Notion 조회를 마친 시각 (ISO 8601). 요청 시각이 아니다 (stale-while-revalidate) */
  fetchedAt: string
}

/** 목록·요약 API 응답에 붙는 데이터 조회 시각 (F016 "마지막 갱신") */
export type WithFetchedAt<T> = T & {
  /** 이 응답 데이터를 Notion에서 가져와 캐시에 저장한 시각 (ISO 8601) */
  fetchedAt: string
}

/** 목록 행 (F008: 계좌·증빙·메모·반려 사유·Notion 주소는 포함하지 않음) */
export type PaymentListItem = PaymentListRecord & {
  isOverdue: boolean
}

/** 증빙 링크 표시 형태 (F002: http/https만 링크) */
export type EvidenceLink =
  | { kind: "valid"; url: string }
  | { kind: "invalid" }
  | { kind: "none" }

/** 상세 응답 */
export type PaymentDetail = Omit<PaymentRecord, "account" | "evidenceUrl"> & {
  /** 마스킹된 계좌. 마스킹 형식이 아니면 원문 대신 가림 처리된 값 */
  account: string
  /** 원본 계좌 값이 마스킹 형식이 아니어서 가림 처리했는지 여부 */
  accountMaskWarning: boolean
  evidence: EvidenceLink
  isOverdue: boolean
}

/** 목록 응답 (F001) */
export type PaymentsResponse = {
  items: PaymentListItem[]
  /** 필터 결과 전체 건수 (페이지 무관) */
  total: number
  /** 필터 결과 전체 금액 합 (페이지 무관, 금액이 빈 건은 0, F017) */
  totalAmount: number
  page: number
  pageSize: number
}

/** 대시보드 미리보기 기본 건수 (PRD: 상위 5건). 클라이언트 스켈레톤도 쓰므로 계산 모듈이 아닌 이곳에 둔다 */
export const PAYMENTS_PREVIEW_LIMIT = 5

/** 대시보드 미리보기 한 건 (F019): 화면에 쓰는 필드만, 계좌·메모·증빙·Notion 주소 없음 */
export type PaymentPreviewItem = Pick<
  PaymentListItem,
  "id" | "title" | "payee" | "amount" | "dueDate" | "status" | "isOverdue"
>

/** 미리보기 목록: 예정일 빠른 순 상위 items + 조건에 맞는 전체 건수 total */
export type PaymentPreviewList = {
  items: PaymentPreviewItem[]
  total: number
}

/** 대시보드 연체·임박 미리보기 (F019) */
export type PaymentsPreview = {
  overdue: PaymentPreviewList
  upcoming: PaymentPreviewList
}

/** 대시보드 요약 집계 (F005·F006·F007) */
export type PaymentsSummary = {
  counts: Record<PaymentStatus, number>
  /** "알 수 없음" 상태 건수 */
  unknownCount: number
  /** 이번 주(월~일) 지급 예정 금액 (요청·승인 건) */
  thisWeekAmount: number
  /** 이번 달 지급 예정 금액 (요청·승인 건) */
  thisMonthAmount: number
  overdue: {
    count: number
    amount: number
  }
}

/**
 * 대시보드 요약 API 응답 본문 (F005·F006·F007·F019): 집계 + 연체·임박 미리보기
 * 같은 스냅샷으로 계산하며, 집계(summarizePayments)와 미리보기(buildPaymentsPreview)는 각각의 순수 함수가 맡는다
 */
export type PaymentsSummaryWithPreview = PaymentsSummary & {
  preview: PaymentsPreview
}
