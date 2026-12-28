import { expect, it } from "vitest"
import { emptyMinutes } from "@/lib/minutes/empty"
import { editorRow, listEntry, signal } from "./rows"

const id = crypto.randomUUID()
const stamp = "2026-12-28T05:00:00+00:00"
const body = emptyMinutes("검토-회원", "")
const entry = { ...body, id, status: "draft", isCopy: false }

it("빈 작성일은 허용하고 목록에 메모, 본문과 공유 정보를 넘기지 않는다", () => {
  const row = {
    id,
    written_on: null,
    created_at: stamp,
    entry: { ...entry, share: {}, memo: "내부" },
  }
  const result = listEntry.parse(row)
  expect(result).toMatchObject({ id, writtenOn: "", status: "draft" })
  expect(result).not.toHaveProperty("memo")
  expect(result).not.toHaveProperty("share")
  expect(result).not.toHaveProperty("topics")
  expect(listEntry.safeParse({ ...row, id: crypto.randomUUID() }).success).toBe(
    false
  )
})

it("회원용 원본에서 업무 ID와 상태 버전이 모두 대응해야 한다", () => {
  const task = {
    id: crypto.randomUUID(),
    content: "업무",
    assignee: "",
    due: "",
    status: "done",
  }
  const row = {
    id,
    body: { ...body, tasks: [task] },
    revision: 2,
    createdAt: stamp,
    updatedAt: stamp,
    taskVersions: { [task.id]: 3 },
    share: null,
    isCopy: false,
    status: "draft",
  }
  expect(editorRow.parse(row)).toMatchObject({
    kind: "active",
    values: row.body,
    taskVersions: row.taskVersions,
  })
  expect(editorRow.safeParse({ ...row, taskVersions: {} }).success).toBe(false)
  expect(
    editorRow.safeParse({ ...row, body: { ...body, tasks: [task, task] } })
      .success
  ).toBe(false)
  expect(editorRow.safeParse({ ...row, status: "shared" }).success).toBe(false)
})

it("열람 신호에서 다른 사람의 프로필을 제외한다", () => {
  const data = { state: "active", revision: 1, status: "expired" }
  expect(signal.parse({ ...data, viewers: [{ name: "검토-회원" }] })).toEqual(
    data
  )
})
