import {
  baseKeymap,
  chainCommands,
  exitCode,
  splitBlockAs,
  toggleMark,
} from "prosemirror-commands"
import { closeHistory, history, undo, redo } from "prosemirror-history"
import { inputRules, InputRule, undoInputRule } from "prosemirror-inputrules"
import { keymap } from "prosemirror-keymap"
import { Fragment, Slice } from "prosemirror-model"
import {
  EditorState,
  NodeSelection,
  type Selection,
  TextSelection,
  type Command,
  type Transaction,
} from "prosemirror-state"
import type { MinutesFormValues, TextMark } from "@/lib/validations/minutes"
import { lineMarkers } from "./decorations"
import {
  blockRules,
  inlineRules,
  normalizeLink,
  parseInline,
  parseMarkdown,
} from "./markdown"
import {
  minutesSchema,
  toDocument,
  line,
  inlineText,
  textMarks,
  indentLevel,
  moveBlock,
  isList,
  type Kind,
  type LineAttrs,
} from "./outline"

const { nodes, marks } = minutesSchema
export type MarkName = TextMark["type"]

// 전체 선택(Ctrl+A)은 커서의 부모가 문단이 아닌 문서입니다.
export function currentKind(state: EditorState): Kind {
  const { selection } = state
  const { parent } = selection.$from
  const node =
    selection instanceof NodeSelection
      ? selection.node
      : parent.isTextblock
        ? parent
        : state.doc.firstChild
  return node?.attrs.kind ?? "paragraph"
}

export function activeMarks({
  selection,
  storedMarks,
  doc,
}: EditorState): MarkName[] {
  const { from, to, empty, $from } = selection
  return Object.values(marks)
    .filter((type) =>
      empty
        ? !!type.isInSet(storedMarks ?? $from.marks())
        : doc.rangeHasMark(from, to, type)
    )
    .map((type) => type.name as MarkName)
}

// 빠르게 작성한 직후에도 선택 영역 삭제와 붙여넣기를 따로 되돌립니다.
export function applyEdit(state: EditorState, tr: Transaction) {
  if (tr.docChanged && (!state.selection.empty || tr.getMeta("paste")))
    closeHistory(tr)
  return state.apply(tr)
}

// 복사한 글은 줄마다 줄바꿈 하나만 넣습니다(기본값은 사이에 빈 줄이 낍니다).
export const copyText = (slice: Slice) =>
  slice.content.textBetween(0, slice.content.size, "\n")

// 줄의 일부만 복사하면 서식을 옮기지 않습니다. 한 줄 안이면 글자만,
// 여러 줄이면 잘린 첫 줄과 끝 줄의 역할·비고를 뺍니다.
export function copiedSlice(slice: Slice, { $from, $to }: Selection) {
  const cutStart = $from.parent.isTextblock && $from.parentOffset > 0
  const cutEnd =
    $to.parent.isTextblock && $to.parentOffset < $to.parent.content.size
  let { content } = slice
  if (!content.childCount || !(cutStart || cutEnd)) return slice
  if ($from.sameParent($to)) return new Slice(content.child(0).content, 0, 0)
  const strip = (index: number) => {
    const node = content.child(index)
    content = content.replaceChild(
      index,
      node.type.create({ ...node.attrs, role: "", note: "" }, node.content)
    )
  }
  if (cutStart) strip(0)
  if (cutEnd) strip(content.childCount - 1)
  return new Slice(content, slice.openStart, slice.openEnd)
}

// 이 편집기에서 복사한 서식 있는 HTML인지 알아봅니다.
const isOwnCopy = (html: string) =>
  html.includes("data-pm-slice") &&
  (html.includes("data-kind=") || html.includes("data-md="))

// 줄을 갈아 끼우고 커서를 끝에 둡니다. 구분선으로 끝나면 이어 친 글자가
// 구분선을 지우지 않도록 다음 줄에 둡니다.
function replaceLines(
  state: EditorState,
  from: number,
  to: number,
  content: Fragment
) {
  const tr = state.tr.replaceWith(from, to, content)
  const end = from + content.size
  if (content.lastChild?.isTextblock)
    return tr.setSelection(TextSelection.create(tr.doc, end - 1))
  if (!tr.doc.nodeAt(end)?.isTextblock) tr.insert(end, line())
  return tr.setSelection(TextSelection.create(tr.doc, end + 1))
}

