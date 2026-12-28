import { describe, expect, it } from "vitest"
import { minutesFixtures } from "../../../tests/minutes-fixture"
import { publicChanged, publicMinutes } from "./public"

describe("회의록 공개 범위", () => {
  const source = minutesFixtures[0]
  const shared = publicMinutes(source)

  it("공개된 네 표와 업무 내용·담당자·기한만 남긴다", () => {
    expect(Object.keys(shared).sort()).toEqual(
      [
        "meetingDate",
        "startTime",
        "endTime",
        "location",
        "agenda",
        "author",
        "writtenOn",
        "attendees",
        "topics",
        "tasks",
        "decisions",
        "unresolved",
        "nextAgenda",
        "remarks",
      ].sort()
    )
    expect(shared.tasks).toEqual([
      { content: "안내 표지 위치 확인", assignee: "이도윤", due: "개막 전날" },
    ])
  })

  it("회의명·프로젝트·전사본·진행 상태만 바뀌면 갱신하지 않는다", () => {
    const edit = structuredClone(source)
    edit.title = edit.project = edit.memo = "비공개 변경"
    edit.tasks[0].status = "done"
    expect(publicChanged(publicMinutes(edit), shared)).toBe(false)
    edit.tasks[0].assignee = "담당자 변경"
    expect(publicChanged(publicMinutes(edit), shared)).toBe(true)
  })

  it("회의 내용의 서식도 공개 변경에 포함한다", () => {
    const edit = structuredClone(source)
    edit.topics[0].titleMarks = [{ from: 0, to: 2, type: "bold" }]
    expect(publicChanged(publicMinutes(edit), shared)).toBe(true)
  })

  it("소제목 속성 순서가 달라도 같고 문단 순서가 바뀌면 다르다", () => {
    const editor = structuredClone(shared)
    const sub = editor.topics[0].subtopics[0]
    sub.indent = 1
    const saved = structuredClone(editor)
    saved.topics[0].subtopics[0] = {
      title: sub.title,
      indent: 1,
      details: [...sub.details],
    }
    expect(publicChanged(editor, saved)).toBe(false)
    sub.details.reverse()
    expect(publicChanged(editor, saved)).toBe(true)
  })
})
