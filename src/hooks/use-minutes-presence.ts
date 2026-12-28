import { useEffect, useRef } from "react"
import { useEventCallback, useTimeout, useInterval } from "usehooks-ts"
import type { MinutesListRow } from "@/lib/minutes/list"
import { signal } from "@/lib/minutes-store/rows"

export function useMinutesPresence(
  id: string,
  onChanged: (
    revision: number | null,
    status?: MinutesListRow["status"]
  ) => void
) {
  const notify = useEventCallback(onChanged)
  const current = useRef<() => void>(() => {})
  useTimeout(() => current.current(), 0)
  useInterval(() => current.current(), 10000)
  useEffect(() => {
    const tab = crypto.randomUUID()
    let stopped = false
    let sending = false
    const send = (leave = false) =>
      fetch(`/minutes/${id}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leave ? { tab, leave: true } : { tab }),
        keepalive: leave,
      })
    function leave() {
      void send(true).catch(() => {})
    }
    async function refresh() {
      if (stopped || sending) return
      sending = true
      const live = await send()
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => signal.safeParse(data).data)
        .catch(() => null)
      sending = false
      if (stopped) {
        leave()
        return
      }
      if (live?.state === "active") notify(live.revision, live.status)
      else if (live) notify(null)
    }
    function visible() {
      if (document.visibilityState === "visible") void refresh()
    }
    // Strict Mode의 첫 마운트에서는 요청하지 않고, 진행 중에 나가면 도착 순서를 보장한다.
    current.current = refresh
    document.addEventListener("visibilitychange", visible)
    window.addEventListener("pagehide", leave)
    return () => {
      stopped = true
      current.current = () => {}
      document.removeEventListener("visibilitychange", visible)
      window.removeEventListener("pagehide", leave)
      if (!sending) leave()
    }
  }, [id, notify])
}
