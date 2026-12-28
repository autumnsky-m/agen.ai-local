import { renderMinutesPdf } from "@/lib/minutes-pdf/document"
import { exportMinutes } from "@/lib/minutes-store/export"
export const runtime = "nodejs"
export async function POST(
  request: Request,
  { params }: RouteContext<"/minutes/[id]/pdf">
) {
  return exportMinutes(request, (await params).id, "pdf", renderMinutesPdf)
}
