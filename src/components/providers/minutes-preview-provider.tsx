"use client"

import { usePathname, useRouter } from "next/navigation"
import { createContext, useContext, useState, type ReactNode } from "react"

import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { koreaDate } from "@/lib/format"
import {
  emptyMinutes,
  exampleMinutes,
  copyMinutes,
  type MinutesPreview,
} from "@/lib/minutes/examples"

type PreviewState = {
  rows: MinutesPreview[]
  openMinutesDraft: () => void
  duplicate: (row: MinutesPreview) => void
  moveToTrash: (row: MinutesPreview) => void
}

const PreviewContext = createContext<PreviewState | null>(null)

// 로그인한 회원별로 업무 화면을 이동하는 동안만 유지하는 예시입니다.
export function MinutesPreviewProvider({
  author,
  children,
}: {
  author: string
  children: ReactNode
}) {
  const { activeProject, startOpening } = useQuotePreviews()
  const router = useRouter()
  const pathname = usePathname()
  const [rows, setRows] = useState(exampleMinutes)

  function openMinutesDraft() {
    startOpening(() => {
      // 지금 열려 있는 편집기는 재사용하지 않아 입력 상태가 섞이지 않습니다.
      const previous = rows.find(
        (row) => !row.title && !row.isCopy && pathname !== `/minutes/${row.id}`
      )
      const draft: MinutesPreview = {
        ...emptyMinutes(author, koreaDate(new Date()), activeProject),
        id: previous?.id ?? crypto.randomUUID(),
        status: "draft",
      }
      setRows((current) => [
        draft,
        ...current.filter((row) => row.id !== draft.id),
      ])
      router.push(`/minutes/${draft.id}`)
    })
  }

  function duplicate(row: MinutesPreview) {
    startOpening(() => {
      const copy = copyMinutes(row)
      setRows((current) => [copy, ...current])
      router.push(`/minutes/${copy.id}`)
    })
  }

  function moveToTrash(row: MinutesPreview) {
    if (row.status === "shared") return
    setRows((current) => current.filter((item) => item.id !== row.id))
  }

  return (
    <PreviewContext
      value={{
        rows,
        openMinutesDraft,
        duplicate,
        moveToTrash,
      }}
    >
      {children}
    </PreviewContext>
  )
}

export function useMinutesPreviews() {
  const state = useContext(PreviewContext)
  if (!state) throw new Error("MinutesPreviewProvider 안에서 사용해 주세요.")
  return state
}
