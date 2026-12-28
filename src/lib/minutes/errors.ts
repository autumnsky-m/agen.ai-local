import type { FieldPath } from "react-hook-form"

import type { MinutesFormValues } from "@/lib/validations/minutes"

// 검사 오류의 경로를 화면에서 표시할 입력 칸 이름으로 바꿉니다.
// 문서 전체에 대한 오류(용량)는 팝업에만 알리므로 null입니다.
export function errorField(path: PropertyKey[]) {
  const [head, index, key] = path
  if (head === undefined) return null
  // 편집기와 참석자는 칸이 하나뿐이고, 합산 한도 오류는 사안 칸에 표시합니다.
  const name =
    head === "topics" || head === "attendees"
      ? head
      : head === "unresolved"
        ? `unresolved.${String(index)}.${String(key ?? "issue")}`
        : path.map(String).join(".")
  return name as FieldPath<MinutesFormValues>
}
