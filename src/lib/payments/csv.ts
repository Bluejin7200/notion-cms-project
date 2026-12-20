// 지급 요청 목록 → 엑셀 호환 CSV 변환 (서버·클라이언트 공용 순수 함수, F018)
// - 형식: UTF-8 BOM + RFC 4180 따옴표 + CRLF 줄바꿈 (마지막 줄 뒤에도 CRLF)
// - 수식 주입 방지: 문자열 셀이 수식 시작 문자로 시작하면 앞에 `'`를 붙인다 (OWASP CSV Injection, 엑셀 열람 기준)
// 주의
// - 열을 추가할 때 계좌·증빙·메모·반려 사유·Notion 페이지 주소 같은 민감 필드를 넣지 말 것 (PRD F018)
//   입력 타입 PaymentListRecord에 해당 필드가 없어 구조적으로도 막혀 있다. 스프레드로 행을 만들지 말 것
// - 이 파일은 node:*·server-only·next/* 를 import하지 않는다

import { isOverdue } from "@/lib/payments/rules"
import { type IsoDate, PAYMENT_STATUS_LABELS, type PaymentListRecord } from "@/lib/payments/types"

/** 엑셀이 UTF-8로 인식하게 하는 바이트 순서 표시 */
export const CSV_BOM = "\uFEFF"

/** 줄바꿈 (RFC 4180) */
export const CSV_LINE_BREAK = "\r\n"

/** 셀 값 형태: 문자열, 숫자(그대로 출력), null(빈 칸) */
export type CsvCellValue = string | number | null

/**
 * 수식으로 해석될 수 있는 시작 문자 (ROADMAP 가정 15)
 * `=` `+` `-` `@`, 탭·CR·LF, 전각 `＝` `＋` `－` `＠`
 */
const FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r\n＝＋－＠]/

/** 따옴표로 감싸야 하는 문자 (RFC 4180) */
const NEEDS_QUOTE_PATTERN = /[",\r\n]/

/**
 * 셀 하나를 CSV 표기로 바꾼다
 * - 숫자: `String(value)` 그대로 (음수도 숫자로 유지, `'` 접두 없음)
 * - null: 빈 칸
 * - 문자열: 수식 시작 문자면 `'` 접두 → 필요하면 `"`로 감싸고 내부 `"`는 `""`
 */
export function escapeCsvCell(value: CsvCellValue): string {
  if (value === null) return ""
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : ""

  const guarded = FORMULA_PREFIX_PATTERN.test(value) ? `'${value}` : value
  return NEEDS_QUOTE_PATTERN.test(guarded) ? `"${guarded.replaceAll('"', '""')}"` : guarded
}

/** 열 정의: 머리글 라벨 + 값 추출 함수 (필드를 명시적으로 고른다) */
type CsvColumn = {
  label: string
  value: (record: PaymentListRecord, today: IsoDate) => CsvCellValue
}

/** CSV 열 순서 (ROADMAP 가정 15) */
export const CSV_COLUMNS: readonly CsvColumn[] = [
  { label: "제목", value: (record) => record.title },
  { label: "요청자", value: (record) => record.requester },
  { label: "수령처", value: (record) => record.payee },
  { label: "금액", value: (record) => record.amount },
  { label: "지급 예정일", value: (record) => record.dueDate },
  { label: "분류", value: (record) => record.category },
  { label: "상태", value: (record) => PAYMENT_STATUS_LABELS[record.status] },
  { label: "처리일", value: (record) => record.processedDate },
  { label: "연체 여부", value: (record, today) => (isOverdue(record, today) ? "예" : null) },
]

/** 머리글 행 (CRLF 포함, BOM 미포함) — 스트리밍 응답(T132)에서 줄 단위로 쓸 수 있게 분리 */
export function toPaymentsCsvHeader(): string {
  return CSV_COLUMNS.map((column) => escapeCsvCell(column.label)).join(",") + CSV_LINE_BREAK
}

/** 데이터 행 하나 (CRLF 포함) */
export function toPaymentsCsvRow(record: PaymentListRecord, today: IsoDate): string {
  return CSV_COLUMNS.map((column) => escapeCsvCell(column.value(record, today))).join(",") + CSV_LINE_BREAK
}

/**
 * 목록 전체 → CSV 문자열 (BOM + 머리글 + 행들, 각 줄 끝 CRLF)
 * records는 filterPayments 결과처럼 이미 정렬된 순서를 그대로 쓴다
 */
export function toPaymentsCsv(records: readonly PaymentListRecord[], today: IsoDate): string {
  return CSV_BOM + toPaymentsCsvHeader() + records.map((record) => toPaymentsCsvRow(record, today)).join("")
}
