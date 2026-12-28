"use client"

import Link from "next/link"
import { LinkPending } from "@/components/common/link-pending"
import { buttonVariants } from "@/components/ui/button"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { cn } from "@/lib/utils"

export function TrashLink({ folderId }: { folderId: string | null }) {
  return (
    <Link
      onNavigate={guardNavigation}
      className={cn(buttonVariants({ variant: "outline" }))}
      href={folderId ? `/trash?folder=${folderId}` : "/trash"}
    >
      휴지통으로 이동
      <LinkPending />
    </Link>
  )
}
