import { describe, expect, it } from "vitest"
import {
  AllSelection,
  TextSelection,
  type EditorState,
} from "prosemirror-state"
import type { Command, Transaction } from "prosemirror-state"
import { undo } from "prosemirror-history"
import {
  minutesDraftSchema,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { emptyMinutes } from "./examples"
import { isSafeLink, normalizeLink, parseMarkdown } from "./markdown"
import {
  fromDocument,
  line,
  minutesSchema,
  numberLines,
  toDocument,
} from "./outline"
import {
  activeMarks,
  applyEdit,
  currentKind,
  formatPasted,
  insertDivider,
  linkAt,
  listIndent,
  makeState,
  newLine,
  pasteTransaction,
  setLink,
  shiftLine,
  toggleCheck,
  toggleLine,
} from "./editor-commands"

function run(state: EditorState, command: Command) {
  let next = state
  command(state, (tr) => {
    next = applyEdit(state, tr)
  })
  return next
}

// 화면 없이 입력 규칙을 거쳐 한 글자씩 칩니다.
function type(start: EditorState, text: string) {
  let state = start
  const plugin = state.plugins.find((p) => p.props.handleTextInput)!
  for (const char of text) {
    const { from, to } = state.selection
    const view = {
      get state() {
        return state
      },
      composing: false,
      dispatch: (tr: Transaction) => {
        state = state.apply(tr)
      },
    }
    const insert = () => state.tr.insertText(char, from, to)
    const handled = plugin.props.handleTextInput!.call(
      plugin,
      view as never,
      from,
      to,
      char,
      insert
    )
    if (!handled) state = state.apply(insert())
  }
  return state
}

const lines = (state: EditorState) =>
  Array.from({ length: state.doc.childCount }, (_, i) => {
    const node = state.doc.child(i)
    return `${node.attrs.kind}:${node.textContent}`
  })

const styles = (state: EditorState, index = 0) => {
  const found: string[] = []
  state.doc.child(index).forEach((child) => {
    found.push(`${child.text}/${child.marks.map((m) => m.type.name).join("+")}`)
  })
  return found
}

const styled: MinutesFormValues["topics"] = [
  {
    title: "굵은 제목",
    titleMarks: [{ type: "bold", from: 0, to: 2 }],
    role: "",
    note: "",
    subtopics: [
      {
        title: "",
        details: [
          {
            text: "링크와 코드",
            kind: "paragraph",
            indent: 0,
            marks: [
              { type: "link", from: 0, to: 2, href: "https://example.com" },
              { type: "code", from: 4, to: 6 },
            ],
          },
          { text: "작은 제목", kind: "minor", indent: 0 },
          { text: "첫째", kind: "number", indent: 0 },
          { text: "할 일", kind: "check", indent: 1, checked: true },
          { text: "인용", kind: "quote", indent: 0 },
          { text: "const a = 1\nconst b = 2", kind: "code", indent: 0 },
          { text: "", kind: "divider", indent: 0 },
          "보통 글",
        ],
      },
    ],
  },
]

describe("마크다운 서식", () => {
  it("모든 줄 종류와 글자 서식을 왕복 변환하고 저장 검사를 통과한다", () => {
    expect(fromDocument(toDocument(styled))).toEqual(styled)
    const form = { ...emptyMinutes("작성자", "2026-12-27"), topics: styled }
    expect(minutesDraftSchema.safeParse(form).success).toBe(true)
  })

  it("줄 첫머리 기호로 서식을 정하고 Backspace 직후에는 기호로 되돌린다", () => {
    for (const [input, kind] of [
      ["# ", "heading"],
      ["## ", "subheading"],
      ["### ", "minor"],
      ["- ", "bullet"],
      ["+ ", "bullet"],
      ["1. ", "number"],
      ["[] ", "check"],
      ["> ", "quote"],
      ["```", "code"],
    ]) {
      const state = type(makeState([]), input)
      expect(currentKind(state), input).toBe(kind)
      expect(state.doc.textContent).toBe("")
    }
    const checked = type(makeState([]), "- [x] ")
    expect(checked.doc.firstChild?.attrs).toMatchObject({
      kind: "check",
      checked: true,
    })
    expect(lines(type(makeState([]), "---"))).toEqual([
      "divider:",
      "paragraph:",
    ])
  })

  it("날짜와 단어 속 기호, 곱셈은 그대로 둔다", () => {
    for (const text of [
      "2026. 12. 27. 마감",
      "회의록_2026_최종",
      "2*3*4",
      "3~5일",
      "a == b",
    ]) {
      const state = type(makeState([]), text)
      expect(lines(state)).toEqual([`paragraph:${text}`])
      expect(styles(state)).toEqual([`${text}/`])
    }
  })

  it("닫는 기호를 치면 글자 서식을 주고 이어 쓰는 글에는 주지 않는다", () => {
    for (const [input, mark] of [
      ["**글**", "bold"],
      ["__글__", "bold"],
      ["*글*", "italic"],
      ["_글_", "italic"],
      ["~~글~~", "strike"],
      ["==글==", "highlight"],
      ["`글`", "code"],
      ["[글](https://example.com)", "link"],
    ]) {
      const state = type(makeState([]), `앞 ${input}뒤`)
      expect(styles(state), input).toEqual(["앞 /", `글/${mark}`, "뒤/"])
    }
    const nested = type(makeState([]), "**a *b* c**")
    expect(styles(nested)).toEqual(["a /bold", "b/bold+italic", " c/bold"])
    expect(styles(type(makeState([]), "`**글**`"))).toEqual(["**글**/code"])
  })

  it("주소 속의 기호와 가린 이름, 별표 표시는 바꾸지 않는다", () => {
    for (const text of [
      "https://drive.example.com/1x-_Ab_9",
      "https://example.com/_next_/",
      "www.example.com/?q=a==&r=b==",
      "참석: 홍**, 김**, 이**",
      "김**수, 이**희",
      "(*) 표시는 필수, (*) 없으면 선택",
      "총_합계_원",
    ]) {
      expect(parseMarkdown(`- ${text}`)[0], text).toMatchObject({
        text,
        marks: [],
      })
      expect(type(makeState([]), text).doc.textContent, text).toBe(text)
    }
    const link = type(makeState([]), "[자료](https://a.example/_v2_/file)")
    expect(link.doc.textContent).toBe("자료")
    expect(linkAt(link).href).toBe("https://a.example/_v2_/file")
    expect(normalizeLink("보고서.pdf")).toBe("")
  })

  it("언어 이름 말고 글이 붙은 백틱 줄은 지우지 않는다", () => {
    const text = "```npm run dev```\n설명 줄\n```js\ncode\n```"
    expect(parseMarkdown(text).map((b) => [b.kind, b.text])).toEqual([
      ["paragraph", "```npm run dev```"],
      ["paragraph", "설명 줄"],
      ["code", "code"],
    ])
  })

  it("번호 뒤의 날짜는 번호로 보지 않는다", () => {
    expect(
      parseMarkdown("1. 안건\n12. 27.까지 완료").map((b) => [b.kind, b.text])
    ).toEqual([
      ["number", "안건"],
      ["paragraph", "12. 27.까지 완료"],
    ])
  })

  it("붙여넣은 줄의 들여쓰기를 잇고, 끝의 구분선을 덮어쓰지 않는다", () => {
    const paste = (start: EditorState, text: string) => {
      const next = applyEdit(
        start,
        pasteTransaction(
          start,
          { html: "", text },
          start.doc.slice(0, 0)
        )!.setMeta("paste", true)
      )
      return applyEdit(next, formatPasted(next, text)!)
    }
    let list = run(type(makeState([]), "- "), listIndent(1))
    list = paste(list, "가\n**나**")
    expect(list.doc.child(0).attrs).toMatchObject({
      kind: "bullet",
      indent: 1,
    })
    let divided = paste(makeState([]), "안건\n---")
    divided = divided.apply(divided.tr.insertText("x"))
    expect(lines(divided)).toEqual([
      "paragraph:안건",
      "divider:",
      "paragraph:x",
    ])
  })

  it("위험한 주소는 링크로 만들지 않고 저장에서도 막는다", () => {
    for (const href of [
      "javascript:alert(1)",
      "data:text/html,x",
      "file:///x",
    ]) {
      expect(isSafeLink(href)).toBe(false)
      expect(normalizeLink(href)).toBe("")
    }
    expect(normalizeLink("www.example.com/a")).toBe("https://www.example.com/a")
    const raw = "[글](javascript:x)"
    expect(type(makeState([]), raw).doc.textContent).toBe(raw)
    const bad = {
      ...emptyMinutes("작성자", "2026-12-27"),
      topics: [
        {
          title: "제목",
          titleMarks: [{ type: "link", from: 0, to: 1, href: "javascript:x" }],
          role: "",
          note: "",
          subtopics: [],
        },
      ],
    }
    expect(minutesDraftSchema.safeParse(bad).success).toBe(false)
  })

  it("번호는 단계마다 세고 빈 줄은 잇고 다른 글이 끼면 다시 센다", () => {
    const item = (text: string, indent = 0) =>
      line(text, { kind: "number", indent })
    const doc = minutesSchema.node("doc", null, [
      item("가"),
      item("가-1", 1),
      item("가-2", 1),
      line(),
      item("나"),
      line("설명", { indent: 1 }),
      item("다"),
      line("본문"),
      item("새 목록"),
    ])
    expect([...numberLines(doc).values()]).toEqual([1, 1, 2, 2, 3, 1])
  })

  it("목록·체크·인용·코드 블록의 Enter와 다시 고르기", () => {
    let state = type(makeState([]), "- [x] 할 일")
    state = run(state, newLine)
    expect(state.doc.child(1).attrs).toMatchObject({
      kind: "check",
      checked: false,
    })
    state = run(state, newLine)
    expect(currentKind(state)).toBe("paragraph")
    let code = type(makeState([]), "```a")
    code = run(run(code, newLine), newLine)
    expect(lines(code)).toEqual(["code:a", "paragraph:"])
    const list = run(type(makeState([]), "- 항목"), toggleLine("bullet"))
    expect(currentKind(list)).toBe("paragraph")
  })

  it("목록에서만 Tab을 쓰고 더 옮길 수 없으면 넘긴다", () => {
    const plain = makeState([])
    expect(listIndent(1)(plain)).toBe(false)
    let list = type(plain, "- ")
    expect(listIndent(-1)(list)).toBe(false)
    list = run(run(list, listIndent(1)), listIndent(1))
    expect(list.doc.firstChild?.attrs.indent).toBe(2)
    expect(listIndent(1)(list)).toBe(false)
  })

  it("체크 전환, 구분선 넣기, 작은 제목 묶음 이동", () => {
    let state = type(makeState([]), "[] 확인")
    state = run(state, toggleCheck)
    expect(state.doc.firstChild?.attrs.checked).toBe(true)
    state = run(state, insertDivider)
    expect(lines(state)).toEqual(["check:확인", "divider:", "paragraph:"])
    const doc = minutesSchema.node("doc", null, [
      line("첫째", { kind: "minor" }),
      line("가"),
      line("둘째", { kind: "minor" }),
      line("나"),
    ])
    let moved = makeState([])
    moved = moved.apply(
      moved.tr.replaceWith(0, moved.doc.content.size, doc.content)
    )
    moved = moved.apply(
      moved.tr.setSelection(TextSelection.create(moved.doc, 1))
    )
    expect(lines(run(moved, shiftLine(1)))).toEqual([
      "minor:둘째",
      "paragraph:나",
      "minor:첫째",
      "paragraph:가",
    ])
  })

  it("링크를 넣고 커서 위치에서 고치거나 없앤다", () => {
    let state = run(makeState([]), setLink("https://a.example"))
    expect(state.doc.textContent).toBe("https://a.example")
    state = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, 3))
    )
    expect(linkAt(state).href).toBe("https://a.example")
    expect(activeMarks(state)).toEqual(["link"])
    state = run(state, setLink("https://b.example"))
    expect(linkAt(state).href).toBe("https://b.example")
    expect(styles(run(state, setLink("")))).toEqual(["https://a.example/"])
  })

  it("여러 줄 마크다운을 줄과 서식으로 읽는다", () => {
    const blocks = parseMarkdown(
      "## 안건\n- 하나\n    - 둘\n1. 첫째\n\n2. 둘째\n- [ ] 확인\n> 인용\n```\n**x**\n```\n2026. 12. 27. **마감**"
    )
    expect(blocks.map((b) => [b.kind, b.indent, b.text])).toEqual([
      ["subheading", 0, "안건"],
      ["bullet", 0, "하나"],
      ["bullet", 1, "둘"],
      ["number", 0, "첫째"],
      ["paragraph", 0, ""],
      ["number", 0, "둘째"],
      ["check", 0, "확인"],
      ["quote", 0, "인용"],
      ["code", 0, "**x**"],
      ["paragraph", 0, "2026. 12. 27. 마감"],
    ])
    expect(blocks.at(-1)?.marks).toEqual([{ type: "bold", from: 14, to: 16 }])
  })

  it("붙여넣은 마크다운은 서식이 되고 한 번 되돌리면 원문이다", () => {
    const text = "## 안건\n- **하나**"
    const paste = (state: EditorState) => {
      const tr = pasteTransaction(
        state,
        { html: "", text },
        state.doc.slice(0, 0)
      )!
      return applyEdit(state, tr.setMeta("paste", true))
    }
    let state = paste(makeState([]))
    state = applyEdit(state, formatPasted(state, text)!)
    expect(lines(state)).toEqual(["subheading:안건", "bullet:하나"])
    expect(styles(state, 1)).toEqual(["하나/bold"])
    expect(lines(run(state, undo))).toEqual([
      "paragraph:## 안건",
      "paragraph:- **하나**",
    ])
    // 전체를 선택하고 붙여넣어도 같습니다.
    const all = state.apply(state.tr.setSelection(new AllSelection(state.doc)))
    const replaced = paste(all)
    expect(lines(applyEdit(replaced, formatPasted(replaced, text)!))).toEqual([
      "subheading:안건",
      "bullet:하나",
    ])
  })

  it("글 중간에 붙여넣은 한 줄은 글자 서식만 적용한다", () => {
    let state = type(makeState([]), "앞뒤")
    state = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, 2))
    )
    const text = "**굵게**"
    state = applyEdit(
      state,
      pasteTransaction(state, { html: "", text }, state.doc.slice(0, 0))!
    )
    state = applyEdit(state, formatPasted(state, text)!)
    expect(styles(state)).toEqual(["앞/", "굵게/bold", "뒤/"])
  })
})
