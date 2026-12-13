import "server-only"

import { z } from "zod"

// 서버 전용 환경변수 스키마: Notion 토큰은 클라이언트 번들에 섞이면 안 되므로
// 공개 변수용 src/lib/env.ts와 분리하고 NEXT_PUBLIC_ 접두사를 쓰지 않는다
const serverEnvSchema = z.object({
  NOTION_TOKEN: z
    .string({ error: "NOTION_TOKEN 환경변수가 없습니다" })
    .trim()
    .min(1, "NOTION_TOKEN 환경변수가 비어 있습니다"),
  NOTION_DATA_SOURCE_ID: z
    .string({ error: "NOTION_DATA_SOURCE_ID 환경변수가 없습니다" })
    .trim()
    .min(1, "NOTION_DATA_SOURCE_ID 환경변수가 비어 있습니다"),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

type EnvSource = Record<string, string | undefined>

// 순수 검증 함수 (테스트용으로 분리). 오류 메시지에는 변수 이름만 담고 값은 절대 넣지 않는다
export function parseServerEnv(source: EnvSource): ServerEnv {
  const result = serverEnvSchema.safeParse(source)
  if (result.success) return result.data

  const names = [
    ...new Set(result.error.issues.map((issue) => String(issue.path[0]))),
  ]
  throw new Error(
    `서버 환경변수 설정이 올바르지 않습니다: ${names.join(", ")}. ` +
      ".env.local(배포 환경은 호스팅 설정)에 값을 입력하세요.",
  )
}

let cachedEnv: ServerEnv | undefined

// 지연 평가: 모듈 import 시점이 아닌 첫 호출 시점에 검증해
// 토큰이 없는 환경(CI, 미설정 로컬)에서도 next build가 모듈 로드만으로 실패하지 않게 한다
export function getServerEnv(): ServerEnv {
  cachedEnv ??= parseServerEnv(process.env)
  return cachedEnv
}
