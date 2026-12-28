import "server-only"

import { family, hanja, loadFace } from "@/lib/quote-pdf/fonts"
import { printableText } from "@/lib/quote-pdf/printable"
import type {
  ExportCell,
  ExportLine,
  ExportRun,
  ExportTable,
} from "@/lib/minutes/export"

export const mm = (width: number) => (width * 72) / 25.4
export const usableHeight = Math.floor(mm(297 - 15 - 20))
export const padding = 3
export const leading = 15
const tableGap = 9

type Piece = ExportRun & { width: number; han: boolean; checkbox?: boolean }
type PrintLine = Pick<ExportLine, "kind"> & {
  left: number
  size: number
  pieces: Piece[]
}
type PrintCell = Pick<ExportCell, "style"> & {
  width: number
  lines: PrintLine[]
}
export type PrintRow = {
  cells: PrintCell[]
  height: number
  gap: number
  start: boolean
  end: boolean
  divider: boolean
}

type Face = Awaited<ReturnType<typeof loadFace>>

function emphasized(style: ExportCell["style"], kind: ExportLine["kind"]) {
  return (
    style === "side" ||
    style === "header" ||
    style === "label" ||
    kind === "heading" ||
    kind === "subheading" ||
    kind === "minor"
  )
}

// 체크박스는 글자가 아니라 도형으로 그리므로 글꼴에 없어도 남긴다.
const isBox = (char: string) => char === "☐" || char === "☑"

// Pretendard에 없는 글자가 있는 굵기만 Noto Sans KR을 연다.
async function typefaces(tables: ExportTable[]) {
  const [regular, bold] = await Promise.all([
    loadFace(family, 400),
    loadFace(family, 700),
  ])
  const weights = new Set<number>()
  for (const { rows } of tables) {
    for (const cell of rows.flat()) {
      for (const line of cell.lines) {
        const strong = emphasized(cell.style, line.kind)
        for (const run of line.runs) {
          const missing = Array.from(run.text.normalize("NFC")).some(
            (char) =>
              !/\s/.test(char) &&
              !isBox(char) &&
              !regular.hasGlyphForCodePoint(char.codePointAt(0)!)
          )
          if (missing) weights.add(run.bold || strong ? 700 : 400)
        }
      }
    }
  }
  const [han, hanBold] = await Promise.all([
    weights.has(400) ? loadFace(hanja, 400) : null,
    weights.has(700) ? loadFace(hanja, 700) : null,
  ])
  return { regular, bold, han, hanBold }
}
type Faces = Awaited<ReturnType<typeof typefaces>>

function advance(font: Face, char: string, size: number) {
  const point = char.codePointAt(0)!
  return (size * font.glyphForCodePoint(point).advanceWidth) / font.unitsPerEm
}

function wrap(line: ExportLine, cell: ExportCell, width: number, fonts: Faces) {
  const { kind } = line
  const title = cell.style === "title"
  const strong = emphasized(cell.style, kind)
  const size =
    cell.style === "center"
      ? 8.5
      : title
        ? 20
        : kind === "heading"
          ? 12
          : kind === "subheading"
            ? 11
            : 10
  const left =
    mm(5) * line.indent + (kind === "quote" ? 8 : kind === "code" ? 4 : 0)
  const available = width - padding * 2 - left - 2
  const result: PrintLine[] = []
  let pieces: Piece[] = []
  let used = 0
  function finish() {
    result.push({ kind, left, size, pieces })
    pieces = []
    used = 0
  }
  for (const run of line.runs) {
    const bold = strong || run.bold
    let current: Piece | undefined
    const base = bold ? fonts.bold : fonts.regular
    const extra = bold ? fonts.hanBold : fonts.han
    // 어느 글꼴에도 없는 글자는 견적 PDF와 같은 규칙으로 바꾼다.
    const text = printableText(
      run.text.replace(/\t/g, "    "),
      (point) =>
        isBox(String.fromCodePoint(point)) ||
        base.hasGlyphForCodePoint(point) ||
        !!extra?.hasGlyphForCodePoint(point)
    )
    // 비고 열은 한 줄에 한글 서너 자만 들어간다. 짧은 단어가 중간에서 갈라지지 않게 한다.
    const note = cell.style === "text" && width < mm(20)
    let index = 0
    for (const char of text) {
      if (note && used > 0 && text[index - 1] === " " && char !== " ") {
        const word = text.slice(index).split(" ", 1)[0]
        let length = 0
        for (const c of word) {
          const face = base.hasGlyphForCodePoint(c.codePointAt(0)!)
            ? base
            : extra
          length += isBox(c) || !face ? size : advance(face, c, size)
        }
        if (length <= available && used + length > available) {
          finish()
          current = undefined
        }
      }
      index += char.length
      if (char === "\n") {
        finish()
        current = undefined
        continue
      }
      const box = isBox(char)
      // han은 Noto Sans KR로 그려야 하는 조각을 뜻한다.
      const han = !box && !base.hasGlyphForCodePoint(char.codePointAt(0)!)
      const space = box ? size : advance(han ? extra! : base, char, size)
      if (used + space > available && used > 0) {
        finish()
        current = undefined
      }
      if (
        !current ||
        current.han !== han ||
        box ||
        current.checkbox !== undefined
      ) {
        current = {
          ...run,
          bold,
          han,
          text: "",
          width: 0,
          checkbox: box ? char === "☑" : undefined,
        }
        pieces.push(current)
      }
      current.text += char
      current.width += space
      used += space
    }
  }
  finish()
  return result
}

