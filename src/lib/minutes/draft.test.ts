import { it, expect } from "vitest"
import { quoteDraftKey } from "@/lib/quote/draft"
import { emptyMinutes } from "./empty"
import {
  minutesDraftKey,
  browserDraftSchema,
  getMinutesRecovery,
} from "./draft"

const id = crypto.randomUUID(),
  memberId = crypto.randomUUID(),
  other = crypto.randomUUID()
const base = {
  id,
  revision: 1,
  updatedAt: "2026-12-28T02:30:00Z",
  values: emptyMinutes("검토-회원", ""),
}
const draft = {
  minutesId: id,
  memberId,
  writeId: crypto.randomUUID(),
  savedAt: Date.now(),
  revision: 1,
  updatedAt: base.updatedAt,
  values: { ...base.values, memo: "검토-입력" },
}

it("같은 문서도 회원과 종류별로 구분하며 다른 계정과 문서의 복구본은 읽지 않는다", () => {
  const key = minutesDraftKey(memberId, id)
  expect(
    new Set([
      key,
      minutesDraftKey(other, id),
      minutesDraftKey(memberId, other),
      quoteDraftKey(memberId, id),
    ]).size
  ).toBe(4)
  expect(getMinutesRecovery(draft, other, base)).toBeNull()
  expect(
    getMinutesRecovery({ ...draft, minutesId: other }, memberId, base)
  ).toBeNull()
  expect(
    getMinutesRecovery({ ...draft, values: base.values }, memberId, base)
  ).toBeNull()
})

it("초안의 빈 필수 칸과 한도 초과 메모는 복구하되 중복 업무나 잘못된 ID는 거부한다", () => {
  const task = {
    id: crypto.randomUUID(),
    content: "",
    assignee: "",
    due: "",
    status: "pending",
  }
  const long = {
    ...draft,
    values: { ...draft.values, memo: "한".repeat(150001) },
  }
  expect(browserDraftSchema.parse(long).values.memo.length).toBe(150001)
  expect(
    browserDraftSchema.safeParse({ ...draft, memberId: "bad" }).success
  ).toBe(false)
  expect(
    browserDraftSchema.safeParse({
      ...draft,
      values: { ...draft.values, tasks: [task, task] },
    }).success
  ).toBe(false)
  expect(browserDraftSchema.safeParse({ ...draft, revision: 0 }).success).toBe(
    false
  )
})

it("저장 시각이나 버전이 다르면 새 사본으로만 복구한다", () => {
  expect(getMinutesRecovery(draft, memberId, base)?.stale).toBe(false)
  expect(
    getMinutesRecovery(draft, memberId, { ...base, revision: 2 })?.stale
  ).toBe(true)
  expect(
    getMinutesRecovery(draft, memberId, {
      ...base,
      updatedAt: "2026-12-28T02:31:00Z",
    })?.stale
  ).toBe(true)
})

it("같은 버전에서 다른 회원이 저장한 업무 진행 상태를 우선한다", () => {
  const task = {
    id: crypto.randomUUID(),
    content: "기존",
    assignee: "",
    due: "",
    status: "pending" as const,
  }
  const edited = { ...draft, values: { ...draft.values, tasks: [task] } }
  const saved = {
    ...base,
    values: { ...base.values, tasks: [{ ...task, status: "done" as const }] },
  }
  expect(
    getMinutesRecovery(edited, memberId, saved)?.values.tasks[0].status
  ).toBe("done")
})
