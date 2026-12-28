"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  createContext,
  useContext,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react"

import { toast } from "sonner"
import { useIsClient } from "usehooks-ts"

import { useSidebar } from "@/components/ui/sidebar"
import { quoteDraftIds } from "@/hooks/use-quote-draft"
import { confirmLeave } from "@/hooks/use-unsaved-guard"
import {
  createQuoteAction,
  duplicateQuoteAction,
} from "@/lib/quote-store/actions"
import { normalizeProjectName } from "@/lib/quote/projects"
import type { QuoteListRow } from "@/lib/quote/types"

type PreviewState = {
  memberId: string
  activeProject: string | undefined
  restoringProject: boolean
  openProject: (name: string) => void
  newDraft: { id: string; suggestedTitle?: string } | null
  finishDraft: (id: string) => void
  openDraft: (source?: QuoteListRow) => void
  startOpening: (work: () => void | Promise<void>) => void
  opening: boolean
}

const PreviewContext = createContext<PreviewState | null>(null)

const projectPrefix = "quote-project:"

function rememberedProject(key: string) {
  try {
    return sessionStorage.getItem(projectPrefix + key) ?? undefined
  } catch {
    return undefined
  }
}

// 두 문서의 진입점이 폴더 위치와 한 번에 한 건만 여는 잠금을 공유합니다.
export function QuotePreviewProvider({
  children,
  memberId,
}: {
  children: ReactNode
  memberId: string
}) {
  // 주소에는 행사명 대신 현재 탭에서만 쓰는 식별자를 넣습니다.
  const [visited, setVisited] = useState(new Map<string, string>())
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const projectKey = pathname === "/quotes" ? searchParams.get("project") : null
  const { setOpenMobile } = useSidebar()
  const isClient = useIsClient()
  const activeProject =
    projectKey && isClient
      ? (visited.get(projectKey) ?? rememberedProject(projectKey))
      : undefined
  const [newDraft, setNewDraft] = useState<PreviewState["newDraft"]>(null)
  const openingRef = useRef(false)
  const router = useRouter()
  const [opening, startTransition] = useTransition()

  function openProject(name: string) {
    const normalized = normalizeProjectName(name)
    if (!normalized) return
    const known = Array.from(visited).find(([, value]) => value === normalized)
    const key = known?.[0] ?? crypto.randomUUID()
    if (!known) {
      setVisited((previous) => new Map(previous).set(key, normalized))
      try {
        sessionStorage.setItem(projectPrefix + key, normalized)
      } catch {
        // 브라우저가 저장을 차단한 경우 새로고침 전까지 메모리로 탐색합니다.
      }
    }
    router.push(`/quotes?project=${key}`)
  }

  function finishDraft(id: string) {
    setNewDraft((draft) => (draft?.id === id ? null : draft))
  }

  function startOpening(work: () => void | Promise<void>) {
    if (opening || openingRef.current) return
    if (!confirmLeave()) return
    openingRef.current = true
    setOpenMobile(false)
    startTransition(async () => {
      try {
        await work()
      } finally {
        openingRef.current = false
      }
    })
  }

  function openDraft(source?: QuoteListRow) {
    startOpening(async () => {
      const message = source
        ? "견적을 복제하지 못했습니다. 다시 시도해 주세요."
        : "새 견적을 만들지 못했습니다. 다시 시도해 주세요."
      try {
        const result = source
          ? await duplicateQuoteAction(source.id)
          : await createQuoteAction(quoteDraftIds(memberId))
        if (!result.ok) {
          toast.error(message)
          return
        }
        const { id } = result
        if (!source) {
          // 프로젝트 소속은 첫 임시저장에 성공할 때 결정합니다.
          setNewDraft({ id, suggestedTitle: activeProject })
        }
        router.push(`/quotes/${id}`)
      } catch {
        toast.error(message)
      }
    })
  }

  return (
    <PreviewContext
      value={{
        memberId,
        openDraft,
        startOpening,
        opening,
        newDraft,
        finishDraft,
        restoringProject: projectKey !== null && !isClient,
        activeProject,
        openProject,
      }}
    >
      {children}
    </PreviewContext>
  )
}

export function useQuotePreviews() {
  const state = useContext(PreviewContext)
  if (!state) throw new Error("QuotePreviewProvider 안에서 사용해 주세요.")
  return state
}
