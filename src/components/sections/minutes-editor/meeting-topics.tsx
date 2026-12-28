import { ListTree } from "lucide-react"
import { redoDepth, undoDepth } from "prosemirror-history"
import { EditorView } from "prosemirror-view"
import { useEffect, useRef, useState } from "react"
import { useController, useFormContext } from "react-hook-form"

import { FieldError } from "@/components/ui/field"

import {
  makeState,
  applyEdit,
  currentKind,
  activeMarks,
  linkAt,
  copyText,
  copiedSlice,
  pasteTransaction,
  formatPasted,
  type MarkName,
} from "@/lib/minutes/editor-commands"
import { fromDocument, type Kind } from "@/lib/minutes/outline"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"
import { panel, SectionTitle } from "./fields"
import { DocumentToolbar } from "./document-toolbar"
import "prosemirror-view/style/prosemirror.css"
import styles from "./meeting-topics.module.css"

const errorId = "meeting-topics-error"
const attributes = {
  role: "textbox",
  "aria-label": "회의 내용 본문",
  "aria-multiline": "true",
  class: styles.document,
}
export function MeetingTopics() {
  const { control, getFieldState, clearErrors } =
    useFormContext<MinutesFormValues>()
  const {
    field,
    fieldState: { error },
  } = useController({ control, name: "topics" })
  const { onChange, onBlur } = field
  const [initial] = useState(field.value)
  const mount = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const toolbar = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<Kind>("paragraph")
  const [activeStyles, setStyles] = useState<MarkName[]>([])
  const [link, setLinkHref] = useState("")
  const [linkOpen, setLinkOpen] = useState(false)
  const [canUndo, setUndo] = useState(false)
  const [canRedo, setRedo] = useState(false)
  useEffect(() => {
    // 커서를 따라 화면을 옮길 때 고정된 머리글과 도구 막대에 가리지 않게 둡니다.
    // ProseMirror가 옮길 때마다 읽으므로 막대가 줄바꿈해도 따라갑니다.
    const clearance = {
      get top() {
        const bar = toolbar.current
        if (!bar) return 160
        return (
          (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight + 16
        )
      },
      bottom: 40,
      left: 0,
      right: 0,
    }
    const editor = new EditorView(mount.current, {
      state: makeState(initial),
      attributes,
      scrollThreshold: clearance,
      scrollMargin: clearance,
      clipboardTextSerializer: copyText,
      transformCopied: (slice, view) =>
        copiedSlice(slice, view.state.selection),
      handleDOMEvents: {
        blur: () => {
          onBlur()
          return false
        },
      },
      handleKeyDown(_view, event) {
        const mod = event.ctrlKey || event.metaKey
        if (!mod || event.shiftKey || event.altKey) return false
        if (event.key.toLowerCase() !== "k") return false
        setLinkOpen(true)
        return true
      },
      handlePaste(view, event, slice) {
        const html = event.clipboardData?.getData("text/html") ?? ""
        const text = event.clipboardData?.getData("text/plain") ?? ""
        const tr = pasteTransaction(view.state, { html, text }, slice)
        if (!tr) return false
        view.dispatch(tr.setMeta("paste", true).scrollIntoView())
        // 바깥에서 가져온 마크다운은 서식으로 바꿉니다. 한 번 되돌리면 원문입니다.
        // 편집기에서 복사한 글은 코드 속 기호까지 그대로 둡니다.
        const styled =
          !html.includes("data-pm-slice") && formatPasted(view.state, text)
        if (styled) view.dispatch(styled.scrollIntoView())
        return true
      },
      dispatchTransaction(tr) {
        const state = applyEdit(editor.state, tr)
        editor.updateState(state)
        setActive(currentKind(state))
        setStyles(activeMarks(state))
        setLinkHref(linkAt(state).href)
        setUndo(undoDepth(state) > 0)
        setRedo(redoDepth(state) > 0)
        if (tr.docChanged) {
          onChange(fromDocument(state.doc))
          if (getFieldState("topics").invalid) clearErrors("topics")
        }
      },
    })
    view.current = editor
    setActive(currentKind(editor.state))
    return () => {
      view.current = null
      editor.destroy()
    }
  }, [initial, onChange, onBlur, getFieldState, clearErrors])

  useEffect(() => {
    view.current?.setProps({
      attributes: {
        ...attributes,
        "aria-invalid": String(!!error),
        "aria-describedby": error ? errorId : "",
      },
    })
  }, [error])

  return (
    <section
      id="meeting-topics"
      aria-label="회의 내용"
      className={cn(
        panel,
        "scroll-mt-[calc(var(--editor-sticky,0px)+1.25rem)]"
      )}
    >
      <SectionTitle
        icon={ListTree}
        action={
          <span className="text-xs text-muted-foreground">
            Enter로 문단을 이어 쓰세요
          </span>
        }
      >
        회의 내용
      </SectionTitle>
      <div
        className={cn(
          "mt-4 rounded-xl border border-input/50 transition-shadow focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10",
          error && "border-destructive"
        )}
      >
        <DocumentToolbar
          ref={toolbar}
          editor={view}
          active={active}
          activeStyles={activeStyles}
          link={link}
          linkOpen={linkOpen}
          onLinkOpenChange={setLinkOpen}
          canUndo={canUndo}
          canRedo={canRedo}
        />
        <div ref={mount} />
      </div>
      <FieldError id={errorId} errors={[error]} className="mt-2" />
    </section>
  )
}
