import { z } from "zod"
import { isSafeLink } from "@/lib/minutes/markdown"

export const minutesByteLimit = 800 * 1024
export const minutesMemoLimit = 150_000

export function withinMinutesByteLimit(value: MinutesFormValues) {
  return (
    new TextEncoder().encode(JSON.stringify(value)).byteLength <=
    minutesByteLimit
  )
}

export function withinTextLimit(value: string, limit: number) {
  return (
    value.length <= limit ||
    (value.length <= limit * 2 && Array.from(value).length <= limit)
  )
}

// 한글·이모지를 모두 문자 단위로 세고 원문 공백과 줄바꿈을 유지합니다.
function text(label: string, limit: number) {
  return z
    .string()
    .refine(
      (value) => withinTextLimit(value, limit),
      `${label} 입력 한도는 ${limit.toLocaleString("ko-KR")}자입니다.`
    )
}

export const minutesTaskSchema = z.strictObject({
  id: z.uuid(),
  content: text("업무 내용", 2000),
  assignee: text("담당자", 100),
  due: z.string(),
  status: z.enum(["pending", "inProgress", "done"]),
})

// 글자 꾸미기는 기호를 글에 섞지 않고 위치(from 이상 to 미만)로 따로 둡니다.
const mark = z
  .strictObject({
    type: z.enum(["bold", "italic", "strike", "highlight", "code", "link"]),
    from: z.int().min(0),
    to: z.int().min(0),
    href: z
      .string()
      .max(2000, "링크 주소는 2,000자까지 입력할 수 있습니다.")
      .refine(isSafeLink, "링크는 http, https, mailto 주소만 넣을 수 있습니다.")
      .optional(),
  })
  .refine(
    ({ type, from, to, href }) => from < to && (type !== "link" || !!href),
    "글자 서식 정보가 올바르지 않습니다."
  )
const marks = z.array(mark).optional()

const paragraph = text("세부 내용", 10000)
const detail = z.union([
  paragraph,
  z.strictObject({
    text: paragraph,
    kind: z.enum([
      "paragraph",
      "bullet",
      "minor",
      "number",
      "check",
      "quote",
      "code",
      "divider",
    ]),
    indent: z.int().min(0).max(2),
    checked: z.boolean().optional(),
    marks,
  }),
])

const topic = z.strictObject({
  title: text("주제", 300),
  titleMarks: marks,
  indent: z.int().min(0).max(2).optional(),
  role: z.enum([
    "",
    "background",
    "evidence",
    "example",
    "proposal",
    "concern",
    "response",
    "decision",
    "pending",
    "reference",
  ]),
  note: text("비고", 10000),
  subtopics: z.array(
    z.strictObject({
      title: text("소주제", 300),
      titleMarks: marks,
      indent: z.int().min(0).max(2).optional(),
      details: z.array(detail),
    })
  ),
})

const unresolved = z
  .strictObject({
    issue: z.string(),
    reason: z.string(),
  })
  .refine(
    ({ issue, reason }) => Array.from(issue + reason).length <= 2000,
    "미결정 사안과 보류 사유는 합쳐서 2,000자까지 입력할 수 있습니다."
  )

const optionalTime = z.union([z.literal(""), z.iso.time({ precision: -1 })])
const optionalDate = z.union([z.literal(""), z.iso.date()])

// 초안 생성과 복제에는 미완성 문서도 허용합니다.
export const minutesDraftSchema = z.strictObject({
  title: text("회의명", 100),
  project: z.string(),
  writtenOn: optionalDate,
  meetingDate: optionalDate,
  startTime: optionalTime,
  endTime: optionalTime,
  author: text("작성자", 100),
  attendees: z.array(text("참석자", 100)),
  location: text("회의 장소", 200),
  agenda: text("회의 안건", 2000),
  memo: text("회의 메모", minutesMemoLimit),
  topics: z.array(topic),
  tasks: z.array(minutesTaskSchema),
  decisions: z.array(text("주요 결정사항", 2000)),
  unresolved: z.array(unresolved),
  nextAgenda: text("다음 회의 안건", 5000),
  remarks: text("특이사항", 5000),
})

export const publicMinutesSchema = minutesDraftSchema
  .omit({ title: true, project: true, memo: true })
  .extend({
    tasks: z.array(minutesTaskSchema.omit({ id: true, status: true })),
  })

export const minutesExportSchema = publicMinutesSchema.extend({
  title: minutesDraftSchema.shape.title,
})

export const minutesFormSchema = minutesDraftSchema
  .extend({
    title: minutesDraftSchema.shape.title.regex(
      /\S/,
      "회의명을 입력해 주세요."
    ),
    writtenOn: z.iso.date("작성일을 입력해 주세요."),
  })
  .refine(
    withinMinutesByteLimit,
    "회의록 전체 용량이 800KiB를 초과했습니다. 내용을 나눠 저장해 주세요."
  )

export type MinutesFormValues = z.infer<typeof minutesDraftSchema>
export type MinutesTask = z.infer<typeof minutesTaskSchema>
export type TextMark = z.infer<typeof mark>
