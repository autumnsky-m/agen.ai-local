import { z } from "zod"
import type { MinutesEditorData } from "@/lib/minutes-store/rows"
import { minutesDraftSchema } from "@/lib/validations/minutes"

export const minutesDraftPrefix = "invoice:minutes-draft:"

export function minutesDraftKey(memberId: string, id: string) {
  return `${minutesDraftPrefix}${memberId}:${id}`
}

// 한도를 넘긴 메모도 원문을 되살려서 나눌 수 있어야 한다. 저장 시에는 별도로 전체 검사를 한다.
export const browserDraftSchema = z.strictObject({
  memberId: z.uuid(),
  minutesId: z.uuid(),
  writeId: z.uuid(),
  savedAt: z.int().nonnegative(),
  revision: z.int().positive(),
  updatedAt: z.iso.datetime({ offset: true }),
  values: minutesDraftSchema
    .extend({ memo: z.string() })
    .refine(
      ({ tasks }) => new Set(tasks.map((t) => t.id)).size === tasks.length
    ),
})
export type MinutesDraft = z.infer<typeof browserDraftSchema>
export type MinutesBase = Pick<
  MinutesEditorData,
  "id" | "revision" | "updatedAt" | "values"
>

export function getMinutesRecovery(
  draft: MinutesDraft | undefined,
  memberId: string,
  base: MinutesBase
) {
  if (!draft || draft.memberId !== memberId || draft.minutesId !== base.id)
    return null
  const stale =
    draft.revision !== base.revision || draft.updatedAt !== base.updatedAt
  const values = { ...draft.values }
  // 진행 상태는 본문 버전과 독립적이다. 최신 저장본의 진행 상태를 우선한다.
  if (!stale && values.tasks.length) {
    const states = new Map(base.values.tasks.map((t) => [t.id, t.status]))
    values.tasks = values.tasks.map((t) => ({
      ...t,
      status: states.get(t.id) ?? t.status,
    }))
  }
  if (JSON.stringify(values) === JSON.stringify(base.values)) return null
  return { stale, values, draft }
}