// 붙여넣기 트랜잭션을 만듭니다. null이면 ProseMirror 기본 처리에 맡깁니다.
export function pasteTransaction(
  state: EditorState,
  { html, text }: { html: string; text: string },
  slice: Slice
) {
  const { empty, $from } = state.selection
  const { parent } = $from
  // 코드 블록에는 기본 처리가 글자 그대로 넣습니다.
  if (parent.type.spec.code) return null
  // 이 편집기에서 복사한 내용은 줄의 서식까지 유지합니다.
  if (isOwnCopy(html)) {
    if (
      !slice.content.firstChild?.isBlock ||
      !empty ||
      !parent.isTextblock ||
      parent.content.size ||
      parent.attrs.role ||
      parent.attrs.note
    )
      return null
    // 빈 줄에는 줄째로 넣어야 첫 줄의 서식이 빈 줄의 서식에 묻히지 않습니다.
    return replaceLines(state, $from.before(), $from.after(), slice.content)
  }
  // 바깥에서 복사한 HTML과 스타일은 버리고 문단과 빈 줄을 유지합니다.
  if (!text) return state.tr
  const lines = text.replace(/\r\n?/g, "\n").split("\n")
  return state.tr.replaceSelection(
    new Slice(Fragment.from(lines.map((value) => line(value))), 1, 1)
  )
}

// 방금 붙여넣은 원문을 마크다운 서식으로 바꿉니다. 원문 붙여넣기와 따로
// 되돌릴 수 있게 두 번째 트랜잭션으로 만듭니다.
export function formatPasted(state: EditorState, text: string) {
  const { $from, empty } = state.selection
  const { parent } = $from
  if (!empty || !parent.isTextblock || parent.type.spec.code) return null
  const blocks = parseMarkdown(text)
  if (!blocks.some((b) => b.kind !== "paragraph" || b.marks.length)) return null
  const lines = text.replace(/\r\n?/g, "\n").split("\n")
  const first = $from.index(0) - lines.length + 1
  const wholeLines =
    first >= 0 &&
    $from.parentOffset === parent.content.size &&
    lines.every((value, i) => {
      const node = state.doc.child(first + i)
      return node.textContent === value && !node.attrs.role && !node.attrs.note
    })
  // 글 중간이나 제목·목록에 넣은 한 줄은 글자 서식만 적용합니다.
  if (
    lines.length === 1 &&
    (!wholeLines || parent.attrs.kind !== "paragraph")
  ) {
    const from = $from.pos - lines[0].length
    const inline = parseInline(lines[0])
    if (
      !inline.marks.length ||
      from < $from.start() ||
      state.doc.textBetween(from, $from.pos) !== lines[0]
    )
      return null
    return state.tr
      .replaceWith(from, $from.pos, inlineText(inline.text, inline.marks))
      .setMeta("paste", true)
  }
  if (!wholeLines) return null
  let start = 0
  for (let i = 0; i < first; i++) start += state.doc.child(i).nodeSize
  const target = state.doc.child(first).attrs as LineAttrs
  const content = Fragment.from(
    blocks.map(({ text, kind, indent, checked, marks }, i) =>
      // 기호 없는 첫 줄은 붙여넣은 줄의 서식과 들여쓰기를 이어받습니다.
      line(
        text,
        !i && kind === "paragraph"
          ? {
              kind: target.kind,
              indent: target.indent,
              checked: target.checked,
            }
          : { kind, indent, checked },
        marks
      )
    )
  )
  return replaceLines(state, start, $from.after(), content).setMeta(
    "paste",
    true
  )
}

// 역할·비고가 있는 제목은 다른 서식으로 바꾸지 않습니다.
const keepsHeading = ({ role, note }: LineAttrs, kind?: Kind) =>
  !!kind && kind !== "heading" && !!(role || note)

