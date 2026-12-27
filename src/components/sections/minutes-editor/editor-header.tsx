import {
  ChevronRight,
  Download,
  FileText,
  FileType2,
  Save,
  Share2,
} from "lucide-react"
import Link from "next/link"
import { useFormContext, useWatch } from "react-hook-form"

import { OperatorPageHeader } from "@/components/layout/operator-page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { guardNavigation } from "@/hooks/use-unsaved-guard"
import { minutesLabels } from "@/lib/minutes/labels"
import type { MinutesListRow } from "@/lib/minutes/list"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { cn } from "@/lib/utils"

import type { EditorNotice } from "./preview-dialog"

export function EditorHeader({
  status,
  dirty,
  onCheck,
  notify,
}: {
  status: MinutesListRow["status"]
  dirty: boolean
  onCheck: () => void
  notify: (notice: EditorNotice) => void
}) {
  const { control } = useFormContext<MinutesFormValues>()
  const title = useWatch({ control, name: "title" }).trim() || "새 회의록"
  return (
    <OperatorPageHeader
      className="min-w-0 flex-1 gap-3 sm:@max-3xl:flex-col sm:@max-3xl:items-stretch @3xl:flex-row @3xl:items-center @3xl:justify-between [&>div:last-child]:shrink-0 max-sm:[&>div:last-child]:-ml-[57px]"
      title={
        <span className="flex min-h-10 min-w-0 items-center gap-2 tracking-tight">
          <Link
            href="/minutes"
            onNavigate={guardNavigation}
            className="shrink-0 text-sm font-medium text-muted-foreground hover:text-primary md:text-base"
          >
            회의록
          </Link>
          <ChevronRight
            aria-hidden
            className="size-4 shrink-0 text-muted-foreground"
          />
          <span className="truncate" title={title}>
            {title}
          </span>
          <Badge
            className={cn(
              "ml-1 h-6 shrink-0 rounded-md px-2 font-semibold",
              status === "draft"
                ? "bg-accent text-accent-foreground"
                : status === "shared"
                  ? "bg-success text-success-foreground"
                  : "bg-warning text-warning-foreground"
            )}
          >
            {minutesLabels.status[status]}
          </Badge>
        </span>
      }
      actions={
        <>
          {dirty && (
            <span className="sr-only" role="status">
              저장하지 않은 변경 있음
            </span>
          )}
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() =>
              notify({
                title: "회의록 공유",
                description:
                  "기본 정보, 회의 내용, 회의 결과, 특이사항만 공유합니다. 예시 화면에서는 공유 링크를 만들지 않습니다.",
              })
            }
            className="max-sm:flex-1 max-sm:px-2"
          >
            <Share2 aria-hidden className="max-[380px]:hidden" />
            공유
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="max-sm:flex-auto max-sm:px-2"
                />
              }
            >
              <Download aria-hidden className="max-[380px]:hidden" />
              문서 내보내기
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
              {["Word (.docx)", "PDF"].map((type, index) => {
                const Icon = index === 0 ? FileType2 : FileText
                return (
                  <DropdownMenuItem
                    key={type}
                    className="min-h-10 gap-2 px-3"
                    onClick={() =>
                      notify({
                        title: type + " 내보내기",
                        description:
                          "현재 입력한 내용으로 문서를 만듭니다. 예시 화면에서는 파일을 내려받을 수 없습니다.",
                      })
                    }
                  >
                    <Icon aria-hidden />
                    {type}
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            size="lg"
            onClick={onCheck}
            className="font-semibold max-sm:flex-1 max-sm:px-2"
          >
            <Save aria-hidden className="max-[380px]:hidden" />
            저장
          </Button>
        </>
      }
    />
  )
}
