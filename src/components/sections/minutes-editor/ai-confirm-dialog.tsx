import { useState } from "react"
import { ShieldAlert, Sparkles, SquareTerminal } from "lucide-react"
import { useFormContext } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogContent,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog"
import { formatNumber } from "@/lib/format"
import {
  minutesMemoLimit,
  type MinutesFormValues,
} from "@/lib/validations/minutes"

export function AiConfirmDialog({
  onClose,
  onPreview,
}: {
  onClose: () => void
  onPreview: () => void
}) {
  const { getValues } = useFormContext<MinutesFormValues>()
  const memo = getValues("memo")
  const count = Array.from(memo).length
  const [checked, setChecked] = useState(false)
  const error = !memo.trim()
    ? "먼저 회의 메모를 입력하거나 전사본을 붙여넣어 주세요."
    : count > minutesMemoLimit
      ? "회의 메모를 150,000자 이내로 줄여 주세요."
      : null
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto rounded-2xl p-6 sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">
            AI에 보낼 내용 확인
          </DialogTitle>
          <DialogDescription className="leading-6">
            예시 초안만 표시하며 입력한 내용은 전송되지 않습니다.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 border-y py-3">
          <SquareTerminal aria-hidden className="size-5 text-primary" />
          <strong>Codex</strong>
          <span className="ml-auto text-sm text-muted-foreground">
            기본 서비스 · 연결 준비 중
          </span>
        </div>
        <div>
          <div className="mb-2 flex justify-between">
            <strong>회의 메모 전문</strong>
            <span className="text-muted-foreground tabular-nums">
              {formatNumber(count)}자
            </span>
          </div>
          {error ? (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          ) : (
            <div
              tabIndex={0}
              aria-label="보낼 회의 메모"
              className="max-h-44 overflow-y-auto rounded-xl border bg-muted/40 p-3 leading-6 [overflow-wrap:anywhere] whitespace-pre-wrap"
            >
              {memo}
            </div>
          )}
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-warning p-3.5 leading-6 break-keep text-warning-foreground">
          <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            실제 연결 시 메모에 적힌{" "}
            <strong>고객사명과 이름이 그대로 전달됩니다.</strong> 기밀 정보는
            입력하지 마세요.
          </p>
        </div>
        {!error && (
          <label className="flex cursor-pointer items-center gap-2.5">
            <Checkbox checked={checked} onCheckedChange={setChecked} />
            전송 범위와 주의사항을 확인했습니다.
          </label>
        )}
        <div className="flex justify-end gap-2">
          <DialogClose render={<Button variant="outline" size="lg" />}>
            {error ? "메모로 돌아가기" : "취소"}
          </DialogClose>
          {!error && (
            <Button size="lg" disabled={!checked} onClick={onPreview}>
              <Sparkles aria-hidden />
              예시 초안 보기
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
