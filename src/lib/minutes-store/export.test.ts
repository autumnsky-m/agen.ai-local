import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { emptyMinutes } from "@/lib/minutes/empty"
import { publicMinutes } from "@/lib/minutes/public"
import { minutesByteLimit } from "@/lib/validations/minutes"
import { exportMinutes } from "./export"

const { viewer, active, wait, log } = vi.hoisted(() => ({
  viewer: vi.fn(),
  active: vi.fn(),
  wait: vi.fn(),
  log: vi.fn(),
}))
vi.mock("@/lib/auth/session", () => ({ getViewer: viewer }))
vi.mock("./store", () => ({ minutesStore: { isActive: active } }))
vi.mock("@/lib/quote-store/export-limit", () => ({
  exportWait: wait,
  logExport: log,
}))
const id = "00000000-0000-4000-8000-000000000065"
const data = {
  ...publicMinutes(emptyMinutes("", "")),
  agenda: "저장하기 전",
  title: "사내/기획",
}
const render = vi.fn(async () => Buffer.from("test"))
function call(
  body: unknown = data,
  format: "word" | "pdf" = "word",
  headers: Record<string, string> = {},
  key = id
) {
  const request = new Request("http://localhost/", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
  return exportMinutes(request, key, format, render)
}
beforeEach(() => {
  viewer.mockResolvedValue({ status: "approved" })
  active.mockResolvedValue(true)
  wait.mockResolvedValue(0)
})
afterEach(() => {
  vi.clearAllMocks()
})
it.each(["word", "pdf"] as const)(
  "저장 전 자료와 파일명, 회원별 제한을 %s에 적용한다",
  async (format) => {
    const result = await call(data, format)
    expect(result.status).toBe(200)
    expect(result.headers.get("Cache-Control")).toContain("no-store")
    expect(
      decodeURIComponent(result.headers.get("Content-Disposition")!)
    ).toContain("회의록_사내-기획." + (format === "word" ? "docx" : "pdf"))
    expect(active).toHaveBeenCalledWith(id)
    expect(wait).toHaveBeenCalledWith({ kind: "minutes_" + format })
    expect(JSON.stringify(render.mock.calls)).toContain("저장하기 전")
    expect(JSON.stringify(render.mock.calls)).not.toContain("사내")
    wait.mockResolvedValue(13)
    const retry = await call(data, format)
    expect(retry.status).toBe(429)
    expect(retry.headers.get("Retry-After")).toBe("13")
    expect(render).toHaveBeenCalledTimes(1)
  }
)
it.each(["signed-out", "suspended", "pending", "unavailable"])(
  "비승인 %s 접근을 차단한다",
  async (status) => {
    viewer.mockResolvedValue({ status })
    expect((await call()).status).toBe(status === "unavailable" ? 503 : 403)
    expect(active).not.toHaveBeenCalled()
    expect(render).not.toHaveBeenCalled()
  }
)
it("잘못된 주소와 없거나 휴지통으로 간 문서는 내보내지 않는다", async () => {
  expect((await call(data, "word", {}, "bad")).status).toBe(404)
  active.mockResolvedValue(false)
  expect((await call()).status).toBe(404)
  expect(wait).not.toHaveBeenCalled()
})
it("형식, 실제 바이트와 내부 키, 링크를 확인한다", async () => {
  expect(
    (await call(data, "word", { "Content-Type": "text/plain" })).status
  ).toBe(415)
  expect(
    (
      await call(data, "word", {
        "Content-Length": String(minutesByteLimit + 1),
      })
    ).status
  ).toBe(413)
  expect(
    (await call({ ...data, decisions: Array(140).fill("가".repeat(2000)) }))
      .status
  ).toBe(413)
  for (const body of [
    "{",
    { ...data, memo: "원문" },
    {
      ...data,
      tasks: [{ content: "", due: "", assignee: "", status: "done" }],
    },
    {
      ...data,
      topics: [
        {
          title: "링크",
          role: "",
          note: "",
          subtopics: [],
          titleMarks: [{ from: 0, to: 1, type: "link", href: "file:///local" }],
        },
      ],
    },
  ])
    expect((await call(body)).status).toBe(400)
  expect(wait).not.toHaveBeenCalled()
})
it("실패 단계만 기록하고 원본과 예외를 노출하지 않는다", async () => {
  wait.mockRejectedValueOnce(new Error("private"))
  expect((await call()).status).toBe(503)
  render.mockRejectedValueOnce(new Error("private"))
  expect((await call()).status).toBe(503)
  expect(log.mock.calls).toEqual([
    ["minutes_word", "limit", 503],
    ["minutes_word", "generate", 503],
  ])
})
