import { describe, expect, it } from "vitest"
import JSZip from "jszip"

import { minutesFileName, attachmentHeader } from "@/lib/quote/files"
import { renderMinutesWord } from "@/lib/minutes-word/document"
import { emptyMinutes } from "./empty"
import { minutesTables } from "./export"
import { publicMinutes } from "./public"
import { fromDocument, minutesSchema, line } from "./outline"

function sample() {
  const values = emptyMinutes("테스트작성자", "2026-12-28", "내부프로젝트")
  values.title = "내부회의명"
  values.memo = "비공개메모"
  values.tasks = [
    {
      id: "기록번호",
      content: "운영 자료 발송",
      due: "",
      assignee: "",
      status: "inProgress",
    },
  ]
  values.topics = fromDocument(
    minutesSchema.node("doc", null, [
      line("장소", { kind: "heading", note: "재확인", role: "proposal" }),
      line("무대", { kind: "subheading" }),
      line("첫째", { kind: "number" }),
      line("하위", { kind: "number", indent: 1 }),
      line("둘째", { kind: "number" }),
      line("완료", { kind: "check", checked: true }),
      line("확인", { kind: "check", indent: 2 }),
      line("꾸미기", { kind: "bullet" }, [
        { type: "bold", from: 0, to: 3 },
        { type: "italic", from: 1, to: 3 },
        { type: "highlight", from: 0, to: 2 },
        { type: "code", from: 2, to: 3 },
      ]),
      line("인용", { kind: "quote" }),
      line("", { kind: "divider" }),
      line("foo", { kind: "code" }),
      line("bar", { kind: "code" }),
      ...[
        "https://example.org/?a=1&b=2",
        "mailto:demo@example.org",
        "http://example.org",
      ].map((href) =>
        line("주소", {}, [{ type: "link", href, from: 0, to: 2 }])
      ),
    ])
  )
  values.decisions = ["일정 확정", "안내 시작"]
  values.unresolved = [{ issue: "규모", reason: "신청 마감 전" }]
  return minutesTables(publicMinutes(values))
}

