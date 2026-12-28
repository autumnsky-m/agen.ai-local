import { it, expect } from "vitest"
import { emptyMinutes } from "@/lib/minutes/empty"
import { minutesTables } from "@/lib/minutes/export"
import { publicMinutes } from "@/lib/minutes/public"
import { renderMinutesPdf } from "./document"
import { minutesPages, usableHeight, padding } from "./layout"

function sample(text: string) {
  const data = publicMinutes(emptyMinutes("金가상", "2026-12-20"))
  data.remarks = "특이사항 끝"
  data.topics = [
    {
      title: "현장 점검",
      role: "decision",
      note: "완료",
      subtopics: [
        {
          title: "회의",
          details: [
            { text: "필수 항목", kind: "check", checked: true, indent: 1 },
            { text: "선택 항목", kind: "check", indent: 1 },
            {
              text: "정보",
              kind: "paragraph",
              indent: 0,
              marks: [
                { type: "link", from: 0, to: 2, href: "https://example.org" },
              ],
            },
            {
              text: "기울임",
              kind: "paragraph",
              indent: 0,
              marks: [{ type: "italic", from: 0, to: 3 }],
            },
            { text, kind: "paragraph", indent: 2 },
          ],
        },
      ],
    },
  ]
  return minutesTables(data)
}

it("저장 전 Word 네 표의 순서와 텍스트를 그대로 표시한다", async () => {
  const tables = sample("원문")
  const rows = (await minutesPages(tables)).flat()
  const original = tables.flatMap((t) =>
    t.rows.flatMap((row) =>
      row.map((c) => c.lines.flatMap((l) => l.runs.map((r) => r.text)).join(""))
    )
  )
  const printed = rows.flatMap((row) =>
    row.cells.map((c) =>
      c.lines.flatMap((l) => l.pieces.map((p) => p.text)).join("")
    )
  )
  expect(printed).toEqual(original)
  expect(rows.filter((row) => row.start)).toHaveLength(4)
  const pieces = rows.flatMap((row) =>
    row.cells.flatMap((c) => c.lines.flatMap((line) => line.pieces))
  )
  expect(pieces.filter((p) => p.han).map((p) => p.text)).toEqual(["金"])
  expect(
    pieces.filter((p) => p.checkbox !== undefined).map((p) => p.checkbox)
  ).toEqual([true, false])
  expect(pieces.find((p) => p.italic)?.text).toBe("기울임")
})

it("좁은 비고 열에서 짧은 단어를 나누지 않고 줄을 바꾼다", async () => {
  const tables = sample("본문")
  tables[1].rows[1][2].lines[0].runs[0].text = "개장 전 최종 확인"
  const rows = (await minutesPages(tables)).flat()
  const note = rows.find((row) => row.cells[0].style === "side" && !row.start)!
    .cells[2]
  expect(
    note.lines.map((line) =>
      line.pieces
        .map((piece) => piece.text)
        .join("")
        .trim()
    )
  ).toEqual(["개장 전", "최종", "확인"])
})

it("한글과 붙여 쓴 긴 단어도 최대 폭과 한 쪽 높이를 넘지 않는다", async () => {
  const body = "가나다라마바사".repeat(1000) + "ABCD".repeat(700) + "마지막줄"
  const tables = sample(body)
  const pages = await minutesPages(tables)
  expect(pages.length).toBeGreaterThan(3)
  for (const page of pages) {
    expect(
      page.reduce((sum, row) => sum + row.height + row.gap, 0)
    ).toBeLessThanOrEqual(usableHeight)
    for (const row of page)
      for (const cell of row.cells)
        for (const line of cell.lines) {
          const width = line.pieces.reduce((sum, p) => sum + p.width, 0)
          expect(width + line.left + padding * 2).toBeLessThanOrEqual(
            cell.width
          )
        }
  }
  const text = pages
    .flatMap((page) =>
      page.flatMap((r) =>
        r.cells.flatMap((c) =>
          c.lines
            .filter((l) => l.left > 26)
            .flatMap((l) => l.pieces.map((p) => p.text))
        )
      )
    )
    .join("")
  expect(text).toBe(body)
  expect(pages[1][0].cells[0].lines.map((l) => l.pieces[0]?.text)).toEqual([
    "회의",
    "내용",
  ])
  expect(pages[1][0].start).toBe(true)
  expect(pages[1].at(-1)?.end).toBe(true)
  expect(JSON.stringify(pages.at(-1))).toContain("특이사항 끝")
})

it("실제 PDF에 링크와 한글·한자 글꼴을 포함하고 쪽수가 일치한다", async () => {
  const data = sample("서울 漢字".repeat(380))
  data[1].rows[1][1].lines[0].runs.push({ text: "서울·東京" })
  const pages = await minutesPages(data)
  const doc = (await renderMinutesPdf(data)).toString("latin1")
  expect(doc).toMatch(/^%PDF-/)
  expect(doc.match(/\/Type \/Page\b/g)).toHaveLength(pages.length)
  expect(doc).toContain("https://example.org")
  expect(doc).toContain("Pretendard")
  expect(doc).toContain("NotoSansKR-Regular")
  expect(
    pages[0].flatMap((r) =>
      r.cells.flatMap((c) =>
        c.lines.flatMap((l) =>
          l.pieces.filter((p) => p.han && p.bold).map((p) => p.text)
        )
      )
    )
  ).toContain("東京")
  expect(doc.match(/\/BaseFont .*/g)?.join(",")).toContain("NotoSansKR-Bold")
}, 30000)

