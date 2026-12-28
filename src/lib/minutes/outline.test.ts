import { describe, expect, it } from "vitest"
import {
  TextSelection,
  AllSelection,
  type EditorState,
  type Command,
} from "prosemirror-state"
import { undo, redo } from "prosemirror-history"
import { minutesFixtures } from "../../../tests/minutes-fixture"
import { minutesFormSchema } from "@/lib/validations/minutes"
import {
  makeState,
  applyEdit,
  currentKind,
  formatLine,
  indent,
  shiftLine,
  newLine,
  copyText,
  copiedSlice,
  pasteTransaction,
  hasNotedHeading,
} from "./editor-commands"
import {
  toDocument,
  fromDocument,
  line,
  minutesSchema,
  readLineAttrs,
} from "./outline"

function run(state: EditorState, command: Command) {
  let next = state
  command(state, (tr) => {
    next = state.apply(tr)
  })
  return next
}

describe("한 문서에서 회의 내용 편집", () => {
  it("기존 주제·소주제·비고·역할과 상세 문단을 왕복 변환한다", () => {
    const topics = minutesFixtures[0].topics
    expect(fromDocument(toDocument(topics))).toEqual(topics)
    expect(fromDocument(toDocument([]))).toEqual([])
  })
  it("제목 없이 한글 문단과 빈 줄을 이어 쓰고 전체 삭제 후 되돌린다", () => {
    let state = makeState([])
    state = state.apply(state.tr.insertText("첫 문단"))
    state = run(run(state, newLine), newLine)
    state = state.apply(state.tr.insertText("둘째 문단"))
    expect(fromDocument(state.doc)[0].subtopics[0].details).toEqual([
      "첫 문단",
      "",
      "둘째 문단",
    ])
    const selected = state.apply(
      state.tr.setSelection(new AllSelection(state.doc))
    )
    expect(currentKind(selected)).toBe("paragraph")
    const cleared = applyEdit(selected, selected.tr.deleteSelection())
    expect(fromDocument(cleared.doc)).toEqual([])
    const restored = run(cleared, undo)
    expect(restored.doc.textContent).toBe("첫 문단둘째 문단")
    expect(run(restored, redo).doc.textContent).toBe("")
  })
  it("제목과 소제목을 추가한 뒤 Enter를 누르면 본문, 목록에서 Enter를 누르면 다음 목록을 쓴다", () => {
    let state = makeState([])
    for (const kind of ["heading", "subheading", "bullet"] as const) {
      state = run(state, formatLine(kind))
      state = state.apply(state.tr.insertText(kind))
      state = run(state, newLine)
      expect(state.selection.$from.parent.attrs.kind).toBe(
        kind === "bullet" ? "bullet" : "paragraph"
      )
    }
    state = run(state, newLine)
    expect(state.selection.$from.parent.attrs.kind).toBe("paragraph")
    const result = fromDocument(state.doc)
    expect(result[0].title).toBe("heading")
    expect(result[0].subtopics[0].title).toBe("subheading")
    expect(toDocument(result).eq(state.doc)).toBe(true)
  })
  it("선택한 여러 문단의 들여쓰기를 두 단계로 제한하고 되돌린다", () => {
    let state = makeState(minutesFixtures[0].topics)
    state = state.apply(
      state.tr.setSelection(
        TextSelection.create(state.doc, 1, state.doc.content.size - 1)
      )
    )
    const moved = run(run(run(state, indent(1)), indent(1)), indent(1))
    moved.doc.forEach((node) => expect(node.attrs.indent).toBe(2))
    expect(toDocument(fromDocument(moved.doc)).eq(moved.doc)).toBe(true)
    expect(run(run(moved, indent(-1)), indent(-1)).doc.eq(state.doc)).toBe(true)
  })
  it("주제와 하위 내용을 순서대로 이동하고 역할·비고를 보존한다", () => {
    const topics = [
      ...minutesFixtures[0].topics,
      { title: "홍보", note: "", role: "" as const, subtopics: [] },
    ]
    const state = makeState(topics)
    expect(run(state, shiftLine(-1))).toBe(state)
    const next = run(state, shiftLine(1))
    expect(fromDocument(next.doc)).toEqual(topics.toReversed())
    expect(run(next, shiftLine(-1)).doc.eq(state.doc)).toBe(true)
  })
  it("복사한 글은 줄마다 줄바꿈 하나이고 빈 줄을 늘리지 않는다", () => {
    const state = makeState([])
    const slice = minutesSchema
      .node("doc", null, [line("첫 줄"), line(), line("셋째 줄")])
      .slice(1, 13)
    expect(copyText(slice)).toBe("첫 줄\n\n셋째 줄")
    const pasted = pasteTransaction(
      state,
      { html: "<b>굵게</b>", text: "첫 줄\r\n둘째 줄" },
      slice
    )
    expect(pasted?.doc.childCount).toBe(2)
    expect(pasted?.doc.textContent).toBe("첫 줄둘째 줄")
  })
  it("편집기에서 복사한 내용은 빈 줄에서도 서식을 유지하고, 글이 있으면 기본 처리에 맡긴다", () => {
    const html = '<h2 data-pm-slice="1 1 []" data-kind="heading">제목</h2>'
    const source = minutesSchema.node("doc", null, [
      line("제목", { kind: "heading", note: "메모" }),
      line("항목", { kind: "bullet", indent: 1 }),
    ])
    const slice = source.slice(1, source.content.size - 1)
    const state = makeState([])
    const next = state.apply(
      pasteTransaction(state, { html, text: "" }, slice)!
    )
    expect(next.doc.eq(source)).toBe(true)
    expect(next.selection.from).toBe(source.content.size - 1)
    expect(pasteTransaction(next, { html, text: "" }, slice)).toBeNull()
  })
  it("줄의 일부만 복사하면 역할·비고를 옮기지 않는다", () => {
    const doc = minutesSchema.node("doc", null, [
      line("제목 글", { kind: "heading", note: "메모" }),
      line("본문 글"),
    ])
    const copy = (from: number, to: number) => {
      const selection = TextSelection.create(doc, from, to)
      return copiedSlice(selection.content(), selection).content
    }
    // 한 줄 안의 일부는 글자만 남습니다.
    expect(copy(1, 3).firstChild?.isText).toBe(true)
    // 줄 전체는 비고까지 그대로입니다.
    expect(copy(1, 5).firstChild?.attrs.note).toBe("메모")
    // 여러 줄에서 잘린 첫 줄은 종류만 남깁니다.
    const cut = copy(3, doc.content.size - 1)
    expect(cut.firstChild?.attrs).toMatchObject({ kind: "heading", note: "" })
    expect(cut.childCount).toBe(2)
  })
  it("이미 그 서식인 줄은 들여쓰기를 지키고 나머지만 바꾼다", () => {
    const doc = minutesSchema.node("doc", null, [
      line("본문", { indent: 1 }),
      line("목록", { kind: "bullet" }),
    ])
    let state = makeState([])
    state = state.apply(
      state.tr.replaceWith(0, state.doc.content.size, doc.content)
    )
    state = state.apply(state.tr.setSelection(new AllSelection(state.doc)))
    const next = run(state, formatLine("paragraph"))
    expect(next.doc.child(0).attrs.indent).toBe(1)
    expect(next.doc.child(1).attrs.kind).toBe("paragraph")
  })
  it("복사한 HTML의 data 속성에서 종류·들여쓰기·역할·비고를 되읽는다", () => {
    for (const source of [
      line("제목", { kind: "heading", role: "concern", note: "비고" }),
      line("항목", { kind: "bullet", indent: 2 }),
    ]) {
      const [, attrs] = minutesSchema.nodes.line.spec.toDOM!(source) as [
        string,
        Record<string, string | number | null>,
        number,
      ]
      const data = Object.fromEntries(
        Object.entries(attrs)
          .filter(([, value]) => value !== null)
          .map(([key, value]) => [key.replace("data-", ""), String(value)])
      )
      expect(readLineAttrs(data, "paragraph")).toEqual(source.attrs)
    }
    expect(
      readLineAttrs({ kind: "x", indent: "9", note: "n" }, "paragraph")
    ).toEqual({
      kind: "paragraph",
      indent: 2,
      role: "",
      note: "",
      checked: false,
    })
  })
  it("역할·비고가 있는 제목을 다른 서식으로 바꾸려 하는 경우를 알아낸다", () => {
    const state = makeState([
      { title: "제목", note: "비고", role: "", subtopics: [] },
    ])
    expect(hasNotedHeading(state, "paragraph")).toBe(true)
    expect(hasNotedHeading(state, "heading")).toBe(false)
    expect(hasNotedHeading(makeState([]), "paragraph")).toBe(false)
  })
  it("자유 문단도 1만 자 한도를 지킨다", () => {
    const { id, status, ...rest } = minutesFixtures[0]
    expect(id && status).toBeTruthy()
    const check = (n: number) =>
      minutesFormSchema.safeParse({
        ...rest,
        topics: fromDocument(
          minutesSchema.node("doc", null, [
            line("가".repeat(n), { kind: "bullet" }),
          ])
        ),
      }).success
    expect(check(10000)).toBe(true)
    expect(check(10001)).toBe(false)
  })
})
