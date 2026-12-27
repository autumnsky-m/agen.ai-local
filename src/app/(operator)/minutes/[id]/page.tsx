import type { Metadata } from "next"

import { MinutesEditor } from "@/components/sections/minutes-editor/minutes-editor"
import { requireMember } from "@/lib/auth/session"

export const metadata: Metadata = { title: "회의록 작성" }

export default async function MinutesPage({
  params,
}: PageProps<"/minutes/[id]">) {
  await requireMember()
  const { id } = await params
  return <MinutesEditor key={id} id={id} />
}