it("글꼴에 없는 글자는 비슷한 글자나 네모로 바꾸고 체크박스는 남긴다", async () => {
  const data = sample("기록📝 3∼5 ✔ ☑ ㉠ 一式")
  const pieces = (await minutesPages(data)).flatMap((page) =>
    page.flatMap((r) =>
      r.cells.flatMap((c) => c.lines.flatMap((l) => l.pieces))
    )
  )
  const text = pieces.map((p) => p.text).join("")
  expect(text).toContain("기록□ 3～5 ✓ ")
  expect(pieces.some((p) => p.checkbox === true)).toBe(true)
  expect(pieces.filter((p) => p.han).map((p) => p.text)).toEqual(
    expect.arrayContaining(["㉠", "一式"])
  )
  expect((await renderMinutesPdf(data)).toString("latin1")).not.toContain(
    "/Helvetica"
  )
}, 30000)

it("여러 쪽에 걸친 비고·후속 업무와 기한은 독립적으로 이어지고 다음 항목 제목을 홀로 두지 않는다", async () => {
  const data = publicMinutes(emptyMinutes("", ""))
  data.topics = [
    {
      title: "회의",
      note: "확인 사항 ".repeat(1200) + "비고끝",
      role: "",
      subtopics: [],
    },
  ]
  data.tasks = Array.from({ length: 9 }, (_, i) => ({
    content: "후속 ".repeat(160) + "업무끝" + i,
    assignee: "추진팀".repeat(32),
    due: "기한".repeat(42) + "기한끝" + i,
  }))
  data.decisions = ["첫째", "둘째", "셋째"]
  data.unresolved = [{ issue: "준비", reason: "날짜" }]
  const pages = await minutesPages(minutesTables(data))
  const text = pages
    .flatMap((page) =>
      page.flatMap((row) =>
        row.cells.flatMap((cell) =>
          cell.lines.flatMap((line) => line.pieces.map((piece) => piece.text))
        )
      )
    )
    .join("")
  expect(text).toContain("비고끝")
  expect(text.match(/업무끝/g)).toHaveLength(9)
  expect(text.match(/기한끝/g)).toHaveLength(9)
  for (const page of pages) {
    expect(
      page.reduce((sum, row) => sum + row.gap + row.height, 0)
    ).toBeLessThanOrEqual(usableHeight)
    expect(page.at(-1)?.cells.some((c) => c.style === "header")).toBe(false)
  }
})

it("주제가 바뀌어도 가로선 없이 이어 쓰고 새 비고가 있는 제목 옆에만 비고를 시작한다", async () => {
  const data = publicMinutes(emptyMinutes("", ""))
  data.topics = [
    { title: "공간 구성", note: "현장", role: "", subtopics: [] },
    { title: "일정 확인", note: "", role: "", subtopics: [] },
    {
      title: "준비 사항",
      note: "안내 문구 검토 후 담당팀에 전달",
      role: "",
      subtopics: [],
    },
  ]
  const pages = await minutesPages(minutesTables(data))
  const [header, first, next] = pages
    .flat()
    .filter((row) => row.cells[0].style === "side")
    .slice(0, 3)
  expect(header.divider).toBe(true)
  expect(first.divider).toBe(false)
  expect(first.cells[1].lines.map((line) => line.pieces[0].text)).toEqual([
    "공간 구성",
    "일정 확인",
  ])
  expect(first.cells[2].lines[0].pieces[0].text).toBe("현장")
  expect(next.cells[1].lines[0].pieces[0].text).toBe("준비 사항")
  expect(
    next.cells[2].lines
      .flatMap((line) => line.pieces.map((piece) => piece.text))
      .join("")
  ).toBe(data.topics[2].note)
})

it("긴 주제 뒤 한 줄짜리 주제의 여백 때문에 특이사항만 다음 쪽으로 넘어가지 않는다", async () => {
  const data = publicMinutes(emptyMinutes("", ""))
  data.topics = [
    {
      title: "긴 주제",
      role: "",
      note: "",
      subtopics: [{ title: "", details: Array(19).fill("가상 문단") }],
    },
    { title: "짧은 주제", role: "", note: "", subtopics: [] },
  ]
  const pages = await minutesPages(minutesTables(data))
  expect(pages).toHaveLength(1)
  expect(pages[0].at(-1)?.cells[0].lines[0].pieces[0].text).toBe("특이사항")
})

it("남은 높이가 애매해도 결과 표 머리글과 후속 업무를 한 쪽에 둔다", async () => {
  for (const count of [22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34]) {
    const data = publicMinutes(emptyMinutes("", ""))
    data.topics = [
      {
        title: "",
        role: "",
        note: "",
        subtopics: [{ title: "", details: Array(count).fill("내용") }],
      },
    ]
    data.tasks = [{ content: "업무", due: "금요일", assignee: "담당자" }]
    const pages = await minutesPages(minutesTables(data))
    for (const page of pages)
      expect(page.at(-1)?.cells.some((c) => c.style === "header")).toBe(false)
  }
})
