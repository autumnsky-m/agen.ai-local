import { describe, expect, it } from "vitest"

import { minutesFormSchema } from "@/lib/validations/minutes"
import { errorField } from "./errors"
import { minutesFixtures } from "../../../tests/minutes-fixture"

describe("저장 검사 오류를 표시할 칸", () => {
  it("결정·미결정·참석자·회의 내용의 오류를 각 입력 칸에 연결한다", () => {
    const { id, status, ...rest } = minutesFixtures[0]
    expect(id && status).toBeTruthy()
    const long = (length: number) => "가".repeat(length)
    const result = minutesFormSchema.safeParse({
      ...rest,
      title: "",
      attendees: ["김", long(101)],
      decisions: ["정함", long(2001)],
      unresolved: [{ issue: long(1500), reason: long(600) }],
      topics: [{ title: long(301), note: "", role: "", subtopics: [] }],
    })
    expect(result.error?.issues.map((issue) => errorField(issue.path))).toEqual(
      expect.arrayContaining([
        "title",
        "attendees",
        "decisions.1",
        "unresolved.0.issue",
        "topics",
      ])
    )
  })
  it("문서 전체 오류는 특정 칸에 연결하지 않는다", () => {
    expect(errorField([])).toBeNull()
  })
})
