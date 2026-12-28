import { formatDate } from "@/lib/format"
import { matchesProjectText } from "@/lib/quote/projects"
import type { MinutesFormValues } from "@/lib/validations/minutes"
import { minutesLabels } from "./labels"

export type MinutesListRow = Pick<
  MinutesFormValues,
  | "title"
  | "project"
  | "author"
  | "meetingDate"
  | "startTime"
  | "endTime"
  | "writtenOn"
> & {
  id: string
  status: keyof typeof minutesLabels.status
  isCopy?: boolean
}

export function matchesMinutes(row: MinutesListRow, query: string) {
  return [
    row.title.trim() || minutesLabels.untitled,
    row.project || minutesLabels.unfiled,
    row.author,
  ].some((value) => matchesProjectText(value, query))
}

export function meetingTime({
  startTime,
  endTime,
}: Pick<MinutesListRow, "startTime" | "endTime">) {
  if (startTime && endTime) return `${startTime}–${endTime}`
  return startTime || (endTime && `${endTime} 종료`)
}

export function meetingDay({ meetingDate }: MinutesListRow) {
  return meetingDate ? formatDate(meetingDate, "yyyy. MM. dd.") : ""
}
