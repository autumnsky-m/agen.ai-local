import "server-only"
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeightRule,
  LineRuleType,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  VerticalMergeType,
  WidthType,
  convertMillimetersToTwip as mm,
} from "docx"
import {
  gridColor,
  labelFill,
  resultBlue,
  type ExportCell,
  type ExportLine,
  type ExportRun,
  type ExportTable,
} from "@/lib/minutes/export"

const font = { ascii: "맑은 고딕", hAnsi: "맑은 고딕", eastAsia: "맑은 고딕" }
const rule = { style: BorderStyle.SINGLE, size: 4, color: gridColor }

// XML 1.0에서 쓸 수 없는 제어문자만 교체한다. Word에서 개행은 별도 요소다.
function xmlText(value: string) {
  return value
    .toWellFormed()
    .replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "�")
}

function styled(run: ExportRun, size: number, strong: boolean, title: boolean) {
  const parts = xmlText(run.text)
    .split(/\r\n?|\n/)
    .map(
      (text, i) =>
        new TextRun({
          text,
          break: i ? 1 : undefined,
          font,
          size,
          bold: strong || run.bold,
          italics: run.italic,
          strike: run.strike,
          highlight: run.highlight ? "yellow" : undefined,
          shading: run.code ? { fill: "EEF2F7" } : undefined,
          color: run.resultHeading
            ? resultBlue
            : run.link
              ? "2254AC"
              : "000000",
          underline: title
            ? { type: UnderlineType.THICK }
            : run.link
              ? {}
              : undefined,
        })
    )
  return run.link
    ? [new ExternalHyperlink({ link: xmlText(run.link), children: parts })]
    : parts
}

function paragraph(
  { kind, indent, runs }: ExportLine,
  style: ExportCell["style"]
) {
  const title = style === "title"
  const strong =
    style === "label" ||
    style === "side" ||
    style === "header" ||
    kind === "heading" ||
    kind === "subheading" ||
    kind === "minor"
  const size =
    style === "center"
      ? 17
      : title
        ? 40
        : kind === "heading"
          ? 24
          : kind === "subheading"
            ? 22
            : 20
  // Word에서 항목명 옆에 문단 배치 기호가 나타나지 않도록 keepNext를 지정하지 않는다.
  return new Paragraph({
    alignment: style === "text" ? AlignmentType.LEFT : AlignmentType.CENTER,
    indent: { left: mm(indent * 5 + (kind === "quote" ? 3 : 0)) },
    spacing: {
      before: runs[0]?.resultHeading ? 30 : 0,
      after: runs[0]?.resultHeading ? 25 : 0,
      // 한글 기본 행간은 Word 환경에 따라 달라지므로 본문 기준 15pt를 확보한다.
      line: title ? 660 : strong && size > 20 ? 360 : 300,
      lineRule: LineRuleType.EXACT,
    },
    shading: kind === "code" ? { fill: "F1F4F8" } : undefined,
    border:
      kind === "divider"
        ? { bottom: rule }
        : kind === "quote"
          ? { left: { ...rule, size: 16, space: 4 } }
          : undefined,
    children: runs.flatMap<TextRun | ExternalHyperlink>((run) =>
      styled(run, size, strong, title)
    ),
  })
}

const edge = { ...rule, size: 12 }
const hidden = { style: BorderStyle.NIL }
function table({ widths, rows, minHeights, continuous }: ExportTable) {
  const hasTitle = rows[0][0].style === "title"
  const columnWidths = widths.map(mm)
  return new Table({
    width: { size: mm(170), type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths,
    margins: { top: 30, bottom: 30, left: 85, right: 85 },
    borders: {
      top: hasTitle ? hidden : edge,
      left: hidden,
      right: hidden,
      bottom: edge,
      insideHorizontal: continuous ? hidden : rule,
      insideVertical: rule,
    },
    rows: rows.map(
      (row, i) =>
        new TableRow({
          // 세로 병합과 머리글 반복을 함께 쓰면 Word가 긴 행 앞에 빈 쪽을 만든다.
          height: { value: minHeights[i] * 20, rule: HeightRule.ATLEAST },
          cantSplit:
            row[1]?.lines[0]?.runs[0]?.resultHeading && row[1].lines.length <= 4
              ? true
              : undefined,
          children: row.map(
            ({ lines, span, style }) =>
              new TableCell({
                columnSpan: span,
                verticalMerge:
                  style === "side"
                    ? i === 0
                      ? VerticalMergeType.RESTART
                      : VerticalMergeType.CONTINUE
                    : undefined,
                borders:
                  style === "title"
                    ? { bottom: edge }
                    : continuous && style === "header"
                      ? { bottom: rule }
                      : undefined,
                verticalAlign:
                  style === "text" ? VerticalAlign.TOP : VerticalAlign.CENTER,
                shading:
                  style === "label" || style === "side"
                    ? { fill: labelFill }
                    : undefined,
                children: lines.map((line) => paragraph(line, style)),
              })
          ),
        })
    ),
  })
}

export function renderMinutesWord(tables: ExportTable[]) {
  const gap = () =>
    new Paragraph({
      spacing: { before: 0, after: 0, line: 160 },
      run: { size: 12 },
    })
  const document = new Document({
    creator: "Agen.AI",
    title: "회의록",
    styles: { default: { document: { run: { font, size: 20 } } } },
    sections: [
      {
        properties: {
          page: {
            size: { width: mm(210), height: mm(297) },
            margin: {
              top: mm(15),
              bottom: mm(20),
              left: mm(20),
              right: mm(20),
            },
          },
        },
        children: [
          ...tables.flatMap((data, i) =>
            i ? [gap(), table(data)] : [table(data)]
          ),
          // Word가 표 다음에 기본 높이의 빈 문단을 만들면 빈 마지막 쪽이 생길 수 있다.
          new Paragraph({
            spacing: {
              before: 0,
              after: 0,
              line: 20,
              lineRule: LineRuleType.EXACT,
            },
            run: { size: 2 },
          }),
        ],
      },
    ],
  })
  return Packer.toBuffer(document)
}
