// 직접 입력 규칙과 붙여넣기가 함께 쓰는 마크다운 규칙입니다.
import type { TextMark } from "@/lib/validations/minutes"
import type { Kind } from "./outline"

export function isSafeLink(href: string) {
  return /^(?:https?:\/\/|mailto:)\S+$/i.test(href)
}

// 주소창처럼 "www.example.com"만 적어도 받고, 다른 방식의 주소와 파일 이름은
// 버립니다.
export function normalizeLink(input: string) {
  const value = input.trim()
  if (value.length > 2000) return ""
  if (isSafeLink(value)) return value
  if (
    /\.(?:pdf|docx?|xlsx?|pptx?|hwpx?|txt|csv|png|jpe?g|zip|mp4)$/i.test(value)
  )
    return ""
  return /^[^\s/:@]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(value)
    ? `https://${value}`
    : ""
}

// 주소 속의 _ ~ = 는 서식 기호가 아닙니다.
const urlPattern = /(?:https?:\/\/|www\.)[^\s()[\]<>]+/i

// 기호 바로 안쪽이 공백이면 서식이 아닙니다.
const inner = (mark: string) => `([^${mark}\\s](?:[^${mark}]*[^${mark}\\s])?)`
// 여는 기호 앞이 글자·숫자면 글로 둡니다(가린 이름 홍**, 회의록_2026_, 2*3*4).
// 바로 뒤가 닫는 괄호인 기호도 그대로 둡니다("(*) 표시").
const pair = (mark: string, delimiter: string) =>
  `(?<![\\p{L}\\p{N}${mark}])${delimiter}(?![)\\]}])${inner(mark)}${delimiter}`
// 밑줄은 닫는 기호 뒤가 글자여도 글로 둡니다.
const wordEnd = "(?![\\p{L}\\p{N}_])"
export const inlineRules: { type: TextMark["type"]; source: string }[] = [
  { type: "code", source: "(?<!`)`([^`]+)`(?!`)" },
  { type: "link", source: "\\[([^\\[\\]]+)\\]\\(([^\\s()]+)\\)" },
  { type: "bold", source: pair("*", "\\*\\*") },
  { type: "bold", source: pair("_", "__") + wordEnd },
  { type: "strike", source: pair("~", "~~") },
  { type: "highlight", source: pair("=", "==") },
  { type: "italic", source: pair("*", "\\*") },
  { type: "italic", source: pair("_", "_") + wordEnd },
]

// 줄 첫머리의 기호. 번호 목록은 "1."로 시작해야 합니다("2026. 12. 27."은 글).
export const blockRules: { kind: Kind; source: string }[] = [
  { kind: "minor", source: "###\\s" },
  { kind: "subheading", source: "##\\s" },
  { kind: "heading", source: "#\\s" },
  { kind: "check", source: "\\[([ xX]?)\\]\\s" },
  { kind: "bullet", source: "[-*+]\\s" },
  { kind: "number", source: "1\\.\\s" },
  { kind: "quote", source: ">\\s" },
]

const shift = (marks: TextMark[], by: number) =>
  marks.map((mark) => ({ ...mark, from: mark.from + by, to: mark.to + by }))

export function parseInline(source: string): {
  text: string
  marks: TextMark[]
} {
  let found: { match: RegExpExecArray; type: TextMark["type"] } | undefined
  for (const { type, source: pattern } of inlineRules) {
    const match = new RegExp(pattern, "u").exec(source)
    if (match && (!found || match.index < found.match.index))
      found = { match, type }
  }
  const address = urlPattern.exec(source)
  if (address && (!found || address.index < found.match.index)) {
    const end = address.index + address[0].length
    const rest = parseInline(source.slice(end))
    return {
      text: source.slice(0, end) + rest.text,
      marks: shift(rest.marks, end),
    }
  }
  if (!found) return { text: source, marks: [] }
  const { match, type } = found
  const [whole, content, url] = match
  const href = type === "link" ? normalizeLink(url) : ""
  const literal = type === "link" && !href
  const body = literal
    ? { text: whole, marks: [] }
    : type === "code"
      ? { text: content, marks: [] }
      : parseInline(content)
  const rest = parseInline(source.slice(match.index + whole.length))
  const start = match.index
  const end = start + body.text.length
  return {
    text: source.slice(0, start) + body.text + rest.text,
    marks: [
      ...(literal
        ? []
        : [{ type, from: start, to: end, ...(href ? { href } : {}) }]),
      ...shift(body.marks, start),
      ...shift(rest.marks, end),
    ],
  }
}

export type Block = {
  kind: Kind
  indent: number
  checked: boolean
  text: string
  marks: TextMark[]
}

const isList = (kind: Kind) => ["bullet", "number", "check"].includes(kind)

// 여러 줄의 마크다운을 줄 단위로 읽습니다.
export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n")
  const blocks: Block[] = []
  const add = (kind: Kind, text = "", rest: Partial<Block> = {}) =>
    blocks.push({ kind, indent: 0, checked: false, text, marks: [], ...rest })
  // 목록의 들여쓰기 폭. 2칸·4칸·탭 어느 것을 써도 단계로 바꿉니다.
  let widths: number[] = []
  // 단계별로 마지막에 쓴 번호
  const orders = [0, 0, 0]
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]
    // 언어 이름 말고 다른 글이 붙은 줄은 코드 블록의 시작이 아닙니다.
    if (/^```[\w+#.-]*\s*$/.test(raw)) {
      const end = lines.findIndex((l, j) => j > i && /^```\s*$/.test(l))
      if (end > i) {
        add("code", lines.slice(i + 1, end).join("\n"))
        i = end
        widths = []
        orders.fill(0)
        continue
      }
    }
    if (/^(?:---|\*\*\*)\s*$/.test(raw)) {
      add("divider")
      widths = []
      orders.fill(0)
      continue
    }
    const space = raw.match(/^[ \t]*/)![0]
    const body = raw.slice(space.length)
    const check = body.match(/^(?:[-*+]\s)?\[([ xX]?)\]\s/)
    const numbered = body.match(/^(\d{1,3})\.\s/)
    const rule = blockRules.find(({ source: s }) =>
      new RegExp(`^${s}`).test(body)
    )
    const kind = check ? "check" : numbered ? "number" : rule?.kind
    let indent = 0
    if (kind && isList(kind)) {
      const width = space.replace(/\t/g, "    ").length
      while (widths.length && width < widths[widths.length - 1]) widths.pop()
      if (!widths.length || width > widths[widths.length - 1])
        widths.push(width)
      indent = Math.min(2, widths.length - 1)
    }
    // "1."이 아닌 번호는 바로 다음 번호일 때만 이어 붙입니다("12. 27."은 글).
    const order = Number(numbered?.[1])
    const continued =
      order === 1 || (orders[indent] > 0 && order === orders[indent] + 1)
    if (!kind || (kind === "number" && !continued)) {
      if (raw) {
        widths = []
        orders.fill(0)
      }
      add("paragraph", "", parseInline(raw))
      continue
    }
    if (kind === "number") {
      orders[indent] = order
      orders.fill(0, indent + 1)
    } else orders.fill(0, isList(kind) ? indent : 0)
    if (!isList(kind)) widths = []
    const prefix =
      check?.[0] ??
      (kind === "number" ? numbered![0] : body.match(`^${rule!.source}`)![0])
    add(kind, "", {
      ...parseInline(body.slice(prefix.length)),
      indent,
      checked: check?.[1].toLowerCase() === "x",
    })
  }
  return blocks
}
