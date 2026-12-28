import { FileText, LoaderCircle, Upload } from "lucide-react"
import { useRef, useState } from "react"
import { useFormContext } from "react-hook-form"
import { toast } from "sonner"
import { useTimeout, useUnmount } from "usehooks-ts"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { formatNumber } from "@/lib/format"
import {
  prepareMemo,
  transcriptErrors,
  type TranscriptResult,
} from "@/lib/minutes/transcript"
import type { MinutesFormValues } from "@/lib/validations/minutes"

type ImportState =
  | { stage: "reading" }
  | { stage: "error"; message: string }
  | { stage: "choose"; name: string; text: string; appendError?: string }

export function TranscriptImport() {
  const { getValues, setValue, clearErrors } =
    useFormContext<MinutesFormValues>()
  const input = useRef<HTMLInputElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const reader = useRef<Worker | null>(null)
  const [state, setState] = useState<ImportState | null>(null)

  function stop() {
    reader.current?.terminate()
    reader.current = null
  }
  useUnmount(stop)
  useTimeout(() => fail("timeout"), state?.stage === "reading" ? 20_000 : null)

  function fail(error: keyof typeof transcriptErrors) {
    stop()
    setState({ stage: "error", message: transcriptErrors[error] })
  }

  function apply(text: string, mode: "append" | "replace") {
    const result = prepareMemo(getValues(), text, mode)
    if ("error" in result) return fail(result.error)
    setValue("memo", result.text, { shouldDirty: true, shouldTouch: true })
    clearErrors("memo")
    setState(null)
    toast.success("회의 메모에 전사본을 반영했습니다.")
  }

  function read(file: File) {
    if (reader.current) return
    setState({ stage: "reading" })
    try {
      const worker = new Worker(
        new URL("../../../lib/minutes/transcript.worker.ts", import.meta.url)
      )
      reader.current = worker
      worker.onerror = worker.onmessageerror = () => {
        if (reader.current === worker) fail("read")
      }
      worker.onmessage = ({ data }: MessageEvent<TranscriptResult>) => {
        if (reader.current !== worker) return
        stop()
        if ("error" in data) return fail(data.error)
        const values = getValues()
        if (!values.memo) return apply(data.text, "replace")
        const replace = prepareMemo(values, data.text, "replace")
        if ("error" in replace) return fail(replace.error)
        const append = prepareMemo(values, data.text, "append")
        setState({
          stage: "choose",
          name: file.name,
          text: data.text,
          appendError:
            "error" in append ? transcriptErrors[append.error] : undefined,
        })
      }
      worker.postMessage(file)
    } catch {
      fail("read")
    }
  }

  return (
    <>
      <Button
        ref={trigger}
        type="button"
        size="sm"
        variant="outline"
        className="h-9 px-3"
        aria-describedby="transcript-formats"
        onClick={() => input.current?.click()}
      >
        <Upload aria-hidden />
        전사본 올리기
      </Button>
      <input
        hidden
        ref={input}
        type="file"
        accept=".txt,.srt,.docx"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ""
          if (file) read(file)
        }}
      />
      {state && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) {
              stop()
              setState(null)
            }
          }}
        >
          <DialogContent
            finalFocus={trigger}
            showCloseButton={false}
            className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto rounded-2xl p-5 sm:max-w-md sm:p-6"
          >
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                {state.stage === "reading" && (
                  <LoaderCircle
                    aria-hidden
                    className="size-5 animate-spin text-primary"
                  />
                )}
                {state.stage === "reading"
                  ? "전사본을 읽고 있습니다"
                  : state.stage === "error"
                    ? "전사본을 불러오지 못했습니다"
                    : "회의 메모에 전사본 넣기"}
              </DialogTitle>
              <DialogDescription className="leading-6 break-keep">
                {state.stage === "reading"
                  ? "이 기기에서 파일을 읽고 글자만 가져옵니다."
                  : state.stage === "error"
                    ? state.message
                    : "이어 붙이면 기존 메모 아래에 추가됩니다. 바꾸면 기존 메모가 전사본으로 대체됩니다."}
              </DialogDescription>
            </DialogHeader>
            {state.stage === "choose" && (
              <div className="min-w-0 rounded-xl border bg-muted/40">
                <div className="flex items-center gap-2 border-b px-3.5 py-3">
                  <FileText
                    className="size-4 shrink-0 text-primary"
                    aria-hidden
                  />
                  <span className="truncate font-semibold" title={state.name}>
                    {state.name}
                  </span>
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">
                    {formatNumber(Array.from(state.text).length)}자
                  </span>
                </div>
                <div className="my-3 line-clamp-4 px-3.5 leading-6 [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {state.text.slice(0, 500)}
                </div>
              </div>
            )}
            {state.stage === "choose" && state.appendError && (
              <p
                role="alert"
                className="rounded-xl bg-warning p-3 leading-6 break-keep text-warning-foreground"
              >
                이어 붙일 수 없습니다. {state.appendError}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <DialogClose
                render={
                  <Button type="button" variant="outline" className="h-10" />
                }
              >
                {state.stage === "error" ? "확인" : "취소"}
              </DialogClose>
              {state.stage === "choose" && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10"
                    onClick={() => apply(state.text, "replace")}
                  >
                    바꾸기
                  </Button>
                  <Button
                    type="button"
                    className="h-10"
                    disabled={!!state.appendError}
                    onClick={() => apply(state.text, "append")}
                  >
                    이어 붙이기
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
