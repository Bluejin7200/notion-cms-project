// PaymentRecord → 지급 내역서 변환·파일명 (F014·F015, 서버·클라이언트 공용 순수 함수)
// 주의: 스프레드(...record)를 쓰지 말고 필드를 명시적으로 골라 담는다 (공개 화면 민감 필드 누출 방지, F008)

import { formatKstDateTime, toCompactDate, toKstDateString } from "@/lib/date-kst"
import { sanitizeFileName } from "@/lib/http/content-disposition"
import { toSafeAccount } from "@/lib/payments/rules"
import { PAYMENT_STATUS_LABELS, type IsoDate, type PaymentRecord } from "@/lib/payments/types"
import type { PaymentStatement } from "@/lib/statements/types"

/** 파일명에 넣을 제목 최대 길이 (코드 포인트 기준) */
export const STATEMENT_TITLE_MAX_LENGTH = 50

const FILE_NAME_PREFIX = "지급내역서"

/**
 * 공개 내역서 변환
 * - 지급완료(paid)가 아니면 null (조회 시점마다 재확인)
 * - 계좌는 마스킹 검사 결과값만 담고 경고 플래그는 공개하지 않는다
 * @param now 발급 일시 기준 시각
 * @param expiresAtSec 링크 만료 시각 (Unix 초, 토큰의 exp)
 */
export function toStatement(record: PaymentRecord, now: Date, expiresAtSec: number): PaymentStatement | null {
  if (record.status !== "paid") return null

  return {
    title: record.title,
    requester: record.requester,
    payee: record.payee,
    account: toSafeAccount(record.account).account,
    amount: record.amount,
    category: record.category,
    dueDate: record.dueDate,
    paidDate: record.processedDate,
    issuedAt: formatKstDateTime(now),
    expiresAt: toKstDateString(new Date(expiresAtSec * 1000)),
    statusLabel: PAYMENT_STATUS_LABELS.paid,
    fileName: buildStatementFileName(record.title, record.processedDate),
  }
}

/**
 * PDF 파일명: 지급내역서_<제목>_<처리일 YYYYMMDD>.pdf
 * - 제목은 파일명 안전화 후 최대 50자
 * - 제목이 비면 지급내역서_<YYYYMMDD>.pdf, 처리일이 없으면 지급내역서_<제목>.pdf
 */
export function buildStatementFileName(title: string, paidDate: IsoDate | null): string {
  const parts = [FILE_NAME_PREFIX, sanitizeFileName(title, STATEMENT_TITLE_MAX_LENGTH)]
  if (paidDate) parts.push(toCompactDate(paidDate))
  return `${parts.filter(Boolean).join("_")}.pdf`
}

/** ASCII 대체 파일명 (구형 브라우저용 Content-Disposition filename): statement-<YYYYMMDD>.pdf */
export function buildStatementAsciiFileName(paidDate: IsoDate | null): string {
  return paidDate ? `statement-${toCompactDate(paidDate)}.pdf` : "statement.pdf"
}
