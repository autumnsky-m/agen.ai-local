import { minutesFileName } from "@/lib/quote/files"
import {
  minutesByteLimit,
  minutesExportSchema,
  type MinutesFormValues,
} from "@/lib/validations/minutes"
import { publicMinutes } from "./public"

export async function downloadMinutes(
  id: string,
  values: MinutesFormValues,
  format: "word" | "pdf"
) {
  const data = { title: values.title, ...publicMinutes(values) }
  const parsed = minutesExportSchema.safeParse(data)
  if (!parsed.success) return parsed.error.issues[0].message
  const body = JSON.stringify(parsed.data)
  if (new TextEncoder().encode(body).byteLength > minutesByteLimit)
    return "내보낼 내용이 800KiB를 넘었습니다. 내용을 나눠 주세요."
  const response = await fetch(`/minutes/${id}/${format}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  })
  if (response.status === 429) {
    const seconds = Number(response.headers.get("Retry-After")) || 60
    return `${format === "word" ? "Word" : "PDF"} 파일은 계정당 1분에 10회까지 내려받을 수 있습니다. ${seconds}초 후 다시 시도해 주세요.`
  }
  if (response.status === 403) return "로그인과 회원 상태를 확인해 주세요."
  if (response.status === 404)
    return "회의록이 이동되었거나 삭제되었습니다. 목록을 확인해 주세요."
  if (!response.ok || response.redirected) throw new Error("내보내기 실패")
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement("a")
  link.href = url
  link.download = minutesFileName(
    data.meetingDate,
    data.title,
    format === "word" ? "docx" : "pdf"
  )
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
