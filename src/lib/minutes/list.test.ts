import { expect, it } from "vitest"
import { copyMinutes, emptyMinutes, exampleMinutes } from "./examples"
import { matchesMinutes, meetingDay, meetingTime } from "./list"

it("회의명, 프로젝트, 작성자로 검색하고 공백 및 영문 대소문자를 정리한다", () => {
  const find = (query: string) =>
    exampleMinutes.filter((row) => matchesMinutes(row, query))
  expect(find("시안 검토")).toHaveLength(1)
  expect(find(" 겨울빛    축제 ")).toHaveLength(2)
  expect(find("한지우")).toHaveLength(1)
  expect(find("미분류")).toHaveLength(1)
  expect(find("  ")).toHaveLength(exampleMinutes.length)
  expect(find("검색 없음")).toHaveLength(0)
  expect(
    matchesMinutes({ ...exampleMinutes[0], project: "Spring" }, "SPRING")
  ).toBe(true)
})

it("프로젝트는 지정한 경우에만 미리 채우고 시간은 입력한 부분만 표시한다", () => {
  const draft = emptyMinutes("가상 작성자", "2026-12-27", "겨울빛 축제")
  expect(draft.project).toBe("겨울빛 축제")
  expect(emptyMinutes(draft.author, draft.writtenOn).project).toBe("")
  const row = { ...exampleMinutes[0], ...draft }
  expect(meetingDay(row)).toBe("")
  expect(meetingTime(row)).toBe("")
  expect(meetingTime({ ...row, endTime: "14:30" })).toBe("14:30 종료")
  expect(meetingTime(exampleMinutes[0])).toBe("14:00–15:30")
})

it("공유 중인 예시를 독립된 초안으로 복제하고 후속 업무 식별자도 다시 만든다", () => {
  const source = { ...exampleMinutes[0], status: "shared" as const }
  const copy = copyMinutes(source)
  expect(copy.status).toBe("draft")
  expect(copy.id).not.toBe(source.id)
  expect(copy.tasks[0].id).not.toBe(source.tasks[0].id)
  copy.tasks[0].content = "변경"
  expect(copy.tasks[0].content).not.toBe(source.tasks[0].content)
  expect(source.status).toBe("shared")
})
