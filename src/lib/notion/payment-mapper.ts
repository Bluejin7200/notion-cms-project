import "server-only"

import type {
  PageObjectResponse,
  UpdatePageParameters,
} from "@notionhq/client"

import { isKstDateString, toKstDateString } from "@/lib/date-kst"
import { PAYMENT_PROPERTY_NAMES } from "@/lib/notion/payment-schema"
import {
  NOTION_STATUS_NAMES,
  PAYMENT_STATUSES,
  type IsoDate,
  type PaymentRecord,
  type PaymentStatus,
  type PaymentStatusOrUnknown,
} from "@/lib/payments/types"

type PageProperties = PageObjectResponse["properties"]
type PropertyValue = PageProperties[string]
type RichTextItems = Extract<PropertyValue, { type: "rich_text" }>["rich_text"]
/** pages.update의 properties 페이로드 (저장소의 updatePaymentPage가 받음) */
export type PageUpdateProperties = NonNullable<UpdatePageParameters["properties"]>

// 경고 로그: 속성 이름과 페이지 ID만 남기고 속성 값(계좌 등)은 절대 넣지 않는다
function warnProperty(pageId: string, name: string, reason: string) {
  console.warn(`[notion] ${reason}: ${name} (page ${pageId})`)
}

type PropertyOfType<T extends PropertyValue["type"]> = Extract<PropertyValue, { type: T }>

// 판별 유니온 타입 가드 (제네릭 T로는 TS가 자동으로 좁히지 못하므로 명시)
function isPropertyOfType<T extends PropertyValue["type"]>(
  property: PropertyValue,
  type: T,
): property is PropertyOfType<T> {
  return property.type === type
}

// 속성을 찾아 기대한 타입이면 반환, 없거나 타입이 다르면 경고 후 undefined
function getProperty<T extends PropertyValue["type"]>(
  page: PageObjectResponse,
  name: string,
  type: T,
): PropertyOfType<T> | undefined {
  const property = page.properties[name]
  if (!property) {
    warnProperty(page.id, name, "속성 없음")
    return undefined
  }
  if (!isPropertyOfType(property, type)) {
    warnProperty(page.id, name, "속성 타입 불일치")
    return undefined
  }
  return property
}

function joinPlainText(items: RichTextItems): string {
  return items.map((item) => item.plain_text).join("")
}

export function readTitle(page: PageObjectResponse, name: string): string {
  const property = getProperty(page, name, "title")
  return property ? joinPlainText(property.title) : ""
}

export function readRichText(page: PageObjectResponse, name: string): string {
  const property = getProperty(page, name, "rich_text")
  return property ? joinPlainText(property.rich_text) : ""
}

