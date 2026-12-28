import {
  Mark,
  Schema,
  type MarkSpec,
  type Node as DocNode,
  type NodeSpec,
} from "prosemirror-model"
import type { MinutesFormValues, TextMark } from "@/lib/validations/minutes"
import { isSafeLink } from "./markdown"

type Topics = MinutesFormValues["topics"]
export type TopicRole = Topics[number]["role"]
export const topicRoles = {
  "": "역할 없음",
  background: "배경",
  evidence: "근거",
  example: "사례",
  proposal: "제안",
  concern: "우려",
  response: "대응",
  decision: "결정",
  pending: "보류",
  reference: "참고",
} satisfies Record<TopicRole, string>

export type Kind =
  | "heading"
  | "subheading"
  | "minor"
  | "paragraph"
  | "bullet"
  | "number"
  | "check"
  | "quote"
  | "code"
  | "divider"
export type LineAttrs = {
  kind: Kind
  indent: number
  role: TopicRole
  note: string
  checked: boolean
}

export const isList = (kind: Kind) =>
  kind === "bullet" || kind === "number" || kind === "check"

const tags: Record<Kind, string> = {
  heading: "h2",
  subheading: "h3",
  minor: "h4",
  paragraph: "p",
  bullet: "p",
  number: "p",
  check: "p",
  quote: "blockquote",
  code: "pre",
  divider: "hr",
}

// 복사한 HTML과 화면이 함께 쓰는 data 속성입니다.
function lineDOM({ attrs }: DocNode) {
  const { kind, indent, role, note, checked } = attrs as LineAttrs
  return {
    "data-kind": kind,
    "data-indent": indent,
    "data-role": role ? topicRoles[role] : null,
    "data-note": note || null,
    "data-checked": kind === "check" && checked ? "true" : null,
  }
}

function lineSpec(kind: Kind, spec: NodeSpec): NodeSpec {
  return {
    group: "block",
    attrs: {
      kind: { default: kind },
      indent: { default: 0 },
      role: { default: "" },
      note: { default: "" },
      checked: { default: false },
    },
    ...spec,
  }
}

const parse = (tag: string, fallback: Kind) => ({
  tag,
  getAttrs: (dom: HTMLElement) => readLineAttrs(dom.dataset, fallback),
})

// data-md는 붙여넣을 때 이 편집기에서 복사한 글인지 알아보는 표시입니다.
const textStyle = (tag: string, ...also: string[]): MarkSpec => ({
  parseDOM: [tag, ...also].map((name) => ({ tag: name })),
  toDOM: () => [tag, { "data-md": "" }, 0],
})

export const minutesSchema = new Schema({
  nodes: {
    doc: { content: "block+" },
    line: lineSpec("paragraph", {
      content: "text*",
      whitespace: "pre",
      parseDOM: [
        parse("p", "paragraph"),
        parse("h2", "heading"),
        parse("h3", "subheading"),
        parse("h4", "minor"),
        parse("blockquote", "quote"),
      ],
      toDOM: (node) => [tags[(node.attrs as LineAttrs).kind], lineDOM(node), 0],
    }),
    // 코드 블록은 글자 서식을 받지 않고, 입력 규칙과 HTML 붙여넣기도 건너뜁니다.
    codeline: lineSpec("code", {
      content: "text*",
      whitespace: "pre",
      marks: "",
      code: true,
      parseDOM: [{ ...parse("pre", "code"), preserveWhitespace: "full" }],
      toDOM: (node) => ["pre", lineDOM(node), 0],
    }),
    divider: lineSpec("divider", {
      parseDOM: [parse("hr", "divider")],
      toDOM: (node) => ["hr", lineDOM(node)],
    }),
    text: {},
  },
  marks: {
    link: {
      attrs: { href: {} },
      inclusive: false,
      parseDOM: [
        {
          tag: "a[href]",
          getAttrs: (dom) => {
            const href = dom.getAttribute("href") ?? ""
            return isSafeLink(href) ? { href } : false
          },
        },
      ],
      toDOM: (mark) => [
        "a",
        {
          href: mark.attrs.href,
          title: mark.attrs.href,
          rel: "noopener noreferrer nofollow",
          "data-md": "",
        },
        0,
      ],
    },
    bold: textStyle("strong", "b"),
    italic: textStyle("em", "i"),
    strike: textStyle("s", "del"),
    highlight: textStyle("mark"),
    code: { ...textStyle("code"), code: true },
  },
})

