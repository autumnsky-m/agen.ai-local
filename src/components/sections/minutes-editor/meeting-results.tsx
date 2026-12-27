import { CalendarClock, CircleCheckBig, CircleHelp, Info } from "lucide-react"
import { useFieldArray, useFormContext, useWatch } from "react-hook-form"

import { useIsMobile } from "@/hooks/use-mobile"
import type { MinutesFormValues } from "@/lib/validations/minutes"

import { panel, SectionTitle, TextField } from "./fields"
import { AddButton, RemoveButton } from "./list-controls"

function EnterHint() {
  return (
    <p className="text-xs text-muted-foreground max-md:hidden">
      Enter로 다음 항목, Shift+Enter로 줄바꿈
    </p>
  )
}

export function MeetingResults() {
  const { control, setValue, setFocus, getValues, clearErrors } =
    useFormContext<MinutesFormValues>()
  const decisions = useWatch({ control, name: "decisions" })
  const { fields, append, insert, remove } = useFieldArray({
    control,
    name: "unresolved",
  })
  // 휴대폰에는 Shift가 없어 Enter를 줄바꿈으로 둡니다.
  const mobile = useIsMobile()
  function change(lines: string[]) {
    clearErrors("decisions")
    setValue("decisions", lines, { shouldDirty: true })
  }
  function addDecision(index: number) {
    change(decisions.toSpliced(index, 0, ""))
    requestAnimationFrame(() => setFocus(`decisions.${index}`))
  }
  return (
    <div className="grid min-w-0 gap-4 @4xl:grid-cols-2">
      <section aria-label="주요 결정사항" className={panel + " space-y-3"}>
        <SectionTitle
          icon={CircleCheckBig}
          action={
            <AddButton
              label="결정 추가"
              onClick={() => addDecision(decisions.length)}
            />
          }
        >
          주요 결정사항
        </SectionTitle>
        {decisions.map((_, i) => (
          <div className="flex items-start gap-2" key={i}>
            <span className="pt-2 text-sm font-semibold text-primary">
              {i + 1}.
            </span>
            <TextField
              name={`decisions.${i}`}
              multiline
              quiet
              hiddenLabel
              label={`결정사항 ${i + 1}`}
              placeholder="결정한 내용"
              className="py-[7px]"
              onEnter={
                mobile
                  ? undefined
                  : () => {
                      if (getValues(`decisions.${i}`).trim()) addDecision(i + 1)
                    }
              }
            />
            <RemoveButton
              label={`결정사항 ${i + 1}`}
              onClick={() =>
                change(decisions.filter((_, index) => index !== i))
              }
            />
          </div>
        ))}
        {decisions.length ? (
          <EnterHint />
        ) : (
          <p className="text-sm text-muted-foreground">
            회의에서 결정한 내용을 하나씩 추가하세요.
          </p>
        )}
      </section>
      <section aria-label="미결정 사안" className={panel + " space-y-3"}>
        <SectionTitle
          icon={CircleHelp}
          action={
            <AddButton
              label="사안 추가"
              onClick={() => append({ issue: "", reason: "" })}
            />
          }
        >
          미결정 사안
        </SectionTitle>
        {fields.map((field, i) => {
          const next = mobile
            ? undefined
            : () => {
                if (getValues(`unresolved.${i}.issue`).trim())
                  insert(
                    i + 1,
                    { issue: "", reason: "" },
                    { focusName: `unresolved.${i + 1}.issue` }
                  )
              }
          return (
            <div key={field.id} className="flex items-start gap-2">
              <div className="grid min-w-0 flex-1 gap-2 @5xl:grid-cols-2">
                <TextField
                  name={`unresolved.${i}.issue`}
                  multiline
                  quiet
                  hiddenLabel
                  label={`미결정 사안 ${i + 1}`}
                  placeholder="미결정 사안"
                  className="py-[7px]"
                  onEnter={next}
                />
                <TextField
                  name={`unresolved.${i}.reason`}
                  multiline
                  quiet
                  hiddenLabel
                  label={`보류 사유 ${i + 1}`}
                  placeholder="보류 사유"
                  alsoClears={`unresolved.${i}.issue`}
                  className="py-[7px]"
                  onEnter={next}
                />
              </div>
              <RemoveButton
                label={`미결정 사안 ${i + 1}`}
                onClick={() => remove(i)}
              />
            </div>
          )
        })}
        {fields.length ? (
          <EnterHint />
        ) : (
          <p className="text-sm text-muted-foreground">
            결정하지 못한 사안과 이유를 함께 기록하세요.
          </p>
        )}
      </section>
    </div>
  )
}

export function MeetingRemarks() {
  return (
    <div className="grid min-w-0 gap-4 @4xl:grid-cols-2">
      <section aria-label="다음 회의 안건" className={panel + " space-y-3"}>
        <SectionTitle icon={CalendarClock}>다음 회의 안건</SectionTitle>
        <TextField
          name="nextAgenda"
          multiline
          hiddenLabel
          label="다음 회의 안건"
          placeholder="다음에 논의할 내용"
          className="min-h-20"
        />
      </section>
      <section aria-label="특이사항" className={panel + " space-y-3"}>
        <SectionTitle icon={Info}>특이사항</SectionTitle>
        <TextField
          name="remarks"
          multiline
          hiddenLabel
          label="특이사항"
          placeholder="추가로 전달할 내용"
          className="min-h-20"
        />
      </section>
    </div>
  )
}
