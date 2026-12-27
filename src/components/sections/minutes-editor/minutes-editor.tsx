"use client"

import Link from "next/link"
import { useRef, useState, type CSSProperties, type RefObject } from "react"
import { FormProvider, useForm, useFormState } from "react-hook-form"
import { useResizeObserver, useTimeout } from "usehooks-ts"

import { EmptyState } from "@/components/common/empty-state"
import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { buttonVariants } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useIsMobile } from "@/hooks/use-mobile"
import { guardNavigation, useUnsavedGuard } from "@/hooks/use-unsaved-guard"
import { errorField } from "@/lib/minutes/errors"
import type { MinutesPreview } from "@/lib/minutes/examples"
import {
  minutesDraftSchema,
  minutesFormSchema,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

import { EditorHeader } from "./editor-header"
import {
  DraftPreview,
  initialDraft,
  previewStates,
  type DraftState,
} from "./draft-preview"
import { PreviewStatus, SaveFailed, SharingStatus } from "./preview-status"
import { FollowUpTasks } from "./follow-up-tasks"
import { MeetingTopics } from "./meeting-topics"
import { MeetingRemarks, MeetingResults } from "./meeting-results"
import { MeetingInfo } from "./meeting-info"
import { MeetingMemo } from "./meeting-memo"
import { PreviewDialog, type EditorNotice } from "./preview-dialog"

export function MinutesEditor({ id }: { id: string }) {
  const { rows } = useMinutesPreviews()
  const row = rows.find((item) => item.id === id)
  if (!row)
    return (
      <div className="m-auto p-5">
        <EmptyState
          title="예시 회의록을 찾을 수 없습니다"
          description="새로고침하면 새로 만든 예시 초안이 초기화됩니다."
          action={
            <Link
              href="/minutes"
              onNavigate={guardNavigation}
              className={buttonVariants({ variant: "outline" })}
            >
              회의록 목록으로
            </Link>
          }
        />
      </div>
    )
  const projects = Array.from(
    new Set(rows.map((item) => item.project).filter(Boolean))
  )
  return <Editor key={id} row={row} projects={projects} />
}

function Editor({
  row,
  projects,
}: {
  row: MinutesPreview
  projects: string[]
}) {
  const [initial] = useState(() => minutesDraftSchema.strip().parse(row))
  const form = useForm<MinutesFormValues>({ defaultValues: initial })
  const { isDirty, errors } = useFormState({ control: form.control })
  useUnsavedGuard(isDirty)
  const [notice, notify] = useState<EditorNotice | null>(null)
  const [draft, setDraft] = useState(() => initialDraft(row.id))
  const [failed, setFailed] = useState(false)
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
  function select(state: DraftState | "saveError") {
    setFailed(state === "saveError")
    if (state !== "saveError") setDraft(state)
  }
  function generate() {
    select("busy")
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
    setFailed(false)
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
    show({
      title: "입력 확인 완료",
      description:
        "예시 화면에서는 실제로 저장되지 않습니다. 이 화면을 나가면 수정 내용이 사라집니다.",
    })
  }

  const memo = (
    <MeetingMemo
      busy={draft === "busy"}
      offline={draft === "offline"}
      onGenerate={generate}
    />
  )
  // 생성 전에는 초안 카드를 두지 않고 메모를 넓게 씁니다.
  const preview = draft !== "idle" && (
    <DraftPreview state={draft} generate={generate} />
  )

  return (
    <FormProvider {...form}>
      <div
        ref={root}
        className="@container flex min-w-0 flex-1 flex-col max-md:[&>div>header]:items-start"
        style={{ "--editor-header": headerHeight + "px" } as CSSProperties}
      >
        {/* 좁은 화면에서는 제목 줄만 올라가고 단추 줄이 남습니다. */}
        <div
          ref={header}
          className="sticky -top-13 z-20 bg-card md:rounded-t-2xl @3xl:top-0"
        >
          <EditorHeader
            status={row.status}
            dirty={isDirty}
            onCheck={check}
            notify={show}
          />
          {failed && <SaveFailed retry={check} />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-4 rounded-b-2xl bg-background/70 p-4 [--editor-sticky:calc(var(--editor-header)-3.25rem)] @3xl:[--editor-sticky:var(--editor-header)] @4xl:px-6 @4xl:pb-6">
          <PreviewStatus dirty={isDirty} select={select} />
          <p role="status" className="sr-only">
            {previewStates[draft]}
          </p>
          {row.status !== "draft" && (
            <SharingStatus
              initial={initial}
              expired={row.status === "expired"}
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
          <MeetingTopics />
          <MeetingResults />
          <FollowUpTasks />
          <MeetingRemarks />
        </div>
        <PreviewDialog
          notice={notice}
          onClose={() => notify(null)}
          finalFocus={focusAfterNotice}
        />
      </div>
    </FormProvider>
  )
}
