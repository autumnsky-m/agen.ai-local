"use client"

import { useRef, useState, type CSSProperties, type RefObject } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { toast } from "sonner"
import { useResizeObserver, useTimeout } from "usehooks-ts"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import { useMinutesSave } from "@/hooks/use-minutes-save"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useIsMobile } from "@/hooks/use-mobile"
import { useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { errorField } from "@/lib/minutes/errors"
import type { MinutesEditorData } from "@/lib/minutes-store/rows"
import {
  minutesFormSchema,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

import { EditorHeader } from "./editor-header"
import { AiConfirmDialog } from "./ai-confirm-dialog"
import { ShareDialog } from "./share-dialog"
import { DraftPreview, type DraftState, previewStates } from "./draft-preview"
import { PreviewStatus, SaveFailed, SharingStatus } from "./preview-status"
import { FollowUpTasks } from "./follow-up-tasks"
import { MeetingTopics } from "./meeting-topics"
import { MeetingRemarks, MeetingResults } from "./meeting-results"
import { MeetingInfo } from "./meeting-info"
import { MeetingMemo } from "./meeting-memo"
import { PreviewDialog, type EditorNotice } from "./preview-dialog"

export function MinutesEditor({
  row,
  projects,
}: {
  row: MinutesEditorData
  projects: string[]
}) {
  const form = useForm<MinutesFormValues>({ defaultValues: row.values })
  const { memberId } = useQuotePreviews()
  const {
    busy,
    stale,
    failed,
    generation,
    save,
    changeStatus,
    share,
    status,
    stopped,
    changeShare,
    refreshShare,
    recovery,
    restore,
    discard,
    storageUnavailable,
  } = useMinutesSave(form, row, memberId)
  const { isDirty, errors } = useFormState({ control: form.control })
  useUnsavedGuard(isDirty)
  const [notice, notify] = useState<EditorNotice | null>(null)
  const [dialog, setDialog] = useState<"share" | "ai" | null>(null)
  const [shareNotice, setShareNotice] = useState("")
  const [draft, setDraft] = useState<DraftState>("idle")
  const [tab, setTab] = useState("memo")
  const mobile = useIsMobile()
  const root = useRef<HTMLDivElement>(null)
  const header = useRef<HTMLDivElement>(null)
  // 저장 실패 안내가 뜨면 머리글이 높아지므로, 그 아래 고정하는 곳에 높이를 알립니다.
  const { height: headerHeight = 0 } = useResizeObserver({
    ref: header as RefObject<HTMLDivElement>,
    box: "border-box",
  })
  const invalid = useRef(false)
  useTimeout(() => setDraft("ready"), draft === "busy" ? 3000 : null)
  function generate() {
    if (!mobile) setDialog("ai")
  }
  function openShare() {
    if (busy) return
    toast.dismiss("minutes-save")
    setShareNotice("")
    setDialog("share")
  }
  function show(next: EditorNotice) {
    invalid.current = !!next.issues
    notify(next)
  }
  // 입력 확인 팝업을 닫으면 화면에서 가장 위에 있는 잘못된 칸으로 갑니다.
  function focusAfterNotice() {
    const field =
      invalid.current &&
      root.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
    if (!field) return true
    field.scrollIntoView({ block: "center" })
    return field
  }
  function check() {
    form.clearErrors()
    const result = minutesFormSchema.safeParse(form.getValues())
    if (!result.success) {
      const issues = new Set<string>()
      for (const issue of result.error.issues) {
        const name = errorField(issue.path)
        if (name) form.setError(name, { message: issue.message })
        issues.add(issue.message)
      }
      show({
        title: "입력 내용을 확인해 주세요",
        description: "작성한 내용은 그대로 유지됩니다.",
        issues: [...issues],
      })
      return
    }
    void save(result.data, stale)
  }

  const memo = (
    <MeetingMemo
      busy={draft === "busy"}
      offline={draft === "offline"}
      onGenerate={generate}
    />
  )
  // 생성 전에는 초안 카드를 두지 않고 메모를 넓게 씁니다.
  const preview = process.env.NODE_ENV === "development" &&
    draft !== "idle" && <DraftPreview state={draft} generate={generate} />

  return (
    <FormProvider {...form}>
      {recovery && (
        <div
          role="alert"
          className="mx-4 mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-primary/20 bg-accent p-4 text-sm text-accent-foreground"
        >
          <div className="min-w-0 flex-1 basis-64 leading-6 break-keep">
            <strong>저장하지 않은 회의록이 이 브라우저에 남아 있습니다.</strong>
            <p>
              {recovery.stale
                ? "저장본이 바뀌었습니다. 불러온 내용은 새 회의록으로만 저장할 수 있습니다."
                : "불러오면 마지막으로 입력한 내용부터 이어서 작성합니다."}
            </p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={discard}>
            버리기
          </Button>
          <Button type="button" size="sm" onClick={restore}>
            불러오기
          </Button>
        </div>
      )}
      <div
        ref={root}
        inert={busy === "save" || !!recovery}
        aria-busy={!!busy}
        className="@container flex min-w-0 flex-1 flex-col max-md:[&>div>header]:items-start"
        style={{ "--editor-header": headerHeight + "px" } as CSSProperties}
      >
        {/* 좁은 화면에서는 제목 줄만 올라가고 단추 줄이 남습니다. */}
        <div
          ref={header}
          className="sticky -top-13 z-20 bg-card md:rounded-t-2xl @3xl:top-0"
        >
          <EditorHeader
            id={row.id}
            status={status}
            onShare={openShare}
            dirty={isDirty}
            busy={!!busy}
            copyOnly={stale}
            onCheck={check}
            notify={show}
          />
          {failed && !stale && <SaveFailed retry={check} />}
          {storageUnavailable && (
            <p
              role="alert"
              className="mx-4 my-2 rounded-xl bg-warning px-4 py-2 text-sm text-warning-foreground"
            >
              브라우저에 복구본을 저장하지 못했습니다. 입력 내용은 화면에 남아
              있습니다. 나가기 전에 저장해 주세요.
            </p>
          )}
          {stale && !recovery && (
            <div
              role="alert"
              className="mx-4 my-2 flex flex-wrap items-center gap-2 rounded-xl bg-warning px-4 py-2 text-sm text-warning-foreground"
            >
              <span>
                {failed
                  ? "새 회의록 저장에 실패했습니다. 입력 내용을 확인한 뒤 다시 시도해 주세요."
                  : "원본이 변경되었거나 이동했습니다. 현재 입력은 새 회의록으로 저장할 수 있습니다."}
              </span>
              <Button
                type="button"
                size="sm"
                className="ml-auto"
                disabled={!!busy}
                onClick={check}
              >
                새 회의록으로 저장
              </Button>
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 p-4 [--editor-sticky:calc(var(--editor-header)-3.25rem)] @3xl:[--editor-sticky:var(--editor-header)] @4xl:px-6 @4xl:pb-6">
          {process.env.NODE_ENV === "development" ? (
            <PreviewStatus dirty={isDirty} select={setDraft} />
          ) : (
            isDirty && (
              <p className="text-xs font-medium text-primary">
                저장하지 않은 변경 있음
              </p>
            )
          )}
          {process.env.NODE_ENV === "development" && (
            <p role="status" className="sr-only">
              {previewStates[draft]}
            </p>
          )}
          {(status !== "draft" || stopped) && (
            <SharingStatus
              shared={share?.public}
              stopped={stopped}
              busy={!!busy}
              onShare={openShare}
            />
          )}
          <MeetingInfo projects={projects} />
          {mobile && preview ? (
            <Tabs
              // 메모 한도를 넘기면 그 칸이 보이게 합니다.
              value={errors.memo ? "memo" : tab}
              onValueChange={setTab}
            >
              <TabsList className="w-full group-data-horizontal/tabs:h-10">
                <TabsTrigger value="memo">회의 메모</TabsTrigger>
                <TabsTrigger value="draft">AI 초안</TabsTrigger>
              </TabsList>
              <TabsContent value="memo" keepMounted className="text-base">
                {memo}
              </TabsContent>
              <TabsContent value="draft" keepMounted className="text-base">
                {preview}
              </TabsContent>
            </Tabs>
          ) : (
            <div
              className={cn(
                "grid min-w-0 gap-4",
                preview && "@4xl:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"
              )}
            >
              {memo}
              {preview}
            </div>
          )}
          <MeetingTopics key={generation} />
          <MeetingResults />
          <FollowUpTasks onStatus={changeStatus} pending={!!busy} />
          <MeetingRemarks />
        </div>
        {dialog === "share" && (
          <ShareDialog
            key={share?.updatedAt ?? status}
            share={share}
            reshare={stopped || status === "expired"}
            busy={!!busy}
            stale={stale}
            onCheck={refreshShare}
            notice={shareNotice}
            onChange={async (values) => {
              const error = await changeShare(values)
              if (!error && values)
                setShareNotice(
                  share
                    ? "공유 내용을 업데이트했습니다."
                    : "공유를 시작했습니다. 링크를 복사해 전달하세요."
                )
              return error
            }}
            onClose={() => setDialog(null)}
          />
        )}
        {process.env.NODE_ENV === "development" &&
          dialog === "ai" &&
          !mobile && (
            <AiConfirmDialog
              onClose={() => setDialog(null)}
              onPreview={() => {
                setDialog(null)
                setDraft("busy")
              }}
            />
          )}
        <PreviewDialog
          notice={notice}
          onClose={() => notify(null)}
          finalFocus={focusAfterNotice}
        />
      </div>
    </FormProvider>
  )
}
