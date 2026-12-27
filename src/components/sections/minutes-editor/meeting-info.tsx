import { ChevronDown, FolderClosed, Info, Plus, X } from "lucide-react"
import { useId, useRef, useState } from "react"
import {
  Controller,
  useFormContext,
  useFormState,
  useWatch,
} from "react-hook-form"

import { Button } from "@/components/ui/button"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { useIsMobile } from "@/hooks/use-mobile"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { formatDate } from "@/lib/format"
import { minutesLabels } from "@/lib/minutes/labels"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

import { controlStyle, DateField, panel, TextField } from "./fields"

function ProjectField({ projects }: { projects: string[] }) {
  const { control } = useFormContext<MinutesFormValues>()
  const id = useId()
  return (
    <Controller
      control={control}
      name="project"
      render={({ field }) => (
        <Field className="min-w-0 gap-1.5">
          <FieldLabel
            className="text-[13px] text-muted-foreground"
            htmlFor={id}
          >
            프로젝트
          </FieldLabel>
          <Combobox
            items={["", ...projects]}
            value={field.value}
            onValueChange={(value) => field.onChange(value ?? "")}
            itemToStringLabel={(value) => value || minutesLabels.unfiled}
          >
            <ComboboxTrigger
              id={id}
              className={cn(
                controlStyle,
                "flex h-10 w-full items-center gap-2 border px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              )}
            >
              <FolderClosed aria-hidden className="text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate text-left">
                {field.value || minutesLabels.unfiled}
              </span>
            </ComboboxTrigger>
            <ComboboxContent className="min-w-0">
              <ComboboxInput
                aria-label="프로젝트 검색"
                placeholder="프로젝트 검색"
                showTrigger={false}
              />
              <ComboboxEmpty>일치하는 프로젝트가 없습니다.</ComboboxEmpty>
              <ComboboxList>
                {(item: string) => (
                  <ComboboxItem
                    className="min-h-10 wrap-anywhere"
                    key={item}
                    value={item}
                  >
                    {item || minutesLabels.unfiled}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </Field>
      )}
    />
  )
}

function Attendees() {
  const { control, clearErrors } = useFormContext<MinutesFormValues>()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState("")
  useUnsavedGuard(Boolean(pending.trim()))
  return (
    <Controller
      control={control}
      name="attendees"
      render={({ field, fieldState: { error } }) => {
        function change(people: string[]) {
          field.onChange(people)
          if (error) clearErrors("attendees")
        }
        function add() {
          if (pending.trim()) change([...field.value, pending.trim()])
          setPending("")
        }
        return (
          <Field className="min-w-0 gap-1.5">
            <FieldLabel
              htmlFor={id}
              className="text-[13px] text-muted-foreground"
            >
              참석자
            </FieldLabel>
            <div
              className={cn(
                controlStyle,
                "flex min-h-10 flex-wrap items-center gap-1.5 border py-1 pr-1 pl-2 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring"
              )}
            >
              {field.value.map((person, index) => (
                <span
                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-accent py-0.5 pr-1 pl-2 text-[13px] font-medium text-accent-foreground"
                  key={index}
                >
                  <span className="min-w-0 truncate" title={person}>
                    {person}
                  </span>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    // 보이는 크기는 두고 누르는 영역만 넓힙니다.
                    className="relative after:absolute after:-inset-2"
                    aria-label={person + " 삭제"}
                    onClick={() =>
                      change(field.value.filter((_, i) => i !== index))
                    }
                  >
                    <X aria-hidden />
                  </Button>
                </span>
              ))}
              {/* 입력 칸과 추가 단추는 함께 다음 줄로 넘어갑니다. */}
              <div className="flex min-w-28 flex-1 items-center">
                <input
                  ref={input}
                  id={id}
                  aria-invalid={!!error}
                  aria-describedby={error ? id + "-error" : undefined}
                  className="h-7 min-w-20 flex-1 px-1 outline-none placeholder:text-muted-foreground md:text-sm"
                  value={pending}
                  placeholder={
                    field.value.length
                      ? "추가"
                      : "이름 또는 회사명 입력 후 Enter"
                  }
                  onChange={(e) => setPending(e.target.value)}
                  onBlur={() => {
                    add()
                    field.onBlur()
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault()
                      add()
                    }
                  }}
                />
                <Button
                  type="button"
                  aria-label="참석자 추가"
                  variant="ghost"
                  size="icon-sm"
                  className="text-primary"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    add()
                    input.current?.focus()
                  }}
                >
                  <Plus aria-hidden />
                </Button>
              </div>
            </div>
            <FieldError id={id + "-error"} errors={[error]} />
          </Field>
        )
      }}
    />
  )
}

// 휴대폰에서 접어 두는 칸입니다. 이 가운데 오류가 있으면 펼칩니다.
const infoFields = [
  "project",
  "title",
  "writtenOn",
  "meetingDate",
  "startTime",
  "endTime",
  "location",
  "author",
  "attendees",
  "agenda",
] as const

function Summary() {
  const { control } = useFormContext<MinutesFormValues>()
  const [date, time, location, attendees] = useWatch({
    control,
    name: ["meetingDate", "startTime", "location", "attendees"],
  })
  const parts = [
    date && formatDate(date, "yyyy. MM. dd."),
    time,
    location.trim(),
    attendees.length && `참석 ${attendees.length}명`,
  ].filter(Boolean)
  return parts.join(" · ") || "일시·장소·참석자를 입력하세요"
}

export function MeetingInfo({ projects }: { projects: string[] }) {
  const { control, getValues } = useFormContext<MinutesFormValues>()
  const { errors } = useFormState({ control, name: infoFields })
  const mobile = useIsMobile()
  // 새 초안은 바로 입력하도록 펼치고, 작성해 둔 회의록은 한 줄로 접습니다.
  const [open, setOpen] = useState(() => !getValues("title").trim())
  const invalid = infoFields.some((name) => errors[name])
  // 오류로 펼친 칸은 고치는 동안에도 펼쳐 둡니다.
  if (invalid && !open) setOpen(true)
  return (
    <section aria-label="기본 정보" className={panel}>
      <Collapsible open={!mobile || open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="group flex w-full items-center gap-2 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring md:hidden">
          <Info aria-hidden className="size-[19px] shrink-0 text-primary" />
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold tracking-tight">
              기본 정보
            </span>
            <span className="line-clamp-2 text-sm break-keep text-muted-foreground">
              <Summary />
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open:rotate-180"
          />
        </CollapsibleTrigger>
        <CollapsibleContent
          keepMounted
          className="grid items-start gap-x-5 gap-y-3 max-md:mt-3 @2xl:grid-cols-2 @2xl:@max-5xl:grid-flow-dense @5xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,.65fr)]"
        >
          <ProjectField projects={projects} />
          <TextField
            name="title"
            label="회의명"
            required
            placeholder="회의명을 입력하세요"
          />
          <DateField name="writtenOn" label="작성일" required />
          <fieldset className="grid min-w-0 grid-cols-2 items-start gap-2 @sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1fr)] @2xl:@max-5xl:col-span-2">
            <legend className="mb-1.5 text-[13px] font-medium text-muted-foreground">
              회의 일시
            </legend>
            <div className="@max-sm:col-span-2">
              <DateField name="meetingDate" label="회의 날짜" hiddenLabel />
            </div>
            <TextField
              name="startTime"
              label="시작 시각"
              hiddenLabel
              type="time"
              className="px-1.5 text-center tabular-nums"
            />
            <TextField
              name="endTime"
              label="종료 시각"
              hiddenLabel
              type="time"
              className="px-1.5 text-center tabular-nums"
            />
          </fieldset>
          <TextField
            name="location"
            label="회의 장소"
            placeholder="장소 또는 온라인 회의"
          />
          <TextField name="author" label="작성자" placeholder="작성자 이름" />
          <Attendees />
          <div className="min-w-0 @2xl:col-span-2">
            <TextField
              name="agenda"
              label="회의 안건"
              placeholder="오늘 논의할 내용을 입력하세요"
              multiline
              className="py-[7px]"
            />
          </div>
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
