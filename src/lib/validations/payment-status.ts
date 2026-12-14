import { z } from "zod"

// 지급 요청 상태 변경 요청 스키마 (반려 폼(T066)과 상태 변경 Route Handler(T060)가 함께 사용)

/** 반려 사유 최대 길이 (Notion rich_text 한 덩어리 상한과 같음) */
export const REJECT_REASON_MAX_LENGTH = 2000

/** 반려 사유: 앞뒤 공백 제거 후 1~2000자 */
export const rejectReasonSchema = z
  .string({ error: "반려 사유를 입력해 주세요." })
  .trim()
  .min(1, "반려 사유를 입력해 주세요.")
  .max(REJECT_REASON_MAX_LENGTH, `반려 사유는 ${REJECT_REASON_MAX_LENGTH}자 이하로 입력해 주세요.`)

/**
 * 클라이언트가 조회한 시점의 Notion last_edited_time.
 * Notion 응답 형식(UTC, 예: 2026-12-13T13:56:00.000Z)만 허용하고, 서버가 재조회 값과 비교해 다르면 409
 */
const lastEditedTimeSchema = z.iso.datetime({ error: "수정 시각 정보가 올바르지 않습니다. 새로고침 후 다시 시도해 주세요." })

export const paymentStatusRequestSchema = z.discriminatedUnion(
  "action",
  [
    z.object({ action: z.literal("approve"), lastEditedTime: lastEditedTimeSchema }),
    z.object({ action: z.literal("pay"), lastEditedTime: lastEditedTimeSchema }),
    z.object({
      action: z.literal("reject"),
      reason: rejectReasonSchema,
      lastEditedTime: lastEditedTimeSchema,
    }),
  ],
  { error: "올바르지 않은 처리 동작입니다." },
)

export type PaymentStatusRequest = z.output<typeof paymentStatusRequestSchema>

/** 반려 확인창 폼 전용 스키마 */
export const rejectReasonFormSchema = z.object({ reason: rejectReasonSchema })

export type RejectReasonFormValues = z.infer<typeof rejectReasonFormSchema>
