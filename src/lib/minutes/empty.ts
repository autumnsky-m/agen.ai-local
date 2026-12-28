import type { MinutesFormValues } from "@/lib/validations/minutes"

export function emptyMinutes(
  author: string,
  writtenOn: string,
  project = ""
): MinutesFormValues {
  return {
    title: "",
    project,
    author,
    writtenOn,
    meetingDate: "",
    startTime: "",
    endTime: "",
    attendees: [],
    location: "",
    agenda: "",
    memo: "",
    topics: [],
    tasks: [],
    decisions: [],
    unresolved: [],
    nextAgenda: "",
    remarks: "",
  }
}
