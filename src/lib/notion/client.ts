import "server-only"

import { Client } from "@notionhq/client"

import { getServerEnv } from "@/lib/env.server"

// SDK 기본값(2025-09-03)과 다르므로 반드시 명시한다 (ROADMAP 진행 메모 T003)
export const NOTION_VERSION = "2026-03-11"

let cachedClient: Client | undefined

// 지연 생성 싱글톤: 모듈 import 시점이 아닌 첫 호출 시점에 환경변수를 검증하고 클라이언트를 만든다.
// 토큰이 없는 환경(CI, 미설정 로컬)에서도 next build가 모듈 로드만으로 실패하지 않게 하기 위함.
// 재시도(429·5xx 최대 2회)·타임아웃(60초)·로그 레벨(WARN)은 SDK 기본값을 그대로 쓴다.
// SDK WARN 로그(request fail)에는 오류 코드·Notion 원문 메시지·request_id가 담긴다. 원문 메시지에는
// data source ID·통합 이름이 섞일 수 있지만 토큰(authorization 헤더)은 출력되지 않는다 (T057 실측).
// 서버 로그에만 남고 응답에는 나가지 않으므로 수용한다. 응답 본문 전체는 DEBUG에서만 나오므로 DEBUG로 낮추지 않는다.
export function getNotionClient(): Client {
  cachedClient ??= new Client({
    auth: getServerEnv().NOTION_TOKEN,
    notionVersion: NOTION_VERSION,
  })
  return cachedClient
}

// 지급 요청 데이터베이스의 data source ID (dataSources.query 대상)
export function getDataSourceId(): string {
  return getServerEnv().NOTION_DATA_SOURCE_ID
}
