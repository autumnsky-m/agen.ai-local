import { describe, expect, it } from "vitest"

import { family, fitFonts, hanja } from "./fonts"
import { printableText } from "./printable"

const all = () => true

describe("PDF 글자 정리", () => {
  it("중첩된 값의 글자만 바꾸고 숫자와 빈 값은 그대로 둡니다", () => {
    const value = { a: ["가\t나\r\n다"], b: 3, c: null, d: false }
    expect(printableText(value, all)).toEqual({
      a: ["가 나\n다"],
      b: 3,
      c: null,
      d: false,
    })
  })

  it("보이지 않는 문자는 지우고 줄 구분 문자는 줄바꿈으로 둡니다", () => {
    expect(
      printableText("\u202A10:00\u202C\u20282\u000B葛\u{E0100}", all)
    ).toBe("10:00\n2\n葛")
  })

  it("Pretendard에 없는 한자는 Noto Sans KR로 넘깁니다", async () => {
    const { value, fontFamily } = await fitFonts("一式 代表 李")
    expect(value).toBe("一式 代表 李")
    expect(fontFamily).toEqual([family, hanja])
  })

  it("호환 한자는 같은 모양의 통합 한자로 옮깁니다", async () => {
    const { value } = await fitFonts("\uF9E1")
    expect(value).toBe("\u674E")
  })

  it("어느 글꼴에도 없는 글자는 비슷한 글자나 네모로 바꿉니다", async () => {
    const { value } = await fitFonts("3∼5명 ✔ ☐ 😀 ❤️")
    expect(value).toBe("3～5명 ✓ □ □ □")
  })

  it("한글과 영문만 있으면 추가 글꼴을 열지 않습니다", async () => {
    const { fontFamily } = await fitFonts({ name: "진행요원 Staff ㈜ ₩ ※" })
    expect(fontFamily).toBe(family)
  })
})
