import { beforeEach, expect, it, vi } from "vitest"
import { revalidatePath } from "next/cache"
import { emptyMinutes } from "@/lib/minutes/empty"
import {
  readMinutesShare,
  shareMinutes,
  unshareMinutes,
  copyMinutesAction,
  duplicateMinutesAction,
  openMinutesAction,
  saveMinutesAction,
  setTaskStatusAction,
} from "./actions"
import { minutesStore } from "./store"

const requireMember = vi.hoisted(() => vi.fn())
vi.mock("@/lib/auth/session", () => ({ requireMember }))
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("./store", () => ({
  minutesStore: {
    openNew: vi.fn(),
    duplicate: vi.fn(),
    createCopy: vi.fn(),
    save: vi.fn(),
    share: vi.fn(),
    unshare: vi.fn(),
    setStatus: vi.fn(),
    getEditor: vi.fn(),
  },
}))
const id = crypto.randomUUID()
const form = { ...emptyMinutes("검토-회원", "2026-12-28"), title: "검토-기획" }
beforeEach(() => {
  vi.clearAllMocks()
  requireMember.mockResolvedValue({ name: "검토-회원" })
})
it("모든 변경 전에 승인 회원을 확인한다", async () => {
  requireMember.mockRejectedValue(new Error("승인 필요"))
  for (const request of [
    () => shareMinutes(id, form, 1, null),
    () => unshareMinutes(id, id),
    () => readMinutesShare(id),
    () => openMinutesAction([]),
    () => duplicateMinutesAction(id),
    () => saveMinutesAction(id, 1, form),
    () => copyMinutesAction(form),
    () => setTaskStatusAction(id, id, 1, "done"),
  ]) {
    await expect(request()).rejects.toThrow("승인 필요")
  }
  expect(minutesStore.save).not.toHaveBeenCalled()
  expect(minutesStore.openNew).not.toHaveBeenCalled()
  expect(revalidatePath).not.toHaveBeenCalled()
})
it("새 초안은 로그인 회원과 기존 폴더를 사용하고 복구본 ID를 제외한다", async () => {
  vi.mocked(minutesStore.openNew).mockResolvedValueOnce(id)
  expect(await openMinutesAction(["bad", id], " 검토-기획   회의 ")).toEqual({
    ok: true,
    id,
  })
  expect(minutesStore.openNew).toHaveBeenCalledWith(
    [id],
    expect.objectContaining({
      title: "",
      project: "검토-기획 회의",
      author: "검토-회원",
      writtenOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    })
  )
  expect(revalidatePath).toHaveBeenCalledWith("/minutes")
})
it("잘못된 문서·버전·입력에서는 저장·갱신하지 않는다", async () => {
  for (const invalid of [
    { title: "   " },
    { writtenOn: "" },
    { memo: "한".repeat(150001) },
  ]) {
    expect((await saveMinutesAction(id, 1, { ...form, ...invalid })).ok).toBe(
      false
    )
    expect((await copyMinutesAction({ ...form, ...invalid })).ok).toBe(false)
  }
  expect((await saveMinutesAction(id, 0, form)).ok).toBe(false)
  expect((await duplicateMinutesAction("bad")).ok).toBe(false)
  expect((await setTaskStatusAction(id, id, -1, "done")).ok).toBe(false)
  expect(minutesStore.save).not.toHaveBeenCalled()
  expect(minutesStore.createCopy).not.toHaveBeenCalled()
  expect(minutesStore.setStatus).not.toHaveBeenCalled()
  expect(revalidatePath).not.toHaveBeenCalled()
})
it("저장 충돌과 네트워크 실패 때 재시도하거나 화면을 갱신하지 않는다", async () => {
  vi.mocked(minutesStore.save)
    .mockResolvedValueOnce({ ok: false, reason: "conflict" })
    .mockRejectedValueOnce(new Error("실패"))
  expect(await saveMinutesAction(id, 3, form)).toEqual({
    ok: false,
    reason: "conflict",
  })
  expect(await saveMinutesAction(id, 3, form)).toEqual({
    ok: false,
    reason: "failed",
  })
  expect(minutesStore.save).toHaveBeenCalledTimes(2)
  expect(revalidatePath).not.toHaveBeenCalled()
})

it("공유와 중지에는 올바른 문서, 버전, 링크와 저장 필수값이 필요하다", async () => {
  for (const call of [
    shareMinutes("bad", form, 1, null),
    shareMinutes(id, form, 0, null),
    shareMinutes(id, form, 1, "bad"),
    shareMinutes(id, { ...form, title: " " }, 1, null),
    shareMinutes(id, { ...form, writtenOn: "" }, 1, null),
    shareMinutes(id, { ...form, memo: "가".repeat(150001) }, 1, null),
    unshareMinutes(id, "bad"),
    readMinutesShare("bad"),
  ])
    expect((await call).ok).toBe(false)
  expect(minutesStore.share).not.toHaveBeenCalled()
  expect(minutesStore.unshare).not.toHaveBeenCalled()
  expect(minutesStore.getEditor).not.toHaveBeenCalled()
  expect(revalidatePath).not.toHaveBeenCalled()
})

it("공유 실패나 동시 변경은 본문만 저장하거나 재공유하지 않는다", async () => {
  const linkId = crypto.randomUUID()
  vi.mocked(minutesStore.share)
    .mockResolvedValueOnce({ ok: false, reason: "conflict" })
    .mockResolvedValueOnce({ ok: false, reason: "share_changed" })
    .mockRejectedValueOnce(new Error("실패"))
  for (const reason of ["conflict", "share_changed", "failed"]) {
    expect(await shareMinutes(id, form, 2, linkId)).toEqual({
      ok: false,
      reason,
    })
  }
  expect(minutesStore.share).toHaveBeenCalledTimes(3)
  expect(minutesStore.share).toHaveBeenCalledWith(id, 2, form, linkId)
  expect(minutesStore.save).not.toHaveBeenCalled()
  vi.mocked(minutesStore.unshare).mockResolvedValueOnce({
    ok: false,
    reason: "share_changed",
  })
  expect(await unshareMinutes(id, linkId)).toEqual({
    ok: false,
    reason: "share_changed",
  })
  expect(revalidatePath).not.toHaveBeenCalled()
})

it("공유 상태 확인은 내부 원문을 반환하지 않고 중지 성공 후 목록을 갱신한다", async () => {
  const linkId = crypto.randomUUID()
  const row = {
    kind: "active",
    id,
    values: form,
    revision: 2,
    createdAt: "",
    updatedAt: "",
    taskVersions: {},
    isCopy: false,
    status: "expired",
    share: null,
  } as const
  vi.mocked(minutesStore.getEditor)
    .mockResolvedValueOnce(row)
    .mockRejectedValueOnce(new Error())
  expect(await readMinutesShare(id)).toEqual({
    ok: true,
    revision: 2,
    status: "expired",
    share: null,
  })
  expect(await readMinutesShare(id)).toEqual({ ok: false, reason: "failed" })
  vi.mocked(minutesStore.unshare).mockResolvedValueOnce({ ok: true })
  expect(await unshareMinutes(id, linkId)).toEqual({ ok: true })
  expect(minutesStore.unshare).toHaveBeenCalledWith(id, linkId)
  for (const path of ["/quotes", "/minutes", "/trash", "/minutes/" + id])
    expect(revalidatePath).toHaveBeenCalledWith(path)
})
