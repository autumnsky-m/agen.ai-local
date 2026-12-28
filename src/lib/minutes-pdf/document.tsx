import "server-only"
import {
  Document,
  Link,
  Page,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer"
import {
  gridColor,
  labelFill,
  resultBlue,
  type ExportTable,
} from "@/lib/minutes/export"
import { family, hanja } from "@/lib/quote-pdf/fonts"
import { leading, minutesPages, mm, padding, type PrintRow } from "./layout"

const rule = "0.5 solid #" + gridColor
const edge = "1.5 solid #" + gridColor
const ink = "#000000"

function Checkbox({ checked }: { checked: boolean }) {
  return (
    <View style={{ width: 8, height: 8, border: "0.8 solid " + ink }}>
      {checked && (
        <View
          style={{
            position: "absolute",
            left: 2,
            top: 0,
            width: 3,
            height: 5,
            borderRight: "1 solid " + ink,
            borderBottom: "1 solid " + ink,
            transform: "rotate(42deg)",
          }}
        />
      )}
    </View>
  )
}

type PrintCell = PrintRow["cells"][number]
type Line = PrintCell["lines"][number]
function Piece({
  piece,
  size,
}: {
  piece: Line["pieces"][number]
  size: number
}) {
  if (piece.checkbox !== undefined)
    return (
      <View style={{ width: piece.width }}>
        <Checkbox checked={piece.checkbox} />
      </View>
    )
  const style = {
    fontFamily: piece.han ? hanja : family,
    fontWeight: piece.bold ? (700 as const) : (400 as const),
    fontSize: size,
    // 한자 기본 행간은 제목의 줄 높이보다 크므로 한글과 같은 기준을 쓴다.
    lineHeight: 1.2,
    color: piece.resultHeading
      ? "#" + resultBlue
      : piece.link
        ? "#2254AC"
        : ink,
    textDecoration: piece.strike
      ? ("line-through" as const)
      : piece.link
        ? ("underline" as const)
        : undefined,
    transform: piece.italic ? "skewX(-10deg)" : undefined,
    backgroundColor: piece.highlight
      ? "#FFF19C"
      : piece.code
        ? "#E8EDF4"
        : undefined,
    width: piece.width + 2,
  }
  // 각 조각의 폭을 고정해 글꼴·서식이 바뀌어도 공백과 글자의 시작점이 유지된다.
  const text = piece.text.replaceAll(" ", "\u00a0")
  return (
    <View style={{ width: piece.width }}>
      {piece.link ? (
        <Link src={piece.link} style={style}>
          {text}
        </Link>
      ) : (
        <Text style={style}>{text}</Text>
      )}
    </View>
  )
}

function Row({ row }: { row: PrintRow }) {
  return (
    <View
      style={{
        flexDirection: "row",
        height: row.height,
      }}
    >
      {row.cells.map((cell, i) =>
        cell.style === "side" ? null : (
          <View
            key={i}
            style={{
              width: cell.width,
              borderLeft: i > 0 ? rule : undefined,
              borderTop: row.start && cell.style !== "title" ? edge : undefined,
              borderBottom:
                row.end || cell.style === "title"
                  ? edge
                  : row.divider
                    ? rule
                    : undefined,
              backgroundColor:
                cell.style === "label" ? "#" + labelFill : undefined,
              justifyContent: cell.style === "text" ? "flex-start" : "center",
              paddingTop: cell.style === "text" ? padding : 0,
              paddingHorizontal: padding,
            }}
          >
            {cell.lines.map(({ kind, left, size, pieces }, j) => (
              <View
                key={j}
                wrap={false}
                style={{
                  height: cell.style === "title" ? 36 : leading,
                  flexDirection: "row",
                  alignItems: "center",
                  marginLeft: left,
                  justifyContent:
                    cell.style === "text" ? "flex-start" : "center",
                  backgroundColor: kind === "code" ? "#F1F4F8" : undefined,
                }}
              >
                {kind === "quote" && (
                  <View
                    style={{
                      position: "absolute",
                      left: -6,
                      top: 0,
                      bottom: 0,
                      width: 2,
                      backgroundColor: "#" + gridColor,
                    }}
                  />
                )}
                {kind === "divider" && (
                  <View style={{ width: "100%", borderTop: rule }} />
                )}
                {cell.style === "title" && (
                  <View
                    style={{
                      position: "absolute",
                      bottom: 5,
                      width: 54,
                      borderBottom: edge,
                    }}
                  />
                )}
                {pieces.map((piece, k) => (
                  <Piece key={k} piece={piece} size={size} />
                ))}
              </View>
            ))}
          </View>
        )
      )}
    </View>
  )
}

// 왼쪽 병합 칸을 행에 겹쳐 그리면 그 뒤에 그리는 행의 배경이 글자를 가린다.
function PageTables({ rows }: { rows: PrintRow[] }) {
  const groups: PrintRow[][] = []
  for (const row of rows) {
    if (row.start) groups.push([])
    groups[groups.length - 1].push(row)
  }
  return groups.map((group, index) => {
    const first = group[0]
    const side = first.cells[0]
    return (
      <View key={index} style={{ flexDirection: "row", marginTop: first.gap }}>
        {side.style === "side" && (
          <View
            style={{
              width: side.width,
              justifyContent: "center",
              alignItems: "center",
              borderTop: edge,
              borderBottom: edge,
              backgroundColor: "#" + labelFill,
            }}
          >
            {side.lines.map(({ pieces, size }, i) => (
              <View key={i} style={{ height: leading, flexDirection: "row" }}>
                {pieces.map((piece, j) => (
                  <Piece key={j} piece={piece} size={size} />
                ))}
              </View>
            ))}
          </View>
        )}
        <View style={{ flex: 1 }}>
          {group.map((row, j) => (
            <Row key={j} row={row} />
          ))}
        </View>
      </View>
    )
  })
}

export async function renderMinutesPdf(tables: ExportTable[]) {
  const pages = await minutesPages(tables)
  return renderToBuffer(
    <Document title="회의록" language="ko">
      {pages.map((rows, i) => (
        <Page
          key={i}
          size="A4"
          style={{
            fontFamily: family,
            paddingTop: mm(15),
            paddingHorizontal: mm(20),
            paddingBottom: mm(20),
          }}
        >
          <PageTables rows={rows} />
          <Text
            fixed
            style={{
              position: "absolute",
              bottom: mm(9),
              left: 0,
              right: 0,
              textAlign: "center",
              fontSize: 8,
              color: "#58677D",
            }}
          >
            {i + 1} / {pages.length}
          </Text>
        </Page>
      ))}
    </Document>
  )
}
