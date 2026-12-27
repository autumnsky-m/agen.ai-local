import { Copy, Ellipsis, Trash2 } from "lucide-react"
import { useId, useRef } from "react"
import { toast } from "sonner"
import { useBoolean } from "usehooks-ts"

import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { TrashDialog } from "@/components/sections/trash/trash-dialog"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { MinutesPreview } from "@/lib/minutes/examples"
import { minutesLabels } from "@/lib/minutes/labels"

export function MinutesRowMenu({
  row,
  onMoved,
}: {
  row: MinutesPreview
  onMoved: () => void
}) {
  const { duplicate, moveToTrash } = useMinutesPreviews()
  const { opening } = useQuotePreviews()
  const confirmation = useBoolean()
  const triggerRef = useRef<HTMLButtonElement>(null)
  const hint = useId()
  const shared = row.status === "shared"
  const name =
    (row.title || minutesLabels.untitled) + (row.isCopy ? " 복제본" : "")
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          ref={triggerRef}
          aria-label={name + " 더보기"}
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="text-muted-foreground hover:bg-accent hover:text-accent-foreground aria-expanded:bg-accent aria-expanded:text-accent-foreground @max-2xl:size-10"
            />
          }
        >
          <Ellipsis aria-hidden className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className={shared ? "w-56" : "w-44"}
          finalFocus={confirmation.value ? false : undefined}
        >
          <DropdownMenuItem
            className="min-h-10 gap-2 px-2.5"
            disabled={opening}
            onClick={() => duplicate(row)}
          >
            <Copy aria-hidden />
            복제
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="min-h-10 gap-2 px-2.5"
            variant={shared ? "default" : "destructive"}
            disabled={shared}
            aria-describedby={shared ? hint : undefined}
            onClick={confirmation.setTrue}
          >
            <Trash2 aria-hidden />
            휴지통으로 이동
          </DropdownMenuItem>
          {shared && (
            <p
              id={hint}
              className="px-2.5 pb-2 text-xs leading-5 break-keep text-muted-foreground"
            >
              먼저 공유를 중지해야 이동할 수 있습니다.
            </p>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <TrashDialog
        action="move"
        name={name}
        open={confirmation.value}
        onOpenChange={confirmation.setValue}
        triggerRef={triggerRef}
        onConfirm={async () => {
          moveToTrash(row)
          onMoved()
          toast.success("예시 목록에서 회의록을 이동했습니다.")
          return true
        }}
      >
        예시 목록에서만 사라집니다. 실제 휴지통에는 저장되지 않습니다.
      </TrashDialog>
    </>
  )
}
