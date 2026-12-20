import "server-only"

import { APIErrorCode, ClientErrorCode, isNotionClientError } from "@notionhq/client"

import { findPaymentRecord } from "@/lib/payments/data"
import { verifyStatementToken } from "@/lib/statements/token"
import type { PaymentStatement } from "@/lib/statements/types"
import { toStatement } from "@/lib/statements/view"

// 지급 내역서 조회 서비스 (F014·F015, 서버 전용) — 공개 페이지(T117)와 PDF(T121)가 함께 사용
// - 실패 이유(토큰 위조·만료·id 불일치·없는 건·지급완료 아님)는 구분하지 않고 not-found 하나로 돌려준다
//   (링크를 가진 사람에게 건의 존재·상태를 알려주지 않기 위해)
// - 토큰 검증에 실패하면 Notion을 호출하지 않는다 (무작위 요청이 Notion 속도 제한에 닿지 않게)
// - Notion 일시 장애(429·5xx·인증 오류)는 그대로 throw → 호출자가 toNotionHttpError로 "잠시 후 다시 시도" 안내
// - 휴지통·보관 처리된 페이지(in_trash) 판정은 T138에서 실제 응답을 확인한 뒤 추가한다

export type StatementResult = { kind: "ok"; statement: PaymentStatement } | { kind: "not-found" }

const NOT_FOUND: StatementResult = { kind: "not-found" }

// 없는 건으로 볼 Notion 오류: 잘못된 id 형식 (object_not_found는 저장소가 이미 null로 바꿈)
const NOT_FOUND_CODES: ReadonlySet<string> = new Set([
  APIErrorCode.ObjectNotFound,
  APIErrorCode.ValidationError,
  ClientErrorCode.InvalidPathParameter,
])

/** 링크 토큰으로 지급 내역서 조회 (캐시 없음, 매번 지급완료 여부 재확인) */
export async function getStatement(
  id: string,
  token: string | null | undefined,
  now = new Date(),
): Promise<StatementResult> {
  const payload = verifyStatementToken(token, id, now.getTime())
  if (!payload) return NOT_FOUND

  let record
  try {
    record = await findPaymentRecord(id)
  } catch (error) {
    if (isNotionClientError(error) && NOT_FOUND_CODES.has(error.code)) return NOT_FOUND
    throw error
  }
  if (!record) return NOT_FOUND

  const statement = toStatement(record, now, payload.exp)
  return statement ? { kind: "ok", statement } : NOT_FOUND
}
