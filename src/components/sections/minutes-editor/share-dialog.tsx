import { useState } from "react"
import { Clock3, Globe2, Link2, Link2Off, Share2 } from "lucide-react"
import { useFormContext } from "react-hook-form"

import { MinutesDocument } from "@/components/sections/shared-minutes/minutes-document"
import { toast } from "sonner"
import { useCopyDocumentLink } from "@/hooks/use-copy-document-link"
import type { MinutesEditorData } from "@/lib/minutes-store/rows"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { formatKoreaDateTime } from "@/lib/format"
import { publicChanged, publicMinutes } from "@/lib/minutes/public"
import {
  minutesFormSchema,
  type MinutesFormValues,
} from "@/lib/validations/minutes"

export function ShareDialog({
  share,
  reshare,
  notice,
  onChange,
  onCheck,
  onClose,
  busy,
  stale,
}: {
  share: MinutesEditorData["share"]
  reshare: boolean
  notice: string
  onChange: (values: MinutesFormValues | null) => Promise<string | undefined>
  onCheck: () => Promise<boolean | null>
  onClose: () => void
  busy: boolean
  stale: boolean
}) {
  const copy = useCopyDocumentLink()
  const [copyResult, setCopyResult] = useState<
    "copied" | "unknown" | "denied" | null
  >(null)
  const [copying, setCopying] = useState(false)
  const pending = busy || copying
  const { getValues } = useFormContext<MinutesFormValues>()
  // 대화상자를 열었을 때 확인한 내용만 사용합니다.
  const [form] = useState(() => structuredClone(getValues()))
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState("")
  const [view, setView] = useState("next")
  const active = !!share
  const current = publicMinutes(form)
  const changed = active && publicChanged(current, share.public)

  async function confirm() {
    if (pending) return
    setCopyResult(null)
    if (!stopping) {
      const parsed = minutesFormSchema.safeParse(form)
      if (!parsed.success) {
        setError(parsed.error.issues[0].message)
        return
      }
    }
    setError("")
    const message = await onChange(stopping ? null : form)
    if (message) setError(message)
    else if (stopping) onClose()
  }

  async function copyLink() {
    if (!share || pending) return
    setCopyResult(null)
    setCopying(true)
    setError("")
    try {
      const result = await copy(`/m/${share.token}`, onCheck)
      if (result === "closed")
        toast.error(
          "공유 상태가 바뀌어 복사하지 않았습니다. 현재 공유본을 확인해 주세요.",
          { position: "top-center" }
        )
      else setCopyResult(result)
    } finally {
      setCopying(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        aria-busy={pending}
        className="max-h-[92dvh] grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl"
      >
        <DialogHeader className="gap-2 border-b p-4 text-left sm:px-6 sm:py-5">
          <DialogTitle className="flex items-center gap-2 pr-6 text-lg font-bold">
            {stopping
              ? "공유를 중지할까요?"
              : active
                ? "공유 관리"
                : "회의록 공유"}
          </DialogTitle>
          <DialogDescription className="leading-5 break-keep">
            {stopping
              ? "기존 링크로는 회의록과 PDF를 열 수 없습니다. 다시 공유하면 새 링크가 발급됩니다."
              : "링크가 있으면 로그인 없이 아래 내용과 PDF를 볼 수 있습니다."}
          </DialogDescription>
        </DialogHeader>
        <div
          className="overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
          hidden={stopping}
          tabIndex={0}
          aria-label="공유할 내용"
        >
          {!stopping && (
            <>
              <div className="mb-5 grid gap-2 rounded-xl bg-accent/70 p-3.5 text-[13px] leading-5 break-keep text-accent-foreground">
                <p className="flex items-start gap-2">
                  <Clock3 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  {active ? (
                    <span>
                      <strong>
                        {formatKoreaDateTime(share.expiresAt)} 만료
                      </strong>{" "}
                      (한국 시간){" "}
                      <span className="block sm:inline">
                        업데이트해도 링크와 만료 시각이 유지됩니다.
                      </span>
                    </span>
                  ) : (
                    <span>
                      {reshare && "이전 링크는 닫힌 채로 유지됩니다. "}
                      <strong>
                        {reshare ? "새 링크로 공유한 뒤" : "처음 공유한 뒤"}{" "}
                        30일간
                      </strong>{" "}
                      열람 가능합니다.
                    </span>
                  )}
                </p>
                <p className="flex items-start gap-2">
                  <Globe2 className="mt-0.5 size-4 shrink-0" aria-hidden />
                  회의명, 프로젝트, 회의 메모, AI 기록과 업무 진행 상태는
                  공개되지 않습니다.
                </p>
              </div>
              {changed ? (
                <Tabs value={view} onValueChange={setView} className="gap-4">
                  <TabsList
                    aria-label="공유 내용 비교"
                    className="w-full group-data-horizontal/tabs:h-10"
                  >
                    <TabsTrigger value="next">업데이트할 내용</TabsTrigger>
                    <TabsTrigger value="current">현재 공유본</TabsTrigger>
                  </TabsList>
                  <TabsContent value="next">
                    <MinutesDocument data={current} />
                  </TabsContent>
                  <TabsContent value="current">
                    <MinutesDocument data={share.public} />
                  </TabsContent>
                </Tabs>
              ) : (
                <MinutesDocument data={active ? share.public : current} />
              )}
            </>
          )}
        </div>
        <div className="row-start-3 grid gap-2 border-t bg-card p-4 sm:px-6">
          {active &&
            !stopping &&
            !error &&
            (copyResult === "copied" ||
              (!copyResult && !stale && !changed && notice)) && (
              <p
                role="status"
                className="text-sm font-medium break-keep text-success-foreground"
              >
                {copyResult === "copied"
                  ? "회의록 링크를 복사했습니다."
                  : notice}
              </p>
            )}
          {!stopping && stale && (
            <p role="alert" className="text-sm text-destructive">
              원본이 변경되었거나 이동했습니다. 현재 입력은 새 회의록으로 저장한
              뒤 공유해 주세요.
            </p>
          )}
          {error && (!stale || stopping) && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {copyResult && copyResult !== "copied" && (
            <p role="alert" className="text-sm text-destructive">
              {copyResult === "unknown"
                ? "링크를 확인하지 못해 복사하지 않았습니다. 다시 시도해 주세요."
                : "복사하지 못했습니다. 브라우저의 클립보드 권한을 확인해 주세요."}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {active && !stopping && (
              <div className="mr-auto flex flex-wrap gap-1">
                <Button
                  variant="outline"
                  className="h-10 max-[370px]:px-2"
                  disabled={pending}
                  onClick={copyLink}
                >
                  <Link2 aria-hidden className="max-[370px]:hidden" />
                  {copying ? "확인 중…" : "링크 복사"}
                </Button>
                <Button
                  variant="ghost"
                  className="h-10 text-destructive max-[370px]:px-2"
                  disabled={pending}
                  onClick={() => {
                    setError("")
                    setCopyResult(null)
                    setStopping(true)
                  }}
                >
                  <Link2Off aria-hidden className="max-[370px]:hidden" />
                  공유 중지
                </Button>
              </div>
            )}
            {stopping ? (
              <Button
                variant="outline"
                size="lg"
                disabled={pending}
                onClick={() => {
                  setError("")
                  setStopping(false)
                }}
              >
                취소
              </Button>
            ) : (
              <DialogClose
                render={
                  <Button disabled={pending} variant="outline" size="lg" />
                }
              >
                닫기
              </DialogClose>
            )}
            {stopping ? (
              <Button
                size="lg"
                variant="destructive"
                disabled={pending}
                onClick={confirm}
              >
                {busy ? "중지 중…" : "공유 중지"}
              </Button>
            ) : (
              (!active || changed) && (
                <Button
                  size="lg"
                  disabled={pending || stale || view === "current"}
                  onClick={confirm}
                >
                  <Share2 aria-hidden />
                  {busy
                    ? "저장 중…"
                    : active
                      ? "저장 후 업데이트"
                      : "저장 후 공유"}
                </Button>
              )
            )}
          </div>
          {active && changed && !stopping && (
            <p className="text-right text-xs leading-5 break-keep text-muted-foreground">
              복사한 링크에는 업데이트 전까지 현재 공유본이 표시됩니다.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
