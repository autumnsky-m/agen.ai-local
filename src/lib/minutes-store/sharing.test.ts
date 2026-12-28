import { beforeEach, expect, it, vi } from "vitest"
import { emptyMinutes } from "@/lib/minutes/empty"
import { publicMinutes } from "@/lib/minutes/public"
import { minutesStore } from "./store"

const rpc = vi.hoisted(() => vi.fn())
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseClient: async () => ({ rpc }),
}))
const id = crypto.randomUUID()
const values = {
  ...emptyMinutes("검토", "2026-12-28"),
  title: "비공개",
  memo: "전사본",
}
const updatedAt = "2026-12-28T00:00:00Z"
const share = {
  linkId: crypto.randomUUID(),
  token: "f".repeat(48),
  public: publicMinutes(values),
  updatedAt,
  expiresAt: "2027-01-27T00:00:00Z",
}
const saved = {
  ok: true,
  revision: 2,
  updatedAt,
  status: "shared",
  share,
  tasks: [],
}

beforeEach(() => {
  rpc.mockReset()
})

it("처음 공유는 링크 인자를 생략하고 갱신은 기존 링크와 버전을 한 번에 전달한다", async () => {
  rpc.mockResolvedValue({ data: saved })
  const first = await minutesStore.share(id, 1, values, null)
  expect(first).toEqual(saved)
  const args = { p_id: id, p_revision: 1, p_body: JSON.stringify(values) }
  expect(rpc).toHaveBeenCalledExactlyOnceWith("share_minutes", args)
  await minutesStore.share(id, 2, values, share.linkId)
  expect(rpc).toHaveBeenLastCalledWith("share_minutes", {
    ...args,
    p_revision: 2,
    p_link: share.linkId,
  })
  rpc.mockResolvedValueOnce({ data: { ok: true } })
  expect(await minutesStore.unshare(id, share.linkId)).toEqual({ ok: true })
  expect(rpc).toHaveBeenLastCalledWith("unshare_minutes", {
    p_id: id,
    p_link: share.linkId,
  })
})

it("닫힌 링크 응답은 구별하고 유효하지 않은 사본과 토큰을 편집기에 보내지 않는다", async () => {
  const closed = { ok: false, reason: "share_changed" }
  rpc.mockResolvedValue({ data: closed })
  expect(await minutesStore.share(id, 2, values, share.linkId)).toEqual(closed)
  expect(await minutesStore.unshare(id, share.linkId)).toEqual(closed)
  for (const extra of [
    { token: "bad" },
    { public: values },
    { expiresAt: "" },
  ]) {
    rpc.mockResolvedValueOnce({
      data: { ...saved, share: { ...share, ...extra } },
    })
    await expect(minutesStore.share(id, 1, values, null)).rejects.toThrow()
  }
})