export function hasNotedHeading(state: EditorState, kind: Kind) {
  const { from, to } = state.selection
  let found = false
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isTextblock && keepsHeading(node.attrs as LineAttrs, kind))
      found = true
  })
  return found
}

// 코드 블록은 노드 종류가 다르고 글자 서식을 받지 않습니다.
function setLine(tr: Transaction, pos: number, attrs: LineAttrs) {
  const code = attrs.kind === "code"
  if (code) tr.removeMark(pos + 1, pos + tr.doc.nodeAt(pos)!.nodeSize - 1)
  return tr.setNodeMarkup(pos, code ? nodes.codeline : nodes.line, attrs)
}

function editLines(update: (attrs: LineAttrs) => Partial<LineAttrs>): Command {
  return (state, dispatch) => {
    const { from, to } = state.selection
    const tr = state.tr
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (!node.isTextblock) return
      const attrs = node.attrs as LineAttrs
      const changes = update(attrs)
      if (keepsHeading(attrs, changes.kind)) return false
      setLine(tr, pos, { ...attrs, ...changes })
      return false
    })
    if (!tr.docChanged || tr.doc.eq(state.doc)) return false
    dispatch?.(tr.scrollIntoView())
    return true
  }
}
// 이미 그 서식인 줄은 들여쓰기를 그대로 둡니다. 목록끼리도 유지합니다.
export const formatLine = (kind: Kind) =>
  editLines((attrs) =>
    attrs.kind === kind
      ? {}
      : {
          kind,
          indent: isList(kind) && isList(attrs.kind) ? attrs.indent : 0,
          checked: false,
        }
  )
// 목록·인용·코드 블록은 다시 고르면 본문으로 돌아갑니다.
export const toggleLine =
  (kind: Kind): Command =>
  (state, dispatch, view) => {
    const { from, to } = state.selection
    let all = true
    state.doc.nodesBetween(from, to, (node) => {
      if (node.isTextblock && node.attrs.kind !== kind) all = false
    })
    return formatLine(all ? "paragraph" : kind)(state, dispatch, view)
  }
export const indent = (delta: number) =>
  editLines(({ indent }) => ({ indent: indentLevel(indent, delta) }))
// 더 옮길 수 없으면 Tab을 넘겨 키보드로 편집기를 빠져나갈 수 있게 합니다.
export const listIndent =
  (delta: number): Command =>
  (state, dispatch) =>
    isList(currentKind(state)) && indent(delta)(state, dispatch)

export const toggleCheck: Command = (state, dispatch) => {
  const { from, to } = state.selection
  const found: { pos: number; attrs: LineAttrs }[] = []
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.attrs.kind === "check")
      found.push({ pos, attrs: node.attrs as LineAttrs })
  })
  if (!found.length) return false
  const checked = found.some(({ attrs }) => !attrs.checked)
  const tr = state.tr
  for (const { pos, attrs } of found)
    tr.setNodeMarkup(pos, undefined, { ...attrs, checked })
  dispatch?.(tr)
  return true
}

export const insertDivider: Command = (state, dispatch) => {
  const { $from } = state.selection
  if (!$from.parent.isTextblock) return false
  const { kind, role, note } = $from.parent.attrs
  const blank =
    !$from.parent.content.size && kind !== "heading" && !role && !note
  const from = blank ? $from.before() : $from.after()
  const next = state.doc.nodeAt($from.after())
  const content = [line("", { kind: "divider" })]
  if (blank || !next?.isTextblock) content.push(line())
  const tr = state.tr.replaceWith(from, $from.after(), content)
  dispatch?.(
    tr.setSelection(TextSelection.create(tr.doc, from + 2)).scrollIntoView()
  )
  return true
}

