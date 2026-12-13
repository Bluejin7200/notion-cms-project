import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

const TOKEN = "ntn_test_secret_value_1234"
const DATA_SOURCE_ID = "1f2e3d4c-0000-4000-8000-000000000000"

// 매 테스트마다 모듈을 새로 불러와 getServerEnv()의 메모이즈 상태를 초기화
async function loadModule() {
  vi.resetModules()
  return import("@/lib/env.server")
}

describe("parseServerEnv", () => {
  it("두 값이 있으면 앞뒤 공백을 지운 값을 반환한다", async () => {
    const { parseServerEnv } = await loadModule()
    expect(
      parseServerEnv({
        NOTION_TOKEN: `  ${TOKEN}  `,
        NOTION_DATA_SOURCE_ID: `\t${DATA_SOURCE_ID}\n`,
      }),
    ).toEqual({ NOTION_TOKEN: TOKEN, NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID })
  })

  it("관련 없는 다른 환경변수는 결과에 포함하지 않는다", async () => {
    const { parseServerEnv } = await loadModule()
    const result = parseServerEnv({
      NOTION_TOKEN: TOKEN,
      NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID,
      SESSION_SECRET: "other-secret",
    })
    expect(Object.keys(result).sort()).toEqual([
      "NOTION_DATA_SOURCE_ID",
      "NOTION_TOKEN",
    ])
  })

  it("NOTION_TOKEN이 없으면 변수 이름이 담긴 한국어 오류를 던진다", async () => {
    const { parseServerEnv } = await loadModule()
    const run = () => parseServerEnv({ NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID })
    expect(run).toThrow("NOTION_TOKEN")
    expect(run).toThrow("서버 환경변수 설정이 올바르지 않습니다")
    expect(run).not.toThrow("NOTION_DATA_SOURCE_ID")
  })

  it.each([
    ["빈 문자열", ""],
    ["공백만", "   \t "],
  ])("NOTION_DATA_SOURCE_ID가 %s이면 오류를 던진다", async (_label, value) => {
    const { parseServerEnv } = await loadModule()
    expect(() =>
      parseServerEnv({ NOTION_TOKEN: TOKEN, NOTION_DATA_SOURCE_ID: value }),
    ).toThrow("NOTION_DATA_SOURCE_ID")
  })

  it("NOTION_TOKEN이 공백만이면 오류를 던진다", async () => {
    const { parseServerEnv } = await loadModule()
    expect(() =>
      parseServerEnv({ NOTION_TOKEN: "  ", NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID }),
    ).toThrow("NOTION_TOKEN")
  })

  it("둘 다 없으면 두 이름을 모두 메시지에 담는다", async () => {
    const { parseServerEnv } = await loadModule()
    expect(() => parseServerEnv({})).toThrow(
      /NOTION_TOKEN.*NOTION_DATA_SOURCE_ID|NOTION_DATA_SOURCE_ID.*NOTION_TOKEN/,
    )
  })

  it("오류 메시지에 입력한 토큰 값을 노출하지 않는다", async () => {
    const { parseServerEnv } = await loadModule()
    let message = ""
    try {
      parseServerEnv({ NOTION_TOKEN: TOKEN, NOTION_DATA_SOURCE_ID: "   " })
    } catch (error) {
      message = (error as Error).message
    }
    expect(message).toContain("NOTION_DATA_SOURCE_ID")
    expect(message).not.toContain(TOKEN)
  })
})

describe("getServerEnv", () => {
  beforeEach(() => {
    vi.unstubAllEnvs()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("값이 없어도 모듈 import 시점에는 오류를 던지지 않는다 (지연 평가)", async () => {
    vi.stubEnv("NOTION_TOKEN", undefined)
    vi.stubEnv("NOTION_DATA_SOURCE_ID", undefined)
    const mod = await loadModule()
    expect(() => mod.getServerEnv()).toThrow("NOTION_TOKEN")
  })

  it("process.env에서 값을 읽고 첫 결과를 재사용한다", async () => {
    vi.stubEnv("NOTION_TOKEN", TOKEN)
    vi.stubEnv("NOTION_DATA_SOURCE_ID", DATA_SOURCE_ID)
    const { getServerEnv } = await loadModule()
    const first = getServerEnv()
    expect(first).toEqual({
      NOTION_TOKEN: TOKEN,
      NOTION_DATA_SOURCE_ID: DATA_SOURCE_ID,
    })

    // 메모이즈: 이후 process.env가 바뀌어도 같은 객체를 반환
    vi.stubEnv("NOTION_TOKEN", "changed")
    expect(getServerEnv()).toBe(first)
  })
})
