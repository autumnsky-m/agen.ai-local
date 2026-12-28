import { z } from "zod"
import { shareTokenSchema } from "@/lib/validations/quote"
import {
  minutesDraftSchema,
  minutesTaskSchema,
  publicMinutesSchema,
} from "@/lib/validations/minutes"

const dateTime = z.iso.datetime({ offset: true })
const version = z.int().positive()
const status = z.enum(["draft", "shared", "expired"])
export const minutesSummary = minutesDraftSchema
  .pick({
    title: true,
    project: true,
    author: true,
    meetingDate: true,
    startTime: true,
    endTime: true,
    writtenOn: true,
  })
  .extend({ id: z.uuid(), status, isCopy: z.boolean() })
  .strip()

export const listEntry = z
  .object({
    id: z.uuid(),
    written_on: z.iso.date().nullable(),
    created_at: dateTime,
    entry: minutesSummary,
  })
  .refine(
    (row) =>
      row.id === row.entry.id && (row.written_on ?? "") === row.entry.writtenOn
  )
  .transform(({ entry }) => entry)

const share = z.object({
  linkId: z.uuid(),
  token: shareTokenSchema,
  updatedAt: dateTime,
  expiresAt: dateTime,
  public: publicMinutesSchema,
})

export const editorRow = z
  .object({
    id: z.uuid(),
    body: minutesDraftSchema,
    taskVersions: z.record(z.uuid(), version),
    revision: version,
    updatedAt: dateTime,
    createdAt: dateTime,
    isCopy: z.boolean(),
    status,
    share: share.nullable(),
  })
  .refine(
    ({ body, taskVersions, status, share }) =>
      (status === "shared") === !!share &&
      new Set(body.tasks.map((t) => t.id)).size === body.tasks.length &&
      body.tasks.length === Object.keys(taskVersions).length &&
      body.tasks.every((t) => taskVersions[t.id] !== undefined)
  )
  .transform(({ body, ...row }) => ({
    ...row,
    values: body,
    kind: "active" as const,
  }))

export type MinutesEditorData = z.output<typeof editorRow>

const rejection = z.object({
  ok: z.literal(false),
  reason: z.enum(["conflict", "invalid", "not_found"]),
})
export const copied = z.discriminatedUnion("ok", [
  rejection,
  z.object({ ok: z.literal(true), id: z.uuid() }),
])
const savedBody = z.object({
  ok: z.literal(true),
  revision: version,
  updatedAt: dateTime,
  tasks: z.array(minutesTaskSchema.extend({ version })),
})
export const saved = z.discriminatedUnion("ok", [rejection, savedBody])
export type SavedBody = z.output<typeof savedBody>

const shareRejection = rejection.extend({
  reason: rejection.shape.reason.or(z.literal("share_changed")),
})
export const published = z.discriminatedUnion("ok", [
  shareRejection,
  savedBody.extend({ status: z.literal("shared"), share }),
])
export const stopped = z.discriminatedUnion("ok", [
  shareRejection,
  z.object({ ok: z.literal(true) }),
])
export const statusSaved = z.discriminatedUnion("ok", [
  rejection,
  z.object({
    ok: z.literal(true),
    status: minutesTaskSchema.shape.status,
    version,
  }),
])

export const signal = z.union([
  z.object({ state: z.enum(["gone", "trash"]) }),
  z.object({ state: z.literal("active"), revision: version, status }),
])
