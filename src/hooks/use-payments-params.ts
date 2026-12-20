"use client"

import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs"

import { PAYMENT_CATEGORIES, PAYMENT_STATUSES } from "@/lib/payments/types"

// 지급 요청 목록의 검색어·상태·연체만·7일 내·분류·페이지를 URL 쿼리스트링과 동기화
// (새로고침·뒤로가기·링크 공유·대시보드 카드 링크에서도 조회 조건 유지)
// - 기본값(q "", overdue false, page 1)으로 바꾸면 nuqs clearOnDefault(기본 true)로 URL에서 키가 빠진다
//   → API가 거부하는 overdue=false가 URL에 남지 않음
// - status·category는 기본값 없음(null = 전체), 목록에 없는 값은 null로 처리
export function usePaymentsParams() {
  return useQueryStates(
    {
      q: parseAsString.withDefault(""),
      status: parseAsStringLiteral(PAYMENT_STATUSES),
      overdue: parseAsBoolean.withDefault(false),
      // 7일 내(임박)만 (F019): overdue와 같은 규칙, false면 URL에서 빠짐
      upcoming: parseAsBoolean.withDefault(false),
      category: parseAsStringLiteral(PAYMENT_CATEGORIES),
      page: parseAsInteger.withDefault(1),
    },
    // 조건 변경은 히스토리를 쌓지 않음
    { history: "replace" }
  )
}
