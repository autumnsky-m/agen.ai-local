import { ChevronDown, Info, TriangleAlert } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { previewStates, type DraftState } from "./draft-preview"

export function PreviewStatus({
  dirty,
  select,
}: {
  dirty: boolean
  select: (state: DraftState | "saveError") => void
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Info aria-hidden className="size-4" />
          예시 화면 · 실제로 저장되지 않습니다.
        </span>
        {dirty && (
          <span className="font-medium text-primary">
            저장하지 않은 변경 있음
          </span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="ml-auto h-8 gap-1 text-xs font-medium"
              />
            }
          >
            상태 보기
            <ChevronDown aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
            {(Object.keys(previewStates) as DraftState[]).map((state) => (
              <DropdownMenuItem
                key={state}
                className="min-h-10"
                onClick={() => select(state)}
              >
                {previewStates[state]}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="min-h-10"
              onClick={() => select("saveError")}
            >
              저장 실패
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </>
  )
}

export function SaveFailed({ retry }: { retry: () => void }) {
  return (
    <div
      role="alert"
      className="mx-4 my-2 flex flex-wrap items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-2 text-sm @4xl:mx-6"
    >
      <TriangleAlert className="size-4 text-destructive" aria-hidden />
      <strong>저장 실패</strong>
      <span>입력한 내용은 이 화면에 남아 있습니다.</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="ml-auto"
        onClick={retry}
      >
        다시 시도
      </Button>
    </div>
  )
}

function sharedFields(form: MinutesFormValues) {
  const {
    meetingDate,
    startTime,
    endTime,
    location,
    agenda,
    author,
    writtenOn,
    attendees,
    topics,
    tasks,
    decisions,
    unresolved,
    nextAgenda,
    remarks,
  } = form
  return JSON.stringify([
    meetingDate,
    startTime,
    endTime,
    location,
    agenda,
    author,
    writtenOn,
    attendees,
    topics,
    tasks.map(({ content, assignee, due }) => [content, assignee, due]),
    decisions,
    unresolved,
    nextAgenda,
    remarks,
  ])
}

// 메모·회의명 등 내부 항목을 고친 경우 공유본 변경으로 표시하지 않습니다.
export function SharingStatus({
  initial,
  expired,
}: {
  initial: MinutesFormValues
  expired: boolean
}) {
  const { control } = useFormContext<MinutesFormValues>()
  const changed = useWatch({
    control,
    compute: (form: MinutesFormValues) =>
      sharedFields(form) !== sharedFields(initial),
    disabled: expired,
  })
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground"
    >
      {expired ? (
        <>
          <strong>공유 만료됨</strong>이전 링크는 닫혔습니다. 다시 공유하면 새
          링크가 발급됩니다.
        </>
      ) : changed ? (
        <>
          <strong>공유 후 수정됨</strong>변경 사항을 공개하려면 공유 내용을
          업데이트해 주세요.
        </>
      ) : (
        <>
          <strong>공유 중</strong>저장만 하면 공유한 내용은 바뀌지 않습니다.
        </>
      )}
    </div>
  )
}
