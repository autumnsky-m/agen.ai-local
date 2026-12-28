"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { requireMember } from "@/lib/auth/session"
import { koreaDate } from "@/lib/format"
import { emptyMinutes } from "@/lib/minutes/empty"
import { normalizeProjectName } from "@/lib/quote/projects"
import {
  minutesDraftSchema,
  minutesFormSchema,
  minutesTaskSchema,
  type MinutesTask,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { minutesStore } from "./store"

const failed = { ok: false, reason: "failed" } as const

function refreshLists() {
  revalidatePath("/minutes")
  revalidatePath("/quotes")
  revalidatePath("/trash")
}

function opened(id: string | null) {
  if (!id) return failed
  refreshLists()
  return { ok: true, id } as const
}

export async function openMinutesAction(exclude: string[], project = "") {
  const viewer = await requireMember()
  if (!Array.isArray(exclude) || typeof project !== "string") return failed
  const defaults = minutesDraftSchema.safeParse(
    emptyMinutes(
      viewer.name,
      koreaDate(new Date()),
      normalizeProjectName(project)
    )
  )
  if (!defaults.success) return failed
  const ids = exclude.filter((id) => z.uuid().safeParse(id).success)
  return opened(
    await minutesStore.openNew(ids, defaults.data).catch(() => null)
  )
}

export async function duplicateMinutesAction(id: string) {
  await requireMember()
  if (!z.uuid().safeParse(id).success) return failed
  return opened(await minutesStore.duplicate(id).catch(() => null))
}

export async function copyMinutesAction(values: MinutesFormValues) {
  await requireMember()
  const parsed = minutesFormSchema.safeParse(values)
  if (!parsed.success) return { ok: false, reason: "invalid" } as const
  const result = await minutesStore.createCopy(parsed.data).catch(() => failed)
  if (result.ok) refreshLists()
  return result
}

function refreshEditor(id: string) {
  refreshLists()
  revalidatePath(`/minutes/${id}`)
}

export async function saveMinutesAction(
  id: string,
  revision: number,
  values: MinutesFormValues
) {
  await requireMember()
  if (
    !z.uuid().safeParse(id).success ||
    !z.int().positive().safeParse(revision).success
  )
    return failed
  const parsed = minutesFormSchema.safeParse(values)
  if (!parsed.success) return { ok: false, reason: "invalid" } as const
  const result = await minutesStore
    .save(id, revision, parsed.data)
    .catch(() => failed)
  if (result.ok) refreshEditor(id)
  return result
}

export async function shareMinutes(
  id: string,
  values: MinutesFormValues,
  revision: number,
  linkId: string | null
) {
  await requireMember()
  if (
    !z.uuid().safeParse(id).success ||
    !z.int().positive().safeParse(revision).success ||
    !z.uuid().nullable().safeParse(linkId).success
  )
    return failed
  const parsed = minutesFormSchema.safeParse(values)
  if (!parsed.success) return { ok: false, reason: "invalid" } as const
  const result = await minutesStore
    .share(id, revision, parsed.data, linkId)
    .catch(() => failed)
  if (result.ok) refreshEditor(id)
  return result
}

export async function unshareMinutes(id: string, linkId: string) {
  await requireMember()
  if (!z.uuid().safeParse(id).success || !z.uuid().safeParse(linkId).success)
    return failed
  const result = await minutesStore.unshare(id, linkId).catch(() => failed)
  if (result.ok) refreshEditor(id)
  return result
}

// 링크 복사 직전과 다른 창에서 상태가 바뀐 경우 서버 시각 기준의 공유 상태만 다시 보낸다.
export async function readMinutesShare(id: string) {
  await requireMember()
  if (!z.uuid().safeParse(id).success) return failed
  const row = await minutesStore.getEditor(id).catch(() => undefined)
  if (row === undefined) return failed
  if (row?.kind !== "active") return { ok: false, reason: "not_found" } as const
  const { status, share, revision } = row
  return { ok: true, status, share, revision } as const
}

export async function setTaskStatusAction(
  id: string,
  task: string,
  version: number,
  status: MinutesTask["status"]
) {
  await requireMember()
  if (
    !z.uuid().safeParse(id).success ||
    !z.uuid().safeParse(task).success ||
    !z.int().positive().safeParse(version).success ||
    !minutesTaskSchema.shape.status.safeParse(status).success
  )
    return failed
  const result = await minutesStore
    .setStatus(task, version, status)
    .catch(() => failed)
  if (result.ok) revalidatePath(`/minutes/${id}`)
  if (!result.ok && result.reason === "conflict") {
    const row = await minutesStore.getEditor(id).catch(() => null)
    if (row?.kind === "active") {
      const current = row.values.tasks.find((t) => t.id === task)
      if (current)
        return {
          ok: false,
          reason: "changed",
          status: current.status,
          version: row.taskVersions[task],
        } as const
    }
  }
  return result
}
