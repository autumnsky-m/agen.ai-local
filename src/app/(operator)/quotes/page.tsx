import { minutesStore } from "@/lib/minutes-store/store"
import type { Metadata } from "next"
import { requireMember } from "@/lib/auth/session"

import { QuoteList } from "@/components/sections/quote-list/quote-list"
import { quoteStore } from "@/lib/quote-store/store"

export const metadata: Metadata = {
  title: "프로젝트",
}

export default async function QuoteListPage() {
  await requireMember()
  const [projects, minutes] = await Promise.all([
    quoteStore.listProjects(),
    minutesStore.list(),
  ])
  return (
    <QuoteList {...projects} minutes={minutes.filter((row) => row.project)} />
  )
}
