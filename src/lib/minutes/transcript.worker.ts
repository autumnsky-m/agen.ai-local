import { readTranscript } from "./transcript"

// 읽기 작업을 편집 화면에서 분리하고, 원본 파일과 그림은 이 워커 안에만 둔다.
self.onmessage = async ({ data }: MessageEvent<File>) => {
  self.postMessage(await readTranscript(data))
}
