import {
  minutesMemoLimit,
  withinMinutesByteLimit,
  withinTextLimit,
  type MinutesFormValues,
} from "@/lib/validations/minutes"

export const transcriptFileLimit = 10 * 1024 * 1024

export const transcriptErrors = {
  unsupported:
    "TXT, SRT, DOCX 파일만 불러올 수 있습니다. 파일 형식을 확인해 주세요.",
  empty: "불러올 글자가 없습니다. 본문에 텍스트가 있는 파일을 선택해 주세요.",
  corrupt: "파일을 읽을 수 없습니다. 원본이 정상적으로 열리는지 확인해 주세요.",
  encoding:
    "글자를 읽을 수 없습니다. UTF-8 또는 CP949로 저장한 파일을 선택해 주세요.",
  subtitles: "자막 시간이나 대사가 빠져 있습니다. SRT 형식을 확인해 주세요.",
  encrypted:
    "암호가 걸렸거나 이전 형식의 문서입니다. 암호 없이 DOCX로 다시 저장해 주세요.",
  tooLarge: "파일 크기가 10MB를 넘습니다. 파일을 나누거나 그림을 줄여 주세요.",
  complex:
    "압축을 푼 Word 본문과 참조 정보가 10MB를 넘습니다. 본문을 TXT로 저장해 다시 시도해 주세요.",
  timeout:
    "파일을 읽는 데 20초가 넘게 걸려 중단했습니다. 파일을 나누거나 TXT로 저장해 다시 시도해 주세요.",
  tooLong: "회의 메모는 150,000자까지 입력할 수 있습니다. 내용을 나눠 주세요.",
  documentSize: "회의록 전체 용량이 800KiB를 초과합니다. 내용을 나눠 주세요.",
  read: "파일을 불러오지 못했습니다. 다시 시도해 주세요.",
} as const

export type TranscriptResult =
  { text: string } | { error: keyof typeof transcriptErrors }

export function prepareMemo(
  values: MinutesFormValues,
  text: string,
  mode: "append" | "replace"
): TranscriptResult {
  const memo =
    mode === "append" && values.memo ? values.memo + "\n\n" + text : text
  if (!withinTextLimit(memo, minutesMemoLimit)) return { error: "tooLong" }
  if (!withinMinutesByteLimit({ ...values, memo }))
    return { error: "documentSize" }
  return { text: memo }
}

function decodeText(data: Uint8Array) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data)
  } catch {
    // UTF-8 BOM이 있는데 본문이 손상된 경우 CP949로 바꿔 읽지 않는다.
    if (data[0] === 0xef && data[1] === 0xbb && data[2] === 0xbf) return null
    try {
      return new TextDecoder("euc-kr", { fatal: true }).decode(data)
    } catch {
      return null
    }
  }
}

const timing =
  /^[ \t]*\d+:[0-5]\d:[0-5]\d[,.]\d{3}[ \t]*-->[ \t]*\d+:[0-5]\d:[0-5]\d[,.]\d{3}(?:[ \t].*)?$/

function subtitles(source: string): TranscriptResult {
  const result: string[] = []
  for (const block of source.trim().split(/\n(?:[ \t]*\n)+/)) {
    const lines = block.split("\n")
    // 자막 블록 맨 앞의 순번만 제거한다. 숫자만 말한 대사도 남긴다.
    if (/^\s*\d+\s*$/.test(lines[0])) lines.shift()
    if (
      lines.length < 2 ||
      !timing.test(lines[0]) ||
      !lines.slice(1).some((line) => line.trim())
    )
      return { error: "subtitles" }
    result.push(lines.join("\n"))
  }
  return { text: result.join("\n\n") }
}

function begins(bytes: Uint8Array, ...signature: number[]) {
  return signature.every((part, i) => bytes[i] === part)
}

async function extract(
  data: ArrayBuffer,
  type: string
): Promise<TranscriptResult> {
  const bytes = new Uint8Array(data)
  const zip = begins(bytes, 0x50, 0x4b, 3, 4)
  const ole = begins(bytes, 0xd0, 0xcf, 0x11, 0xe0)
  if (type === "docx") {
    if (ole || (zip && bytes[6] & 1)) return { error: "encrypted" }
    if (!zip) return { error: "corrupt" }
    const { readWord } = await import("./transcript-docx")
    return readWord(data, transcriptFileLimit)
  }

  if (
    zip ||
    ole ||
    begins(bytes, 0x25, 0x50, 0x44, 0x46, 0x2d) ||
    bytes.includes(0)
  )
    return { error: "unsupported" }
  const decoded = decodeText(bytes)
  if (decoded === null) return { error: "encoding" }
  if (/\p{Cc}/u.test(decoded.replace(/[\t\r\n]/g, "")))
    return { error: "corrupt" }
  const text = decoded.replace(/\r\n?/g, "\n")
  if (!text.trim()) return { error: "empty" }
  return type === "srt" ? subtitles(text) : { text }
}

export async function readTranscript(file: File): Promise<TranscriptResult> {
  const type = /\.(txt|srt|docx)$/i.exec(file.name)?.[1].toLowerCase()
  if (!type) return { error: "unsupported" }
  if (!file.size) return { error: "empty" }
  if (file.size > transcriptFileLimit) return { error: "tooLarge" }

  try {
    const result = await extract(await file.arrayBuffer(), type)
    if ("error" in result) return result
    if (!result.text.trim()) return { error: "empty" }
    if (!withinTextLimit(result.text, minutesMemoLimit))
      return { error: "tooLong" }
    return result
  } catch {
    return { error: "read" }
  }
}
