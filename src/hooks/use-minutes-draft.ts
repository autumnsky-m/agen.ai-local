import { useEffect, useRef, useState } from "react"
import type { UseFormReturn } from "react-hook-form"
import useLocalStorageState from "use-local-storage-state"
import { useDebounceCallback, useEventCallback, useIsClient } from "usehooks-ts"
import {
  browserDraftSchema,
  getMinutesRecovery,
  minutesDraftKey,
  minutesDraftPrefix,
  type MinutesDraft,
  type MinutesBase,
} from "@/lib/minutes/draft"
import type { MinutesFormValues } from "@/lib/validations/minutes"

type Pending = { draft: MinutesDraft; remove: () => void }
const memory = new Map<string, Pending>()
const serializer = {
  parse: (raw: string) => browserDraftSchema.parse(JSON.parse(raw)),
  stringify: JSON.stringify,
}

function keys(prefix: string) {
  const keys = new Set(memory.keys())
  try {
    for (const key of Object.keys(localStorage)) keys.add(key)
  } catch {
    // 읽기를 차단한 브라우저에서는 이 탭의 메모리만 확인한다.
  }
  return [...keys].filter((key) => key.startsWith(prefix))
}

export function minutesDraftIds(memberId: string) {
  const prefix = minutesDraftKey(memberId, "")
  return [
    ...new Set(
      keys(prefix).map((key) => key.slice(prefix.length).split(":")[0])
    ),
  ]
}

const removalChannel = "invoice:minutes-removed"

// 로그아웃 시 전체, 휴지통 이동·영구 삭제 시 대상 문서의 모든 탭만 정리한다.
export function clearMinutesDrafts(ids?: string[]) {
  if (ids && !ids.length) return
  const targets = ids && new Set(ids)
  for (const key of keys(minutesDraftPrefix)) {
    if (
      targets &&
      !targets.has(key.slice(minutesDraftPrefix.length).split(":")[1])
    )
      continue
    memory.get(key)?.remove()
    memory.delete(key)
    try {
      localStorage.removeItem(key)
    } catch {
      /* 저장소 접근이 차단되어도 로그아웃은 계속한다. */
    }
  }
  if (ids && typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(removalChannel)
    channel.postMessage(ids)
    channel.close()
  }
}

function readDraft(key: string) {
  const pending = memory.get(key)
  if (pending) return pending.draft
  try {
    const raw = localStorage.getItem(key)
    return raw ? serializer.parse(raw) : undefined
  } catch {
    return undefined
  }
}

// 새 탭은 별도 키에 쓴다. 여러 창에서 수정했다면 가장 최근의 입력부터 제시한다.
function lastRecovery(memberId: string, base: MinutesBase) {
  const prefix = minutesDraftKey(memberId, base.id) + ":"
  let latest: null | {
    key: string
    draft: MinutesDraft
    values: MinutesFormValues
    stale: boolean
  } = null
  for (const key of keys(prefix)) {
    const draft = readDraft(key)
    if (!draft || (latest && latest.draft.savedAt >= draft.savedAt)) continue
    const recovered = getMinutesRecovery(draft, memberId, base)
    if (recovered) latest = { ...recovered, key }
  }
  return latest
}

type Source = { key: string; draft: MinutesDraft }
function removeSource(source: Source | null) {
  if (!source || readDraft(source.key)?.writeId !== source.draft.writeId) return
  const pending = memory.get(source.key)
  if (pending) {
    pending.remove()
    memory.delete(source.key)
  } else {
    try {
      localStorage.removeItem(source.key)
    } catch {
      /* 읽기 전용 저장소 */
    }
  }
}

export function useMinutesDraft(
  form: UseFormReturn<MinutesFormValues>,
  memberId: string,
  base: MinutesBase
) {
  const [tab] = useState(() => crypto.randomUUID())
  const key = minutesDraftKey(memberId, base.id) + ":" + tab
  const client = useIsClient()
  const [stored, setStored, { removeItem, isPersistent }] =
    useLocalStorageState<MinutesDraft>(key, { serializer, storageSync: false })
  // 다른 탭이 입력할 때마다 이 창에 새 복구 안내를 띄우지 않는다.
  const [initial, setInitial] = useState<ReturnType<typeof lastRecovery>>()
  if (client && initial === undefined) setInitial(lastRecovery(memberId, base))
  const recovery = initial ?? null
  const [invalid, setInvalid] = useState(false)
  const source = useRef<Source | null>(null)
  const stopped = useRef(false)
  const { subscribe, getValues } = form

  function removeCurrent() {
    // 이 훅에서 생성한 고유 키만 직접 지운다. 불러온 다른 탭의 원본은 버전을 대조한다.
    removeItem()
    memory.delete(key)
    removeSource(source.current)
    source.current = null
  }

  const persist = useEventCallback(() => {
    if (stopped.current || recovery) return
    const next = browserDraftSchema.safeParse({
      memberId,
      minutesId: base.id,
      writeId: crypto.randomUUID(),
      savedAt: Date.now(),
      revision: source.current?.draft.revision ?? base.revision,
      updatedAt: source.current?.draft.updatedAt ?? base.updatedAt,
      values: getValues(),
    })
    setInvalid(!next.success)
    if (!next.success) return
    if (!getMinutesRecovery(next.data, memberId, base)) {
      removeCurrent()
      return
    }
    setStored(next.data)
    // 최초 쓰기가 화면 이탈과 겹쳐도 메모리에 남은 문서를 추적한다.
    memory.set(key, { draft: next.data, remove: removeItem })
  })
  const write = useDebounceCallback(persist, 300)

  useEffect(() => {
    if (isPersistent) {
      memory.delete(key)
      // 새 입력이 디스크에 기록된 뒤에만 이전 복구본을 정리한다.
      if (stored) removeSource(source.current)
    } else if (stored) memory.set(key, { draft: stored, remove: removeItem })
  }, [isPersistent, stored, key, removeItem])

  // 300ms 대기 중인 쓰기와 이미 열려 있는 다른 탭의 후속 쓰기도 중지한다.
  const stop = useEventCallback(() => {
    if (stopped.current) return
    stopped.current = true
    clear()
  })
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return
    const channel = new BroadcastChannel(removalChannel)
    channel.onmessage = ({ data }) => {
      if (Array.isArray(data) && data.includes(base.id)) stop()
    }
    return () => channel.close()
  }, [base.id, stop])

  useEffect(() => {
    if (!client || recovery) return
    const cancel = () => {
      stopped.current = true
      write.cancel()
    }
    const unsubscribe = subscribe({
      formState: { values: true },
      callback: () => write(),
    })
    const flush = () => write.flush()
    const hidden = () => {
      if (document.visibilityState === "hidden") flush()
    }
    window.addEventListener("invoice:logout", cancel)
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", hidden)
    return () => {
      unsubscribe()
      window.removeEventListener("invoice:logout", cancel)
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", hidden)
      flush()
    }
  }, [client, recovery, subscribe, write])

  function clear() {
    write.cancel()
    removeCurrent()
    removeSource(recovery)
    setInvalid(false)
    setInitial(null)
  }
  function restore() {
    if (!recovery) return
    source.current = recovery
    form.reset(recovery.values, { keepDefaultValues: true })
    setInitial(null)
  }
  return {
    recovery,
    stop,
    clear,
    restore,
    unavailable: client && (!isPersistent || invalid),
  }
}
