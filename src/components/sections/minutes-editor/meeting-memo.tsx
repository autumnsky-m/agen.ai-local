import { NotebookPen, Sparkles } from "lucide-react"
import { Controller, useFormContext } from "react-hook-form"

import { Button } from "@/components/ui/button"
import { Field, FieldError } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { useIsMobile } from "@/hooks/use-mobile"
import { formatNumber } from "@/lib/format"
import {
  minutesMemoLimit,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

import { TranscriptImport } from "./transcript-import"
import { controlStyle, panel, SectionTitle } from "./fields"

export function MeetingMemo({
  onGenerate,
  busy,
  offline,
}: {
  onGenerate: () => void
  busy: boolean
  offline: boolean
}) {
  const { control, clearErrors } = useFormContext<MinutesFormValues>()
  const mobile = useIsMobile()
  return (
    <section
      aria-label="회의 메모"
      className={cn(panel, "flex flex-col gap-3")}
    >
      <SectionTitle icon={NotebookPen} action={<TranscriptImport />}>
        <label htmlFor="meeting-memo">회의 메모</label>
      </SectionTitle>
      <p
        id="transcript-formats"
        className="-mt-1 text-xs leading-5 break-keep text-muted-foreground"
      >
        TXT · SRT · DOCX · 최대 10MB{" "}
        <span className="ml-1 inline-block">파일에서 글자만 가져옵니다.</span>
      </p>
      <Controller
        name="memo"
        control={control}
        render={({ field, fieldState: { error } }) => {
          const count = Array.from(field.value).length
          const over = count > minutesMemoLimit
          return (
            <Field data-invalid={over} className="min-h-44 flex-1 gap-1.5">
              <Textarea
                id="meeting-memo"
                {...field}
                onChange={(event) => {
                  field.onChange(event)
                  if (error) clearErrors("memo")
                }}
                aria-invalid={over}
                aria-describedby="memo-length"
                placeholder="회의 중 메모한 내용이나 전사본을 붙여넣으세요."
                className={cn(
                  controlStyle,
                  "max-h-112 min-h-40 flex-1 resize-none p-3 leading-6"
                )}
              />
              <div
                id="memo-length"
                className="flex flex-wrap justify-between gap-1 text-xs"
              >
                <span className="text-muted-foreground">
                  공유 문서에는 표시되지 않습니다.
                </span>
                <span
                  className={cn(
                    "ml-auto tabular-nums",
                    !over && "text-muted-foreground"
                  )}
                >
                  {formatNumber(count)} / 150,000자
                </span>
              </div>
              {over && (
                <FieldError>
                  회의 메모는 150,000자까지 입력할 수 있습니다.
                </FieldError>
              )}
            </Field>
          )
        }}
      />
      {process.env.NODE_ENV === "development" && (
        <Button
          type="button"
          size="lg"
          className="w-full font-semibold"
          disabled={mobile || busy || offline}
          onClick={onGenerate}
        >
          <Sparkles aria-hidden />
          {busy
            ? "초안 생성 중"
            : mobile
              ? "AI 회의록 생성은 PC에서 가능합니다"
              : "AI 회의록 생성"}
        </Button>
      )}
    </section>
  )
}