function rowCells(
  row: ExportCell[],
  widths: number[],
  fonts: Faces
): PrintCell[] {
  let index = 0
  return row.map((cell) => {
    const width = mm(
      widths.slice(index, index + cell.span).reduce((a, b) => a + b, 0)
    )
    index += cell.span
    return {
      style: cell.style,
      width,
      lines: cell.lines.flatMap((line) => wrap(line, cell, width, fonts)),
    }
  })
}

function firstPartHeight(cells: PrintCell[]) {
  const lines = Math.max(...cells.map((c) => c.lines.length))
  const hasHeading = cells.some(
    (cell) => cell.lines[0]?.pieces[0]?.resultHeading
  )
  return padding * 2 + leading * (lines <= 3 ? lines : hasHeading ? 2 : 1)
}

// 같은 행에 있는 모든 칸을 같은 출력 줄에서 자른다. 긴 칸의 나머지만 다음 쪽으로 넘긴다.
export async function minutesPages(tables: ExportTable[]) {
  const fonts = await typefaces(tables)
  const pages: PrintRow[][] = [[]]
  let page = pages[0],
    remaining = usableHeight
  const single = leading + padding * 2
  for (const table of tables) {
    let first = true
    const header = table.repeatPdfHeader
      ? rowCells(table.rows[0], table.widths, fonts)
      : null
    function add(cells: PrintCell[], height: number) {
      const gap = first && page.length ? tableGap : 0
      if (!first) page[page.length - 1].end = false
      page.push({
        cells,
        height,
        gap,
        start: first,
        end: true,
        divider: first || !table.continuous,
      })
      remaining -= height + gap
      first = false
    }
    function nextPage() {
      page = []
      pages.push(page)
      first = true
      remaining = usableHeight
      if (header) add(header, single)
    }
    const rows = table.rows
      .slice(header ? 1 : 0)
      .map((row) => rowCells(row, table.widths, fonts))
    // 머리글 아래에는 본문을 최소 한 줄 남긴다. 병합한 왼쪽 칸은 쪽마다 다시 그린다.
    const startHeight = (header ? single : 0) + firstPartHeight(rows[0])
    if (remaining < tableGap + startHeight) nextPage()
    else if (header) add(header, single)

    for (const [index, cells] of rows.entries()) {
      const count = Math.max(...cells.map((c) => c.lines.length))
      const title = cells[0].style === "title"
      const minimum = table.minHeights[index + (header ? 1 : 0)]
      const stride = title ? 36 : leading
      let offset = 0
      while (offset < count) {
        const gap = first && page.length ? tableGap : 0
        const take = Math.min(
          count - offset,
          Math.floor((remaining - gap - 2 * padding) / stride)
        )
        if (
          take < 1 ||
          (offset === 0 && remaining - gap < firstPartHeight(cells)) ||
          (take < count - offset && count - offset <= 3)
        ) {
          nextPage()
          continue
        }
        add(
          cells.map((c) => ({
            ...c,
            lines: c.lines.slice(offset, offset + take),
          })),
          // 최소 높이를 채우는 빈 공간 때문에 다음 쪽이 생기지 않게 한다.
          Math.min(
            remaining - gap,
            Math.max(take * stride + 2 * padding, offset === 0 ? minimum : 0)
          )
        )
        offset += take
      }
    }
  }
  return pages
}
