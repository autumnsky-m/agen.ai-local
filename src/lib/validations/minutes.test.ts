import { describe, expect, it } from "vitest"

import { emptyMinutes, minutesFixtures } from "../../../tests/minutes-fixture"
import {
  minutesByteLimit,
  minutesDraftSchema,
  minutesFormSchema,
  minutesMemoLimit,
  minutesTaskSchema,
} from "./minutes"

const empty = emptyMinutes("", "")
const body = { ...empty, title: "기획 회의", writtenOn: "2026-12-27" }
const valid = (value: unknown) => minutesFormSchema.safeParse(value).success

describe("회의록 입력", () => {
  it("예시에서 목록 전용 값을 뺀 본문을 저장할 수 있다", () => {
    for (const { id, status, ...fields } of minutesFixtures) {
      expect(id).toBeTruthy()
      expect(status).toBeTruthy()
      expect(minutesFormSchema.parse(fields)).toEqual(fields)
    }
  })

  it("초안에는 빈칸을 허용하고 저장할 때 회의명과 작성일을 모두 확인한다", () => {
    expect(minutesDraftSchema.parse(empty)).toEqual(empty)
    const result = minutesFormSchema.safeParse(empty)
    expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
      "title",
      "writtenOn",
    ])
    expect(valid(body)).toBe(true)
    expect(valid({ ...body, title: " \t\n " })).toBe(false)
    expect(valid({ ...body, writtenOn: "2026-02-29" })).toBe(false)
    expect(valid({ ...body, startTime: "23:59" })).toBe(true)
    expect(valid({ ...body, endTime: "24:00" })).toBe(false)
  })

  it.each([
    ["title", 100],
    ["location", 200],
    ["author", 100],
    ["agenda", 2000],
    ["memo", minutesMemoLimit],
    ["nextAgenda", 5000],
    ["remarks", 5000],
  ] as const)(
    "%s의 공백과 줄바꿈을 포함하고 초과해도 자르지 않는다",
    (key, limit) => {
      const value = "가".repeat(limit - 2) + " \n"
      expect(valid({ ...body, [key]: value })).toBe(true)
      expect(valid({ ...body, [key]: value + " " })).toBe(false)
    }
  )

  it("주요 결정사항은 개수에 관계없이 항목별로 2,000자까지 허용한다", () => {
    const decisions = Array.from({ length: 30 }, (_, i) => `결정 ${i + 1}`)
    expect(
      valid({ ...body, decisions: [...decisions, "가".repeat(2000)] })
    ).toBe(true)
    expect(
      valid({ ...body, decisions: [...decisions, "가".repeat(2001)] })
    ).toBe(false)
  })

  it("미결정 사안과 보류 사유는 합계 2,000자까지 허용한다", () => {
    const issue = "안".repeat(1999)
    expect(valid({ ...body, unresolved: [{ issue, reason: "가" }] })).toBe(true)
    expect(valid({ ...body, unresolved: [{ issue, reason: "보류" }] })).toBe(
      false
    )
    expect(valid({ ...body, attendees: ["김".repeat(101)] })).toBe(false)
  })

  it("후속 업무의 상태와 글자 수를 확인하고 기한의 원문을 보존한다", () => {
    const task = minutesFixtures[0].tasks[0]
    expect(minutesTaskSchema.parse(task).due).toBe("개막 전날")
    expect(
      valid({ ...body, tasks: [{ ...task, content: "가".repeat(2001) }] })
    ).toBe(false)
    expect(valid({ ...body, tasks: [{ ...task, status: "other" }] })).toBe(
      false
    )
  })

  it("직렬화한 한글 포함 본문이 정확히 800KiB일 때만 경계 안에 있다", () => {
    const input = {
      ...body,
      memo: "한".repeat(minutesMemoLimit),
      topics: [
        {
          title: "",
          role: "",
          note: "",
          subtopics: [
            { title: "", details: Array(12).fill("가".repeat(10000)) },
          ],
        },
      ],
      tasks: [{ ...minutesFixtures[0].tasks[0], due: "" }],
    }
    const remaining =
      minutesByteLimit - Buffer.byteLength(JSON.stringify(input))
    input.tasks[0].due = "a".repeat(remaining)
    expect(valid(input)).toBe(true)
    input.tasks[0].due += "a"
    expect(valid(input)).toBe(false)
  })
})
