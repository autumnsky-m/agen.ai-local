import "server-only"
import { z } from "zod"
import { getViewer } from "@/lib/auth/session"
import { minutesTables, type ExportTable } from "@/lib/minutes/export"
import { attachmentHeader, minutesFileName } from "@/lib/quote/files"
import { exportWait, logExport } from "@/lib/quote-store/export-limit"
import {
  minutesByteLimit,
  minutesExportSchema,
} from "@/lib/validations/minutes"
import { minutesStore } from "./store"

const headers = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
}
const failure = (status: number) => new Response(null, { status, headers })

// Content-Length가 없는 스트리밍 전송도 읽는 도중 같은 한도로 중단한다.
async function readBody(request: Request) {
  if (Number(request.headers.get("Content-Length")) > minutesByteLimit)
    return failure(413)
  const reader = request.body?.getReader()
  if (!reader) return failure(400)
  const decoder = new TextDecoder("utf-8", { fatal: true })
  let bytes = 0
  let body = ""
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > minutesByteLimit) {
        void reader.cancel().catch(() => {})
        return failure(413)
      }
      body += decoder.decode(value, { stream: true })
    }
    const parsed = minutesExportSchema.safeParse(
      JSON.parse(body + decoder.decode())
    )
    return parsed.success ? parsed.data : failure(400)
  } catch {
    return failure(400)
  } finally {
    reader.releaseLock()
  }
}

export async function exportMinutes(
  request: Request,
  id: string,
  format: "word" | "pdf",
  render: (tables: ExportTable[]) => Promise<Buffer>
) {
  const kind = format === "word" ? "minutes_word" : "minutes_pdf"
  let stage: "read" | "limit" | "generate" = "read"
  try {
    const { status } = await getViewer()
    if (status === "unavailable") return failure(503)
    if (status !== "approved") return failure(403)
    if (!z.uuid().safeParse(id).success) return failure(404)
    if (
      request.headers
        .get("Content-Type")
        ?.split(";")[0]
        .trim()
        .toLowerCase() !== "application/json"
    )
      return failure(415)
    const data = await readBody(request)
    if (data instanceof Response) return data
    if (!(await minutesStore.isActive(id))) return failure(404)
    stage = "limit"
    const wait = await exportWait({ kind })
    if (wait > 0) {
      logExport(kind, stage, 429)
      return new Response(null, {
        status: 429,
        headers: { ...headers, "Retry-After": String(wait) },
      })
    }
    stage = "generate"
    const { title, ...content } = data
    const buffer = await render(minutesTables(content))
    const extension = format === "word" ? "docx" : "pdf"
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...headers,
        "Content-Type":
          format === "word"
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "application/pdf",
        "Content-Disposition": attachmentHeader(
          minutesFileName(content.meetingDate, title, extension),
          `minutes.${extension}`
        ),
      },
    })
  } catch {
    logExport(kind, stage, 503)
    return failure(503)
  }
}
