// PaymentRecord → 응답 형태 변환 (목록 행·상세)
// 주의: 스프레드(...record)를 쓰지 말고 필드를 명시적으로 골라 담는다 (계좌 등 민감 필드 누출 방지, F008)

import { isOverdue, toEvidenceLink, toSafeAccount } from "@/lib/payments/rules"
import type {
  IsoDate,
  PaymentDetail,
  PaymentListItem,
  PaymentListRecord,
  PaymentRecord,
} from "@/lib/payments/types"

/** 전체 레코드 → 목록·집계용 레코드 (캐시 저장용, 민감 필드 제외) */
export function toListRecord(record: PaymentRecord): PaymentListRecord {
  return {
    id: record.id,
    title: record.title,
    requester: record.requester,
    payee: record.payee,
    amount: record.amount,
    dueDate: record.dueDate,
    status: record.status,
    category: record.category,
    processedDate: record.processedDate,
    lastEditedTime: record.lastEditedTime,
  }
}

/** 목록 행: 계좌·증빙·메모·반려 사유 제외 */
export function toListItem(record: PaymentListRecord, today: IsoDate): PaymentListItem {
  return {
    id: record.id,
    title: record.title,
    requester: record.requester,
    payee: record.payee,
    amount: record.amount,
    dueDate: record.dueDate,
    status: record.status,
    category: record.category,
    processedDate: record.processedDate,
    lastEditedTime: record.lastEditedTime,
    isOverdue: isOverdue(record, today),
  }
}

/** 상세: 계좌는 마스킹 검사 후 담고, 증빙은 링크 판정 결과로 바꾼다 */
export function toDetail(record: PaymentRecord, today: IsoDate): PaymentDetail {
  const { account, warning } = toSafeAccount(record.account)

  return {
    id: record.id,
    title: record.title,
    requester: record.requester,
    payee: record.payee,
    account,
    accountMaskWarning: warning,
    amount: record.amount,
    dueDate: record.dueDate,
    status: record.status,
    category: record.category,
    evidence: toEvidenceLink(record.evidenceUrl),
    rejectReason: record.rejectReason,
    processedDate: record.processedDate,
    memo: record.memo,
    lastEditedTime: record.lastEditedTime,
    notionUrl: record.notionUrl,
    isOverdue: isOverdue(record, today),
  }
}