// 편집기에서 복사한 HTML의 data 속성(toDOM)을 줄의 서식으로 되읽습니다.
export function readLineAttrs(
  data: Partial<Record<string, string>>,
  fallback: Kind
): LineAttrs {
  const kind =
    (Object.keys(tags) as Kind[]).find((item) => item === data.kind) ?? fallback
  const role = (Object.keys(topicRoles) as TopicRole[]).find(
    (key) => topicRoles[key] === data.role
  )
  return {
    kind,
    indent: indentLevel(0, Number(data.indent) || 0),
    role: (kind === "heading" && role) || "",
    note: (kind === "heading" && data.note) || "",
    checked: kind === "check" && data.checked === "true",
  }
}

// 글과 서식 위치를 편집기의 글자 조각으로 바꿉니다.
export function inlineText(text: string, marks: TextMark[] = []) {
  if (!text) return []
  const points = [
    ...new Set([0, text.length, ...marks.flatMap((m) => [m.from, m.to])]),
  ]
    .filter((point) => point >= 0 && point <= text.length)
    .sort((a, b) => a - b)
  return points.slice(1).map((to, i) => {
    const from = points[i]
    const set = marks
      .filter((m) => m.from <= from && m.to >= to)
      .filter((m) => m.type !== "link" || (m.href && isSafeLink(m.href)))
      .reduce(
        (all, m) =>
          minutesSchema
            .mark(m.type, m.type === "link" ? { href: m.href } : null)
            .addToSet(all),
        Mark.none
      )
    return minutesSchema.text(text.slice(from, to), set)
  })
}

export function textMarks(node: DocNode): TextMark[] {
  const spans: TextMark[] = []
  let offset = 0
  node.forEach((child) => {
    const to = offset + child.nodeSize
    for (const mark of child.marks) {
      const type = mark.type.name as TextMark["type"]
      const href = mark.attrs.href as string | undefined
      const last = spans.find(
        (s) => s.type === type && s.to === offset && s.href === href
      )
      if (last) last.to = to
      else spans.push({ type, from: offset, to, ...(href ? { href } : {}) })
    }
    offset = to
  })
  return spans
}

export function line(
  text = "",
  attrs: Partial<LineAttrs> = {},
  marks: TextMark[] = []
) {
  const { nodes } = minutesSchema
  if (attrs.kind === "divider") return nodes.divider.create(attrs)
  return attrs.kind === "code"
    ? nodes.codeline.create(attrs, inlineText(text))
    : nodes.line.create(attrs, inlineText(text, marks))
}

// 제목 없이 시작한 문단과 빈 줄도 문서 순서대로 보존합니다.
export function toDocument(topics: Topics) {
  const lines: DocNode[] = []
  for (const topic of topics) {
    const { title, titleMarks, role, note } = topic
    if (title || role || note || topic.indent !== undefined)
      lines.push(
        line(
          title,
          { kind: "heading", role, note, indent: topic.indent },
          titleMarks
        )
      )
    for (const sub of topic.subtopics) {
      if (sub.title || sub.indent !== undefined)
        lines.push(
          line(
            sub.title,
            { kind: "subheading", indent: sub.indent },
            sub.titleMarks
          )
        )
      for (const item of sub.details)
        lines.push(
          typeof item === "string"
            ? line(item)
            : line(
                item.text,
                {
                  kind: item.kind,
                  indent: item.indent,
                  checked: !!item.checked,
                },
                item.marks
              )
        )
    }
  }
  return minutesSchema.node("doc", null, lines.length ? lines : [line()])
}

