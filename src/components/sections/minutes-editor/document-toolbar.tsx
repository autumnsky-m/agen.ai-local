import {
  ArrowDown,
  ArrowUp,
  Bold,
  Code,
  Ellipsis,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  IndentDecrease,
  IndentIncrease,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  MessageSquareText,
  Minus,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  SquareCode,
  Strikethrough,
  Undo2,
  type LucideIcon,
} from "lucide-react"
import { toggleMark } from "prosemirror-commands"
import { undo, redo } from "prosemirror-history"
import type { Command } from "prosemirror-state"
import type { EditorView } from "prosemirror-view"
import { useId, useRef, useState, type Ref, type RefObject } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Field, FieldLabel } from "@/components/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useIsMobile } from "@/hooks/use-mobile"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import {
  formatLine,
  hasNotedHeading,
  indent,
  insertDivider,
  shiftLine,
  toggleLine,
  type MarkName,
} from "@/lib/minutes/editor-commands"
import {
  minutesSchema,
  topicRoles,
  type Kind,
  type TopicRole,
} from "@/lib/minutes/outline"
import { cn } from "@/lib/utils"
import { Choice } from "./list-controls"
import { ToolbarLink } from "./toolbar-link"

type ViewRef = RefObject<EditorView | null>
type Format = readonly [name: string, icon: LucideIcon, key: string]
const headings: Partial<Record<Kind, Format>> = {
  paragraph: ["본문", Pilcrow, "Ctrl Alt 0"],
  heading: ["제목", Heading1, "#"],
  subheading: ["소제목", Heading2, "##"],
}
const lists: Partial<Record<Kind, Format>> = {
  bullet: ["글머리 목록", List, "-"],
  number: ["번호 목록", ListOrdered, "1."],
  check: ["체크 목록", ListChecks, "[ ]"],
}
const styles: Record<Exclude<MarkName, "link">, Format> = {
  bold: ["굵게", Bold, "Ctrl B"],
  italic: ["기울임", Italic, "Ctrl I"],
  strike: ["취소선", Strikethrough, "Ctrl Shift X"],
  highlight: ["형광펜", Highlighter, "Ctrl Shift H"],
  code: ["코드", Code, "Ctrl E"],
}
const more: Kind[] = ["minor", "quote", "code"]

// 눌린 상태를 보여 주는 단추 묶음. 누른 단추 하나를 알려 줍니다.
function Options({
  label,
  options,
  value,
  multiple,
  named,
  onPress,
}: {
  label: string
  options: Partial<Record<string, Format>>
  value: string[]
  multiple?: boolean
  named?: boolean
  onPress: (key: string) => void
}) {
  return (
    <ToggleGroup
      aria-label={label}
      variant="outline"
      size="sm"
      spacing={0}
      multiple={multiple}
      value={value}
      onValueChange={(next) => {
        const key =
          next.find((item) => !value.includes(item)) ??
          value.find((item) => !next.includes(item))
        if (key) onPress(key)
      }}
      className="bg-card max-md:w-full max-md:min-w-0"
    >
      {Object.entries(options).map(([key, format]) => {
        const [name, Mark, shortcut] = format!
        return (
          <Tooltip key={key}>
            <TooltipTrigger
              render={
                <ToggleGroupItem
                  value={key}
                  aria-label={name}
                  className="h-8 min-w-9 gap-1.5 text-[13px] aria-pressed:bg-accent aria-pressed:text-accent-foreground max-md:h-9 max-md:min-w-0 max-md:flex-1 max-md:px-0!"
                  onMouseDown={(e) => e.preventDefault()}
                />
              }
            >
              <Mark aria-hidden />
              {named && (
                <span aria-hidden className="max-md:hidden @max-lg:hidden">
                  {name}
                </span>
              )}
            </TooltipTrigger>
            <TooltipContent>
              {name} · {shortcut}
            </TooltipContent>
          </Tooltip>
        )
      })}
    </ToggleGroup>
  )
}

