import {
  ChevronRight,
  Download,
  FileText,
  FileType2,
  Save,
  Share2,
} from "lucide-react"
import { useState } from "react"
import { downloadMinutes } from "@/lib/minutes/download"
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
  id,
  status,
  dirty,
  busy,
  copyOnly,
  onCheck,
  onShare,
  notify,
}: {
  id: string
  status: MinutesListRow["status"]
  dirty: boolean
  busy: boolean
  copyOnly: boolean
  onCheck: () => void
  onShare: () => void
  notify: (notice: EditorNotice) => void
}) {
  const { control, getValues } = useFormContext<MinutesFormValues>()
  const [exporting, setExporting] = useState(false)
  async function download(format: "word" | "pdf") {
    if (exporting) return
    setExporting(true)
    try {
      const error = await downloadMinutes(id, getValues(), format)
      if (error)
        notify({ title: "문서를 내보낼 수 없습니다", description: error })
    } catch {
      notify({
        title: "문서를 내려받지 못했습니다",
        description:
          "입력한 내용은 그대로 남아 있습니다. 잠시 후 다시 시도해 주세요.",
      })
    } finally {
      setExporting(false)
    }
  }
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
            disabled={busy}
            onClick={onShare}
            aria-haspopup="dialog"
            className="max-sm:flex-1 max-sm:px-2"
          >
            <Share2 aria-hidden className="max-[380px]:hidden" />
            공유
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={exporting}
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
              {exporting ? "파일 만드는 중…" : "문서 내보내기"}
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
              {["Word (.docx)", "PDF"].map((type, index) => {
                const Icon = index === 0 ? FileType2 : FileText
                return (
                  <DropdownMenuItem
                    key={type}
                    className="min-h-10 gap-2 px-3"
                    onClick={() => void download(index === 0 ? "word" : "pdf")}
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
            disabled={busy || copyOnly}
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
