import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { resolve } from "node:path"
import { parseEnv } from "node:util"

const root = resolve(import.meta.dirname, "..")
const read = (name) => readFileSync(resolve(root, name), "utf8")
const git = (...args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: "pipe",
  }).trim()

function stop(message) {
  console.error("[확인 필요]", message)
  process.exit(1)
}

for (const name of [
  ".git/HEAD",
  ".data-tools/transfer.json",
  ".codex/config.toml",
  ".mcp.json",
  ".env.local",
  "AGENTS.md",
  "CLAUDE.md",
  "docs/ROADMAPS/ROADMAP_v2.md",
  "package-lock.json",
  "shrimp_data/tasks.json",
  "scripts/shrimp.mjs",
  ".data-tools/node_modules/mcp-shrimp-task-manager/dist/index.js",
]) {
  if (!existsSync(resolve(root, name)))
    stop(`${name} 복사 여부를 확인해 주세요.`)
}

try {
  const branch = git("branch", "--show-current")
  if (branch !== "feat/minutes")
    stop("회의록 작업 폴더와 브랜치를 확인해 주세요.")
  if (git("ls-files", "--deleted"))
    stop("복사본에 Git 관리 파일이 빠져 있습니다.")
  git("fsck", "--connectivity-only", "--no-dangling")
  console.log("[확인] Git", branch, git("rev-parse", "--short", "HEAD"))
} catch {
  stop(
    "Git 저장소를 읽지 못했습니다. 원본과 새 PC의 .git 폴더를 확인해 주세요."
  )
}

// Git만으로는 새 파일의 누락이나 이전 버전으로의 덮어쓰기를 알 수 없습니다.
try {
  const { head, files } = JSON.parse(read(".data-tools/transfer.json"))
  if (head !== git("rev-parse", "HEAD"))
    stop("이전 준비 당시와 Git 기준점이 다릅니다.")
  for (const [name, digest] of Object.entries(files)) {
    const file = resolve(root, name)
    if (
      !existsSync(file) ||
      createHash("sha256").update(readFileSync(file)).digest("hex") !== digest
    ) {
      stop(
        "이전 준비 당시와 다른 파일이 있습니다. 원본과 복사본을 확인해 주세요."
      )
    }
  }
  console.log(`[확인] 미커밋 작업 ${Object.keys(files).length}개 일치`)
} catch {
  stop("폴더 복사 점검표를 읽을 수 없습니다.")
}

// 값이나 오류 원문은 표시하지 않습니다. Supabase에는 접속하지 않습니다.
try {
  const env = parseEnv(read(".env.local"))
  for (const name of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_SECRET_KEY",
  ]) {
    if (!env[name]?.trim())
      stop(`.env.local에서 ${name} 입력 여부를 확인해 주세요.`)
    if (process.env[name] !== undefined && process.env[name] !== env[name]) {
      stop(`PC 환경 변수 ${name}이 이 폴더의 설정과 다릅니다.`)
    }
  }
  if (
    !/^https:\/\/ccfgvervzljbqtsueyjq\.supabase\.co\/?$/.test(
      env.NEXT_PUBLIC_SUPABASE_URL
    )
  ) {
    stop("invoice-web 프로젝트 주소를 확인해 주세요.")
  }
  console.log("[확인] invoice-web 환경 변수 3개 입력됨")
} catch {
  stop(".env.local을 읽을 수 없습니다.")
}

try {
  const { tasks } = JSON.parse(read("shrimp_data/tasks.json"))
  const design = tasks.find((task) => task.name.startsWith("Task 034:"))
  if (design?.status !== "completed") stop("T034 완료 기록을 확인해 주세요.")
  const local = createRequire(resolve(root, ".data-tools/package.json"))
  const { Client } = local("@modelcontextprotocol/sdk/client/index.js")
  const { StdioClientTransport } = local(
    "@modelcontextprotocol/sdk/client/stdio.js"
  )
  const server = JSON.parse(read(".mcp.json")).mcpServers["shrimp-task-manager"]
  const client = new Client({ name: "invoice-pc-check", version: "1" })
  try {
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: server.args,
        cwd: root,
        stderr: "pipe",
      })
    )
    const result = await client.callTool({
      name: "get_task_detail",
      arguments: { taskId: design.id },
    })
    if (
      result.isError ||
      !result.content.some((item) => item.text?.includes(design.name))
    ) {
      throw new Error()
    }
  } finally {
    await client.close()
  }
  console.log(`[확인] Shrimp MCP 연결, 작업 ${tasks.length}건, T034 완료`)
} catch {
  stop("Shrimp 연결에 실패했습니다. .data-tools와 shrimp_data를 확인해 주세요.")
}
