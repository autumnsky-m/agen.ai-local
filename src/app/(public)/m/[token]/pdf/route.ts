import { minutesTables } from "@/lib/minutes/export"
import { renderMinutesPdf } from "@/lib/minutes-pdf/document"
import { getSharedMinutes } from "@/lib/minutes-store/public"
import { publicPdfHeaders, unavailable } from "@/lib/public-pdf"
import { attachmentHeader } from "@/lib/quote/files"
import { exportWait, logExport } from "@/lib/quote-store/export-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(
  _request: Request,
  context: RouteContext<"/m/[token]/pdf">
) {
  const { token } = await context.params
  const result = await getSharedMinutes(token)
  if (result.kind === "notFound") return unavailable(404)
  if (result.kind === "error") return unavailable(503)

  const kind = "minutes_shared_pdf"
  let stage: "limit" | "generate" = "limit"
  try {
    const wait = await exportWait({ kind, token })
    if (wait === -1) return unavailable(404)
    if (wait > 0) {
      logExport(kind, stage, 429)
      return unavailable(429, wait)
    }
    stage = "generate"
    const buffer = await renderMinutesPdf(minutesTables(result.minutes))
    return new Response(new Uint8Array(buffer), {
      headers: {
        ...publicPdfHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition": attachmentHeader("회의록.pdf", "minutes.pdf"),
      },
    })
  } catch {
    logExport(kind, stage, 503)
    return unavailable(503)
  }
}
