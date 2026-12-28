import JSZip from "jszip"
import mammoth from "mammoth/mammoth.browser.js"
import type { TranscriptResult } from "./transcript"

// JSZip의 공개 internalStream API가 3.10.2 타입 선언에는 빠져 있다.
type StreamEntry = JSZip.JSZipObject & {
  internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array>
}

function readXml(entry: JSZip.JSZipObject, limit: number) {
  return new Promise<{ xml: string; bytes: number } | null>(
    (resolve, reject) => {
      const stream = (entry as StreamEntry).internalStream("uint8array")
      const decoder = new TextDecoder("utf-8", { fatal: true })
      const chunks: string[] = []
      let bytes = 0
      stream
        .on("error", reject)
        .on("data", (chunk) => {
          bytes += chunk.byteLength
          // 압축 파일에 적힌 크기 대신 실제로 풀린 양을 제한한다.
          if (bytes > limit) {
            stream.pause()
            resolve(null)
            return
          }
          try {
            chunks.push(decoder.decode(chunk, { stream: true }))
          } catch (error) {
            stream.pause()
            reject(error)
          }
        })
        .on("end", () => {
          try {
            chunks.push(decoder.decode())
            resolve({ xml: chunks.join(""), bytes })
          } catch (error) {
            reject(error)
          }
        })
        .resume()
    }
  )
}

export async function readWord(
  data: ArrayBuffer,
  limit: number
): Promise<TranscriptResult> {
  try {
    const source = await JSZip.loadAsync(data)
    const body = source.file("word/document.xml")
    if (!body) return { error: "corrupt" }
    const document = await readXml(body, limit)
    if (!document) return { error: "complex" }

    // 추출기가 무시하는 Shift+Enter와 강제 개행을 본문 글자로 보존한다.
    const xml = document.xml.replace(
      /<w:(br|cr)\b[^<>]*?(?:\/>|>\s*<\/w:\1>)/g,
      "<w:t>&#10;</w:t>"
    )
    const reduced = new JSZip().file(body.name, xml)
    // 그림·하이퍼링크의 참조 정보만 남긴다. 그림과 첨부 파일은 풀지 않는다.
    const links = source.file("word/_rels/document.xml.rels")
    if (links) {
      const result = await readXml(links, limit - document.bytes)
      if (!result) return { error: "complex" }
      reduced.file(links.name, result.xml)
    }
    const arrayBuffer = await reduced.generateAsync({ type: "arraybuffer" })
    const result = await mammoth.extractRawText({ arrayBuffer })
    if (result.messages.some((message) => message.type === "error"))
      return { error: "corrupt" }
    // Mammoth가 마지막 문단 뒤에 추가한 두 줄만 뺀다.
    return { text: result.value.replace(/\n\n$/, "").replace(/\r\n?/g, "\n") }
  } catch {
    return { error: "corrupt" }
  }
}
