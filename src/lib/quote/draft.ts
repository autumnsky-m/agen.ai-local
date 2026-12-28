import { z } from "zod"

import {
  quoteFormSchema,
  type QuoteFormValues,
  type QuoteStatus,
} from "@/lib/validations/quote"

import { overviewTextError } from "./check"
import { isValidContinuation } from "./groups"

const uuid = z.uuid()

export const quoteDraftPrefix = "invoice:quote-draft:"

export function quoteDraftKey(memberId: string, id: string) {
  return `${quoteDraftPrefix}${memberId}:${id}`
}

// 회원 구분 전의 키는 소유자를 추정하지 않는다. 재사용 방지용 ID만 읽는다.
export function excludedQuoteIds(memberId: string, keys: Iterable<string>) {
  const scoped = quoteDraftKey(memberId, "")
  const ids = new Set<string>()
  for (const key of keys) {
    if (!key.startsWith(quoteDraftPrefix)) continue
    const id = key.slice(
      key.startsWith(scoped) ? scoped.length : quoteDraftPrefix.length
    )
    if (uuid.safeParse(id).success) ids.add(id)
  }
  return [...ids]
}

function validIds(rows: { id: string }[]) {
  return (
    rows.every(({ id }) => uuid.safeParse(id).success) &&
    new Set(rows.map(({ id }) => id)).size === rows.length
  )
}

// 필수 칸이 비었거나 범위를 벗어나도 작성 중인 값은 복구할 수 있어야 합니다.
export const quoteDraftSchema = z.object({
  quoteId: uuid,
  revision: uuid,
  updatedAt: z.iso.datetime({ offset: true }),
  values: quoteFormSchema.refine(
    ({ plans }) =>
      validIds(plans) &&
      validIds(plans.flatMap((plan) => plan.items)) &&
      plans.every(({ items }) =>
        items.every((_, i) => isValidContinuation(items, i))
      )
  ),
})

export type QuoteDraft = z.infer<typeof quoteDraftSchema>

// 입력란은 같은 스키마로 읽어 속성 순서를 맞춥니다. 안과 품목의 순서는 비교에 포함합니다.
export function sameQuoteValues(a: QuoteFormValues, b: QuoteFormValues) {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function getQuoteRecovery(
  draft: QuoteDraft | undefined,
  id: string,
  status: QuoteStatus,
  saved: QuoteFormValues,
  updatedAt: string
) {
  if (!draft || draft.quoteId !== id || sameQuoteValues(draft.values, saved))
    return null
  const serverChanged = draft.updatedAt !== updatedAt
  // 발행 중에는 그사이 다른 저장이 있어 남은 입력만 다시 꺼낼 수 있게 합니다.
  if (status !== "draft" && !serverChanged) return null
  const { title, clientName, issueDate } = draft.values
  return {
    values: draft.values,
    serverChanged,
    editOverview:
      !title.trim() ||
      !clientName.trim() ||
      !!overviewTextError("issueDate", issueDate),
  }
}
