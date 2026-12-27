"use client"

import { FileText, NotebookText, Plus } from "lucide-react"

import { useMinutesPreviews } from "@/components/providers/minutes-preview-provider"
import { useQuotePreviews } from "@/components/providers/quote-preview-provider"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { SidebarMenuButton } from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"

const triggerStyle =
  "justify-center gap-1.5 rounded-full bg-linear-105 from-[#514cc1] to-[#6760dd] font-semibold tracking-tight text-primary-foreground shadow-[0_3px_7px_#4338ca26,inset_0_1px_0_#ffffff26] transition-[filter,box-shadow] hover:text-primary-foreground hover:brightness-95 active:text-primary-foreground aria-expanded:brightness-90 data-open:hover:text-primary-foreground"

export function NewProjectMenu({ sidebar = false }: { sidebar?: boolean }) {
  const { openDraft, opening, restoringProject } = useQuotePreviews()
  const { openMinutesDraft } = useMinutesPreviews()
  const options = [
    { label: "새 견적", icon: FileText, select: () => openDraft() },
    { label: "새 회의록", icon: NotebookText, select: openMinutesDraft },
  ]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="새 프로젝트"
        aria-disabled={opening || restoringProject}
        disabled={opening || restoringProject}
        render={
          sidebar ? (
            <SidebarMenuButton
              type="button"
              tooltip="새 프로젝트"
              className={cn(
                triggerStyle,
                "h-11 text-[15px] group-data-[collapsible=icon]:mx-auto group-data-[collapsible=icon]:size-11!"
              )}
            />
          ) : (
            <Button
              type="button"
              size="lg"
              className={cn(
                triggerStyle,
                "border-0 px-5 max-[352px]:px-1.5 max-sm:gap-1 max-sm:px-3 min-[352px]:max-[408px]:px-2.5"
              )}
            />
          )
        }
      >
        <Plus aria-hidden className="size-[19px]!" />
        <span className="group-data-[collapsible=icon]:sr-only">
          새 프로젝트
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={sidebar ? "start" : "end"}
        sideOffset={6}
        className="min-w-48 rounded-xl p-1.5 shadow-lg"
      >
        {options.map(({ label, icon: Icon, select }) => (
          <DropdownMenuItem
            key={label}
            disabled={opening}
            onClick={select}
            className="min-h-11 cursor-pointer gap-2.5 rounded-lg px-3 font-medium"
          >
            <Icon aria-hidden className="size-[18px] text-primary" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
