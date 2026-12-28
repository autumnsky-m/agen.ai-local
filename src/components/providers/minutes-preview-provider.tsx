"use client"

import { usePathname, useRouter } from "next/navigation"
import { createContext, useContext, type ReactNode } from "react"
import { toast } from "sonner"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { minutesDraftIds } from "@/hooks/use-minutes-draft"
import { actionFallback } from "@/lib/action-fallback"
import {
  duplicateMinutesAction,
  openMinutesAction,
} from "@/lib/minutes-store/actions"

type MinutesActions = {
  openMinutesDraft: () => void
  duplicate: (id: string) => void
}

const Context = createContext<MinutesActions | null>(null)

export function MinutesPreviewProvider({ children }: { children: ReactNode }) {
  const { memberId, activeProject, startOpening } = useQuotePreviews()
  const router = useRouter()
  const pathname = usePathname()
  function open(source?: string) {
    startOpening(async () => {
      const exclude = minutesDraftIds(memberId)
      if (pathname.startsWith("/minutes/")) exclude.push(pathname.slice(9))
      const result = await (
        source
          ? duplicateMinutesAction(source)
          : openMinutesAction(exclude, activeProject)
      ).catch(actionFallback(null))
      if (!result?.ok) {
        toast.error(
          source
            ? "회의록을 복제하지 못했습니다. 다시 시도해 주세요."
            : "새 회의록을 열지 못했습니다. 프로젝트를 확인하고 다시 시도해 주세요."
        )
        return
      }
      router.push(`/minutes/${result.id}`)
    })
  }
  return (
    <Context value={{ openMinutesDraft: () => open(), duplicate: open }}>
      {children}
    </Context>
  )
}

export function useMinutesPreviews() {
  const state = useContext(Context)
  if (!state) throw new Error("MinutesPreviewProvider 안에서 사용해 주세요.")
  return state
}