export function fromDocument(doc: DocNode): Topics {
  const topics: Topics = []
  const first = doc.firstChild
  if (
    doc.childCount === 1 &&
    first?.isTextblock &&
    !doc.textContent &&
    !first.attrs.note &&
    !first.attrs.role
  )
    return topics
  doc.forEach((node) => {
    const { kind, role, note, indent, checked } = node.attrs as LineAttrs
    const text = node.textContent
    const marks = textMarks(node)
    const styled = marks.length ? { titleMarks: marks } : {}
    if (kind === "heading" || !topics.length)
      topics.push({
        title: kind === "heading" ? text : "",
        ...(kind === "heading" ? styled : {}),
        ...(kind === "heading" && (indent || !text) ? { indent } : {}),
        role,
        note,
        subtopics: [],
      })
    if (kind === "heading") return
    const subs = topics[topics.length - 1].subtopics
    if (kind === "subheading" || !subs.length)
      subs.push({
        title: kind === "subheading" ? text : "",
        ...(kind === "subheading" ? styled : {}),
        details: [],
        ...(kind === "subheading" && (indent || !text) ? { indent } : {}),
      })
    if (kind === "subheading") return
    subs[subs.length - 1].details.push(
      kind === "paragraph" && !indent && !marks.length
        ? text
        : {
            text,
            kind,
            indent,
            ...(kind === "check" ? { checked } : {}),
            ...(marks.length ? { marks } : {}),
          }
    )
  })
  return topics
}

// 번호 목록의 번호(문서 위치 → 번호). 들여쓰기 단계마다 세고, 글이 있는 다른
// 줄이 같은 단계나 위에 끼면 다시 1부터입니다. 빈 줄은 번호를 끊지 않습니다.
export function numberLines(doc: DocNode) {
  const counts = [0, 0, 0]
  const numbers = new Map<number, number>()
  doc.forEach((node, pos) => {
    const { kind, indent } = node.attrs as LineAttrs
    if (kind === "number") {
      numbers.set(pos, ++counts[indent])
      counts.fill(0, indent + 1)
    } else if (kind !== "paragraph" || node.content.size)
      counts.fill(0, isList(kind) || kind === "paragraph" ? indent : 0)
  })
  return numbers
}

export function indentLevel(current: number, delta: number) {
  return Math.max(0, Math.min(2, current + delta))
}

// 제목 이동은 다음 같은 단계 제목 전까지의 본문을 포함합니다.
const rank = (node: DocNode) => {
  const level = ["heading", "subheading", "minor"].indexOf(node.attrs.kind)
  return level < 0 ? 3 : level
}

export function blockRange(doc: DocNode, index: number) {
  let end = index + 1
  while (end < doc.childCount && rank(doc.child(end)) > rank(doc.child(index)))
    end++
  return end
}

export function moveBlock(doc: DocNode, index: number, direction: -1 | 1) {
  const last = blockRange(doc, index)
  const nodes = Array.from({ length: doc.childCount }, (_, i) => doc.child(i))
  const level = rank(nodes[index])
  const section = level < 3
  let start = index
  let end = last
  if (direction < 0) {
    if (index === 0) return
    start--
    if (section) {
      // 같은 단계의 앞 제목을 찾되 더 큰 제목은 넘지 않습니다.
      while (start > 0 && rank(nodes[start]) > level) start--
      if (rank(nodes[start]) !== level) return
    }
  } else {
    if (last === nodes.length) return
    if (section && rank(nodes[last]) < level) return
    end = section ? blockRange(doc, last) : last + 1
  }
  const block = nodes.splice(index, last - index)
  const destination = direction < 0 ? start : end - block.length
  nodes.splice(destination, 0, ...block)
  return { nodes, destination }
}
