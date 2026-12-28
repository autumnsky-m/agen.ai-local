import { ChevronDown, TriangleAlert } from "lucide-react"
import { useFormContext, useWatch } from "react-hook-form"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import {
  publicChanged,
  publicMinutes,
  type PublicMinutes,
} from "@/lib/minutes/public"
import { previewStates, type DraftState } from "./draft-preview"

export function PreviewStatus({
  dirty,
  select,
}: {
  dirty: boolean
  select: (state: DraftState) => void
}) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span>AI 초안은 예시입니다. 메모는 전송되지 않습니다.</span>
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
            AI 예시 보기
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

// 메모·회의명 등 내부 항목을 고친 경우 공유본 변경으로 표시하지 않습니다.
export function SharingStatus({
  shared,
  stopped,
  busy,
  onShare,
}: {
  shared?: PublicMinutes
  stopped: boolean
  busy: boolean
  onShare: () => void
}) {
  const { control } = useFormContext<MinutesFormValues>()
  // 공유본만 교체해도 바로 비교되도록 폼 구독과 비교를 분리합니다.
  const current = useWatch({ control, compute: publicMinutes })
  const changed = shared && publicChanged(current, shared)
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground"
    >
      {!shared ? (
        <>
          <strong>{stopped ? "공유 중지됨" : "공유 만료됨"}</strong>이전 링크는
          닫혔습니다. 다시 공유하면 새 링크가 발급됩니다.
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
      <Button
        variant="outline"
        className="ml-auto"
        disabled={busy}
        onClick={onShare}
        aria-haspopup="dialog"
      >
        {!shared ? "다시 공유" : changed ? "공유 내용 업데이트" : "공유 관리"}
      </Button>
    </div>
  )
}
