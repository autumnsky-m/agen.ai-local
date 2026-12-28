import { CalendarDays, X, type LucideIcon } from "lucide-react"
import { format, parseISO } from "date-fns"
import { ko } from "react-day-picker/locale"
import { useId, type ReactNode } from "react"
import {
  Controller,
  useFormContext,
  type FieldPathByValue,
} from "react-hook-form"
import { useBoolean } from "usehooks-ts"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover"
import { Textarea } from "@/components/ui/textarea"
import { formatDate, koreaDate } from "@/lib/format"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

export const panel = "min-w-0 rounded-2xl border bg-card p-4 shadow-xs @3xl:p-5"
export const controlStyle = "border-input/50 bg-card rounded-[9px]"
// 마우스를 쓰는 화면에서만 테두리를 감춥니다. 터치 화면은 칸이 보여야 누를 수 있습니다.
const quietStyle =
  "pointer-fine:border-transparent pointer-fine:bg-transparent pointer-fine:hover:border-input pointer-fine:aria-invalid:border-destructive"

export function SectionTitle({
  icon: Icon,
  children,
  action,
}: {
  icon: LucideIcon
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 text-[17px] font-bold tracking-tight">
        <Icon aria-hidden className="size-[19px] text-primary" />
        {children}
      </h2>
      {action}
    </div>
  )
}

export function TextField({
  name,
  label,
  required,
  hiddenLabel,
  placeholder,
  multiline,
  className,
  type = "text",
  quiet,
  onEnter,
  alsoClears,
}: {
  name: FieldPathByValue<MinutesFormValues, string>
  label: string
  required?: boolean
  hiddenLabel?: boolean
  placeholder?: string
  multiline?: boolean
  className?: string
  type?: "text" | "time"
  quiet?: boolean
  /** Enter를 줄바꿈 대신 이 동작에 씁니다. Shift+Enter는 줄바꿈입니다. */
  onEnter?: () => void
  /** 두 칸을 함께 검사하는 오류가 붙는 다른 칸. 이 칸을 고쳐도 지웁니다. */
  alsoClears?: FieldPathByValue<MinutesFormValues, string>
}) {
  const { control, clearErrors, getFieldState } =
    useFormContext<MinutesFormValues>()
  const id = useId()
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => {
        const props = {
          ...field,
          onChange: (
            event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
          ) => {
            field.onChange(event)
            if (error) clearErrors(name)
            if (alsoClears && getFieldState(alsoClears).invalid)
              clearErrors(alsoClears)
          },
          onKeyDown: onEnter
            ? (event: React.KeyboardEvent) => {
                // 한글 조합을 끝내는 Enter는 건너뜁니다.
                if (
                  event.key !== "Enter" ||
                  event.shiftKey ||
                  event.nativeEvent.isComposing ||
                  // Safari는 조합을 끝내는 Enter를 229로만 알립니다.
                  event.nativeEvent.keyCode === 229
                )
                  return
                event.preventDefault()
                onEnter()
              }
            : undefined,
          id,
          placeholder,
          "aria-invalid": !!error,
          "aria-required": required,
          "aria-describedby": error ? id + "-error" : undefined,
          className: cn(
            controlStyle,
            quiet && quietStyle,
            multiline && "max-h-56 min-h-10 resize-none leading-6",
            className
          ),
        }
        return (
          <Field data-invalid={!!error} className="min-w-0 gap-1.5">
            <FieldLabel
              htmlFor={id}
              className={cn(
                "gap-1 text-[13px] text-muted-foreground",
                hiddenLabel && "sr-only"
              )}
            >
              {label}
              {required && (
                <span aria-hidden className="text-primary">
                  *
                </span>
              )}
            </FieldLabel>
            {multiline ? (
              <Textarea {...props} />
            ) : (
              <Input type={type} {...props} />
            )}
            <FieldError id={id + "-error"} errors={[error]} />
          </Field>
        )
      }}
    />
  )
}

export function DateField({
  name,
  label,
  required = false,
  hiddenLabel = false,
  quiet = false,
}: {
  name: "writtenOn" | "meetingDate" | `tasks.${number}.due`
  label: string
  required?: boolean
  hiddenLabel?: boolean
  quiet?: boolean
}) {
  const { control, clearErrors } = useFormContext<MinutesFormValues>()
  const id = useId()
  const open = useBoolean()
  const focus = useBoolean()
  const flexible = name.startsWith("tasks.")
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState: { error } }) => {
        const date = z.iso.date().safeParse(field.value).success
          ? parseISO(field.value)
          : undefined
        const today = parseISO(koreaDate(new Date()))
        const shown = date ? formatDate(date, "yyyy. MM. dd.") : ""
        function select(value: string) {
          field.onChange(value)
          if (error) clearErrors(name)
          open.setFalse()
        }
        return (
          <Field className="min-w-0 gap-1.5" data-invalid={!!error}>
            <FieldLabel
              htmlFor={id}
              className={cn(
                "gap-1 text-[13px] text-muted-foreground",
                hiddenLabel && "sr-only"
              )}
            >
              {label}
              {required && (
                <span className="text-primary" aria-hidden>
                  *
                </span>
              )}
            </FieldLabel>
            <div className="relative">
              {flexible && (
                <Input
                  {...field}
                  // 입력하는 동안에는 저장 값을 그대로 보여 고칠 수 있게 합니다.
                  value={focus.value || !shown ? field.value : shown}
                  onFocus={focus.setTrue}
                  onBlur={() => {
                    focus.setFalse()
                    field.onBlur()
                  }}
                  id={id}
                  placeholder="기한 미정"
                  className={cn(controlStyle, quiet && quietStyle, "pr-10")}
                />
              )}
              <Popover open={open.value} onOpenChange={open.setValue}>
                <PopoverTrigger
                  id={flexible ? undefined : id}
                  aria-label={
                    flexible
                      ? label + " 달력"
                      : `${label} ${shown || "선택 안 됨"}`
                  }
                  ref={flexible ? undefined : field.ref}
                  aria-invalid={!!error}
                  aria-describedby={error ? id + "-error" : undefined}
                  render={
                    <Button
                      type="button"
                      variant={flexible ? "ghost" : "outline"}
                      className={
                        flexible
                          ? "absolute top-0 right-0 size-10 text-muted-foreground"
                          : cn(
                              controlStyle,
                              "h-10 w-full justify-start gap-2 px-2.5 font-normal tabular-nums",
                              !date && "text-muted-foreground"
                            )
                      }
                    />
                  }
                >
                  <CalendarDays
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  {!flexible && (shown || "날짜 선택")}
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-auto rounded-xl p-1.5"
                >
                  <Calendar
                    mode="single"
                    locale={ko}
                    selected={date}
                    today={today}
                    defaultMonth={date ?? today}
                    className="[--cell-size:2.25rem]"
                    onSelect={(day) =>
                      select(day ? format(day, "yyyy-MM-dd") : "")
                    }
                  />
                  <div className="flex justify-between border-t pt-1">
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => select("")}
                    >
                      <X aria-hidden />
                      지우기
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="text-primary"
                      onClick={() => select(koreaDate(new Date()))}
                    >
                      오늘
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <FieldError id={id + "-error"} errors={[error]} />
          </Field>
        )
      }}
    />
  )
}
