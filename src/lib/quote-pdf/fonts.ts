import "server-only"

import path from "node:path"
import { Font } from "@react-pdf/renderer"

import { printableText } from "./printable"

export const family = "Pretendard"
// Pretendard에는 한자가 없어 글자 단위로 넘겨받는 글꼴입니다.
export const hanja = "Noto Sans KR"

const fontFile = (...parts: string[]) =>
  path.join(process.cwd(), "assets", "fonts", ...parts)

// 개발 중 저장된 글꼴이 있어도 빠진 굵기를 별도로 등록합니다.
for (const [name, folder, file] of [
  [family, "pretendard", "Pretendard"],
  [hanja, "noto-sans-kr", "NotoSansKR"],
] as const) {
  for (const [fontWeight, weight] of [
    [400, "Regular"],
    [700, "Bold"],
  ] as const) {
    if (
      Font.getRegisteredFonts()[name]?.sources.some(
        (source) => source.fontWeight === fontWeight
      )
    )
      continue
    Font.register({
      family: name,
      fontWeight,
      src: fontFile(folder, `${file}-${weight}.woff`),
    })
  }
}

export async function loadFace(fontFamily: string, fontWeight: number) {
  const source = Font.getFont({ fontFamily, fontWeight })
  await source.load()
  if (!source.data) throw new Error("글꼴을 읽지 못했습니다.")
  return source.data
}

// 필요한 글꼴만 고르고, 어느 글꼴에도 없는 글자를 바꾼 사본을 돌려줍니다.
export async function fitFonts<T>(value: T) {
  const base = await loadFace(family, 400)
  const missing = Array.from(
    new Set(JSON.stringify(value).normalize("NFC"))
  ).some((char) => !base.hasGlyphForCodePoint(char.codePointAt(0)!))
  const extra = missing ? await loadFace(hanja, 400) : null
  const has = (point: number) =>
    base.hasGlyphForCodePoint(point) || !!extra?.hasGlyphForCodePoint(point)
  return {
    value: printableText(value, has),
    fontFamily: extra ? [family, hanja] : family,
  }
}

// 긴 단어도 좁은 표 칸에 맞춰 나누되 원문에 없는 하이픈은 인쇄하지 않습니다.
Font.registerHyphenationCallback((word) =>
  /\p{Script=Hangul}/u.test(word) || word.length > 6
    ? Array.from(word, (string) => ({ string, hyphen: null }))
    : [word]
)
