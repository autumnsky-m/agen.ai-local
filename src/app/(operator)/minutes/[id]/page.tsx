import { TrashLink } from "@/components/sections/trash/trash-link"
import type { Metadata } from "next"

import { notFound } from "next/navigation"
import { z } from "zod"

import { EmptyState } from "@/components/common/empty-state"
import { MinutesEditor } from "@/components/sections/minutes-editor/minutes-editor"
import { requireMember } from "@/lib/auth/session"
import { minutesStore } from "@/lib/minutes-store/store"

export const metadata: Metadata = { title: "회의록 작성" }

export default async function MinutesPage({
  params,
}: PageProps<"/minutes/[id]">) {
  await requireMember()
  const { id } = await params
  if (!z.uuid().safeParse(id).success) notFound()
  const row = await minutesStore.getEditor(id)
  if (!row) notFound()
  if (row.kind === "trash")
    return (
      <div className="m-auto p-5">
        <EmptyState
          title="휴지통에 있는 회의록입니다"
          description="휴지통에서 복원한 뒤 다시 열어 주세요."
          action={<TrashLink folderId={row.folderId} />}
        />
      </div>
    )
  const projects = await minutesStore.projects()
  return <MinutesEditor key={row.id} row={row} projects={projects} />
}