// 금액은 원 단위 정수: 소수는 반올림하고 경고, 유한수가 아니면 null
export function readNumber(page: PageObjectResponse, name: string): number | null {
  const value = getProperty(page, name, "number")?.number
  if (value === null || value === undefined) return null
  if (!Number.isFinite(value)) {
    warnProperty(page.id, name, "숫자가 아님")
    return null
  }
  if (!Number.isInteger(value)) {
    warnProperty(page.id, name, "정수가 아니어서 반올림")
    return Math.round(value)
  }
  return value
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const OFFSET_PATTERN = /(Z|[+-]\d{2}:\d{2})$/

// 날짜 규칙:
// - 날짜만("2026-11-15") → 그대로
// - 오프셋이 있는 시각("...T23:30:00.000+09:00", "...Z") → 그 순간의 KST 날짜
// - 오프셋 없는 시각(time_zone 지정 시 Notion이 현지 시각으로 반환) → 앞 10자리
export function readDate(page: PageObjectResponse, name: string): IsoDate | null {
  const start = getProperty(page, name, "date")?.date?.start
  if (!start) return null

  if (DATE_ONLY_PATTERN.test(start)) {
    return isKstDateString(start) ? start : invalidDate(page, name)
  }
  if (OFFSET_PATTERN.test(start)) {
    const instant = new Date(start)
    return Number.isNaN(instant.getTime())
      ? invalidDate(page, name)
      : toKstDateString(instant)
  }
  const datePart = start.slice(0, 10)
  return isKstDateString(datePart) ? datePart : invalidDate(page, name)
}

function invalidDate(page: PageObjectResponse, name: string): null {
  warnProperty(page.id, name, "날짜 형식 오류")
  return null
}

export function readStatusName(page: PageObjectResponse, name: string): string | null {
  return getProperty(page, name, "status")?.status?.name ?? null
}

export function readSelectName(page: PageObjectResponse, name: string): string | null {
  return getProperty(page, name, "select")?.select?.name ?? null
}

export function readUrl(page: PageObjectResponse, name: string): string | null {
  return getProperty(page, name, "url")?.url || null
}

// Notion 상태 옵션 이름 → 코드값 역매핑
const STATUS_BY_NOTION_NAME = new Map<string, PaymentStatus>(
  PAYMENT_STATUSES.map((status) => [NOTION_STATUS_NAMES[status], status]),
)

// 옵션 이름이 4개와 다르거나 비어 있으면 "unknown" (화면에서 "알 수 없음" 배지, 처리 버튼 숨김)
/**
 * 페이지 메타 url → Notion에서 열기 링크 (F016). https 주소만 쓰고 그 외·빈 값은 null.
 * public_url(웹 공개 주소)은 쓰지 않는다 (공개 설정 여부와 무관하게 담당자용 링크만)
 */
export function readNotionUrl(page: Pick<PageObjectResponse, "url">): string | null {
  try {
    return new URL(page.url).protocol === "https:" ? page.url : null
  } catch {
    return null
  }
}

export function toStatusCode(
  name: string | null,
  pageId: string,
): PaymentStatusOrUnknown {
  const status = name === null ? undefined : STATUS_BY_NOTION_NAME.get(name)
  if (status) return status
  warnProperty(pageId, PAYMENT_PROPERTY_NAMES.status, "알 수 없는 상태 옵션")
  return "unknown"
}

/** Notion 페이지 1건 → PaymentRecord (마스킹·증빙 판정은 views.ts가 담당) */
export function toPaymentRecord(page: PageObjectResponse): PaymentRecord {
  const names = PAYMENT_PROPERTY_NAMES
  return {
    id: page.id,
    title: readTitle(page, names.title),
    requester: readRichText(page, names.requester),
    payee: readRichText(page, names.payee),
    account: readRichText(page, names.account),
    amount: readNumber(page, names.amount),
    dueDate: readDate(page, names.dueDate),
    status: toStatusCode(readStatusName(page, names.status), page.id),
    category: readSelectName(page, names.category),
    evidenceUrl: readUrl(page, names.evidence),
    rejectReason: readRichText(page, names.rejectReason),
    processedDate: readDate(page, names.processedDate),
    memo: readRichText(page, names.memo),
    lastEditedTime: page.last_edited_time,
    notionUrl: readNotionUrl(page),
  }
}

export type StatusUpdateInput = {
  status: PaymentStatus
  /** 처리일 (KST 날짜) */
  processedDate: IsoDate
  /** 반려 사유 (스키마에서 trim 후 1~2000자 검증됨). 빈 문자열이면 비움, 생략하면 건드리지 않음 */
  rejectReason?: string
}

/** 상태 변경 쓰기 페이로드 (pages.update의 properties, T058에서 사용) */
export function toStatusUpdateProperties({
  status,
  processedDate,
  rejectReason,
}: StatusUpdateInput): PageUpdateProperties {
  const names = PAYMENT_PROPERTY_NAMES
  const properties: PageUpdateProperties = {
    // 옵션은 Notion 화면에 이미 있어야 함 (없는 이름이면 Notion이 400 validation_error)
    [names.status]: { status: { name: NOTION_STATUS_NAMES[status] } },
    [names.processedDate]: { date: { start: processedDate } },
  }
  if (rejectReason !== undefined) {
    const text = rejectReason.trim()
    properties[names.rejectReason] = {
      rich_text: text ? [{ text: { content: text } }] : [],
    }
  }
  return properties
}