// 커서나 선택 범위의 링크. 커서가 링크 안이면 링크 전체를 가리킵니다.
export function linkAt(state: EditorState) {
  const { from, to, empty, $from } = state.selection
  let href = ""
  if (!empty) {
    state.doc.nodesBetween(from, to, (node) => {
      href ||= marks.link.isInSet(node.marks)?.attrs.href ?? ""
    })
    return { from, to, href }
  }
  const offset = $from.parentOffset
  const found = textMarks($from.parent).find(
    (m) => m.type === "link" && m.from <= offset && offset <= m.to
  )
  return found
    ? {
        from: $from.start() + found.from,
        to: $from.start() + found.to,
        href: found.href ?? "",
      }
    : { from, to, href }
}

// 빈 주소는 링크를 없앱니다. 선택한 글이 없으면 주소를 글로 넣습니다.
export const setLink =
  (href: string): Command =>
  (state, dispatch) => {
    if (state.selection.$from.parent.type.spec.code) return false
    const { from, to } = linkAt(state)
    const tr = state.tr.removeMark(from, to, marks.link)
    if (href) {
      if (from === to) tr.insertText(href, from)
      tr.addMark(
        from,
        from === to ? from + href.length : to,
        marks.link.create({ href })
      )
    }
    if (!tr.docChanged) return false
    dispatch?.(tr.scrollIntoView())
    return true
  }

export function shiftLine(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const { $from } = state.selection
    if (!$from.parent.isTextblock) return false
    const moved = moveBlock(state.doc, $from.index(0), direction)
    if (!moved) return false
    const tr = state.tr.replaceWith(0, state.doc.content.size, moved.nodes)
    const pos =
      moved.nodes
        .slice(0, moved.destination)
        .reduce((n, node) => n + node.nodeSize, 1) + $from.parentOffset
    dispatch?.(
      tr.setSelection(TextSelection.create(tr.doc, pos)).scrollIntoView()
    )
    return true
  }
}

const continues = (kind: Kind) => isList(kind) || kind === "quote"

// 코드 블록의 Enter는 줄바꿈이고, 마지막 빈 줄에서 다시 누르면 빠져나옵니다.
const codeNewLine: Command = (state, dispatch) => {
  const { $from, $to, empty } = state.selection
  const { parent } = $from
  if (!parent.type.spec.code || !$from.sameParent($to)) return false
  if (
    empty &&
    $from.parentOffset === parent.content.size &&
    parent.textContent.endsWith("\n")
  ) {
    const tr = state.tr.delete($from.pos - 1, $from.pos)
    const after = tr.mapping.map($from.after())
    tr.insert(after, line())
    dispatch?.(
      tr.setSelection(TextSelection.create(tr.doc, after + 1)).scrollIntoView()
    )
    return true
  }
  dispatch?.(state.tr.insertText("\n").scrollIntoView())
  return true
}

export const newLine: Command = chainCommands(
  codeNewLine,
  // 빈 목록·인용 줄에서는 본문으로 빠져나옵니다.
  (state, dispatch) => {
    const { parent } = state.selection.$from
    return (
      continues(parent.attrs.kind) &&
      !parent.content.size &&
      formatLine("paragraph")(state, dispatch)
    )
  },
  splitBlockAs((node, atEnd) => ({
    type: nodes.line,
    attrs: {
      kind: continues(node.attrs.kind) ? node.attrs.kind : "paragraph",
      indent: node.attrs.indent,
      checked: !atEnd && node.attrs.checked,
    },
  }))
)
const resetLine: Command = (state, dispatch) => {
  const { $from, empty } = state.selection
  if (!empty || $from.parentOffset) return false
  const { kind, indent: level } = $from.parent.attrs
  if (level) return indent(-1)(state, dispatch)
  const plain = continues(kind) || (kind === "code" && !$from.parent.childCount)
  return plain && formatLine("paragraph")(state, dispatch)
}

// 더 옮길 곳이 없어도 키를 삼킵니다. 넘기면 Mac의 Cmd+[가 뒤로 가기가 됩니다.
const claim =
  (command: Command): Command =>
  (state, dispatch, view) => {
    command(state, dispatch, view)
    return true
  }