function Tool({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: LucideIcon
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            disabled={disabled}
            className="rounded-lg max-md:size-9"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
          />
        }
      >
        <Icon aria-hidden />
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function TopicNote({ editor }: { editor: ViewRef }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState("")
  const [role, setRole] = useState<TopicRole>("")
  const [pos, setPos] = useState(-1)
  const [saved, setSaved] = useState({ note: "", role: "" })
  // 팝업에만 있고 아직 반영하지 않은 입력도 벗어나기 전에 확인합니다.
  useUnsavedGuard(open && (note !== saved.note || role !== saved.role))
  const id = useId()
  // 바깥을 눌러 닫을 때는 누른 곳의 커서를 편집기가 가져오지 않습니다.
  const restoreFocus = useRef(true)
  function show(next: boolean, details?: { reason: string }) {
    if (!next) {
      const reason = details?.reason
      restoreFocus.current =
        reason !== "outside-press" && reason !== "focus-out"
      if (reason !== "escape-key") commit()
      setOpen(false)
      return
    }
    restoreFocus.current = true
    const view = editor.current
    if (!view) return
    const { doc, selection } = view.state
    let start = -1
    doc.forEach((node, offset) => {
      if (offset <= selection.from && node.attrs.kind === "heading")
        start = offset
    })
    const heading = start < 0 ? undefined : doc.nodeAt(start)
    setPos(start)
    const current = {
      note: heading?.attrs.note ?? "",
      role: heading?.attrs.role ?? "",
    }
    setSaved(current)
    setNote(current.note)
    setRole(current.role)
    setOpen(true)
  }
  function commit() {
    const view = editor.current
    if (!view || pos < 0) return
    const { doc, tr } = view.state
    const node = doc.nodeAt(pos)
    if (node?.attrs.kind !== "heading") return
    if (node.attrs.role === role && node.attrs.note === note) return
    view.dispatch(
      tr.setNodeMarkup(pos, undefined, { ...node.attrs, role, note })
    )
  }
  function apply() {
    commit()
    setOpen(false)
    editor.current?.focus()
  }
  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 px-2 text-[13px] max-md:h-9 max-md:px-1"
          />
        }
      >
        <MessageSquareText aria-hidden />
        역할·비고
      </PopoverTrigger>
      <PopoverContent
        finalFocus={() => restoreFocus.current && editor.current?.dom}
        align="end"
        className="w-[min(21rem,90vw)] rounded-xl p-4"
      >
        <PopoverTitle>주제 역할과 비고</PopoverTitle>
        {pos < 0 ? (
          <p className="text-sm leading-6 break-keep text-muted-foreground">
            주제에 해당하는 문단을 ‘제목’으로 지정한 뒤 역할과 비고를
            추가하세요.
          </p>
        ) : (
          <>
            <Choice
              label="주제 역할"
              value={role}
              onChange={setRole}
              options={topicRoles}
            />
            <Field className="gap-1.5">
              <FieldLabel htmlFor={id}>비고</FieldLabel>
              <Textarea
                id={id}
                className="max-h-48 min-h-20"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <Button type="button" onClick={apply}>
              적용
            </Button>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

export function DocumentToolbar({
  ref,
  editor,
  active,
  activeStyles,
  link,
  linkOpen,
  onLinkOpenChange,
  canUndo,
  canRedo,
}: {
  ref: Ref<HTMLDivElement>
  editor: ViewRef
  active: Kind
  activeStyles: MarkName[]
  link: string
  linkOpen: boolean
  onLinkOpenChange: (open: boolean) => void
  canUndo: boolean
  canRedo: boolean
}) {
  const mobile = useIsMobile("rem")
  const [tab, setTab] = useState("paragraph")
  // 입력 중인 팝업을 유지합니다. 글꼴 변경 시에도 탭과 패널이 함께 전환되도록
  // 표시 여부는 CSS에서만 제어하고 작은 화면에서만 비활성 패널을 숨깁니다.
  const panelProps = {
    keepMounted: true,
    tabIndex: -1,
    hidden: false,
    inert: false,
    ...(!mobile && { role: "presentation", "aria-labelledby": undefined }),
  }
  // 바꿀 것이 없는 명령(끝까지 들여쓴 문단 등)은 조용히 넘깁니다.
  function run(command: Command) {
    const view = editor.current
    if (!view) return
    command(view.state, view.dispatch, view)
    view.focus()
  }
  function format(kind: Kind, command = formatLine(kind)) {
    const view = editor.current
    if (!view) return
    if (hasNotedHeading(view.state, kind))
      toast.info(
        "역할·비고가 있는 제목은 그대로 둡니다. 바꾸려면 역할과 비고를 먼저 지워 주세요."
      )
    run(command)
  }
  return (
    <Tabs
      ref={ref}
      role="group"
      aria-label="문단 편집"
      value={linkOpen ? "text" : tab}
      onValueChange={setTab}
      className="sticky top-(--editor-sticky) z-10 flex flex-wrap items-center gap-1 rounded-t-xl border-b bg-muted/95 p-2 text-muted-foreground backdrop-blur max-md:px-1.5 max-md:pt-1.5 data-horizontal:flex-row"
    >
      <TabsList
        aria-label="편집 도구 선택"
        className="max-w-46 min-w-0 flex-1 bg-transparent p-0 group-data-horizontal/tabs:h-9 md:hidden"
      >
        {Object.entries({ paragraph: "문단", text: "글자", edit: "편집" }).map(
          ([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="px-1 text-[13px] font-semibold data-active:bg-card data-active:text-primary"
            >
              {label}
            </TabsTrigger>
          )
        )}
      </TabsList>
      <TabsContent
        value="paragraph"
        {...panelProps}
        className="max-md:order-last max-md:grid max-md:shrink-0 max-md:basis-full max-md:grid-cols-[3fr_3fr_1fr] max-md:items-center max-md:gap-1 max-md:data-hidden:hidden md:contents"
      >
        <Options
          label="문단 서식"
          options={headings}
          value={[active]}
          named
          // 눌린 서식을 다시 누르면 섞인 선택을 그 서식으로 맞춥니다.
          onPress={(kind) => format(kind as Kind)}
        />
        <Options
          label="목록"
          options={lists}
          value={[active]}
          onPress={(kind) => format(kind as Kind, toggleLine(kind as Kind))}
        />
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="서식 더보기"
                className={cn(
                  "h-8 gap-1 px-2 text-[13px] max-md:h-9 max-md:w-full max-md:px-0",
                  more.includes(active) && "bg-accent text-accent-foreground"
                )}
              />
            }
          >
            <Ellipsis aria-hidden className="size-4 md:hidden" />
            <Plus aria-hidden className="max-md:hidden" />
            <span className="max-md:hidden">더보기</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            finalFocus={() => editor.current?.dom}
            className="w-52"
          >
            <DropdownMenuItem onClick={() => format("minor")}>
              <Heading3 aria-hidden />
              작은 제목
              <DropdownMenuShortcut>###</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => format("quote", toggleLine("quote"))}
            >
              <Quote aria-hidden />
              인용
              <DropdownMenuShortcut>&gt;</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => format("code", toggleLine("code"))}
            >
              <SquareCode aria-hidden />
              코드 블록
              <DropdownMenuShortcut>```</DropdownMenuShortcut>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => run(insertDivider)}>
              <Minus aria-hidden />
              구분선
              <DropdownMenuShortcut>---</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </TabsContent>
      <TabsContent
        value="text"
        {...panelProps}
        className="max-md:order-last max-md:basis-full max-md:data-hidden:hidden md:contents"
      >
        <div className="flex items-center gap-0.5 max-md:max-w-57">
          <Separator
            orientation="vertical"
            className="mx-1 my-1.5 max-md:hidden"
          />
          <Options
            label="글자 서식"
            options={styles}
            value={activeStyles}
            multiple
            onPress={(name) =>
              run(toggleMark(minutesSchema.marks[name as MarkName]))
            }
          />
          <ToolbarLink
            editor={editor}
            current={link}
            open={linkOpen}
            onOpenChange={onLinkOpenChange}
          />
        </div>
      </TabsContent>
      <TabsContent
        value="edit"
        {...panelProps}
        className="max-md:order-last max-md:flex max-md:basis-full max-md:items-center max-md:justify-between max-md:data-hidden:hidden md:contents"
      >
        <div className="flex items-center gap-0.5">
          <Separator
            orientation="vertical"
            className="mx-1 my-1.5 max-md:hidden"
          />
          <Tool
            label="내어쓰기"
            icon={IndentDecrease}
            onClick={() => run(indent(-1))}
          />
          <Tool
            label="들여쓰기"
            icon={IndentIncrease}
            onClick={() => run(indent(1))}
          />
        </div>
        <div className="flex items-center gap-0.5 max-md:flex-1 max-md:gap-0 max-md:[&>button:last-child]:ml-auto">
          <Tool
            label="위로 이동"
            icon={ArrowUp}
            onClick={() => run(shiftLine(-1))}
          />
          <Tool
            label="아래로 이동"
            icon={ArrowDown}
            onClick={() => run(shiftLine(1))}
          />
          <TopicNote editor={editor} />
        </div>
      </TabsContent>
      <div className="ml-auto flex items-center gap-0.5">
        <Tool
          label="실행 취소"
          icon={Undo2}
          disabled={!canUndo}
          onClick={() => run(undo)}
        />
        <Tool
          label="다시 실행"
          icon={Redo2}
          disabled={!canRedo}
          onClick={() => run(redo)}
        />
      </div>
    </Tabs>
  )
}
