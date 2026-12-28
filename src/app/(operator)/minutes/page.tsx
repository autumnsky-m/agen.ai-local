import type { Metadata } from "next"

import { MinutesList } from "@/components/sections/minutes-list/minutes-list"
import { requireMember } from "@/lib/auth/session"
import { minutesStore } from "@/lib/minutes-store/store"

export const metadata: Metadata = { title: "회의록" }

export default async function MinutesListPage() {
  await requireMember()
  return <MinutesList rows={await minutesStore.list()} />
}
