import { afterEach, expect, it, vi } from "vitest"
import { emptyMinutes } from "@/lib/minutes/empty"
import { minutesTables } from "@/lib/minutes/export"
import { publicMinutes } from "@/lib/minutes/public"
import { getSharedMinutes } from "@/lib/minutes-store/public"
import { GET } from "./route"

const { rpc, render } = vi.hoisted(() => ({ rpc: vi.fn(), render: vi.fn() }))
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }))
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: () => {
    throw new Error("회원 조회 금지")
  },
}))
vi.mock("@/lib/minutes-pdf/document", () => ({ renderMinutesPdf: render }))

const token = "ab".repeat(24)
const data = publicMinutes(emptyMinutes("작성자", "2026-12-28"))
const get = (value = token) =>
  GET(new Request("http://localhost/"), {
    params: Promise.resolve({ token: value }),
  })

afterEach(() => {
  vi.restoreAllMocks()
  vi.resetAllMocks()
})

it("형식이 틀리면 조회하지 않고 없는 사본 및 한도 확인 중 닫힌 링크와 같은 404를 준다", async () => {
  const invalid = await get(token.toUpperCase())
  expect(invalid.status).toBe(404)
  const html = await invalid.text()
  expect(await getSharedMinutes("x")).toEqual({ kind: "notFound" })
  expect(rpc).not.toHaveBeenCalled()
  rpc
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data })
    .mockResolvedValueOnce({ data: -1 })
  for (let i = 0; i < 2; i++) {
    const response = await get()
    expect(response.status).toBe(404)
    expect(await response.text()).toBe(html)
  }
  expect(render).not.toHaveBeenCalled()
})

it("회원 정보 없이 공개 사본만 네 표와 고정 파일명으로 보낸다", async () => {
  rpc.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: 0 })
  render.mockResolvedValueOnce(Buffer.from("%PDF-"))
  const response = await get()
  expect(rpc.mock.calls).toEqual([
    ["shared_minutes", { p_token: token }],
    ["shared_minutes_pdf_wait", { p_token: token }],
  ])
  expect(render).toHaveBeenCalledExactlyOnceWith(minutesTables(data))
  expect(await response.text()).toBe("%PDF-")
  expect(response.headers.get("Cache-Control")).toContain("no-store")
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer")
  expect(response.headers.get("X-Robots-Tag")).toContain("noindex")
  expect(
    decodeURIComponent(response.headers.get("Content-Disposition")!)
  ).toContain("''회의록.pdf")
  expect(JSON.stringify([...response.headers])).not.toContain(token)
})

it("공개 형식 외의 내부 값과 손상된 데이터, DB 장애는 사본이나 토큰을 노출하지 않는다", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  const task = { content: "내용", assignee: "", due: "" }
  for (const extra of [
    { title: token },
    { memo: token },
    { id: token },
    { project: token },
    { ai: token },
    { tasks: [{ ...task, status: "done" }] },
    { tasks: [{ ...task, id: token }] },
    { topics: [{ memo: token }] },
    { writtenOn: null },
  ]) {
    rpc.mockResolvedValueOnce({ data: { ...data, ...extra } })
    expect(await getSharedMinutes(token)).toEqual({ kind: "error" })
  }
  rpc.mockRejectedValueOnce(new Error(token))
  const response = await get()
  expect(response.status).toBe(503)
  expect(await response.text()).not.toContain(token)
  expect(JSON.stringify(log.mock.calls)).not.toContain(token)
  expect(render).not.toHaveBeenCalled()
})

it("링크별 20회 초과 시 PDF를 생성하지 않고 재시도 시간을 안내한다", async () => {
  const log = vi.spyOn(console, "warn").mockImplementation(() => {})
  rpc.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: 19 })
  const response = await get()
  expect(response.status).toBe(429)
  expect(response.headers.get("Retry-After")).toBe("19")
  expect(await response.text()).toContain(
    "20회까지 다운로드할 수 있습니다. 19초"
  )
  expect(JSON.stringify(log.mock.calls)).not.toContain(token)
  expect(render).not.toHaveBeenCalled()
})

it("한도 조회 실패와 생성 장애 시 다운로드 대신 안내를 보낸다", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {})
  rpc.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: 61 })
  expect((await get()).status).toBe(503)
  expect(render).not.toHaveBeenCalled()
  rpc.mockResolvedValueOnce({ data }).mockResolvedValueOnce({ data: 0 })
  render.mockRejectedValueOnce(new Error(token))
  const response = await get()
  expect(response.status).toBe(503)
  expect(response.headers.has("Content-Disposition")).toBe(false)
  expect(await response.text()).not.toContain(token)
  expect(JSON.stringify(log.mock.calls)).not.toContain(token)
})
