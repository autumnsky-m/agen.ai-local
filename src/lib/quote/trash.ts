import type { MinutesListRow } from "@/lib/minutes/list"
import { formatNumber } from "@/lib/format"
import type { QuoteListRow } from "./types"

export const DAY_MS = 24 * 60 * 60 * 1000
export const RETENTION_DAYS = 30

export type TrashBatch = {
  id: string
  actor: string
  deletedAt: number
  folder?: string
  quotes: QuoteListRow[]
  minutes: MinutesListRow[]
}

export type MoveTarget =
  | { kind: "quote" | "minutes"; id: string }
  | {
      kind: "folder"
      name: string
      version: string | null
      quoteIds: string[]
      minutesIds?: string[]
    }

export type TrashSelection =
  | { kind: "batch"; batchId: string; count: number; minutesIds?: string[] }
  | { kind: "minutes"; batchId: string; minutesId: string }
  | { kind: "quote"; batchId: string; quoteId: string }

export type TrashResult =
  | { ok: true; batchId: string; quoteIds: string[]; minutesIds: string[] }
  | { ok: false; reason: "stale" | "published" | "shared" | "failed" }

export function expiresAt({ deletedAt }: { deletedAt: number }) {
  return deletedAt + RETENTION_DAYS * DAY_MS
}

export function documentCounts({
  quotes,
  minutes,
}: Pick<TrashBatch, "quotes" | "minutes">) {
  return `견적 ${formatNumber(quotes.length)}건 · 회의록 ${formatNumber(minutes.length)}건`
}