describe("회의록 공통 출력", () => {
  it("네 표의 순서와 열 너비를 유지하고 내부 필드를 제외한다", () => {
    const tables = sample()
    expect(tables).toHaveLength(4)
    for (const { widths, rows } of tables) {
      expect(widths.reduce((s, w) => s + w, 0)).toBe(170)
      for (const row of rows)
        expect(row.reduce((s, c) => s + c.span, 0)).toBe(widths.length)
    }
    expect(JSON.stringify(tables)).not.toMatch(
      /내부|비공개|기록번호|inProgress/
    )
    expect(JSON.stringify(tables)).toMatch(
      /회의록.*회의 일시.*회의 장소.*작성자.*작성일.*회의 안건.*참석자.*내용.*비고.*결과.*To do.*일정.*결정사항.*보류 사유.*다음 회의 안건.*특이사항/
    )
    expect(JSON.stringify(tables)).toMatch(/운영 자료 발송.*담당자.*미정.*미정/)
    expect(JSON.stringify(tables[2].rows[1])).not.toMatch(/•|순서/)
    expect(tables[2].rows[1][1].lines[0].runs[0].bold).toBe(true)
    expect(
      tables[2].rows.slice(2).map((row) => row[1].lines[0].runs[0].text)
    ).toEqual(["주요 결정사항", "미결정 사안", "다음 회의 안건"])
  })
  it("번호, 들여쓰기와 체크를 옮기고 코드 블록은 줄바꿈으로 잇는다", () => {
    const lines = sample()[1].rows[1][1].lines
    expect(lines.slice(2, 7).map((l) => [l.indent, l.runs[0].text])).toEqual([
      [0, "1. "],
      [1, "1. "],
      [0, "2. "],
      [0, "☑ "],
      [2, "☐ "],
    ])
    expect(
      lines
        .filter((l) => l.kind === "code")
        .map((l) => l.runs.map((r) => r.text).join(""))
    ).toEqual(["foo\nbar"])
  })
  it("Word의 내용 표만 주제 사이의 가로선을 없애고 오른쪽에 해당 비고를 둔다", async () => {
    const data = publicMinutes(emptyMinutes("", ""))
    data.topics = [
      { title: "동선", note: "현장", role: "", subtopics: [] },
      {
        title: "인쇄 준비",
        note: "내부 검토 후 담당자에게 전달",
        role: "",
        subtopics: [],
      },
    ]
    const zip = await JSZip.loadAsync(
      await renderMinutesWord(minutesTables(data))
    )
    const xml = await zip.file("word/document.xml")!.async("string")
    const [, , body, results] = xml.split("<w:tbl>")
    expect(body).toContain('<w:insideH w:val="nil"')
    expect(results).toContain('<w:insideH w:val="single"')
    const cells = body.split("<w:tr>")[3].split("<w:tc>")
    expect(cells[2]).toContain("인쇄 준비")
    expect(cells[3]).toContain("내부 검토 후 담당자에게 전달")
  })
  it("빈 문서와 날짜 없이 종료 시각만 쓴 경우를 구분한다", () => {
    const data = publicMinutes(emptyMinutes("", ""))
    const tables = minutesTables(data)
    expect(JSON.stringify(tables[0]).match(/미기재/g)).toHaveLength(6)
    expect(JSON.stringify(tables[1])).not.toContain("미기재")
    expect(JSON.stringify(tables).match(/없음/g)).toHaveLength(5)
    expect(
      minutesTables({ ...data, endTime: "13:10" })[0].rows[1][1].lines[0]
        .runs[0].text
    ).toBe("13:10 종료")
  })
  it("결과가 길면 빈칸을 줄이고 비고 없는 여러 주제는 Word의 같은 칸에 이어 쓴다", async () => {
    const data = publicMinutes(emptyMinutes("", ""))
    const blank = minutesTables(data)[1].minHeights[1]
    data.decisions = Array.from({ length: 8 }, (_, i) => "결정 " + i)
    expect(minutesTables(data)[1].minHeights[1]).toBeLessThan(blank)
    data.topics = [
      {
        title: "긴 주제",
        role: "",
        note: "",
        subtopics: [{ title: "", details: Array(19).fill("안내") }],
      },
      { title: "짧은 주제", role: "", note: "", subtopics: [] },
    ]
    const zip = await JSZip.loadAsync(
      await renderMinutesWord(minutesTables(data))
    )
    const xml = await zip.file("word/document.xml")!.async("string")
    const [, , body, results] = xml.split("<w:tbl>")
    expect(body.match(/<w:tr>/g)).toHaveLength(2)
    expect(
      body
        .split("<w:tc>")
        .some((part) => part.includes("긴 주제") && part.includes("짧은 주제"))
    ).toBe(true)
    expect(results.match(/•/g)).toHaveLength(8)
    expect(
      results.split("</w:tr>").find((r) => r.includes("주요 결정사항"))
    ).not.toContain("cantSplit")
  })
  it.each([
    ["", "", "회의록"],
    ["", "초안", "회의록_초안"],
    ["2026-01-01", " ", "회의록_2026-01-01"],
    ["2026-01-01", " A/B:? ", "회의록_2026-01-01_A-B--"],
  ])("회원 파일명 %s %s", (date, title, name) => {
    for (const ext of ["pdf", "docx"] as const) {
      const file = minutesFileName(date, title, ext)
      expect(file).toBe(name + "." + ext)
      expect(attachmentHeader(file, `minutes.${ext}`)).toContain(
        encodeURIComponent(file)
      )
    }
  })
  it("Word는 세로 병합을 유지하고 본문의 직접 지정한 글머리와 결과 항목에만 기호를 넣는다", async () => {
    const data = publicMinutes(emptyMinutes("", ""))
    data.topics = fromDocument(
      minutesSchema.node("doc", null, [
        line("직접 만든 목록", { kind: "bullet" }),
        line("일반 문장"),
      ])
    )
    data.decisions = ["첫 번째 결정", "• 두 번째 결정"]
    data.nextAgenda = "첫째 안건\n둘째 안건"
    const zip = await JSZip.loadAsync(
      await renderMinutesWord(minutesTables(data))
    )
    const xml = await zip.file("word/document.xml")!.async("string")
    expect(xml).not.toMatch(
      /<w:(keepNext|keepLines|numPr|pageBreakBefore|tblHeader)\b/
    )
    expect(xml.match(/•/g)).toHaveLength(5)
    expect(xml.match(/w:color w:val="1F4E79"/g)).toHaveLength(3)
    expect(xml).not.toMatch(
      /•\s*(없음|일반 문장|주요 결정사항|미결정 사안|다음 회의 안건)/
    )
    expect(xml.match(/<w:vMerge w:val="restart"/g)).toHaveLength(2)
    expect(xml.match(/<w:vMerge w:val="continue"/g)).toHaveLength(5)
    expect(xml).toContain('w:val="thick"')
    expect(xml).toContain('w:hRule="atLeast"')
    expect(xml).toMatch(
      /회의 일시.*회의 장소.*작성자.*작성일.*내용.*비고.*To do.*일정.*첫 번째 결정.*두 번째 결정.*특이사항/
    )
  })
  it("Word 본문과 관계 파일에 네 표, 서식과 허용한 링크가 들어간다", async () => {
    const zip = await JSZip.loadAsync(await renderMinutesWord(sample()))
    const xml = await zip.file("word/document.xml")!.async("string")
    const rels = await zip.file("word/_rels/document.xml.rels")!.async("string")
    expect(xml.match(/<w:tbl>/g)).toHaveLength(4)
    expect(xml).not.toMatch(/비공개|내부|기록번호|inProgress/)
    expect(xml.match(/<w:cantSplit\/>/g)).toHaveLength(3)
    for (const token of [
      "맑은 고딕",
      'w:eastAsia="맑은 고딕"',
      'w:val="40"',
      "D9E2F3",
      "w:highlight",
      "w:strike",
      "<w:i/>",
      "<w:b/>",
      "w:br",
      "w:pgMar",
      "재확인",
      "[제안]",
      "☑",
      "☐",
    ])
      expect(xml).toContain(token)
    expect(rels).toContain("https://example.org/?a=1&amp;b=2")
    expect(rels).toContain("http://example.org")
    expect(rels).toContain("mailto:demo@example.org")
  })
})
