import type { MinutesListRow } from "@/lib/minutes/list"
import type { ProjectFolder, QuoteListRow } from "@/lib/quote/types"

export function normalizeProjectName(value: string) {
  return value.trim().replace(/\s+/g, " ")
}

function newestFirst(a: QuoteListRow, b: QuoteListRow) {
  return b.issueDate.localeCompare(a.issueDate)
}

export function groupProjects(
  rows: QuoteListRow[],
  manualNames: readonly string[],
  minutes: MinutesListRow[] = []
): { folders: ProjectFolder[]; unfiled: QuoteListRow[] } {
  const manual = new Set(manualNames.map(normalizeProjectName).filter(Boolean))
  const groups = new Map<string, ProjectFolder>()
  function folder(name: string) {
    let current = groups.get(name)
    if (!current) {
      current = {
        name,
        quotes: [],
        minutes: [],
        latestIssueDate: null,
        manual: manual.has(name),
      }
      groups.set(name, current)
    }
    return current
  }
  const unfiled: QuoteListRow[] = []
  for (const row of rows) {
    const name = normalizeProjectName(row.title)
    if (name) folder(name).quotes.push(row)
    else unfiled.push(row)
  }
  // 미분류 회의록은 회의록 목록에만 표시한다.
  for (const row of minutes) {
    const name = normalizeProjectName(row.project)
    if (name) folder(name).minutes.push(row)
  }
  const folders = [...groups.values()]
  for (const item of folders) {
    item.quotes.sort(newestFirst)
    item.minutes.sort((a, b) => b.writtenOn.localeCompare(a.writtenOn))
    item.latestIssueDate =
      [
        item.quotes[0]?.issueDate ?? "",
        item.minutes[0]?.writtenOn ?? "",
      ].sort()[1] || null
  }
  folders.sort((a, b) =>
    (b.latestIssueDate ?? "").localeCompare(a.latestIssueDate ?? "")
  )
  const empty = [...manual].filter((name) => !groups.has(name)).map(folder)
  return { folders: [...empty, ...folders], unfiled: unfiled.sort(newestFirst) }
}

export function matchesProjectText(value: string, query: string) {
  return normalizeProjectName(value)
    .toLowerCase()
    .includes(normalizeProjectName(query).toLowerCase())
}

export function matchesQuote(row: QuoteListRow, query: string) {
  return [row.title, row.clientName, row.alias ?? ""].some((value) =>
    matchesProjectText(value, query)
  )
}

export function quoteDisplayName(row: QuoteListRow) {
  return row.alias?.trim() || row.title.trim() || "(행사명 없음)"
}
