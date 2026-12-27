import { Link2 } from "lucide-react"
import { useId, useRef, useState, type RefObject } from "react"
import type { EditorView } from "prosemirror-view"
import { Button, buttonVariants } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { setLink } from "@/lib/minutes/editor-commands"
import { normalizeLink } from "@/lib/minutes/markdown"
import { cn } from "@/lib/utils"

// 팝업을 열 때마다 새로 만들어 커서 위치의 주소를 채웁니다.
function LinkForm({
  current,
  apply,
}: {
  current: string
  apply: (href: string) => void
}) {
  const id = useId()
  const [value, setValue] = useState(current)
  const [invalid, setInvalid] = useState(false)
  function submit() {
    const href = normalizeLink(value)
    if (href) apply(href)
    else setInvalid(true)
  }
  return (
    <>
      <Field className="gap-1.5" data-invalid={invalid}>
        <FieldLabel htmlFor={id}>주소</FieldLabel>
        <Input
          id={id}
          inputMode="url"
          placeholder="https://"
          value={value}
          aria-invalid={invalid}
          onChange={(e) => {
            setValue(e.target.value)
            setInvalid(false)
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return
            e.preventDefault()
            submit()
          }}
        />
        {invalid && (
          <FieldError>http, https, mailto 주소를 입력해 주세요.</FieldError>
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="button" className="flex-1" onClick={submit}>
          적용
        </Button>
        {current && (
          <>
            <Button type="button" variant="outline" onClick={() => apply("")}>
              해제
            </Button>
            <a
              href={current}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "ghost" })}
            >
              열기
            </a>
          </>
        )}
      </div>
    </>
  )
}

export function ToolbarLink({
  editor,
  current,
  open,
  onOpenChange,
}: {
  editor: RefObject<EditorView | null>
  current: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  // 바깥을 눌러 닫을 때는 누른 곳의 커서를 편집기가 가져오지 않습니다.
  const restoreFocus = useRef(true)
  function show(next: boolean, details: { reason: string }) {
    restoreFocus.current =
      details.reason !== "outside-press" && details.reason !== "focus-out"
    onOpenChange(next)
  }
  function apply(href: string) {
    const view = editor.current
    if (view) setLink(href)(view.state, view.dispatch)
    restoreFocus.current = true
    onOpenChange(false)
    view?.focus()
  }
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="링크"
            title="링크 · Ctrl K"
            className={cn(
              "rounded-lg max-md:size-9",
              current && "bg-accent text-accent-foreground"
            )}
          />
        }
      >
        <Link2 aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        finalFocus={() => restoreFocus.current && editor.current?.dom}
        align="start"
        className="w-[min(21rem,90vw)] rounded-xl p-4"
      >
        <PopoverTitle>링크</PopoverTitle>
        <LinkForm current={current} apply={apply} />
      </PopoverContent>
    </Popover>
  )
}
