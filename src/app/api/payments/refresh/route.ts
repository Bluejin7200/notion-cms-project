import { NextResponse } from "next/server"

import { apiError } from "@/lib/api/response"
import { getSession } from "@/lib/auth/get-session"
import { expirePaymentsCache } from "@/lib/payments/cache"

// 목록·집계 서버 캐시 즉시 만료: POST /api/payments/refresh
// - 새로고침 버튼(목록·대시보드)이 호출. Notion에서 직접 고친 내용을 60초 기다리지 않고 반영 (PRD 캐시·반영 정책)
// - proxy.ts matcher에 /api가 없으므로 여기서 직접 세션을 확인한다
// - 캐시만 비우고 Notion은 조회하지 않는다. 다음 GET /api/payments가 새로 조회 (클라이언트는 응답 후 쿼리 무효화)
// - POST만 정의 → 다른 메서드는 Next가 405로 응답
export async function POST() {
  if (!(await getSession())) return apiError("로그인이 필요합니다.", 401)

  try {
    expirePaymentsCache()
  } catch (error) {
    // 원문 메시지는 남기지 않고 오류 이름만 기록
    console.error("[payments] 캐시 만료 실패", error instanceof Error ? error.name : typeof error)
    return apiError("새로고침하지 못했습니다. 잠시 후 다시 시도해주세요.", 500)
  }

  return NextResponse.json({ ok: true })
}
