import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import { toast } from "sonner"
import { useIsMounted } from "usehooks-ts"
import { actionFallback } from "@/lib/action-fallback"
import {
  copyMinutesAction,
  readMinutesShare,
  shareMinutes,
  unshareMinutes,
  saveMinutesAction,
  setTaskStatusAction,
} from "@/lib/minutes-store/actions"
import type { MinutesEditorData, SavedBody } from "@/lib/minutes-store/rows"
import type { MinutesFormValues, MinutesTask } from "@/lib/validations/minutes"
import { useMinutesDraft } from "./use-minutes-draft"
import { useMinutesPresence } from "./use-minutes-presence"

export function useMinutesSave(
  form: UseFormReturn<MinutesFormValues>,
  row: MinutesEditorData,
  memberId: string
) {
  const router = useRouter()
  // 재검증으로 새 서버 props가 도착해도 이 창이 편집을 시작한 버전은 유지한다.
  const [base, setBase] = useState(row)
  const [busy, setBusy] = useState<"save" | "task" | "share" | null>(null)
  const lock = useRef(false)
  const mounted = useIsMounted()
  const [failed, setFailed] = useState(false)
  const [stale, setStale] = useState(false)
  const [generation, remount] = useState(0)
  const id = base.id
  const draft = useMinutesDraft(form, memberId, base)
  function restore() {
    if (draft.recovery?.stale) setStale(true)
    draft.restore()
    remount((n) => n + 1)
  }

  const [stopped, setStopped] = useState(false)
  const shareRead = useRef(0)
  const observed = useRef(base.revision)

  // 공유 상태를 다시 읽어도 편집 중인 본문과 그 기준 버전은 교체하지 않는다.
  async function refreshShare() {
    const request = ++shareRead.current
    const result = await readMinutesShare(id).catch(actionFallback(null))
    if (!mounted() || request !== shareRead.current) return null
    if (!result?.ok) {
      if (result?.reason !== "not_found") return null
      setStale(true)
      setBase((prev) => ({ ...prev, status: "draft", share: null }))
      return false
    }
    const { status, share, revision } = result
    if (revision > base.revision) setStale(true)
    observed.current = revision
    setBase((prev) => ({ ...prev, status, share }))
    setStopped(status === "draft" && !!base.share)
    return (
      !!share &&
      share.linkId === base.share?.linkId &&
      share.updatedAt === base.share.updatedAt
    )
  }

  useMinutesPresence(id, (revision, status) => {
    if (revision === null) draft.stop()
    if (lock.current) return
    if (revision === null || revision > base.revision) setStale(true)
    if (revision === null) {
      if (base.share)
        setBase((prev) => ({ ...prev, status: "draft", share: null }))
    } else if (
      revision >= base.revision &&
      (status !== base.status ||
        (status === "shared" && revision > observed.current))
    ) {
      void refreshShare()
    }
  })

  function applySave(
    values: MinutesFormValues,
    result: SavedBody,
    share?: MinutesEditorData["share"]
  ) {
    observed.current = result.revision
    shareRead.current++
    const tasks = result.tasks.map(
      ({ id, content, assignee, due, status }) => ({
        id,
        content,
        assignee,
        due,
        status,
      })
    )
    const saved = { ...values, tasks }
    setBase((prev) => ({
      ...prev,
      ...(share ? { status: "shared" as const, share } : {}),
      values: saved,
      taskVersions: Object.fromEntries(
        result.tasks.map((t) => [t.id, t.version])
      ),
      revision: result.revision,
      updatedAt: result.updatedAt,
    }))
    form.reset(saved)
    draft.clear()
    remount((n) => n + 1)
  }

  // 중지는 저장하지 않은 입력이나 복구본을 건드리지 않는다.
  async function changeShare(values: MinutesFormValues | null) {
    if (lock.current) return "다른 작업을 마친 후 다시 시도해 주세요."
    if (values && stale)
      return "원본이 변경되었습니다. 현재 입력을 새 회의록으로 저장해 주세요."
    lock.current = true
    shareRead.current++
    setBusy("share")
    try {
      const linkId = base.share?.linkId ?? null
      const action = values
        ? shareMinutes(id, values, base.revision, linkId)
        : linkId
          ? unshareMinutes(id, linkId)
          : null
      if (!action) return "이미 닫힌 링크입니다."
      const result = await action.catch(actionFallback(null))
      if (!mounted()) return
      if (!result?.ok) {
        if (result?.reason === "share_changed") {
          await refreshShare()
          toast.info("공유 상태가 바뀌었습니다. 현재 상태를 확인해 주세요.", {
            position: "top-center",
          })
          return "공유 상태가 바뀌어 요청을 처리하지 않았습니다."
        }
        if (result?.reason === "conflict" || result?.reason === "not_found") {
          setStale(true)
          await refreshShare()
          return "원본이 변경되었거나 이동했습니다. 현재 입력은 유지됩니다."
        }
        if (result?.reason === "invalid")
          return "입력 내용과 프로젝트를 확인해 주세요."
        return "처리 결과를 확인하지 못했습니다. 입력은 그대로 남아 있습니다. 다시 시도해 주세요."
      }
      if ("share" in result && values) {
        applySave(values, result, result.share)
        setFailed(false)
        setStopped(false)
      } else {
        setBase((prev) => ({ ...prev, status: "draft", share: null }))
        setStopped(true)
      }
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  async function save(values: MinutesFormValues, copy: boolean) {
    if (lock.current || (!copy && stale)) return
    lock.current = true
    setBusy("save")
    setFailed(false)
    try {
      const result = await (
        copy
          ? copyMinutesAction(values)
          : saveMinutesAction(id, base.revision, values)
      ).catch(actionFallback(null))
      if (!mounted()) return
      if (!result?.ok) {
        if (result?.reason === "conflict" || result?.reason === "not_found")
          setStale(true)
        else {
          setFailed(true)
          if (result?.reason === "invalid")
            toast.error("입력 내용과 프로젝트가 유효한지 확인해 주세요.")
        }
        return
      }
      if ("id" in result) {
        form.reset(values)
        draft.clear()
        toast.success("새 회의록으로 저장했습니다.")
        router.replace(`/minutes/${result.id}`)
        return
      }
      applySave(values, result)
      toast.success("회의록을 저장했습니다.", { id: "minutes-save" })
    } finally {
      lock.current = false
      setBusy(null)
    }
  }

  async function changeStatus(index: number, status: MinutesTask["status"]) {
    if (lock.current) return
    const task = form.getValues("tasks")[index]
    if (!task || task.status === status) return
    const version = base.taskVersions[task.id]
    if (!version || stale) {
      form.setValue(`tasks.${index}.status`, status, { shouldDirty: true })
      return
    }
    lock.current = true
    setBusy("task")
    try {
      const result = await setTaskStatusAction(
        id,
        task.id,
        version,
        status
      ).catch(actionFallback(null))
      if (!mounted()) return
      if (!result || (!result.ok && result.reason !== "changed")) {
        if (result && !result.ok && result.reason === "not_found")
          setStale(true)
        toast.error("업무 진행 상태를 저장하지 못했습니다. 다시 확인해 주세요.")
        return
      }
      const next = result.status
      const current = form.getValues("tasks").findIndex((t) => t.id === task.id)
      setBase((prev) => ({
        ...prev,
        values: {
          ...prev.values,
          tasks: prev.values.tasks.map((t) =>
            t.id === task.id ? { ...t, status: next } : t
          ),
        },
        taskVersions: { ...prev.taskVersions, [task.id]: result.version },
      }))
      if (current >= 0) {
        const path = `tasks.${current}.status` as const
        if (base.values.tasks[current]?.id === task.id)
          form.resetField(path, { defaultValue: next })
        else form.setValue(path, next, { shouldDirty: true })
      }
      if (!result.ok)
        toast.info(
          "다른 화면에서 먼저 바꾼 진행 상태를 불러왔습니다. 확인 후 다시 선택해 주세요."
        )
      else toast.success("진행 상태를 저장했습니다.", { id: "minutes-save" })
    } finally {
      lock.current = false
      setBusy(null)
    }
  }
  return {
    busy,
    failed,
    stale,
    generation,
    save,
    changeStatus,
    changeShare,
    refreshShare,
    share: base.share,
    status: base.status,
    stopped,
    recovery: draft.recovery,
    restore,
    discard: draft.clear,
    storageUnavailable: draft.unavailable,
  }
}
