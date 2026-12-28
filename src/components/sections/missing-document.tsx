import { FileQuestion } from "lucide-react"
import type { Route } from "next"
import Link from "next/link"

import { EmptyState } from "@/components/common/empty-state"
import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { buttonVariants } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** 업무 화면에서 삭제됐거나 주소가 잘못된 문서를 열었을 때의 안내입니다. */
export function MissingDocument({
  pageTitle,
  title,
  href,
  action,
}: {
  pageTitle: string
  title: string
  href: Route
  action: string
}) {
  return (
    <>
      <OperatorPageHeader title={pageTitle} />
      <EmptyState
        icon={FileQuestion}
        className="m-5 min-h-80 rounded-2xl border-solid bg-card px-5 break-keep"
        title={title}
        description="삭제되었거나 주소가 올바르지 않습니다."
        action={
          <Link
            href={href}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            {action}
          </Link>
        }
      />
    </>
  )
}
