import { existsSync } from "node:fs"
import { resolve } from "node:path"

// 현재 작업 디렉터리와 무관하게 이 복사본의 작업 기록만 사용합니다.
const data = resolve(import.meta.dirname, "../shrimp_data")
if (!existsSync(resolve(data, "tasks.json"))) {
  throw new Error("shrimp_data/tasks.json을 원본 폴더에서 복사해 주세요.")
}

process.env.DATA_DIR = data
process.env.TEMPLATES_USE = "en"
process.env.ENABLE_GUI = "false"
await import("../.data-tools/node_modules/mcp-shrimp-task-manager/dist/index.js")
