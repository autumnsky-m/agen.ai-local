import { Copy } from "lucide-react"
import { useRef } from "react"
import { ProjectItemMenu } from "../quote-list/project-item-menu"
import { moveProjectItem } from "../trash/trash-operations"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import type { MinutesListRow } from "@/lib/minutes/list"
import { minutesLabels } from "@/lib/minutes/labels"

export function MinutesRowMenu({ row }: { row: MinutesListRow }) {
  const { duplicate } = useMinutesPreviews()
  const { opening } = useQuotePreviews()
  const name =
    (row.title || minutesLabels.untitled) + (row.isCopy ? " 복제본" : "")
  const triggerRef = useRef<HTMLButtonElement>(null)
  return (
    <ProjectItemMenu
      name={name}
      triggerRef={triggerRef}
      minutes={row.status}
      onMove={() => moveProjectItem(row)}
    >
      <DropdownMenuItem
        className="min-h-10 gap-2 px-2.5"
        disabled={opening}
        onClick={() => duplicate(row.id)}
      >
        <Copy aria-hidden />
        복제
      </DropdownMenuItem>
    </ProjectItemMenu>
  )
}
