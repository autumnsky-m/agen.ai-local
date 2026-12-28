import { exportMinutes } from "@/lib/minutes-store/export"
import { renderMinutesWord } from "@/lib/minutes-word/document"

export const runtime = "nodejs"

export async function POST(
  request: Request,
  { params }: RouteContext<"/minutes/[id]/word">
) {
  return exportMinutes(request, (await params).id, "word", renderMinutesWord)
}
