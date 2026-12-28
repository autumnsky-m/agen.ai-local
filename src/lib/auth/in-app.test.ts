import { describe, expect, it } from "vitest"

import { externalBrowserUrl, isKakaoTalk } from "./in-app"

describe("isKakaoTalk", () => {
  it("카카오톡 안의 브라우저를 알아봅니다", () => {
    expect(
      isKakaoTalk(
        "Mozilla/5.0 (Linux; Android 15; wv) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36 KAKAOTALK 11.0.0"
      )
    ).toBe(true)
    expect(
      isKakaoTalk(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 KAKAOTALK 11.0.0"
      )
    ).toBe(true)
  })

  it("일반 브라우저는 그대로 둡니다", () => {
    expect(
      isKakaoTalk(
        "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36"
      )
    ).toBe(false)
    expect(isKakaoTalk(null)).toBe(false)
  })
})

describe("externalBrowserUrl", () => {
  it("돌아갈 경로까지 인코딩합니다", () => {
    expect(
      externalBrowserUrl("https://example.com/login?next=%2Fminutes")
    ).toBe(
      "kakaotalk://web/openExternal?url=https%3A%2F%2Fexample.com%2Flogin%3Fnext%3D%252Fminutes"
    )
  })
})
