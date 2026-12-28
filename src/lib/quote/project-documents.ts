import { matchesMinutes, type MinutesListRow } from "@/lib/minutes/list"
import { matchesQuote } from "./projects"
import type { ProjectFolder, QuoteListRow } from "./types"

export type ProjectDocument =
  | { kind: "quote"; date: string; row: QuoteListRow }
  | { kind: "minutes"; date: string; row: MinutesListRow }

export function projectDocuments(folder: ProjectFolder, query: string) {
  const quotes = folder.quotes
    .filter((row) => matchesQuote(row, query))
    .map((row) => ({
      kind: "quote" as const,
      date: row.issueDate,
      row,
    }))
  const minutes = folder.minutes
    .filter((row) => matchesMinutes(row, query))
    .map((row) => ({
      kind: "minutes" as const,
      date: row.writtenOn,
      row,
    }))
  const all: ProjectDocument[] = [...quotes, ...minutes].sort((a, b) =>
    b.date.localeCompare(a.date)
  )
  return { all, quotes, minutes }
}
