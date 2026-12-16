import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

// server-only는 react-server 조건이 없는 Vitest(Node)에서 import 시 오류를 던지므로 빈 모듈로 대체
vi.mock("server-only", () => ({}))

// Client 생성자 호출을 기록하는 스파이 (vi.mock 팩토리보다 먼저 만들어야 하므로 hoisted 사용)
const { clientConstructor } = vi.hoisted(() => ({
  clientConstructor: vi.fn(),
}))

vi.mock("@notionhq/client", () => ({
  Client: class {
    constructor(options: unknown) {
      clientConstructor(options)
    }
  },
}))

const TOKEN = "ntn_test_secret_value_1234"
const DATA_SOURCE_ID = "1f2e3d4c-0000-4000-8000-000000000000"

// 매 테스트마다 모듈을 새로 불러와 클라이언트·환경변수 메모이즈 상태를 초기화
async function loadModule() {
  vi.resetModules()
  return import("@/lib/notion/client")
}

beforeEach(() => {
  clientConstructor.mockClear()
  vi.stubEnv("NOTION_TOKEN", TOKEN)
  vi.stubEnv("NOTION_DATA_SOURCE_ID", DATA_SOURCE_ID)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("getNotionClient", () => {
  it("토큰과 notionVersion 2026-03-11을 생성자에 전달한다", async () => {
    const { getNotionClient, NOTION_VERSION } = await loadModule()
    getNotionClient()

    expect(NOTION_VERSION).toBe("2026-03-11")
    expect(clientConstructor).toHaveBeenCalledTimes(1)
    expect(clientConstructor).toHaveBeenCalledWith({
      auth: TOKEN,
      notionVersion: "2026-03-11",
    })
  })

  it("두 번 호출해도 같은 인스턴스를 반환하고 생성자는 1회만 호출한다", async () => {
    const { getNotionClient } = await loadModule()
    const first = getNotionClient()
    const second = getNotionClient()

    expect(second).toBe(first)
    expect(clientConstructor).toHaveBeenCalledTimes(1)
  })

  it("모듈 import만으로는 클라이언트를 만들지 않는다 (지연 생성)", async () => {
    await loadModule()
    expect(clientConstructor).not.toHaveBeenCalled()
  })

  it("모듈 import만으로는 환경변수를 검증하지 않는다 (토큰 없어도 import 성공)", async () => {
    vi.stubEnv("NOTION_TOKEN", undefined)
    vi.stubEnv("NOTION_DATA_SOURCE_ID", undefined)
    await expect(loadModule()).resolves.toBeDefined()
  })

  it("NOTION_TOKEN이 없으면 한국어 오류를 던지고 생성자를 호출하지 않는다", async () => {
    vi.stubEnv("NOTION_TOKEN", undefined)
    const { getNotionClient } = await loadModule()

    expect(() => getNotionClient()).toThrow(/서버 환경변수 설정이 올바르지 않습니다: NOTION_TOKEN/)
    expect(clientConstructor).not.toHaveBeenCalled()
  })

  it("오류 메시지에 토큰 값이 담기지 않는다", async () => {
    vi.stubEnv("NOTION_DATA_SOURCE_ID", "")
    const { getNotionClient } = await loadModule()

    expect(() => getNotionClient()).toThrow(Error)
    try {
      getNotionClient()
    } catch (error) {
      expect(String(error)).not.toContain(TOKEN)
    }
  })
})

describe("getDataSourceId", () => {
  it("앞뒤 공백을 지운 data source ID를 반환한다", async () => {
    vi.stubEnv("NOTION_DATA_SOURCE_ID", `  ${DATA_SOURCE_ID}\n`)
    const { getDataSourceId } = await loadModule()
    expect(getDataSourceId()).toBe(DATA_SOURCE_ID)
  })

  it("data source ID만 조회할 때는 클라이언트를 만들지 않는다", async () => {
    const { getDataSourceId } = await loadModule()
    getDataSourceId()
    expect(clientConstructor).not.toHaveBeenCalled()
  })
})
