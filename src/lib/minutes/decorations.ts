// 번호와 체크 상자는 저장하지 않고 화면에서만 그립니다.
import { Plugin } from "prosemirror-state"
import { Decoration, DecorationSet, type EditorView } from "prosemirror-view"
import { numberLines } from "./outline"

const checkbox =
  (checked: boolean) =>
  (view: EditorView, getPos: () => number | undefined) => {
    const button = document.createElement("button")
    button.type = "button"
    button.contentEditable = "false"
    // 키보드로는 Ctrl+Enter를 써서 글쓰기 흐름에 끼어들지 않게 둡니다.
    button.tabIndex = -1
    button.dataset.check = ""
    button.setAttribute("role", "checkbox")
    button.setAttribute("aria-checked", String(checked))
    button.setAttribute("aria-label", "완료")
    button.addEventListener("mousedown", (event) => event.preventDefault())
    button.addEventListener("click", () => {
      const pos = getPos()
      if (pos === undefined) return
      const at = view.state.doc.resolve(pos).before()
      const node = view.state.doc.nodeAt(at)
      if (node)
        view.dispatch(
          view.state.tr.setNodeMarkup(at, undefined, {
            ...node.attrs,
            checked: !node.attrs.checked,
          })
        )
    })
    return button
  }

export function lineMarkers() {
  return new Plugin({
    props: {
      decorations({ doc }) {
        const numbers = numberLines(doc)
        const found: Decoration[] = []
        doc.forEach((node, pos) => {
          const number = numbers.get(pos)
          if (number)
            found.push(
              Decoration.node(pos, pos + node.nodeSize, {
                "data-number": String(number),
              })
            )
          if (node.attrs.kind === "check") {
            const checked = !!node.attrs.checked
            found.push(
              Decoration.widget(pos + 1, checkbox(checked), {
                side: -1,
                key: `check-${checked}`,
                ignoreSelection: true,
                stopEvent: () => true,
              })
            )
          }
        })
        return DecorationSet.create(doc, found)
      },
    },
  })
}
