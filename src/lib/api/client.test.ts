import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import {
  apiFetch,
  apiPost,
  ApiRequestError,
  isApiRequestError,
  isUnauthorizedError,
} from "@/lib/api/client"

const fetchMock = vi.fn<typeof fetch>()

// JSON 응답 스텁
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

// 실패한 호출에서 던져진 오류를 꺼냄
async function catchError(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error("오류가 발생하지 않았습니다")
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("apiFetch", () => {
  it("200 JSON 응답이면 본문을 반환하고 Content-Type 헤더를 보낸다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await expect(apiFetch<{ ok: boolean }>("/api/test")).resolves.toEqual({ ok: true })

    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.headers).toMatchObject({ "Content-Type": "application/json" })
  })

  it("호출자가 준 헤더를 기본 헤더와 합친다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))

    await apiFetch("/api/test", { headers: { "X-Test": "1" } })

    const init = fetchMock.mock.calls[0]?.[1]
    expect(init?.headers).toEqual({ "Content-Type": "application/json", "X-Test": "1" })
  })

  it("409 + 서버 메시지면 status 409와 서버 메시지를 담은 ApiRequestError를 던진다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "다른 곳에서 수정됨" }, 409))

    const error = await catchError(apiFetch("/api/test"))

    expect(error).toBeInstanceOf(ApiRequestError)
    expect(error).toMatchObject({ status: 409, message: "다른 곳에서 수정됨", name: "ApiRequestError" })
  })

  it("JSON이 아닌 실패 본문이면 기본 메시지와 상태 코드를 담는다", async () => {
    fetchMock.mockResolvedValue(new Response("Internal Server Error", { status: 500 }))

    const error = await catchError(apiFetch("/api/test"))

    expect(error).toMatchObject({ status: 500, message: "요청을 처리하지 못했습니다." })
  })

  it("JSON 본문에 message가 없으면 기본 메시지를 쓴다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: "x" }, 400))

    const error = await catchError(apiFetch("/api/test"))

    expect(error).toMatchObject({ status: 400, message: "요청을 처리하지 못했습니다." })
  })

  it.each([401, 404, 422, 503])("%i 응답의 status를 보존한다", async (status) => {
    fetchMock.mockResolvedValue(jsonResponse({ message: "실패" }, status))

    const error = await catchError(apiFetch("/api/test"))

    expect(isApiRequestError(error) && error.status).toBe(status)
  })
})

describe("ApiRequestError 호환·판별", () => {
  it("Error를 상속해 기존 error.message 사용처와 호환된다", () => {
    const error = new ApiRequestError("실패", 404)

    expect(error instanceof Error).toBe(true)
    expect(error.message).toBe("실패")
  })

  it("isApiRequestError는 ApiRequestError만 true", () => {
    expect(isApiRequestError(new ApiRequestError("실패", 409))).toBe(true)
    expect(isApiRequestError(new Error("실패"))).toBe(false)
    expect(isApiRequestError({ status: 409, message: "실패" })).toBe(false)
    expect(isApiRequestError(null)).toBe(false)
  })

  it("isUnauthorizedError는 401 ApiRequestError만 true", () => {
    expect(isUnauthorizedError(new ApiRequestError("로그인이 필요합니다.", 401))).toBe(true)
    expect(isUnauthorizedError(new ApiRequestError("권한 없음", 403))).toBe(false)
    expect(isUnauthorizedError(new ApiRequestError("없음", 404))).toBe(false)
    expect(isUnauthorizedError({ status: 401, message: "실패" })).toBe(false)
    expect(isUnauthorizedError(new Error("401"))).toBe(false)
  })
})

describe("apiPost", () => {
  it("본문을 JSON으로 직렬화해 POST로 보낸다", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiPost("/api/test", { name: "홍길동" })

    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe("/api/test")
    expect(init?.method).toBe("POST")
    expect(init?.body).toBe(JSON.stringify({ name: "홍길동" }))
  })

  it("본문이 없으면 body가 undefined", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))

    await apiPost("/api/test")

    expect(fetchMock.mock.calls[0]?.[1]?.body).toBeUndefined()
  })
})
