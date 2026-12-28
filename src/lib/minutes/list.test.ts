import { expect, it } from "vitest"
import { emptyMinutes, minutesFixtures } from "../../../tests/minutes-fixture"
import { matchesMinutes, meetingDay, meetingTime } from "./list"

it("회의명, 프로젝트, 작성자로 검색하고 공백 및 영문 대소문자를 정리한다", () => {
  const find = (query: string) =>
    minutesFixtures.filter((row) => matchesMinutes(row, query))
  expect(find("시안 검토")).toHaveLength(1)
  expect(find(" 겨울빛    축제 ")).toHaveLength(2)
  expect(find("한지우")).toHaveLength(1)
  expect(find("미분류")).toHaveLength(1)
  expect(find("  ")).toHaveLength(minutesFixtures.length)
  expect(find("검색 없음")).toHaveLength(0)
  expect(
    matchesMinutes({ ...minutesFixtures[0], project: "Spring" }, "SPRING")
  ).toBe(true)
})

it("프로젝트는 지정한 경우에만 미리 채우고 시간은 입력한 부분만 표시한다", () => {
  const draft = emptyMinutes("가상 작성자", "2026-12-27", "겨울빛 축제")
  expect(draft.project).toBe("겨울빛 축제")
  expect(emptyMinutes(draft.author, draft.writtenOn).project).toBe("")
  const row = { ...minutesFixtures[0], ...draft }
  expect(meetingDay(row)).toBe("")
  expect(meetingTime(row)).toBe("")
  expect(meetingTime({ ...row, endTime: "14:30" })).toBe("14:30 종료")
  expect(meetingTime(minutesFixtures[0])).toBe("14:00–15:30")
})
