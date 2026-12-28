import JSZip from "jszip"
import { describe, expect, it, vi } from "vitest"
import { minutesByteLimit, minutesMemoLimit } from "@/lib/validations/minutes"
import { emptyMinutes } from "./empty"
import { prepareMemo, readTranscript, transcriptFileLimit } from "./transcript"

function read(name: string, ...data: BlobPart[]) {
  return readTranscript(new File(data, name))
}

async function word(text: string) {
  const zip = new JSZip()
  zip.file(
    "word/document.xml",
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' +
      text +
      "</w:t></w:r></w:p></w:body></w:document>"
  )
  zip.file("word/media/image1.png", new Uint8Array(1_100_000))
  return zip.generateAsync({ type: "arraybuffer" })
}

const cp949 = new Uint8Array([0xc7, 0xd1, 0xb1, 0xdb])
const timing = "00:01:02,300 --> 00:01:05,500"
describe("전사본 읽기", () => {
  it("UTF-8 BOM, 줄바꿈, 서식처럼 보이는 글자를 처리한다", async () => {
    expect(await read("회의.TXT", "\uFEFF  가\r\n나\r<발표자>\t끝  ")).toEqual({
      text: "  가\n나\n<발표자>\t끝  ",
    })
  })
  it("CP949로 저장한 한글 TXT와 SRT를 읽는다", async () => {
    expect(await read("문서.txt", cp949)).toEqual({ text: "한글" })
    expect(await read("회의.SRT", "1\r\n" + timing + "\r\n", cp949)).toEqual({
      text: timing + "\n한글",
    })
  })
  it("순번만 지우고 시간과 화자, 여러 줄 대사와 숫자를 남긴다", async () => {
    const first = timing + "\n[담당자] 예상 인원은?\n123"
    const second = "00:01:07.010 --> 00:01:12.220\n(기획) 네."
    expect(
      await read(
        "meeting.srt",
        "\uFEFF1\n" + first + "\n \n2\n" + second + "\n"
      )
    ).toEqual({ text: first + "\n\n" + second })
    expect(await read("no-index.srt", first)).toEqual({ text: first })
  })
  it("그림이 큰 DOCX에서 본문 글자만 추출한다", async () => {
    const doc = await word("안녕하세요 &amp; 감사합니다")
    expect(doc.byteLength).toBeGreaterThan(1024 * 1024)
    expect(await read("회의.DOCX", doc)).toEqual({
      text: "안녕하세요 & 감사합니다",
    })
  })
  it("Word의 Shift+Enter, 강제 개행과 탭을 보존한다", async () => {
    const doc = await word(
      "화자 1</w:t><w:br/><w:t>화자 2</w:t><w:cr></w:cr><w:t>화자 3</w:t><w:tab/><w:t>끝"
    )
    expect(await read("대화.docx", doc)).toEqual({
      text: "화자 1\n화자 2\n화자 3\t끝",
    })
  })
  it("압축을 풀면서 본문과 관계 파일의 실제 바이트를 합산한다", async () => {
    const zip = new JSZip()
    zip.file("word/document.xml", "a".repeat(transcriptFileLimit - 10))
    zip.file("word/_rels/document.xml.rels", "a".repeat(11))
    const data = await zip.generateAsync({
      type: "arraybuffer",
      compression: "DEFLATE",
    })
    expect(data.byteLength).toBeLessThan(transcriptFileLimit)
    expect(await read("크기검사.docx", data)).toEqual({ error: "complex" })
  })
  it("글자 없는 DOCX와 구조가 다른 압축 파일을 구분한다", async () => {
    expect(await read("빈문서.docx", await word(""))).toEqual({
      error: "empty",
    })
    const zip = new JSZip().file("other.txt", "내용")
    expect(
      await read(
        "다른파일.docx",
        await zip.generateAsync({ type: "arraybuffer" })
      )
    ).toEqual({ error: "corrupt" })
  })
  it.each([
    ["회의.txt.exe", "텍스트", "unsupported"],
    ["파일.txt", "%PDF-1.0", "unsupported"],
    ["전사본.srt", "abc\0", "unsupported"],
    ["옛문서.doc", "본문", "unsupported"],
    ["자료.txt", "", "empty"],
    ["내용.srt", " \n\t ", "empty"],
    ["회의.docx", "본문", "corrupt"],
    ["회의.txt", "텍스트\u0001", "corrupt"],
    ["회의.docx", new Uint8Array([80, 75, 3, 4]), "corrupt"],
    ["잠금.docx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]), "encrypted"],
    ["비밀.docx", new Uint8Array([80, 75, 3, 4, 20, 0, 1, 0]), "encrypted"],
    ["문서.txt", new Uint8Array([0xef, 0xbb, 0xbf, 0xff]), "encoding"],
    ["자막.srt", "1\n잘못된 시각\n내용", "subtitles"],
    ["자막.srt", "1\n" + timing + "\n한 줄\n\n2\n" + timing, "subtitles"],
  ] as const)("%s 파일의 %s 오류를 알린다", async (name, source, reason) => {
    expect(await read(name, source)).toEqual({ error: reason })
  })
  it("크기 초과 시 내용을 읽지 않고 10MB까지 읽기를 허용한다", async () => {
    const data = new Uint8Array(transcriptFileLimit)
    const file = new File([data, "a"], "large.txt")
    const readBytes = vi.spyOn(file, "arrayBuffer")
    expect(await readTranscript(file)).toEqual({ error: "tooLarge" })
    expect(readBytes).not.toHaveBeenCalled()
    expect(await read("limit.txt", data.fill(65))).toEqual({ error: "tooLong" })
  })
  it("기기에서 파일을 열 수 없을 때 내부 오류를 내보내지 않는다", async () => {
    const file = new File(["예시"], "읽기.txt")
    vi.spyOn(file, "arrayBuffer").mockRejectedValueOnce(new Error("읽기 실패"))
    expect(await readTranscript(file)).toEqual({ error: "read" })
  })
  it("이모지 포함 15만 자를 허용하고 초과한 전사본은 자르지 않는다", async () => {
    const text = "가".repeat(minutesMemoLimit - 1) + "🙂"
    expect(await read("limit.txt", text)).toEqual({ text })
    expect(await read("over.txt", text + "가")).toEqual({ error: "tooLong" })
  })
})

describe("기존 회의록에 반영하기", () => {
  const values = { ...emptyMinutes("", ""), memo: "기존 메모" }
  it("다른 필수 값이 비어 있어도 이어 붙이기와 바꾸기를 구분한다", () => {
    expect(prepareMemo(values, "두 번째", "append")).toEqual({
      text: "기존 메모\n\n두 번째",
    })
    expect(prepareMemo(values, "두 번째", "replace")).toEqual({
      text: "두 번째",
    })
    expect(values.memo).toBe("기존 메모")
  })
  it("줄바꿈까지 세고 합산할 수 없어도 바꾸기는 허용한다", () => {
    const room = minutesMemoLimit - values.memo.length - 2
    const text = "나".repeat(room)
    expect(prepareMemo(values, text, "append")).toEqual({
      text: values.memo + "\n\n" + text,
    })
    expect(prepareMemo(values, text + "🙂", "append")).toEqual({
      error: "tooLong",
    })
    expect(prepareMemo(values, text + "🙂", "replace")).toEqual({
      text: text + "🙂",
    })
  })
  it("다른 입력과 JSON 이스케이프까지 포함해 800KiB를 검사한다", () => {
    const input = {
      ...values,
      memo: "",
      decisions: Array.from({ length: 130 }, () => "나".repeat(2000)),
    }
    const remaining =
      minutesByteLimit - Buffer.byteLength(JSON.stringify(input))
    const text = "a".repeat(remaining - 2)
    expect(prepareMemo(input, text + "\n", "replace")).toEqual({
      text: text + "\n",
    })
    expect(prepareMemo(input, text + "\n1", "replace")).toEqual({
      error: "documentSize",
    })
    expect(prepareMemo({ ...input, memo: "입력" }, text, "append")).toEqual({
      error: "documentSize",
    })
  })
})
