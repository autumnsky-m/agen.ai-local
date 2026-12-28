// 어느 글꼴에도 없는 글자는 react-pdf가 Helvetica로 넘겨 다른 글자로 깨지므로 미리 바꿉니다.
const substitutes: Record<string, string> = {
  "∼": "～",
  "✔": "✓",
  "✅": "✓",
  "✕": "×",
  "✖": "×",
  "☐": "□",
  "☑": "■",
  "☒": "■",
}
const breaks = /\r\n|[\r\v\f\u2028\u2029]/g
// 화면에 보이지 않는 제어·방향·변형 문자는 네모로 남기지 않고 지웁니다.
const invisible = /[\p{Cc}\p{Default_Ignorable_Code_Point}]/u

function clean(text: string, has: (point: number) => boolean) {
  const lines = text.normalize("NFC").replace(breaks, "\n")
  return Array.from(lines, (char) => {
    if (char === "\n") return char
    if (char === "\t") return " "
    if (invisible.test(char)) return ""
    if (has(char.codePointAt(0)!)) return char
    const other = substitutes[char]
    return other && has(other.codePointAt(0)!) ? other : "□"
  }).join("")
}

export function printableText<T>(value: T, has: (point: number) => boolean): T {
  if (typeof value === "string") return clean(value, has) as T
  if (Array.isArray(value))
    return value.map((item) => printableText(item, has)) as T
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        printableText(item, has),
      ])
    ) as T
  return value
}