// 방금 친 기호로 줄의 서식을 정합니다.
function blockRule(source: string, kind: Kind) {
  return new InputRule(
    new RegExp(`^${source}$`),
    (state, match, start, end) => {
      const $start = state.doc.resolve(start)
      const attrs = $start.parent.attrs as LineAttrs
      if (attrs.role || attrs.note || attrs.kind === kind) return null
      return setLine(state.tr.delete(start, end), $start.before(), {
        ...attrs,
        kind,
        checked: match[1]?.toLowerCase() === "x",
      })
    }
  )
}

const dividerRule = new InputRule(
  /^(?:---|\*\*\*)$/,
  (state, _match, start, end) => {
    const $start = state.doc.resolve(start)
    const { kind, role, note } = $start.parent.attrs
    if (kind === "heading" || role || note) return null
    const tr = state.tr.delete(start, end)
    const from = $start.before()
    const node = tr.doc.nodeAt(from)!
    const divider = line("", { kind: "divider" })
    if (node.content.size) tr.insert(from, divider)
    else tr.replaceWith(from, from + node.nodeSize, [divider, line()])
    return tr.setSelection(TextSelection.create(tr.doc, from + 2))
  }
)

// 닫는 기호를 치면 양쪽 기호를 지우고 안쪽 글에 서식을 줍니다.
function inlineRule(type: MarkName, source: string) {
  return new InputRule(
    new RegExp(`${source}$`, "u"),
    (state, [whole, content, url], start, end) => {
      const href = type === "link" ? normalizeLink(url) : ""
      if (type === "link" && !href) return null
      // 아직 닫지 않은 백틱 안의 기호는 코드로 쓸 글입니다.
      const $start = state.doc.resolve(start)
      const before = state.doc.textBetween($start.start(), start)
      if (type !== "code" && before.split("`").length % 2 === 0) return null
      // 주소 속의 기호는 그대로 둡니다.
      if (type !== "link" && /(?:https?:\/\/|www\.)\S*$/i.test(before))
        return null
      const textStart = start + whole.indexOf(content)
      const mark = marks[type].create(href ? { href } : null)
      return state.tr
        .delete(textStart + content.length, end)
        .delete(start, textStart)
        .addMark(start, start + content.length, mark)
        .removeStoredMark(marks[type])
    },
    { inCodeMark: false }
  )
}

export function makeState(topics: MinutesFormValues["topics"]) {
  return EditorState.create({
    doc: toDocument(topics),
    plugins: [
      history(),
      inputRules({
        rules: [
          ...blockRules.map(({ kind, source }) => blockRule(source, kind)),
          blockRule("```", "code"),
          dividerRule,
          ...inlineRules.map(({ type, source }) => inlineRule(type, source)),
        ],
      }),
      keymap({
        "Mod-z": undo,
        "Mod-y": redo,
        "Shift-Mod-z": redo,
        "Mod-b": claim(toggleMark(marks.bold)),
        "Mod-i": claim(toggleMark(marks.italic)),
        "Mod-Shift-x": claim(toggleMark(marks.strike)),
        "Mod-Shift-h": claim(toggleMark(marks.highlight)),
        "Mod-e": claim(toggleMark(marks.code)),
        "Mod-Alt-1": formatLine("heading"),
        "Mod-Alt-2": formatLine("subheading"),
        "Mod-Alt-3": formatLine("minor"),
        "Mod-Alt-0": formatLine("paragraph"),
        "Mod-Shift-7": toggleLine("number"),
        "Mod-Shift-8": toggleLine("bullet"),
        "Mod-Shift-9": toggleLine("check"),
        "Mod-Enter": chainCommands(toggleCheck, exitCode),
        "Alt-ArrowUp": shiftLine(-1),
        "Alt-ArrowDown": shiftLine(1),
        "Mod-[": claim(indent(-1)),
        "Mod-]": claim(indent(1)),
        Tab: listIndent(1),
        "Shift-Tab": listIndent(-1),
        Enter: newLine,
        "Shift-Enter": (state, dispatch) => {
          dispatch?.(state.tr.insertText("\n").scrollIntoView())
          return true
        },
        Backspace: chainCommands(undoInputRule, resetLine),
      }),
      keymap(baseKeymap),
      lineMarkers(),
    ],
  })
}
